/**
 * Official daily voucher usage from Alibaba Cloud BSS OpenAPI
 * DescribeInstanceBill (Granularity=DAILY).
 *
 * For the student voucher the bill lines report the deduction under
 * DeductedByCoupons (not DeductedByCashCoupons), so both fields are summed.
 * Results are cached per local calendar day: finalized days never change,
 * while yesterday is refreshed at most hourly until the cache is a day old.
 */
import fs from 'node:fs';
import path from 'node:path';
import { amountToNumber, callBss, pick } from './bss.mjs';
import { localDayKey } from './history.mjs';

export const BILLS_VERSION = 1;
export const LOOKBACK_DAYS = 6;
export const YESTERDAY_REFRESH_MS = 60 * 60 * 1000;
export const BILLS_RETENTION_DAYS = 30;
const BILL_PAGE_SIZE = 300;
const MAX_BILL_PAGES = 50;

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Local dates of the previous `days` calendar days, oldest first, excluding
 * today. For a 7-day chart ending today this is today-6 ... yesterday.
 */
export function pastDateKeys(nowMs, days = LOOKBACK_DAYS) {
  const today = new Date(nowMs);
  today.setHours(0, 0, 0, 0);
  const keys = [];
  for (let offset = days; offset >= 1; offset -= 1) {
    const date = new Date(today.getTime());
    date.setDate(date.getDate() - offset);
    keys.push(localDayKey(date.getTime()));
  }
  return keys;
}

/** Sum the voucher/coupon deductions of one DescribeInstanceBill page. */
export function sumBillDeductions(items) {
  let total = 0;
  for (const item of Array.isArray(items) ? items : []) {
    if (item === null || typeof item !== 'object') continue;
    total += amountToNumber(pick(item, 'DeductedByCoupons')) ?? 0;
    total += amountToNumber(pick(item, 'DeductedByCashCoupons')) ?? 0;
  }
  return total;
}

/**
 * Query one calendar day's total voucher deduction from Alibaba Cloud's daily
 * bills. Follows NextToken pagination. Throws BssError on API/network errors.
 */
export async function queryDailyVoucherDeduction({
  accessKeyId,
  accessKeySecret,
  date,
  endpoint,
  timeoutMs = 12000,
  fetchImpl = fetch,
  now = () => new Date(),
}) {
  let total = 0;
  let nextToken = null;
  let pages = 0;
  do {
    const params = {
      BillingCycle: date.slice(0, 7),
      BillingDate: date,
      Granularity: 'DAILY',
      MaxResults: BILL_PAGE_SIZE,
      ...(nextToken ? { NextToken: nextToken } : {}),
    };
    const { payload } = await callBss({
      action: 'DescribeInstanceBill',
      accessKeyId,
      accessKeySecret,
      params,
      ...(endpoint ? { endpoint } : {}),
      timeoutMs,
      fetchImpl,
      now,
    });
    const data = pick(payload, 'Data') ?? {};
    total += sumBillDeductions(pick(data, 'Items'));
    nextToken = typeof pick(data, 'NextToken') === 'string' && pick(data, 'NextToken') !== ''
      ? pick(data, 'NextToken')
      : null;
    pages += 1;
  } while (nextToken !== null && pages < MAX_BILL_PAGES);
  return roundMoney(total);
}

export function emptyBillCache(accountKey = '') {
  return { version: BILLS_VERSION, accountKey, days: {} };
}

function validEntry(entry) {
  return entry !== null && typeof entry === 'object'
    && Number.isFinite(entry.deduction) && Number.isFinite(entry.fetchedAt);
}

/** Read cached daily deductions for one account; corrupt/other files reset. */
export function loadBillCache(filePath, accountKey) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parsed?.version !== BILLS_VERSION || parsed?.accountKey !== accountKey
      || parsed?.days === null || typeof parsed?.days !== 'object') {
      return emptyBillCache(accountKey);
    }
    const days = {};
    for (const [date, entry] of Object.entries(parsed.days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && validEntry(entry)) {
        days[date] = { deduction: roundMoney(Math.max(0, entry.deduction)), fetchedAt: entry.fetchedAt };
      }
    }
    return { version: BILLS_VERSION, accountKey, days };
  } catch {
    return emptyBillCache(accountKey);
  }
}

/** Drop cached days older than the retention window. */
export function pruneBillCache(cache, nowMs) {
  const cutoff = new Date(nowMs);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - BILLS_RETENTION_DAYS);
  const cutoffKey = localDayKey(cutoff.getTime());
  const days = {};
  for (const [date, entry] of Object.entries(cache?.days ?? {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date >= cutoffKey && validEntry(entry)) days[date] = entry;
  }
  return { version: BILLS_VERSION, accountKey: cache?.accountKey ?? '', days };
}

/** Atomically persist the bill cache (temp sibling + rename). */
export function saveBillCache(filePath, accountKey, cache) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const body = JSON.stringify({ version: BILLS_VERSION, accountKey, days: cache.days });
  try {
    fs.writeFileSync(temporary, body, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temporary, filePath);
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }); } catch { /* best-effort temp cleanup */ }
    throw error;
  }
}

/** Map the cached entries to the plain `{date: amount}` shape the summary takes. */
export function billDeductionMap(cache) {
  const out = {};
  for (const [date, entry] of Object.entries(cache?.days ?? {})) {
    if (validEntry(entry)) out[date] = entry.deduction;
  }
  return out;
}
