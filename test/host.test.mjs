import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { apply, retryDelayMs } from '../index.js';

const ID_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID';
const SECRET_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET';
const RECORD_ENV_ID = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID';
const RECORD_ENV_SECRET = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET';
const RECORD_KEY = 'dsh-aliyun-voucher/aliyun';
const BASE = '/dsh-aliyun-voucher/api';
const TEST_SECRET = 'super-secret-value';

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-aliyun-voucher-test-'));
after(() => { fs.rmSync(scratch, { recursive: true, force: true }); });

function setupHost(config = {}, homeDir) {
  const home = homeDir ?? fs.mkdtempSync(path.join(scratch, 'home-'));
  process.env.DSH_HOME = home;
  const routes = new Map();
  const store = new Map();
  const records = new Map();
  const warnings = [];
  const ops = [];
  const ctx = {
    effect(fn) { return fn(); },
    logger: { warn(...args) { warnings.push(args.join(' ')); } },
    webServer: {
      register(route) {
        assert.ok(!routes.has(route.path), 'duplicate route ' + route.path);
        routes.set(route.path, route);
        return () => { routes.delete(route.path); };
      },
    },
    credentials: {
      async resolve(ref) { return store.has(ref) && store.get(ref) !== '' ? { value: store.get(ref), source: 'stored' } : undefined; },
      async set(ref, value) { ops.push({ op: 'set', ref }); store.set(ref, value); },
      async unset(ref) { ops.push({ op: 'unset', ref }); store.delete(ref); },
      async readRecord(key) { return records.get(key); },
      async modifyRecord(key, mutate) {
        ops.push({ op: 'modifyRecord', key });
        const current = records.get(key);
        const next = await mutate(current);
        if (next === undefined) return current;
        const copy = JSON.parse(JSON.stringify(next));
        records.set(key, copy);
        return copy;
      },
      async deleteRecord(key) { ops.push({ op: 'deleteRecord', key }); records.delete(key); },
    },
  };
  apply(ctx, { refreshSeconds: 60, endpoint: 'https://business.aliyuncs.com', officialBills: false, ...config });
  return { ctx, routes, store, records, warnings, ops, home };
}

function createResponse() {
  return {
    statusCode: null,
    headers: {},
    headersSent: false,
    body: '',
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    writeHead(status, headers) {
      this.statusCode = status;
      this.headersSent = true;
      for (const [name, value] of Object.entries(headers ?? {})) this.headers[name.toLowerCase()] = value;
    },
    end(chunk) { if (chunk !== undefined) this.body += String(chunk); },
  };
}

async function invoke(host, { method = 'GET', path: requestPath, body, rawBody, headers = {}, peer = { principal: { kind: 'owner' } } }) {
  const route = host.routes.get(requestPath.split('?')[0]);
  assert.ok(route, 'route registered: ' + requestPath);
  const payload = rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined;
  const req = Readable.from(payload === undefined ? [] : [Buffer.from(payload)]);
  req.method = method;
  req.url = requestPath;
  req.headers = {
    ...(payload !== undefined ? { 'content-type': 'application/json' } : {}),
    ...headers,
  };
  const res = createResponse();
  await route.handler(req, res, peer);
  let json = null;
  try { json = JSON.parse(res.body); } catch { /* not JSON */ }
  return { status: res.statusCode, headers: res.headers, body: res.body, json };
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
}

function stubFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return handler(String(url), init, calls.length);
  };
  return { calls, restore() { globalThis.fetch = original; } };
}

function successfulPayload(coupons, requestId = 'req-ok') {
  return {
    RequestId: requestId, Success: true, Code: 'Success', Message: 'successful',
    Data: { CashCoupon: coupons },
  };
}

function withFakeNow(startMs, body) {
  const realNow = Date.now;
  let current = startMs;
  Date.now = () => current;
  const api = { advance(ms) { current += ms; }, at() { return current; } };
  return Promise.resolve().then(() => body(api)).finally(() => { Date.now = realNow; });
}

