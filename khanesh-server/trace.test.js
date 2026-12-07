import test from "node:test";
import assert from "node:assert/strict";
import { beginTrace, setTraceEnabled, isTraceEnabled, stageOrder } from "./trace.js";

const BS = String.fromCharCode(92);

test("x-trace-id نامعتبر کنار گذاشته می‌شود تا از .traces بیرون نرود", () => {
  for (const bad of ["../../etc/x", `..${BS}..${BS}x`, "a/b", "a.json", "a b", "", "x".repeat(65)]) {
    const { id } = beginTrace({ traceId: bad });
    assert.notEqual(id, bad);
    assert.match(id, /^[\w-]{1,64}$/);
  }
  assert.equal(beginTrace({ traceId: "abc-123_DEF" }).id, "abc-123_DEF");
  assert.match(beginTrace().id, /^[\w-]{1,64}$/);
});

test("مرحلهٔ parse_shape با TRACE روشن شناخته شده و بین llm_raw و parse قرار دارد", () => {
  const prev = isTraceEnabled();
  setTraceEnabled(true);
  try {
    const tr = beginTrace({ traceId: "test-parse-shape" });
    assert.doesNotThrow(() => tr.stage("parse_shape", { ok: false, kind: "object" }));
    assert.ok(stageOrder("llm_raw") < stageOrder("parse_shape"));
    assert.ok(stageOrder("parse_shape") < stageOrder("parse"));
  } finally {
    setTraceEnabled(prev);
  }
});
