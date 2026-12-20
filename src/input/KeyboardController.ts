import type { PlayerInput } from "../events/types";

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
  back: () => boolean;
  start: () => void;
  togglePause: () => void;
  pause: () => void;
};

export class KeyboardController {
  private held = new Set<string>();
  private firePressed = false;

  /** Receive the session actions triggered by keyboard shortcuts. */
  constructor(private readonly actions: Actions) {}

  /** Attach keyboard and focus listeners and return their cleanup function. */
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

  /** Translate a key press into a session action, a pending shot, or held movement. */
  private keyDown(event: KeyboardEvent) {
    const action = controls[event.code];
    if (!action || isBrowserShortcut(event)) return;
    if (this.tryBack(event) || usesNativeControl(event)) return;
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

  /** Give Escape to an open submenu before handling in-game pause or form keys. */
  private tryBack(event: KeyboardEvent): boolean {
    if (event.code !== "Escape" || event.repeat || !this.actions.back())
      return false;
    event.preventDefault();
    return true;
  }

  /** Discard held movement and pending fire on a mode change or disconnect. */
  clear() {
    this.held.clear();
    this.firePressed = false;
  }

  /** Sample movement and consume any pending fire press for the next simulation tick. */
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

/** Leave browser shortcuts and already handled keys to their original handlers. */
function isBrowserShortcut(event: KeyboardEvent): boolean {
  return (
    event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey
  );
}

/** Preserve keyboard editing and activation on the presentation controls. */
function usesNativeControl(event: KeyboardEvent) {
  const target = event.target;
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement))
    return false;
  if (target.closest("input, textarea, select, [contenteditable]")) return true;
  return (
    (event.code === "Space" || event.code === "Enter") &&
    target.closest("button") !== null
  );
}
