import test from "node:test";
import assert from "node:assert/strict";
import { readJsonFile } from "../lib/github-store";
import { isAuthConfigured, verifyAdminPassword, verifySitePassword } from "../lib/auth-store";

test("data/auth.json is configured and rejects wrong passwords", async () => {
  delete process.env.SITE_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  delete process.env.GITHUB_TOKEN;

  const configured = await isAuthConfigured();
  assert.equal(configured.admin, true);
  assert.equal(configured.site, true);

  const badAdmin = await verifyAdminPassword("definitely-wrong-admin-password");
  assert.equal(badAdmin.configured, true);
  assert.equal(badAdmin.ok, false);

  const badSite = await verifySitePassword("definitely-wrong-site-password");
  assert.equal(badSite.configured, true);
  assert.equal(badSite.ok, false);
});

test("plain env password overrides work without hashes", async () => {
  process.env.SITE_PASSWORD = "temp-site-override";
  process.env.ADMIN_PASSWORD = "temp-admin-override";
  try {
    assert.equal((await verifySitePassword("temp-site-override")).ok, true);
    assert.equal((await verifySitePassword("nope")).ok, false);
    assert.equal((await verifyAdminPassword("temp-admin-override")).ok, true);
    assert.equal((await verifyAdminPassword("nope")).ok, false);
  } finally {
    delete process.env.SITE_PASSWORD;
    delete process.env.ADMIN_PASSWORD;
  }
});

test("local JSON fallback reads settings and content cleanly", async () => {
  delete process.env.GITHUB_TOKEN;
  const settings = await readJsonFile<Record<string, unknown>>("data/settings.json", {});
  assert.equal(typeof settings.data.home_message, "string");
  const content = await readJsonFile<unknown[]>("data/content.json", []);
  assert.ok(Array.isArray(content.data));
});
