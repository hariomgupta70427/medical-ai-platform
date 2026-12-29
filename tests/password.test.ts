import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, needsRehash, passwordProblem, verifyPassword } from "@/lib/password";

describe("password hashing", () => {
  it("round-trips and records its cost parameters", async () => {
    const stored = await hashPassword("correct horse battery staple");
    const [scheme, n, r, p, salt, hash] = stored.split("$");
    assert.equal(scheme, "scrypt2");
    assert.equal(n, "65536");
    assert.equal(r, "8");
    assert.equal(p, "1");
    assert.equal(salt!.length, 32);
    assert.equal(hash!.length, 128);
    assert.equal(await verifyPassword("correct horse battery staple", stored), true);
  });

  it("rejects the wrong password", async () => {
    const stored = await hashPassword("right-one");
    assert.equal(await verifyPassword("wrong-one", stored), false);
    assert.equal(await verifyPassword("", stored), false);
    assert.equal(await verifyPassword("right-on", stored), false);
  });

  it("salts, so the same password hashes differently every time", async () => {
    const a = await hashPassword("same");
    const b = await hashPassword("same");
    assert.notEqual(a, b);
    assert.equal(await verifyPassword("same", a), true);
    assert.equal(await verifyPassword("same", b), true);
  });

  it("still verifies the original format, so nobody is locked out", async () => {
    // Written the way the previous implementation wrote it: Node's defaults.
    const { randomBytes, scryptSync } = await import("node:crypto");
    const salt = randomBytes(16);
    const legacy = `scrypt$${salt.toString("hex")}$${scryptSync("old-password", salt, 64).toString("hex")}`;
    assert.equal(await verifyPassword("old-password", legacy), true);
    assert.equal(await verifyPassword("nope", legacy), false);
  });

  it("marks weaker stored hashes for upgrade and current ones as fine", async () => {
    assert.equal(needsRehash("scrypt$aabb$ccdd"), true);
    assert.equal(needsRehash("scrypt2$16384$8$1$aabb$ccdd"), true);
    assert.equal(needsRehash(await hashPassword("x")), false);
    assert.equal(needsRehash(null), false);
  });

  it("refuses malformed or hostile stored values instead of throwing", async () => {
    for (const bad of [
      null,
      "",
      "nonsense",
      "scrypt$only-two",
      "scrypt$$",
      "scrypt2$1$1$1$zz$zz",
      "scrypt2$999999999$8$1$aabb$ccdd",
      "scrypt2$65536$8$1$aabb",
      "bcrypt$12$abc",
      "$$$$$",
    ]) {
      assert.equal(await verifyPassword("anything", bad), false, String(bad));
    }
  });

  it("holds the line on password length", () => {
    assert.ok(passwordProblem("short"));
    assert.ok(passwordProblem("x".repeat(201)));
    assert.equal(passwordProblem("longenough1"), null);
  });
});
