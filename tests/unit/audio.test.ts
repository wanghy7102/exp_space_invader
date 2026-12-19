import { describe, expect, it, vi } from "vitest";
import { GameAudio } from "../../src/audio/GameAudio";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap } from "../../src/events/types";

/** Capture audio scheduling calls without requiring an audio device. */
function makeFakeContext() {
  const oscillators: ReturnType<typeof oscillator>[] = [];
  const gains: ReturnType<typeof gainNode>[] = [];
  const context = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    createOscillator: vi.fn(() => {
      const node = oscillator();
      oscillators.push(node);
      return node;
    }),
    createGain: vi.fn(() => {
      const node = gainNode();
      gains.push(node);
      return node;
    }),
    resume: vi.fn(async () => {
      context.state = "running";
    }),
    close: vi.fn(async () => {
      context.state = "closed";
    }),
  };
  const openContext = vi.fn(() => context as unknown as AudioContext);
  return { context, gains, oscillators, openContext };
}

/** Capture the pitch envelope and lifecycle calls of an oscillator. */
function oscillator() {
  return {
    frequency: {
      value: 0,
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    start: vi.fn(),
    stop: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

/** Capture the envelope and destination of a gain node. */
function gainNode() {
  return {
    gain: {
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

describe("GameAudio", () => {
  it("defers audio until a gesture and dispatches shots and bass cues", async () => {
    const { openContext, context, oscillators } = makeFakeContext();
    const loop = new EventLoop<GameEventMap>();
    const audio = new GameAudio(openContext);
    audio.connect(loop);
    loop.emit({ type: "mode-changed", mode: "playing" });
    loop.emit({ type: "player-fired", x: 50, y: 400 });
    expect(openContext).not.toHaveBeenCalled();

    await audio.unlock();
    expect(context.resume).toHaveBeenCalledOnce();
    loop.emit({ type: "player-fired", x: 50, y: 400 });
    loop.emit({ type: "formation-step", tick: 8 });
    loop.emit({ type: "formation-step", tick: 12 });
    expect(oscillators[0]?.frequency.setValueAtTime).toHaveBeenCalledWith(
      780,
      0,
    );
    expect(oscillators[1]?.frequency.setValueAtTime).toHaveBeenCalledWith(
      55,
      0,
    );
    expect(oscillators[2]?.frequency.setValueAtTime).toHaveBeenCalledWith(
      65.41,
      0,
    );
    expect(context.createOscillator).toHaveBeenCalledTimes(3);
  });

  it("maintains one bonus hum and clears voices on pause, restart and mute", async () => {
    const { openContext, oscillators } = makeFakeContext();
    const loop = new EventLoop<GameEventMap>();
    const audio = new GameAudio(openContext);
    audio.connect(loop);
    await audio.unlock();
    loop.emit({ type: "mode-changed", mode: "playing" });
    loop.emit({ type: "bonus-spawned", x: -20, y: 76, direction: 1 });
    loop.emit({ type: "bonus-spawned", x: -20, y: 76, direction: 1 });
    expect(oscillators).toHaveLength(2);

    loop.emit({ type: "mode-changed", mode: "paused" });
    expect(oscillators[0]?.disconnect).toHaveBeenCalledOnce();
    expect(oscillators[1]?.disconnect).toHaveBeenCalledOnce();
    loop.emit({ type: "formation-step", tick: 8 });
    expect(oscillators).toHaveLength(2);

    loop.emit({ type: "mode-changed", mode: "playing" });
    expect(oscillators).toHaveLength(4);
    loop.emit({ type: "mode-changed", mode: "lost" });
    loop.emit({ type: "mode-changed", mode: "playing" });
    expect(oscillators[2]?.disconnect).toHaveBeenCalledOnce();
    expect(oscillators[3]?.disconnect).toHaveBeenCalledOnce();

    loop.emit({ type: "extra-life", tick: 12 });
    expect(oscillators).toHaveLength(7);
    audio.setMuted(true);
    for (const voice of oscillators.slice(4)) {
      expect(voice.stop).toHaveBeenCalledTimes(2);
      expect(voice.disconnect).toHaveBeenCalledOnce();
    }
    loop.emit({ type: "player-fired", x: 50, y: 400 });
    expect(oscillators).toHaveLength(7);
  });

  it("lets the defeat melody ring until retry and restarts the bass", async () => {
    const { openContext, context, oscillators } = makeFakeContext();
    const loop = new EventLoop<GameEventMap>();
    const audio = new GameAudio(openContext);
    audio.connect(loop);
    await audio.unlock();
    loop.emit({ type: "mode-changed", mode: "playing" });
    loop.emit({ type: "bonus-spawned", x: -20, y: 76, direction: 1 });
    loop.emit({ type: "formation-step", tick: 8 });
    loop.emit({ type: "game-over", tick: 10 });
    loop.emit({ type: "mode-changed", mode: "lost" });

    expect(oscillators).toHaveLength(6);
    expect(oscillators[0]?.disconnect).toHaveBeenCalledOnce();
    expect(oscillators[3]?.disconnect).not.toHaveBeenCalled();
    loop.emit({ type: "formation-step", tick: 11 });
    expect(oscillators).toHaveLength(6);

    // A retry cancels the queued finale and starts from the first bass note again.
    loop.emit({ type: "mode-changed", mode: "playing" });
    expect(oscillators[3]?.disconnect).toHaveBeenCalledOnce();
    loop.emit({ type: "formation-step", tick: 1 });
    expect(oscillators[6]?.frequency.setValueAtTime).toHaveBeenCalledWith(
      55,
      0,
    );

    audio.destroy();
    expect(oscillators[6]?.disconnect).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    await audio.unlock();
    expect(openContext).toHaveBeenCalledOnce();
  });

  it("applies the chosen volume and tolerates unavailable audio", async () => {
    const { openContext, gains } = makeFakeContext();
    const audio = new GameAudio(openContext);
    audio.setVolume(0.2);
    await audio.unlock();
    expect(gains[0]?.gain.value).toBe(0.2);
    audio.setVolume(2);
    expect(gains[0]?.gain.setTargetAtTime).toHaveBeenCalledWith(1, 0, 0.008);

    const unavailable = new GameAudio(() => {
      throw new Error("Audio unavailable");
    });
    await expect(unavailable.unlock()).resolves.toBeUndefined();
    expect(() => unavailable.handleModeChange("playing")).not.toThrow();
  });
});
