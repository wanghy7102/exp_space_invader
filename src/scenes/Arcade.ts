import Phaser from "phaser";
import { GameAudio } from "../audio/GameAudio";
import type { Run } from "../entities/combat";
import { GameSession, type Mode } from "../game/GameSession";
import { KeyboardController } from "../input/KeyboardController";
import { GameRenderer } from "../rendering/GameRenderer";
import { bindPresentationControls } from "../ui/presentationControls";
import { GameHud } from "../ui/GameHud";
import { createBestScoreStore } from "../storage/bestScore";
import { seededRandom } from "../utils/random";

/** Create a session with repeatable randomness when a seed is provided in the URL. */
function createSession() {
  const seed = new URLSearchParams(location.search).get("seed");
  return new GameSession(() =>
    seed === null ? Math.random : seededRandom(Number(seed)),
  );
}

export class Arcade extends Phaser.Scene {
  /** Wire the playable scene to its input, session, renderer, and HUD. */
  create() {
    const session = createSession();
    const hud = new GameHud();
    const { renderer, start, syncAudioMode, dispose } = connectPresentation(
      this,
      session,
    );
    const updateHud = createHudUpdater(hud);
    const keyboard = new KeyboardController({
      start,
      pause: () => session.pause(),
      togglePause: () =>
        session.mode === "paused" ? start() : session.pause(),
    });

    const disconnectInput = bindInput(keyboard, hud, start);
    session.onModeChange = (mode) => {
      syncAudioMode(mode);
      keyboard.clear();
      hud.show(mode);
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      disconnectInput();
      dispose();
      this.events.off(Phaser.Scenes.Events.UPDATE, update);
    });

    /** Render the current run and record a new best before refreshing the HUD. */
    function draw() {
      renderer.render(session.run);
      updateHud(session.run);
    }
    /** Advance active play for the elapsed frame time and redraw the result. */
    function update(_time: number, deltaMs: number) {
      if (session.mode === "playing") {
        session.advance(deltaMs, () => keyboard.read());
        draw();
      } else if (session.mode === "lost" && renderer.finishEffects(deltaMs))
        draw();
    }
    this.events.on(Phaser.Scenes.Events.UPDATE, update);
    session.onModeChange(session.mode);
    draw();
  }
}

/** Route deterministic tick events to particles and audio owned by this scene. */
function connectPresentation(scene: Phaser.Scene, session: GameSession) {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const renderer = new GameRenderer(scene.add.graphics(), reducedMotion);
  const audio = new GameAudio();
  const unbindPresentation = bindPresentationControls(audio, reducedMotion);
  /** Start a fresh run or resume the current one through the same action. */
  const start = () => {
    void audio.unlock();
    if (session.mode === "ready" || session.mode === "lost") {
      audio.reset();
      renderer.resetEffects();
    }
    session.startOrResume();
  };
  session.onTick = (events) => {
    renderer.updateEffects(events);
    audio.setBonusActive(session.run.bonus !== null);
    audio.play(events);
  };

  /** Let the game-over event finish its last cue after active play ends. */
  function syncAudioMode(mode: Mode) {
    if (mode !== "lost") audio.setPlaying(mode === "playing");
  }

  /** Remove presentation listeners and release the browser audio context. */
  function dispose() {
    session.onTick = undefined;
    unbindPresentation();
    audio.destroy();
  }
  return { renderer, start, syncAudioMode, dispose };
}

/** Connect input for the scene and release both listeners at shutdown. */
function bindInput(
  keyboard: KeyboardController,
  hud: GameHud,
  start: () => void,
) {
  const unbindKeyboard = keyboard.bind(window);
  const unbindButton = hud.bind(start);
  return () => {
    unbindKeyboard();
    unbindButton();
  };
}

/** Update the HUD while reading and writing browser storage only when needed. */
function createHudUpdater(hud: GameHud) {
  const bestScore = createBestScoreStore(() => window.localStorage);
  let best = bestScore.get();
  return (run: Run) => {
    if (run.score > best) best = bestScore.record(run.score);
    hud.update(run, best);
  };
}
