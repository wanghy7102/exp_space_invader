import { expect, test } from "@playwright/test";

test("presents a CRT view and remembers display and audio preferences", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?seed=500");
  await expect(page.getByRole("status")).toContainText("Ready");
  const crt = page.getByRole("button", { name: "CRT" });
  const mute = page.getByRole("button", { name: "Mute" });
  const volume = page.getByRole("slider", { name: "Volume" });
  await expect(crt).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#screen")).toHaveScreenshot("crt-desktop.png", {
    maxDiffPixelRatio: 0.01,
  });

  await crt.click();
  await page.keyboard.press("m");
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await volume.focus();
  await page.keyboard.press("ArrowRight");
  await expect(volume).toHaveValue("46");
  await page.reload();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await expect(crt).toHaveAttribute("aria-pressed", "false");
  await expect(volume).toHaveValue("46");
});

test("fits the original playfield on a phone without CRT or audio", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "AudioContext", { value: undefined });
  });
  await page.goto("/?seed=500");
  await expect(page.getByRole("status")).toContainText("Ready");
  await expect(page.getByRole("button", { name: "CRT" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.locator("canvas")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#screen")).toHaveScreenshot("clear-phone.png", {
    maxDiffPixelRatio: 0.01,
  });
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(page.locator("#score")).toHaveText("10");
});
