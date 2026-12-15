/*
 * Client half of dsh-aliyun-voucher.
 *
 * Compiled by scripts/build-client.mjs into lib/client.js. The component is
 * mounted in the conversation composer dock; it polls the Host route and never
 * sees the AccessKey secret after it has been saved.
 */
const React = require('react');
const { useState, useEffect, useRef, useCallback } = React;

const PACKAGE_NAME = 'dsh-aliyun-voucher';
const NS = 'dsh-aliyun-voucher';
const API_BASE = '/dsh-aliyun-voucher/api';

const MESSAGES = {
  zh: {
    'chip.loading': '阿里云代金券 · 读取中…',
    'chip.setup': '阿里云代金券 · 待配置',
    'chip.error': '阿里云代金券 · 读取失败',
    'chip.prefix': '阿里云代金券 · 剩余',
    'chip.staleShort': '数据可能已过期',
    'chip.tip': '点击查看阿里云代金券明细',
    'panel.title': '阿里云代金券',
    'panel.close': '关闭',
    'panel.available': '可用代金券余额',
    'panel.count': '{count} 张可用',
    'panel.refresh': '刷新',
    'panel.refreshing': '刷新中…',
    'panel.updated': '更新于 {time} · 每 {seconds} 秒自动刷新',
    'panel.staleUpdated': '上次更新于 {time} · 数据可能已过期',
    'panel.empty': '当前没有可用的代金券。',
    'panel.loading': '正在查询代金券余额…',
    'panel.settings': 'AccessKey 设置',
    'panel.retry': '重试',
    'voucher.fallback': '阿里云代金券',
    'voucher.expires': '有效期至 {date}',
    'voucher.noExpiry': '未提供到期时间',
    'voucher.face': '面值 {amount}',
    'voucher.scope': '适用：{scope}',
    'error.notConfigured': '尚未配置阿里云 AccessKey。',
    'error.network': '无法连接阿里云，请检查网络后重试。',
    'error.invalidKey': 'AccessKey ID 无效或已停用。请检查 AccessKey，或重新生成一个。',
    'error.inactiveKey': '这个 AccessKey 已被禁用。请在阿里云 RAM 控制台启用它，或换一个可用的 AccessKey。',
    'error.badSignature': 'AccessKey Secret 不正确，或本机时间偏差过大。',
    'error.forbidden': '这个 AccessKey 没有查询代金券的权限。请为对应的 RAM 用户授予 AliyunBSSReadOnlyAccess（需要 bss:QueryCashCoupons / bss:DescribeCoupons 权限）后重试。',
    'error.throttled': '请求过于频繁，阿里云暂时限流了，请稍后再试。',
    'error.expiredToken': '临时凭据已过期，请更新 AccessKey。',
    'error.badEndpoint': '插件配置的阿里云接口地址无效。',
    'error.forbiddenOwner': '当前会话没有访问插件接口的权限。',
    'error.upstream': '阿里云返回错误：{message}（{code}）',
    'error.requestId': '请求 ID：{id}',
    'error.unknown': '读取失败：{message}',
    'setup.intro': '插件通过阿里云 BSS OpenAPI 查询代金券余额，需要一个有费用中心只读权限的 AccessKey。',
    'setup.keyNote': '注意：调用模型的 ALIYUN_API_KEY（千问AI平台 API Key）不能查询账单，这里需要的是阿里云 AccessKey ID / AccessKey Secret。',
    'setup.step1': '登录阿里云控制台，创建一个 RAM 用户并生成 AccessKey（不建议直接使用主账号 AccessKey）。',
    'setup.step2': '给该 RAM 用户授予 AliyunBSSReadOnlyAccess（只读访问费用与成本），或至少授予 bss:DescribeCoupons 权限。',
    'setup.step3': '把 AccessKey ID 和 AccessKey Secret 填在下面。Secret 只保存在本机 DSH 凭据存储中，不会回显到页面。',
    'setup.idLabel': 'AccessKey ID',
    'setup.secretLabel': 'AccessKey Secret',
    'setup.idPlaceholder': '例如 LTAI5t...',
    'setup.secretPlaceholder': '粘贴 AccessKey Secret',
    'setup.save': '保存并查询',
    'setup.saving': '正在验证…',
    'setup.validateNote': '保存前会先用它做一次只读查询验证，通过后才会保存。',
    'setup.cancel': '取消',
    'setup.masked': '当前已保存：{masked}',
    'setup.clear': '清除已保存的凭据',
    'setup.clearing': '正在清除…',
    'setup.clearConfirm': '确定要清除已保存的阿里云 AccessKey 吗？清除后将无法查询代金券余额。',
    'setup.missing': '请填写 AccessKey ID 和 AccessKey Secret。',
    'setup.storageError': '查询成功，但凭据保存失败：{message}',
  },
  en: {
    'chip.loading': 'Alibaba Cloud vouchers · loading…',
    'chip.setup': 'Alibaba Cloud vouchers · set up',
    'chip.error': 'Alibaba Cloud vouchers · unavailable',
    'chip.prefix': 'Alibaba Cloud vouchers · left',
    'chip.staleShort': 'data may be out of date',
    'chip.tip': 'Open Alibaba Cloud voucher details',
    'panel.title': 'Alibaba Cloud vouchers',
    'panel.close': 'Close',
    'panel.available': 'Available voucher balance',
    'panel.count': '{count} available',
    'panel.refresh': 'Refresh',
    'panel.refreshing': 'Refreshing…',
    'panel.updated': 'Updated {time} · auto-refreshes every {seconds}s',
    'panel.staleUpdated': 'Last updated {time} · data may be out of date',
    'panel.empty': 'There are no available vouchers right now.',
    'panel.loading': 'Loading voucher balance…',
    'panel.settings': 'AccessKey settings',
    'panel.retry': 'Retry',
    'voucher.fallback': 'Alibaba Cloud voucher',
    'voucher.expires': 'Valid until {date}',
    'voucher.noExpiry': 'No expiry date provided',
    'voucher.face': 'Face value {amount}',
    'voucher.scope': 'Applies to: {scope}',
    'error.notConfigured': 'No Alibaba Cloud AccessKey is configured yet.',
    'error.network': 'Could not reach Alibaba Cloud. Check the network and try again.',
    'error.invalidKey': 'The AccessKey ID is invalid or inactive. Check it or create a new AccessKey.',
    'error.inactiveKey': 'This AccessKey is disabled. Enable it in the Alibaba Cloud RAM console or use another one.',
    'error.badSignature': 'The AccessKey Secret is incorrect, or the system clock is too far off.',
    'error.forbidden': 'This AccessKey is not allowed to query vouchers. Grant AliyunBSSReadOnlyAccess (bss:QueryCashCoupons / bss:DescribeCoupons) to the RAM user and try again.',
    'error.throttled': 'Alibaba Cloud is throttling requests. Please try again in a moment.',
    'error.expiredToken': 'The temporary credentials have expired. Update the AccessKey.',
    'error.badEndpoint': 'The Alibaba Cloud endpoint configured for this plugin is invalid.',
    'error.forbiddenOwner': 'This session is not allowed to access the plugin routes.',
    'error.upstream': 'Alibaba Cloud returned an error: {message} ({code})',
    'error.requestId': 'Request ID: {id}',
    'error.unknown': 'Request failed: {message}',
    'setup.intro': 'This plugin reads your voucher balance through Alibaba Cloud BSS OpenAPI. It needs an AccessKey with read-only billing permissions.',
    'setup.keyNote': 'Note: the ALIYUN_API_KEY used for model calls cannot query billing. This needs an Alibaba Cloud AccessKey ID and AccessKey Secret.',
    'setup.step1': 'Create a RAM user in the Alibaba Cloud console and generate an AccessKey for it (a root-account AccessKey is not recommended).',
    'setup.step2': 'Grant that RAM user AliyunBSSReadOnlyAccess (read-only Billing and Cost Management), or at least bss:DescribeCoupons.',
    'setup.step3': 'Enter the AccessKey ID and AccessKey Secret below. The secret stays in DSH\'s local credential store on this machine and is never sent back to this page.',
    'setup.idLabel': 'AccessKey ID',
    'setup.secretLabel': 'AccessKey Secret',
    'setup.idPlaceholder': 'For example LTAI5t...',
    'setup.secretPlaceholder': 'Paste the AccessKey Secret',
    'setup.save': 'Save and query',
    'setup.saving': 'Verifying…',
    'setup.validateNote': 'The credentials are verified with one read-only query before they are saved.',
    'setup.cancel': 'Cancel',
    'setup.masked': 'Currently saved: {masked}',
    'setup.clear': 'Remove saved credentials',
    'setup.clearing': 'Removing…',
    'setup.clearConfirm': 'Remove the saved Alibaba Cloud AccessKey? Voucher queries will stop working until you configure it again.',
    'setup.missing': 'Enter both the AccessKey ID and the AccessKey Secret.',
    'setup.storageError': 'The query worked, but saving the credentials failed: {message}',
  },
};

