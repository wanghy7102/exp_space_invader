import type { PlayerInput } from "../entities/combat";

type Action = "left" | "right" | "fire" | "start" | "pause";
const controls: Record<string, Action> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "fire",
  Enter: "start",
  KeyP: "pause",
  Escape: "pause",
};
type Actions = {
  start: () => void;
  togglePause: () => void;
  pause: () => void;
};

export class KeyboardController {
  private held = new Set<string>();
  private firePressed = false;

  constructor(private readonly actions: Actions) {}

  bind(target: Pick<Window, "addEventListener">) {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    target.addEventListener("keydown", (event) => this.keyDown(event), options);
    target.addEventListener(
      "keyup",
      (event) => this.held.delete(event.code),
      options,
    );
    target.addEventListener("blur", this.actions.pause, options);
    return () => {
      listeners.abort();
      this.clear();
    };
  }

  private keyDown(event: KeyboardEvent) {
    const action = controls[event.code];
    if (!action) return;
    event.preventDefault();
    if (event.repeat) return;
    switch (action) {
      case "start":
        return this.actions.start();
      case "pause":
        return this.actions.togglePause();
      case "fire":
        this.firePressed = true;
        break;
      default:
        this.held.add(event.code);
    }
  }

  clear() {
    this.held.clear();
    this.firePressed = false;
  }

  read(): PlayerInput {
    const directions = Array.from(this.held, (key) => controls[key]);
    const direction =
      Number(directions.includes("right")) -
      Number(directions.includes("left"));
    const fire = this.firePressed;
    this.firePressed = false;
    return { direction, fire };
  }
}
