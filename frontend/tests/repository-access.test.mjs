import assert from "node:assert/strict";
import test from "node:test";
import { repositoryAccessChange } from "../lib/repository-access.ts";

test("sync additions refresh the current page without redirecting", () => {
  const before = { role: "OWNER", repository_ids: [1, 3] };
  assert.equal(repositoryAccessChange(before, { ...before, repository_ids: [1, 2, 3] }), "added");
  assert.equal(repositoryAccessChange(before, { ...before, repository_ids: [3, 1] }), "unchanged");
});

test("role changes and revocations still reset cached data, even with concurrent additions", () => {
  const before = { role: "ADMIN", repository_ids: [1, 2] };
  assert.equal(repositoryAccessChange(before, { ...before, role: "MEMBER" }), "reset");
  assert.equal(repositoryAccessChange(before, { ...before, repository_ids: [1] }), "reset");
  assert.equal(repositoryAccessChange(before, { ...before, repository_ids: [1, 3, 4] }), "reset");
});
