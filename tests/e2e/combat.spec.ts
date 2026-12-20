import { expect, test } from "@playwright/test";

test("fires, tracks score, pauses and retains the best after reload", async ({
  page,
}) => {
  await page.goto("/?seed=500");
  const status = page.getByRole("status");
  await expect(status).toContainText("Ready");
  await expect(page.locator("#lives")).toHaveText("3");
  await expect(page.locator("#wave")).toHaveText("1");

  const pixels = await page
    .locator("canvas")
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  expect(Buffer.from(pixels.split(",")[1] ?? "", "base64")).toMatchSnapshot(
    "formation.png",
  );

  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(page.locator("#score")).toHaveText("10");
  await expect(page.locator("#targets")).toHaveText("39 LEFT");
  await expect(page.locator("#best")).toHaveText("10");

  await page.keyboard.down("ArrowLeft");
  await page.keyboard.press("p");
  await expect(status).toContainText("Paused");
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(status).toContainText("Paused");
  await expect(page.getByRole("heading", { name: "Paused" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Playing");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(status).toContainText("Paused");

  await page.reload();
  await expect(page.locator("#best")).toHaveText("10");
  await expect(page.locator("#score")).toHaveText("0");
});

test("loses a ship, ends the run and restarts with three ships", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?seed=500");
  const status = page.getByRole("status");
  await expect(status).toContainText("Ready");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await page.clock.runFor(6000);
  await expect(page.locator("#lives")).toHaveText("2");
  await expect(status).toContainText("Playing");
  await page.clock.runFor(60000);
  await expect(status).toContainText("Lost");
  await page.keyboard.press("Space");
  await expect(status).toContainText("Lost");
  await expect(page.getByRole("heading", { name: "Game Over" })).toBeFocused();
  await expect(page.locator("#lives")).toHaveText("0");
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Playing");
  await expect(page.locator("#lives")).toHaveText("3");
  await expect(page.locator("#targets")).toHaveText("40 LEFT");
});

test("fires a second Space tap after the first shot clears", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?seed=500");
  await expect(page.getByRole("status")).toContainText("Ready");
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await page.clock.runFor(100);
  await expect(page.locator("#score")).toHaveText("0");
  await page.keyboard.press("Space");
  await page.clock.runFor(1000);
  await expect(page.locator("#score")).toHaveText("20");
});
