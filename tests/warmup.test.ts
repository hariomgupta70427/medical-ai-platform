import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("isWarmupPing", () => {
  it("never matches when WARMUP_SECRET is unset", async () => {
    delete process.env.WARMUP_SECRET;
    const { isWarmupPing } = await import("@/lib/warmup");
    const req = new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "x-warmup-secret": "anything" },
    });
    // An unset secret must never let a bare header value through, however it
    // reads: this guard exists specifically to keep a stray ping from ever
    // reaching a metered — possibly billed — AI or TTS call.
    assert.equal(isWarmupPing(req), false);
  });

  it("matches only the exact configured secret", async () => {
    process.env.WARMUP_SECRET = "s3cret-value";
    const { isWarmupPing } = await import("@/lib/warmup");

    const right = new Request("http://localhost/api/chat", {
      headers: { "x-warmup-secret": "s3cret-value" },
    });
    const wrong = new Request("http://localhost/api/chat", {
      headers: { "x-warmup-secret": "s3cret-valueX" },
    });
    const missing = new Request("http://localhost/api/chat");

    assert.equal(isWarmupPing(right), true);
    assert.equal(isWarmupPing(wrong), false);
    assert.equal(isWarmupPing(missing), false);

    delete process.env.WARMUP_SECRET;
  });

  it("is case-sensitive", async () => {
    process.env.WARMUP_SECRET = "AbC123";
    const { isWarmupPing } = await import("@/lib/warmup");

    assert.equal(isWarmupPing(new Request("http://localhost/x", { headers: { "x-warmup-secret": "abc123" } })), false);
    assert.equal(isWarmupPing(new Request("http://localhost/x", { headers: { "x-warmup-secret": "AbC123" } })), true);

    delete process.env.WARMUP_SECRET;
  });
});
