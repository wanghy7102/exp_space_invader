import { combineUnsubscribes } from "../events/EventLoop";
import type { GameEventLoop, Mode } from "../events/types";
import type { createRankingsStore } from "../storage/rankings";
import { requireElement } from "./GameHud";

type Screen =
  | Exclude<Mode, "playing" | "ready">
  | "title"
  | "settings"
  | "instructions"
  | "leaderboard";

const screenForMode: Record<Mode, Screen | null> = {
  ready: "title",
  playing: null,
  paused: "paused",
  lost: "lost",
};

const status: Record<Mode, string> = {
  ready: "Ready · Press Enter to start",
  playing: "Playing · One shot at a time",
  paused: "Paused · Press P to resume",
  lost: "Lost · Press Enter to retry",
};

type ScreenActions = { start: () => void; mainMenu: () => void };

/** Present the session menus and manage the local initials-entry flow. */
export class GameScreens {
  private readonly menu = requireElement("#game-menu");
  private readonly panels =
    this.menu.querySelectorAll<HTMLElement>("[data-screen]");
  private readonly touchControls = requireElement("#touch-controls");
  private readonly status = requireElement("footer");
  private readonly finalScore = requireElement("#final-score");
  private readonly list = requireElement("#rankings");
  private readonly empty = requireElement("#rankings-empty");
  private readonly form = requireElement("#initials-form") as HTMLFormElement;
  private readonly initials = this.form.elements.namedItem(
    "initials",
  ) as HTMLInputElement;
  private score = 0;
  private screen: Screen | null = "title";
  private returnFocus: HTMLElement | null = null;

  /** Use one ranking store for the lifetime of the scene. */
  constructor(
    private readonly rankings: ReturnType<typeof createRankingsStore>,
  ) {}

  /** Bind native menu actions and listen for session and score changes. */
  connect(loop: GameEventLoop, actions: ScreenActions) {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    this.menu.addEventListener(
      "click",
      (event) => this.handleClick(event, actions),
      options,
    );
    this.form.addEventListener(
      "submit",
      (event) => this.saveScore(event),
      options,
    );
    return combineUnsubscribes([
      loop.on("score-changed", ({ total }) => {
        this.score = total;
      }),
      loop.on("mode-changed", ({ mode }) => this.showMode(mode)),
      () => listeners.abort(),
    ]);
  }

  /** Keep the gameplay start shortcut local to the title, pause and game-over menus. */
  canStart(): boolean {
    return (
      this.screen === "title" ||
      this.screen === "paused" ||
      this.screen === "lost"
    );
  }

  /** Return from a title submenu and restore focus. Return true if a submenu closed. */
  back(): boolean {
    const opener = this.returnFocus;
    if (
      !opener ||
      (this.screen !== "settings" &&
        this.screen !== "instructions" &&
        this.screen !== "leaderboard")
    ) {
      return false;
    }
    this.show("title");
    this.returnFocus = null;
    opener.focus();
    return true;
  }

  /** Open a menu screen or invoke the session action associated with a button. */
  private handleClick(event: MouseEvent, actions: ScreenActions): void {
    if (!(event.target instanceof HTMLElement)) return;
    const button = event.target.closest<HTMLElement>("button[data-action]");
    if (!button) return;
    switch (button.dataset.action) {
      case "start":
        actions.start();
        break;
      case "main-menu":
        actions.mainMenu();
        break;
      case "back":
        this.back();
        break;
      case "settings":
      case "instructions":
      case "leaderboard":
        this.openSecondary(button.dataset.action, button);
        break;
      case "skip":
        this.closeEntry();
        break;
    }
  }

  /** Open a title submenu and move focus to its heading. */
  private openSecondary(
    screen: "settings" | "instructions" | "leaderboard",
    opener: HTMLElement,
  ): void {
    this.returnFocus = opener;
    if (screen === "leaderboard") this.showRankings();
    this.show(screen);
    this.menu.querySelector<HTMLElement>("section:not([hidden]) h2")?.focus();
  }

  /** Show session mode changes and prepare the current run's score on defeat. */
  private showMode(mode: Mode): void {
    this.status.textContent = status[mode];
    this.touchControls.hidden = mode !== "playing";
    const focused = document.activeElement;
    const wasInMenu =
      focused instanceof HTMLElement && this.menu.contains(focused);
    if (mode === "playing" && wasInMenu) focused.blur();
    if (mode === "lost") {
      this.finalScore.textContent = String(this.score);
      this.form.reset();
      this.form.hidden = !this.rankings.qualifies(this.score);
    }
    this.returnFocus = null;
    this.show(screenForMode[mode]);
    if (mode === "lost" || mode === "paused") {
      // Focus the message so a stray fire press cannot activate Resume or Play Again.
      this.menu.querySelector<HTMLElement>("section:not([hidden]) h2")?.focus();
    } else if (wasInMenu) {
      this.menu
        .querySelector<HTMLElement>(
          "section:not([hidden]) button[data-action=start]",
        )
        ?.focus();
    }
  }

  /** Show only the active menu panel and expose the field during play. */
  private show(screen: Screen | null): void {
    this.screen = screen;
    this.menu.hidden = screen === null;
    for (const panel of this.panels)
      panel.hidden = panel.dataset.screen !== screen;
    this.menu.scrollTop = 0;
  }

  /** Render local records in rank order, treating initials as plain text. */
  private showRankings(): void {
    const rankings = this.rankings.list();
    this.empty.hidden = rankings.length > 0;
    this.list.replaceChildren(
      ...rankings.map(({ initials, score }) => {
        const row = document.createElement("li");
        row.textContent = `${initials} · ${score}`;
        return row;
      }),
    );
  }

  /** Record one qualifying score when the initials form is submitted. */
  private saveScore(event: SubmitEvent): void {
    event.preventDefault();
    if (this.screen !== "lost" || this.form.hidden) return;
    if (this.rankings.record(this.initials.value, this.score)) {
      this.closeEntry();
    } else if (!this.rankings.qualifies(this.score)) {
      this.closeEntry();
      this.status.textContent = "Lost · Score no longer ranks in the top ten";
    }
  }

  /** Dismiss initials entry and return focus to the retry action. */
  private closeEntry(): void {
    this.form.hidden = true;
    this.menu
      .querySelector<HTMLElement>('[data-screen="lost"] [data-action="start"]')
      ?.focus();
  }
}
