import { expect, test, type Page } from "@playwright/test";

/** Start and queue the seeded opening shot in one browser task so it lands at the same tick. */
async function fireOpeningShot(page: Page): Promise<void> {
  await page
    .getByRole("button", { name: "Start", exact: true })
    .evaluate((button: HTMLButtonElement) => {
      button.click();
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    });
  await page.clock.runFor(1000);
  await expect(page.locator("#score")).toHaveText("10");
}

test("navigates the title screens with keyboard and keeps play available with blocked storage", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage unavailable", "SecurityError");
      },
    });
  });
  await page.goto("/?seed=500");
  const status = page.getByRole("status");
  const instructions = page.getByRole("button", { name: "How to Play" });
  await instructions.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "How to Play" }),
  ).toBeFocused();
  await expect(
    page.getByText("Fire through the gaps. Your shots damage bunkers too.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Ready");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(instructions).toBeFocused();

  await page.getByRole("button", { name: "Settings" }).click();
  const mute = page.getByRole("button", { name: "Mute" });
  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Back" }).click();

  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.keyboard.press("p");
  await expect(status).toContainText("Paused");
  await page.getByRole("button", { name: "Main Menu" }).click();
  await expect(status).toContainText("Ready");
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeFocused();
});

test("records qualifying initials independently of best score and reloads the leaderboard", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?seed=500");
  await expect(page.getByRole("status")).toContainText("Ready");
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await page.clock.runFor(1000);
  await expect(page.locator("#best")).toHaveText("10");
  await page.clock.runFor(64000);
  await expect(page.getByRole("heading", { name: "Game Over" })).toBeVisible();
  await expect(page.locator("#final-score")).toHaveText("10");

  const initials = page.getByRole("textbox", { name: "Initials" });
  await page.keyboard.press("Tab");
  await expect(initials).toBeFocused();
  await page.keyboard.type("map");
  await expect(initials).toHaveValue("map");
  await page.keyboard.press("Enter");
  await expect(initials).toBeHidden();
  await expect(page.getByRole("button", { name: "Play Again" })).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Main Menu" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeFocused();
  for (let tab = 0; tab < 3; tab++) await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Leaderboard" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#rankings")).toHaveText("MAP · 10");
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Ready");
  for (let tab = 0; tab < 4; tab++) await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Leaderboard" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#rankings")).toHaveText("MAP · 10");
  await expect(page.locator("#best")).toHaveText("10");
});

test("allows skipping qualifying initials and retrying without a ranking entry", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?seed=500");
  await fireOpeningShot(page);
  await page.clock.runFor(64000);

  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Initials" })).toBeHidden();
  await page.getByRole("button", { name: "Play Again" }).click();
  await expect(page.getByRole("status")).toContainText("Playing");
  await expect(page.locator("#score")).toHaveText("0");
  await expect(page.locator("#lives")).toHaveText("3");
  await expect(page.locator("#best")).toHaveText("10");
  await page.keyboard.press("p");
  await page.getByRole("button", { name: "Main Menu" }).click();
  await page.getByRole("button", { name: "Leaderboard" }).click();
  await expect(page.getByText("No scores recorded yet.")).toBeVisible();
});

test("keeps both leaderboard entries when two open tabs save a score", async ({
  page,
  context,
}) => {
  const otherTab = await context.newPage();
  for (const tab of [page, otherTab]) {
    await tab.clock.install();
    await tab.goto("/?seed=500");
  }

  for (const [tab, name] of [
    [page, "ONE"],
    [otherTab, "TWO"],
  ] as const) {
    await tab.bringToFront();
    await fireOpeningShot(tab);
    await tab.clock.runFor(64000);
    await expect(tab.locator("#final-score")).toHaveText("10");
    await tab.getByRole("textbox", { name: "Initials" }).fill(name);
    await tab.getByRole("button", { name: "Save", exact: true }).click();
    await expect(tab.getByRole("textbox", { name: "Initials" })).toBeHidden();
  }

  await page.bringToFront();
  await page.getByRole("button", { name: "Main Menu" }).click();
  await page.getByRole("button", { name: "Leaderboard" }).click();
  await expect(page.locator("#rankings li")).toHaveText([
    "ONE · 10",
    "TWO · 10",
  ]);
});

test("reaches title menus and settings using only keyboard controls", async ({
  page,
}) => {
  await page.goto("/?seed=500");
  await expect(page.getByRole("status")).toContainText("Ready");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  const settings = page.getByRole("button", { name: "Settings" });
  await expect(settings).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeFocused();

  await page.keyboard.press("Tab");
  const crt = page.getByRole("button", { name: "CRT" });
  await expect(crt).toBeFocused();
  await page.keyboard.press("Space");
  await expect(crt).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Tab");
  const mute = page.getByRole("button", { name: "Mute" });
  await expect(mute).toBeFocused();
  await page.keyboard.press("Space");
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab");
  const volume = page.getByRole("slider", { name: "Volume" });
  await expect(volume).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(volume).toHaveValue("46");
  await page.keyboard.press("Tab");
  const fullscreen = page.getByRole("button", { name: "Fullscreen" });
  await expect(fullscreen).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(fullscreen).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(fullscreen).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Shift+Tab");
  await expect(volume).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(settings).toBeFocused();

  await page.keyboard.press("Tab");
  const instructions = page.getByRole("button", { name: "How to Play" });
  await expect(instructions).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "How to Play" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(instructions).toBeFocused();

  await page.keyboard.press("Tab");
  const leaderboard = page.getByRole("button", { name: "Leaderboard" });
  await expect(leaderboard).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Leaderboard" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(leaderboard).toBeFocused();
});
