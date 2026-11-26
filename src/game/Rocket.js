import * as THREE from 'three';
import { GRID, getPartDef } from './Constants.js';
import { createPartMesh, getOccupiedCells, analyzeBlueprint } from './PartGeometry.js';
import { sound } from '../engine/Sound.js';
import { mats } from '../engine/Materials.js';
import { terrain } from './Terrain.js';

export class Rocket {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;

    // Root Group scaled down to sleek missile proportions in flight
    this.flightScale = 0.36;
    this.mesh = new THREE.Group();
    this.mesh.scale.set(this.flightScale, this.flightScale, 1);
    this.scene.add(this.mesh);

    this.partsGroup = new THREE.Group();
    this.flamesGroup = new THREE.Group();
    this.mesh.add(this.partsGroup);
    this.mesh.add(this.flamesGroup);

    // Falling detached stages & active thermal decoy flares
    this.detachedStages = [];
    this.activeFlares = [];
    this.flareCharges = 0;

    // Current active blueprint items
    this.currentItems = [];
    this.comX = 0;
    this.comY = 0;

    // Physics state
    this.x = 0;
    this.y = 100;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0; // 0 = straight up (+Y)
    this.angularVelocity = 0;

    // Stats
    this.fuel = 100;
    this.maxFuel = 100;
    this.burnRate = 16;
    this.totalMass = 50;
    this.thrustPower = 1400;
    this.turnRate = 3.5;
    this.dragCoeff = 0.992;
    this.liftCoeff = 0;
    this.blastBonus = 0;
    this.hasNuke = false;
    this.mirvCount = 0;
    this.mirvDeployed = false;
    this.guidanceMode = 'manual'; // 'manual' | 'ballistic' | 'seeker'
    this.seekerLocked = false;
    this.justLaunched = false;
    this.separatorCount = 0;
    this.bottomOffset = 60;
    this.hitRadius = 20;

