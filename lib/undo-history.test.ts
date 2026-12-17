import assert from "node:assert/strict";
import test from "node:test";

import { MAX_UNDO_STEPS, pushUndoSnapshot, takeLastUndoSnapshot } from "./undo-history";

test("undo history keeps only the five most recent snapshots", () => {
  const history = Array.from({ length: 7 }, (_, value) => value).reduce<number[]>(
    (current, value) => pushUndoSnapshot(current, value),
    [],
  );
  assert.equal(MAX_UNDO_STEPS, 5);
  assert.deepEqual(history, [2, 3, 4, 5, 6]);
});

test("undo removes and returns the newest snapshot first", () => {
  const result = takeLastUndoSnapshot(["first", "last"]);
  assert.equal(result.snapshot, "last");
  assert.deepEqual(result.history, ["first"]);
});

test("undo on an empty history is a no-op", () => {
  assert.deepEqual(takeLastUndoSnapshot([]), { history: [], snapshot: undefined });
});
