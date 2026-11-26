import { EngineRenderer } from '../engine/Renderer.js';
import { ParticleSystem } from '../engine/Particles.js';
import { BlueprintEditor } from './BlueprintEditor.js';
import { Rocket } from './Rocket.js';
import { LaunchPlatform } from './Launcher.js';
import { DefenderBattery, AAGunBattery } from './Defender.js';
import { TargetStation } from './Target.js';
import { STAGES, getLauncherDef, getPartDef } from './Constants.js';
import { UIManager } from '../ui/UI.js';
import { sound } from '../engine/Sound.js';
import { terrain } from './Terrain.js';
import { progression } from './Progression.js';
import { WorldEntityManager } from './WorldEntities.js';
import { MirvWarhead, SalvoRocket, TrajectoryPreview } from './Ordnance.js';
import { IronDomeMode } from './IronDomeMode.js';

export const GAME_STATE = {
  SELECT_STAGE: 'SELECT_STAGE',
  BUILD_STAGE: 'BUILD_STAGE',
  PLAYING: 'PLAYING',
  IRON_DOME: 'IRON_DOME',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY'
};

export class Game {
  constructor(canvas, uiContainer) {
    this.canvas = canvas;
    this.uiContainer = uiContainer;

    this.renderer = new EngineRenderer(this.canvas);
    this.particles = new ParticleSystem(this.renderer.scene);
    this.launcher = new LaunchPlatform(this.renderer.scene, this.particles);
    this.rocket = new Rocket(this.renderer.scene, this.particles);
    this.worldEntities = new WorldEntityManager(this.renderer.scene, this.particles);
    this.trajectoryPreview = new TrajectoryPreview(this.renderer.scene);
    this.ironDome = new IronDomeMode(this.renderer, this.particles);

    this.mirvWarheads = [];
    this.salvoRockets = [];
    this.salvoQueue = [];
    this.spaceOpType = null; // 'orbital' | 'landing' | null

    this.defenders = [];
    this.targets = [];
    this.currentStage = STAGES[0];
    this.gameMode = 'campaign'; // 'campaign' | 'sandbox' | 'endless'
    this.sandboxNight = false;

    // Endless Strike state
    this.endlessScore = 0;
    this.endlessWave = 1;
    this.endlessNextX = 2400;

    this.state = GAME_STATE.SELECT_STAGE;
    this.lastTime = performance.now();
    this.hitstopTimer = 0;
    this.pendingResult = null;
    this.lastBuildCost = 0;

    this.inputState = {
      left: false,
      right: false,
      boost: false
    };

    this.ui = new UIManager(this.uiContainer, (action, payload) => this.handleUIAction(action, payload));

    this.editor = new BlueprintEditor(this.renderer, this.particles, (stats, items) => {
      this.refreshBuildTelemetry(stats, items.length);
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
      if ((code === 'KeyF' || key === 'f') && !e.repeat) {
        if (this.state === GAME_STATE.PLAYING) {
          this.triggerFlare();
        }
      }
      if ((code === 'KeyC' || key === 'c') && !e.repeat) {
        if (this.state === GAME_STATE.PLAYING) {
          this.triggerMirvSplit();
        }
      }
    }, { passive: false });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      const key = e.key ? e.key.toLowerCase() : '';

      if (code === 'KeyA' || key === 'a' || code === 'ArrowLeft') this.inputState.left = false;
      if (code === 'KeyD' || key === 'd' || code === 'ArrowRight') this.inputState.right = false;
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp' || key === ' ') this.inputState.boost = false;
    });

    window.addEventListener('blur', () => this.resetInputs());

    // Click / tap anywhere in the sky during Iron Dome Mode to fire Tamir Interceptors!
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== GAME_STATE.IRON_DOME) return;
      sound.init();
      const rect = this.canvas.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const cam = this.renderer.camera;
      const wx = cam.position.x + ndcX * ((cam.right - cam.left) / (2 * cam.zoom));
      const wy = cam.position.y + ndcY * ((cam.top - cam.bottom) / (2 * cam.zoom));
      this.ironDome.fireAtWorldPos(wx, wy);
    });
  }

  resetInputs() {
    this.inputState.left = false;
    this.inputState.right = false;
    this.inputState.boost = false;
    sound.stopThrust();
  }

  getActiveBudget() {
    if (this.gameMode === 'sandbox' || this.gameMode === 'spaceops') return Infinity;
    if (this.gameMode === 'endless') return 1400;
    return this.currentStage.budget || 1000;
  }

  refreshBuildTelemetry(stats = this.editor.getStats(), itemCount = this.editor.items.length) {
    const launcherCost = this.launcher.def.cost || 0;
    const totalCost = stats.cost + launcherCost;
    const budget = this.getActiveBudget();
    this.lastBuildCost = totalCost;
    this.ui.updateBuildTelemetry(stats, itemCount, totalCost, budget, this.gameMode);
  }

  handleUIAction(action, payload) {
    if (action === 'setMode') {
      this.gameMode = payload;
      this.ui.renderSelectScreen(this.gameMode);
    } else if (action === 'toggleSandboxNight') {
      this.sandboxNight = payload;
      this.renderer.setTimeOfDay(this.sandboxNight ? 'night' : 'day');
    } else if (action === 'selectStage') {
      this.currentStage = payload;
      // Ensure launcher is unlocked in campaign mode
      if (!progression.isLauncherUnlocked(this.launcher.def, this.gameMode)) {
        this.launcher.setType('pad');
      }
      this.enterBuildStage();
    } else if (action === 'startEndless') {
      this.gameMode = 'endless';
      this.spaceOpType = null;
      this.currentStage = {
        id: 99,
        name: 'Endless Strike Operations',
        targetLabel: 'Endless Target',
        budget: 1400,
        timeOfDay: 'day',
        targetDistance: 2600,
        targets: [{ type: 'building', x: 2600, yOffset: 0 }],
        defenderCount: 3,
        defenderFirerate: 2.8,
        missileSpeed: 225,
        wind: 0
      };
      this.enterBuildStage();
    } else if (action === 'startIronDome') {
      this.startIronDome();
    } else if (action === 'startSpaceOp') {
      this.gameMode = 'spaceops';
      this.spaceOpType = payload; // 'orbital' | 'landing'
      this.launcher.setType('pad');
      if (payload === 'orbital') {
        this.currentStage = {
          id: 101,
          name: 'Space Ops: Orbital Satellite Launch',
          targetLabel: 'ORBIT (2600m ALT)',
          budget: 9999,
          timeOfDay: 'day',
          targetDistance: 2600,
          targets: [],
          defenderCount: 0,
          defenderFirerate: 5,
          missileSpeed: 200,
          wind: 0
        };
        this.enterBuildStage();
      } else {
        this.currentStage = {
          id: 102,
          name: 'Space Ops: Propulsive Booster Landing',
          targetLabel: 'LANDING PAD (0m)',
          budget: 9999,
          timeOfDay: 'day',
          targetDistance: 0,
          targets: [],
          defenderCount: 0,
          defenderFirerate: 5,
          missileSpeed: 200,
          wind: 8
        };
        this.editor.loadPreset('basic');
        this.startFlight();
      }
    } else if (action === 'startDragNew') {
      this.editor.startDragNew(payload.partId, payload.clientX, payload.clientY);
    } else if (action === 'toggleSymmetry') {
      this.editor.setSymmetry(payload);
    } else if (action === 'clearGrid') {
      this.editor.clearAll();
    } else if (action === 'loadPreset') {
      this.editor.loadPreset(payload);
      this.sanitizeBlueprintForMode();
    } else if (action === 'selectLauncher') {
      const lDef = getLauncherDef(payload);
      if (progression.isLauncherUnlocked(lDef, this.gameMode)) {
        this.launcher.setType(payload);
        this.refreshBuildTelemetry();
      }
    } else if (action === 'setBoost') {
      if (payload) sound.init();
      this.inputState.boost = payload;
    } else if (action === 'setLeft') {
      this.inputState.left = payload;
    } else if (action === 'setRight') {
      this.inputState.right = payload;
    } else if (action === 'detach') {
      this.triggerDetach();
    } else if (action === 'flare') {
      this.triggerFlare();
    } else if (action === 'mirvSplit') {
      this.triggerMirvSplit();
    } else if (action === 'launch' || action === 'retryLaunch') {
      if (this.gameMode === 'irondome') {
        this.startIronDome();
      } else {
        this.startFlight();
      }
    } else if (action === 'backToSelect') {
      this.enterSelectStage();
    } else if (action === 'abort' || action === 'backToBuild') {
      if (this.gameMode === 'irondome' || this.spaceOpType === 'landing') {
        this.enterSelectStage();
      } else {
        this.enterBuildStage();
      }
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
    this.launcher.setVisible(true);
    this.renderer.setTimeOfDay('day');
    this.renderer.setBlueprintMode(false);
    terrain.configure(1, [], 3200, true);
    this.renderer.rebuildTerrainMesh(terrain, 0);
    this.rocket.mesh.visible = false;
    this.renderer.setTargetZoom(1.0);
    this.renderer.setCameraTarget(0, 180);
    this.ui.renderSelectScreen(this.gameMode);
    this.ui.showScreen('select');
  }

  sanitizeBlueprintForMode() {
    if (this.gameMode === 'sandbox') return;
    const before = this.editor.items.length;
    this.editor.items = this.editor.items.filter(item =>
      progression.isPartUnlocked(getPartDef(item.partId), this.gameMode)
    );
    if (this.editor.items.length !== before) {
      if (this.editor.items.length === 0) {
        this.editor.loadPreset('basic');
      } else {
        this.editor.rebuildMeshes();
        this.editor.notifyChange();
      }
    }
  }

  enterBuildStage() {
    this.state = GAME_STATE.BUILD_STAGE;
    this.resetInputs();
    this.clearLevelEntities();
    this.rocket.mesh.visible = false;
    this.launcher.setVisible(false);
    this.renderer.setBlueprintMode(true);
    terrain.configure(this.currentStage.id, [], this.currentStage.targetDistance, true);
    this.renderer.rebuildTerrainMesh(terrain, 0);
    this.editor.setActive(true);
    this.sanitizeBlueprintForMode();
    this.ui.renderBuildScreen(this.gameMode, this.launcher.def.id, this.sandboxNight);
    this.refreshBuildTelemetry();
    this.renderer.setTargetZoom(1.0);
    this.renderer.setCameraTarget(0, 200);
    this.renderer.camera.position.set(0, 200, 100);
    this.ui.showScreen('build');
  }

  startFlight() {
    const stats = this.editor.getStats();
    const totalCost = stats.cost + (this.launcher.def.cost || 0);
    if (!stats.valid || totalCost > this.getActiveBudget()) return;

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }

    this.state = GAME_STATE.PLAYING;
    this.resetInputs();
    this.clearLevelEntities();
    this.editor.setActive(false);
    this.launcher.setVisible(true);
    this.launcher.setAimAngle(this.launcher.def.defaultAngle);
    this.renderer.setBlueprintMode(false);

    const isNight = this.gameMode === 'sandbox'
      ? this.sandboxNight
      : (this.currentStage.timeOfDay === 'night');
    this.renderer.setTimeOfDay(isNight ? 'night' : 'day');

    // Reset Endless tracking
    this.endlessScore = 0;
    this.endlessWave = 1;
    this.endlessNextX = 2600;

    // 1. Setup Defenders & Terrain Plateaus
    const stageTargets = this.currentStage.targets || [{ type: 'radar', x: this.currentStage.targetDistance, yOffset: 0 }];
    const maxTargetX = Math.max(...stageTargets.map(t => t.x));
    const count = this.currentStage.defenderCount;
    const distStep = (maxTargetX - 650) / (count + 1);
    const defenderXs = [];
    for (let i = 0; i < count; i++) {
      defenderXs.push(650 + (i + 1) * distStep);
    }

    const groundTarget = stageTargets.find(t => t.type !== 'satellite');
    terrain.configure(this.currentStage.id, defenderXs, groundTarget ? groundTarget.x : maxTargetX, !!groundTarget);
    this.renderer.rebuildTerrainMesh(terrain, 0);

    // 2. Assemble Rocket & mount on chosen Launch Platform (or airborne drop for Space Ops Landing!)
    this.rocket.assembleFromBlueprint(this.editor.getBlueprint());
    if (this.gameMode === 'spaceops' && this.spaceOpType === 'landing') {
      this.rocket.startAirborneDrop(-220, 1220, 44, -125, -0.16);
      this.renderer.camera.position.set(-160, 1080, 100);
      this.renderer.setCameraTarget(-160, 1080);
      this.renderer.setTargetZoom(0.85);
    } else {
      this.rocket.reset(0, this.launcher);
      this.renderer.camera.position.set(100, 200, 100);
      this.renderer.setCameraTarget(100, 200);
      this.renderer.setTargetZoom(1.0);
    }

    // 3. Spawn Target(s) (Static Facilities OR Moving Armored Convoy!)
    for (const tCfg of stageTargets) {
      if (tCfg.type === 'convoy') {
        const tank = this.worldEntities.spawnConvoyTarget(
          tCfg.x,
          tCfg.minX ?? (tCfg.x - 500),
          tCfg.maxX ?? (tCfg.x + 500),
          isNight
        );
        this.targets.push(tank);
      } else {
        const gx = tCfg.x;
        const gy = tCfg.type === 'satellite' ? (terrain.getHeight(gx) + tCfg.yOffset) : terrain.getHeight(gx);
        this.targets.push(new TargetStation(this.renderer.scene, this.particles, gx, gy, tCfg.type));
      }
    }

    // 4. Spawn alternating AA Flak Guns & SAM Missile Batteries
    defenderXs.forEach((defX, idx) => {
      const defY = terrain.getHeight(defX);
      const isAAGun = idx % 2 === 0;
      const defender = isAAGun
        ? new AAGunBattery(this.renderer.scene, this.particles, defX, defY, this.currentStage.defenderFirerate, 520 + this.currentStage.id * 22, isNight)
        : new DefenderBattery(this.renderer.scene, this.particles, defX, defY, this.currentStage.defenderFirerate, this.currentStage.missileSpeed, isNight);
      this.defenders.push(defender);
    });

    // 5. Populate Living World (Friendly Launch Crew, Enemy Tanks, Trucks, Jeeps, Infantry!)
    if (this.gameMode !== 'spaceops') {
      this.worldEntities.populateSector(this.currentStage, defenderXs, isNight);
    }

    this.ui.showScreen('hud');
  }

  startIronDome() {
    this.gameMode = 'irondome';
    this.spaceOpType = null;
    this.state = GAME_STATE.IRON_DOME;
    this.resetInputs();
    this.clearLevelEntities();
    this.editor.setActive(false);
    this.rocket.mesh.visible = false;
    this.launcher.setVisible(false);
    this.ironDome.start();
    this.ui.showScreen('irondome');
  }

  // Spawn next Endless Strike wave further downrange on the infinite terrain!
  spawnNextEndlessWave() {
    this.endlessWave++;
    this.endlessScore += 1000;
    const prevX = this.endlessNextX;
    this.endlessNextX = prevX + 2400 + this.endlessWave * 250;

    // Refill rocket fuel & flares mid-air as strike reward!
    this.rocket.fuel = Math.min(this.rocket.maxFuel, this.rocket.fuel + this.rocket.maxFuel * 0.65);
    this.rocket.flareCharges = Math.min(6, this.rocket.flareCharges + 1);

    const types = ['building', 'radar', 'convoy', 'reactor', 'satellite'];
    const tType = types[(this.endlessWave - 1) % types.length];
    const isNight = this.endlessWave % 2 === 0;
    this.renderer.setTimeOfDay(isNight ? 'night' : 'day');

    const tx = this.endlessNextX;
    if (tType === 'convoy') {
      const tank = this.worldEntities.spawnConvoyTarget(tx, tx - 500, tx + 500, isNight);
      this.targets.push(tank);
    } else {
      const ty = tType === 'satellite' ? terrain.getHeight(tx) + 850 : terrain.getHeight(tx);
      this.targets.push(new TargetStation(this.renderer.scene, this.particles, tx, ty, tType));
    }

    // Spawn 2 new defenders ahead
    for (let i = 1; i <= 2; i++) {
      const dx = prevX + ((tx - prevX) / 3) * i;
      const dy = terrain.getHeight(dx);
      const isAA = (i + this.endlessWave) % 2 === 0;
      const def = isAA
        ? new AAGunBattery(this.renderer.scene, this.particles, dx, dy, Math.max(1.4, 2.6 - this.endlessWave * 0.15), 550, isNight)
        : new DefenderBattery(this.renderer.scene, this.particles, dx, dy, Math.max(1.5, 2.7 - this.endlessWave * 0.15), 240 + this.endlessWave * 10, isNight);
      this.defenders.push(def);
    }

    this.currentStage.targetDistance = tx;
    this.currentStage.targetLabel = `WAVE ${this.endlessWave} TARGET`;
  }

  clearLevelEntities() {
    this.pendingResult = null;
    for (const t of this.targets) t.remove();
    this.targets = [];
    for (const d of this.defenders) d.destroy();
    this.defenders = [];
    for (const m of this.mirvWarheads) m.remove();
    this.mirvWarheads = [];
    for (const s of this.salvoRockets) s.remove();
    this.salvoRockets = [];
    this.salvoQueue = [];
    this.trajectoryPreview.hide();
    this.ironDome.clear();
    this.worldEntities.clear();
    this.particles.clear();
  }

  getNearestActiveTarget() {
    let best = null;
    let bestDist = Infinity;
    for (const t of this.targets) {
      if (t.isDestroyed) continue;
      const d = Math.hypot(t.targetCenter.x - this.rocket.x, t.targetCenter.y - this.rocket.y);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  loop(currentTime) {
    const dt = Math.min((currentTime - this.lastTime) / 1000, 0.05);
    this.lastTime = currentTime;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render();
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    if (this.state === GAME_STATE.BUILD_STAGE) {
      this.editor.update(dt);
    }

    this.launcher.update(dt);

    if (this.state === GAME_STATE.IRON_DOME) {
      this.ironDome.update(
        dt,
        () => {
          this.renderer.addShake(14, 18, 6);
          this.ui.triggerFlash('rgba(248, 81, 73, 0.35)', 0.35, 0);
        },
        () => {
          const isNewRecord = progression.recordIronDomeResult(this.ironDome.score, this.ironDome.wave);
          this.state = GAME_STATE.GAME_OVER;
          this.ui.showResultModal(false, { name: 'Iron Dome Air Defense' }, 'City defense grid overwhelmed!', {
            mode: 'irondome',
            score: this.ironDome.score,
            wave: this.ironDome.wave,
            intercepts: this.ironDome.intercepts,
            bestScore: progression.data.ironDomeHighScore,
            isNewRecord
          });
        }
      );
      this.ui.updateIronDomeHUD(this.ironDome);
    }

    if (this.state === GAME_STATE.PLAYING) {
      const lockTarget = this.getNearestActiveTarget();
      this.rocket.update(dt, this.inputState, this.currentStage.wind, this.launcher, lockTarget);
      this.trajectoryPreview.update(this.rocket, this.launcher, this.currentStage.wind);

      // MLRS 5x Ballistic Salvo when firing a Ballistic Nose from an Aimable Launcher!
      if (this.rocket.justLaunched && this.rocket.guidanceMode === 'ballistic' && this.launcher.def.canAim) {
        const baseAngle = this.launcher.aimAngle;
        const baseBoost = Math.max(240, this.launcher.def.initialBoost || 260);
        const spreads = [-0.055, 0.045, -0.025, 0.075];
        spreads.forEach((sp, i) => {
          this.salvoQueue.push({
            delay: (i + 1) * 0.22,
            angle: baseAngle + sp,
            boost: baseBoost * (0.95 + i * 0.035)
          });
        });
      }

      // Process queued MLRS Salvo rockets
      for (let i = this.salvoQueue.length - 1; i >= 0; i--) {
        this.salvoQueue[i].delay -= dt;
        if (this.salvoQueue[i].delay <= 0) {
          const item = this.salvoQueue.splice(i, 1)[0];
          const mt = this.launcher.getMountTransform(35);
          this.launcher.fireLaunchFX(mt.x, mt.y);
          this.salvoRockets.push(new SalvoRocket(
            this.renderer.scene,
            this.particles,
            mt.x,
            mt.y,
            item.angle,
            item.boost,
            1.7,
            Math.min(480, Math.max(260, (this.rocket.thrustPower / Math.max(18, this.rocket.totalMass)) * 12))
          ));
        }
      }

      // Update active MIRV Warheads & MLRS Salvo Rockets
      this.updateOrdnance(dt);

      // Cloud Piercing Wake
      const rocketSpeed = Math.hypot(this.rocket.vx, this.rocket.vy);
      if (!this.rocket.isDestroyed && rocketSpeed > 90 && this.renderer.isPointInCloud(this.rocket.x, this.rocket.y)) {
        if (Math.random() < 0.7) {
          this.particles.emitCloudWake(this.rocket.x, this.rocket.y, this.rocket.vx, this.rocket.vy);
        }
      }

      if (this.rocket.isThrusting) {
        const agl = this.rocket.y - terrain.getHeight(this.rocket.x);
        const nearPadBoost = agl < 140 ? 0.55 : 0.18;
        this.renderer.addShake(nearPadBoost * this.rocket.throttle);
      }

      // 2. Defenders & Projectiles
      let activeMissilesCount = 0;
      for (const def of this.defenders) {
        def.update(dt, this.rocket);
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

      // 3. Multi-Target Collision (Player Rocket OR Detached Stage!)
      for (const target of this.targets) {
        if (target.isDestroyed) continue;
        target.update(dt);

        const hitByRocket = target.checkCollision(this.rocket);
        let hitByStage = false;
        if (!hitByRocket) {
          for (const ds of this.rocket.detachedStages) {
            if (ds.isDead) continue;
            const tDist = Math.hypot(ds.x - target.targetCenter.x, ds.y - target.targetCenter.y);
            if (tDist < (target.hitRadius + ds.hitRadius)) {
              ds.isDead = true;
              hitByStage = true;
              break;
            }
          }
        }

        if (hitByRocket || hitByStage) {
          const isNuke = hitByRocket && this.rocket.hasNuke;
          target.destroy();

          if (this.gameMode === 'endless') {
            // In Endless mode, rocket survives fly-through strike & refills fuel for next wave!
            this.triggerImpactJuice(12, 'rgba(255, 240, 180, 0.55)', 0.45, 20);
            this.destroyDefendersInRadius(target.targetCenter.x, target.targetCenter.y, 260);
            this.spawnNextEndlessWave();
            break;
          }

          if (hitByRocket && !this.rocket.isDestroyed) {
            this.rocket.destroy();
          }

          if (isNuke) {
            this.destroyDefendersInRadius(this.rocket.x, this.rocket.y, 1150);
            this.destroyTargetsInRadius(this.rocket.x, this.rocket.y, 820);
            this.worldEntities.handleBlast(this.rocket.x, this.rocket.y, 1150);
            this.renderer.setTargetZoom(0.24);
            this.renderer.setCameraTarget(this.rocket.x, Math.max(580, this.rocket.y + 420));
            this.triggerNukeJuice();
          } else {
            this.destroyDefendersInRadius(target.targetCenter.x, target.targetCenter.y, 180);
            this.worldEntities.handleBlast(target.targetCenter.x, target.targetCenter.y, 200);
            this.triggerImpactJuice(14, 'rgba(255, 240, 180, 0.72)', 0.55, 40);
          }
        }
      }

      // Check Space Ops Mission Objectives (Orbital Launch & Propulsive Booster Landing!)
      if (this.gameMode === 'spaceops' && !this.rocket.isDestroyed) {
        const curAlt = this.rocket.y - terrain.getHeight(this.rocket.x);
        if (this.spaceOpType === 'orbital' && curAlt >= 2600 && Math.abs(this.rocket.vx) >= 160) {
          // Deploy glowing Orbital Satellite right in space!
          this.targets.push(new TargetStation(this.renderer.scene, this.particles, this.rocket.x + 55, this.rocket.y, 'satellite'));
          sound.playDetach();
          progression.recordSpaceOpWin('orbital');
          this.victory();
        } else if (this.spaceOpType === 'landing' && this.rocket.hasTouchedDown) {
          if (Math.abs(this.rocket.x) <= 105) {
            progression.recordSpaceOpWin('landing');
            this.victory();
          } else {
            this.gameOver(`Landed ${Math.round(Math.abs(this.rocket.x))}m off-pad! Touch down on the Launchpad (0m).`);
          }
        }
      }

      // Check if ALL targets in the sector have been neutralized!
      if (this.gameMode !== 'endless' && this.gameMode !== 'spaceops' && this.targets.length > 0 && this.targets.every(t => t.isDestroyed)) {
        this.victory();
      }

      // 4. Crash / stranded check (wait if MIRV warheads or MLRS Salvo rockets are still flying!)
      const hasActiveOrdnance = this.mirvWarheads.length > 0 || this.salvoRockets.length > 0 || this.salvoQueue.length > 0;
      const surfaceY = terrain.getHeight(this.rocket.x);
      const padY = surfaceY + (Math.abs(this.rocket.x) < 60 ? 14 : 0) + this.rocket.bottomOffset;
      if (this.rocket.isDestroyed && !hasActiveOrdnance && this.state === GAME_STATE.PLAYING) {
        this.handleRocketDetonation(this.rocket.mirvDeployed ? 'MIRV warheads impacted without destroying all targets.' : 'Rocket crashed on impact.');
      } else if (
        !hasActiveOrdnance &&
        this.rocket.hasLaunched &&
        this.rocket.fuel <= 0 &&
        Math.hypot(this.rocket.vx, this.rocket.vy) < 12 &&
        this.rocket.y <= padY + 4
      ) {
        this.gameOver('Fuel depleted before destroying all targets.');
      }

      // 5. Dynamic camera tracking (never overwrite Nuke zoom-out! Follow MIRV/Salvo if main rocket is done!)
      if (this.state === GAME_STATE.PLAYING) {
        if (this.rocket.isDestroyed && this.mirvWarheads.length > 0) {
          let cx = 0, cy = 0;
          for (const m of this.mirvWarheads) { cx += m.x; cy += m.y; }
          cx /= this.mirvWarheads.length;
          cy /= this.mirvWarheads.length;
          this.renderer.setCameraTarget(cx + 80, Math.max(220, cy));
          this.renderer.setTargetZoom(0.62);
        } else if (this.rocket.isDestroyed && this.salvoRockets.length > 0) {
          const lead = this.salvoRockets[0];
          this.renderer.setCameraTarget(lead.x + 100, Math.max(220, lead.y));
          this.renderer.setTargetZoom(0.72);
        } else {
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
      }

      // 6. HUD Update
      const activeTarget = this.getNearestActiveTarget() || { x: this.currentStage.targetDistance, y: 0, targetCenter: { x: this.currentStage.targetDistance, y: 0 } };
      const remainingTargets = this.targets.filter(t => !t.isDestroyed).length;
      this.ui.updateHUD(
        this.rocket,
        activeTarget,
        this.currentStage,
        activeMissilesCount,
        this.launcher,
        {
          mode: this.gameMode,
          spaceOpType: this.spaceOpType,
          remainingTargets,
          totalTargets: this.targets.length,
          endlessScore: this.endlessScore
        }
      );
    }

    if (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.VICTORY || this.state === GAME_STATE.GAME_OVER) {
      this.worldEntities.update(dt, this.rocket);
    }

    this.particles.update(dt);
    this.renderer.updateCamera(dt);
    this.renderer.render();

    if (this.pendingResult) {
      this.pendingResult.elapsed += dt;
      const doneFX = !this.particles.hasActiveExplosionFX();
      if (
        (this.pendingResult.elapsed >= this.pendingResult.minWait && doneFX) ||
        this.pendingResult.elapsed >= this.pendingResult.maxWait
      ) {
        const res = this.pendingResult;
        this.pendingResult = null;
        this.ui.showResultModal(res.isWin, this.currentStage, res.reason, res.meta);
      }
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  triggerDetach() {
    if (this.state !== GAME_STATE.PLAYING) return;
    if (this.rocket.detachStage()) {
      this.renderer.addShake(3.5);
    }
  }

  triggerFlare() {
    if (this.state !== GAME_STATE.PLAYING) return;
    this.rocket.deployFlares();
  }

  triggerMirvSplit() {
    if (this.state !== GAME_STATE.PLAYING) return;
    if (this.rocket.isDestroyed || this.rocket.mountedOnLauncher) return;
    if (this.rocket.mirvCount <= 0 || this.rocket.mirvDeployed) return;

    this.rocket.mirvDeployed = true;
    const count = this.rocket.mirvCount;
    const baseAngle = Math.atan2(-this.rocket.vx, this.rocket.vy);
    const baseSpeed = Math.max(240, Math.hypot(this.rocket.vx, this.rocket.vy));

    // Fairing separation flash + puff!
    sound.playDetach();
    this.renderer.addShake(6, 12, 7);
    this.particles.emitFirePuff(this.rocket.x, this.rocket.y, 0, 0, 14, 48, 0.22, 0xfbbf24, 0.9);
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.24;
      const a = baseAngle + spread;
      const spd = baseSpeed * (0.94 + Math.abs(spread) * 0.22);
      const vx = -Math.sin(a) * spd + (i - (count - 1) / 2) * 38;
      const vy = Math.cos(a) * spd + 25;
      this.mirvWarheads.push(new MirvWarhead(this.renderer.scene, this.particles, this.rocket.x, this.rocket.y, vx, vy));
    }

    // Retire spent carrier bus cleanly without failing the mission while MIRVs fly!
    this.rocket.isDestroyed = true;
    this.rocket.mesh.visible = false;
    sound.stopThrust();
  }

  updateOrdnance(dt) {
    const checkOrdnanceHits = (proj) => {
      // Check against Targets
      for (const target of this.targets) {
        if (target.isDestroyed) continue;
        const d = Math.hypot(proj.x - target.targetCenter.x, proj.y - target.targetCenter.y);
        if (d < target.hitRadius + proj.hitRadius + 16) {
          proj.detonate();
          target.destroy();
          this.destroyDefendersInRadius(proj.x, proj.y, proj.blastRadius);
          this.worldEntities.handleBlast(proj.x, proj.y, proj.blastRadius);
          this.triggerImpactJuice(10, 'rgba(255, 240, 180, 0.5)', 0.4, 20);
          if (this.gameMode === 'endless') {
            this.spawnNextEndlessWave();
          }
          return true;
        }
      }
      // Check against Defenders
      for (const def of this.defenders) {
        if (def.isDestroyed) continue;
        const d = Math.hypot(proj.x - def.x, proj.y - (def.y + 42));
        if (d < def.hitRadius + proj.hitRadius) {
          proj.detonate();
          def.explode();
          this.worldEntities.handleBlast(proj.x, proj.y, proj.blastRadius);
          this.renderer.addShake(7, 14, 7);
          return true;
        }
      }
      return false;
    };

    for (let i = this.mirvWarheads.length - 1; i >= 0; i--) {
      const m = this.mirvWarheads[i];
      m.update(dt, this.currentStage.wind, this.targets, this.defenders);
      if (!m.isDead) {
        checkOrdnanceHits(m);
      } else {
        // Terrain impact splash damage!
        this.destroyDefendersInRadius(m.x, m.y, m.blastRadius);
        this.destroyTargetsInRadius(m.x, m.y, m.blastRadius * 0.72);
        this.worldEntities.handleBlast(m.x, m.y, m.blastRadius);
        this.renderer.addShake(6, 14, 7);
      }
      if (m.isDead) {
        this.mirvWarheads.splice(i, 1);
      }
    }

    for (let i = this.salvoRockets.length - 1; i >= 0; i--) {
      const s = this.salvoRockets[i];
      s.update(dt, this.currentStage.wind);
      if (!s.isDead) {
        checkOrdnanceHits(s);
      } else {
        this.destroyDefendersInRadius(s.x, s.y, s.blastRadius);
        this.destroyTargetsInRadius(s.x, s.y, s.blastRadius * 0.7);
        this.worldEntities.handleBlast(s.x, s.y, s.blastRadius);
        this.renderer.addShake(5, 12, 7);
      }
      if (s.isDead) {
        this.salvoRockets.splice(i, 1);
      }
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

  destroyTargetsInRadius(bx, by, radius) {
    for (const t of this.targets) {
      if (t.isDestroyed) continue;
      const dist = Math.hypot(t.targetCenter.x - bx, t.targetCenter.y - by);
      if (dist <= radius) {
        t.destroy();
      }
    }
  }

  handleRocketDetonation(failReason) {
    if (this.rocket.hasNuke) {
      this.renderer.setTargetZoom(0.24);
      this.renderer.setCameraTarget(this.rocket.x, Math.max(580, this.rocket.y + 420));
      this.triggerNukeJuice();
      this.destroyDefendersInRadius(this.rocket.x, this.rocket.y, 1150);
      this.destroyTargetsInRadius(this.rocket.x, this.rocket.y, 820);
      this.worldEntities.handleBlast(this.rocket.x, this.rocket.y, 1150);

      if (this.gameMode !== 'endless' && this.targets.length > 0 && this.targets.every(t => t.isDestroyed)) {
        this.victory();
        return;
      }
      this.gameOver('Thermonuclear warhead detonated before destroying all targets.');
    } else {
      const blastR = 150 + this.rocket.blastBonus;
      this.destroyDefendersInRadius(this.rocket.x, this.rocket.y, blastR);
      this.worldEntities.handleBlast(this.rocket.x, this.rocket.y, blastR);
      this.triggerImpactJuice(11, 'rgba(255, 130, 60, 0.55)', 0.5, 20);
      this.gameOver(failReason);
    }
  }

  triggerNukeJuice() {
    this.hitstopTimer = 0.12;
    this.renderer.addShake(52, 58, 1.35);
    this.ui.triggerFlash('rgba(255, 255, 255, 1.0)', 2.1, 280);
  }

  triggerImpactJuice(shakeAmount, flashColor, flashDuration = 0.5, flashHoldMs = 0) {
    this.hitstopTimer = 0.08;
    this.renderer.addShake(shakeAmount, 16, 7.5);
    this.ui.triggerFlash(flashColor, flashDuration, flashHoldMs);
  }

  computeStars() {
    const fuelPct = this.rocket.maxFuel > 0 ? (this.rocket.fuel / this.rocket.maxFuel) : 0;
    const budget = this.currentStage.budget || 1000;
    const costRatio = this.lastBuildCost / budget;
    let stars = 1;
    if (fuelPct >= 0.12 || costRatio <= 0.9) stars = 2;
    if (fuelPct >= 0.22 && costRatio <= 0.85) stars = 3;
    return stars;
  }

  victory() {
    if (this.state === GAME_STATE.VICTORY) return;
    this.state = GAME_STATE.VICTORY;
    this.resetInputs();

    const stars = this.gameMode === 'campaign' ? this.computeStars() : 3;
    if (this.gameMode === 'campaign') {
      progression.recordStageWin(this.currentStage.id, stars);
    }

    this.pendingResult = {
      isWin: true,
      reason: '',
      meta: {
        mode: this.gameMode,
        stars,
        cost: this.lastBuildCost,
        budget: this.getActiveBudget()
      },
      minWait: 1.5,
      maxWait: this.rocket.hasNuke ? 9.5 : 5.5,
      elapsed: 0
    };
  }

  gameOver(reason) {
    if (this.state === GAME_STATE.GAME_OVER || this.state === GAME_STATE.VICTORY) return;
    this.state = GAME_STATE.GAME_OVER;
    this.resetInputs();

    let isNewRecord = false;
    if (this.gameMode === 'endless') {
      isNewRecord = progression.recordEndlessScore(this.endlessScore);
    }

    this.pendingResult = {
      isWin: false,
      reason,
      meta: {
        mode: this.gameMode,
        endlessScore: this.endlessScore,
        endlessBest: progression.data.endlessHighScore,
        isNewRecord
      },
      minWait: 1.4,
      maxWait: this.rocket.hasNuke ? 9.5 : 5.5,
      elapsed: 0
    };
  }
}
