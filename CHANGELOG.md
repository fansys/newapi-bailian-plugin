---
changelogVersion: 1
plugin: nexus_bailian
version: 1.0.0
locale: "en"
translations:
  zh-CN: CHANGELOG.zh-CN.md
---

# Changelog

## [1.0.0]

First stable release of the Alibaba Cloud Bailian plugin.

### Added

- One Task Plugin channel and one Bailian key for image, video, speech and transcription models, plus pass-through text and embeddings.
- Images: OpenAI `/v1/images/generations` and `/v1/images/edits`, and the DashScope image routes, for Qwen-Image 3.0 / 2.1 / 2.0, Z-Image Turbo and Wan 2.7 / 2.6 / 2.5 image models.
- Video: OpenAI `/v1/videos` and the DashScope video route for Wan 3.0 (and Prime), Wan 2.7 / 2.6 / 2.5 and HappyHorse 1.1.
- Speech and transcription: OpenAI `/v1/audio/speech` and `/v1/audio/transcriptions`; native non-streaming speech, synchronous transcription and asynchronous file transcription under `/nexus_bailian/api/v1/...`, with per-model parameter whitelists.
- Text, Responses, Claude Messages and embeddings pass through unchanged, streaming included. Translation models (`qwen-mt-*`) work on a channel with **pass-through request body**.
- Channel setting Upstream type: Bailian API (default) or OpenAI-compatible relay, for text, embeddings, image generation, speech and transcription.
- Task billing from the usage Bailian reports (`image_count`, `seconds`, `resolution`, `characters`, `input_tokens`, `output_tokens`, ...), with price tables in the README.
- `npm run prices` (`scripts/fill_prices.mjs`) computes every price from the list prices, an exchange rate and a margin, and writes it to a gateway; see `docs/CONFIGURATION.md`.

### Notes

- The plugin key is `nexus_bailian`; the gateway path prefix is `/nexus_bailian/...`.
- Text models are not declared by the plugin: add them to the channel by name and price them with the host's model ratio and completion ratio. The host prices a declared model only with task-usage expressions.
- Not supported: WebSocket-only models (realtime speech, `fun-asr-realtime`), the decision model, and Qwen-Image 1.x which Bailian retired.
