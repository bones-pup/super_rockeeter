import { EngineRenderer } from '../engine/Renderer.js';
import { ParticleSystem } from '../engine/Particles.js';
import { BlueprintEditor } from './BlueprintEditor.js';
import { Rocket } from './Rocket.js';
import { DefenderBattery, AAGunBattery } from './Defender.js';
import { TargetStation } from './Target.js';
import { STAGES } from './Constants.js';
import { UIManager } from '../ui/UI.js';
import { sound } from '../engine/Sound.js';
import { terrain } from './Terrain.js';

export const GAME_STATE = {
  SELECT_STAGE: 'SELECT_STAGE',
  BUILD_STAGE: 'BUILD_STAGE',
  PLAYING: 'PLAYING',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY'
};

export class Game {
  constructor(canvas, uiContainer) {
    this.canvas = canvas;
    this.uiContainer = uiContainer;

    // Core Systems
    this.renderer = new EngineRenderer(this.canvas);
    this.particles = new ParticleSystem(this.renderer.scene);
    this.rocket = new Rocket(this.renderer.scene, this.particles);

    // Entities
    this.defenders = [];
    this.target = null;
    this.currentStage = STAGES[0];

    // State
    this.state = GAME_STATE.SELECT_STAGE;
    this.lastTime = performance.now();
    this.hitstopTimer = 0;
    this.pendingResult = null;

    // Input Tracking
    this.inputState = {
      left: false,
      right: false,
      boost: false
    };

    // UI Manager
    this.ui = new UIManager(this.uiContainer, (action, payload) => this.handleUIAction(action, payload));

    // Interactive SFS Blueprint Grid Editor
    this.editor = new BlueprintEditor(this.renderer, this.particles, (stats, items) => {
      this.ui.updateBuildTelemetry(stats, items.length);
    });

    this.setupInputs();
    this.enterSelectStage();

    requestAnimationFrame((t) => this.loop(t));
  }

  setupInputs() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      const key = e.key ? e.key.toLowerCase() : '';

