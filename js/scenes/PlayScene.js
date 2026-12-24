import { DAISIES } from "../config/daisies.js";
import { PARKS } from "../config/parks.js";
import { GAME } from "../config/game.js";
import { TerrainSystem } from "../systems/TerrainSystem.js?v=dev4";
import { InputSystem } from "../systems/InputSystem.js?v=dev4";
import { ParallaxSystem } from "../systems/ParallaxSystem.js?v=dev4";
import { BallPhysicsSystem } from "../systems/BallPhysicsSystem.js?v=dev4";
import { DaisyController } from "../systems/DaisyController.js?v=dev4";
import { ThrowSystem } from "../systems/ThrowSystem.js?v=dev4";
import { CameraSystem } from "../systems/CameraSystem.js?v=dev4";
import { ScoreSystem } from "../systems/ScoreSystem.js";
import { submitScore } from "../data/api.js";
import { audioSystem } from "../systems/AudioSystem.js";

export class PlayScene extends Phaser.Scene {
  constructor() {
    super("PlayScene");
  }

  init(data) {
    this.dataFromMenu = data;
  }

  create() {
    this.park = PARKS.find((park) => park.id === this.dataFromMenu.parkId) || PARKS[0];
    this.variant = DAISIES.find((daisy) => daisy.id === this.dataFromMenu.daisyId) || DAISIES[0];
    this.physics.world.setBounds(0, 0, GAME.world.width, GAME.world.height);

    this.terrain = new TerrainSystem(this.park);
    this.parallax = new ParallaxSystem(this, this.park, GAME.world);
    if(new URLSearchParams(window.location.search).has("terrain"))this.terrain.debug(this);
    this.balls = this.physics.add.group();
    this.ballSystem = new BallPhysicsSystem(this, this.balls);
    this.daisy = new DaisyController(this, this.variant);
    this.inputSystem = new InputSystem();
    this.inputSystem.attach(this);
    this.cameraSystem = new CameraSystem(this, this.daisy);
    this.throwSystem = new ThrowSystem(this, this.ballSystem);
    this.scoreSystem = new ScoreSystem();
    this.roundMs = GAME.levels.roundSeconds * 1000;
    this.bonusMs = 0;
    this.elapsedMs = 0;
    this.lastHud = 0;
    this.isEnding = false;
    this.throwSystem.reset(this.time.now);

    this.createLighting();
    document.querySelector("#hud").classList.add("is-active");
    document.querySelector("#hud-player").textContent = this.dataFromMenu.player?.name || "Anonymous";
    this.setupPauseControls();
    document.querySelector('#pounce-toggle').classList.add('is-active');
    document.querySelector('#control-hint').classList.add('is-active');
    this.time.delayedCall(6500, () => document.querySelector('#control-hint').classList.remove('is-active'));
    audioSystem.play("gameplay");
    this.updateHud();
  }

