import { test } from "node:test";
import assert from "node:assert/strict";
import { chatHistory, temperatureScale } from "../src/model.ts";

test("only three earlier answered questions are sent, excluding farm data", () => {
  const turn = (question, mode = "local", status = "answered") => ({
    question,
    response: { mode, status, answer: "private" },
  });
  assert.deepEqual(
    chatHistory([
      turn("hi"),
      turn("soil"),
      turn("risk", "dashboard"),
      turn("leaves", "bedrock"),
      turn("hidden", "local", "restricted"),
      turn("drip"),
      { question: "pending" },
    ]),
    ["soil", "leaves", "drip"],
  );
});
test("temperature axis holds constant, negative and fractional values", () => {
  for (const values of [
    [1, 1, 1],
    [-2.5, 4.7],
    [-12, -10],
    [-3.1, 35.4],
  ]) {
    const { yy, step, bottom } = temperatureScale(values);
    assert.ok(
      values.every((v) => Number.isFinite(yy(v)) && yy(v) >= 0 && yy(v) <= 100),
    );
    assert.equal(yy(bottom), 100);
    assert.equal(yy(bottom + step * 4), 0);
  }
});
