// Built from src/client.jsx by scripts/build-client.mjs. Do not edit by hand.
window.__ModuleLoader__.load({id:"dsh-aliyun-voucher",factory:(require)=>{var module={exports:{}};var exports=module.exports;
const React = require("react");
const { useState, useEffect, useRef, useCallback } = React;
const PACKAGE_NAME = "dsh-aliyun-voucher";
const NS = "dsh-aliyun-voucher";
const API_BASE = "/dsh-aliyun-voucher/api";
const MESSAGES = {
  zh: {
    "chip.loading": "\u963F\u91CC\u4E91\u4EE3\u91D1\u5238 \xB7 \u8BFB\u53D6\u4E2D\u2026",
    "chip.setup": "\u963F\u91CC\u4E91\u4EE3\u91D1\u5238 \xB7 \u5F85\u914D\u7F6E",
    "chip.error": "\u963F\u91CC\u4E91\u4EE3\u91D1\u5238 \xB7 \u8BFB\u53D6\u5931\u8D25",
    "chip.prefix": "\u963F\u91CC\u4E91\u4EE3\u91D1\u5238 \xB7 \u5269\u4F59",
    "chip.staleShort": "\u6570\u636E\u53EF\u80FD\u5DF2\u8FC7\u671F",
    "chip.tip": "\u70B9\u51FB\u67E5\u770B\u963F\u91CC\u4E91\u4EE3\u91D1\u5238\u660E\u7EC6",
    "panel.title": "\u963F\u91CC\u4E91\u4EE3\u91D1\u5238",
    "panel.close": "\u5173\u95ED",
    "panel.available": "\u53EF\u7528\u4EE3\u91D1\u5238\u4F59\u989D",
    "panel.count": "{count} \u5F20\u53EF\u7528",
    "panel.refresh": "\u5237\u65B0",
    "panel.refreshing": "\u5237\u65B0\u4E2D\u2026",
    "panel.updated": "\u66F4\u65B0\u4E8E {time} \xB7 \u6BCF {seconds} \u79D2\u81EA\u52A8\u5237\u65B0",
    "panel.staleUpdated": "\u4E0A\u6B21\u66F4\u65B0\u4E8E {time} \xB7 \u6570\u636E\u53EF\u80FD\u5DF2\u8FC7\u671F",
    "panel.empty": "\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684\u4EE3\u91D1\u5238\u3002",
    "panel.loading": "\u6B63\u5728\u67E5\u8BE2\u4EE3\u91D1\u5238\u4F59\u989D\u2026",
    "panel.settings": "AccessKey \u8BBE\u7F6E",
    "panel.retry": "\u91CD\u8BD5",
    "voucher.fallback": "\u963F\u91CC\u4E91\u4EE3\u91D1\u5238",
    "voucher.expires": "\u6709\u6548\u671F\u81F3 {date}",
    "voucher.noExpiry": "\u672A\u63D0\u4F9B\u5230\u671F\u65F6\u95F4",
    "voucher.face": "\u9762\u503C {amount}",
    "voucher.scope": "\u9002\u7528\uFF1A{scope}",
    "error.notConfigured": "\u5C1A\u672A\u914D\u7F6E\u963F\u91CC\u4E91 AccessKey\u3002",
    "error.network": "\u65E0\u6CD5\u8FDE\u63A5\u963F\u91CC\u4E91\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002",
    "error.invalidKey": "AccessKey ID \u65E0\u6548\u6216\u5DF2\u505C\u7528\u3002\u8BF7\u68C0\u67E5 AccessKey\uFF0C\u6216\u91CD\u65B0\u751F\u6210\u4E00\u4E2A\u3002",
    "error.inactiveKey": "\u8FD9\u4E2A AccessKey \u5DF2\u88AB\u7981\u7528\u3002\u8BF7\u5728\u963F\u91CC\u4E91 RAM \u63A7\u5236\u53F0\u542F\u7528\u5B83\uFF0C\u6216\u6362\u4E00\u4E2A\u53EF\u7528\u7684 AccessKey\u3002",
    "error.badSignature": "AccessKey Secret \u4E0D\u6B63\u786E\uFF0C\u6216\u672C\u673A\u65F6\u95F4\u504F\u5DEE\u8FC7\u5927\u3002",
    "error.forbidden": "\u8FD9\u4E2A AccessKey \u6CA1\u6709\u67E5\u8BE2\u4EE3\u91D1\u5238\u7684\u6743\u9650\u3002\u8BF7\u4E3A\u5BF9\u5E94\u7684 RAM \u7528\u6237\u6388\u4E88 AliyunBSSReadOnlyAccess\uFF08\u9700\u8981 bss:QueryCashCoupons / bss:DescribeCoupons \u6743\u9650\uFF09\u540E\u91CD\u8BD5\u3002",
    "error.throttled": "\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF0C\u963F\u91CC\u4E91\u6682\u65F6\u9650\u6D41\u4E86\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002",
    "error.expiredToken": "\u4E34\u65F6\u51ED\u636E\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u66F4\u65B0 AccessKey\u3002",
    "error.badEndpoint": "\u63D2\u4EF6\u914D\u7F6E\u7684\u963F\u91CC\u4E91\u63A5\u53E3\u5730\u5740\u65E0\u6548\u3002",
    "error.forbiddenOwner": "\u5F53\u524D\u4F1A\u8BDD\u6CA1\u6709\u8BBF\u95EE\u63D2\u4EF6\u63A5\u53E3\u7684\u6743\u9650\u3002",
    "error.upstream": "\u963F\u91CC\u4E91\u8FD4\u56DE\u9519\u8BEF\uFF1A{message}\uFF08{code}\uFF09",
    "error.requestId": "\u8BF7\u6C42 ID\uFF1A{id}",
    "error.unknown": "\u8BFB\u53D6\u5931\u8D25\uFF1A{message}",
    "setup.intro": "\u63D2\u4EF6\u901A\u8FC7\u963F\u91CC\u4E91 BSS OpenAPI \u67E5\u8BE2\u4EE3\u91D1\u5238\u4F59\u989D\uFF0C\u9700\u8981\u4E00\u4E2A\u6709\u8D39\u7528\u4E2D\u5FC3\u53EA\u8BFB\u6743\u9650\u7684 AccessKey\u3002",
    "setup.keyNote": "\u6CE8\u610F\uFF1A\u8C03\u7528\u6A21\u578B\u7684 ALIYUN_API_KEY\uFF08\u5343\u95EEAI\u5E73\u53F0 API Key\uFF09\u4E0D\u80FD\u67E5\u8BE2\u8D26\u5355\uFF0C\u8FD9\u91CC\u9700\u8981\u7684\u662F\u963F\u91CC\u4E91 AccessKey ID / AccessKey Secret\u3002",
    "setup.step1": "\u767B\u5F55\u963F\u91CC\u4E91\u63A7\u5236\u53F0\uFF0C\u521B\u5EFA\u4E00\u4E2A RAM \u7528\u6237\u5E76\u751F\u6210 AccessKey\uFF08\u4E0D\u5EFA\u8BAE\u76F4\u63A5\u4F7F\u7528\u4E3B\u8D26\u53F7 AccessKey\uFF09\u3002",
    "setup.step2": "\u7ED9\u8BE5 RAM \u7528\u6237\u6388\u4E88 AliyunBSSReadOnlyAccess\uFF08\u53EA\u8BFB\u8BBF\u95EE\u8D39\u7528\u4E0E\u6210\u672C\uFF09\uFF0C\u6216\u81F3\u5C11\u6388\u4E88 bss:DescribeCoupons \u6743\u9650\u3002",
    "setup.step3": "\u628A AccessKey ID \u548C AccessKey Secret \u586B\u5728\u4E0B\u9762\u3002Secret \u53EA\u4FDD\u5B58\u5728\u672C\u673A DSH \u51ED\u636E\u5B58\u50A8\u4E2D\uFF0C\u4E0D\u4F1A\u56DE\u663E\u5230\u9875\u9762\u3002",
    "setup.idLabel": "AccessKey ID",
    "setup.secretLabel": "AccessKey Secret",
    "setup.idPlaceholder": "\u4F8B\u5982 LTAI5t...",
    "setup.secretPlaceholder": "\u7C98\u8D34 AccessKey Secret",
    "setup.save": "\u4FDD\u5B58\u5E76\u67E5\u8BE2",
    "setup.saving": "\u6B63\u5728\u9A8C\u8BC1\u2026",
    "setup.validateNote": "\u4FDD\u5B58\u524D\u4F1A\u5148\u7528\u5B83\u505A\u4E00\u6B21\u53EA\u8BFB\u67E5\u8BE2\u9A8C\u8BC1\uFF0C\u901A\u8FC7\u540E\u624D\u4F1A\u4FDD\u5B58\u3002",
    "setup.cancel": "\u53D6\u6D88",
    "setup.masked": "\u5F53\u524D\u5DF2\u4FDD\u5B58\uFF1A{masked}",
    "setup.clear": "\u6E05\u9664\u5DF2\u4FDD\u5B58\u7684\u51ED\u636E",
    "setup.clearing": "\u6B63\u5728\u6E05\u9664\u2026",
    "setup.clearConfirm": "\u786E\u5B9A\u8981\u6E05\u9664\u5DF2\u4FDD\u5B58\u7684\u963F\u91CC\u4E91 AccessKey \u5417\uFF1F\u6E05\u9664\u540E\u5C06\u65E0\u6CD5\u67E5\u8BE2\u4EE3\u91D1\u5238\u4F59\u989D\u3002",
    "setup.missing": "\u8BF7\u586B\u5199 AccessKey ID \u548C AccessKey Secret\u3002",
    "setup.storageError": "\u67E5\u8BE2\u6210\u529F\uFF0C\u4F46\u51ED\u636E\u4FDD\u5B58\u5931\u8D25\uFF1A{message}"
  },
  en: {
    "chip.loading": "Alibaba Cloud vouchers \xB7 loading\u2026",
    "chip.setup": "Alibaba Cloud vouchers \xB7 set up",
    "chip.error": "Alibaba Cloud vouchers \xB7 unavailable",
    "chip.prefix": "Alibaba Cloud vouchers \xB7 left",
    "chip.staleShort": "data may be out of date",
    "chip.tip": "Open Alibaba Cloud voucher details",
    "panel.title": "Alibaba Cloud vouchers",
    "panel.close": "Close",
    "panel.available": "Available voucher balance",
    "panel.count": "{count} available",
    "panel.refresh": "Refresh",
    "panel.refreshing": "Refreshing\u2026",
    "panel.updated": "Updated {time} \xB7 auto-refreshes every {seconds}s",
    "panel.staleUpdated": "Last updated {time} \xB7 data may be out of date",
    "panel.empty": "There are no available vouchers right now.",
    "panel.loading": "Loading voucher balance\u2026",
    "panel.settings": "AccessKey settings",
    "panel.retry": "Retry",
    "voucher.fallback": "Alibaba Cloud voucher",
    "voucher.expires": "Valid until {date}",
    "voucher.noExpiry": "No expiry date provided",
    "voucher.face": "Face value {amount}",
    "voucher.scope": "Applies to: {scope}",
    "error.notConfigured": "No Alibaba Cloud AccessKey is configured yet.",
    "error.network": "Could not reach Alibaba Cloud. Check the network and try again.",
    "error.invalidKey": "The AccessKey ID is invalid or inactive. Check it or create a new AccessKey.",
    "error.inactiveKey": "This AccessKey is disabled. Enable it in the Alibaba Cloud RAM console or use another one.",
    "error.badSignature": "The AccessKey Secret is incorrect, or the system clock is too far off.",
    "error.forbidden": "This AccessKey is not allowed to query vouchers. Grant AliyunBSSReadOnlyAccess (bss:QueryCashCoupons / bss:DescribeCoupons) to the RAM user and try again.",
    "error.throttled": "Alibaba Cloud is throttling requests. Please try again in a moment.",
    "error.expiredToken": "The temporary credentials have expired. Update the AccessKey.",
    "error.badEndpoint": "The Alibaba Cloud endpoint configured for this plugin is invalid.",
    "error.forbiddenOwner": "This session is not allowed to access the plugin routes.",
    "error.upstream": "Alibaba Cloud returned an error: {message} ({code})",
    "error.requestId": "Request ID: {id}",
    "error.unknown": "Request failed: {message}",
    "setup.intro": "This plugin reads your voucher balance through Alibaba Cloud BSS OpenAPI. It needs an AccessKey with read-only billing permissions.",
    "setup.keyNote": "Note: the ALIYUN_API_KEY used for model calls cannot query billing. This needs an Alibaba Cloud AccessKey ID and AccessKey Secret.",
    "setup.step1": "Create a RAM user in the Alibaba Cloud console and generate an AccessKey for it (a root-account AccessKey is not recommended).",
    "setup.step2": "Grant that RAM user AliyunBSSReadOnlyAccess (read-only Billing and Cost Management), or at least bss:DescribeCoupons.",
    "setup.step3": "Enter the AccessKey ID and AccessKey Secret below. The secret stays in DSH's local credential store on this machine and is never sent back to this page.",
    "setup.idLabel": "AccessKey ID",
    "setup.secretLabel": "AccessKey Secret",
    "setup.idPlaceholder": "For example LTAI5t...",
    "setup.secretPlaceholder": "Paste the AccessKey Secret",
    "setup.save": "Save and query",
    "setup.saving": "Verifying\u2026",
    "setup.validateNote": "The credentials are verified with one read-only query before they are saved.",
    "setup.cancel": "Cancel",
    "setup.masked": "Currently saved: {masked}",
    "setup.clear": "Remove saved credentials",
    "setup.clearing": "Removing\u2026",
    "setup.clearConfirm": "Remove the saved Alibaba Cloud AccessKey? Voucher queries will stop working until you configure it again.",
    "setup.missing": "Enter both the AccessKey ID and the AccessKey Secret.",
    "setup.storageError": "The query worked, but saving the credentials failed: {message}"
  }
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
  if (!Number.isFinite(number)) return "\u2014";
  const sign = number < 0 ? "-" : "";
  const absolute = Math.abs(number);
  const fixed = absolute.toFixed(2);
  const [whole, fraction] = fixed.split(".");
  return `${sign}\xA5${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction}`;
}
function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function formatClock(value) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (number) => String(number).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
function friendlyError(t, failure) {
  const detail = failure?.error ?? failure ?? {};
  const code = String(detail.code ?? "");
  const upstream = String(detail.upstreamCode ?? "").toLowerCase();
  let message;
  if (code === "NOT_CONFIGURED") message = t("error.notConfigured");
  else if (code === "NETWORK" || code === "NETWORK_ERROR") message = t("error.network");
  else if (code === "BAD_ENDPOINT") message = t("error.badEndpoint");
  else if (code === "FORBIDDEN") message = t("error.forbiddenOwner");
  else if (code === "CREDENTIAL_ERROR" || code === "INTERNAL" || code === "STORAGE_ERROR") {
    message = t("error.unknown", { message: detail.message || code });
  } else if (upstream.includes("invalidaccesskeyid") && (upstream.includes("inactive") || upstream.includes("disabled"))) {
    message = t("error.inactiveKey");
  } else if (upstream.includes("invalidaccesskeyid")) {
    message = t("error.invalidKey");
  } else if (upstream.includes("signature")) {
    message = t("error.badSignature");
  } else if (upstream.includes("forbidden") || upstream.includes("nopermission") || upstream.includes("accountnoquerypricepermission") || upstream.includes("no permission")) {
    message = t("error.forbidden");
  } else if (upstream.includes("throttl") || upstream.includes("flowcontrol")) {
    message = t("error.throttled");
  } else if (upstream.includes("expiredtoken") || upstream.includes("securitytoken")) {
    message = t("error.expiredToken");
  } else if (detail.upstreamCode) {
    message = t("error.upstream", { message: detail.message || detail.upstreamCode, code: detail.upstreamCode });
  } else {
    message = t("error.unknown", { message: detail.message || code || "Unknown error" });
  }
  if (detail.requestId) message += "\n" + t("error.requestId", { id: detail.requestId });
  return message;
}
async function apiRequest(path, init) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      cache: "no-store",
      credentials: "same-origin",
      ...init,
      headers: { accept: "application/json", ...init?.headers || {} }
    });
  } catch (error) {
    throw Object.assign(new Error(String(error?.message || error)), { code: "NETWORK" });
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (body !== null && typeof body === "object") {
    if (!response.ok && !body.error) {
      return { ok: false, error: { code: `HTTP_${response.status}`, message: `HTTP ${response.status}` } };
    }
    return body;
  }
  throw Object.assign(new Error(`HTTP ${response.status}`), { code: `HTTP_${response.status}` });
}
function TicketIcon({ className }) {
  return /* @__PURE__ */ React.createElement("svg", { className, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement("path", { d: "M2.2 4.7c0-.8.6-1.4 1.4-1.4h8.8c.8 0 1.4.6 1.4 1.4v1.2a1.4 1.4 0 0 0 0 2.8v1.2c0 .8-.6 1.4-1.4 1.4H3.6c-.8 0-1.4-.6-1.4-1.4V8.7a1.4 1.4 0 0 0 0-2.8V4.7Z", stroke: "currentColor", strokeWidth: "1.35", strokeLinejoin: "round" }), /* @__PURE__ */ React.createElement("path", { d: "M9.1 4.3v.9M9.1 7.1v.9M9.1 9.9v.9", stroke: "currentColor", strokeWidth: "1.15", strokeLinecap: "round", opacity: ".65" }), /* @__PURE__ */ React.createElement("path", { d: "M6.6 5.8 5.4 7.1l1.2 1.3M4.7 7.3h2.8M4.7 8.5h2.8M5.3 7v2.6", stroke: "currentColor", strokeWidth: "1.05", strokeLinecap: "round", strokeLinejoin: "round", opacity: ".85" }));
}
function CloseIcon() {
  return /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement("path", { d: "m4 4 8 8M12 4l-8 8", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round" }));
}
function SetupForm({ t, configured, masked, initialError, onSaved, onCancel, onCleared }) {
  const [accessKeyId, setAccessKeyId] = useState("");
  const [accessKeySecret, setAccessKeySecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState(initialError ? friendlyError(t, initialError) : "");
  const [notice, setNotice] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const id = accessKeyId.trim();
    const secret = accessKeySecret.trim();
    if (!id || !secret) {
      setError(t("setup.missing"));
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/credentials", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accessKeyId: id, accessKeySecret: secret })
      });
      if (result.ok && result.balance) {
        setAccessKeySecret("");
        onSaved(result.balance);
      } else if (result.error?.code === "STORAGE_ERROR") {
        setError(t("setup.storageError", { message: result.error.message }));
      } else {
        setError(friendlyError(t, result));
      }
    } catch (requestError) {
      setError(friendlyError(t, { ok: false, error: { code: requestError?.code || "NETWORK", message: String(requestError?.message || requestError) } }));
    } finally {
      setBusy(false);
    }
  };
  const clear = async () => {
    if (clearing || busy) return;
    if (typeof window.confirm === "function" && !window.confirm(t("setup.clearConfirm"))) return;
    setClearing(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/credentials", { method: "DELETE" });
      if (result.ok) {
        setNotice(t("error.notConfigured"));
        onCleared();
      } else {
        setError(friendlyError(t, result));
      }
    } catch (requestError) {
      setError(friendlyError(t, { ok: false, error: { code: requestError?.code || "NETWORK", message: String(requestError?.message || requestError) } }));
    } finally {
      setClearing(false);
    }
  };
  const firstRun = !configured;
  return /* @__PURE__ */ React.createElement("form", { onSubmit: submit, noValidate: true }, /* @__PURE__ */ React.createElement("p", { className: "dsav-intro" }, t("setup.intro")), /* @__PURE__ */ React.createElement("p", { className: "dsav-masked" }, t("setup.keyNote")), masked ? /* @__PURE__ */ React.createElement("p", { className: "dsav-masked" }, t("setup.masked", { masked })) : null, firstRun ? /* @__PURE__ */ React.createElement("ol", { className: "dsav-steps" }, /* @__PURE__ */ React.createElement("li", null, t("setup.step1")), /* @__PURE__ */ React.createElement("li", null, t("setup.step2")), /* @__PURE__ */ React.createElement("li", null, t("setup.step3"))) : null, /* @__PURE__ */ React.createElement("label", { className: "dsav-field" }, /* @__PURE__ */ React.createElement("span", { className: "dsav-label" }, t("setup.idLabel")), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "dsav-input",
      name: "accessKeyId",
      type: "text",
      value: accessKeyId,
      onChange: (event) => setAccessKeyId(event.target.value),
      placeholder: t("setup.idPlaceholder"),
      autoComplete: "off",
      autoCapitalize: "off",
      spellCheck: false,
      disabled: busy || clearing
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "dsav-field" }, /* @__PURE__ */ React.createElement("span", { className: "dsav-label" }, t("setup.secretLabel")), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "dsav-input",
      name: "accessKeySecret",
      type: "password",
      value: accessKeySecret,
      onChange: (event) => setAccessKeySecret(event.target.value),
      placeholder: t("setup.secretPlaceholder"),
      autoComplete: "new-password",
      autoCapitalize: "off",
      spellCheck: false,
      disabled: busy || clearing
    }
  )), firstRun ? /* @__PURE__ */ React.createElement("p", { className: "dsav-note" }, t("setup.validateNote")) : null, error ? /* @__PURE__ */ React.createElement("div", { className: "dsav-error", role: "alert" }, error) : null, notice ? /* @__PURE__ */ React.createElement("p", { className: "dsav-note", role: "status" }, notice) : null, /* @__PURE__ */ React.createElement("div", { className: "dsav-actions" }, /* @__PURE__ */ React.createElement("button", { className: "dsav-btn dsav-btn-primary", type: "submit", disabled: busy || clearing }, busy ? t("setup.saving") : t("setup.save")), /* @__PURE__ */ React.createElement("button", { className: "dsav-btn", type: "button", onClick: onCancel, disabled: busy || clearing }, t("setup.cancel")), /* @__PURE__ */ React.createElement("span", { className: "dsav-spacer" }), configured ? /* @__PURE__ */ React.createElement("button", { className: "dsav-btn dsav-btn-ghost dsav-btn-danger", type: "button", onClick: clear, disabled: busy || clearing }, clearing ? t("setup.clearing") : t("setup.clear")) : null));
}
function VoucherBalance({ t, useDocumentPortal }) {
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
      const result = await apiRequest(force ? "/balance?refresh=1" : "/balance", { method: "GET" });
      if (!mountedRef.current) return;
      if (typeof result.refreshSeconds === "number") setRefreshSeconds(result.refreshSeconds);
      if (result.ok) {
        setBalance(result);
        setFailure(null);
      } else {
        if (result.configured === false) setBalance(null);
        setFailure(result);
      }
    } catch (requestError) {
      if (!mountedRef.current) return;
      setFailure({ ok: false, error: { code: requestError?.code || "NETWORK", message: String(requestError?.message || requestError) } });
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
    return () => {
      mountedRef.current = false;
    };
  }, [load]);
  useEffect(() => {
    const interval = Math.max(15, Number(refreshSeconds) || 60) * 1e3;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(false);
    }, interval);
    return () => window.clearInterval(timer);
  }, [refreshSeconds, load]);
  useEffect(() => {
    const wake = () => {
      if (document.visibilityState === "visible") load(false);
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
    };
  }, [load]);
  useEffect(() => {
    if (!open) return void 0;
    const onPointerDown = (event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (chipRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      restoreFocusRef.current = false;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);
  useEffect(() => {
    if (!open) return void 0;
    const onResize = () => {
      restoreFocusRef.current = false;
      setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);
  useEffect(() => {
    if (open) hadOpenRef.current = true;
    else if (hadOpenRef.current) {
      hadOpenRef.current = false;
      if (restoreFocusRef.current) {
        try {
          chipRef.current?.focus({ preventScroll: true });
        } catch {
        }
      }
    }
  }, [open]);
  useEffect(() => {
    if (!open) return void 0;
    const frame = window.requestAnimationFrame(() => {
      try {
        panelRef.current?.focus({ preventScroll: true });
      } catch {
      }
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
    setRefreshSeconds(typeof payload.refreshSeconds === "number" ? payload.refreshSeconds : refreshSeconds);
    setSetupMode(false);
  };
  const onCleared = () => {
    setBalance(null);
    setFailure({ ok: false, configured: false, error: { code: "NOT_CONFIGURED", message: "AccessKey is not configured" } });
    setRefreshing(false);
  };
  let chipText = null;
  let chipWarn = false;
  if (balance) {
    chipWarn = Boolean(balance.stale || failure);
  } else if (failure) {
    chipWarn = failure.configured !== false;
    chipText = failure.configured === false ? t("chip.setup") : t("chip.error");
  } else {
    chipText = t("chip.loading");
  }
  const handlePortalKey = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key === "Tab") {
      const panel2 = panelRef.current;
      if (!panel2) return;
      const focusable = [...panel2.querySelectorAll("button:not([disabled]),input:not([disabled]),a[href]")].filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel2)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel2.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  const configuredForForm = Boolean(balance || failure && failure.configured !== false);
  const masked = balance?.accessKeyIdMasked || failure?.accessKeyIdMasked || "";
  const showSetup = setupMode || !balance && failure?.configured === false;
  let content;
  if (showSetup) {
    content = /* @__PURE__ */ React.createElement(
      SetupForm,
      {
        t,
        configured: configuredForForm,
        masked,
        initialError: failure?.configured === false ? null : failure,
        onSaved,
        onCancel: () => setOpen(false),
        onCleared
      }
    );
  } else if (!balance && !failure) {
    content = /* @__PURE__ */ React.createElement("div", { className: "dsav-empty" }, t("panel.loading"));
  } else if (!balance && failure) {
    content = /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "dsav-error", role: "alert" }, friendlyError(t, failure)), /* @__PURE__ */ React.createElement("div", { className: "dsav-actions" }, /* @__PURE__ */ React.createElement("button", { className: "dsav-btn dsav-btn-primary", type: "button", onClick: () => load(true), disabled: refreshing }, refreshing ? t("panel.refreshing") : t("panel.retry")), /* @__PURE__ */ React.createElement("button", { className: "dsav-btn", type: "button", onClick: () => setSetupMode(true) }, t("panel.settings"))));
  } else {
    const vouchers = Array.isArray(balance.vouchers) ? balance.vouchers : [];
    const stale = Boolean(balance.stale || failure);
    content = /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "dsav-amountbox" }, /* @__PURE__ */ React.createElement("div", { className: "dsav-amountmain" }, /* @__PURE__ */ React.createElement("div", { className: "dsav-caption" }, t("panel.available")), /* @__PURE__ */ React.createElement("div", { className: "dsav-amount" }, money(balance.total))), /* @__PURE__ */ React.createElement("span", { className: "dsav-count" }, t("panel.count", { count: vouchers.length }))), failure && !balance.stale ? /* @__PURE__ */ React.createElement("div", { className: "dsav-error", role: "alert" }, friendlyError(t, failure)) : null, balance.stale && balance.warning ? /* @__PURE__ */ React.createElement("div", { className: "dsav-error", role: "alert" }, friendlyError(t, { error: balance.warning })) : null, vouchers.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "dsav-empty" }, t("panel.empty")) : /* @__PURE__ */ React.createElement("div", { className: "dsav-list" }, vouchers.map((voucher, index) => /* @__PURE__ */ React.createElement("div", { className: "dsav-voucher", key: voucher.id || voucher.no || index }, /* @__PURE__ */ React.createElement("div", { className: "dsav-voucher-main" }, /* @__PURE__ */ React.createElement("div", { className: "dsav-voucher-desc" }, voucher.description || voucher.no || t("voucher.fallback")), /* @__PURE__ */ React.createElement("div", { className: "dsav-voucher-meta" }, /* @__PURE__ */ React.createElement("span", null, voucher.expiryTime ? t("voucher.expires", { date: formatDate(voucher.expiryTime) }) : t("voucher.noExpiry")), voucher.nominalValue !== null && voucher.nominalValue !== void 0 && Number(voucher.nominalValue) !== Number(voucher.balance) ? /* @__PURE__ */ React.createElement("span", null, t("voucher.face", { amount: money(voucher.nominalValue) })) : null), voucher.applicableProducts ? /* @__PURE__ */ React.createElement("span", { className: "dsav-voucher-scope", title: voucher.applicableProducts }, t("voucher.scope", { scope: voucher.applicableProducts })) : null), /* @__PURE__ */ React.createElement("div", { className: "dsav-voucher-balance" }, money(voucher.balance))))), /* @__PURE__ */ React.createElement("div", { className: "dsav-foot" }, /* @__PURE__ */ React.createElement("span", { className: "dsav-foot-text" }, stale ? t("panel.staleUpdated", { time: formatClock(balance.fetchedAt) }) : t("panel.updated", { time: formatClock(balance.fetchedAt), seconds: refreshSeconds })), /* @__PURE__ */ React.createElement("button", { className: "dsav-btn dsav-btn-ghost", type: "button", onClick: () => load(true), disabled: refreshing }, refreshing ? t("panel.refreshing") : t("panel.refresh")), /* @__PURE__ */ React.createElement("button", { className: "dsav-btn dsav-btn-ghost", type: "button", onClick: () => setSetupMode(true) }, t("panel.settings"))));
  }
  const panel = open && anchor ? /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "dsav-popover",
      ref: panelRef,
      role: "dialog",
      "aria-label": t("panel.title"),
      tabIndex: -1,
      "aria-modal": "false",
      style: { left: `${anchor.left}px`, bottom: `${anchor.bottom}px`, width: `${anchor.width}px`, maxHeight: `${anchor.maxHeight}px`, transform: "translateX(-50%)" }
    },
    /* @__PURE__ */ React.createElement("div", { className: "dsav-head" }, /* @__PURE__ */ React.createElement("div", { className: "dsav-title" }, /* @__PURE__ */ React.createElement(TicketIcon, { className: "dsav-title-icon" }), /* @__PURE__ */ React.createElement("span", null, t("panel.title"))), /* @__PURE__ */ React.createElement("button", { className: "dsav-iconbtn", type: "button", onClick: () => setOpen(false), "aria-label": t("panel.close"), title: t("panel.close") }, /* @__PURE__ */ React.createElement(CloseIcon, null))),
    content
  ) : null;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("style", null, CSS), /* @__PURE__ */ React.createElement("div", { className: "dsav-dock" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      ref: chipRef,
      className: `dsav-chip${chipWarn ? " dsav-chip-warn" : ""}`,
      type: "button",
      onClick: openPanel,
      "aria-haspopup": "dialog",
      "aria-expanded": open,
      "aria-label": balance ? `${t("chip.prefix")} ${money(balance.total)}${chipWarn ? " \xB7 " + t("chip.staleShort") : ""}` : chipText || t("chip.setup"),
      title: t("chip.tip")
    },
    /* @__PURE__ */ React.createElement(TicketIcon, { className: "dsav-chip-icon" }),
    balance ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { className: "dsav-chip-prefix" }, t("chip.prefix")), /* @__PURE__ */ React.createElement("span", { className: "dsav-chip-amount" }, money(balance.total)), chipWarn ? /* @__PURE__ */ React.createElement("span", { className: "dsav-chip-stale" }, "\xB7 ", t("chip.staleShort")) : null) : chipText
  )), panel && Portal ? /* @__PURE__ */ React.createElement(Portal, { onKeyDown: handlePortalKey }, panel) : panel);
}
module.exports = {
  inject: ["slots", "locale"],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, MESSAGES), "dsh-aliyun-voucher: locale");
    const t = ctx.locale.bind(NS);
    ctx.slots.inject("conversation.composer.dock", () => ctx.slots.register({
      name: "conversation.composer.dock",
      id: PACKAGE_NAME,
      order: 2,
      label: () => t("panel.title")
    }, (props) => React.createElement(VoucherBalance, { ...props, t })));
  }
};

return module.exports;}});
