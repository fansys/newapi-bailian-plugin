// Bailian list prices (CNY, mainland pay-as-you-go) and the new-api price entries built from them.
// `k` converts CNY into the site's currency: k = markup / (CNY per currency unit).
// The README price tables are the k = 1 output of planExpressions(); the tests keep them equal.

// Trim to 9 significant digits and never print an exponent (the visual price editor reads 1e-7 as 0).
export function num(x) {
  const r = Number(x.toPrecision(9));
  const s = String(r);
  if (!/e/i.test(s)) return s;
  return r.toFixed(15).replace(/0+$/, "").replace(/\.$/, "");
}

const FLAT_IMAGE = [
  [0.2, ["wan2.7-image", "qwen-image-2.0", "qwen-image-2.0-2026-03-03", "wan2.6-image", "wan2.6-t2i", "wan2.5-t2i-preview", "wan2.5-i2i-preview"]],
  [0.25, ["qwen-image-2.1-pro"]],
  [0.5, ["wan2.7-image-pro", "qwen-image-2.0-pro", "qwen-image-2.0-pro-2026-06-22", "qwen-image-2.0-pro-2026-04-22", "qwen-image-2.0-pro-2026-03-03"]],
];
const SECONDS_ASR = ["qwen-audio-3.0-asr-flash", "fun-asr-flash-2026-06-15", "qwen-audio-3.0-asr-flash-filetrans", "fun-asr"];
const TOKEN_ASR = ["qwen-audio-3.1-asr-flash", "qwen-audio-3.1-asr-flash-filetrans"];

// Task-usage expressions (u()) for every model the plugin declares. Key: model id.
export function planExpressions(k) {
  const n = (x) => num(x * k);
  const out = new Map();
  const put = (models, expr) => models.forEach((m) => out.set(m, expr));
  FLAT_IMAGE.forEach(([price, models]) => put(models, `tier("base", u("image_count") * ${n(price)})`));
  put(["qwen-image-3.0-pro"], `tier("base", (u("image_count") * (u("output_image_type") == "qima_output_2k" ? ${n(0.5)} : ${n(0.25)}) + u("input_image_count") * ${n(0.02)}))`);
  put(["qwen-image-3.0"], `tier("base", (u("image_count") * ${n(0.18)} + u("input_image_count") * ${n(0.02)}))`);
  put(["z-image-turbo"], `tier("base", u("image_count") * (u("prompt_extend") == true ? ${n(0.2)} : ${n(0.1)}))`);
  put(["wan3.0-video"], `tier("base", u("seconds") * (u("resolution") == "1080P" ? ${n(1.2)} : u("resolution") == "720P" ? ${n(0.6)} : ${n(0.3)}))`);
  put(["wan3.0-video-prime"], `tier("base", u("seconds") * (u("resolution") == "1080P" ? ${n(1.8)} : u("resolution") == "720P" ? ${n(0.9)} : ${n(0.45)}))`);
  put(["happyhorse-1.1-t2v", "happyhorse-1.1-i2v", "happyhorse-1.1-r2v"], `tier("base", u("seconds") * (u("resolution") == "1080P" ? ${n(1.2)} : u("resolution") == "720P" ? ${n(0.9)} : ${n(0.45)}))`);
  put(["wan2.7-t2v", "wan2.7-t2v-2026-06-12", "wan2.7-t2v-2026-04-25", "wan2.7-i2v", "wan2.7-i2v-2026-04-25", "wan2.6-t2v", "wan2.6-i2v"], `tier("base", u("seconds") * (u("resolution") == "1080P" ? ${n(1)} : ${n(0.6)}))`);
  put(["wan2.6-i2v-flash"], `tier("base", u("seconds") * (u("audio") == true ? (u("resolution") == "1080P" ? ${n(0.5)} : ${n(0.3)}) : (u("resolution") == "1080P" ? ${n(0.25)} : ${n(0.15)})))`);
  put(["wan2.5-t2v-preview", "wan2.5-i2v-preview"], `tier("base", u("seconds") * (u("resolution") == "1080P" ? ${n(1)} : u("resolution") == "720P" ? ${n(0.6)} : ${n(0.3)}))`);
  put(SECONDS_ASR, `tier("base", u("seconds") * ${n(0.00022)})`);
  put(TOKEN_ASR, `tier("base", u("input_tokens") * ${n(0.8)} / 1000000 + u("output_tokens") * ${n(2.7)} / 1000000)`);
  put(["qwen-audio-3.0-tts-plus", "qwen-audio-3.1-tts-plus"], `tier("base", u("characters") * ${n(0.00014)})`);
  put(["qwen-audio-3.0-tts-flash"], `tier("base", u("characters") * ${n(0.0001)})`);
  put(["qwen-audio-3.1-tts-flash"], `tier("base", u("input_tokens") * ${n(1.5)} / 1000000 + u("output_tokens") * ${n(12)} / 1000000)`);
  return out;
}

// Ordinary ModelRatio / CompletionRatio entries. ratio = (CNY per million units) * k / 2, because
// ratio 1 is 2 currency units per million tokens. Used for the OpenAI-compatible speech and
// transcription routes (p = characters or audio seconds) and for the translation models, which the
// plugin does not declare. Per million units: [input, output]; output null = not billed separately.
export const RATIO_PRICES = {
  "qwen-audio-3.0-asr-flash": [220, null],
  "fun-asr-flash-2026-06-15": [220, null],
  "qwen-audio-3.1-asr-flash": [0.8, 2.7],
  "qwen-audio-3.0-tts-plus": [280, null],
  "qwen-audio-3.1-tts-plus": [280, null],
  "qwen-audio-3.0-tts-flash": [200, null],
  "qwen-mt-plus": [1.8, 5.4],
  "qwen-mt-flash": [0.7, 1.95],
  "qwen-mt-lite": [0.6, 1.6],
};

export function planRatios(k) {
  const model = {};
  const completion = {};
  for (const [id, [input, output]] of Object.entries(RATIO_PRICES)) {
    model[id] = Number((input * k / 2).toPrecision(9));
    if (output !== null) completion[id] = Number((output / input).toPrecision(9));
  }
  return { ModelRatio: model, CompletionRatio: completion };
}
