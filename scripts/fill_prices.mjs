// Fills Bailian prices into a new-api gateway (or just prints them).
//
//   node scripts/fill_prices.mjs --rate 7.3                 print the price entries (offline)
//   NEWAPI_URL=https://gw NEWAPI_TOKEN=... node scripts/fill_prices.mjs --rate 7.3          diff against the gateway
//   NEWAPI_URL=https://gw NEWAPI_TOKEN=... node scripts/fill_prices.mjs --rate 7.3 --apply  write it
//
// --rate    CNY per one unit of the site's currency (7.3 for USD sites, 1 for "1 CNY = 1 USD quota" sites). Required.
// --markup  multiplier on top of the list price, default 1.
// --only    expr  = plugin task-usage expressions (image, video, native speech)
//           ratio = ModelRatio/CompletionRatio (OpenAI-compatible speech routes, qwen-mt translation)
//           all (default)
// --apply   write to the gateway. The previous option values are saved to price-backup-<time>.json first.
// NEWAPI_USER is the admin user id sent as New-Api-User (default 1). Only the keys below are touched;
// entries for other models are kept.
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { planExpressions, planRatios } from "./prices.mjs";

const EXPR_KEY = "billing_setting.plugin_billing_expr";
const PLUGIN_KEY = "nexus_bailian";

export function buildPlan({ rate, markup = 1, only = "all" }) {
  if (!(rate > 0) || !(markup > 0)) throw new Error("--rate and --markup must be positive numbers");
  const k = markup / rate;
  const plan = {};
  if (only === "all" || only === "expr") {
    const exprs = {};
    for (const [model, expr] of planExpressions(k)) exprs[PLUGIN_KEY + "::" + model] = expr;
    plan[EXPR_KEY] = exprs;
  }
  if (only === "all" || only === "ratio") Object.assign(plan, planRatios(k));
  return plan;
}

// Merges the plan into the current option values (JSON strings keyed by option name).
export function mergeOptions(current, plan) {
  const next = {};
  for (const [key, entries] of Object.entries(plan)) {
    const old = current[key] ? JSON.parse(current[key]) : {};
    next[key] = JSON.stringify(Object.assign({}, old, entries));
  }
  return next;
}

function parseArgs(argv) {
  const args = { apply: false, only: "all", markup: 1 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") args.apply = true;
    else if (a === "--rate") args.rate = Number(argv[++i]);
    else if (a === "--markup") args.markup = Number(argv[++i]);
    else if (a === "--only") args.only = argv[++i];
    else throw new Error("unknown argument: " + a);
  }
  if (!["all", "expr", "ratio"].includes(args.only)) throw new Error("--only must be all, expr or ratio");
  if (args.rate === undefined) throw new Error("--rate is required (CNY per currency unit, e.g. 7.3)");
  return args;
}

async function api(base, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: {
      Authorization: "Bearer " + process.env.NEWAPI_TOKEN,
      "New-Api-User": process.env.NEWAPI_USER || "1",
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new Error(method + " " + path + " failed: " + (json.message || res.status));
  return json;
}

function diffLines(oldValue, newValue) {
  const before = oldValue ? JSON.parse(oldValue) : {};
  const after = JSON.parse(newValue);
  const lines = [];
  for (const id of Object.keys(after)) {
    if (!(id in before)) lines.push("  + " + id + " = " + JSON.stringify(after[id]));
    else if (JSON.stringify(before[id]) !== JSON.stringify(after[id])) lines.push("  ~ " + id + ": " + JSON.stringify(before[id]) + " -> " + JSON.stringify(after[id]));
  }
  return lines;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const plan = buildPlan(args);
  const base = (process.env.NEWAPI_URL || "").replace(/\/+$/, "");
  if (!base) {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }
  if (!process.env.NEWAPI_TOKEN) throw new Error("NEWAPI_TOKEN is not set");
  const options = (await api(base, "GET", "/api/option/")).data;
  const current = Object.fromEntries(options.map((o) => [o.key, o.value]));
  const next = mergeOptions(current, Object.fromEntries(Object.entries(plan).map(([k, v]) => [k, v])));
  let changes = 0;
  for (const key of Object.keys(next)) {
    const lines = diffLines(current[key], next[key]);
    changes += lines.length;
    console.log(key + (lines.length ? "" : ": no change"));
    lines.forEach((l) => console.log(l));
  }
  if (!args.apply) {
    console.log(changes ? "\nDry run. Add --apply to write " + changes + " change(s)." : "\nNothing to change.");
    return;
  }
  if (!changes) return;
  const backup = "price-backup-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  writeFileSync(backup, JSON.stringify(Object.fromEntries(Object.keys(next).map((k) => [k, current[k] || ""])), null, 2));
  for (const key of Object.keys(next)) await api(base, "PUT", "/api/option/", { key, value: next[key] });
  console.log("\nWritten. Previous values saved to " + backup + ".");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
