/**
 * Minimal Alibaba Cloud BSS OpenAPI (RPC style, version 2017-12-14) client
 * for QueryCashCoupons. Only Node built-ins are used so the Host bundle has
 * no runtime dependencies to install.
 */
import { createHmac, randomUUID } from 'node:crypto';

export const API_VERSION = '2017-12-14';
export const DEFAULT_ENDPOINT = 'https://business.aliyuncs.com';
export const QUERY_ACTION = 'QueryCashCoupons';
const MAX_TIMEOUT_MS = 60000;

/** Error carrying a stable machine code while keeping the upstream detail. */
export class BssError extends Error {
  constructor(message, { code = 'BSS_API_ERROR', upstreamCode, httpStatus, requestId } = {}) {
    super(message);
    this.name = 'BssError';
    this.code = code;
    this.upstreamCode = upstreamCode;
    this.httpStatus = httpStatus;
    this.requestId = requestId;
  }
}

/** RFC 3986 percent-encoding as required by the Alibaba Cloud RPC signature. */
export function percentEncode(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, character =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Sort, encode and join all defined parameters into the canonical query string. */
export function canonicalize(params) {
  return Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null)
    .sort()
    .map(key => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join('&');
}

/** HMAC-SHA1 signature for one RPC request. */
export function signRpc(params, accessKeySecret) {
  const canonicalized = canonicalize(params);
  const stringToSign = `GET&${percentEncode('/')}&${percentEncode(canonicalized)}`;
  const signature = createHmac('sha1', `${accessKeySecret}&`).update(stringToSign).digest('base64');
  return { canonicalized, stringToSign, signature };
}

/** UTC timestamp in the format the RPC signature expects (seconds precision). */
export function rpcTimestamp(date = new Date()) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Build the signed query string for one BSS RPC call.
 * @returns the complete query string including the Signature parameter.
 */
export function buildRpcQuery({
  action,
  accessKeyId,
  accessKeySecret,
  params = {},
  version = API_VERSION,
  date = new Date(),
  nonce = randomUUID(),
}) {
  const all = {
    Format: 'JSON',
    Version: version,
    AccessKeyId: accessKeyId,
    SignatureMethod: 'HMAC-SHA1',
    Timestamp: rpcTimestamp(date),
    SignatureVersion: '1.0',
    SignatureNonce: nonce,
    Action: action,
    ...params,
  };
  const { canonicalized, signature } = signRpc(all, accessKeySecret);
  return `${canonicalized}&Signature=${percentEncode(signature)}`;
}

/** Case-insensitive property lookup; Alibaba RPC responses use PascalCase. */
export function pick(object, name) {
  if (object === null || typeof object !== 'object') return undefined;
  if (Object.prototype.hasOwnProperty.call(object, name)) return object[name];
  const wanted = name.toLowerCase();
  for (const key of Object.keys(object)) {
    if (key.toLowerCase() === wanted) return object[key];
  }
  return undefined;
}

function text(value) {
  if (value === undefined || value === null) return '';
  return String(value);
}

/** Convert a decimal amount from the API into a finite number, or null. */
export function amountToNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().replace(/[¥￥,\s]/g, '');
  if (cleaned === '' || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeIso(value) {
  const raw = text(value).trim();
  if (raw === '') return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : raw;
}

/**
 * Turn the raw CashCoupon array into the small model the widget shows.
 * Only vouchers that are currently available and still have money are kept.
 */
export function normalizeCashCoupons(rawList, nowMs = Date.now()) {
  const vouchers = [];
  for (const raw of Array.isArray(rawList) ? rawList : []) {
    if (raw === null || typeof raw !== 'object') continue;
    const balance = amountToNumber(pick(raw, 'Balance'));
    if (balance === null || balance <= 0) continue;
    const status = text(pick(raw, 'Status')).trim();
    if (status !== '' && status.toLowerCase() !== 'available') continue;
    const expiryTime = normalizeIso(pick(raw, 'ExpiryTime'));
    if (expiryTime !== null) {
      const expiryMs = Date.parse(expiryTime);
      if (Number.isFinite(expiryMs) && expiryMs < nowMs) continue;
    }
    const nominal = amountToNumber(pick(raw, 'NominalValue'));
    const id = pick(raw, 'CashCouponId');
    vouchers.push({
      id: typeof id === 'number' || typeof id === 'string' ? String(id) : null,
      no: text(pick(raw, 'CashCouponNo')) || null,
      description: text(pick(raw, 'Description')).trim(),
      balance: roundMoney(balance),
      nominalValue: nominal === null ? null : roundMoney(nominal),
      effectiveTime: normalizeIso(pick(raw, 'EffectiveTime')),
      expiryTime,
      grantedTime: normalizeIso(pick(raw, 'GrantedTime')),
      status: status || 'Available',
      applicableProducts: text(pick(raw, 'ApplicableProducts')).trim() || null,
      applicableScenarios: text(pick(raw, 'ApplicableScenarios')).trim() || null,
    });
  }
  vouchers.sort((left, right) => {
    const leftExpiry = left.expiryTime === null ? Number.POSITIVE_INFINITY : Date.parse(left.expiryTime);
    const rightExpiry = right.expiryTime === null ? Number.POSITIVE_INFINITY : Date.parse(right.expiryTime);
    if (leftExpiry !== rightExpiry) return leftExpiry - rightExpiry;
    return (left.description || left.no || '').localeCompare(right.description || right.no || '');
  });
  const total = roundMoney(vouchers.reduce((sum, voucher) => sum + voucher.balance, 0));
  return { total, count: vouchers.length, vouchers };
}

/**
 * Send one signed BSS OpenAPI GET request and return its parsed JSON payload.
 * Throws BssError for network, protocol and Alibaba Cloud API failures.
 */
export async function callBss({
  action,
  accessKeyId,
  accessKeySecret,
  params = {},
  endpoint = DEFAULT_ENDPOINT,
  timeoutMs = 15000,
  fetchImpl = fetch,
  now = () => new Date(),
}) {
  let base;
  try {
    base = new URL(endpoint);
  } catch {
    throw new BssError('阿里云接口地址无效', { code: 'BAD_ENDPOINT' });
  }
  if (base.protocol !== 'https:') throw new BssError('阿里云接口地址必须使用 HTTPS', { code: 'BAD_ENDPOINT' });
  const query = buildRpcQuery({
    action,
    accessKeyId,
    accessKeySecret,
    params,
    date: now(),
  });
  const url = new URL(base.toString());
  url.search = query;

  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(Math.min(Math.max(Number(timeoutMs) || 15000, 1000), MAX_TIMEOUT_MS)),
    });
  } catch (error) {
    const reason = error?.name === 'TimeoutError' ? '请求超时' : text(error?.message) || '网络错误';
    throw new BssError(`无法连接阿里云：${reason}`, { code: 'NETWORK_ERROR' });
  }

  const body = await response.text();
  let payload = null;
  try {
    payload = body === '' ? null : JSON.parse(body);
  } catch {
    payload = null;
  }
  if (payload === null || typeof payload !== 'object') {
    throw new BssError(`阿里云返回了无法解析的响应（HTTP ${response.status}）`, {
      code: 'BAD_RESPONSE', httpStatus: response.status,
    });
  }

  const successRaw = pick(payload, 'Success');
  const upstreamCode = text(pick(payload, 'Code')).trim() || null;
  const upstreamMessage = text(pick(payload, 'Message')).trim() || null;
  const requestId = text(pick(payload, 'RequestId')).trim() || null;
  const success = successRaw === true || successRaw === 'true';
  const data = pick(payload, 'Data');
  if (!response.ok || (!success && data === undefined)) {
    throw new BssError(upstreamMessage || `HTTP ${response.status}`, {
      code: 'BSS_API_ERROR',
      upstreamCode: upstreamCode || `HTTP_${response.status}`,
      httpStatus: response.status,
      requestId,
    });
  }
  return { payload, data, requestId };
}

/**
 * Call QueryCashCoupons and return the normalized available vouchers.
 * Throws BssError for network, protocol and Alibaba Cloud API failures.
 */
export async function queryCashCoupons({
  accessKeyId,
  accessKeySecret,
  endpoint = DEFAULT_ENDPOINT,
  timeoutMs = 15000,
  fetchImpl = fetch,
  now = () => new Date(),
}) {
  const { data } = await callBss({
    action: QUERY_ACTION,
    accessKeyId,
    accessKeySecret,
    params: { EffectiveOrNot: 'true' },
    endpoint,
    timeoutMs,
    fetchImpl,
    now,
  });
  const list = pick(data, 'CashCoupon') ?? pick(data, 'cashCoupon') ?? [];
  const coupons = Array.isArray(list) ? list : (list !== null && typeof list === 'object' ? [list] : []);
  return normalizeCashCoupons(coupons, now().getTime());
}
