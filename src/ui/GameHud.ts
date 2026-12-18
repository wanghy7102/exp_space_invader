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
  won: {
    title: "Sector clear",
    button: "Retry [Enter]",
    status: "Victory · Formation cleared",
  },
  lost: {
    title: "Ship lost",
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
  updateTargets(remaining: number) {
    const count = remaining + " LEFT";
    if (this.targets.textContent !== count) this.targets.textContent = count;
  }
}
