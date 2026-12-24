import { GAME } from "../config/game.js";
export class ScoreSystem {
  constructor() { this.score = 0; this.catches = 0; this.airCatches = 0; this.streak = 0; this.bestStreak = 0; this.level = 1; }
  get multiplier() { return Math.min(5, 1 + Math.floor(this.streak / 3)); }
  catch({air = false} = {}) {
    this.catches++; this.streak++; if (air) this.airCatches++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.level = 1 + Math.floor(this.catches / GAME.levels.levelEveryCatches);
    const points = (air ? 250 : 100) * this.multiplier;
    this.score += points; return points;
  }
  miss() { this.streak = 0; }
}
