import Phaser from "phaser";
import { field } from "./config/display";
import { Calibration } from "./scenes/Calibration";
new Phaser.Game({
  ...field,
  parent: "screen",
  type: Phaser.CANVAS,
  pixelArt: true,
  backgroundColor: "#080b21",
  audio: { noAudio: true },
  scene: Calibration,
});