const CSS = `
.dsav-dock{display:inline-flex;align-items:center;font:inherit}
.dsav-chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;line-height:1;cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease}
.dsav-chip:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.dsav-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsav-chip-icon{width:14px;height:14px;flex:none;color:var(--dsw-alias-brand-primary)}
.dsav-chip-amount{color:var(--dsw-alias-label-primary);font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:.005em}
.dsav-chip-stale{color:var(--dsw-alias-state-warn-primary);font-weight:500}
.dsav-chip-warn .dsav-chip-icon{color:var(--dsw-alias-state-warn-primary)}
.dsav-popover{position:fixed;z-index:3000;box-sizing:border-box;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow-y:auto;overscroll-behavior:contain;border-radius:16px;padding:16px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 14px 38px color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);font-size:13px;line-height:1.5;font-family:inherit;text-align:left}
.dsav-popover *{box-sizing:border-box}
.dsav-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.dsav-title{display:flex;align-items:center;gap:7px;flex:1;min-width:0;margin:0;font-size:14px;font-weight:650;color:var(--dsw-alias-label-primary)}
.dsav-title-icon{width:18px;height:18px;flex:none;color:var(--dsw-alias-brand-primary)}
.dsav-iconbtn{display:inline-flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.dsav-iconbtn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsav-iconbtn:focus-visible,.dsav-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsav-iconbtn svg{width:15px;height:15px}
.dsav-amountbox{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);margin-bottom:10px}
.dsav-amountmain{min-width:0;flex:1}
.dsav-caption{font-size:11px;color:var(--dsw-alias-label-secondary);line-height:1.4}
.dsav-amount{font-size:27px;font-weight:650;line-height:1.25;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.dsav-count{flex:none;font-size:11px;line-height:1;padding:5px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsav-list{display:flex;flex-direction:column;gap:6px;max-height:224px;overflow:auto;margin:0 -2px;padding:0 2px}
.dsav-voucher{display:flex;align-items:flex-start;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dsav-voucher-main{flex:1;min-width:0}
.dsav-voucher-desc{font-size:12.5px;font-weight:550;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.dsav-voucher-meta{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:2px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsav-voucher-scope{display:block;max-width:100%;margin-top:2px;font-size:11px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsav-voucher-balance{flex:none;font-size:13px;font-weight:650;line-height:1.45;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);white-space:nowrap}
.dsav-empty{padding:14px 10px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary);border:1px dashed var(--dsw-alias-border-l2);border-radius:10px}
.dsav-error{margin:8px 0 0;padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-state-error-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary);font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}
.dsav-foot{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:12px}
.dsav-foot-text{flex:1 1 190px;min-width:0;font-size:11px;line-height:1.45;color:var(--dsw-alias-label-secondary)}
.dsav-stale{display:block;color:var(--dsw-alias-state-warn-primary)}
.dsav-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;font-weight:500;cursor:pointer;white-space:nowrap}
.dsav-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l2)}
.dsav-btn:disabled{opacity:.55;cursor:default}
.dsav-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.dsav-btn-ghost{border-color:transparent;background:transparent;color:var(--dsw-alias-label-secondary);padding:0 8px}
.dsav-btn-ghost:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-color:transparent}
.dsav-btn-danger{color:var(--dsw-alias-state-error-primary)}
.dsav-intro{margin:0 0 4px;color:var(--dsw-alias-label-secondary);font-size:12px}
.dsav-steps{margin:8px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:4px;color:var(--dsw-alias-label-secondary);font-size:12px}
.dsav-steps li::marker{color:var(--dsw-alias-label-primary);font-weight:600}
.dsav-field{display:flex;flex-direction:column;gap:4px;margin-top:10px}
.dsav-label{font-size:12px;font-weight:550;color:var(--dsw-alias-label-primary)}
.dsav-input{display:block;width:100%;height:34px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none}
.dsav-input::placeholder{color:var(--dsw-alias-label-secondary)}
.dsav-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.dsav-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:14px}
.dsav-spacer{flex:1 1 auto}
.dsav-note{margin-top:8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsav-masked{margin:0 0 4px;font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:reduce){.dsav-chip{transition:none}}
@media (max-width:520px){.dsav-chip-prefix{display:none}}
`;

