# 阿里云代金券余额（dsh-aliyun-voucher）

简体中文 | [English](https://github.com/Hankxu-316/dsh-aliyun-voucher/blob/main/docs/README.en.md)

在 DSH 消息输入框下方的状态栏里显示阿里云**代金券**的剩余可用总额，点击金额可以查看每张代金券的余额、面值和到期时间，或直接在弹窗里配置查询所需的 AccessKey。

## 安装

需要 DeepSeek Harness（DSH）`^0.3.0-rc.2` 或 `^0.4.0-rc.1`，已在 `0.4.0-rc.1` 桌面版实测。

```bash
git clone https://github.com/Hankxu-316/dsh-aliyun-voucher.git
```

在 DSH 左侧打开 **插件** → **添加插件** → 选择克隆下来的 `dsh-aliyun-voucher` 目录即可安装并启用。也可以在组合包配置里把它作为本地依赖安装。插件只依赖 Node 内置模块，不需要额外安装运行时依赖。

## 显示什么

- 输入框下方的小胶囊：`阿里云代金券 · 剩余 ¥xxx.xx`，默认每 60 秒刷新一次，切回窗口时也会刷新；余额变少后无需打开控制台即可看到。
- 点击胶囊打开明细弹窗：
  - 可用代金券总额与张数；
  - **今日已用**金额（本地实时估算，有新增时显示「今日新增」）；
  - **每日已用（近 7 天）**柱状图：横轴是日期（如 `12-15`），每根柱上方直接标出当天金额，今天高亮；往期来自阿里云官方每日账单，今日为本地估算；
  - **7 天内到期提醒**：胶囊上显示「即将到期」，弹窗里有汇总提示，每张即将到期的券带「N 天后到期」标签；
  - 每张可用代金券的描述、剩余余额、面值（与余额不同时显示）、到期日、适用产品；
  - 相对更新时间（如「2 分钟前」）与下次刷新倒计时，以及手动「刷新」按钮。
- 只统计 `Status = Available`、余额大于 0 且尚未过期的代金券；已用完、已作废、已过期的不计入。

数据来自阿里云 BSS OpenAPI 的 `QueryCashCoupons`（API 版本 `2017-12-14`，默认端点 `https://business.aliyuncs.com`）。

## 第一次使用：配置 AccessKey

> 注意：调用模型用的 `ALIYUN_API_KEY` 是千问AI平台的 API Key，**不能**用来查询阿里云账单或代金券。这里需要的是阿里云账号的 **AccessKey ID / AccessKey Secret**。

1. 点击输入框下方的「阿里云代金券 · 待配置」胶囊。
2. 按弹窗里的步骤，在阿里云控制台创建一个 **RAM 用户**并为它生成 AccessKey（不建议直接使用主账号 AccessKey）。
3. 给这个 RAM 用户授予只读账单权限：系统策略 **`AliyunBSSReadOnlyAccess`**；或者自定义策略，至少允许 `bss:DescribeCoupons`（对应 `QueryCashCoupons` 的授权操作，控制台兼容名也接受 `bss:QueryCashCoupons`）。
4. 把 AccessKey ID 和 AccessKey Secret 粘贴到弹窗里，点「保存并查询」。插件会先用它做一次只读查询验证，验证通过才保存。

### 凭据怎么保存

- 保存在本机 DSH 的凭据存储（`$DSH_HOME/.credentials.yaml`）里的一条插件自有记录 `dsh-aliyun-voucher/aliyun` 中，AccessKey ID 与 Secret 通过 `modifyRecord` **一次原子写入**，不会出现只更新了一半的中间状态。
- 兼容 0.1.x：旧版本写在 `DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID` / `DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET` 引用（或同名环境变量）里的凭据仍可读取；下次保存时会自动迁移到新记录并清理旧的本机引用。
- AccessKey Secret 只在 Host 端用于计算请求签名，**不会**被写入插件配置、日志或返回给页面；界面只显示脱敏后的 AccessKey ID（如 `LTAI…abcd`）。
- 签名与查询全部在本机 Host 完成，只向阿里云 `business.aliyuncs.com` 发送只读请求。插件不会扣除任何费用或修改云资源。
- Host 端的余额与凭据路由要求已认证的本机 owner 身份；跨站页面或其他访问者拿不到这些接口。
- 在弹窗的「AccessKey 设置」里可以「清除已保存的凭据」。

### 余额历史与每日已用

- **往期（昨天及之前 6 天）来自阿里云账单**：插件调用 BSS OpenAPI `DescribeInstanceBill`（`Granularity=DAILY`），按天汇总 `DeductedByCoupons` 与 `DeductedByCashCoupons` 的抵扣金额。实测这个学生代金券在百炼账单里记在 `DeductedByCoupons`（优惠券抵扣）下，所以不能只看 `DeductedByCashCoupons`。往期金额缓存到 `$DSH_HOME/dsh-aliyun-voucher/bills.json`：已出账的旧日期只查询一次，昨天每小时最多重新核对一次；某天查询失败时 5 分钟内不重试，余额功能不受影响。
- **今日为本地实时估算**：每次成功查询余额后，插件把 `{时间, 可用余额, 可用张数}` 记录到 `$DSH_HOME/dsh-aliyun-voucher/history.json`。记录只增删在数值变化或进入新的一天时，保留最近 16 天。
- 「今日已用」是今天零点余额与本日最新余额之差（没有零点前的记录时，从今天首次查询到的余额起算）。插件未运行、电脑休眠或查询失败期间的消耗不会被计入；当天新发放或到期的代金券可能让「已用」偏低或显示为「新增」。
- 如果账号没有账单查询权限，或当日账单尚未出账，往期对应日期会回退到本地记录估算并标记「本地估算」；连本地记录也没有的日期标记为「暂无数据」（柱子上显示 `—`），不会当成 0。此时标题旁的合计显示为「已记录合计」，下方也会说明数据来源。使用 `AliyunBSSReadOnlyAccess` 的 RAM 用户已实测可以读取每日账单；若用自定义最小权限策略，需要同时允许余额/代金券查询和 `DescribeInstanceBill` 账单查询。
- `history.json` 与 `bills.json` **只包含金额、张数、时间戳和一个由 AccessKey ID 单向派生的账号标识**，不包含 AccessKey ID、Secret 或其他凭据。换用另一个阿里云账号时会按账号隔离。

删除这两个文件只会清空本地走势记录，不影响余额查询和凭据。

## 出错时

| 界面提示 | 原因与处理 |
|---|---|
| AccessKey ID 无效或已停用 | 检查 AccessKey 是否复制正确、是否被禁用，或重新生成 |
| AccessKey Secret 不正确，或本机时间偏差过大 | 重新粘贴 Secret；校准系统时间 |
| 没有查询代金券的权限 | 给对应 RAM 用户授予 `AliyunBSSReadOnlyAccess` 或至少 `bss:DescribeCoupons` |
| 请求过于频繁 | 阿里云限流；插件进入退避，弹窗显示上次成功的结果和下次自动重试的倒计时，也可点「刷新」立即重试 |
| 无法连接阿里云 | 插件按退避策略自动重试，同时保留可能过期的旧结果并给出提示；点「重试」/「刷新」可立即重试 |

连续失败时自动重试采用退避：第一次等待一个刷新间隔（默认 60 秒），第二次 2 倍（120 秒），之后 5 倍（封顶 300 秒，且不低于配置的刷新间隔）；成功后立即恢复正常轮询。手动「刷新」不受退避限制，但两次手动强制刷新之间至少间隔 10 秒，期间点击会提示稍后再试，不会额外调用阿里云。

如果 API 调用报 `AccountNoQueryPricePermission` 之类的权限码，也属于第 3 类权限问题。

## 配置项

可选配置（在 profile 的 `cordis.patch.yml` 里覆盖 `dsh-aliyun-voucher` 条目的 `config`）：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `refreshSeconds` | `60` | 余额缓存 / 自动刷新间隔，15–3600 秒。缓存命中时不会重复请求阿里云；手动「刷新」强制重新查询（10 秒冷却）；失败退避以此为基数 |
| `endpoint` | `https://business.aliyuncs.com` | 阿里云 BSS OpenAPI 端点，必须为 HTTPS。中国内地默认账号无需修改 |
| `officialBills` | `true` | 是否查询 `DescribeInstanceBill` 官方每日账单来显示往期真实已用。设为 `false` 后只使用本地余额快照估算 |

在 `cordis.patch.yml` 中覆盖的例子：

```yaml
- id: dsh-aliyun-voucher
  config:
    refreshSeconds: 120
```

## 局限

- 余额只查询「代金券」（`QueryCashCoupons`），用量读取每日账单抵扣金额；账户现金余额、信用额度、其他优惠券（`DescribeCoupon`）不在本插件范围内。
- 余额自动刷新是 Host 缓存 + 页面定时轮询（默认 60 秒），不是余额一变化就立即推送；页面隐藏时暂停轮询。想立刻看到最新值可点弹窗里的「刷新」。
- 「今日已用」是本地估算；阿里云当日账单尚未最终出账，所以今日不取自官方账单。官方往期账单也可能在次日才完成结算，这时昨天的数字会先显示本地估算，之后自动更新为官方金额。
- 需要能创建阿里云 AccessKey；只持有模型 API Key 无法查询账单。

## 开发

```bash
npm install                      # 只安装构建用的 devDependencies（esbuild）
npm run build                    # 把 src/client.jsx 编译为 lib/client.js
node --test test/*.test.mjs     # BSS、官方账单、历史统计、Host 路由/退避/凭据原子写入测试
```

目录结构：`index.js` 是 Host 插件（凭据、签名请求、缓存、退避、历史记录与 owner-only 路由）；`lib/bss.mjs` 是签名与 BSS RPC 客户端；`lib/bills.mjs` 是官方每日账单查询与缓存；`lib/history.mjs` 是本地余额历史与 7 天汇总；`src/client.jsx` → `lib/client.js` 是浏览器端插槽组件。

## 许可

[MIT](LICENSE)
