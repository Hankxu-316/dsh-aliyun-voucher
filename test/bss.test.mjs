import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BssError, amountToNumber, buildRpcQuery, canonicalize, normalizeCashCoupons,
  percentEncode, queryCashCoupons, signRpc,
} from '../lib/bss.mjs';

test('percentEncode follows RFC 3986 for characters encodeURIComponent leaves alone', () => {
  assert.equal(percentEncode("a b*c!d'e(f)g~"), 'a%20b%2Ac%21d%27e%28f%29g~');
  assert.equal(percentEncode('2016-02-23T12:46:24Z'), '2016-02-23T12%3A46%3A24Z');
});

test('canonicalize sorts keys and drops undefined values', () => {
  assert.equal(canonicalize({ b: '2', a: '1', ignored: undefined, empty: null }), 'a=1&b=2');
});

test('RPC signature matches the published Alibaba Cloud DescribeRegions example', () => {
  const result = signRpc({
    Format: 'XML',
    Version: '2014-05-26',
    AccessKeyId: 'testid',
    SignatureMethod: 'HMAC-SHA1',
    Timestamp: '2016-02-23T12:46:24Z',
    SignatureVersion: '1.0',
    SignatureNonce: '3ee8c1b8-83d3-44af-a94f-4e0ad82fd6cf',
    Action: 'DescribeRegions',
  }, 'testsecret');
  assert.equal(result.signature, 'OLeaidS1JvxuMvnyHOwuJ+uX5qY=');
});

test('buildRpcQuery emits a bounded, signed QueryCashCoupons request', () => {
  const query = buildRpcQuery({
    action: 'QueryCashCoupons',
    accessKeyId: 'testid',
    accessKeySecret: 'testsecret',
    params: { EffectiveOrNot: 'true' },
    date: new Date('2026-12-15T12:00:00.000Z'),
    nonce: 'fixed-nonce',
  });
  const parsed = new URLSearchParams(query);
  assert.equal(parsed.get('Action'), 'QueryCashCoupons');
  assert.equal(parsed.get('Version'), '2017-12-14');
  assert.equal(parsed.get('EffectiveOrNot'), 'true');
  assert.equal(parsed.get('Timestamp'), '2026-12-15T12:00:00Z');
  assert.equal(parsed.get('SignatureNonce'), 'fixed-nonce');
  assert.match(parsed.get('Signature'), /^[A-Za-z0-9+/]+=*$/);
  assert.ok(query.endsWith(`&Signature=${percentEncode(parsed.get('Signature'))}`));
});

test('amountToNumber accepts the decimal strings the API returns', () => {
  assert.equal(amountToNumber('300.00'), 300);
  assert.equal(amountToNumber(' 1,234.50 '), 1234.5);
  assert.equal(amountToNumber('¥12.30'), 12.3);
  assert.equal(amountToNumber('not a number'), null);
  assert.equal(amountToNumber(''), null);
  assert.equal(amountToNumber(null), null);
});

test('normalizeCashCoupons keeps only available positive vouchers and totals them', () => {
  const now = Date.parse('2026-12-15T00:00:00Z');
  const result = normalizeCashCoupons([
    {
      Balance: '281.25', NominalValue: '300.00', Status: 'Available',
      Description: '高校计划学生代金券', CashCouponId: 101, CashCouponNo: 'Q-abc',
      EffectiveTime: '2026-12-01T00:00:00Z', ExpiryTime: '2027-03-01T23:59:59Z',
      ApplicableProducts: '全部产品', ApplicableScenarios: '抵扣后付费账单',
    },
    { Balance: '15.00', NominalValue: '20.00', Status: 'Available', Description: '另一张券', CashCouponId: 102, ExpiryTime: '2027-01-01T00:00:00Z' },
    { Balance: '0.00', Status: 'Available', Description: '已用完' },
    { Balance: '50.00', Status: 'Expired', Description: '已过期状态' },
    { Balance: '40.00', Status: 'Available', Description: '已过到期时间', ExpiryTime: '2026-12-01T00:00:00Z' },
    { Balance: '20.00', Status: 'Cancelled', Description: '已作废' },
    { Balance: 'bad', Status: 'Available', Description: '无法解析金额' },
  ], now);
  assert.equal(result.count, 2);
  assert.equal(result.total, 296.25);
  assert.deepEqual(result.vouchers.map(v => v.id), ['102', '101']);
  assert.equal(result.vouchers[1].description, '高校计划学生代金券');
  assert.equal(result.vouchers[1].nominalValue, 300);
  assert.equal(result.vouchers[1].expiryTime, '2027-03-01T23:59:59.000Z');
  assert.equal(result.vouchers[1].applicableProducts, '全部产品');
});