function money(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const sign = number < 0 ? '-' : '';
  const absolute = Math.abs(number);
  const fixed = absolute.toFixed(2);
  const [whole, fraction] = fixed.split('.');
  return `${sign}¥${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatClock(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = number => String(number).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function friendlyError(t, failure) {
  const detail = failure?.error ?? failure ?? {};
  const code = String(detail.code ?? '');
  const upstream = String(detail.upstreamCode ?? '').toLowerCase();
  let message;
  if (code === 'NOT_CONFIGURED') message = t('error.notConfigured');
  else if (code === 'NETWORK' || code === 'NETWORK_ERROR') message = t('error.network');
  else if (code === 'BAD_ENDPOINT') message = t('error.badEndpoint');
  else if (code === 'FORBIDDEN') message = t('error.forbiddenOwner');
  else if (code === 'CREDENTIAL_ERROR' || code === 'INTERNAL' || code === 'STORAGE_ERROR') {
    message = t('error.unknown', { message: detail.message || code });
  } else if (upstream.includes('invalidaccesskeyid') && (upstream.includes('inactive') || upstream.includes('disabled'))) {
    message = t('error.inactiveKey');
  } else if (upstream.includes('invalidaccesskeyid')) {
    message = t('error.invalidKey');
  } else if (upstream.includes('signature')) {
    message = t('error.badSignature');
  } else if (upstream.includes('forbidden') || upstream.includes('nopermission')
    || upstream.includes('accountnoquerypricepermission') || upstream.includes('no permission')) {
    message = t('error.forbidden');
  } else if (upstream.includes('throttl') || upstream.includes('flowcontrol')) {
    message = t('error.throttled');
  } else if (upstream.includes('expiredtoken') || upstream.includes('securitytoken')) {
    message = t('error.expiredToken');
  } else if (detail.upstreamCode) {
    message = t('error.upstream', { message: detail.message || detail.upstreamCode, code: detail.upstreamCode });
  } else {
    message = t('error.unknown', { message: detail.message || code || 'Unknown error' });
  }
  if (detail.requestId) message += '\n' + t('error.requestId', { id: detail.requestId });
  return message;
}

async function apiRequest(path, init) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      cache: 'no-store',
      credentials: 'same-origin',
      ...init,
      headers: { accept: 'application/json', ...(init?.headers || {}) },
    });
  } catch (error) {
    throw Object.assign(new Error(String(error?.message || error)), { code: 'NETWORK' });
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (body !== null && typeof body === 'object') {
    if (!response.ok && !body.error) {
      return { ok: false, error: { code: `HTTP_${response.status}`, message: `HTTP ${response.status}` } };
    }
    return body;
  }
  throw Object.assign(new Error(`HTTP ${response.status}`), { code: `HTTP_${response.status}` });
}

function TicketIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.2 4.7c0-.8.6-1.4 1.4-1.4h8.8c.8 0 1.4.6 1.4 1.4v1.2a1.4 1.4 0 0 0 0 2.8v1.2c0 .8-.6 1.4-1.4 1.4H3.6c-.8 0-1.4-.6-1.4-1.4V8.7a1.4 1.4 0 0 0 0-2.8V4.7Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round"/>
      <path d="M9.1 4.3v.9M9.1 7.1v.9M9.1 9.9v.9" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" opacity=".65"/>
      <path d="M6.6 5.8 5.4 7.1l1.2 1.3M4.7 7.3h2.8M4.7 8.5h2.8M5.3 7v2.6" stroke="currentColor" strokeWidth="1.05" strokeLinecap="round" strokeLinejoin="round" opacity=".85"/>
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

function SetupForm({ t, configured, masked, initialError, onSaved, onCancel, onCleared }) {
  const [accessKeyId, setAccessKeyId] = useState('');
  const [accessKeySecret, setAccessKeySecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState(initialError ? friendlyError(t, initialError) : '');
  const [notice, setNotice] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const id = accessKeyId.trim();
    const secret = accessKeySecret.trim();
    if (!id || !secret) {
      setError(t('setup.missing'));
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await apiRequest('/credentials', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accessKeyId: id, accessKeySecret: secret }),
      });
      if (result.ok && result.balance) {
        setAccessKeySecret('');
        onSaved(result.balance);
      } else if (result.error?.code === 'STORAGE_ERROR') {
        setError(t('setup.storageError', { message: result.error.message }));
      } else {
        setError(friendlyError(t, result));
      }
    } catch (requestError) {
      setError(friendlyError(t, { ok: false, error: { code: requestError?.code || 'NETWORK', message: String(requestError?.message || requestError) } }));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (clearing || busy) return;
    if (typeof window.confirm === 'function' && !window.confirm(t('setup.clearConfirm'))) return;
    setClearing(true);
    setError('');
    setNotice('');
    try {
      const result = await apiRequest('/credentials', { method: 'DELETE' });
      if (result.ok) {
        setNotice(t('error.notConfigured'));
        onCleared();
      } else {
        setError(friendlyError(t, result));
      }
    } catch (requestError) {
      setError(friendlyError(t, { ok: false, error: { code: requestError?.code || 'NETWORK', message: String(requestError?.message || requestError) } }));
    } finally {
      setClearing(false);
    }
  };

  const firstRun = !configured;
  return (
    <form onSubmit={submit} noValidate>
      <p className="dsav-intro">{t('setup.intro')}</p>
      <p className="dsav-masked">{t('setup.keyNote')}</p>
      {masked ? <p className="dsav-masked">{t('setup.masked', { masked })}</p> : null}
      {firstRun ? (
        <ol className="dsav-steps">
          <li>{t('setup.step1')}</li>
          <li>{t('setup.step2')}</li>
          <li>{t('setup.step3')}</li>
        </ol>
      ) : null}
      <label className="dsav-field">
        <span className="dsav-label">{t('setup.idLabel')}</span>
        <input
          className="dsav-input"
          name="accessKeyId"
          type="text"
          value={accessKeyId}
          onChange={event => setAccessKeyId(event.target.value)}
          placeholder={t('setup.idPlaceholder')}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={busy || clearing}
        />
      </label>
      <label className="dsav-field">
        <span className="dsav-label">{t('setup.secretLabel')}</span>
        <input
          className="dsav-input"
          name="accessKeySecret"
          type="password"
          value={accessKeySecret}
          onChange={event => setAccessKeySecret(event.target.value)}
          placeholder={t('setup.secretPlaceholder')}
          autoComplete="new-password"
          autoCapitalize="off"
          spellCheck={false}
          disabled={busy || clearing}
        />
      </label>
      {firstRun ? <p className="dsav-note">{t('setup.validateNote')}</p> : null}
      {error ? <div className="dsav-error" role="alert">{error}</div> : null}
      {notice ? <p className="dsav-note" role="status">{notice}</p> : null}
      <div className="dsav-actions">
        <button className="dsav-btn dsav-btn-primary" type="submit" disabled={busy || clearing}>
          {busy ? t('setup.saving') : t('setup.save')}
        </button>
        <button className="dsav-btn" type="button" onClick={onCancel} disabled={busy || clearing}>{t('setup.cancel')}</button>
        <span className="dsav-spacer" />
        {configured ? (
          <button className="dsav-btn dsav-btn-ghost dsav-btn-danger" type="button" onClick={clear} disabled={busy || clearing}>
            {clearing ? t('setup.clearing') : t('setup.clear')}
          </button>
        ) : null}
      </div>
    </form>
  );
}

function VoucherBalance({ t, useDocumentPortal }) {
  // Global slot hooks follow the Rules of Hooks and are called unconditionally.
  // `useDocumentPortal` returns the component that mounts the popover in the
  // application document's body, outside the composer's overflow/transform box.
  const Portal = useDocumentPortal();
  const [balance, setBalance] = useState(null);
  const [failure, setFailure] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshSeconds, setRefreshSeconds] = useState(60);
  const [open, setOpen] = useState(false);
  const [setupMode, setSetupMode] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const mountedRef = useRef(false);
  const chipRef = useRef(null);
  const panelRef = useRef(null);
  const hadOpenRef = useRef(false);
  const restoreFocusRef = useRef(true);

  const load = useCallback(async (force) => {
    if (force) setRefreshing(true);
    try {
      const result = await apiRequest(force ? '/balance?refresh=1' : '/balance', { method: 'GET' });
      if (!mountedRef.current) return;
      if (typeof result.refreshSeconds === 'number') setRefreshSeconds(result.refreshSeconds);
      if (result.ok) {
        setBalance(result);
        setFailure(null);
      } else {
        if (result.configured === false) setBalance(null);
        setFailure(result);
      }
    } catch (requestError) {
      if (!mountedRef.current) return;
      setFailure({ ok: false, error: { code: requestError?.code || 'NETWORK', message: String(requestError?.message || requestError) } });
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        if (force) setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load(false);
    return () => { mountedRef.current = false; };
  }, [load]);

  useEffect(() => {
    const interval = Math.max(15, Number(refreshSeconds) || 60) * 1000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load(false);
    }, interval);
    return () => window.clearInterval(timer);
  }, [refreshSeconds, load]);

  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') load(false); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => {
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (chipRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      restoreFocusRef.current = false;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onResize = () => {
      restoreFocusRef.current = false;
      setOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open]);

  useEffect(() => {
    if (open) hadOpenRef.current = true;
    else if (hadOpenRef.current) {
      hadOpenRef.current = false;
      if (restoreFocusRef.current) {
        try { chipRef.current?.focus({ preventScroll: true }); } catch { /* focus is an enhancement */ }
      }
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const frame = window.requestAnimationFrame(() => {
      try { panelRef.current?.focus({ preventScroll: true }); } catch { /* focus is an enhancement */ }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, setupMode, balance !== null, failure !== null]);

  const openPanel = () => {
    if (open) {
      setOpen(false);
      return;
    }
    restoreFocusRef.current = true;
    const rect = chipRef.current?.getBoundingClientRect();
    const width = Math.min(440, Math.max(280, window.innerWidth - 24));
    let center = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    center = Math.max(width / 2 + 12, Math.min(window.innerWidth - width / 2 - 12, center));
    const bottom = rect ? Math.max(12, window.innerHeight - rect.top + 10) : 80;
    const maxHeight = Math.max(160, window.innerHeight - bottom - 12);
    setAnchor({ left: center, bottom, width, maxHeight });
    const needsSetup = failure?.configured === false && !balance;
    setSetupMode(needsSetup);
    setOpen(true);
    load(false);
  };

  const onSaved = (payload) => {
    setBalance(payload);
    setFailure(null);
    setRefreshSeconds(typeof payload.refreshSeconds === 'number' ? payload.refreshSeconds : refreshSeconds);
    setSetupMode(false);
  };

  const onCleared = () => {
    setBalance(null);
    setFailure({ ok: false, configured: false, error: { code: 'NOT_CONFIGURED', message: 'AccessKey is not configured' } });
    setRefreshing(false);
  };

  let chipText = null;
  let chipWarn = false;
  if (balance) {
    chipWarn = Boolean(balance.stale || failure);
  } else if (failure) {
    chipWarn = failure.configured !== false;
    chipText = failure.configured === false ? t('chip.setup') : t('chip.error');
  } else {
    chipText = t('chip.loading');
  }

  const handlePortalKey = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key === 'Tab') {
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = [...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href]')]
        .filter(element => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const configuredForForm = Boolean(balance || (failure && failure.configured !== false));
  const masked = balance?.accessKeyIdMasked || failure?.accessKeyIdMasked || '';
  const showSetup = setupMode || (!balance && failure?.configured === false);

  let content;
  if (showSetup) {
    content = (
      <SetupForm
        t={t}
        configured={configuredForForm}
        masked={masked}
        initialError={failure?.configured === false ? null : failure}
        onSaved={onSaved}
        onCancel={() => setOpen(false)}
        onCleared={onCleared}
      />
    );
  } else if (!balance && !failure) {
    content = <div className="dsav-empty">{t('panel.loading')}</div>;
  } else if (!balance && failure) {
    content = (
      <>
        <div className="dsav-error" role="alert">{friendlyError(t, failure)}</div>
        <div className="dsav-actions">
          <button className="dsav-btn dsav-btn-primary" type="button" onClick={() => load(true)} disabled={refreshing}>
            {refreshing ? t('panel.refreshing') : t('panel.retry')}
          </button>
          <button className="dsav-btn" type="button" onClick={() => setSetupMode(true)}>{t('panel.settings')}</button>
        </div>
      </>
    );
  } else {
    const vouchers = Array.isArray(balance.vouchers) ? balance.vouchers : [];
    const stale = Boolean(balance.stale || failure);
    content = (
      <>
        <div className="dsav-amountbox">
          <div className="dsav-amountmain">
            <div className="dsav-caption">{t('panel.available')}</div>
            <div className="dsav-amount">{money(balance.total)}</div>
          </div>
          <span className="dsav-count">{t('panel.count', { count: vouchers.length })}</span>
        </div>
        {failure && !balance.stale ? <div className="dsav-error" role="alert">{friendlyError(t, failure)}</div> : null}
        {balance.stale && balance.warning ? <div className="dsav-error" role="alert">{friendlyError(t, { error: balance.warning })}</div> : null}
        {vouchers.length === 0 ? (
          <div className="dsav-empty">{t('panel.empty')}</div>
        ) : (
          <div className="dsav-list">
            {vouchers.map((voucher, index) => (
              <div className="dsav-voucher" key={voucher.id || voucher.no || index}>
                <div className="dsav-voucher-main">
                  <div className="dsav-voucher-desc">{voucher.description || voucher.no || t('voucher.fallback')}</div>
                  <div className="dsav-voucher-meta">
                    <span>{voucher.expiryTime ? t('voucher.expires', { date: formatDate(voucher.expiryTime) }) : t('voucher.noExpiry')}</span>
                    {voucher.nominalValue !== null && voucher.nominalValue !== undefined && Number(voucher.nominalValue) !== Number(voucher.balance) ? (
                      <span>{t('voucher.face', { amount: money(voucher.nominalValue) })}</span>
                    ) : null}
                  </div>
                  {voucher.applicableProducts ? <span className="dsav-voucher-scope" title={voucher.applicableProducts}>{t('voucher.scope', { scope: voucher.applicableProducts })}</span> : null}
                </div>
                <div className="dsav-voucher-balance">{money(voucher.balance)}</div>
              </div>
            ))}
          </div>
        )}
        <div className="dsav-foot">
          <span className="dsav-foot-text">
            {stale ? t('panel.staleUpdated', { time: formatClock(balance.fetchedAt) }) : t('panel.updated', { time: formatClock(balance.fetchedAt), seconds: refreshSeconds })}
          </span>
          <button className="dsav-btn dsav-btn-ghost" type="button" onClick={() => load(true)} disabled={refreshing}>
            {refreshing ? t('panel.refreshing') : t('panel.refresh')}
          </button>
          <button className="dsav-btn dsav-btn-ghost" type="button" onClick={() => setSetupMode(true)}>{t('panel.settings')}</button>
        </div>
      </>
    );
  }

  const panel = open && anchor ? (
    <div
      className="dsav-popover"
      ref={panelRef}
      role="dialog"
      aria-label={t('panel.title')}
      tabIndex={-1}
      aria-modal="false"
      style={{ left: `${anchor.left}px`, bottom: `${anchor.bottom}px`, width: `${anchor.width}px`, maxHeight: `${anchor.maxHeight}px`, transform: 'translateX(-50%)' }}
    >
      <div className="dsav-head">
        <div className="dsav-title"><TicketIcon className="dsav-title-icon" /><span>{t('panel.title')}</span></div>
        <button className="dsav-iconbtn" type="button" onClick={() => setOpen(false)} aria-label={t('panel.close')} title={t('panel.close')}><CloseIcon /></button>
      </div>
      {content}
    </div>
  ) : null;

  return (
    <>
      <style>{CSS}</style>
      <div className="dsav-dock">
        <button
          ref={chipRef}
          className={`dsav-chip${chipWarn ? ' dsav-chip-warn' : ''}`}
          type="button"
          onClick={openPanel}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={balance ? `${t('chip.prefix')} ${money(balance.total)}${chipWarn ? ' · ' + t('chip.staleShort') : ''}` : chipText || t('chip.setup')}
          title={t('chip.tip')}
        >
          <TicketIcon className="dsav-chip-icon" />
          {balance ? (
            <>
              <span className="dsav-chip-prefix">{t('chip.prefix')}</span>
              <span className="dsav-chip-amount">{money(balance.total)}</span>
              {chipWarn ? <span className="dsav-chip-stale">· {t('chip.staleShort')}</span> : null}
            </>
          ) : chipText}
        </button>
      </div>
      {panel && Portal ? <Portal onKeyDown={handlePortalKey}>{panel}</Portal> : panel}
    </>
  );
}

// The factory wrapper in lib/client.js provides `module`; export the Cordis
// client plugin from here so the module loader materializes it on activation.
module.exports = {
  inject: ['slots', 'locale'],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, MESSAGES), 'dsh-aliyun-voucher: locale');
    const t = ctx.locale.bind(NS);
    ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
      name: 'conversation.composer.dock',
      id: PACKAGE_NAME,
      order: 2,
      label: () => t('panel.title'),
    }, props => React.createElement(VoucherBalance, { ...props, t })));
  },
};
