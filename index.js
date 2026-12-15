/**
 * Host half of dsh-aliyun-voucher.
 *
 * It owns the Alibaba Cloud AccessKey (via DSH's credential service), signs
 * the BSS OpenAPI request on this machine, caches the result briefly and
 * serves owner-only JSON routes to the Client half below the composer.
 */
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { BssError, DEFAULT_ENDPOINT, queryCashCoupons } from './lib/bss.mjs';
import { emptyHistory, loadHistory, recordSnapshot, saveHistory, summarizeHistory } from './lib/history.mjs';
import {
  YESTERDAY_REFRESH_MS, billDeductionMap, loadBillCache,
  pastDateKeys, pruneBillCache, queryDailyVoucherDeduction, saveBillCache,
} from './lib/bills.mjs';

export const name = 'dsh-aliyun-voucher';
export const inject = ['webServer', 'credentials'];

const ROUTE_PREFIX = '/dsh-aliyun-voucher/api';
/** One credential record keeps the ID and the Secret in a single atomic write. */
const CREDENTIALS_RECORD_KEY = 'dsh-aliyun-voucher/aliyun';
/** Names of the two fields inside that record. */
const RECORD_ID_FIELD = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID';
const RECORD_SECRET_FIELD = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET';
/** Read-only migration path for credentials saved by 0.1.x or supplied as env vars. */
const ACCESS_KEY_ID_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID';
const ACCESS_KEY_SECRET_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET';
const MAX_BODY_BYTES = 16384;
/** Manual "refresh" clicks are coalesced within this window. */
const FORCE_MIN_INTERVAL_MS = 10000;
/** Retry official bill queries after a failure (network, permission, throttle). */
const BILL_RETRY_MS = 5 * 60 * 1000;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function httpError(statusCode, code, message) {
  return Object.assign(new Error(message), { statusCode, code, expose: true });
}

function allowMethod(req, res, method) {
  if (req.method === method) return true;
  res.setHeader('Allow', method);
  sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: `Use ${method}` } });
  return false;
}

function readJsonBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let failed = false;
    const fail = (error) => {
      if (failed) return;
      failed = true;
      reject(error);
    };
    req.on('data', (chunk) => {
      if (failed) return;
      size += chunk.length;
      if (size > limit) {
        fail(httpError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (failed) return;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = raw.trim() === '' ? null : JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          fail(httpError(400, 'BAD_REQUEST', 'Expected a JSON object'));
          return;
        }
        resolve(parsed);
      } catch {
        fail(httpError(400, 'BAD_REQUEST', 'Invalid JSON body'));
      }
    });
    req.on('error', (error) => fail(error));
  });
}

function maskAccessKeyId(id) {
  const value = String(id ?? '');
  if (value.length <= 8) return value.length <= 2 ? '…' : `${value.slice(0, 2)}…`;
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

function fingerprintOf(accessKeyId, accessKeySecret) {
  return createHash('sha256').update(`${accessKeyId}\u0000${accessKeySecret}`).digest('hex');
}

/** Stable, non-reversible account tag for the local history file (ID only). */
function accountTagOf(accessKeyId) {
  return createHash('sha256').update(`voucher-account\u0000${accessKeyId}`).digest('hex').slice(0, 16);
}

function toClientError(error) {
  if (error instanceof BssError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.upstreamCode ? { upstreamCode: error.upstreamCode } : {}),
      ...(error.httpStatus ? { httpStatus: error.httpStatus } : {}),
      ...(error.requestId ? { requestId: error.requestId } : {}),
    };
  }
  return { code: 'INTERNAL', message: error instanceof Error ? error.message : String(error) };
}

/**
 * Consecutive-failure backoff: base, 2×base, then 5×base capped at 5 minutes.
 * The delay never drops below the configured refresh interval.
 */
export function retryDelayMs(baseSeconds, attempts) {
  const base = Math.max(1, Number(baseSeconds) || 60) * 1000;
  const factor = attempts <= 1 ? 1 : attempts === 2 ? 2 : 5;
  return Math.max(base, Math.min(300000, base * factor));
}

function defaultDataDir() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(path.resolve(home), 'dsh-aliyun-voucher');
}

function parseCredentialRecord(record) {
  if (record === null || typeof record !== 'object') return null;
  if (record.kind !== 'api-key' || record.env === null || typeof record.env !== 'object') return null;
  const accessKeyId = typeof record.env[RECORD_ID_FIELD] === 'string' ? record.env[RECORD_ID_FIELD].trim() : '';
  const accessKeySecret = typeof record.env[RECORD_SECRET_FIELD] === 'string' ? record.env[RECORD_SECRET_FIELD].trim() : '';
  if (accessKeyId === '' || accessKeySecret === '') return null;
  return { accessKeyId, accessKeySecret };
}

