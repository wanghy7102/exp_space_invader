import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop } from "../events/types";

/** Find a required HUD element or fail with its selector. */
export function requireElement(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error("Missing game element: " + selector);
  return element;
}

export class GameHud {
  private targets = requireElement("#targets");
  private score = requireElement("#score");
  private best = requireElement("#best");
  private lives = requireElement("#lives");
  private wave = requireElement("#wave");

  /** Subscribe HUD elements directly to state-change events on the loop. */
  connect(loop: GameEventLoop): Unsubscribe {
    return combineUnsubscribes([
      loop.on("enemy-count-changed", ({ count }) =>
        updateText(this.targets, count + " LEFT"),
      ),
      loop.on("score-changed", ({ total }) =>
        updateText(this.score, String(total)),
      ),
      loop.on("best-score-changed", ({ best }) =>
        updateText(this.best, String(best)),
      ),
      loop.on("lives-changed", ({ lives }) =>
        updateText(this.lives, String(lives)),
      ),
      loop.on("run-started", ({ wave }) => updateText(this.wave, String(wave))),
      loop.on("wave-started", ({ wave }) =>
        updateText(this.wave, String(wave)),
      ),
    ]);
  }
}

/** Write to the DOM only when the displayed value changes. */
function updateText(element: HTMLElement, text: string) {
  if (element.textContent !== text) element.textContent = text;
}
