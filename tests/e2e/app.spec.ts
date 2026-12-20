import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("overview and accessible navigation", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("overview.png"),
    fullPage: true,
  });
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
  await page
    .getByRole("button", { name: "Question Bank", exact: true })
    .first()
    .click();
  await page
    .getByPlaceholder("Search questions or answers")
    .fill("supreme law");
  await expect(
    page.getByText("What is the supreme law of the land?").first(),
  ).toBeVisible();
});
test("text examination and persistence", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start Mock Exam" }).click();
  await page.getByRole("button", { name: /Text examination/ }).click();
  await page.getByRole("button", { name: "Begin examination" }).click();
  await expect(page.getByLabel("Your response")).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Exam Room", exact: true })
    .first()
    .click();
  await expect(page.getByLabel("Your response")).toBeVisible();
});
test("mobile navigation", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page
    .getByRole("button", { name: "Exam Eligibility", exact: true })
    .click();
  await page.getByLabel("N-400 filing date").fill("2025-10-20");
  await expect(
    page.getByText(/Your filing date indicates the 2025/),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("mobile.png"),
    fullPage: true,
  });
});
test("workspace screens and light theme", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  for (const name of [
    "Exam Room",
    "Question Bank",
    "Practice Studio",
    "Review Queue",
    "Performance",
    "Exam Eligibility",
    "Answer Updates",
    "Settings",
  ]) {
    await page.getByRole("button", { name, exact: true }).first().click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(
        name.toLowerCase().replaceAll(" ", "-") + ".png",
      ),
    });
  }
});
test("production app works offline after installation", async ({
  page,
  context,
}) => {
  await page.goto("http://localhost:4179");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Start Mock Exam" }).click();
  await page.getByRole("button", { name: /Text examination/ }).click();
  await page.getByRole("button", { name: "Begin examination" }).click();
  await expect(page.getByLabel("Your response")).toBeVisible();
  await page.getByLabel("Your response").fill("A response");
  await page.getByRole("button", { name: "Submit response" }).click();
  await expect(page.getByText("Review this response")).toBeVisible();
});
test("microphone denial leaves text available", async ({ page }) => {
  await page.addInitScript(() => {
    class DeniedRecognition {
      onerror: ((e: { error: string }) => void) | null = null;
      start() {
        this.onerror?.({ error: "not-allowed" });
      }
      abort() {}
      stop() {}
    }
    Object.assign(window, { SpeechRecognition: DeniedRecognition });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start Mock Exam" }).click();
  await page.getByRole("button", { name: "Begin examination" }).click();
  await page.getByRole("button", { name: "Enable microphone" }).click();
  await expect(page.getByText(/Microphone unavailable/)).toBeVisible();
  await expect(page.getByLabel("Your response")).toBeVisible();
});
