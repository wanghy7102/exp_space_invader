import { expect, test } from "@playwright/test";
test("launch, move and fire, pause, lose focus and retry", async ({ page }) => {
  await page.goto("/?seed=500");
  const status = page.getByRole("status");
  await expect(status).toContainText("Ready");
  const pixels = await page
    .locator("canvas")
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  expect(Buffer.from(pixels.split(",")[1]!, "base64")).toMatchSnapshot(
    "formation.png",
  );
  await page.keyboard.press("Enter");
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(page.locator("#targets")).toHaveText("39 LEFT");
  await page.keyboard.press("p");
  await expect(status).toContainText("Paused");
  await page.keyboard.up("ArrowLeft");
  await page.getByRole("button", { name: /resume/i }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(status).toContainText("Paused");
  await page.reload();
  await page.getByRole("button", { name: /start/i }).click();
  await expect(status).toContainText("Lost", { timeout: 8000 });
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Playing");
  await expect(page.locator("#targets")).toHaveText("40 LEFT");
});