const SAMPLE_COUPON = {
  CashCouponId: 1, Balance: '281.25', NominalValue: '300.00', Status: 'Available',
  Description: '高校计划学生代金券', ExpiryTime: '2027-03-01T23:59:59Z',
};
const ID = 'LTAI5tTestKeyId1234';

test('retryDelayMs backs off 1x, 2x then 5x capped at five minutes', () => {
  assert.equal(retryDelayMs(60, 1), 60000);
  assert.equal(retryDelayMs(60, 2), 120000);
  assert.equal(retryDelayMs(60, 3), 300000);
  assert.equal(retryDelayMs(60, 9), 300000);
  assert.equal(retryDelayMs(15, 1), 15000);
  assert.equal(retryDelayMs(15, 2), 30000);
  assert.equal(retryDelayMs(15, 3), 75000);
  assert.equal(retryDelayMs(3600, 3), 3600000, 'backoff never goes below the configured interval');
});

test('startup registers two physical routes and reports unconfigured state', async () => {
  const host = setupHost();
  assert.deepEqual([...host.routes.keys()].sort(), [`${BASE}/balance`, `${BASE}/credentials`]);
  for (const route of host.routes.values()) {
    assert.equal(route.kind, 'exact');
    assert.equal(route.auth, 'required');
  }
  const result = await invoke(host, { path: `${BASE}/balance` });
  assert.equal(result.status, 200);
  assert.equal(result.json.ok, false);
  assert.equal(result.json.configured, false);
  assert.equal(result.json.error.code, 'NOT_CONFIGURED');
  assert.equal(result.json.refreshSeconds, 60);
});

test('non-owner peers are refused on every method', async () => {
  const host = setupHost();
  for (const [method, pathname] of [['GET', `${BASE}/balance`], ['POST', `${BASE}/credentials`], ['DELETE', `${BASE}/credentials`]]) {
    const result = await invoke(host, { method, path: pathname, peer: { principal: { kind: 'visitor' } } });
    assert.equal(result.status, 403, method + ' ' + pathname);
    assert.equal(result.json.error.code, 'FORBIDDEN');
  }
  const anonymous = await invoke(host, { path: `${BASE}/balance`, peer: null });
  assert.equal(anonymous.status, 403);
});

test('invalid methods, media types and bodies are rejected with JSON errors', async () => {
  const host = setupHost();
  const wrongMethod = await invoke(host, { method: 'PUT', path: `${BASE}/credentials` });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.allow, 'POST, DELETE');
  assert.equal(wrongMethod.json.error.code, 'METHOD_NOT_ALLOWED');

  const wrongMedia = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, rawBody: '{}', headers: { 'content-type': 'text/plain' } });
  assert.equal(wrongMedia.status, 415);
  assert.equal(wrongMedia.json.error.code, 'UNSUPPORTED_MEDIA_TYPE');

  const badJson = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, rawBody: '{not json', headers: { 'content-type': 'application/json' } });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.json.error.code, 'BAD_REQUEST');

  const missing = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: ' ', accessKeySecret: '' } });
  assert.equal(missing.status, 400);

  const huge = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, rawBody: JSON.stringify({ accessKeyId: ID, accessKeySecret: 'x'.repeat(20000) }), headers: { 'content-type': 'application/json' } });
  assert.equal(huge.status, 413);
  assert.equal(huge.json.error.code, 'PAYLOAD_TOO_LARGE');
});

test('bad credentials are reported and never stored', async () => {
  const host = setupHost();
  const stub = stubFetch(async () => jsonResponse(404, { RequestId: 'req-bad', Code: 'InvalidAccessKeyId.NotFound', Message: 'Specified access key is not found.' }));
  try {
    const result = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: 'LTAI-bad-id', accessKeySecret: 'bad-secret-value' } });
    assert.equal(result.status, 200);
    assert.equal(result.json.ok, false);
    assert.equal(result.json.error.upstreamCode, 'InvalidAccessKeyId.NotFound');
    assert.equal(result.json.error.requestId, 'req-bad');
    assert.equal(host.store.size, 0);
    assert.equal(host.records.size, 0);
    assert.equal(stub.calls.length, 1);
  } finally { stub.restore(); }
});

