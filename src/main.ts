import { Arcade } from "./scenes/Arcade";
import "./style.css";
import Phaser from "phaser";
import { field } from "./config/display";
import { Calibration } from "./scenes/Calibration";
document.body.classList.toggle(
  "calibration",
  location.search === "?calibration",
);
new Phaser.Game({
  ...field,
  parent: "screen",
  type: Phaser.CANVAS,
  pixelArt: true,
  backgroundColor: "#080b21",
  audio: { noAudio: true },
  scene: location.search === "?calibration" ? Calibration : Arcade,
});