      if (code === 'KeyA' || key === 'a' || code === 'ArrowLeft') {
        this.inputState.left = true;
      }
      if (code === 'KeyD' || key === 'd' || code === 'ArrowRight') {
        this.inputState.right = true;
      }
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp' || key === ' ') {
        if (this.state === GAME_STATE.PLAYING) {
          e.preventDefault();
          sound.init();
          this.inputState.boost = true;
        }
      }
      if ((code === 'KeyE' || key === 'e') && !e.repeat) {
        if (this.state === GAME_STATE.PLAYING) {
          this.triggerDetach();
        }
      }
    }, { passive: false });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      const key = e.key ? e.key.toLowerCase() : '';

      if (code === 'KeyA' || key === 'a' || code === 'ArrowLeft') {
        this.inputState.left = false;
      }
      if (code === 'KeyD' || key === 'd' || code === 'ArrowRight') {
        this.inputState.right = false;
      }
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp' || key === ' ') {
        this.inputState.boost = false;
      }
    });

    window.addEventListener('blur', () => {
      this.resetInputs();
    });
  }

  resetInputs() {
    this.inputState.left = false;
    this.inputState.right = false;
    this.inputState.boost = false;
    sound.stopThrust();
  }

  handleUIAction(action, payload) {
    if (action === 'selectStage') {
      this.currentStage = payload;
      this.enterBuildStage();
    } else if (action === 'startDragNew') {
      this.editor.startDragNew(payload.partId, payload.clientX, payload.clientY);
    } else if (action === 'toggleSymmetry') {
      this.editor.setSymmetry(payload);
    } else if (action === 'clearGrid') {
      this.editor.clearAll();
    } else if (action === 'loadPreset') {
      this.editor.loadPreset(payload);
    } else if (action === 'setBoost') {
      if (payload) sound.init();
      this.inputState.boost = payload;
    } else if (action === 'setLeft') {
      this.inputState.left = payload;
    } else if (action === 'setRight') {
      this.inputState.right = payload;
    } else if (action === 'detach') {
      this.triggerDetach();
    } else if (action === 'launch' || action === 'retryLaunch') {
      this.startFlight();
    } else if (action === 'backToSelect') {
      this.enterSelectStage();
    } else if (action === 'abort' || action === 'backToBuild') {
      this.enterBuildStage();
    } else if (action === 'nextStage') {
      const nextIdx = STAGES.findIndex(s => s.id === this.currentStage.id) + 1;
      if (nextIdx < STAGES.length) {
        this.currentStage = STAGES[nextIdx];
        this.enterBuildStage();
      } else {
        this.enterSelectStage();
      }
    }
  }

  enterSelectStage() {
    this.state = GAME_STATE.SELECT_STAGE;
    this.resetInputs();
    this.clearLevelEntities();
    this.editor.setActive(false);
    this.renderer.setBlueprintMode(false);
    terrain.configure(1, [], 3200, true);
    this.renderer.rebuildTerrainMesh(terrain, 3200);
    this.rocket.mesh.visible = false;
    this.renderer.setTargetZoom(1.0);
    this.renderer.setCameraTarget(0, 180);
    this.ui.showScreen('select');
  }

  enterBuildStage() {
    this.state = GAME_STATE.BUILD_STAGE;
    this.resetInputs();
    this.clearLevelEntities();
    this.rocket.mesh.visible = false;
    this.renderer.setBlueprintMode(true);
    terrain.configure(this.currentStage.id, [], this.currentStage.targetDistance, this.currentStage.targetType !== 'satellite');
    this.renderer.rebuildTerrainMesh(terrain, this.currentStage.targetDistance);
    this.editor.setActive(true);
    this.ui.updateBuildTelemetry(this.editor.getStats(), this.editor.items.length);
    this.renderer.setTargetZoom(1.0);
    this.renderer.setCameraTarget(0, 200);
    this.renderer.camera.position.set(0, 200, 100);
    this.ui.showScreen('build');
  }

  startFlight() {
    const stats = this.editor.getStats();
    if (!stats.valid) return;

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }

    this.state = GAME_STATE.PLAYING;
    this.resetInputs();
    this.clearLevelEntities();
    this.editor.setActive(false);
    this.renderer.setBlueprintMode(false);

    // 1. Compute Defender X positions along the sector & generate varied terrain with flat pads!
    const count = this.currentStage.defenderCount;
    const distStep = (this.currentStage.targetDistance - 650) / (count + 1);
    const defenderXs = [];
    for (let i = 0; i < count; i++) {
      defenderXs.push(650 + (i + 1) * distStep);
    }

    const isGroundTarget = this.currentStage.targetType !== 'satellite';
    terrain.configure(this.currentStage.id, defenderXs, this.currentStage.targetDistance, isGroundTarget);
    this.renderer.rebuildTerrainMesh(terrain, this.currentStage.targetDistance);

    // 2. Assemble playable rocket from exact blueprint grid items
    this.rocket.assembleFromBlueprint(this.editor.getBlueprint());
    this.rocket.reset(0);

    this.renderer.camera.position.set(100, 200, 100);
    this.renderer.setCameraTarget(100, 200);

    // 3. Setup Target at terrain height (or high orbital altitude for Satellite)
    const targetGroundY = terrain.getHeight(this.currentStage.targetDistance);
    const targetSpawnY = isGroundTarget ? targetGroundY : (targetGroundY + this.currentStage.targetY);
    this.target = new TargetStation(
      this.renderer.scene,
      this.particles,
      this.currentStage.targetDistance,
      targetSpawnY,
      this.currentStage.targetType || 'radar'
    );

    // 4. Setup alternating SAM Missile Batteries & AA Flak Gun Turrets on terrain ridges!
    defenderXs.forEach((defX, idx) => {
      const defY = terrain.getHeight(defX);
      const isAAGun = idx % 2 === 0;
      const defender = isAAGun
        ? new AAGunBattery(
            this.renderer.scene,
            this.particles,
            defX,
            defY,
            this.currentStage.defenderFirerate,
            520 + this.currentStage.id * 25
          )
        : new DefenderBattery(
            this.renderer.scene,
            this.particles,
            defX,
            defY,
            this.currentStage.defenderFirerate,
            this.currentStage.missileSpeed
          );
      this.defenders.push(defender);
    });

    this.ui.showScreen('hud');
  }

  clearLevelEntities() {
    this.pendingResult = null;
    if (this.target) {
      this.target.remove();
      this.target = null;
    }
    for (const d of this.defenders) {
      d.destroy();
    }
    this.defenders = [];
    this.particles.clear();
  }

  loop(currentTime) {
    const dt = Math.min((currentTime - this.lastTime) / 1000, 0.05);
    this.lastTime = currentTime;

    // Hitstop impact freeze frame
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render();
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    if (this.state === GAME_STATE.BUILD_STAGE) {
      this.editor.update(dt);
    }

    if (this.state === GAME_STATE.PLAYING) {
      // 1. Rocket physics
      this.rocket.update(dt, this.inputState, this.currentStage.wind);

      // Cloud Piercing Wake: drag realistic swirling mist behind rocket when flying through clouds!
      const rocketSpeed = Math.hypot(this.rocket.vx, this.rocket.vy);
      if (!this.rocket.isDestroyed && rocketSpeed > 90 && this.renderer.isPointInCloud(this.rocket.x, this.rocket.y)) {
        if (Math.random() < 0.7) {
          this.particles.emitCloudWake(this.rocket.x, this.rocket.y, this.rocket.vx, this.rocket.vy);
        }
      }

      // Subtle engine rumble micro-shake
      if (this.rocket.isThrusting) {
        const agl = this.rocket.y - terrain.getHeight(this.rocket.x);
        const nearPadBoost = agl < 140 ? 0.55 : 0.18;
        this.renderer.addShake(nearPadBoost * this.rocket.throttle);
      }

      // 2. Defenders & interceptor missiles / AA flak shells
      let activeMissilesCount = 0;
      for (const def of this.defenders) {
        def.update(dt, this.rocket);
        // Only trigger SAM lock-on warning banner for homing missiles (not flak shells)
        if (def instanceof DefenderBattery) {
          activeMissilesCount += def.activeMissiles.length;
        }

        for (const m of def.activeMissiles) {
          if (m.isDead) continue;

          if (!this.rocket.isDestroyed) {
            const dist = Math.hypot(m.x - this.rocket.x, m.y - this.rocket.y);
            if (dist < (m.hitRadius + this.rocket.hitRadius)) {
              m.destroy(true);
              this.rocket.destroy();
              this.handleRocketDetonation('Intercepted by enemy air defense.');
              continue;
            }
          }

          for (const ds of this.rocket.detachedStages) {
            if (ds.isDead) continue;
            const dDist = Math.hypot(m.x - ds.x, m.y - ds.y);
            if (dDist < (m.hitRadius + ds.hitRadius)) {
              m.destroy(false);
              ds.isDead = true;
              sound.playExplosion();
              this.particles.emitExplosion(m.x, m.y, 75, 290, true);
              this.destroyDefendersInRadius(m.x, m.y, 140);
              this.renderer.addShake(6);
              break;
            }
          }
        }

        // Check Direct Impact with Defender Battery (by Player Rocket OR Detached Stage!)
        if (!def.isDestroyed) {
          if (!this.rocket.isDestroyed) {
            const rDist = Math.hypot(this.rocket.x - def.x, this.rocket.y - (def.y + 45));
            if (rDist < (def.hitRadius + this.rocket.hitRadius)) {
              def.explode();
              this.rocket.destroy();
              this.handleRocketDetonation('Rocket collided with enemy air defense battery.');
            }
          }
          for (const ds of this.rocket.detachedStages) {
            if (ds.isDead) continue;
            const dsDist = Math.hypot(ds.x - def.x, ds.y - (def.y + 45));
            if (dsDist < (def.hitRadius + ds.hitRadius)) {
              ds.isDead = true;
              def.explode();
              this.renderer.addShake(8);
              break;
            }
          }
        }
      }

      // 3. Target collision (Player Rocket OR Detached Stage!)
      if (this.target) {
        this.target.update(dt);
        let targetHit = this.target.checkCollision(this.rocket);

        if (!targetHit && !this.target.isDestroyed) {
          for (const ds of this.rocket.detachedStages) {
            if (ds.isDead) continue;
            const tDist = Math.hypot(ds.x - this.target.targetCenter.x, ds.y - this.target.targetCenter.y);
            if (tDist < (this.target.hitRadius + ds.hitRadius)) {
              ds.isDead = true;
              targetHit = true;
              break;
            }
          }
        }

        if (targetHit) {
          const isNuke = this.rocket.hasNuke;
          this.target.destroy();
          if (!this.rocket.isDestroyed && this.target.checkCollision(this.rocket)) {
            this.rocket.destroy();
          }
          if (isNuke) {
            this.destroyDefendersInRadius(this.rocket.x, this.rocket.y, 1150);
            this.renderer.setTargetZoom(0.24);
            this.renderer.setCameraTarget(this.rocket.x, Math.max(580, this.rocket.y + 420));
            this.triggerNukeJuice();
            this.victory(4000);
          } else {
            this.destroyDefendersInRadius(this.target.targetCenter.x, this.target.targetCenter.y, 180);
            this.triggerImpactJuice(14, 'rgba(255, 240, 180, 0.72)', 0.55, 40);
            this.victory(1200);
          }
        }
      }

      // 4. Crash / stranded check against varied terrain
      const surfaceY = terrain.getHeight(this.rocket.x);
      const padY = surfaceY + (Math.abs(this.rocket.x) < 60 ? 14 : 0) + this.rocket.bottomOffset;
      if (this.rocket.isDestroyed && this.state === GAME_STATE.PLAYING) {
        this.handleRocketDetonation('Rocket crashed on impact.');
      } else if (
        this.rocket.hasLaunched &&
        this.rocket.fuel <= 0 &&
        Math.hypot(this.rocket.vx, this.rocket.vy) < 12 &&
        this.rocket.y <= padY + 4
      ) {
        this.gameOver('Fuel depleted before reaching the target.');
      }

      // 5. Dynamic velocity look-ahead camera & speed-based zoom (only while actively playing, never overwrite Nuke zoom-out!)
      if (this.state === GAME_STATE.PLAYING) {
        const speed = Math.hypot(this.rocket.vx, this.rocket.vy);
        const lookAheadX = Math.max(-180, Math.min(260, this.rocket.vx * 0.42));
        const lookAheadY = Math.max(-80, Math.min(180, this.rocket.vy * 0.3));
        this.renderer.setCameraTarget(
          this.rocket.x + 110 + lookAheadX,
          Math.max(200, this.rocket.y + 50 + lookAheadY)
        );

        const zoomOut = Math.min(0.32, (speed / 1600) + Math.max(0, (this.rocket.y - 220) / 3000));
        this.renderer.setTargetZoom(1.0 - zoomOut);
      }

      // 6. HUD update
      this.ui.updateHUD(
        this.rocket,
        this.target || { x: this.currentStage.targetDistance, y: 0 },
        this.currentStage,
        activeMissilesCount
      );
    }

    this.particles.update(dt);
    this.renderer.updateCamera(dt);
    this.renderer.render();

    // Wait until explosion FX (fireballs, shockwaves, debris & smoke) finish before showing Mission Accomplished / Failed!
    if (this.pendingResult) {
      this.pendingResult.elapsed += dt;
      const doneFX = !this.particles.hasActiveExplosionFX();
      if (
        (this.pendingResult.elapsed >= this.pendingResult.minWait && doneFX) ||
        this.pendingResult.elapsed >= this.pendingResult.maxWait
      ) {
        const res = this.pendingResult;
        this.pendingResult = null;
        this.ui.showResultModal(res.isWin, this.currentStage, res.reason);
      }
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  triggerDetach() {
    if (this.state !== GAME_STATE.PLAYING) return;
    const detached = this.rocket.detachStage();
    if (detached) {
      this.renderer.addShake(3.5);
    }
  }

  destroyDefendersInRadius(bx, by, radius) {
    for (const def of this.defenders) {
      if (def.isDestroyed) continue;
      const dist = Math.hypot(def.x - bx, (def.y + 45) - by);
      if (dist <= radius + def.hitRadius) {
        def.explode();
      }
    }
  }

  // Handle nuclear splash damage when a Thermonuclear Warhead detonates!
  handleRocketDetonation(failReason) {
    if (this.rocket.hasNuke) {
      this.renderer.setTargetZoom(0.24);
      this.renderer.setCameraTarget(this.rocket.x, Math.max(580, this.rocket.y + 420));
      this.triggerNukeJuice();
      // Vaporize all Defenders within colossal 1150px nuclear blast wave!
      this.destroyDefendersInRadius(this.rocket.x, this.rocket.y, 1150);

      // Nuke massive 820px splash radius wipes out Target even on near-miss!
      if (this.target && !this.target.isDestroyed) {
        const distToTarget = Math.hypot(
          this.rocket.x - this.target.targetCenter.x,
          this.rocket.y - this.target.targetCenter.y
        );
        if (distToTarget < 820) {
          this.target.destroy();
          this.victory(3600);
          return;
        }
      }
      this.gameOver('Thermonuclear warhead detonated before reaching target.', 3600);
    } else {
      this.destroyDefendersInRadius(this.rocket.x, this.rocket.y, 150 + this.rocket.blastBonus);
      this.triggerImpactJuice(11, 'rgba(255, 130, 60, 0.55)', 0.5, 20);
      this.gameOver(failReason, 1200);
    }
  }

  triggerNukeJuice() {
    this.hitstopTimer = 0.12;
    // Heavy prolonged seismic ground rumble for nuclear shockwave!
    this.renderer.addShake(52, 58, 1.35);
    this.ui.triggerFlash('rgba(255, 255, 255, 1.0)', 2.1, 280);
  }

  triggerImpactJuice(shakeAmount, flashColor, flashDuration = 0.5, flashHoldMs = 0) {
    this.hitstopTimer = 0.08;
    this.renderer.addShake(shakeAmount, 16, 7.5);
    this.ui.triggerFlash(flashColor, flashDuration, flashHoldMs);
  }

  victory() {
    this.state = GAME_STATE.VICTORY;
    this.resetInputs();
    this.pendingResult = {
      isWin: true,
      reason: '',
      minWait: 1.5,
      maxWait: this.rocket.hasNuke ? 9.5 : 5.5,
      elapsed: 0
    };
  }

  gameOver(reason) {
    this.state = GAME_STATE.GAME_OVER;
    this.resetInputs();
    this.pendingResult = {
      isWin: false,
      reason,
      minWait: 1.4,
      maxWait: this.rocket.hasNuke ? 9.5 : 5.5,
      elapsed: 0
    };
  }
}
