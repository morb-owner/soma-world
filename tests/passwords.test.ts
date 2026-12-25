import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../lib/passwords";

test("password hashes verify and never contain the input", async () => {
  const encoded = await hashPassword("my-private-test-password");
  assert.match(encoded, /^scrypt\$16384\$8\$1\$/);
  assert.equal(encoded.includes("my-private-test-password"), false);
  assert.equal(await verifyPassword("my-private-test-password", encoded), true);
  assert.equal(await verifyPassword("wrong-password", encoded), false);
  assert.equal(await verifyPassword("my-private-test-password", "invalid"), false);
});
