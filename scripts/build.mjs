// Builds the release package: dist/nexus_bailian/<version>/{plugin.js,CHANGELOG*.md} and dist/nexus_bailian-<version>.zip.
// Usage: npm run build   (checks that package.json and the CHANGELOG front matter match meta.version first)
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(new URL("..", import.meta.url).pathname);
const { meta } = await import(pathToFileURL(resolve(root, "plugin.js")).href);
const version = meta.version;
const files = ["plugin.js", "CHANGELOG.md", "CHANGELOG.zh-CN.md"];

const problems = [];
if (JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).version !== version) problems.push("package.json version differs from meta.version " + version);
for (const f of files.slice(1)) {
  if (!new RegExp("^version: \"?" + version.replace(/\./g, "\\.") + "\"?$", "m").test(readFileSync(resolve(root, f), "utf8"))) problems.push(f + " front matter version differs from " + version);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}

const pkgDir = resolve(root, "dist", meta.key, version);
const zip = resolve(root, "dist", meta.key + "-" + version + ".zip");
rmSync(pkgDir, { recursive: true, force: true });
rmSync(zip, { force: true });
mkdirSync(pkgDir, { recursive: true });
for (const f of files) copyFileSync(resolve(root, f), resolve(pkgDir, f));
execFileSync("zip", ["-qr", zip, meta.key + "/" + version], { cwd: resolve(root, "dist") });
if (!existsSync(zip)) throw new Error("zip was not created");
console.log("built " + zip);
