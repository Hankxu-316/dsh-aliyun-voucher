/**
 * Host half of dsh-aliyun-voucher.
 *
 * It owns the Alibaba Cloud AccessKey (via DSH's credential service), signs
 * the BSS OpenAPI request on this machine, caches the result briefly and
 * serves three owner-only JSON routes to the Client half below the composer.
 */
import { createHash } from 'node:crypto';
import { BssError, DEFAULT_ENDPOINT, queryCashCoupons } from './lib/bss.mjs';

export const name = 'dsh-aliyun-voucher';
export const inject = ['webServer', 'credentials'];

const ROUTE_PREFIX = '/dsh-aliyun-voucher/api';
const ACCESS_KEY_ID_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID';
const ACCESS_KEY_SECRET_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET';
const MAX_BODY_BYTES = 16384;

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

  let cache = null; // { fingerprint, at, payload }
  let inflight = null; // { fingerprint, promise }

  async function readCredentials() {
    const [idHit, secretHit] = await Promise.all([
      ctx.credentials.resolve(ACCESS_KEY_ID_REF),
      ctx.credentials.resolve(ACCESS_KEY_SECRET_REF),
    ]);
    const accessKeyId = idHit?.value?.trim() ?? '';
    const accessKeySecret = secretHit?.value?.trim() ?? '';
    if (accessKeyId === '' || accessKeySecret === '') return null;
    return { accessKeyId, accessKeySecret };
  }

  function resetCache() {
    cache = null;
    inflight = null;
  }

  function successPayload(result, masked) {
    return {
      ok: true,
      configured: true,
      accessKeyIdMasked: masked,
      total: result.total,
      count: result.count,
      vouchers: result.vouchers,
      fetchedAt: new Date().toISOString(),
      stale: false,
      refreshSeconds,
    };
  }

  async function getBalance(force) {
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
    if (inflight !== null && inflight.fingerprint !== fingerprint) inflight = null;

    const now = Date.now();
    if (!force && cache !== null && cache.fingerprint === fingerprint && now - cache.at < refreshSeconds * 1000) {
      return { ...cache.payload, fromCache: true };
    }
    if (inflight !== null && inflight.fingerprint === fingerprint) return inflight.promise;

    const promise = (async () => {
      try {
        const result = await queryCashCoupons({
          accessKeyId: creds.accessKeyId,
          accessKeySecret: creds.accessKeySecret,
          endpoint,
          timeoutMs: 15000,
        });
        const payload = successPayload(result, masked);
        cache = { fingerprint, at: Date.now(), payload };
        return payload;
      } catch (error) {
        const clientError = toClientError(error);
        if (cache !== null && cache.fingerprint === fingerprint) {
          return { ...cache.payload, stale: true, warning: clientError, refreshSeconds };
        }
        return { ok: false, configured: true, accessKeyIdMasked: masked, error: clientError, refreshSeconds };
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
    let payload;
    try {
      result = await queryCashCoupons({ accessKeyId, accessKeySecret, endpoint, timeoutMs: 15000 });
      payload = successPayload(result, maskAccessKeyId(accessKeyId));
    } catch (error) {
      sendJson(res, 200, { ok: false, error: toClientError(error) });
      return;
    }
    try {
      await ctx.credentials.set(ACCESS_KEY_ID_REF, accessKeyId);
      await ctx.credentials.set(ACCESS_KEY_SECRET_REF, accessKeySecret);
    } catch (error) {
      throw httpError(500, 'STORAGE_ERROR', `Could not save credentials: ${error instanceof Error ? error.message : String(error)}`);
    }
    cache = null;
    inflight = null;
    const fingerprint = fingerprintOf(accessKeyId, accessKeySecret);
    cache = { fingerprint, at: Date.now(), payload };
    sendJson(res, 200, { ok: true, balance: payload });
  }

  async function handleClearCredentials(req, res) {
    try {
      await ctx.credentials.unset(ACCESS_KEY_ID_REF);
      await ctx.credentials.unset(ACCESS_KEY_SECRET_REF);
    } catch (error) {
      throw httpError(500, 'STORAGE_ERROR', `Could not clear credentials: ${error instanceof Error ? error.message : String(error)}`);
    }
    resetCache();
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
        try { ctx.logger?.warn?.('[dsh-aliyun-voucher] request failed: ' + (error instanceof Error ? error.message : String(error))); } catch { /* logging is best effort */ }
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
    ["GET", `${ROUTE_PREFIX}/balance`, handleBalance],
    ["POST/DELETE", `${ROUTE_PREFIX}/credentials`, handleCredentials],
  ];
  for (const [method, path, handler] of routes) {
    ctx.effect(
      () => ctx.webServer.register({ kind: 'exact', path, auth: 'required', handler: guard(handler) }),
      `dsh-aliyun-voucher: ${method} ${path}`,
    );
  }
}
