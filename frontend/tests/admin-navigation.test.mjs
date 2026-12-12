import assert from "node:assert/strict";
import test from "node:test";
import { adminPath, adminTab } from "../lib/admin-navigation.ts";

test("admin sign in preserves the requested section", () => {
  for (const tab of ["users", "workspaces", "events"]) {
    assert.equal(adminPath(adminTab(tab), true), "/superadmin/login?tab=" + tab);
    assert.equal(adminPath(adminTab(tab)), "/superadmin?tab=" + tab);
  }
});

test("unrecognized sections always open the admin overview", () => {
  for (const tab of [null, "overview", "/dashboard", "//example.org", "users&next=other"]) {
    assert.equal(adminPath(adminTab(tab)), "/superadmin");
  }
});
