// Progression & Persistence Manager (localStorage)

const STORAGE_KEY = 'super_rockeeter_save_v1';

class ProgressionManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          stars: parsed.stars || {}, // { stageId: 1..3 }
          endlessHighScore: parsed.endlessHighScore || 0,
          ironDomeHighScore: parsed.ironDomeHighScore || 0,
          ironDomeMaxWave: parsed.ironDomeMaxWave || 0,
          spaceOps: parsed.spaceOps || { orbital: false, landing: false }
        };
      }
    } catch (_) {}
    return {
      stars: {},
      endlessHighScore: 0,
      ironDomeHighScore: 0,
      ironDomeMaxWave: 0,
      spaceOps: { orbital: false, landing: false }
    };
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  getTotalStars() {
    return Object.values(this.data.stars).reduce((a, b) => a + b, 0);
  }

  getStageStars(stageId) {
    return this.data.stars[stageId] || 0;
  }

  recordStageWin(stageId, starsEarned) {
    const prev = this.data.stars[stageId] || 0;
    if (starsEarned > prev) {
      this.data.stars[stageId] = starsEarned;
      this.save();
    }
  }

  recordEndlessScore(score) {
    if (score > this.data.endlessHighScore) {
      this.data.endlessHighScore = score;
      this.save();
      return true;
    }
    return false;
  }

  recordIronDomeResult(score, wave) {
    let changed = false;
    let isNewRecord = false;
    if (score > this.data.ironDomeHighScore) {
      this.data.ironDomeHighScore = score;
      isNewRecord = true;
      changed = true;
    }
    if (wave > this.data.ironDomeMaxWave) {
      this.data.ironDomeMaxWave = wave;
      changed = true;
    }
    if (changed) this.save();
    return isNewRecord;
  }

  recordSpaceOpWin(missionKey) {
    if (!this.data.spaceOps[missionKey]) {
      this.data.spaceOps[missionKey] = true;
      this.save();
    }
  }

  isPartUnlocked(partDef, gameMode) {
    if (gameMode === 'sandbox' || gameMode === 'spaceops') return true;
    const req = partDef.unlockStars || 0;
    return this.getTotalStars() >= req;
  }

  isLauncherUnlocked(launcherDef, gameMode) {
    if (gameMode === 'sandbox' || gameMode === 'spaceops') return true;
    const req = launcherDef.unlockStars || 0;
    return this.getTotalStars() >= req;
  }
}

export const progression = new ProgressionManager();
