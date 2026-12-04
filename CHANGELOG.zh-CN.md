---
changelogVersion: 1
plugin: nexus_bailian
version: 1.0.0
locale: "zh-CN"
---

# Changelog

## [1.0.0]

阿里云百炼插件首个正式版。

### 新增

- 一个任务插件渠道、一个百炼 Key，接入图片、视频、语音合成和语音识别模型，文本和向量原样透传。
- 图片：OpenAI `/v1/images/generations`、`/v1/images/edits` 和 DashScope 图片路由，支持千问图像 3.0 / 2.1 / 2.0、Z-Image Turbo、万相 2.7 / 2.6 / 2.5 图片模型。
- 视频：OpenAI `/v1/videos` 和 DashScope 视频路由，支持万相 3.0（含 Prime）、万相 2.7 / 2.6 / 2.5 和 HappyHorse 1.1。
- 语音：OpenAI `/v1/audio/speech`、`/v1/audio/transcriptions`；`/nexus_bailian/api/v1/...` 下的原生非流式语音合成、同步语音识别和异步文件转写，按模型校验参数白名单。
- 文本、Responses、Claude Messages 和向量原样透传，支持流式。翻译模型（`qwen-mt-*`）需渠道打开「透传请求体」。
- 渠道设置「上游类型」：百炼官方 API（默认）或 OpenAI 兼容中转，用于文本、向量、图片生成、语音合成和识别。
- 按百炼上报的用量（`image_count`、`seconds`、`resolution`、`characters`、`input_tokens`、`output_tokens` 等）做任务计费，README 提供价格表达式。
- `npm run prices`（`scripts/fill_prices.mjs`）按标价、汇率和利润系数算出全部价格并写入网关，详见 `docs/CONFIGURATION.md`。

### 说明

- 插件 key 为 `nexus_bailian`，网关路径前缀为 `/nexus_bailian/...`。
- 文本模型不由插件声明：按名称加到渠道，用宿主的模型倍率和补全倍率定价；宿主对插件声明过的模型只接受任务用量表达式。
- 不支持：仅 WebSocket 的模型（实时语音、`fun-asr-realtime`）、决策模型，以及百炼已下线的千问图像 1.x。
