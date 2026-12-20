import Phaser from "phaser";
import { GameAudio } from "../audio/GameAudio";
import { simulation } from "../config/gameplay";
import { combineUnsubscribes, EventLoop } from "../events/EventLoop";
import type { GameEventMap, PlayerInput } from "../events/types";
import { createWorld } from "../game/createWorld";
import { GameSession } from "../game/GameSession";
import { KeyboardController } from "../input/KeyboardController";
import { TouchController } from "../input/TouchController";
import { GameRenderer } from "../rendering/GameRenderer";
import { PixelBursts } from "../rendering/PixelBursts";
import { connectBestScore } from "../storage/bestScore";
import { createRankingsStore } from "../storage/rankings";
import { GameHud } from "../ui/GameHud";
import { GameScreens } from "../ui/GameScreens";
import { bindPresentationControls } from "../ui/presentationControls";
import { seededRandom } from "../utils/random";

/** Create a session with repeatable randomness when a seed is provided in the URL. */
function createSession(loop: EventLoop<GameEventMap>) {
  const seed = new URLSearchParams(location.search).get("seed");
  return new GameSession(
    () => (seed === null ? Math.random : seededRandom(Number(seed))),
    loop,
  );
}

/** Bind both input sources to the session and clear their state on mode changes. */
function connectInput(
  loop: EventLoop<GameEventMap>,
  session: GameSession,
  screens: GameScreens,
  start: () => void,
) {
  /** Toggle the active session using either input adapter. */
  const togglePause = () =>
    session.mode === "paused" ? start() : session.pause();
  const keyboard = new KeyboardController({
    start: () => {
      if (screens.canStart()) start();
    },
    pause: () => session.pause(),
    togglePause,
  });
  const touch = new TouchController({ togglePause });

  /** Merge both adapters into one direction and a single fire press for the tick. */
  const readInput = (): PlayerInput => {
    const keys = keyboard.read();
    const pointers = touch.read();
    return {
      direction: Math.sign(keys.direction + pointers.direction),
      fire: keys.fire || pointers.fire,
    };
  };
  const disconnect = combineUnsubscribes([
    keyboard.bind(window),
    touch.bind(),
    loop.on("mode-changed", () => {
      keyboard.clear();
      touch.clear();
    }),
  ]);
  return { readInput, disconnect };
}

/** Connect input, HUD, storage, audio, particles, and renderer to the scene loop. */
function connectAdapters(
  scene: Phaser.Scene,
  loop: EventLoop<GameEventMap>,
  session: GameSession,
  reducedMotion: boolean,
) {
  const hud = new GameHud();
  const screens = new GameScreens(
    createRankingsStore(() => window.localStorage),
  );
  const audio = new GameAudio();
  const renderer = new GameRenderer(scene.add.graphics());
  const bursts = new PixelBursts();
  /** Unlock sound from player activation and start or resume the run. */
  const start = () => {
    void audio.unlock();
    session.startOrResume();
  };
  const input = connectInput(loop, session, screens, start);
  const disconnect = combineUnsubscribes([
    input.disconnect,
    screens.connect(loop, { start, mainMenu: () => session.returnToTitle() }),
    bindPresentationControls(audio, reducedMotion),
    hud.connect(loop),
    connectBestScore(loop, () => window.localStorage),
    audio.connect(loop),
    bursts.connect(loop, reducedMotion),
    renderer.connect(loop),
    loop.on("mode-changed", ({ mode }) => {
      if (mode === "ready")
        loop.emit({ type: "render-requested", reducedMotion });
    }),
    () => audio.destroy(),
  ]);
  return { readInput: input.readInput, disconnect };
}

export class Arcade extends Phaser.Scene {
  /** Wire the playable scene to the shared event loop and release everything on shutdown. */
  create() {
    const loop = new EventLoop<GameEventMap>();
    const world = createWorld(loop);
    const session = createSession(loop);
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const { readInput, disconnect } = connectAdapters(
      this,
      loop,
      session,
      reducedMotion,
    );

    /** Advance active play or fade remaining bursts, then emit a render request. */
    const update = (_time: number, deltaMs: number) => {
      if (session.mode === "playing") {
        session.advance(deltaMs, readInput);
        loop.emit({ type: "render-requested", reducedMotion });
      } else if (session.mode === "lost") {
        loop.emit({
          type: "effects-age",
          ticks: deltaMs / simulation.tickDurationMs,
          reducedMotion,
        });
      }
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      disconnect();
      session.dispose();
      world.dispose();
      this.events.off(Phaser.Scenes.Events.UPDATE, update);
    });
    this.events.on(Phaser.Scenes.Events.UPDATE, update);
    session.boot();
  }
}