    this.nozzles = [];
    this.throttle = 0; // 0..1 smooth engine spool
    this.isThrusting = false;
    this.isDestroyed = false;
    this.hasLaunched = false;
    this.hasTouchedDown = false;
    this.mountedOnLauncher = false;
  }

  assembleFromBlueprint(items, preserveFuelRatio = false) {
    const prevRatio = preserveFuelRatio && this.maxFuel > 0 ? (this.fuel / this.maxFuel) : 1.0;
    this.currentItems = items.map(i => ({ ...i }));

    while (this.partsGroup.children.length > 0) {
      this.partsGroup.remove(this.partsGroup.children[0]);
    }
    while (this.flamesGroup.children.length > 0) {
      this.flamesGroup.remove(this.flamesGroup.children[0]);
    }
    this.nozzles = [];

    if (!this.currentItems || this.currentItems.length === 0) return;

    const C = GRID.CELL;
    const stats = analyzeBlueprint(this.currentItems);

    let sumX = 0;
    let sumY = 0;
    let totalW = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    let minX = Infinity;
    let maxX = -Infinity;

    this.currentItems.forEach(item => {
      const def = getPartDef(item.partId);
      const cx = item.gx * C;
      const cy = item.gy * C + (def.h * C) / 2;
      sumX += cx * def.mass;
      sumY += cy * def.mass;
      totalW += def.mass;

      minY = Math.min(minY, item.gy * C);
      maxY = Math.max(maxY, (item.gy + def.h) * C);
      minX = Math.min(minX, (item.gx - 0.5) * C);
      maxX = Math.max(maxX, (item.gx + 0.5) * C);
    });

    this.comX = totalW > 0 ? sumX / totalW : 0;
    this.comY = totalW > 0 ? sumY / totalW : 0;

    this.currentItems.forEach((item, idx) => {
      const hasNozzle = stats.nozzleIndices.has(idx);
      const partMesh = createPartMesh(item.partId, {
        hasNozzle,
        side: item.side
      });

      const lx = item.gx * C - this.comX;
      const ly = item.gy * C - this.comY;
      partMesh.position.set(lx, ly, 0.2);
      this.partsGroup.add(partMesh);

      if (hasNozzle) {
        const isSRB = item.partId === 'b2_srb';
        const flameW = isSRB ? 16 : 12;
        const flameH = isSRB ? 64 : 48;

        const flameShape = new THREE.Shape();
        flameShape.moveTo(-flameW, 0);
        flameShape.lineTo(flameW, 0);
        flameShape.lineTo(0, -flameH);
        flameShape.closePath();

        const flameMesh = new THREE.Mesh(
          new THREE.ShapeGeometry(flameShape),
          new THREE.MeshBasicMaterial({
            color: isSRB ? 0xff7b00 : 0xffa629,
            transparent: true,
            opacity: 0.92
          })
        );

        const innerShape = new THREE.Shape();
        innerShape.moveTo(-flameW * 0.5, 0);
        innerShape.lineTo(flameW * 0.5, 0);
        innerShape.lineTo(0, -flameH * 0.58);
        innerShape.closePath();
        const innerFlame = new THREE.Mesh(
          new THREE.ShapeGeometry(innerShape),
          new THREE.MeshBasicMaterial({ color: 0xfffbeb, blending: THREE.AdditiveBlending, transparent: true })
        );
        innerFlame.position.z = 0.05;
        flameMesh.add(innerFlame);

        // Soft additive radial glow halo around nozzle flame!
        const glowSize = isSRB ? 115 : 88;
        const glowMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(glowSize, glowSize * 1.3),
          new THREE.MeshBasicMaterial({
            map: mats.flameGlowTexture,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        glowMesh.position.set(0, -flameH * 0.35, -0.05);
        flameMesh.add(glowMesh);

        const nozzleLx = lx;
        const nozzleLy = ly - 15;
        flameMesh.position.set(nozzleLx, nozzleLy, 0.1);
        flameMesh.visible = false;
        this.flamesGroup.add(flameMesh);

        this.nozzles.push({ lx: nozzleLx, ly: nozzleLy, flameMesh });
      }
    });

    this.bottomOffset = ((this.comY - minY) + 15) * this.flightScale;
    const rocketSpan = Math.max(maxY - minY, maxX - minX) * this.flightScale;
    this.hitRadius = Math.max(14, Math.min(34, rocketSpan * 0.35 + stats.blastBonus * 0.4));

    this.maxFuel = Math.max(10, stats.fuel);
    this.fuel = preserveFuelRatio ? Math.min(this.maxFuel, Math.max(this.maxFuel * 0.75, this.maxFuel * prevRatio)) : this.maxFuel;
    this.burnRate = stats.burnRate;
    this.totalMass = Math.max(12, stats.mass);
    this.mass = this.totalMass;
    this.thrustPower = stats.thrust;
    this.thrust = this.thrustPower;
    this.turnRate = stats.turnSpeed;
    this.dragCoeff = stats.drag;
    this.drag = this.dragCoeff;
    this.liftCoeff = stats.lift;
    this.blastBonus = stats.blastBonus;
    this.hasNuke = stats.hasNuke;
    this.mirvCount = stats.mirvCount || 0;
    this.mirvDeployed = false;
    this.guidanceMode = stats.guidanceMode || 'manual';
    this.seekerLocked = false;
    this.separatorCount = stats.separatorCount;
    if (!preserveFuelRatio) {
      this.flareCharges = stats.flareCharges;
    } else {
      this.flareCharges = Math.min(this.flareCharges, stats.flareCharges);
    }
  }

  /**
   * Spaceflight Simulator style Stage Detach!
   * Triggers the lowest Stage Separator(s), releasing disconnected lower or side stages as tumbling physics debris.
   */
  detachStage() {
    if (this.isDestroyed) return false;
    const separators = this.currentItems
      .map((item, idx) => ({ item, idx }))
      .filter(entry => getPartDef(entry.item.partId).category === 'separator');

    if (separators.length === 0) return false;

    // Trigger all separators at the lowest gy level simultaneously (handles radial symmetry pairs too!)
    const minSepY = Math.min(...separators.map(s => s.item.gy));
    const triggeredIndices = new Set(
      separators.filter(s => s.item.gy === minSepY).map(s => s.idx)
    );

    // Build cell map excluding triggered separators
    const cellMap = new Map();
    this.currentItems.forEach((item, idx) => {
      if (triggeredIndices.has(idx)) return;
      getOccupiedCells(item).forEach(c => cellMap.set(`${c.gx},${c.gy}`, idx));
    });

    // BFS from all Head of Control parts to find what stays attached to the active rocket
    const keptIndices = new Set();
    const queue = [];
    this.currentItems.forEach((item, idx) => {
      if (!triggeredIndices.has(idx) && getPartDef(item.partId).category === 'head') {
        keptIndices.add(idx);
        queue.push(idx);
      }
    });

    while (queue.length > 0) {
      const curr = queue.shift();
      for (const c of getOccupiedCells(this.currentItems[curr])) {
        const neighbors = [
          `${c.gx + 1},${c.gy}`,
          `${c.gx - 1},${c.gy}`,
          `${c.gx},${c.gy + 1}`,
          `${c.gx},${c.gy - 1}`
        ];
        for (const nKey of neighbors) {
          if (cellMap.has(nKey)) {
            const nIdx = cellMap.get(nKey);
            if (!keptIndices.has(nIdx)) {
              keptIndices.add(nIdx);
              queue.push(nIdx);
            }
          }
        }
      }
    }

    const keptItems = [];
    const droppedItems = [];
    this.currentItems.forEach((item, idx) => {
      if (keptIndices.has(idx)) keptItems.push(item);
      else droppedItems.push(item);
    });

    if (keptItems.length === 0 || droppedItems.length === 0) return false;

    // Spawn tumbling detached stage mesh(es) in world space
    const C = GRID.CELL;
    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    const forwardX = -Math.sin(this.angle);
    const forwardY = Math.cos(this.angle);

    // Group dropped items by left/center/right so radial SRBs split outward dramatically!
    const clusters = { left: [], center: [], right: [] };
    droppedItems.forEach(item => {
      if (item.gx < 0) clusters.left.push(item);
      else if (item.gx > 0) clusters.right.push(item);
      else clusters.center.push(item);
    });

    // If it's a vertical lower stage (has center items), keep them all together as one stage
    const stageGroups = clusters.center.length > 0
      ? [{ items: droppedItems, kickSide: 0 }]
      : [
          ...(clusters.left.length ? [{ items: clusters.left, kickSide: -1 }] : []),
          ...(clusters.right.length ? [{ items: clusters.right, kickSide: 1 }] : [])
        ];

    stageGroups.forEach(sg => {
      const group = new THREE.Group();
      group.scale.set(this.flightScale, this.flightScale, 1);

      let avgLx = 0;
      let avgLy = 0;
      sg.items.forEach(it => {
        avgLx += (it.gx * C - this.comX);
        avgLy += (it.gy * C - this.comY);
      });
      avgLx /= sg.items.length;
      avgLy /= sg.items.length;

      sg.items.forEach(it => {
        const m = createPartMesh(it.partId, {
          hasNozzle: getPartDef(it.partId).category === 'fuel',
          side: it.side
        });
        m.position.set((it.gx * C - this.comX) - avgLx, (it.gy * C - this.comY) - avgLy, 0.1);
        group.add(m);
      });

      const sx = avgLx * this.flightScale;
      const sy = avgLy * this.flightScale;
      const wx = this.x + (sx * cosA - sy * sinA);
      const wy = this.y + (sx * sinA + sy * cosA);

      group.position.set(wx, wy, -0.2);
      group.rotation.z = this.angle;
      this.scene.add(group);

      // Lateral or backward separation impulse
      const rightX = Math.cos(this.angle);
      const rightY = Math.sin(this.angle);
      const kickVx = sg.kickSide !== 0 ? rightX * sg.kickSide * 85 : -forwardX * 70;
      const kickVy = sg.kickSide !== 0 ? rightY * sg.kickSide * 85 : -forwardY * 70;

      this.detachedStages.push({
        mesh: group,
        x: wx,
        y: wy,
        vx: this.vx + kickVx,
        vy: this.vy + kickVy,
        angle: this.angle,
        rotSpeed: sg.kickSide !== 0 ? -sg.kickSide * 2.8 : (Math.random() - 0.5) * 3.5,
        hitRadius: Math.max(18, Math.min(34, sg.items.length * 10)),
        isDead: false,
        life: 8.0
      });

      // Pneumatic puff of white separation smoke!
      for (let i = 0; i < 6; i++) {
        this.particles.emitSmokePuff(
          wx + (Math.random() - 0.5) * 14,
          wy + (Math.random() - 0.5) * 14,
          this.vx * 0.4 + (Math.random() - 0.5) * 80,
          this.vy * 0.4 + (Math.random() - 0.5) * 80,
          12, 34, 0.65, 0.78, 0xf8fafc
        );
      }
    });

    // Small forward separation kick on upper rocket
    this.vx += forwardX * 45;
    this.vy += forwardY * 45;

    // Reassemble active upper rocket (preserving upper stage fuel!)
    const prevComX = this.comX;
    const prevComY = this.comY;
    this.assembleFromBlueprint(keptItems, true);

    // Shift rocket world position so upper stage stays smoothly in place without visual jump
    const dComX = (this.comX - prevComX) * this.flightScale;
    const dComY = (this.comY - prevComY) * this.flightScale;
    this.x += dComX * cosA - dComY * sinA;
    this.y += dComX * sinA + dComY * cosA;
    this.syncMesh();

    sound.playDetach();
    return true;
  }

  deployFlares() {
    if (this.isDestroyed || this.mountedOnLauncher || this.flareCharges <= 0) return false;
    this.flareCharges--;
    sound.playFlare();

    const backAngle = this.angle + Math.PI;
    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * 0.32 + (Math.random() - 0.5) * 0.14;
      const a = backAngle + spread;
      const spd = 95 + Math.random() * 80;
      const fx = this.x;
      const fy = this.y;

      const mesh = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.CircleGeometry(4.5, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(42, 42),
        new THREE.MeshBasicMaterial({
          map: mats.flameGlowTexture,
          color: 0xfff3b0,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      mesh.add(core, glow);
      mesh.position.set(fx, fy, 4.5);
      this.scene.add(mesh);

      this.activeFlares.push({
        mesh,
        x: fx,
        y: fy,
        vx: this.vx * 0.65 + (-Math.sin(a)) * spd,
        vy: this.vy * 0.65 + (Math.cos(a)) * spd,
        life: 3.4 + Math.random() * 0.6
      });
    }
    return true;
  }

  clearDetachedStages() {
    this.detachedStages.forEach(ds => this.scene.remove(ds.mesh));
    this.detachedStages = [];
    this.activeFlares.forEach(f => this.scene.remove(f.mesh));
    this.activeFlares = [];
  }

  reset(startX = 0, launcher = null) {
    this.clearDetachedStages();
    this.vx = 0;
    this.vy = 0;
    this.angularVelocity = 0;
    this.fuel = this.maxFuel;
    this.throttle = 0;
    this.isThrusting = false;
    this.isDestroyed = false;
    this.hasLaunched = false;
    this.hasTouchedDown = false;
    this.mesh.visible = true;
    this.nozzles.forEach(n => { n.flameMesh.visible = false; });

    if (launcher) {
      this.mountedOnLauncher = true;
      const t = launcher.getMountTransform(this.bottomOffset);
      this.x = t.x;
      this.y = t.y;
      this.angle = t.angle;
    } else {
      this.mountedOnLauncher = false;
      this.x = startX;
      this.y = terrain.getHeight(startX) + 14 + this.bottomOffset;
      this.angle = 0;
    }
    this.syncMesh();
  }

  // Spawn airborne for Space Ops Propulsive Booster Landing!
  startAirborneDrop(x, y, vx, vy, angle) {
    this.clearDetachedStages();
    this.mountedOnLauncher = false;
    this.hasLaunched = true;
    this.hasTouchedDown = false;
    this.isDestroyed = false;
    this.mesh.visible = true;
    this.fuel = this.maxFuel;
    this.throttle = 0;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.angle = angle;
    this.angularVelocity = 0;
    this.syncMesh();
  }

  update(dt, inputState, wind = 0, launcher = null, activeTarget = null) {
    this.justLaunched = false;
    this.seekerLocked = false;
    // Always update tumbling detached stages against varied terrain
    for (let i = this.detachedStages.length - 1; i >= 0; i--) {
      const ds = this.detachedStages[i];
      if (ds.isDead) {
        this.scene.remove(ds.mesh);
        this.detachedStages.splice(i, 1);
        continue;
      }
      ds.life -= dt;
      ds.vy -= 220 * dt;
      ds.x += ds.vx * dt;
      ds.y += ds.vy * dt;
      ds.angle += ds.rotSpeed * dt;
      ds.mesh.position.set(ds.x, ds.y, -0.2);
      ds.mesh.rotation.z = ds.angle;

      const groundH = terrain.getHeight(ds.x) + 12;
      if (ds.y <= groundH || ds.life <= 0) {
        if (ds.y <= groundH) {
          sound.playExplosion();
          this.particles.emitExplosion(ds.x, groundH + 4, 48, 220, true);
        }
        this.scene.remove(ds.mesh);
        this.detachedStages.splice(i, 1);
      }
    }

    // Update burning thermal decoy flares
    for (let i = this.activeFlares.length - 1; i >= 0; i--) {
      const f = this.activeFlares[i];
      f.life -= dt;
      f.vy -= 95 * dt;
      const damp = Math.pow(0.97, dt * 60);
      f.vx *= damp;
      f.vy *= damp;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.mesh.position.set(f.x, f.y, 4.5);
      const flick = 0.8 + Math.random() * 0.45;
      f.mesh.scale.set(flick, flick, 1);

      if (Math.random() > 0.35) {
        this.particles.emitSmokePuff(f.x, f.y, 0, 8, 6, 18, 0.55, 0.5, 0xf8fafc, 6);
      }
      if (f.life <= 0 || f.y < terrain.getHeight(f.x) + 6) {
        this.scene.remove(f.mesh);
        this.activeFlares.splice(i, 1);
      }
    }

    if (this.isDestroyed) return;

    // Pre-launch mounted state: aim Artillery / Railgun rail with A/D, fire on SPACE!
    if (this.mountedOnLauncher && launcher) {
      const turnInput = (inputState.left ? 1 : 0) - (inputState.right ? 1 : 0);
      if (turnInput !== 0 && launcher.def.canAim) {
        launcher.adjustAim(turnInput * 1.15 * dt);
      }

      const t = launcher.getMountTransform(this.bottomOffset);
      this.x = t.x;
      this.y = t.y;
      this.angle = t.angle;
      this.vx = 0;
      this.vy = 0;
      this.syncMesh();

      if (inputState.boost && this.fuel > 0 && this.nozzles.length > 0) {
        this.mountedOnLauncher = false;
        this.hasLaunched = true;
        this.justLaunched = true;
        this.throttle = 0.65;

        // Apply launcher boost kick (Artillery rail / Silo cold-launch / EM Railgun slingshot!)
        const boost = launcher.def.initialBoost || 0;
        if (boost > 0) {
          const forwardX = -Math.sin(this.angle);
          const forwardY = Math.cos(this.angle);
          this.vx = forwardX * boost;
          this.vy = forwardY * boost;
        }
        launcher.fireLaunchFX(this.x, this.y);
      } else {
        return;
      }
    }

    const surfaceY = terrain.getHeight(this.x);
    const padBonus = Math.abs(this.x) < 60 ? 14 : 0;
    const padY = surfaceY + padBonus + this.bottomOffset;
    const onGround = this.y <= padY + 1.5 && this.vy <= 1;

    // Atmospheric density thins gradually across realistic tall sky (0 -> 4500m)
    const airDensity = Math.exp(-Math.max(0, this.y - surfaceY) / 1400);

    // 1. Guidance & Rotational Inertia (Manual vs Unguided Ballistic vs Autonomous Smart Seeker!)
    const isBallistic = this.guidanceMode === 'ballistic';
    const isSeeker = this.guidanceMode === 'seeker';
    let turnInput = isBallistic ? 0 : ((inputState.left ? 1 : 0) - (inputState.right ? 1 : 0));
    const inertiaFactor = Math.max(0.45, Math.min(1.6, 52 / this.totalMass));

    // Autonomous Smart Seeker Homing (locks onto nearest target / moving Command Tank!)
    let seekerWantsThrust = false;
    if (isSeeker && !onGround && activeTarget && !activeTarget.isDestroyed) {
      const dx = activeTarget.targetCenter.x - this.x;
      const dy = activeTarget.targetCenter.y - this.y;
      const distToTarget = Math.hypot(dx, dy);
      if ((this.y - surfaceY) > 130 || distToTarget < 2800) {
        this.seekerLocked = true;
        if (turnInput === 0) {
          // Slight arc loft when far, direct dive when close
          const loftY = distToTarget > 900 ? Math.min(420, distToTarget * 0.22) : 0;
          const desiredAngle = Math.atan2(-dx, dy + loftY);
          let diff = desiredAngle - this.angle;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          turnInput = Math.max(-1, Math.min(1, diff * 2.4));
          seekerWantsThrust = Math.abs(diff) < 0.65 && this.fuel > 0;
        }
      }
    }

    if (!onGround || inputState.boost) {
      this.angularVelocity += turnInput * this.turnRate * inertiaFactor * dt * 6.8;
    }

    // Aerodynamic Weathervane Stability: wings (or ballistic fins) align nose toward velocity!
    const speed = Math.hypot(this.vx, this.vy);
    const effectiveLift = isBallistic ? Math.max(85, this.liftCoeff) : this.liftCoeff;
    if (!onGround && speed > 85 && airDensity > 0.12 && effectiveLift > 0) {
      const progradeAngle = Math.atan2(-this.vx, this.vy);
      let angleDiff = progradeAngle - this.angle;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      const aeroTorque = Math.sin(angleDiff) * (effectiveLift / 90) * airDensity * Math.min(1.4, speed / 320);
      this.angularVelocity += aeroTorque * dt * (isBallistic ? 4.8 : 3.8);
    }

    // Smooth rotational damping (heavier feel, less twitchy)
    this.angularVelocity *= Math.pow(0.91, dt * 60);
    this.angularVelocity = Math.max(-3.6, Math.min(3.6, this.angularVelocity));
    this.angle += this.angularVelocity * dt;

    // 2. Smooth Engine Throttle Spool-Up (SPACE, or Auto-Burn for Ballistic / Seeker!)
    const autoBurn = (isBallistic && this.hasLaunched) || seekerWantsThrust;
    const wantsThrust = (inputState.boost || autoBurn) && this.fuel > 0 && this.nozzles.length > 0;
    if (wantsThrust) {
      this.throttle = Math.min(1.0, this.throttle + dt * 6.5);
      this.hasLaunched = true;
    } else {
      this.throttle = Math.max(0.0, this.throttle - dt * 8.5);
    }

    if (this.throttle > 0.04 && this.fuel > 0 && this.nozzles.length > 0) {
      this.isThrusting = true;
      this.fuel = Math.max(0, this.fuel - this.burnRate * this.throttle * dt);
      sound.setThrustThrottle(this.throttle);

      const forwardX = -Math.sin(this.angle);
      const forwardY = Math.cos(this.angle);

      const fuelRatio = this.fuel / this.maxFuel;
      const effectiveMass = Math.max(10, this.totalMass * (0.65 + 0.35 * fuelRatio));
      const accel = (this.thrustPower / effectiveMass) * 23.0 * this.throttle;

      this.vx += forwardX * accel * dt;
      this.vy += forwardY * accel * dt;

      const cosA = Math.cos(this.angle);
      const sinA = Math.sin(this.angle);
      const thrustAngle = this.angle - Math.PI / 2;

      this.nozzles.forEach(n => {
        n.flameMesh.visible = true;
        const flicker = (0.78 + Math.random() * 0.48) * this.throttle;
        n.flameMesh.scale.set((0.88 + Math.random() * 0.24) * Math.sqrt(this.throttle), flicker, 1);

        const sx = n.lx * this.flightScale;
        const sy = n.ly * this.flightScale;
        const wx = this.x + (sx * cosA - sy * sinA);
        const wy = this.y + (sx * sinA + sy * cosA);
        this.particles.emitRocketExhaust(wx, wy, thrustAngle, 0.22);

        const agl = wy - terrain.getHeight(wx);
        if (agl < 150) {
          const intensity = Math.max(0.25, 1 - agl / 155) * this.throttle;
          if (Math.random() < 0.75 * intensity) {
            this.particles.emitThickLiftoffSmoke(wx, terrain.getHeight(wx) + 14, intensity);
          }
        }
      });
    } else {
      if (this.isThrusting) {
        sound.stopThrust();
      }
      this.isThrusting = false;
      this.nozzles.forEach(n => { n.flameMesh.visible = false; });
    }

    // 3. Gravity & Altitude-Scaled Aerodynamic Drag
    const gravity = 185;
    this.vy -= gravity * dt;
    if (!onGround) {
      this.vx += wind * airDensity * dt;
    }

    // Drag fades out cleanly in upper atmosphere so ballistic arcs feel real!
    const baseDragLoss = (1 - this.dragCoeff) * airDensity;
    const drag = Math.pow(1 - baseDragLoss, dt * 60);
    this.vx *= drag;
    this.vy *= drag;

    const newSpeed = Math.hypot(this.vx, this.vy);
    const maxSpeed = 1050;
    if (newSpeed > maxSpeed) {
      const ratio = maxSpeed / newSpeed;
      this.vx *= ratio;
      this.vy *= ratio;
    }

    // 4. Integrate position
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // 5. Ground collision
    if (this.y < padY) {
      if (this.vy < 0) {
        if (this.hasLaunched && (Math.abs(this.vy) > 250 || Math.abs(this.vx) > 200 || Math.abs(this.angle) > 0.7)) {
          this.y = padY;
          this.destroy();
          return;
        }
        this.vy = 0;
        this.vx *= 0.8;
        this.angle *= 0.85;
        if (this.hasLaunched) {
          this.hasTouchedDown = true;
        }
      }
      this.y = padY;
    }

    this.syncMesh();
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.mesh.visible = false;
    sound.stopThrust();
    if (this.hasNuke) {
      sound.playNukeExplosion();
      this.particles.emitNuclearExplosion(this.x, this.y);
    } else {
      sound.playExplosion();
      this.particles.emitExplosion(this.x, this.y, 110 + this.blastBonus * 2, 420 + this.blastBonus * 4);
    }
  }

  syncMesh() {
    this.mesh.position.set(this.x, this.y, 0);
    this.mesh.rotation.z = this.angle;
  }
}
