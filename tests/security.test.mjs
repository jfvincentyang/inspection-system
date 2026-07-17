import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("client applications do not embed login passwords", async () => {
  const [adminHtml, mobileHtml, mobileApp] = await Promise.all([
    readFile(new URL("../apps/admin-web/src/index.html", import.meta.url), "utf8"),
    readFile(new URL("../apps/mobile-app/src/index.html", import.meta.url), "utf8"),
    readFile(new URL("../apps/mobile-app/src/app.js", import.meta.url), "utf8"),
  ]);

  assert.doesNotMatch(adminHtml, /type="password"[^>]*\bvalue=/i);
  assert.doesNotMatch(mobileHtml, /type="password"[^>]*\bvalue=/i);
  assert.doesNotMatch(mobileApp, /data-password=/i);
});
