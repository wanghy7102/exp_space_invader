import Phaser from "phaser";
import { GameSession } from "../game/GameSession";
import { KeyboardController } from "../input/KeyboardController";
import { GameRenderer } from "../rendering/GameRenderer";
import { GameHud } from "../ui/GameHud";
import { createBestScoreStore } from "../storage/bestScore";
import { seededRandom } from "../utils/random";

function createSession() {
  const seed = new URLSearchParams(location.search).get("seed");
  return new GameSession(() =>
    seed === null ? Math.random : seededRandom(Number(seed)),
  );
}

export class Arcade extends Phaser.Scene {
  create() {
    const session = createSession();
    const hud = new GameHud();
    const bestScore = createBestScoreStore(() => window.localStorage);
    const renderer = new GameRenderer(this.add.graphics());
    let best = bestScore.get();
    const start = () => session.startOrResume();
    const keyboard = new KeyboardController({
      start,
      pause: () => session.pause(),
      togglePause: () =>
        session.mode === "paused" ? start() : session.pause(),
    });

    const unbindKeyboard = keyboard.bind(window);
    const unbindButton = hud.bind(start);
    session.onModeChange = (mode) => {
      keyboard.clear();
      hud.show(mode);
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unbindKeyboard();
      unbindButton();
      this.events.off(Phaser.Scenes.Events.UPDATE, update);
    });

    function draw() {
      renderer.render(session.run);
      if (session.run.score > best) best = bestScore.record(session.run.score);
      hud.update(session.run, best);
    }
    function update(_time: number, deltaMs: number) {
      if (session.mode !== "playing") return;
      session.advance(deltaMs, () => keyboard.read());
      draw();
    }
    this.events.on(Phaser.Scenes.Events.UPDATE, update);
    hud.show(session.mode);
    draw();
  }
}