test('normalizeCashCoupons handles an empty or missing list', () => {
  assert.deepEqual(normalizeCashCoupons(undefined), { total: 0, count: 0, vouchers: [] });
  assert.deepEqual(normalizeCashCoupons([]), { total: 0, count: 0, vouchers: [] });
});

test('queryCashCoupons signs the GET request and parses Data.CashCoupon', async () => {
  let captured;
  const fetchImpl = async (url, init) => {
    captured = { url: String(url), init };
    return new Response(JSON.stringify({
      RequestId: 'req-1', Success: true, Code: 'Success', Message: 'successful',
      Data: { CashCoupon: [
        { CashCouponId: 7, Balance: '88.80', NominalValue: '100.00', Status: 'Available', Description: '学生代金券', ExpiryTime: '2027-06-30T23:59:59Z' },
      ] },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const result = await queryCashCoupons({
    accessKeyId: 'LTAI-test-id',
    accessKeySecret: 'test-secret',
    fetchImpl,
    now: () => new Date('2026-12-15T10:00:00Z'),
  });
  assert.equal(result.total, 88.8);
  assert.equal(result.count, 1);
  const url = new URL(captured.url);
  assert.equal(url.origin, 'https://business.aliyuncs.com');
  assert.equal(url.searchParams.get('Action'), 'QueryCashCoupons');
  assert.equal(url.searchParams.get('Version'), '2017-12-14');
  assert.equal(url.searchParams.get('AccessKeyId'), 'LTAI-test-id');
  assert.equal(url.searchParams.get('EffectiveOrNot'), 'true');
  assert.equal(url.searchParams.get('Timestamp'), '2026-12-15T10:00:00Z');
  assert.ok(url.searchParams.get('Signature'));
  assert.equal(captured.init.method, 'GET');
  assert.equal(captured.init.redirect, 'error');
});

test('queryCashCoupons surfaces Alibaba Cloud error details', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({
    RequestId: 'req-bad', Code: 'InvalidAccessKeyId.NotFound', Message: 'Specified access key is not found.',
  }), { status: 404, headers: { 'content-type': 'application/json' } });
  await assert.rejects(
    queryCashCoupons({ accessKeyId: 'x', accessKeySecret: 'y', fetchImpl, now: () => new Date('2026-12-15T10:00:00Z') }),
    error => {
      assert.ok(error instanceof BssError);
      assert.equal(error.code, 'BSS_API_ERROR');
      assert.equal(error.upstreamCode, 'InvalidAccessKeyId.NotFound');
      assert.equal(error.requestId, 'req-bad');
      assert.equal(error.httpStatus, 404);
      return true;
    },
  );
});

test('queryCashCoupons reports a non-JSON response as BAD_RESPONSE', async () => {
  const fetchImpl = async () => new Response('<html>gateway error</html>', { status: 502, headers: { 'content-type': 'text/html' } });
  await assert.rejects(
    queryCashCoupons({ accessKeyId: 'x', accessKeySecret: 'y', fetchImpl }),
    error => error instanceof BssError && error.code === 'BAD_RESPONSE' && error.httpStatus === 502,
  );
});

test('queryCashCoupons reports network failures as NETWORK_ERROR', async () => {
  const fetchImpl = async () => { throw Object.assign(new Error('connect ECONNREFUSED'), { name: 'Error' }); };
  await assert.rejects(
    queryCashCoupons({ accessKeyId: 'x', accessKeySecret: 'y', fetchImpl }),
    error => error instanceof BssError && error.code === 'NETWORK_ERROR',
  );
});

test('queryCashCoupons rejects non-HTTPS endpoints', async () => {
  await assert.rejects(
    queryCashCoupons({ accessKeyId: 'x', accessKeySecret: 'y', endpoint: 'http://business.aliyuncs.com' }),
    error => error instanceof BssError && error.code === 'BAD_ENDPOINT',
  );
});
