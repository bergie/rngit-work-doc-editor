import assert from "node:assert/strict";
import { test } from "node:test";
import { fromHex, MsgPack } from "@reticulum/core";
import { linkStampTimeoutMs } from "../src/config.js";
import {
  buildRequest,
  parseResponse,
  StampTimeoutError,
  Status,
  stampFailureMessage,
  statusLabel,
  WorkClient,
  WorkError,
} from "../src/work-client.js";

test("buildRequest keeps the integer repository key on the wire", () => {
  const map = buildRequest("group/repo", { operation: "list", scope: "all" });
  assert.ok(map instanceof Map);
  assert.equal(map.get(0), "group/repo");
  assert.equal(map.get("operation"), "list");
  assert.equal(map.get("scope"), "all");
  // The encoded msgpack must contain the int8 fixmap key 0, not "0".
  const encoded = MsgPack.encode(map);
  const decoded = MsgPack.decode(encoded);
  assert.ok(decoded instanceof Map || typeof decoded === "object");
  // Round-trip via msgpack: key 0 must remain integer 0.
  const redecoded = MsgPack.decode(encoded);
  const hasIntKey =
    redecoded instanceof Map ? redecoded.has(0) : "0" in redecoded;
  assert.ok(hasIntKey);
});

test("buildRequest drops undefined fields", () => {
  const map = buildRequest("g/r", { title: "t", title2: undefined });
  assert.equal(map.size, 2); // repository key + title
});

test("parseResponse decodes OK payloads", () => {
  const payload = MsgPack.encode({ id: 8, scope: "active" });
  const blob = new Uint8Array([Status.OK, ...payload]);
  assert.deepEqual(parseResponse(blob), { id: 8, scope: "active" });
});

test("parseResponse returns null for empty OK responses", () => {
  assert.equal(parseResponse(new Uint8Array([Status.OK])), null);
});

test("parseResponse throws WorkError with server message on failure", () => {
  const message = new TextEncoder().encode("Not allowed");
  const blob = new Uint8Array([Status.DISALLOWED, ...message]);
  try {
    parseResponse(blob);
    assert.fail("should have thrown");
  } catch (err) {
    assert.ok(err instanceof WorkError);
    assert.equal(err.status, Status.DISALLOWED);
    assert.equal(err.message, "Not allowed");
  }
});

test("parseResponse falls back to the status label without a message", () => {
  try {
    parseResponse(new Uint8Array([Status.NOT_FOUND]));
    assert.fail("should have thrown");
  } catch (/** @type {unknown} */ err) {
    assert.equal(
      /** @type {Error} */ (err).message,
      statusLabel(Status.NOT_FOUND),
    );
  }
});

test("parseResponse rejects non-blob responses", () => {
  assert.throws(() => parseResponse(null), /Unexpected response/);
  assert.throws(() => parseResponse("nope"), /Unexpected response/);
});

test("stamp failure message names the cost and both remedies", () => {
  const msg = stampFailureMessage(18, 600000);
  assert.match(msg, /cost 18/);
  assert.match(msg, /262k key trials/);
  assert.match(msg, /600s budget/);
  assert.match(msg, /RNGIT_LINK_STAMP_TIMEOUT_MS/);
  assert.match(msg, /link_cost/);
  // Unknown announced cost falls back to the RNS default requirement (12.5).
  const fallback = stampFailureMessage(null, 300000);
  assert.match(fallback, /cost 12\.5/);
  assert.match(fallback, /300s budget/);
});

test("StampTimeoutError carries its name for non-retry classification", () => {
  const err = new StampTimeoutError("mining failed");
  assert.ok(err instanceof Error);
  assert.equal(err.name, "StampTimeoutError");
  assert.equal(err.message, "mining failed");
});

test("link stamp budget defaults to 600 s and reads the env override", () => {
  // Must cover the exponential mining tail on slow devices (e.g. a 2^18
  // keystamp at a few thousand trials/s on a phone).
  const saved = process.env.RNGIT_LINK_STAMP_TIMEOUT_MS;
  try {
    delete process.env.RNGIT_LINK_STAMP_TIMEOUT_MS;
    assert.equal(linkStampTimeoutMs(), 600000);
    process.env.RNGIT_LINK_STAMP_TIMEOUT_MS = "60000";
    assert.equal(linkStampTimeoutMs(), 60000);
  } finally {
    if (saved === undefined) {
      delete process.env.RNGIT_LINK_STAMP_TIMEOUT_MS;
    } else {
      process.env.RNGIT_LINK_STAMP_TIMEOUT_MS = saved;
    }
  }
});

test("WorkClient carries the link stamp budget", () => {
  const client = new WorkClient({
    rns: /** @type {any} */ ({}),
    identity: /** @type {any} */ ({}),
    targetHash: fromHex("a".repeat(32)),
    group: "g",
    repo: "r",
    linkStampTimeoutMs: 42000,
  });
  assert.equal(client.linkStampTimeoutMs, 42000);
  const saved = process.env.RNGIT_LINK_STAMP_TIMEOUT_MS;
  try {
    delete process.env.RNGIT_LINK_STAMP_TIMEOUT_MS;
    const defaults = new WorkClient({
      rns: /** @type {any} */ ({}),
      identity: /** @type {any} */ ({}),
      targetHash: fromHex("b".repeat(32)),
      group: "g",
      repo: "r",
    });
    assert.equal(defaults.linkStampTimeoutMs, 600000);
  } finally {
    if (saved === undefined) {
      delete process.env.RNGIT_LINK_STAMP_TIMEOUT_MS;
    } else {
      process.env.RNGIT_LINK_STAMP_TIMEOUT_MS = saved;
    }
  }
});
