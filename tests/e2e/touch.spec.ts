import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 550 },
});

/** Locate the center of a visible control for Chromium multi-touch input. */
async function touchPoint(control: Locator, id: number) {
  const box = await control.boundingBox();
  if (!box) throw new Error("Touch control has no visible bounds");
  return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Read the horizontal position of the pale cockpit pixels on the ship's top row. */
async function cockpitX(page: Page): Promise<number> {
  return page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Missing game canvas context");
    const cockpitRow = 570;
    const pixels = context.getImageData(0, cockpitRow, canvas.width, 1).data;
    for (let x = 0; x < canvas.width; x++) {
      const index = x * 4;
      if (
        pixels[index] === 228 &&
        pixels[index + 1] === 255 &&
        pixels[index + 2] === 241
      )
        return x;
    }
    throw new Error("Ship cockpit is not visible");
  });
}

test("accepts a second finger to fire, releases cancelled movement, and exposes pause", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?seed=500");
  await page.getByRole("button", { name: "Start", exact: true }).tap();
  const movement = page.getByRole("button", { name: "Move left" });
  const fire = page.getByRole("button", { name: "Fire", exact: true });
  const pause = page.getByRole("button", { name: "Pause", exact: true });

  await expect(movement).toBeInViewport({ ratio: 1 });
  await expect(fire).toBeInViewport({ ratio: 1 });
  await expect(pause).toBeInViewport({ ratio: 1 });

  const client = await page.context().newCDPSession(page);
  const left = await touchPoint(movement, 1);
  const shot = await touchPoint(fire, 2);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [left, shot],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await page.clock.runFor(1000);
  await expect(page.locator("#score")).toHaveText("10");

  const centered = await cockpitX(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [left],
  });
  await page.clock.runFor(150);
  const moved = await cockpitX(page);
  expect(moved).toBeLessThan(centered);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await page.clock.runFor(100);
  const released = await cockpitX(page);
  await page.clock.runFor(150);
  expect(await cockpitX(page)).toBe(released);

  await pause.tap();
  await expect(page.getByRole("status")).toContainText("Paused");
  await page.getByRole("button", { name: "Resume", exact: true }).tap();
  await expect(page.getByRole("status")).toContainText("Playing");
});

test("offers title navigation and playable controls in a short landscape viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/?seed=500");
  for (const screen of ["Settings", "How to Play", "Leaderboard"]) {
    await page.getByRole("button", { name: screen, exact: true }).tap();
    await expect(
      page.getByRole("heading", { name: screen, exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back", exact: true }).tap();
  }
  await page.getByRole("button", { name: "Start", exact: true }).tap();
  await expect(page.locator("canvas")).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("navigation", { name: "Touch controls" }),
  ).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Pause", exact: true }).tap();
  await page.getByRole("button", { name: "Main Menu", exact: true }).tap();
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeVisible();
});
