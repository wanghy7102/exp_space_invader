import { expect, it, vi } from "vitest";
import { KeyboardController } from "../../src/input/KeyboardController";

it("consumes fire once, clears held controls on blur and unbinds before reuse", () => {
  const target = new EventTarget();
  const press = (code: string) =>
    target.dispatchEvent(Object.assign(new Event("keydown"), { code }));
  const start = vi.fn();
  const keyboard = new KeyboardController({
    back: () => false,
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

it("leaves modified shortcuts to the browser and routes Escape to a submenu first", () => {
  const target = new EventTarget();
  const back = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
  const start = vi.fn();
  const togglePause = vi.fn();
  const keyboard = new KeyboardController({
    back,
    start,
    pause: vi.fn(),
    togglePause,
  });
  const unbind = keyboard.bind(target);

  /** Dispatch a cancelable key and report whether the browser can handle it. */
  const press = (code: string, modifiers = {}) =>
    target.dispatchEvent(
      Object.assign(new Event("keydown", { cancelable: true }), {
        code,
        ...modifiers,
      }),
    );
  expect(press("KeyA", { ctrlKey: true })).toBe(true);
  expect(press("ArrowLeft", { altKey: true })).toBe(true);
  expect(press("Space", { metaKey: true })).toBe(true);
  expect(press("Escape", { ctrlKey: true })).toBe(true);
  expect(press("Enter", { metaKey: true })).toBe(true);
  expect(press("KeyP", { altKey: true })).toBe(true);
  const prevented = Object.assign(new Event("keydown", { cancelable: true }), {
    code: "Escape",
  });
  prevented.preventDefault();
  target.dispatchEvent(prevented);
  expect(keyboard.read()).toEqual({ direction: 0, fire: false });
  expect(back).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();
  expect(togglePause).not.toHaveBeenCalled();

  expect(press("Escape", { repeat: true })).toBe(false);
  expect(back).not.toHaveBeenCalled();
  expect(togglePause).not.toHaveBeenCalled();

  expect(press("Escape")).toBe(false);
  expect(back).toHaveBeenCalledTimes(1);
  expect(togglePause).not.toHaveBeenCalled();
  expect(press("Escape")).toBe(false);
  expect(togglePause).toHaveBeenCalledTimes(1);
  unbind();
});
