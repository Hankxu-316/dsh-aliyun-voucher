import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { apply } from '../index.js';

const ID_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID';
const SECRET_REF = 'DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET';

function setupHost() {
  const routes = new Map();
  const store = new Map();
  const warnings = [];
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
      async set(ref, value) { store.set(ref, value); },
      async unset(ref) { store.delete(ref); },
    },
  };
  apply(ctx, { refreshSeconds: 60, endpoint: 'https://business.aliyuncs.com' });
  return { routes, store, warnings };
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

async function invoke(host, { method = 'GET', path, body, rawBody, headers = {}, peer = { principal: { kind: 'owner' } } }) {
  const route = host.routes.get(path.split('?')[0]);
  assert.ok(route, 'route registered: ' + path);
  const payload = rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined;
  const req = Readable.from(payload === undefined ? [] : [Buffer.from(payload)]);
  req.method = method;
  req.url = path;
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

const BASE = '/dsh-aliyun-voucher/api';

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

function successfulPayload(coupons) {
  return {
    RequestId: 'req-ok', Success: true, Code: 'Success', Message: 'successful',
    Data: { CashCoupon: coupons },
  };
}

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
  for (const [method, path] of [['GET', `${BASE}/balance`], ['POST', `${BASE}/credentials`], ['DELETE', `${BASE}/credentials`]]) {
    const result = await invoke(host, { method, path, peer: { principal: { kind: 'visitor' } } });
    assert.equal(result.status, 403, method + ' ' + path);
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

  const huge = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, rawBody: JSON.stringify({ accessKeyId: 'LTAI-test', accessKeySecret: 'x'.repeat(20000) }), headers: { 'content-type': 'application/json' } });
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
    assert.equal(stub.calls.length, 1);
  } finally { stub.restore(); }
});

test('saving verifies once, stores credentials privately, caches, and refreshes', async () => {
  const host = setupHost();
  const firstCoupon = { CashCouponId: 1, Balance: '281.25', NominalValue: '300.00', Status: 'Available', Description: '高校计划学生代金券', ExpiryTime: '2027-03-01T23:59:59Z' };
  const stub = stubFetch(async (url, init, call) => {
    if (call === 1) return jsonResponse(200, successfulPayload([firstCoupon]));
    if (call === 2) return jsonResponse(400, { RequestId: 'req-throttle', Code: 'Throttling.User', Message: 'Request was denied due to flow control.' });
    return jsonResponse(200, successfulPayload([{ ...firstCoupon, Balance: '250.00' }]));
  });
  try {
    const saved = await invoke(host, { method: 'POST', path: `${BASE}/credentials`, body: { accessKeyId: 'LTAI5tTestKeyId1234', accessKeySecret: 'super-secret-value' } });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.ok, true);
    assert.equal(saved.json.balance.total, 281.25);
    assert.equal(saved.json.balance.count, 1);
    assert.equal(saved.json.balance.vouchers[0].description, '高校计划学生代金券');
    assert.equal(saved.json.balance.stale, false);
    assert.equal(saved.json.balance.accessKeyIdMasked, 'LTAI…1234');
    assert.ok(!saved.body.includes('super-secret-value'), 'response must not echo the secret');
    assert.equal(host.store.get(ID_REF), 'LTAI5tTestKeyId1234');
    assert.equal(host.store.get(SECRET_REF), 'super-secret-value');
    assert.equal(stub.calls.length, 1);
    assert.equal(new URL(stub.calls[0].url).searchParams.get('Action'), 'QueryCashCoupons');

    // Fresh cache hit: no additional upstream call.
    const cached = await invoke(host, { path: `${BASE}/balance` });
    assert.equal(cached.json.ok, true);
    assert.equal(cached.json.fromCache, true);
    assert.equal(cached.json.total, 281.25);
    assert.equal(stub.calls.length, 1);

    // Forced refresh hits a throttling error: previous good value is returned as stale.
    const stale = await invoke(host, { path: `${BASE}/balance` });
    assert.equal(stub.calls.length, 1, 'GET without refresh query uses the cache');
    const forced = await invoke(host, { path: `${BASE}/balance?refresh=1` });
    assert.equal(stub.calls.length, 2);
    assert.equal(forced.json.ok, true);
    assert.equal(forced.json.stale, true);
    assert.equal(forced.json.total, 281.25);
    assert.equal(forced.json.warning.upstreamCode, 'Throttling.User');
    assert.ok(!JSON.stringify(forced.json).includes('super-secret-value'));

    const refreshed = await invoke(host, { path: `${BASE}/balance?refresh=1` });
    assert.equal(stub.calls.length, 3);
    assert.equal(refreshed.json.ok, true);
    assert.equal(refreshed.json.stale, false);
    assert.equal(refreshed.json.total, 250);
    assert.equal(refreshed.json.fetchedAt !== undefined, true);

    const cleared = await invoke(host, { method: 'DELETE', path: `${BASE}/credentials` });
    assert.equal(cleared.json.ok, true);
    assert.equal(host.store.size, 0);
    const afterClear = await invoke(host, { path: `${BASE}/balance` });
    assert.equal(afterClear.json.configured, false);
    assert.equal(stub.calls.length, 3);
  } finally { stub.restore(); }
});

test('network errors are returned as JSON without leaking internal details', async () => {
  const host = setupHost();
  host.store.set(ID_REF, 'LTAI5tTestKeyId1234');
  host.store.set(SECRET_REF, 'super-secret-value');
  const stub = stubFetch(async () => { throw new Error('socket hang up'); });
  try {
    const result = await invoke(host, { path: `${BASE}/balance` });
    assert.equal(result.status, 200);
    assert.equal(result.json.ok, false);
    assert.equal(result.json.configured, true);
    assert.equal(result.json.error.code, 'NETWORK_ERROR');
    assert.ok(!result.body.includes('super-secret-value'));
  } finally { stub.restore(); }
});
