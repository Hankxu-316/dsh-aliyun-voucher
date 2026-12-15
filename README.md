# 阿里云代金券余额（dsh-aliyun-voucher）

在 DSH 消息输入框下方的状态栏里显示阿里云**代金券**的剩余可用总额，点击金额可以查看每张代金券的余额、面值和到期时间，或直接在弹窗里配置查询所需的 AccessKey。

## 安装

需要 DeepSeek Harness（DSH）`^0.3.0-rc.2`，在 `0.3.0-rc.2` 桌面版实测。

```bash
git clone https://github.com/Hankxu-316/dsh-aliyun-voucher.git
```

在 DSH 左侧打开 **插件** → **添加插件** → 选择克隆下来的 `dsh-aliyun-voucher` 目录即可安装并启用。也可以在组合包配置里把它作为本地依赖安装。插件只依赖 Node 内置模块，不需要额外安装运行时依赖。

## 显示什么

- 输入框下方的小胶囊：`阿里云代金券 · 剩余 ¥xxx.xx`，默认每 60 秒刷新一次，切回窗口时也会刷新；余额变少后无需打开控制台即可看到。
- 点击胶囊打开明细弹窗：
  - 可用代金券总额与张数；
  - 每张可用代金券的描述、剩余余额、面值（与余额不同时显示）、到期日、适用产品；
  - 上次更新时间、手动「刷新」按钮。
- 只统计 `Status = Available`、余额大于 0 且尚未过期的代金券；已用完、已作废、已过期的不计入。

数据来自阿里云 BSS OpenAPI 的 `QueryCashCoupons`（API 版本 `2017-12-14`，默认端点 `https://business.aliyuncs.com`）。

## 第一次使用：配置 AccessKey

> 注意：调用模型用的 `ALIYUN_API_KEY` 是千问AI平台的 API Key，**不能**用来查询阿里云账单或代金券。这里需要的是阿里云账号的 **AccessKey ID / AccessKey Secret**。

1. 点击输入框下方的「阿里云代金券 · 待配置」胶囊。
2. 按弹窗里的步骤，在阿里云控制台创建一个 **RAM 用户**并为它生成 AccessKey（不建议直接使用主账号 AccessKey）。
3. 给这个 RAM 用户授予只读账单权限：系统策略 **`AliyunBSSReadOnlyAccess`**；或者自定义策略，至少允许 `bss:DescribeCoupons`（对应 `QueryCashCoupons` 的授权操作，控制台兼容名也接受 `bss:QueryCashCoupons`）。
4. 把 AccessKey ID 和 AccessKey Secret 粘贴到弹窗里，点「保存并查询」。插件会先用它做一次只读查询验证，验证通过才保存。

### 凭据怎么保存

- 保存在本机 DSH 的凭据存储（`$DSH_HOME/.credentials.yaml`）里，引用名是 `DSH_ALIYUN_VOUCHER_ACCESS_KEY_ID` 和 `DSH_ALIYUN_VOUCHER_ACCESS_KEY_SECRET`；也可以通过同名环境变量提供。
- AccessKey Secret 只在 Host 端用于计算请求签名，**不会**被写入插件配置、日志或返回给页面；界面只显示脱敏后的 AccessKey ID（如 `LTAI…abcd`）。
- 签名与查询全部在本机 Host 完成，只向阿里云 `business.aliyuncs.com` 发送只读请求。插件不会扣除任何费用或修改云资源。
- Host 端的余额与凭据路由要求已认证的本机 owner 身份；跨站页面或其他访问者拿不到这些接口。
- 在弹窗的「AccessKey 设置」里可以「清除已保存的凭据」。

## 出错时

| 界面提示 | 原因与处理 |
|---|---|
| AccessKey ID 无效或已停用 | 检查 AccessKey 是否复制正确、是否被禁用，或重新生成 |
| AccessKey Secret 不正确，或本机时间偏差过大 | 重新粘贴 Secret；校准系统时间 |
| 没有查询代金券的权限 | 给对应 RAM 用户授予 `AliyunBSSReadOnlyAccess` 或至少 `bss:DescribeCoupons` |
| 请求过于频繁 | 阿里云限流，稍后重试；插件会保留上一次成功的结果 |
| 无法连接阿里云 | 检查网络后点「重试」；已显示的旧结果会标记为可能过期 |

如果 API 调用报 `AccountNoQueryPricePermission` 之类的权限码，也属于第 3 类权限问题。

## 配置项

可选配置（在 profile 的 `cordis.patch.yml` 里覆盖 `dsh-aliyun-voucher` 条目的 `config`）：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `refreshSeconds` | `60` | 余额缓存 / 自动刷新间隔，15–3600 秒。缓存命中时不会重复请求阿里云；手动「刷新」强制重新查询 |
| `endpoint` | `https://business.aliyuncs.com` | 阿里云 BSS OpenAPI 端点，必须为 HTTPS。中国内地默认账号无需修改 |

在 `cordis.patch.yml` 中覆盖的例子：

```yaml
- id: dsh-aliyun-voucher
  config:
    refreshSeconds: 120
```

## 局限

- 只查询「代金券」（`QueryCashCoupons`）。账户现金余额、信用额度、优惠券（`DescribeCoupon`）不在本插件范围内。
- 「自动刷新」是 Host 缓存 + 页面定时轮询（默认 60 秒），不是余额一变化就立即推送；想立刻看到最新值可点弹窗里的「刷新」。
- 需要能创建阿里云 AccessKey；只持有模型 API Key 无法查询账单。

## 开发

```bash
npm install                      # 只安装构建用的 devDependencies（esbuild）
npm run build                    # 把 src/client.jsx 编译为 lib/client.js
node --test test/*.test.mjs     # BSS 签名、解析与错误映射单元测试
```

目录结构：`index.js` 是 Host 插件（凭据、签名请求、缓存与三条 owner-only 路由）；`lib/bss.mjs` 是纯函数加 fetch 的阿里云 RPC 客户端；`src/client.jsx` → `lib/client.js` 是浏览器端插槽组件。

## 许可

[MIT](LICENSE)
