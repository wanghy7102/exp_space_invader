import type { Run } from "../entities/combat";
import type { Mode } from "../game/GameSession";

const messages: Record<
  Mode,
  { title: string; button: string; status: string }
> = {
  ready: {
    title: "",
    button: "Start [Enter]",
    status: "Ready · Keyboard required",
  },
  playing: { title: "", button: "", status: "Playing · One shot at a time" },
  paused: {
    title: "Paused",
    button: "Resume [P]",
    status: "Paused · Press P to resume",
  },
  lost: {
    title: "Game over",
    button: "Retry [Enter]",
    status: "Lost · Press Enter to retry",
  },
};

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

  bind(start: () => void) {
    this.button.addEventListener("click", start);
    return () => this.button.removeEventListener("click", start);
  }
  show(mode: Mode) {
    const message = messages[mode];
    this.panel.hidden = mode === "playing";
    this.title.textContent = message.title;
    this.button.textContent = message.button;
    this.status.textContent = message.status;
  }
  update(run: Run, bestScore: number) {
    updateText(this.targets, run.enemies.length + " LEFT");
    updateText(this.score, String(run.score));
    updateText(this.best, String(bestScore));
    updateText(this.lives, String(run.lives));
    updateText(this.wave, String(run.wave));
  }
}

function updateText(element: HTMLElement, text: string) {
  if (element.textContent !== text) element.textContent = text;
}
