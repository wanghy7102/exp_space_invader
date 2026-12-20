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
  await expect(page.locator("#screen")).toHaveScreenshot("crt-desktop.png", {
    maxDiffPixelRatio: 0.01,
  });

  await page.getByRole("button", { name: "Settings" }).click();
  await expect(crt).toHaveAttribute("aria-pressed", "true");
  await crt.click();
  await page.keyboard.press("m");
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await volume.focus();
  await page.keyboard.press("ArrowRight");
  await expect(volume).toHaveValue("46");
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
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
  await expect(page.locator("canvas")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#screen")).toHaveScreenshot("clear-phone.png", {
    maxDiffPixelRatio: 0.01,
  });
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(page.locator("#score")).toHaveText("10");
});

test("toggles fullscreen and reflects an exit initiated by the browser", async ({
  page,
}) => {
  await page.goto("/?seed=500");
  await page.getByRole("button", { name: "Settings" }).click();
  const fullscreen = page.getByRole("button", { name: "Fullscreen" });
  await expect(fullscreen).toHaveAttribute("aria-pressed", "false");
  await fullscreen.focus();
  await page.keyboard.press("Enter");
  await expect(fullscreen).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("body:fullscreen")).toHaveCount(1);
  await expect(page.locator("canvas")).toBeInViewport({ ratio: 1 });
  await expect(fullscreen).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("status")).toContainText("Ready");

  await page.evaluate(() => document.exitFullscreen());
  await expect(fullscreen).toHaveAttribute("aria-pressed", "false");

  await fullscreen.click();
  await expect(fullscreen).toHaveAttribute("aria-pressed", "true");
  await fullscreen.click();
  await expect(fullscreen).toHaveAttribute("aria-pressed", "false");
});

test("keeps the game playable when a fullscreen request is denied", async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = async () => {
      throw new DOMException("Fullscreen denied", "NotAllowedError");
    };
  });
  await page.goto("/?seed=500");
  await page.getByRole("button", { name: "Settings" }).click();
  const fullscreen = page.getByRole("button", { name: "Fullscreen" });
  await fullscreen.click();
  await expect(fullscreen).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Playing");
  expect(errors).toEqual([]);
});

test("hides fullscreen when the browser does not offer it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
  });
  await page.goto("/?seed=500");
  await expect(page.getByRole("status")).toContainText("Ready");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator("#fullscreen-toggle")).toBeHidden();
});

test("applies system motion changes to the paused canvas without resetting play", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/?seed=500");
  const status = page.getByRole("status");
  await expect(status).toContainText("Ready");
  await page.keyboard.press("Enter");
  await page.clock.runFor(650);
  await page.keyboard.press("p");
  await expect(status).toContainText("Paused");
  const canvas = page.locator("canvas");
  const animated = await canvas.evaluate((element: HTMLCanvasElement) =>
    element.toDataURL(),
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() =>
      canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL()),
    )
    .not.toBe(animated);
  await expect(status).toContainText("Paused");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() =>
      canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL()),
    )
    .toBe(animated);
  await page.keyboard.press("p");
  await expect(status).toContainText("Playing");
});

test("follows the system CRT default until the player chooses an override", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?seed=500");
  await page.getByRole("button", { name: "Settings" }).click();
  const crt = page.getByRole("button", { name: "CRT" });
  await expect(crt).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Mute" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(crt).toHaveAttribute("aria-pressed", "false");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(crt).toHaveAttribute("aria-pressed", "true");
  await crt.click();
  await expect(crt).toHaveAttribute("aria-pressed", "false");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(crt).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(crt).toHaveAttribute("aria-pressed", "false");
});
