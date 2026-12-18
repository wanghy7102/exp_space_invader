import { test, expect } from "@playwright/test";
test("renders the production scene and fits a phone viewport", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?calibration");
  await expect(page.getByRole("status")).toHaveText("M0 · SYSTEMS ONLINE");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("width", "480");
  await expect(canvas).toHaveAttribute("height", "640");
  await expect(canvas).toHaveScreenshot("calibration.png");
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(canvas).toBeInViewport({ ratio: 1 });
  const bounds = await canvas.boundingBox();
  expect(bounds!.width / bounds!.height).toBeCloseTo(0.75);
  expect(errors).toEqual([]);
});