  setupPauseControls() {
    this.isPaused = false;
    this.pauseOverlay = document.querySelector("#pause-overlay");
    this.pauseButton = document.querySelector("#pause-toggle");
    this.resumeButton = document.querySelector("#resume-game");
    this.menuButton = document.querySelector("#pause-menu");
    this.pauseButton.classList.add("is-active");
    this.pauseButton.onclick = () => this.pauseGame();
    this.resumeButton.onclick = () => this.resumeGame();
    this.menuButton.onclick = () => this.returnToMenu();
    this.onPauseKey = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (this.isPaused) this.resumeGame();
      else this.pauseGame();
    };
    this.onVisibilityChange = () => {
      if (document.hidden && !this.isPaused) this.pauseGame();
    };
    window.addEventListener("keydown", this.onPauseKey);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanupPauseControls());
  }

  pauseGame() {
    if (this.isPaused || this.isEnding) return;
    this.isPaused = true;
    this.inputSystem.resetTouch();
    this.inputSystem.keyState.clear();
    this.inputSystem.resetMotion();
    this.throwSystem.hide();
    this.pauseStartedAt = performance.now();
    document.querySelector('#pounce-toggle').classList.remove('is-active');
    this.pauseOverlay.classList.add("is-active");
    this.pauseOverlay.setAttribute("aria-hidden", "false");
    this.pauseButton.classList.remove("is-active");
    audioSystem.setGamePaused(true);
    this.scene.pause();
  }

  resumeGame() {
    if (!this.isPaused) return;
    this.isPaused = false;
    this.pauseOverlay.classList.remove("is-active");
    this.pauseOverlay.setAttribute("aria-hidden", "true");
    this.pauseButton.classList.add("is-active");
    this.scene.resume();
    this.inputSystem.resetMotion();
    document.querySelector('#pounce-toggle').classList.add('is-active');
    audioSystem.setGamePaused(false);
  }

  returnToMenu() {
    this.isPaused = false;
    this.pauseOverlay.classList.remove("is-active");
    this.pauseOverlay.setAttribute("aria-hidden", "true");
    document.querySelector("#hud").classList.remove("is-active");
    this.pauseButton.classList.remove("is-active");
    audioSystem.setGamePaused(false);
    audioSystem.stop();
    this.scene.start("MenuScene");
  }

  cleanupPauseControls() {
    document.querySelector('#pounce-toggle').classList.remove('is-active');
    document.querySelector('#control-hint').classList.remove('is-active');
    window.removeEventListener("keydown", this.onPauseKey);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    if (this.pauseButton) {
      this.pauseButton.onclick = null;
      this.pauseButton.classList.remove("is-active");
    }
    if (this.resumeButton) this.resumeButton.onclick = null;
    if (this.menuButton) this.menuButton.onclick = null;
  }

  createLighting() {
    const haze = this.add.rectangle(0, 0, GAME.world.width, GAME.world.height, this.park.ambientTint, 0.14).setOrigin(0, 0).setDepth(80);
    haze.setBlendMode(Phaser.BlendModes.SCREEN);
  }

  update(time, delta) {
    const now = this.time.now;
    this.elapsedMs += Math.min(delta, 100);
    const remaining = Math.max(0, this.roundMs + this.bonusMs - this.elapsedMs);
    if (remaining <= 0) {
      this.endRound();
      return;
    }

    const input = this.inputSystem.getVector();
    this.daisy.update(input, delta, this.inputSystem.consumeJump());
    this.ballSystem.update(delta, this.park);


    [...this.balls.getChildren()].forEach((ball) => {
      const result = this.daisy.tryCatch(ball);
      if (!result) return;
      const points = this.scoreSystem.catch(result);
      const bonus = result.air ? Math.min(2000, 12000 - this.bonusMs) : 0;
      this.bonusMs += bonus;
      this.showCatchFeedback(result.x, result.y, points, result.air, bonus);
      if (result.air) this.cameras.main.flash(110, 240, 255, 160, false);
    });

    this.cameraSystem.update(delta);
    this.throwSystem.update(now, this.balls.countActive(true), this.scoreSystem.level);
    for(const ball of this.balls.getChildren()){if(ball.active&&ball.flightData&&ball.flightData.launchTravel===undefined)ball.flightData.launchTravel=this.daisy.totalTravel;}
    this.parallax.update(this.cameras.main);
    if(!this.lastHud || this.elapsedMs-this.lastHud>90){this.lastHud=this.elapsedMs;this.updateHud(Math.max(0, this.roundMs + this.bonusMs - this.elapsedMs));}
  }

  updateHud(remaining = this.roundMs) {
    document.querySelector("#hud-score").textContent = this.scoreSystem.score;
    document.querySelector("#hud-streak").textContent = `${this.scoreSystem.streak} · ×${this.scoreSystem.multiplier}`;
    document.querySelector("#hud-time").textContent = Math.ceil(remaining / 1000);
    document.querySelector("#hud-stamina").value = this.daisy.stamina;
  }

  showCatchFeedback(x, y, points, air, bonus) {
    const ring = this.add.circle(x, y, 18, 0xbde841, 0).setStrokeStyle(5, 0xf8ffe0, 0.95).setDepth(3000);
    const label = this.add.text(x, y - 78, `${air ? "AIR CATCH! " : ""}+${points}${bonus ? " / +2s" : ""}`, {
      fontFamily: "Arial, sans-serif",
      fontSize: "27px",
      fontStyle: "900",
      color: "#ffffff",
      stroke: "#244224",
      strokeThickness: 6
    }).setOrigin(0.5).setDepth(3001);
    this.tweens.add({
      targets: ring,
      radius: 86,
      alpha: 0,
      duration: 360,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy()
    });
    this.tweens.add({
      targets: label,
      y: y - 122,
      alpha: 0,
      duration: 520,
      ease: "Cubic.easeOut",
      onComplete: () => label.destroy()
    });
  }

  endRound() {
    if (this.isEnding) return;
    this.isEnding = true;
    const payload = {
      player: this.dataFromMenu.player,
      daisyId: this.variant.id,
      parkId: this.park.id,
      score: this.scoreSystem.score,
      catches: this.scoreSystem.catches,
      airCatches: this.scoreSystem.airCatches,
      bestStreak: this.scoreSystem.bestStreak,
      endedAt: new Date().toISOString()
    };
    submitScore(payload);
    document.querySelector("#hud").classList.remove("is-active");
    this.pauseButton?.classList.remove("is-active");
    this.scene.start("ScoreScene", payload);
  }
}
