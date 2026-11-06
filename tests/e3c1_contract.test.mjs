import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
test("E3c1 REQUIRES verified against saved immutable BASE", () => {
  const r = JSON.parse(execFileSync(process.execPath, ["/work/attach/E3c1-in/check_contracts.mjs", "--root", "/work/base-ro", "--phase", "requires"], { encoding: "utf8", timeout: 3e4 }));
  assert.equal(r.pass, true);
});
test("E3c1 Provides plus shapesContain", () => {
  const root = process.env.E3C1_ROOT || process.cwd(), r = JSON.parse(execFileSync(process.execPath, ["/work/attach/E3c1-in/check_contracts.mjs", "--root", root, "--phase", "provides"], { encoding: "utf8", timeout: 3e4 }));
  assert.equal(r.pass, true);
  assert.match(fs.readFileSync(root + "/js/claims.js", "utf8"), /export function shapesContain\(/);
});
