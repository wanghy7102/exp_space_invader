import Phaser from "phaser";
import { GameAudio } from "../audio/GameAudio";
import { simulation } from "../config/gameplay";
import { combineUnsubscribes, EventLoop } from "../events/EventLoop";
import type { GameEventMap } from "../events/types";
import { createWorld } from "../game/createWorld";
import { GameSession } from "../game/GameSession";
import { KeyboardController } from "../input/KeyboardController";
import { GameRenderer } from "../rendering/GameRenderer";
import { PixelBursts } from "../rendering/PixelBursts";
import { connectBestScore } from "../storage/bestScore";
import { GameHud } from "../ui/GameHud";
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

/** Connect input, HUD, storage, audio, particles, and renderer to the scene loop. */
function connectAdapters(
  scene: Phaser.Scene,
  loop: EventLoop<GameEventMap>,
  session: GameSession,
  reducedMotion: boolean,
) {
  const hud = new GameHud();
  const audio = new GameAudio();
  const renderer = new GameRenderer(scene.add.graphics());
  const bursts = new PixelBursts();
  const start = () => {
    void audio.unlock();
    session.startOrResume();
  };
  const keyboard = new KeyboardController({
    start,
    pause: () => session.pause(),
    togglePause: () => (session.mode === "paused" ? start() : session.pause()),
  });
  const disconnect = combineUnsubscribes([
    keyboard.bind(window),
    hud.bind(start),
    bindPresentationControls(audio, reducedMotion),
    hud.connect(loop),
    connectBestScore(loop, () => window.localStorage),
    audio.connect(loop),
    bursts.connect(loop, reducedMotion),
    renderer.connect(loop),
    loop.on("mode-changed", () => keyboard.clear()),
    () => audio.destroy(),
  ]);
  return { keyboard, disconnect };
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
    const { keyboard, disconnect } = connectAdapters(
      this,
      loop,
      session,
      reducedMotion,
    );

    /** Advance active play or fade remaining bursts, then emit a render request. */
    const update = (_time: number, deltaMs: number) => {
      if (session.mode === "playing") {
        session.advance(deltaMs, () => keyboard.read());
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
    loop.emit({ type: "render-requested", reducedMotion });
  }
}
