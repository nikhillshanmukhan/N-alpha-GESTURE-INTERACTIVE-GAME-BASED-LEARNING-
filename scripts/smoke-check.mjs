import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("index.html", "utf8");
const app = fs.readFileSync("app.js", "utf8");

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
const referencedIds = [...app.matchAll(/\$\("([^"]+)"\)/g)].map((match) => match[1]);
const missingIds = [...new Set(referencedIds.filter((id) => !ids.has(id)))];

assert.equal(missingIds.length, 0, \`Missing HTML element IDs: \${missingIds.join(", ")}\`);
assert.equal((html.match(/<body\b/gi) || []).length, 1, "Expected exactly one body element");
assert.ok(html.includes('id="game-modal"'), "Game dialog is missing");
assert.ok(html.includes('id="camera-video"'), "Camera preview is missing");
assert.ok(app.includes("Number Safari") && app.includes("Number Builder") && app.includes("Pattern Party"), "Expected all three activities");
assert.equal((app.match(/\{prompt:/g) || []).length, 15, "Expected five questions in each of three activities");
assert.ok(app.includes("getUserMedia"), "Optional camera interaction is missing");
assert.ok(app.includes("localStorage"), "Local progress persistence is missing");

for (const asset of ["styles.css", "app.js", "favicon.svg"]) {
  assert.ok(fs.existsSync(asset), \`Missing application asset: \${asset}\`);
}

console.log("N-Alpha smoke checks passed: HTML IDs, app assets, 3 activities, 15 questions, camera option and local progress.");
