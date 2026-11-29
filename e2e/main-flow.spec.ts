import { test, expect } from "@playwright/test";

test("landing -> demo login -> dashboard -> how-it-works -> health", async ({ page }) => {
  // 1. Health endpoint
  const healthRes = await page.request.get("/api/health");
  expect(healthRes.ok()).toBeTruthy();
  const healthJson = await healthRes.json();
  expect(healthJson.ok).toBe(true);

  // 2. Landing page
  await page.goto("/");
  await expect(page.getByText("Find what you don't know before the exam does.")).toBeVisible();

  // 3. Navigate to Login and sign in with Demo Credentials
  await page.getByRole("link", { name: "Start Diagnosis" }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.getByRole("button", { name: "Fill Demo Credentials" }).click();
  await page.getByRole("button", { name: "Sign In" }).click();

  // 4. Dashboard loads with core sections
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
  await expect(page.getByText("Study Diagnosis Workspace")).toBeVisible();
  await expect(page.getByText("1. Upload Study Material")).toBeVisible();
  await expect(page.getByText("4. Diagnostic Gap Report")).toBeVisible();

  // 5. How It Works page
  await page.getByRole("link", { name: "How It Works" }).click();
  await expect(page).toHaveURL(/\/how-it-works/);
  await expect(page.getByText("Retrieval vs. Generation: How They Stay Separate")).toBeVisible();
});