test('saving writes one atomic credential record, caches, backs off on failure, and recovers', async () => {
  const host = setupHost();
  const stub = stubFetch(async (url, init, call) => {
    if (call === 1) return jsonResponse(200, successfulPayload([SAMPLE_COUPON]));
    if (call === 2) return jsonResponse(400, { RequestId: 'req-throttle', Code: 'Throttling.User', Message: 'Request was denied due to flow control.' });
    return jsonResponse(200, successfulPayload([{ ...SAMPLE_COUPON, Balance: '250.00' }]));
  });
  try {
    await withFakeNow(Date.parse('2026-12-15T02:00:00Z'), async (clock) => {
      // 02:00Z is 10:00 local in China; use local wall time for history day boundaries.
      const saved = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: ID, accessKeySecret: TEST_SECRET } });
      assert.equal(saved.status, 200);
      assert.equal(saved.json.ok, true);
      assert.equal(saved.json.balance.total, 281.25);
      assert.equal(saved.json.balance.count, 1);
      assert.equal(saved.json.balance.vouchers[0].description, '高校计划学生代金券');
      assert.equal(saved.json.balance.stale, false);
      assert.equal(saved.json.balance.accessKeyIdMasked, 'LTAI…1234');
      assert.ok(!saved.body.includes(TEST_SECRET), 'response must not echo the secret');
      assert.ok(!saved.body.includes(ID), 'response must not echo the full AccessKey ID');
      assert.deepEqual(host.records.get(RECORD_KEY), {
        kind: 'api-key',
        env: { [RECORD_ENV_ID]: ID, [RECORD_ENV_SECRET]: TEST_SECRET },
      });
      assert.equal(host.store.size, 0, 'legacy refs are cleared after the record is stored');
      assert.equal(host.ops.filter(op => op.op === 'modifyRecord').length, 1, 'ID and Secret are written together');
      assert.equal(host.ops.filter(op => op.op === 'set').length, 0, 'no two-step legacy write');
      assert.equal(stub.calls.length, 1);
      assert.equal(new URL(stub.calls[0].url).searchParams.get('Action'), 'QueryCashCoupons');

      // Fresh cache hit: no additional upstream call.
      const cached = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(cached.json.ok, true);
      assert.equal(cached.json.fromCache, true);
      assert.equal(cached.json.total, 281.25);
      assert.equal(cached.json.history.todayUsed, 0);
      assert.equal(cached.json.history.daily.length, 7);
      assert.equal(cached.json.history.daily[6].isToday, true);
      assert.equal(stub.calls.length, 1);

      // A forced refresh inside the cooldown is merged into the cached answer.
      clock.advance(5000);
      const throttled = await invoke(host, { path: `${BASE}/balance?refresh=1` });
      assert.equal(throttled.json.ok, true);
      assert.equal(throttled.json.refreshThrottled, true);
      assert.equal(throttled.json.retryInMs, 5000);
      assert.equal(throttled.json.total, 281.25);
      assert.equal(stub.calls.length, 1);

      // After the cooldown a manual refresh reaches Alibaba; this one fails and
      // the previous good value is retained as stale with a retry time.
      clock.advance(5000);
      const forced = await invoke(host, { path: `${BASE}/balance?refresh=1` });
      assert.equal(stub.calls.length, 2);
      assert.equal(forced.json.ok, true);
      assert.equal(forced.json.stale, true);
      assert.equal(forced.json.total, 281.25);
      assert.equal(forced.json.warning.upstreamCode, 'Throttling.User');
      assert.equal(forced.json.backingOff, true);
      assert.equal(Date.parse(forced.json.retryAt), clock.at() + 60000);
      assert.ok(!JSON.stringify(forced.json).includes(TEST_SECRET));

      // Inside the backoff window the normal poll is answered from the stale
      // result without touching Alibaba again.
      clock.advance(59000);
      const backedOff = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(stub.calls.length, 2);
      assert.equal(backedOff.json.ok, true);
      assert.equal(backedOff.json.stale, true);
      assert.equal(backedOff.json.backingOff, true);

      // Once the window expires the next poll reaches Alibaba and recovers.
      clock.advance(1000);
      const refreshed = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(stub.calls.length, 3);
      assert.equal(refreshed.json.ok, true);
      assert.equal(refreshed.json.stale, false);
      assert.equal(refreshed.json.total, 250);
      assert.equal(refreshed.json.history.todayUsed, 31.25);
      assert.equal(refreshed.json.history.weekUsed, 31.25);
      assert.equal(refreshed.json.history.daily[6].used, 31.25);
      assert.ok(refreshed.json.fetchedAt !== undefined);

      // The history file holds amounts only — no AccessKey ID or Secret.
      const historyFile = path.join(host.home, 'dsh-aliyun-voucher', 'history.json');
      const stored = fs.readFileSync(historyFile, 'utf8');
      assert.ok(!stored.includes(ID));
      assert.ok(!stored.includes(TEST_SECRET));
      assert.equal(JSON.parse(stored).snapshots.length, 2);

      const cleared = await invoke(host, { method: 'DELETE', path: `${BASE}/credentials` });
      assert.equal(cleared.json.ok, true);
      assert.equal(host.records.size, 0);
      assert.equal(host.store.size, 0);
      const afterClear = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(afterClear.json.configured, false);
      assert.equal(stub.calls.length, 3);
    });
  } finally { stub.restore(); }
});

