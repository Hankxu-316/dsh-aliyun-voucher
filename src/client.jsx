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
    'chip.expiring': '即将到期',
    'chip.tip': '点击查看阿里云代金券明细',
    'panel.title': '阿里云代金券',
    'panel.close': '关闭',
    'panel.available': '可用代金券余额',
    'panel.count': '{count} 张可用',
    'panel.refresh': '刷新',
    'panel.refreshing': '刷新中…',
    'panel.updated': '更新于 {relative} · {countdown}',
    'panel.staleUpdated': '上次更新于 {relative} · 数据可能已过期',
    'panel.nextRefresh': '{seconds} 秒后自动刷新',
    'panel.retryIn': '{seconds} 秒后自动重试',
    'panel.refreshThrottled': '刚刷新过，请 {seconds} 秒后再试',
    'panel.expiringNotice': '{count} 张代金券将在 7 天内到期',
    'panel.empty': '当前没有可用的代金券。',
    'panel.loading': '正在查询代金券余额…',
    'panel.settings': 'AccessKey 设置',
    'panel.retry': '重试',
    'voucher.fallback': '阿里云代金券',
    'voucher.expires': '有效期至 {date}',
    'voucher.expiresInDays': '{days} 天后到期',
    'voucher.expiresToday': '今天到期',
    'voucher.noExpiry': '未提供到期时间',
    'voucher.face': '面值 {amount}',
    'voucher.scope': '适用：{scope}',
    'trend.title': '每日已用（近 7 天）',
    'trend.todayUsed': '今日已用 {amount}',
    'trend.todayAdded': '今日新增 {amount}',
    'trend.weekUsed': '合计 {amount}',
    'trend.weekUsedPartial': '已记录合计 {amount}',
    'trend.dayUsed': '已用 {amount}',
    'trend.aria': '近 7 天每日已用柱状图，合计 {week}',
    'trend.sourceNote': '往期来自阿里云每日账单；今日为本地估算',
    'trend.fallbackNote': '部分往期没有官方账单数据，显示本地估算或暂无数据',
    'trend.sourceBill': '官方账单',
    'trend.sourceLocal': '本地估算',
    'trend.sourceNone': '暂无数据',
    'time.justNow': '刚刚',
    'time.secondsAgo': '{n} 秒前',
    'time.minutesAgo': '{n} 分钟前',
    'time.hoursAgo': '{n} 小时前',
    'time.daysAgo': '{n} 天前',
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
    'chip.expiring': 'expiring soon',
    'chip.tip': 'Open Alibaba Cloud voucher details',
    'panel.title': 'Alibaba Cloud vouchers',
    'panel.close': 'Close',
    'panel.available': 'Available voucher balance',
    'panel.count': '{count} available',
    'panel.refresh': 'Refresh',
    'panel.refreshing': 'Refreshing…',
    'panel.updated': 'Updated {relative} · {countdown}',
    'panel.staleUpdated': 'Last updated {relative} · data may be out of date',
    'panel.nextRefresh': 'auto-refreshes in {seconds}s',
    'panel.retryIn': 'auto-retry in {seconds}s',
    'panel.refreshThrottled': 'Just refreshed — try again in {seconds}s',
    'panel.expiringNotice': '{count} voucher(s) expiring within 7 days',
    'panel.empty': 'There are no available vouchers right now.',
    'panel.loading': 'Loading voucher balance…',
    'panel.settings': 'AccessKey settings',
    'panel.retry': 'Retry',
    'voucher.fallback': 'Alibaba Cloud voucher',
    'voucher.expires': 'Valid until {date}',
    'voucher.expiresInDays': 'expires in {days}d',
    'voucher.expiresToday': 'expires today',
    'voucher.noExpiry': 'No expiry date provided',
    'voucher.face': 'Face value {amount}',
    'voucher.scope': 'Applies to: {scope}',
    'trend.title': 'Daily usage (last 7 days)',
    'trend.todayUsed': 'Used today {amount}',
    'trend.todayAdded': 'Added today {amount}',
    'trend.weekUsed': 'Total {amount}',
    'trend.weekUsedPartial': 'Recorded total {amount}',
    'trend.dayUsed': 'Used {amount}',
    'trend.aria': 'Bar chart of daily usage over the last 7 days, total {week}',
    'trend.sourceNote': 'Past days come from Alibaba Cloud daily bills; today is a local estimate',
    'trend.fallbackNote': 'Some past days have no official bill data; showing local estimates or no data',
    'trend.sourceBill': 'official bill',
    'trend.sourceLocal': 'local estimate',
    'trend.sourceNone': 'no data',
    'time.justNow': 'just now',
    'time.secondsAgo': '{n}s ago',
    'time.minutesAgo': '{n}m ago',
    'time.hoursAgo': '{n}h ago',
    'time.daysAgo': '{n}d ago',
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
.dsav-chip{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease}
.dsav-chip:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.dsav-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsav-chip-icon{width:14px;height:14px;flex:none;color:var(--dsw-alias-brand-primary)}
.dsav-chip-amount{color:var(--dsw-alias-label-primary);font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:.005em}
.dsav-chip-stale{color:var(--dsw-alias-state-warn-primary);font-weight:500}
.dsav-chip-warn .dsav-chip-icon{color:var(--dsw-alias-state-warn-primary)}
.dsav-popover{position:fixed;z-index:30000;box-sizing:border-box;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow-y:auto;overscroll-behavior:contain;border-radius:16px;padding:16px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 14px 38px color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);font-size:13px;line-height:1.5;font-family:inherit;text-align:left}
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
.dsav-caption{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.4}
.dsav-amount{font-size:27px;font-weight:650;line-height:1.25;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.dsav-today{margin-top:2px;font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;line-height:1.45}
.dsav-count{flex:none;font-size:12px;line-height:1;padding:5px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsav-banner{margin:0 0 10px;padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-warn-primary);font-size:12px;line-height:1.45}
.dsav-trend{margin:0 0 10px;padding:10px 12px 8px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dsav-trend-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsav-trend-total{color:var(--dsw-alias-label-primary);font-weight:600;font-variant-numeric:tabular-nums}
.dsav-bars{display:flex;align-items:flex-end;gap:4px}
.dsav-bar-col{display:flex;flex-direction:column;align-items:center;gap:2px;flex:1;min-width:0}
.dsav-bar-value{font-size:10.5px;line-height:1.25;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.dsav-bar-col-today .dsav-bar-value{color:var(--dsw-alias-label-primary);font-weight:650}
.dsav-bar-track{display:flex;align-items:flex-end;justify-content:center;width:100%;max-width:22px;height:30px}
.dsav-bar-fill{width:100%;border-radius:3px 3px 1px 1px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,transparent)}
.dsav-bar-fill-none{background:transparent;border-top:1px dashed var(--dsw-alias-border-l2);border-radius:0}
.dsav-bar-col-today .dsav-bar-fill{background:var(--dsw-alias-brand-primary)}
.dsav-bar-label{font-size:11px;line-height:1.25;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.dsav-bar-col-today .dsav-bar-label{color:var(--dsw-alias-label-primary);font-weight:650}
.dsav-trend-note{margin-top:5px;font-size:11.5px;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.dsav-list{display:flex;flex-direction:column;gap:6px;max-height:224px;overflow:auto;margin:0 -2px;padding:0 2px}
.dsav-voucher{display:flex;align-items:flex-start;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dsav-voucher-main{flex:1;min-width:0}
.dsav-voucher-desc{font-size:12.5px;font-weight:550;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.dsav-voucher-tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:11px;font-weight:500;line-height:1.4;white-space:nowrap;vertical-align:baseline}
.dsav-voucher-meta{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:2px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsav-voucher-scope{display:block;max-width:100%;margin-top:2px;font-size:12px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsav-voucher-balance{flex:none;font-size:13px;font-weight:650;line-height:1.45;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);white-space:nowrap}
.dsav-empty{padding:14px 10px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary);border:1px dashed var(--dsw-alias-border-l2);border-radius:10px}
.dsav-error{margin:8px 0 0;padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-state-error-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary);font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}
.dsav-foot{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:12px}
.dsav-foot-text{flex:1 1 190px;min-width:0;font-size:12px;line-height:1.45;color:var(--dsw-alias-label-secondary)}
.dsav-stale{display:block;color:var(--dsw-alias-state-warn-primary)}
.dsav-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;font-weight:500;cursor:pointer;white-space:nowrap}
.dsav-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l2)}
.dsav-btn:disabled{opacity:.55;cursor:default}
.dsav-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.dsav-btn-ghost{border-color:transparent;background:transparent;color:var(--dsw-alias-label-secondary);padding:0 8px}
.dsav-btn-ghost:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-color:transparent}
.dsav-btn-danger{color:var(--dsw-alias-state-error-primary)}
.dsav-intro{margin:0 0 4px;color:var(--dsw-alias-label-secondary);font-size:12.5px}
.dsav-steps{margin:8px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:4px;color:var(--dsw-alias-label-secondary);font-size:12.5px}
.dsav-steps li::marker{color:var(--dsw-alias-label-primary);font-weight:600}
.dsav-field{display:flex;flex-direction:column;gap:4px;margin-top:10px}
.dsav-label{font-size:12.5px;font-weight:550;color:var(--dsw-alias-label-primary)}
.dsav-input{display:block;width:100%;height:34px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none}
.dsav-input::placeholder{color:var(--dsw-alias-label-secondary)}
.dsav-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.dsav-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:14px}
.dsav-spacer{flex:1 1 auto}
.dsav-note{margin-top:8px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsav-masked{margin:0 0 4px;font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:reduce){.dsav-chip{transition:none}}
@media (max-width:520px){.dsav-chip-prefix{display:none}.dsav-popover{padding:14px;border-radius:14px}.dsav-amountbox{padding:10px 12px}.dsav-trend{padding:10px 10px 8px}}
@media (max-height:560px){.dsav-list{max-height:150px}}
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

/** Compact amount for bar labels: ¥4.93, ¥0, ¥12.5. */
function compactAmount(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const sign = number < 0 ? '-' : '';
  const [whole, fraction] = Math.abs(number).toFixed(2).split('.');
  const trimmed = fraction.replace(/0+$/, '');
  return `${sign}¥${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${trimmed ? '.' + trimmed : ''}`;
}

const DAY_MS = 86400000;
const EXPIRY_SOON_DAYS = 7;
const BAR_TRACK_HEIGHT = 30;

function parseTimeMs(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || value === '') return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatRelative(t, value, nowMs) {
  const timeMs = parseTimeMs(value);
  if (timeMs === null) return '—';
  const diff = Math.max(0, nowMs - timeMs);
  if (diff < 10000) return t('time.justNow');
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return t('time.secondsAgo', { n: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t('time.minutesAgo', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('time.hoursAgo', { n: hours });
  return t('time.daysAgo', { n: Math.floor(hours / 24) });
}

/** Whole days left until a voucher expires; 0 means it expires within a day. */
function daysUntilExpiry(expiryTime, nowMs) {
  const timeMs = parseTimeMs(expiryTime);
  if (timeMs === null) return null;
  const diff = timeMs - nowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / DAY_MS);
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
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // Local validation/submit errors win; otherwise follow the latest background
  // failure so a fresh error from a poll is visible without reopening the form.
  const shownError = error || (initialError ? friendlyError(t, initialError) : '');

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
      {shownError ? <div className="dsav-error" role="alert">{shownError}</div> : null}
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
  const [now, setNow] = useState(() => Date.now());
  const [nextPollAt, setNextPollAt] = useState(null);
  const [refreshNotice, setRefreshNotice] = useState('');
  const mountedRef = useRef(false);
  const chipRef = useRef(null);
  const panelRef = useRef(null);
  const hadOpenRef = useRef(false);
  const restoreFocusRef = useRef(true);

  const load = useCallback(async (force) => {
    if (force) {
      setRefreshing(true);
      setRefreshNotice('');
    }
    try {
      const result = await apiRequest(force ? '/balance?refresh=1' : '/balance', { method: 'GET' });
      if (!mountedRef.current) return;
      if (typeof result.refreshSeconds === 'number') setRefreshSeconds(result.refreshSeconds);
      if (result.ok) {
        setBalance(result);
        setFailure(null);
        if (force && result.refreshThrottled) {
          setRefreshNotice(t('panel.refreshThrottled', { seconds: Math.max(1, Math.ceil((Number(result.retryInMs) || 0) / 1000)) }));
        }
      } else {
        if (result.configured === false) setBalance(null);
        setFailure(result);
      }
      setNow(Date.now());
    } catch (requestError) {
      if (!mountedRef.current) return;
      setFailure({ ok: false, error: { code: requestError?.code || 'NETWORK', message: String(requestError?.message || requestError) } });
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        if (force) setRefreshing(false);
      }
    }
  }, [t]);

  useEffect(() => {
    mountedRef.current = true;
    load(false);
    return () => { mountedRef.current = false; };
  }, [load]);

  useEffect(() => {
    const interval = Math.max(15, Number(refreshSeconds) || 60) * 1000;
    setNextPollAt(Date.now() + interval);
    const timer = window.setInterval(() => {
      setNextPollAt(Date.now() + interval);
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

  // Tick once a second only while the popover is open, for relative time and
  // the countdown to the next poll.
  useEffect(() => {
    if (!open) return undefined;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!refreshNotice) return undefined;
    const timer = window.setTimeout(() => setRefreshNotice(''), 4000);
    return () => window.clearTimeout(timer);
  }, [refreshNotice]);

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
    const margin = 12;
    const width = Math.min(440, Math.max(200, window.innerWidth - margin * 2));
    let center = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const minCenter = margin + width / 2;
    const maxCenter = window.innerWidth - margin - width / 2;
    center = maxCenter >= minCenter ? Math.max(minCenter, Math.min(maxCenter, center)) : window.innerWidth / 2;
    const bottom = rect ? Math.max(12, window.innerHeight - rect.top + 10) : 80;
    const maxHeight = Math.max(120, window.innerHeight - bottom - 12);
    setAnchor({ left: center, bottom, width, maxHeight });
    const needsSetup = failure?.configured === false && !balance;
    setSetupMode(needsSetup);
    setNow(Date.now());
    setOpen(true);
    load(false);
  };

  const onSaved = (payload) => {
    setBalance(payload);
    setFailure(null);
    setRefreshSeconds(typeof payload.refreshSeconds === 'number' ? payload.refreshSeconds : refreshSeconds);
    setSetupMode(false);
    setNow(Date.now());
    setRefreshNotice('');
  };

  const onCleared = () => {
    setBalance(null);
    setFailure({ ok: false, configured: false, error: { code: 'NOT_CONFIGURED', message: 'AccessKey is not configured' } });
    setRefreshing(false);
    setRefreshNotice('');
  };

  const vouchers = Array.isArray(balance?.vouchers) ? balance.vouchers : [];
  const soonCount = vouchers.reduce((count, voucher) => {
    const daysLeft = daysUntilExpiry(voucher.expiryTime, now);
    return count + (daysLeft !== null && daysLeft <= EXPIRY_SOON_DAYS ? 1 : 0);
  }, 0);

  let chipText = null;
  let chipWarn = false;
  let chipMark = null;
  if (balance) {
    const staleChip = Boolean(balance.stale || failure);
    chipWarn = staleChip || soonCount > 0;
    chipMark = staleChip ? t('chip.staleShort') : soonCount > 0 ? t('chip.expiring') : null;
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
      if (event.shiftKey && (active === first || active === panel || !panel.contains(active))) {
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
    const stale = Boolean(balance.stale || failure);
    const history = balance.history && Array.isArray(balance.history.daily) ? balance.history : null;
    const officialPastMissing = history ? history.daily.slice(0, -1).some(day => day.source !== 'bill') : false;
    const relativeText = formatRelative(t, balance.fetchedAt, now);
    const retrySource = failure || balance;
    const retryAtMs = parseTimeMs(retrySource?.retryAt);
    let footText;
    if (stale) {
      footText = t('panel.staleUpdated', { relative: relativeText });
      if (retryAtMs !== null && retryAtMs > now) {
        footText += ' · ' + t('panel.retryIn', { seconds: Math.max(1, Math.ceil((retryAtMs - now) / 1000)) });
      }
    } else {
      const remaining = nextPollAt !== null ? Math.max(0, Math.ceil((nextPollAt - now) / 1000)) : refreshSeconds;
      footText = t('panel.updated', { relative: relativeText, countdown: t('panel.nextRefresh', { seconds: remaining }) });
    }
    content = (
      <>
        <div className="dsav-amountbox">
          <div className="dsav-amountmain">
            <div className="dsav-caption">{t('panel.available')}</div>
            <div className="dsav-amount">{money(balance.total)}</div>
            {history ? (
              <div className="dsav-today">
                {history.todayAdded > 0 && history.todayUsed <= 0
                  ? t('trend.todayAdded', { amount: money(history.todayAdded) })
                  : t('trend.todayUsed', { amount: money(history.todayUsed) })}
              </div>
            ) : null}
          </div>
          <span className="dsav-count">{t('panel.count', { count: vouchers.length })}</span>
        </div>
        {soonCount > 0 ? <div className="dsav-banner" role="status">{t('panel.expiringNotice', { count: soonCount })}</div> : null}
        {history ? (
          <div className="dsav-trend">
            <div className="dsav-trend-head">
              <span>{t('trend.title')}</span>
              <span className="dsav-trend-total">
                {t(officialPastMissing ? 'trend.weekUsedPartial' : 'trend.weekUsed', { amount: money(history.weekUsed) })}
              </span>
            </div>
            <div className="dsav-bars" role="img" aria-label={t('trend.aria', { week: money(history.weekUsed) })}>
              {history.daily.map((day) => {
                const ratio = history.maxDailyUsed > 0 ? Math.max(0, Math.min(1, Number(day.used) / history.maxDailyUsed)) : 0;
                const height = ratio > 0 ? Math.max(3, Math.round(BAR_TRACK_HEIGHT * ratio)) : 2;
                const sourceText = day.source === 'bill' ? t('trend.sourceBill') : day.source === 'local' ? t('trend.sourceLocal') : t('trend.sourceNone');
                const barTitle = day.available
                  ? `${day.label} · ${t('trend.dayUsed', { amount: money(day.used) })} · ${sourceText}`
                  : `${day.label} · ${sourceText}`;
                return (
                  <div className={`dsav-bar-col${day.isToday ? ' dsav-bar-col-today' : ''}`} key={day.date} title={barTitle}>
                    <span className="dsav-bar-value">{day.available ? compactAmount(day.used) : '—'}</span>
                    <div className="dsav-bar-track">
                      <div className={`dsav-bar-fill${day.available ? '' : ' dsav-bar-fill-none'}`} style={{ height: `${height}px` }} />
                    </div>
                    <span className="dsav-bar-label">{day.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="dsav-trend-note">{officialPastMissing ? t('trend.fallbackNote') : t('trend.sourceNote')}</div>
          </div>
        ) : null}
        {failure && !balance.stale ? <div className="dsav-error" role="alert">{friendlyError(t, failure)}</div> : null}
        {balance.stale && balance.warning ? <div className="dsav-error" role="alert">{friendlyError(t, { error: balance.warning })}</div> : null}
        {vouchers.length === 0 ? (
          <div className="dsav-empty">{t('panel.empty')}</div>
        ) : (
          <div className="dsav-list">
            {vouchers.map((voucher, index) => {
              const daysLeft = daysUntilExpiry(voucher.expiryTime, now);
              const expireSoon = daysLeft !== null && daysLeft <= EXPIRY_SOON_DAYS;
              return (
                <div className="dsav-voucher" key={voucher.id || voucher.no || index}>
                  <div className="dsav-voucher-main">
                    <div className="dsav-voucher-desc">
                      {voucher.description || voucher.no || t('voucher.fallback')}
                      {expireSoon ? (
                        <span className="dsav-voucher-tag">
                          {daysLeft <= 0 ? t('voucher.expiresToday') : t('voucher.expiresInDays', { days: daysLeft })}
                        </span>
                      ) : null}
                    </div>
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
              );
            })}
          </div>
        )}
        <div className="dsav-foot">
          <span className="dsav-foot-text">{footText}</span>
          <button className="dsav-btn dsav-btn-ghost" type="button" onClick={() => load(true)} disabled={refreshing}>
            {refreshing ? t('panel.refreshing') : t('panel.refresh')}
          </button>
          <button className="dsav-btn dsav-btn-ghost" type="button" onClick={() => setSetupMode(true)}>{t('panel.settings')}</button>
        </div>
        {refreshNotice ? <p className="dsav-note" role="status">{refreshNotice}</p> : null}
      </>
    );
  }

  const panel = open && anchor ? (
    <div
      className="dsav-popover"
      ref={panelRef}
      role="dialog"
      aria-labelledby="dsav-voucher-panel-title"
      tabIndex={-1}
      style={{ left: `${anchor.left}px`, bottom: `${anchor.bottom}px`, width: `${anchor.width}px`, maxHeight: `${anchor.maxHeight}px`, transform: 'translateX(-50%)' }}
    >
      <div className="dsav-head">
        <div className="dsav-title"><TicketIcon className="dsav-title-icon" /><span id="dsav-voucher-panel-title">{t('panel.title')}</span></div>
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
          aria-label={balance ? `${t('chip.prefix')} ${money(balance.total)}${chipMark ? ' · ' + chipMark : ''}` : chipText || t('chip.setup')}
          title={t('chip.tip')}
        >
          <TicketIcon className="dsav-chip-icon" />
          {balance ? (
            <>
              <span className="dsav-chip-prefix">{t('chip.prefix')}</span>
              <span className="dsav-chip-amount">{money(balance.total)}</span>
              {chipMark ? <span className="dsav-chip-stale">· {chipMark}</span> : null}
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
