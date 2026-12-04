# 配置指南

面向部署者：把插件装到 new-api 网关、配好渠道、设好价格、按租户和场景记账。插件自身的接口与参数见 `README.zh-CN.md`。以下步骤均在测试网关上实测过。

## 1. 渠道

1. 安装插件 `nexus_bailian`，新建**一个**「任务插件」渠道并绑定本插件。
2. Base URL 与 Key 必须属于同一站点（北京 `https://dashscope.aliyuncs.com`，新加坡 `https://dashscope-intl.aliyuncs.com`）。
3. 模型：选择插件时预填全部图片、视频、语音模型；文本和向量模型不声明，按名称手动加到渠道（或用「获取模型列表」）。
4. 翻译模型 `qwen-mt-*` 所在渠道必须打开「透传请求体」（`pass_through_body_enabled`），否则 `translation_options` 被丢弃，模型会聊天而不是翻译。
5. 渠道测试按钮发的是对话请求，测试模型选一个文本模型。

## 2. 价格

### 哪些模型用哪种方式

| 模型 | 计价位置 | 说明 |
| --- | --- | --- |
| 图片、视频、原生语音/识别 | 选项 `billing_setting.plugin_billing_expr`，键 `nexus_bailian::<模型>`，值为 `u("字段")` 表达式 | 插件声明过的模型只能用任务用量表达式，宿主拒绝 `p`、`c` |
| 兼容 `/v1/audio/speech`、`/v1/audio/transcriptions` | `ModelRatio`、`CompletionRatio` | `p` 为字符数或音频秒数 |
| 文本、向量、翻译 `qwen-mt-*` | `ModelRatio`、`CompletionRatio`（或全局 `billing_expr` 的 `p`/`c` 表达式） | 插件未声明这些模型 |

没设价格的模型按宿主默认倍率 37.5 计费（约每百万 token 75 美元），开放前必须设价。管理界面「还没设置价格」的提示只针对插件声明过的模型，要在插件价格里设置，且在通用价格页看不到。

### 一键填充

`scripts/fill_prices.mjs` 按百炼人民币标价生成上表三类价格，只改它管理的键，其他模型的价格保持不变。

```bash
# 离线，只打印要写入的内容（汇率 7.3，即按美元站点折算）
npm run prices -- --rate 7.3

# 对比网关当前值，不写入
NEWAPI_URL=https://你的网关 NEWAPI_TOKEN=管理员访问令牌 npm run prices -- --rate 7.3

# 写入（先把旧值存到 price-backup-<时间>.json）
NEWAPI_URL=https://你的网关 NEWAPI_TOKEN=管理员访问令牌 npm run prices -- --rate 7.3 --apply
```

| 参数 | 含义 |
| --- | --- |
| `--rate` | 必填。1 个货币单位等于多少人民币：美元站点填 7.3，「1 元 = 1 单位额度」的站点填 1 |
| `--markup` | 利润系数，默认 1（如 `--markup 1.2` 加价 20%） |
| `--only expr` / `ratio` / `all` | 只写任务表达式、只写倍率，或全部（默认） |
| `NEWAPI_USER` | 管理员用户 id，默认 1 |

- 管理员令牌只放环境变量，不要写进文件或命令历史共享出去。
- 价格数据在 `scripts/prices.mjs`；百炼调价时只改这里，再改两份 README 的价格表（测试会校验表达式和 README 一致）。
- 倍率换算：倍率 1 = 每百万 `p` 2 个货币单位，倍率 = 每百万价格 / 2；补全倍率 = 输出价 / 输入价。
- 文本模型（`qwen3.x`、`glm`、`kimi`、`deepseek` 等）的价格没有内置，需自行在 `ModelRatio` / `CompletionRatio` 中添加；脚本只带翻译模型 `qwen-mt-plus`、`qwen-mt-flash`、`qwen-mt-lite`。

### 手工配置的注意点

- 管理界面的可视化价格编辑器只认 `u("x") * 价格 / 1000000`（按 token）和普通小数。科学计数法（如 `1e-07`）会显示为 0，保存时会写成 0，脚本已避免。
- 选项接口 `PUT /api/option/` 的值是 JSON 字符串，且整项覆盖：写之前先 `GET`，合并后再写。
- 声明了 `u("input_tokens")` 的表达式需要插件 `usageProfiles` 里有该字段，内置模型已满足。

### 两层网关

内层网关持有百炼渠道、设置本节价格；外层网关用 New API（类型 60）渠道指向内层。视频在外层只能按秒定价（取最贵分辨率），按分辨率区分的价格请设在内层。兼容语音路由不能经类型 60 渠道转发，改用原生路由或直连内层。详见 README。

## 3. 按租户、按场景记账

推荐映射：**租户 = new-api 用户，场景 = 令牌名**（所有租户用同一套令牌名，如 `chat`、`translate`、`asr`）。套餐或加价系数用分组表达。

- 每个租户一个用户：`POST /api/user/` 创建，`POST /api/user/manage`（`action: add_quota`）充额度。
- 租户令牌用 `POST /api/token/` 创建（登录返回的 JWT 作 `Authorization: Bearer`，并带 `New-Api-User`）。
- 统计（管理员令牌）：

| 维度 | 查询 |
| --- | --- |
| 某租户某场景 | `GET /api/log/stat?username=<租户>&token_name=<场景>` |
| 按租户 | `GET /api/log/stat?username=<租户>` |
| 按场景跨租户 | `GET /api/log/stat?token_name=<场景>` |
| 租户 × 场景 × 模型 | 再加 `model_name=<模型>` |
| token 数 | `GET /api/log/?type=2&username=…&token_name=…` 取明细，对 `prompt_tokens`、`completion_tokens` 求和 |

限制：
- `token_name` 只做精确匹配，不支持通配或前缀；令牌名写成 `租户-场景` 就无法按场景直接汇总。
- `/api/log/stat` 只返回 quota，没有 token 数。
- 语音识别的 `prompt_tokens` 是音频秒数，汇总时和文本 token 分开。
- 对话的 `completion_tokens` 含 reasoning token。

## 4. 上线前检查

- 渠道模型列表中每个模型都有价格；没设价的模型会按 37.5 计费。
- 用一个余额很小的令牌请求目标模型：返回「额度不足」说明预扣额度，可在不扣费的情况下核对价格。
- 测试用户、令牌和测试凭证用完即删，管理员令牌和百炼 Key 如果贴到过聊天或文档里，立即轮换。
