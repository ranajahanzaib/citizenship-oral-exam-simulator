import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  await mkdir("docs/screenshots", { recursive: true });
  await page.goto(process.env.SHOWCASE_URL || "http://localhost:3000");
  await page.getByRole("heading", { name: "Overview", exact: true }).waitFor();
  await page.screenshot({ path: "docs/screenshots/overview.png" });
  for (const [name, file] of [
    ["Question Bank", "question-bank"],
    ["Exam Room", "exam-room"],
  ]) {
    await page.getByRole("button", { name, exact: true }).first().click();
    await page.getByRole("heading", { name, exact: true }).waitFor();
    await page.screenshot({ path: `docs/screenshots/${file}.png` });
  }
} finally {
  await browser.close();
}
