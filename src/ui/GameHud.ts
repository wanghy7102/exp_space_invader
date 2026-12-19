import type { Run } from "../entities/combat";
import type { Mode } from "../game/GameSession";

const messages: Record<
  Mode,
  { title: string; button: string; status: string }
> = {
  ready: {
    title: "",
    button: "Start",
    status: "Ready · Press Enter to start",
  },
  playing: { title: "", button: "", status: "Playing · One shot at a time" },
  paused: {
    title: "Paused",
    button: "Resume",
    status: "Paused · Press P to resume",
  },
  lost: {
    title: "Game over",
    button: "Retry",
    status: "Lost · Press Enter to retry",
  },
};

/** Find a required HUD element or fail with its selector. */
export function requireElement(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error("Missing game element: " + selector);
  return element;
}

export class GameHud {
  private panel = requireElement("#screen section");
  private title = requireElement("#screen strong");
  private button = requireElement("#screen button");
  private status = requireElement("footer");
  private targets = requireElement("#targets");
  private score = requireElement("#score");
  private best = requireElement("#best");
  private lives = requireElement("#lives");
  private wave = requireElement("#wave");

  /** Connect the overlay button to its action and return a cleanup function. */
  bind(start: () => void) {
    this.button.addEventListener("click", start);
    return () => this.button.removeEventListener("click", start);
  }
  /** Display the controls and status message appropriate to the current mode. */
  show(mode: Mode) {
    const message = messages[mode];
    this.panel.hidden = mode === "playing";
    this.title.textContent = message.title;
    this.button.textContent = message.button;
    this.status.textContent = message.status;
  }
  /** Refresh the visible score, best, ships, wave, and target count. */
  update(run: Run, bestScore: number) {
    updateText(this.targets, run.formation.enemies.length + " LEFT");
    updateText(this.score, String(run.score.total));
    updateText(this.best, String(bestScore));
    updateText(this.lives, String(run.player.lives));
    updateText(this.wave, String(run.wave));
  }
}

/** Write to the DOM only when the displayed value changes. */
function updateText(element: HTMLElement, text: string) {
  if (element.textContent !== text) element.textContent = text;
}
