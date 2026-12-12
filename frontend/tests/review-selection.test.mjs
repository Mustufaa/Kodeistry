import assert from "node:assert/strict";
import test from "node:test";
import { changeReviewMode, savedReviews, toggleReview } from "../lib/review-selection.ts";

test("single repository replaces the previous choice", () => {
  const all = savedReviews({ select_all: true, repository_ids: [] });
  assert.equal(all.mode, "all");
  const first = toggleReview(changeReviewMode(all, "single"), 12);
  assert.deepEqual(toggleReview(first, 23), { mode: "single", ids: [23] });
  assert.deepEqual(savedReviews({ select_all: false, repository_ids: [12] }), first);
});

test("multiple selections retain earlier choices and never implicitly enable all", () => {
  const single = savedReviews({ select_all: false, repository_ids: [12] });
  const multiple = toggleReview(changeReviewMode(single, "selected"), 4);
  assert.deepEqual(multiple, { mode: "selected", ids: [12, 4] });
  assert.deepEqual(toggleReview(multiple, 12).ids, [4]);
  assert.deepEqual(changeReviewMode(multiple, "single"), { mode: "single", ids: [] });
  assert.deepEqual(changeReviewMode(multiple, "all"), { mode: "all", ids: [] });
  assert.deepEqual(savedReviews({ select_all: false, repository_ids: [] }), { mode: "selected", ids: [] });
});
