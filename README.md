# Alibaba Cloud Voucher Balance for DeepSeek Harness

English | [简体中文](https://github.com/Hankxu-316/dsh-aliyun-voucher/blob/main/docs/README.zh-CN.md)

**dsh-aliyun-voucher** is a small [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) plugin that shows how much of your Alibaba Cloud voucher (代金券) is left without opening the billing console. A compact chip sits in the status bar below the message composer; click it to see each voucher's balance, face value, expiry date, today's usage and a dated 7-day usage chart, or to configure the AccessKey right inside DSH.

## Install

Requires DSH `^0.3.0-rc.2`; tested on DSH `0.3.0-rc.2` Desktop.

- **npm:** install the package `dsh-aliyun-voucher` from your DSH plugin manager (**Plugins → Add plugin**).
- **From source:**

```bash
git clone https://github.com/Hankxu-316/dsh-aliyun-voucher.git
```

Open **Plugins → Add plugin** in DSH and pick the cloned `dsh-aliyun-voucher` directory. The plugin uses only Node built-ins at runtime; no extra runtime dependencies are needed.

## What it shows

- **Status-bar chip:** `Alibaba Cloud vouchers · left ¥xxx.xx`, refreshed every 60 seconds while the page is visible (and re-checked when the window regains focus).
- **Click the chip** to open the detail popover:
  - total available voucher balance and number of usable vouchers;
  - **used today** amount (a local live estimate; shows "added today" when the balance increased);
  - **daily usage (last 7 days)** bar chart: the x-axis shows dates such as `12-15`, every bar is labelled with its own amount, and today is highlighted. Past days come from Alibaba Cloud's official daily bills; today is a local estimate;
  - **expiring-soon reminder:** the chip shows "expiring soon" when a voucher expires within 7 days; the popover lists how many are expiring and tags each one with "expires in Nd";
  - each available voucher's description, remaining balance, face value (when different from the balance), expiry date and applicable products;
  - relative last-updated time (e.g. "2m ago"), a countdown to the next automatic refresh, and a manual **Refresh** button.
- Only vouchers with `Status = Available`, a positive balance and a future expiry are counted; exhausted, cancelled and expired vouchers are excluded.

Balance data comes from Alibaba Cloud BSS OpenAPI `QueryCashCoupons` (API version `2017-12-14`, default endpoint `https://business.aliyuncs.com`). Daily usage comes from `DescribeInstanceBill` (see below).

## First-time setup: Alibaba Cloud AccessKey

> **Note:** the `ALIYUN_API_KEY` used for model calls (a Qianwen AI Platform API key) cannot query Alibaba Cloud billing or vouchers. This plugin needs an Alibaba Cloud **AccessKey ID / AccessKey Secret** of a RAM user.

1. Click the **Alibaba Cloud vouchers · set up** chip below the composer.
2. Follow the steps in the popover: create a **RAM user** in the Alibaba Cloud console and generate an AccessKey for it (a root-account AccessKey is not recommended).
3. Grant that RAM user read-only billing permissions: the system policy **`AliyunBSSReadOnlyAccess`**, or a custom policy that allows at least `bss:DescribeCoupons` (the authorization action for `QueryCashCoupons`) plus daily bill reading (`DescribeInstanceBill`).
4. Paste the AccessKey ID and Secret into the popover and click **Save and query**. The plugin verifies them with one read-only call before storing anything.

### How credentials are stored

- Credentials live in DSH's local credential store (`$DSH_HOME/.credentials.yaml`) as a single plugin-owned record, `dsh-aliyun-voucher/aliyun`. The ID and Secret are written together via `modifyRecord` in **one atomic operation**, so a partial pair can never be stored.
- Backwards compatible with 0.1.x: credentials previously stored in the `DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID` / `DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET` references (or supplied as environment variables with those names) are still read; the next save migrates them to the atomic record and clears the old local references.
- The AccessKey Secret is used only on the Host side to sign requests. It is **never** written to plugin config or logs and never returned to the page; the UI only shows a masked AccessKey ID such as `LTAI…abcd`.
- Signing and querying are done locally by the Host. Only read-only requests are sent to `business.aliyuncs.com`; the plugin never spends money or changes cloud resources.
- The Host's balance and credential routes require an authenticated local owner. Cross-site pages and other visitors cannot call them.
- Use **AccessKey settings → Remove saved credentials** in the popover to forget the saved credentials.

### Balance history and daily usage

- **Past days (yesterday and the previous five days) come from Alibaba Cloud bills.** The plugin calls BSS OpenAPI `DescribeInstanceBill` with `Granularity=DAILY` and sums `DeductedByCoupons` plus `DeductedByCashCoupons` per day. On the student voucher tested here, Qianwen/Bailian (百炼) bill lines record the deduction under `DeductedByCoupons` (coupon deduction), so checking only `DeductedByCashCoupons` would miss it. Daily totals are cached in `$DSH_HOME/dsh-aliyun-voucher/bills.json`: finalized old days are fetched once; yesterday is re-checked at most once per hour. If a bill query fails, it is retried after 5 minutes and the balance feature keeps working.
- **Today is a live local estimate.** After every successful balance query the plugin records `{time, available balance, voucher count}` in `$DSH_HOME/dsh-aliyun-voucher/history.json`, keeping the last 16 days. Snapshots are only appended when the value changes or a new local day starts.
- **Used today** is the difference between the balance at local midnight (or the first observation today when no earlier snapshot exists) and the latest balance. Usage while the plugin was not running, during sleep, or across failed queries is not counted; a new voucher granted or an expiry during the day can make "used" look lower or appear as "added".
- If an account lacks bill-query permission, or a day's bill has not been issued yet, that past day falls back to the local snapshot estimate and is marked **local estimate**. A day with neither official bill nor local observations is marked **no data** (shown as `—`) instead of pretending to be zero; the header total then reads **recorded total** and a note under the chart explains the data sources. The `AliyunBSSReadOnlyAccess` RAM policy was verified to allow reading daily bills.
- `history.json` and `bills.json` contain **only amounts, voucher counts, timestamps and an account tag derived one-way from the AccessKey ID** — never the AccessKey ID, Secret or other credentials. Switching to a different Alibaba Cloud account isolates its history automatically. Deleting either file only clears local trend data; credentials and balance queries are unaffected.

## When something goes wrong

| What the UI says | Cause and fix |
|---|---|
| AccessKey ID is invalid | Check that the AccessKey was copied correctly and is enabled, or create a new one |
| AccessKey Secret is incorrect, or the system clock is too far off | Paste the Secret again; synchronize the system clock |
| No permission to query vouchers | Grant the RAM user `AliyunBSSReadOnlyAccess`, or at least `bss:DescribeCoupons` |
| Request throttled | Alibaba Cloud is rate-limiting; the plugin backs off and keeps showing the last successful result. The footer shows when it will retry; Refresh retries immediately (subject to the 10 s cooldown) |
| Cannot reach Alibaba Cloud | The plugin retries automatically with backoff, keeps the possibly outdated result and marks it as such; Retry / Refresh tries again immediately |

Error codes such as `AccountNoQueryPricePermission` are permission problems of the third kind above.

Consecutive failures use backoff: one refresh interval (default 60 s), then 2× (120 s), then 5× capped at 300 s and never below the configured interval. A success resets the normal schedule immediately. Manual Refresh bypasses the failure backoff, but two manual refreshes must be at least 10 seconds apart; a click inside the cooldown says to try again later and does not call Alibaba Cloud.

## Configuration

All settings are optional. Override the `config` of the `dsh-aliyun-voucher` entry in your profile's `cordis.patch.yml`:

| Field | Default | Meaning |
|---|---|---|
| `refreshSeconds` | `60` | Balance cache / polling interval in seconds, 15–3600. Cache hits do not call Alibaba Cloud; manual Refresh forces a fresh query (10 s cooldown); failure backoff is based on this value |
| `endpoint` | `https://business.aliyuncs.com` | BSS OpenAPI endpoint; must be HTTPS. Not needed for default mainland-China accounts |
| `officialBills` | `true` | Query official `DescribeInstanceBill` daily bills for past-day usage. Set to `false` to use only local balance snapshots |

```yaml
- id: dsh-aliyun-voucher
  config:
    refreshSeconds: 120
```

## Limitations

- Balance covers **vouchers only** (`QueryCashCoupons`); usage reads daily bill deductions. Cash account balance, credit lines and other coupons (`DescribeCoupon`) are out of scope.
- "Auto refresh" is Host caching plus page polling (60 s by default); it is not a push notification when the balance changes, and polling pauses while the page is hidden. Click Refresh for the latest value immediately.
- "Used today" is a local estimate because the current day's official bill is not final yet. Past official bills can also settle late; yesterday may briefly show a local estimate before switching to the official amount.
- An Alibaba Cloud AccessKey that can read billing data is required; a model API key alone cannot query bills.

## Development

```bash
npm install                      # installs esbuild, the only dev dependency
npm run build                    # compile src/client.jsx into lib/client.js
npm test                         # BSS, official bills, history, host routes/backoff/atomic credentials
```

Layout: `index.js` is the Host plugin (credentials, signing, cache, backoff, history and owner-only routes); `lib/bss.mjs` signs and sends BSS RPC calls; `lib/bills.mjs` fetches and caches official daily bills; `lib/history.mjs` stores local snapshots and builds the 7-day summary; `src/client.jsx` compiles to `lib/client.js`, the browser slot component.

## License

[MIT](LICENSE)