test('a storage failure during save leaves any previous credential record untouched', async () => {
  const host = setupHost();
  host.records.set(RECORD_KEY, { kind: 'api-key', env: { [RECORD_ENV_ID]: 'LTAIoldKey00000000', [RECORD_ENV_SECRET]: 'old-secret' } });
  host.ctx.credentials.modifyRecord = async () => { throw new Error('disk full'); };
  const stub = stubFetch(async () => jsonResponse(200, successfulPayload([SAMPLE_COUPON])));
  try {
    const saved = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: ID, accessKeySecret: TEST_SECRET } });
    assert.equal(saved.status, 500);
    assert.equal(saved.json.error.code, 'STORAGE_ERROR');
    assert.deepEqual(host.records.get(RECORD_KEY), { kind: 'api-key', env: { [RECORD_ENV_ID]: 'LTAIoldKey00000000', [RECORD_ENV_SECRET]: 'old-secret' } });
    assert.ok(!saved.body.includes(TEST_SECRET));
  } finally { stub.restore(); }
});

test('0.1.x named references still work and are replaced by one record on next save', async () => {
  const host = setupHost();
  host.store.set(ID_REF, ID);
  host.store.set(SECRET_REF, TEST_SECRET);
  const stub = stubFetch(async () => jsonResponse(200, successfulPayload([SAMPLE_COUPON])));
  try {
    const legacyRead = await invoke(host, { path: `${BASE}/balance` });
    assert.equal(legacyRead.json.ok, true);
    assert.equal(legacyRead.json.total, 281.25);
    assert.equal(stub.calls.length, 1);

    host.store.set(ID_REF, ID);
    host.store.set(SECRET_REF, TEST_SECRET);
    const saved = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: ID, accessKeySecret: TEST_SECRET } });
    assert.equal(saved.json.ok, true);
    assert.equal(host.records.size, 1);
    assert.equal(host.store.size, 0);
    assert.equal(stub.calls.length, 2);
  } finally { stub.restore(); }
});

