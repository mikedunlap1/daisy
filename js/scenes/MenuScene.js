import { DAISIES } from "../config/daisies.js";
import { PARKS } from "../config/parks.js";
import { loadSettings, saveSettings } from "../systems/StorageSystem.js";
import { getLocalPlayer, startSession } from "../data/api.js";
import { audioSystem } from "../systems/AudioSystem.js?v=dev5";
import { requestMotion, watchMotion } from "../systems/MotionCalibration.js";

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
    const defaults = { daisyId: DAISIES[0].id, parkId: PARKS[0].id, playerName: "", controlMode: "touch" };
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

    const modes=[...menu.querySelectorAll("input[name=control-mode]")];
    const instructions=document.querySelector("#mode-instructions");
    const overlay=document.querySelector("#tilt-setup"), enable=document.querySelector("#calibrate-motion"), begin=document.querySelector("#start-tilt"), fallback=document.querySelector("#fallback-touch"), status=document.querySelector("#calibration-status");
    let mode=settings.controlMode==="tilt"?"tilt":"touch", sample=null, stopWatch=null, timeout=null, generation=0, starting=false;
    const supported=Boolean(window.DeviceOrientationEvent||window.DeviceMotionEvent);
    if(!supported)mode="touch";
    const paint=()=>{for(const radio of modes){radio.checked=radio.value===mode;radio.disabled=radio.value==="tilt"&&!supported;}instructions.textContent=mode==="tilt"?"Hold your phone naturally. Tilt to steer; tap the tennis ball to pounce.":"Drag to steer, tap the tennis ball to pounce. Keyboard: arrows + Space.";};
    modes.forEach(radio=>radio.onchange=()=>{mode=radio.value;paint();});paint();
    const close=()=>{generation++;stopWatch?.();stopWatch=null;clearTimeout(timeout);overlay.hidden=true;};
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,close);
    const launch=(controlMode,calibration=null)=>{
      if(starting)return;starting=true;close();
      const nextSettings = { daisyId: selectedDaisy, parkId: selectedPark, playerName: nameInput.value.trim(), controlMode };
      saveSettings(nextSettings);
      const player = getLocalPlayer(nextSettings.playerName);
      startSession(player);
      menu.classList.remove("is-active");
      nameInput.blur();
      this.scene.start("PlayScene", { ...nextSettings, player, calibration });
    };
    start.onclick=()=>{if(mode==="touch"){launch("touch");return;}nameInput.blur();overlay.hidden=false;sample=null;begin.disabled=true;enable.disabled=false;status.textContent="Allow motion access to calibrate.";};
    enable.onclick=async()=>{
      const token=++generation;stopWatch?.();clearTimeout(timeout);sample=null;begin.disabled=true;enable.disabled=true;status.textContent="Requesting motion access…";
      let granted=false;try{granted=await requestMotion();}catch{}
      if(token!==generation)return;
      if(!granted){status.textContent="Motion access is blocked. Try again or use touch.";enable.disabled=false;return;}
      status.textContent="Hold steady — waiting for sensor data…";
      stopWatch=watchMotion(value=>{if(token!==generation)return;sample=value;begin.disabled=false;status.textContent="Ready. Hold your phone here and start.";});
      timeout=setTimeout(()=>{if(token===generation&&!sample){status.textContent="No sensor data received. Try again or use touch.";enable.disabled=false;}},2200);
    };
    begin.onclick=()=>{if(sample)launch("tilt",{...sample});};
    fallback.onclick=()=>{mode="touch";paint();launch("touch");};

  }
}
