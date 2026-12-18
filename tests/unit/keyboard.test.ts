import { expect, it, vi } from "vitest";
import { KeyboardController } from "../../src/input/KeyboardController";

it("consumes fire once, clears held controls on blur and unbinds before reuse", () => {
  const target = new EventTarget();
  const press = (code: string) =>
    target.dispatchEvent(Object.assign(new Event("keydown"), { code }));
  const start = vi.fn();
  const keyboard = new KeyboardController({
    start,
    pause: () => keyboard.clear(),
    togglePause: vi.fn(),
  });
  const unbind = keyboard.bind(target);
  press("KeyA");
  press("Space");
  expect(keyboard.read()).toEqual({ direction: -1, fire: true });
  expect(keyboard.read()).toEqual({ direction: -1, fire: false });
  press("Space");
  target.dispatchEvent(new Event("blur"));
  expect(keyboard.read()).toEqual({ direction: 0, fire: false });
  unbind();
  press("Enter");
  expect(start).not.toHaveBeenCalled();
  const cleanup = keyboard.bind(target);
  press("Enter");
  expect(start).toHaveBeenCalledTimes(1);
  cleanup();
});
