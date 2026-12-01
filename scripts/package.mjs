/**
 * Packs the widget into the zip Calomir installs: manifest.json at the top, the built UI under ui/.
 * Run `npm run build` first (`npm run check` does both). Writes <id>-<version>.zip and checks the same limits
 * Calomir checks on upload, so a package that passes here won't be refused for its shape.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { zipSync } from "fflate";

const ALLOWED = new Set(["html", "js", "mjs", "css", "json", "svg", "png", "woff2"]);
const MAX_ZIP = 2 * 1024 * 1024;
const MAX_UNPACKED = 10 * 1024 * 1024;
const MAX_FILES = 100;
const SEGMENT = /^[A-Za-z0-9._-]+$/;

const problems = [];
const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
if (manifest.sdk !== 1) problems.push('manifest.json: "sdk" must be 1.');
if (!/^[a-z][a-z0-9-]{1,39}$/.test(manifest.id ?? "")) problems.push('manifest.json: "id" must be 2–40 lowercase letters, digits and "-", starting with a letter.');
if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(manifest.version ?? "")) problems.push('manifest.json: "version" must look like 1.2.3.');
if (!existsSync("dist/ui")) problems.push("dist/ui doesn't exist: run `npm run build` first.");
else if (!existsSync(join("dist/ui", manifest.ui?.entry ?? ""))) problems.push(`The UI entry "${manifest.ui?.entry}" isn't in dist/ui.`);

const files = { "manifest.json": readFileSync("manifest.json") };
let unpacked = files["manifest.json"].byteLength;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full);
      continue;
    }
    const path = `ui/${relative("dist/ui", full).split(sep).join("/")}`;
    const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
    if (!path.split("/").every((segment) => SEGMENT.test(segment)) || path.length > 200) problems.push(`${path}: use plain file names (letters, digits, . _ -).`);
    if (!ALLOWED.has(extension)) problems.push(`${path}: .${extension} files aren't allowed (allowed: ${[...ALLOWED].join(", ")}).`);
    files[path] = readFileSync(full);
    unpacked += files[path].byteLength;
  }
};
if (existsSync("dist/ui")) walk("dist/ui");
if (Object.keys(files).length > MAX_FILES) problems.push(`More than ${MAX_FILES} files.`);
if (unpacked > MAX_UNPACKED) problems.push(`More than ${MAX_UNPACKED / 1024 / 1024} MB unpacked.`);

const zip = zipSync(Object.fromEntries(Object.entries(files).map(([path, data]) => [path, new Uint8Array(data)])), { level: 9 });
if (zip.byteLength > MAX_ZIP) problems.push(`The zip is ${(zip.byteLength / 1024 / 1024).toFixed(2)} MB; Calomir accepts at most 2 MB.`);
if (problems.length > 0) {
  console.error(`Not packaged:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
const out = `${manifest.id}-${manifest.version}.zip`;
writeFileSync(out, zip);
console.log(`Packaged ${out}: ${Object.keys(files).length} files, ${(zip.byteLength / 1024).toFixed(1)} KB.`);
