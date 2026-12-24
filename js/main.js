import { BootScene } from "./scenes/BootScene.js?v=dev3";
import { MenuScene } from "./scenes/MenuScene.js?v=dev3";
import { PlayScene } from "./scenes/PlayScene.js?v=dev3";
import { ScoreScene } from "./scenes/ScoreScene.js?v=dev3";
import { GAME } from "./config/game.js";

const config = {
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#17251e",
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: document.querySelector('#game').clientWidth || 960,
    height: document.querySelector('#game').clientHeight || 540,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  input: { activePointers: 3 },
  physics: {
    default: "arcade",
    arcade: {
      debug: false
    }
  },
  scene: [BootScene, MenuScene, PlayScene, ScoreScene]
};

window.DAISY_GAME = new Phaser.Game(config);