test('network errors return JSON without secrets and follow the same backoff', async () => {
  const host = setupHost();
  host.records.set(RECORD_KEY, { kind: 'api-key', env: { [RECORD_ENV_ID]: ID, [RECORD_ENV_SECRET]: TEST_SECRET } });
  const stub = stubFetch(async () => { throw new Error('socket hang up'); });
  try {
    await withFakeNow(Date.parse('2026-12-15T04:00:00Z'), async (clock) => {
      const first = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(first.status, 200);
      assert.equal(first.json.ok, false);
      assert.equal(first.json.configured, true);
      assert.equal(first.json.error.code, 'NETWORK_ERROR');
      assert.equal(first.json.backingOff, true);
      assert.equal(Date.parse(first.json.retryAt), clock.at() + 60000);
      assert.ok(!first.body.includes(TEST_SECRET));
      assert.ok(!first.body.includes(ID));
      assert.equal(stub.calls.length, 1);

      // Inside the first backoff: no upstream request at all.
      clock.advance(30000);
      const waiting = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(waiting.json.backingOff, true);
      assert.equal(waiting.json.error.code, 'NETWORK_ERROR');
      assert.equal(stub.calls.length, 1);

      // After the window: second failure schedules a longer delay (2x).
      clock.advance(31000);
      const second = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(stub.calls.length, 2);
      assert.equal(Date.parse(second.json.retryAt), clock.at() + 120000);

      // Third consecutive failure uses the 5-minute cap.
      clock.advance(120000);
      const third = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(stub.calls.length, 3);
      assert.equal(Date.parse(third.json.retryAt), clock.at() + 300000);

      // A manual retry after the 10s cooldown bypasses the backoff immediately.
      clock.advance(11000);
      const manual = await invoke(host, { path: `${BASE}/balance?refresh=1` });
      assert.equal(stub.calls.length, 4);
      assert.equal(manual.json.backingOff, true);
    });
  } finally { stub.restore(); }
});

test('history survives a plugin reload and is scoped to the AccessKey account', async () => {
  const home = fs.mkdtempSync(path.join(scratch, 'persist-'));
  const stub = stubFetch(async (url, init, call) => jsonResponse(200, successfulPayload(call === 1
    ? [SAMPLE_COUPON]
    : [{ ...SAMPLE_COUPON, Balance: '260.00' }])));
  try {
    await withFakeNow(Date.parse('2026-12-15T02:00:00Z'), async (clock) => {
      const firstHost = setupHost({}, home);
      const saved = await invoke(firstHost, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: ID, accessKeySecret: TEST_SECRET } });
      assert.equal(saved.json.balance.history.todayUsed, 0);

      // Simulate a fresh Host instance: same DSH_HOME, record still in the store.
      clock.advance(120000);
      const secondHost = setupHost({}, home);
      secondHost.records.set(RECORD_KEY, firstHost.records.get(RECORD_KEY));
      const again = await invoke(secondHost, { path: `${BASE}/balance?refresh=1` });
      assert.equal(again.json.ok, true);
      assert.equal(again.json.total, 260);
      assert.equal(again.json.history.todayUsed, 21.25, 'opening snapshot came from the persisted file');

      // A different AccessKey ID starts a clean history for that account.
      const other = setupHost({}, home);
      other.records.set(RECORD_KEY, { kind: 'api-key', env: { [RECORD_ENV_ID]: 'LTAIotherKey999999', [RECORD_ENV_SECRET]: 'other-secret' } });
      const fresh = await invoke(other, { path: `${BASE}/balance` });
      assert.equal(fresh.json.history.todayUsed, 0);
    });
  } finally { stub.restore(); }
});

