import { test } from "node:test";
import assert from "node:assert/strict";
import { configOk, plot, clock, coordinate } from "../src/model.ts";
test("coordinates match profile bounds", () => {
  for (const x of ["", " ", "1e3", "18.0000001", "-91"])
    assert.equal(coordinate(x, 90), false);
  for (const x of ["90", "-90", "0", "-18.123456"])
    assert.ok(coordinate(x, 90));
});
test("API target limited to Sydney", () => {
  const api = "https://sample.execute-api.ap-southeast-2.amazonaws.com";
  const ok = (v, pool = "ap-southeast-2_Example") =>
    configOk(v, pool, "abc123");
  assert.ok(ok(api));
  assert.ok(!ok(api + ".invalid"));
  assert.ok(!ok(api, "us-east-1_Example"));
  assert.ok(!ok("http://localhost"));
});
test("all times in India", () =>
  assert.equal(clock("2026-12-18T19:00:00Z", "en", false), "00:30"));
test("flat temperatures plot without division by zero", () => {
  const series = plot(Array(48).fill({ temperature_c: 4 }));
  assert.equal(series[47][0], 600);
  assert.ok(series.every((p) => Number.isFinite(p[1])));
});