export function apply(ctx, config) {
  const refreshSeconds = Number.isInteger(config?.refreshSeconds) && config.refreshSeconds >= 15 && config.refreshSeconds <= 3600
    ? config.refreshSeconds
    : 60;
  let endpoint = DEFAULT_ENDPOINT;
  try {
    const candidate = new URL(String(config?.endpoint ?? DEFAULT_ENDPOINT));
    if (candidate.protocol === 'https:') endpoint = candidate.toString();
  } catch {
    // Invalid endpoint falls back to the China-region default.
  }
  // Official daily bills give past days' real usage; disabling falls back to
  // local balance snapshots only.
  const officialBillsEnabled = config?.officialBills !== false;
  const dataDir = defaultDataDir();
  const historyFile = path.join(dataDir, 'history.json');
  const billFile = path.join(dataDir, 'bills.json');

  let cache = null; // { fingerprint, at, payload }
  let inflight = null; // { fingerprint, promise }
  let failure = null; // { fingerprint, attempts, error, nextRetryAt }
  let lastForceAt = 0;
  let historyState = null;
  let historyAccount = null;
  let billState = null;
  let billAccount = null;
  let billRetryAt = 0;

  function warn(message) {
    try { ctx.logger?.warn?.(`[dsh-aliyun-voucher] ${message}`); } catch { /* logging is best effort */ }
  }

  async function readCredentials() {
    // New layout: one record written atomically.
    const record = parseCredentialRecord(await ctx.credentials.readRecord(CREDENTIALS_RECORD_KEY));
    if (record !== null) return record;
    // Legacy layout: two named references (or environment variables).
    const [idHit, secretHit] = await Promise.all([
      ctx.credentials.resolve(ACCESS_KEY_ID_REF),
      ctx.credentials.resolve(ACCESS_KEY_SECRET_REF),
    ]);
    const accessKeyId = idHit?.value?.trim() ?? '';
    const accessKeySecret = secretHit?.value?.trim() ?? '';
    if (accessKeyId === '' || accessKeySecret === '') return null;
    return { accessKeyId, accessKeySecret };
  }

  async function clearLegacyRefs() {
    for (const ref of [ACCESS_KEY_ID_REF, ACCESS_KEY_SECRET_REF]) {
      try { await ctx.credentials.unset(ref); } catch (error) {
        warn(`legacy credential reference cleanup failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  function recordHistorySnapshot(accessKeyId, result, at) {
    const account = accountTagOf(accessKeyId);
    try {
      if (historyState === null || historyAccount !== account) {
        historyState = loadHistory(historyFile, account);
        historyAccount = account;
      }
      const previous = historyState;
      const next = recordSnapshot(previous, { t: at, total: result.total, count: result.count });
      if (next !== previous) {
        historyState = next;
        try {
          saveHistory(historyFile, account, next);
        } catch (error) {
          warn(`history could not be saved: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    } catch (error) {
      warn(`history update failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  function officialBillMap(accessKeyId) {
    if (!officialBillsEnabled || billState === null || billAccount !== accountTagOf(accessKeyId)) return {};
    return billDeductionMap(billState);
  }

  /**
   * Backfill/refresh official daily voucher deductions for the previous six
   * local days. Finalized days are fetched once and cached; yesterday is
   * re-checked at most hourly. Failures never fail the balance response: the
   * summary then falls back to local snapshots for those days.
   */
  async function refreshOfficialBills(creds, accessKeyId, nowMs) {
    if (!officialBillsEnabled) return;
    const account = accountTagOf(accessKeyId);
    try {
      if (billState === null || billAccount !== account) {
        billState = loadBillCache(billFile, account);
        billAccount = account;
        billRetryAt = 0;
      }
      const wallNow = Date.now();
      if (wallNow < billRetryAt) return;
      const dates = pastDateKeys(nowMs, 6);
      const missing = [];
      for (const date of dates) {
        const entry = billState.days[date];
        const valid = entry !== null && entry !== undefined
          && Number.isFinite(entry.deduction) && Number.isFinite(entry.fetchedAt);
        const isYesterday = date === dates[dates.length - 1];
        const freshEnough = valid && (!isYesterday || wallNow - entry.fetchedAt < YESTERDAY_REFRESH_MS);
        if (!freshEnough) missing.push(date);
      }
      if (missing.length === 0) return;
      const settled = await Promise.allSettled(missing.map(async (date) => ({
        date,
        deduction: await queryDailyVoucherDeduction({
          accessKeyId: creds.accessKeyId,
          accessKeySecret: creds.accessKeySecret,
          date,
          endpoint,
          timeoutMs: 12000,
        }),
      })));
      let changed = false;
      let firstError = null;
      for (const outcome of settled) {
        if (outcome.status === 'fulfilled') {
          if (billAccount === account) {
            billState.days[outcome.value.date] = {
              deduction: outcome.value.deduction,
              fetchedAt: Date.now(),
            };
            changed = true;
          }
        } else if (firstError === null) {
          firstError = outcome.reason;
        }
      }
      if (changed && billAccount === account) {
        billState = pruneBillCache(billState, nowMs);
        try {
          saveBillCache(billFile, account, billState);
        } catch (error) {
          warn(`bill cache could not be saved: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (firstError !== null) {
        billRetryAt = Date.now() + BILL_RETRY_MS;
        warn(`official daily bill query failed (will use local estimates for now): ${firstError instanceof Error ? firstError.message : String(firstError)}`);
      } else {
        billRetryAt = 0;
      }
    } catch (error) {
      billRetryAt = Date.now() + BILL_RETRY_MS;
      warn(`official daily bill refresh failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function buildHistorySummary(creds, accessKeyId, at) {
    await refreshOfficialBills(creds, accessKeyId, at);
    return summarizeHistory(historyState ?? emptyHistory(), at, officialBillMap(accessKeyId));
  }

  function successPayload(result, masked, history, at) {
    return {
      ok: true,
      configured: true,
      accessKeyIdMasked: masked,
      total: result.total,
      count: result.count,
      vouchers: result.vouchers,
      fetchedAt: new Date(at).toISOString(),
      stale: false,
      refreshSeconds,
      history,
    };
  }

  function backoffOutcome(credsFingerprint, masked, failureState) {
    const retryAt = new Date(failureState.nextRetryAt).toISOString();
    if (cache !== null && cache.fingerprint === credsFingerprint) {
      return {
        ...cache.payload, stale: true, warning: failureState.error, refreshSeconds,
        retryAt, backingOff: true,
      };
    }
    return {
      ok: false, configured: true, accessKeyIdMasked: masked, error: failureState.error,
      refreshSeconds, retryAt, backingOff: true,
    };
  }

  async function getBalance(forceRequested) {
    let creds;
    try {
      creds = await readCredentials();
    } catch (error) {
      return {
        ok: false, configured: true, refreshSeconds,
        error: { code: 'CREDENTIAL_ERROR', message: error instanceof Error ? error.message : String(error) },
      };
    }
    if (creds === null) {
      return { ok: false, configured: false, refreshSeconds, error: { code: 'NOT_CONFIGURED', message: 'AccessKey is not configured' } };
    }
    const fingerprint = fingerprintOf(creds.accessKeyId, creds.accessKeySecret);
    const masked = maskAccessKeyId(creds.accessKeyId);
    if (cache !== null && cache.fingerprint !== fingerprint) cache = null;
    if (failure !== null && failure.fingerprint !== fingerprint) failure = null;
    if (inflight !== null && inflight.fingerprint !== fingerprint) inflight = null;

    const now = Date.now();
    let force = forceRequested;
    let refreshThrottled = false;
    if (forceRequested) {
      if (now - lastForceAt < FORCE_MIN_INTERVAL_MS) {
        force = false;
        refreshThrottled = true;
      } else {
        lastForceAt = now;
      }
    }
    const throttledExtras = () => (refreshThrottled
      ? { refreshThrottled: true, retryInMs: Math.max(0, FORCE_MIN_INTERVAL_MS - (now - lastForceAt)) }
      : {});

    // A manual refresh that is inside the cooldown falls through to the normal
    // cache/backoff path, so repeated clicks never add upstream traffic.
    if (!force && cache !== null && cache.fingerprint === fingerprint && now - cache.at < refreshSeconds * 1000) {
      return { ...cache.payload, fromCache: true, ...throttledExtras() };
    }
    if (!force && failure !== null && failure.fingerprint === fingerprint && now < failure.nextRetryAt) {
      return backoffOutcome(fingerprint, masked, failure);
    }
    if (inflight !== null && inflight.fingerprint === fingerprint) {
      const shared = await inflight.promise;
      return refreshThrottled && shared?.ok ? { ...shared, ...throttledExtras() } : shared;
    }

    const promise = (async () => {
      try {
        const result = await queryCashCoupons({
          accessKeyId: creds.accessKeyId,
          accessKeySecret: creds.accessKeySecret,
          endpoint,
          timeoutMs: 15000,
        });
        const at = Date.now();
        failure = null;
        recordHistorySnapshot(creds.accessKeyId, result, at);
        const history = await buildHistorySummary(creds, creds.accessKeyId, at);
        const payload = successPayload(result, masked, history, at);
        cache = { fingerprint, at: Date.now(), payload };
        return payload;
      } catch (error) {
        const clientError = toClientError(error);
        const attempts = (failure !== null && failure.fingerprint === fingerprint ? failure.attempts : 0) + 1;
        const at = Date.now();
        const failureState = {
          fingerprint, attempts, error: clientError,
          nextRetryAt: at + retryDelayMs(refreshSeconds, attempts),
        };
        failure = failureState;
        return backoffOutcome(fingerprint, masked, failureState);
      }
    })();
    inflight = { fingerprint, promise };
    promise.finally(() => { if (inflight?.promise === promise) inflight = null; });
    return promise;
  }

  async function handleBalance(req, res) {
    if (!allowMethod(req, res, 'GET')) return;
    const requestUrl = new URL(req.url ?? '/', 'http://localhost');
    const force = requestUrl.searchParams.get('refresh') === '1';
    const payload = await getBalance(force);
    sendJson(res, 200, payload);
  }

  async function handleSaveCredentials(req, res) {
    const essence = String(req.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase();
    if (essence !== 'application/json') {
      throw httpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'content-type must be application/json');
    }
    const body = await readJsonBody(req);
    const accessKeyId = typeof body.accessKeyId === 'string' ? body.accessKeyId.trim() : '';
    const accessKeySecret = typeof body.accessKeySecret === 'string' ? body.accessKeySecret.trim() : '';
    if (accessKeyId === '' || accessKeySecret === '') {
      throw httpError(400, 'BAD_REQUEST', 'AccessKey ID and AccessKey Secret are required');
    }
    if (accessKeyId.length > 128 || accessKeySecret.length > 256 || /[\r\n\t]/.test(accessKeyId) || /[\r\n\t]/.test(accessKeySecret)) {
      throw httpError(400, 'BAD_REQUEST', 'AccessKey value is malformed');
    }

    // Validate with one read-only call before storing; a bad key never replaces
    // a working stored key.
    let result;
    try {
      result = await queryCashCoupons({ accessKeyId, accessKeySecret, endpoint, timeoutMs: 15000 });
    } catch (error) {
      sendJson(res, 200, { ok: false, error: toClientError(error) });
      return;
    }
    try {
      // One record, one serialized write: ID and Secret always change together.
      await ctx.credentials.modifyRecord(CREDENTIALS_RECORD_KEY, async () => ({
        kind: 'api-key',
        env: {
          [RECORD_ID_FIELD]: accessKeyId,
          [RECORD_SECRET_FIELD]: accessKeySecret,
        },
      }));
    } catch (error) {
      throw httpError(500, 'STORAGE_ERROR', `Could not save credentials: ${error instanceof Error ? error.message : String(error)}`);
    }
    await clearLegacyRefs();
    const at = Date.now();
    failure = null;
    lastForceAt = at;
    const fingerprint = fingerprintOf(accessKeyId, accessKeySecret);
    recordHistorySnapshot(accessKeyId, result, at);
    const history = await buildHistorySummary({ accessKeyId, accessKeySecret }, accessKeyId, at);
    const payload = successPayload(result, maskAccessKeyId(accessKeyId), history, at);
    cache = { fingerprint, at: Date.now(), payload };
    sendJson(res, 200, { ok: true, balance: payload });
  }

  async function handleClearCredentials(req, res) {
    try {
      await ctx.credentials.deleteRecord(CREDENTIALS_RECORD_KEY);
    } catch (error) {
      throw httpError(500, 'STORAGE_ERROR', `Could not clear credentials: ${error instanceof Error ? error.message : String(error)}`);
    }
    await clearLegacyRefs();
    cache = null;
    inflight = null;
    failure = null;
    lastForceAt = 0;
    sendJson(res, 200, { ok: true });
  }

  async function handleCredentials(req, res) {
    if (req.method === 'POST') return handleSaveCredentials(req, res);
    if (req.method === 'DELETE') return handleClearCredentials(req, res);
    res.setHeader('Allow', 'POST, DELETE');
    sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST or DELETE' } });
  }

  const guard = handler => async (req, res, peer) => {
    if (peer?.principal?.kind !== 'owner') {
      sendJson(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: 'Owner access required' } });
      return;
    }
    try {
      await handler(req, res);
    } catch (error) {
      const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
      if (status >= 500) {
        warn('request failed: ' + (error instanceof Error ? error.message : String(error)));
      }
      if (res.headersSent) {
        try { res.end(); } catch { /* connection already gone */ }
        return;
      }
      sendJson(res, status, {
        ok: false,
        error: {
          code: error?.code ?? 'INTERNAL',
          message: error?.expose === true ? String(error.message) : 'Internal plugin error',
        },
      });
    }
  };

  const routes = [
    ['GET', `${ROUTE_PREFIX}/balance`, handleBalance],
    ['POST/DELETE', `${ROUTE_PREFIX}/credentials`, handleCredentials],
  ];
  for (const [method, pathname, handler] of routes) {
    ctx.effect(
      () => ctx.webServer.register({ kind: 'exact', path: pathname, auth: 'required', handler: guard(handler) }),
      `dsh-aliyun-voucher: ${method} ${pathname}`,
    );
  }
}
