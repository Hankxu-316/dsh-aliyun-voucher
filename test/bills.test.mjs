import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BssError } from '../lib/bss.mjs';
import {
  BILLS_VERSION, billDeductionMap, emptyBillCache, loadBillCache, pastDateKeys,
  pruneBillCache, queryDailyVoucherDeduction, saveBillCache, sumBillDeductions,
} from '../lib/bills.mjs';

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-aliyun-bills-test-'));
after(() => { fs.rmSync(scratch, { recursive: true, force: true }); });

const local = (month, day, hour, minute = 0, year = 2026) => new Date(year, month - 1, day, hour, minute, 0, 0).getTime();

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
}

test('pastDateKeys returns the six local days before today, oldest first', () => {
  assert.deepEqual(pastDateKeys(local(12, 16, 1, 40)), [
    '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15',
  ]);
  assert.deepEqual(pastDateKeys(local(1, 3, 0, 5, 2027), 2), ['2027-01-01', '2027-01-02']);
});

test('sumBillDeductions adds DeductedByCoupons and DeductedByCashCoupons per line', () => {
  const first = sumBillDeductions([
    { DeductedByCoupons: 1.26950018, DeductedByCashCoupons: 0 },
    { DeductedByCoupons: 1.0971550618, DeductedByCashCoupons: 0 },
  ]);
  assert.ok(Math.abs(first - (1.26950018 + 1.0971550618)) < 1e-12);
  assert.equal(sumBillDeductions([
    { DeductedByCoupons: '0.50', DeductedByCashCoupons: '0.25' },
    { DeductedByCoupons: null, DeductedByCashCoupons: undefined },
    { PretaxGrossAmount: 10 },
  ]), 0.75);
  assert.equal(sumBillDeductions(undefined), 0);
});

test('queryDailyVoucherDeduction signs a DAILY DescribeInstanceBill request and follows NextToken', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: new URL(String(url)), init });
    if (calls.length === 1) {
      return jsonResponse(200, {
        RequestId: 'bill-1', Success: true, Code: 'Success',
        Data: { TotalCount: 3, NextToken: 'page-2', Items: [
          { DeductedByCoupons: 1.26950018, DeductedByCashCoupons: 0, ProductName: '大模型服务平台百炼' },
          { DeductedByCoupons: 1.0971550618, DeductedByCashCoupons: 0, ProductName: '大模型服务平台百炼' },
        ] },
      });
    }
    return jsonResponse(200, {
      RequestId: 'bill-2', Success: true, Code: 'Success',
      Data: { TotalCount: 3, Items: [
        { DeductedByCoupons: 0.416087135, DeductedByCashCoupons: 0 },
        { DeductedByCoupons: 0, DeductedByCashCoupons: 0.10 },
      ] },
    });
  };
  const total = await queryDailyVoucherDeduction({
    accessKeyId: 'LTAI-test-id', accessKeySecret: 'test-secret', date: '2026-12-15',
    fetchImpl, now: () => new Date('2026-12-16T00:00:00Z'),
  });
  assert.equal(calls.length, 2);
  assert.equal(total, 2.88, '1.2695 + 1.0972 + 0.4161 + 0.10 rounded to cents once at the end');
  const first = calls[0].url;
  assert.equal(first.origin + first.pathname, 'https://business.aliyuncs.com/');
  assert.equal(first.searchParams.get('Action'), 'DescribeInstanceBill');
  assert.equal(first.searchParams.get('Version'), '2017-12-14');
  assert.equal(first.searchParams.get('BillingCycle'), '2026-12');
  assert.equal(first.searchParams.get('BillingDate'), '2026-12-15');
  assert.equal(first.searchParams.get('Granularity'), 'DAILY');
  assert.equal(first.searchParams.get('MaxResults'), '300');
  assert.equal(first.searchParams.has('NextToken'), false);
  assert.equal(first.searchParams.get('AccessKeyId'), 'LTAI-test-id');
  assert.ok(first.searchParams.get('Signature'));
  const second = calls[1].url;
  assert.equal(second.searchParams.get('NextToken'), 'page-2');
  assert.equal(second.searchParams.get('BillingDate'), '2026-12-15');
});

test('queryDailyVoucherDeduction surfaces missing permission or API errors as BssError', async () => {
  const fetchImpl = async () => jsonResponse(403, {
    RequestId: 'bill-denied', Code: 'NotAuthorized', Message: 'No permission to call DescribeInstanceBill',
  });
  await assert.rejects(
    queryDailyVoucherDeduction({
      accessKeyId: 'x', accessKeySecret: 'y', date: '2026-12-15', fetchImpl,
    }),
    error => {
      assert.ok(error instanceof BssError);
      assert.equal(error.code, 'BSS_API_ERROR');
      assert.equal(error.upstreamCode, 'NotAuthorized');
      assert.equal(error.requestId, 'bill-denied');
      return true;
    },
  );
});

test('bill cache round-trips per account, prunes old days, and ignores corrupt files', () => {
  const file = path.join(scratch, 'nested', 'bills.json');
  const now = local(12, 16, 1, 40);
  let cache = emptyBillCache('acct-a');
  cache.days['2026-12-15'] = { deduction: 4.93, fetchedAt: now };
  cache.days['2026-10-01'] = { deduction: 99, fetchedAt: now };
  cache.days['bad-date'] = { deduction: 1, fetchedAt: now };
  cache.days['2026-12-14'] = { deduction: 'nope', fetchedAt: now };
  cache = pruneBillCache(cache, now);
  assert.deepEqual(Object.keys(cache.days), ['2026-12-15'], 'only valid recent days survive');
  saveBillCache(file, 'acct-a', cache);
  const loaded = loadBillCache(file, 'acct-a');
  assert.deepEqual(loaded, { version: BILLS_VERSION, accountKey: 'acct-a', days: { '2026-12-15': { deduction: 4.93, fetchedAt: now } } });
  assert.deepEqual(loaded.days, cache.days);
  assert.deepEqual(billDeductionMap(loaded), { '2026-12-15': 4.93 });
  assert.deepEqual(loadBillCache(file, 'acct-b'), emptyBillCache('acct-b'), 'other account gets a clean cache');
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['bills.json']);

  const corrupt = path.join(scratch, 'corrupt.json');
  fs.writeFileSync(corrupt, '{oops');
  assert.deepEqual(loadBillCache(corrupt, 'acct-a'), emptyBillCache('acct-a'));
});

test('emptyBillCache carries its account key', () => {
  assert.deepEqual(emptyBillCache('acct'), { version: BILLS_VERSION, accountKey: 'acct', days: {} });
  assert.deepEqual(billDeductionMap(undefined), {});
});