test('official daily bills supply yesterday usage and are cached; today stays a local estimate', async () => {
  const host = setupHost({ officialBills: true });
  const billDates = [];
  let balanceCalls = 0;
  const stub = stubFetch(async (url) => {
    const params = new URL(url).searchParams;
    const action = params.get('Action');
    if (action === 'DescribeInstanceBill') {
      const date = params.get('BillingDate');
      billDates.push(date);
      if (date === '2026-12-15') {
        return jsonResponse(200, {
          RequestId: 'bill-15', Success: true, Code: 'Success',
          Data: { TotalCount: 2, Items: [
            { ProductName: '大模型服务平台百炼', DeductedByCoupons: 4.92, DeductedByCashCoupons: 0.01 },
            { ProductName: '大模型服务平台百炼', DeductedByCoupons: 0, DeductedByCashCoupons: 0 },
          ] },
        });
      }
      return jsonResponse(200, { RequestId: 'bill-empty', Success: true, Code: 'Success', Data: { TotalCount: 0, Items: [] } });
    }
    assert.equal(action, 'QueryCashCoupons');
    balanceCalls += 1;
    return jsonResponse(200, successfulPayload([{ ...SAMPLE_COUPON, Balance: balanceCalls === 1 ? '294.44' : '294.25' }]));
  });
  try {
    await withFakeNow(new Date(2026, 11, 16, 1, 40, 0).getTime(), async (clock) => {
      const saved = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: ID, accessKeySecret: TEST_SECRET } });
      assert.equal(saved.json.ok, true);
      assert.equal(balanceCalls, 1);
      assert.deepEqual([...billDates].sort(), ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15']);
      const history = saved.json.balance.history;
      assert.equal(history.officialComplete, true);
      assert.equal(history.todayUsed, 0);
      assert.equal(history.weekUsed, 4.93);
      assert.equal(history.maxDailyUsed, 4.93);
      assert.deepEqual(history.daily.map(day => day.label), ['12-10', '12-11', '12-12', '12-13', '12-14', '12-15', '12-16']);
      assert.deepEqual(history.daily.map(day => day.used), [0, 0, 0, 0, 0, 4.93, 0]);
      assert.deepEqual(history.daily.map(day => day.source), ['bill', 'bill', 'bill', 'bill', 'bill', 'bill', 'local']);

      // Two minutes later the balance drops by 0.19: today's local estimate
      // increases while the cached official bills are not fetched again.
      clock.advance(120000);
      const later = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(balanceCalls, 2);
      assert.equal(billDates.length, 6, 'all six past days were cached');
      assert.equal(later.json.history.todayUsed, 0.19);
      assert.equal(later.json.history.weekUsed, 5.12);
      assert.equal(later.json.history.daily[5].used, 4.93);
      assert.equal(later.json.history.daily[6].used, 0.19);

      // Over an hour later only yesterday is re-checked for a possible late
      // bill settlement; finalized earlier days stay cached.
      clock.advance(3601000);
      const nextHour = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(nextHour.json.ok, true);
      assert.equal(balanceCalls, 3);
      assert.deepEqual(billDates.slice(6), ['2026-12-15']);

      const billFile = path.join(host.home, 'dsh-aliyun-voucher', 'bills.json');
      const stored = fs.readFileSync(billFile, 'utf8');
      assert.ok(!stored.includes(ID));
      assert.ok(!stored.includes(TEST_SECRET));
      const parsed = JSON.parse(stored);
      assert.equal(parsed.days['2026-12-15'].deduction, 4.93);
      assert.ok(!JSON.stringify(later.json).includes(TEST_SECRET));
    });
  } finally { stub.restore(); }
});

test('missing bill permission falls back to local estimates without failing the balance request', async () => {
  const host = setupHost({ officialBills: true });
  let billCalls = 0;
  const stub = stubFetch(async (url) => {
    const action = new URL(url).searchParams.get('Action');
    if (action === 'DescribeInstanceBill') {
      billCalls += 1;
      return jsonResponse(403, { RequestId: 'bill-denied', Code: 'NotAuthorized', Message: 'no permission for DescribeInstanceBill' });
    }
    return jsonResponse(200, successfulPayload([SAMPLE_COUPON]));
  });
  try {
    await withFakeNow(new Date(2026, 11, 16, 2, 0, 0).getTime(), async (clock) => {
      const saved = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: ID, accessKeySecret: TEST_SECRET } });
      assert.equal(saved.json.ok, true);
      assert.equal(billCalls, 6, 'one attempt per missing past day');
      const history = saved.json.balance.history;
      assert.equal(history.officialComplete, false);
      assert.equal(history.daily[5].source, 'none');
      assert.equal(history.daily[5].available, false);
      assert.equal(history.daily[6].source, 'local');
      assert.ok(host.warnings.some(line => line.includes('official daily bill query failed')));
      assert.ok(!JSON.stringify(saved.json).includes(TEST_SECRET));

      // Inside the bill retry cooldown no further bill calls are made.
      clock.advance(70000);
      const again = await invoke(host, { path: `${BASE}/balance` });
      assert.equal(again.json.ok, true);
      assert.equal(billCalls, 6);
    });
  } finally { stub.restore(); }
});
