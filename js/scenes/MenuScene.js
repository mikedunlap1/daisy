import { DAISIES } from "../config/daisies.js";
import { PARKS } from "../config/parks.js";
import { loadSettings, saveSettings } from "../systems/StorageSystem.js";
import { getLocalPlayer, startSession } from "../data/api.js";
import { audioSystem } from "../systems/AudioSystem.js";

export class MenuScene extends Phaser.Scene {
  constructor() {
    super("MenuScene");
  }

  create() {
    audioSystem.stop();
    [
      { key: "park-sky", alpha: 1 },
      { key: "park-far", alpha: 0.75 },
      { key: "park-near", alpha: 1 }
    ].forEach(({ key, alpha }) => {
      this.add.image(0, 0, key)
        .setOrigin(0, 0)
        .setDisplaySize(this.scale.width, this.scale.height)
        .setScrollFactor(0)
        .setAlpha(alpha);
    });
    this.renderDom();
  }

  renderDom() {
    const defaults = { daisyId: DAISIES[0].id, parkId: PARKS[0].id, playerName: "" };
    const settings = loadSettings(defaults);
    const menu = document.querySelector("#menu-overlay");
    const score = document.querySelector("#score-overlay");
    const hud = document.querySelector("#hud");
    const nameInput = document.querySelector("#player-name");
    const start = document.querySelector("#start-game");
    menu.classList.add("is-active");
    score.classList.remove("is-active");
    hud.classList.remove("is-active");
    document.querySelector("#pause-overlay").classList.remove("is-active");
    document.querySelector("#pause-toggle").classList.remove("is-active");
    nameInput.value = settings.playerName || "";

    const selectedDaisy = DAISIES[0].id;
    const selectedPark = PARKS.some((park) => park.id === settings.parkId) ? settings.parkId : PARKS[0].id;
    menu.dataset.daisy=selectedDaisy;

    start.onclick = async () => {
      const nextSettings = { daisyId: selectedDaisy, parkId: selectedPark, playerName: nameInput.value.trim() };
      saveSettings(nextSettings);
      const player = getLocalPlayer(nextSettings.playerName);
      startSession(player);
      menu.classList.remove("is-active");
      nameInput.blur();
      this.scene.start("PlayScene", { ...nextSettings, player });
    };

  }
}
