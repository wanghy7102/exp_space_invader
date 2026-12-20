import type { PlayerInput } from "../events/types";

type Direction = -1 | 1;
type TouchActions = { togglePause: () => void };

/** Translate independent touch pointers into the same input sampled for keyboard play. */
export class TouchController {
  private readonly movement = new Map<number, Direction>();
  private firePressed = false;

  /** Receive the session's pause action. */
  constructor(private readonly actions: TouchActions) {}

  /** Wire the touch controls and clear input on focus loss or teardown. */
  bind(): () => void {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    this.bindMovement(touchButton("touch-left"), -1, options);
    this.bindMovement(touchButton("touch-right"), 1, options);
    const fire = touchButton("touch-fire");
    fire.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button === 0) this.firePressed = true;
      },
      options,
    );
    fire.addEventListener(
      "click",
      (event) => {
        // Native keyboard activation also fires, while a pointer already fired on press.
        if (event.detail === 0) this.firePressed = true;
      },
      options,
    );
    touchButton("touch-pause").addEventListener(
      "click",
      this.actions.togglePause,
      options,
    );
    window.addEventListener("blur", () => this.clear(), options);
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.clear();
      },
      options,
    );
    return () => {
      listeners.abort();
      this.clear();
    };
  }

  /** Hold one direction until its captured pointer ends or cancellation occurs. */
  private bindMovement(
    button: HTMLButtonElement,
    direction: Direction,
    options: AddEventListenerOptions,
  ): void {
    button.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.movement.set(event.pointerId, direction);
      },
      options,
    );
    /** Release only this pointer so another finger can keep moving. */
    const release = (event: PointerEvent) => {
      this.movement.delete(event.pointerId);
    };
    button.addEventListener("pointerup", release, options);
    button.addEventListener("pointercancel", release, options);
    button.addEventListener("lostpointercapture", release, options);
  }

  /** Drop held movement and any shot queued before a mode change. */
  clear(): void {
    this.movement.clear();
    this.firePressed = false;
  }

  /** Sample directional intent and consume one queued fire action. */
  read(): PlayerInput {
    const held = Array.from(this.movement.values());
    const direction = Number(held.includes(1)) - Number(held.includes(-1));
    const fire = this.firePressed;
    this.firePressed = false;
    return { direction, fire };
  }
}

/** Look up a required native touch button by its document ID. */
function touchButton(id: string): HTMLButtonElement {
  const button = document.getElementById(id);
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error("Missing touch button: " + id);
  }
  return button;
}
