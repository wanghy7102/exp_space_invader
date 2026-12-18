import Phaser from "phaser";
import { createRun, step } from "../systems/combat";
import { makeStars, seededRandom } from "../systems/stars";

const sprites = [
  ["...##...", "..####..", "##.ww.##", ".######.", "..#..#..", ".#....#."],
  ["#......#", "##.##.##", ".######.", "..w##w..", "..####..", "...##..."],
  ["..####..", ".######.", "##.ww.##", "#.####.#", "..#..#..", "..#..#.."],
  [
    "....ww....",
    "....##....",
    "...#bb#...",
    ".#.#bb#.#.",
    "##########",
    "##bb##bb##",
    "#...ww...#",
  ],
];
const colors = [0xff70c9, 0xffd859, 0x53defe, 0x53ffc1];

type Mode = "ready" | "paused" | "playing" | "won" | "lost";
export class Arcade extends Phaser.Scene {
  create() {
    const graphics = this.add.graphics();
    const stars = makeStars(seededRandom(42));
    const panel = document.querySelector("section")!;
    const button = document.querySelector("button")!;
    const status = document.querySelector("footer")!;
    const targets = document.querySelector("#targets")!;
    let run = createRun();
    let mode: Mode = "ready";
    let elapsed = 0;
    let fire = false;
    const held = new Set<string>();
    const seed = new URLSearchParams(location.search).get("seed");
    let random = Math.random;

    function show(next: Mode) {
      mode = next;
      held.clear();
      fire = false;
      elapsed = 0;
      panel.hidden = next === "playing";
      panel.querySelector("strong")!.textContent = {
        ready: "",
        playing: "",
        paused: "Paused",
        won: "Sector clear",
        lost: "Ship lost",
      }[next];
      button.textContent =
        next === "paused"
          ? "Resume [P]"
          : next === "ready"
            ? "Start [Enter]"
            : "Retry [Enter]";
      status.textContent = {
        ready: "Ready · Keyboard required",
        playing: "Playing · One shot at a time",
        paused: "Paused · Press P to resume",
        won: "Victory · Formation cleared",
        lost: "Lost · Press Enter to retry",
      }[next];
    }
    function start() {
      if (mode === "playing") return;
      if (mode !== "paused") {
        run = createRun();
        random = seed === null ? Math.random : seededRandom(Number(seed));
      }
      show("playing");
    }
    function pause() {
      if (mode === "playing") show("paused");
    }
    function keydown(e: KeyboardEvent) {
      if (
        ![
          "Enter",
          "Space",
          "ArrowLeft",
          "ArrowRight",
          "KeyA",
          "KeyD",
          "Escape",
          "KeyP",
        ].includes(e.code)
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Enter") start();
      else if (e.code === "KeyP" || e.code === "Escape") {
        if (mode === "paused") start();
        else pause();
      } else if (mode === "playing") {
        held.add(e.code);
        if (e.code === "Space") fire = true;
      }
    }
    function keyup(e: KeyboardEvent) {
      held.delete(e.code);
    }
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", pause);
    button.addEventListener("click", start);
    this.events.once("shutdown", () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", pause);
      button.removeEventListener("click", start);
    });
    function sprite(x: number, y: number, kind: number) {
      const rows = sprites[kind]!;
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const c = row[i];
          if (c === ".") continue;
          graphics
            .fillStyle(
              c === "w" ? 0xffffff : c === "b" ? 0x4862bb : colors[kind]!,
            )
            .fillRect(
              Math.round(x) + (i - row.length / 2) * 4,
              Math.round(y) + (j - rows.length / 2) * 4,
              4,
              4,
            );
        }
      });
    }
    function draw() {
      graphics.clear();
      for (const { x, y, speed } of stars) {
        graphics
          .fillStyle(speed === 3 ? 0x707dbd : 0x333966)
          .fillRect(
            x,
            (y + Math.floor((run.tick * speed) / 8)) % 640,
            speed,
            speed,
          );
      }
      for (let x = 4; x < 480; x += 12)
        graphics.fillStyle(0x314169).fillRect(x, 570, 6, 2);
      for (const e of run.enemies) sprite(e.x, e.y, e.kind);
      if (run.status !== "lost") sprite(run.playerX, 584, 3);
      for (const s of run.shots) {
        const color = s.friendly ? 0x60ffcf : 0xff4459;
        graphics.fillStyle(color, 0.28).fillRect(s.x - 4, s.y - 10, 8, 20);
        graphics.fillStyle(color).fillRect(s.x - 2, s.y - 7, 4, 14);
        graphics.fillStyle(0xffffff).fillRect(s.x - 1, s.y - 4, 2, 8);
      }
      const count = run.enemies.length + " LEFT";
      if (targets.textContent !== count) targets.textContent = count;
    }
    show("ready");
    draw();
    this.events.on("update", (_time: number, delta: number) => {
      if (mode !== "playing") return;
      elapsed += Math.min(delta, 100);
      while (elapsed >= 1000 / 60) {
        elapsed -= 1000 / 60;
        const direction =
          Number(held.has("KeyD") || held.has("ArrowRight")) -
          Number(held.has("KeyA") || held.has("ArrowLeft"));
        step(run, { direction, fire }, random);
        fire = false;
        if (run.status !== "playing") show(run.status);
      }
      draw();
    });
  }
}
