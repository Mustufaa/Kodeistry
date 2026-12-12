import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

// Run only against the local development proxy, with a preconfigured test account.
const baseURL = "http://localhost:8000";
const email = process.env.TEST_ADMIN_EMAIL;
const password = process.env.TEST_ADMIN_PASSWORD;
if (!email || !password) throw new Error("Set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD for the local test.");
delete process.env.TEST_ADMIN_PASSWORD;
delete process.env.TEST_ADMIN_EMAIL;
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || "msedge" });
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("response", response => {
    const { pathname } = new URL(response.url());
    if (pathname.startsWith("/api/")) console.log("API", response.status(), pathname);
  });
  page.on("pageerror", () => errors.push("page error"));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === baseURL ? route.continue() : route.abort();
  });
  const login = async () => {
    await page.getByRole("heading", { name: "Superadmin sign in" }).waitFor();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const response = page.waitForResponse(r => r.url() === baseURL + "/api/auth/superadmin/login");
    await page.getByRole("button", { name: "Sign in as superadmin" }).click();
    assert.equal((await response).status(), 200);
    await page.getByRole("heading", { name: "Platform management" }).waitFor();
  };
  await page.goto("/superadmin?tab=users");
  await page.waitForURL("**/superadmin/login?tab=users");
  await login();
  await page.getByRole("heading", { name: /User accounts/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.reload();
  await page.getByRole("heading", { name: /User accounts/ }).waitFor();
  await page.setViewportSize({ width: 1366, height: 768 });
  for (const [link, heading, endpoint] of [["Workspaces", /All workspaces/, "workspaces"], ["Audit log", /Administrator activity/, "events"], ["Overview", /System configuration/, "overview"]]) {
    console.log("Checking", endpoint);
    const loaded = page.waitForResponse(r => new URL(r.url()).pathname === "/api/superadmin/" + endpoint);
    await page.getByRole("navigation", { name: "Platform management" }).getByRole("link", { name: link }).click();
    assert.equal((await loaded).status(), 200);
    await page.getByRole("heading", { name: heading }).waitFor();
    assert.equal(await page.locator("main").getByRole("alert").count(), 0);
  }
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/superadmin/login");
  assert.equal((await page.request.get("/api/superadmin/overview")).status(), 401);
  await page.goto("/superadmin");
  await page.waitForURL("**/superadmin/login");
  await page.getByRole("link", { name: "Go to regular sign in" }).click();
  await page.getByRole("button", { name: "Continue with GitHub" }).waitFor();
  await page.getByRole("link", { name: "Superadmin sign in" }).click();
  await login();
  await page.getByRole("heading", { name: "System configuration" }).waitFor();
  await page.context().clearCookies();
  await page.getByRole("button", { name: "Refresh data" }).click();
  await page.waitForURL("**/superadmin/login");
  assert.deepEqual(errors, []);
  console.log("Admin sign in, tab restoration, navigation, logout and access checks passed.");
} finally {
  await browser.close();
}
