#!/usr/bin/env node
/**
 * Regenera docs/paquete-chatgpt/reglas/ desde .cursor/rules/
 * y arma un ZIP para subir a ChatGPT Projects / Custom GPT.
 *
 * Uso: node scripts/build-paquete-chatgpt.js
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PACK = path.join(ROOT, "docs", "paquete-chatgpt");
const RULES_SRC = path.join(ROOT, ".cursor", "rules");
const RULES_DST = path.join(PACK, "reglas");
const DIST = path.join(PACK, "dist");
const ARTIFACTS = "/opt/cursor/artifacts";

function stripFrontmatter(text) {
  if (!text.startsWith("---")) return text;
  const end = text.indexOf("\n---", 3);
  if (end === -1) return text;
  return text.slice(end + 4).replace(/^\r?\n/, "");
}

function syncRules() {
  fs.mkdirSync(RULES_DST, { recursive: true });
  for (const name of fs.readdirSync(RULES_SRC)) {
    if (!name.endsWith(".mdc")) continue;
    const raw = fs.readFileSync(path.join(RULES_SRC, name), "utf8");
    const out = path.join(RULES_DST, name.replace(/\.mdc$/, ".md"));
    fs.writeFileSync(out, stripFrontmatter(raw));
  }
}

function stampLeeme() {
  const leemePath = path.join(PACK, "LEEME.md");
  if (!fs.existsSync(leemePath)) return;
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Mexico_City",
  });
  let text = fs.readFileSync(leemePath, "utf8");
  text = text.replace(
    /Fecha del paquete: \*\*[^*]+\*\*/,
    `Fecha del paquete: **${today}** (America/Mexico_City)`
  );
  fs.writeFileSync(leemePath, text);
}

function zipPack() {
  fs.mkdirSync(DIST, { recursive: true });
  const zipName = "farmacapital-paquete-chatgpt.zip";
  const zipPath = path.join(DIST, zipName);
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

  // zip from pack parent so paths are paquete-chatgpt/...
  execFileSync(
    "zip",
    [
      "-r",
      zipPath,
      "paquete-chatgpt",
      "-x",
      "paquete-chatgpt/dist/*",
      "paquete-chatgpt/**/.DS_Store",
    ],
    { cwd: path.join(ROOT, "docs"), stdio: "inherit" }
  );

  if (fs.existsSync(ARTIFACTS)) {
    const dest = path.join(ARTIFACTS, zipName);
    fs.copyFileSync(zipPath, dest);
    console.log("Artifact:", dest);
  }
  console.log("ZIP:", zipPath);
  return zipPath;
}

function main() {
  if (!fs.existsSync(PACK)) {
    console.error("Falta", PACK);
    process.exit(1);
  }
  syncRules();
  stampLeeme();
  zipPack();
  console.log("Listo. Sube el ZIP o los .md a tu Project de ChatGPT.");
}

main();
