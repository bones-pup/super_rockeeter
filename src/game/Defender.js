import * as THREE from 'three';
import { COLORS } from './Constants.js';
import { sound } from '../engine/Sound.js';
import { mats } from '../engine/Materials.js';
import { normalizeShapeUVs } from './PartGeometry.js';
import { terrain } from './Terrain.js';

export class InterceptorMissile {
  constructor(scene, particles, x, y, targetRocket, speed = 240) {
    this.scene = scene;
    this.particles = particles;
    this.target = targetRocket;
    this.speed = speed;

    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = speed * 0.5;
    this.angle = 0;
    this.life = 7.0;
    this.isDead = false;
    this.hitRadius = 14;

    // Shaded Missile Mesh
    this.mesh = new THREE.Group();
    const fillMat = mats.rocketBody;
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
    const tipMat = mats.warheadRed;

    // Body
    const bodyGeo = new THREE.PlaneGeometry(8, 26);
    const body = new THREE.Mesh(bodyGeo, fillMat);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), strokeMat);
    body.add(edges);
    this.mesh.add(body);

    // Warhead tip
    const tipShape = new THREE.Shape();
    tipShape.moveTo(-4, 13);
    tipShape.lineTo(4, 13);
    tipShape.lineTo(0, 24);
    tipShape.closePath();
    const tip = new THREE.Mesh(new THREE.ShapeGeometry(tipShape), tipMat);
    this.mesh.add(tip);

    // Fins
    const finShape = new THREE.Shape();
    finShape.moveTo(-4, -13);
    finShape.lineTo(-10, -18);
    finShape.lineTo(-4, -5);
    finShape.closePath();
    const finL = new THREE.Mesh(new THREE.ShapeGeometry(finShape), fillMat);
    this.mesh.add(finL);

    const finShapeR = new THREE.Shape();
    finShapeR.moveTo(4, -13);
    finShapeR.lineTo(10, -18);
    finShapeR.lineTo(4, -5);
    finShapeR.closePath();
    const finR = new THREE.Mesh(new THREE.ShapeGeometry(finShapeR), fillMat);
    this.mesh.add(finR);

    // Animated Booster Flame Cone on Enemy Missile tail!
    const flameShape = new THREE.Shape();
    flameShape.moveTo(-4, 0);
    flameShape.lineTo(4, 0);
    flameShape.lineTo(0, -24);
    flameShape.closePath();
    this.flameMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(flameShape),
      new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.92 })
    );
    const innerFlameShape = new THREE.Shape();
    innerFlameShape.moveTo(-2, 0);
    innerFlameShape.lineTo(2, 0);
    innerFlameShape.lineTo(0, -13);
    innerFlameShape.closePath();
    const innerFlame = new THREE.Mesh(
      new THREE.ShapeGeometry(innerFlameShape),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    innerFlame.position.z = 0.05;
    this.flameMesh.add(innerFlame);

    // Glowing halo on enemy missile thruster
    const mGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 44),
      new THREE.MeshBasicMaterial({
        map: mats.flameGlowTexture,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    mGlow.position.set(0, -10, -0.05);
    this.flameMesh.add(mGlow);

    this.flameMesh.position.set(0, -13, -0.05);
    this.mesh.add(this.flameMesh);

    this.mesh.position.set(this.x, this.y, 0);
    this.scene.add(this.mesh);
  }

  update(dt) {
    if (this.isDead) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.destroy(false);
      return;
    }

    // Check if fooled by player Countermeasure Thermal Flares!
    let aimX = this.target.x;
    let aimY = this.target.y;
    if (this.target.activeFlares && this.target.activeFlares.length > 0) {
      let bestDist = 420;
      let decoy = null;
      for (const f of this.target.activeFlares) {
        const fd = Math.hypot(f.x - this.x, f.y - this.y);
        if (fd < bestDist) {
          bestDist = fd;
          decoy = f;
        }
      }
      if (decoy) {
        aimX = decoy.x;
        aimY = decoy.y;
        if (bestDist < 22) {
          this.destroy(true);
          return;
        }
      }
    }

    // Lead target guidance tracking
    const dx = aimX - this.x;
    const dy = aimY - this.y;
    const targetAngle = Math.atan2(-dx, dy);

    // Smooth homing rotation towards rocket
    let diff = targetAngle - this.angle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;

    const turnRate = 2.4;
    this.angle += Math.sign(diff) * Math.min(Math.abs(diff), turnRate * dt);

    // Accelerate along forward angle
    const forwardX = -Math.sin(this.angle);
    const forwardY = Math.cos(this.angle);

    this.vx += forwardX * this.speed * dt * 2.8;
    this.vy += forwardY * this.speed * dt * 2.8;

    // Cap missile speed
    const currentSpeed = Math.hypot(this.vx, this.vy);
    if (currentSpeed > this.speed) {
      this.vx = (this.vx / currentSpeed) * this.speed;
      this.vy = (this.vy / currentSpeed) * this.speed;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.mesh.position.set(this.x, this.y, 0);
    this.mesh.rotation.z = this.angle;

    // Flicker enemy missile booster flame
    if (this.flameMesh) {
      this.flameMesh.scale.set(0.85 + Math.random() * 0.35, 0.8 + Math.random() * 0.65, 1);
    }

    // Emit enemy missile boost flame sparks & dense trailing smoke
    this.particles.emitMissileExhaust(
      this.x - forwardX * 16,
      this.y - forwardY * 16,
      forwardX,
      forwardY
    );

    // Terrain ground impact check
    if (this.y < terrain.getHeight(this.x) + 8) {
      this.destroy(true);
    }
  }

  destroy(withBlast = true) {
    if (this.isDead) return;
    this.isDead = true;
    this.scene.remove(this.mesh);
    if (withBlast) {
      sound.playExplosion();
      this.particles.emitExplosion(this.x, this.y, 35, 180);
    }
  }
}

export class DefenderBattery {
  constructor(scene, particles, x, y = 0, firerate = 2.5, missileSpeed = 240, isNight = false) {
    this.scene = scene;
    this.particles = particles;
    this.x = x;
    this.y = y;
    this.firerate = firerate;
    this.missileSpeed = missileSpeed;
    this.isNight = isNight;
    this.cooldown = 1.0;
    this.radarRange = 1150;
    this.activeMissiles = [];
    this.isDestroyed = false;
    this.hitRadius = 68;
    this.sweepTime = Math.random() * 10;

    this.mesh = new THREE.Group();
    this.scene.add(this.mesh);

    this.buildDefenderMesh();
    if (isNight) {
      this.searchlight = this.createSearchlight(0, 122);
      this.mesh.add(this.searchlight);
    }
    this.mesh.position.set(this.x, this.y, 0);

    // Targeting laser sight line
    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(this.x, this.y + 125, 0.5),
      new THREE.Vector3(this.x, this.y + 125, 0.5)
    ]);
    this.laserMat = new THREE.LineBasicMaterial({
      color: 0xf85149,
      transparent: true,
      opacity: 0
    });
    this.laserLine = new THREE.Line(laserGeo, this.laserMat);
    this.scene.add(this.laserLine);
  }

  buildDefenderMesh() {
    const fillMat = mats.concrete;
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b, linewidth: 2 });
    const darkMat = mats.darkMetal;

    // 1. Semi-circular shaded bunker dome
    const domeShape = new THREE.Shape();
    domeShape.absarc(0, 0, 75, 0, Math.PI, false);
    domeShape.lineTo(-75, 0);
    domeShape.closePath();

    const domeGeo = normalizeShapeUVs(new THREE.ShapeGeometry(domeShape));
    const dome = new THREE.Mesh(domeGeo, fillMat);
    const domeEdges = new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo), strokeMat);
    dome.add(domeEdges);
    this.mesh.add(dome);

    // 2. Central vertical tower pylon
    const towerGeo = new THREE.PlaneGeometry(36, 120);
    const tower = new THREE.Mesh(towerGeo, fillMat);
    tower.position.set(0, 60, 0.1);
    const towerEdges = new THREE.LineSegments(new THREE.EdgesGeometry(towerGeo), strokeMat);
    tower.add(towerEdges);
    this.mesh.add(tower);

    // 3. Central armored shield plate
    const shieldGeo = new THREE.PlaneGeometry(28, 80);
    const shield = new THREE.Mesh(shieldGeo, darkMat);
    shield.position.set(0, 45, 0.2);
    this.mesh.add(shield);

    // 4. Missile Launch Racks (Left & Right 4 tiers each, exactly as in plan.svg)
    this.rackPoints = [];
    const tiers = 4;
    const startY = 65;
    const spacingY = 22;

    for (let i = 0; i < tiers; i++) {
      const curY = startY + i * spacingY;

      // Left rack missile
      const leftRackGeo = new THREE.PlaneGeometry(34, 10);
      const leftRack = new THREE.Mesh(leftRackGeo, fillMat);
      leftRack.position.set(-36, curY, 0.15);
      leftRack.add(new THREE.LineSegments(new THREE.EdgesGeometry(leftRackGeo), strokeMat));
      this.mesh.add(leftRack);

      // Left missile tip
      const tipL = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-53, curY, 0.2),
        new THREE.Vector3(-45, curY + 6, 0.2),
        new THREE.Vector3(-45, curY - 6, 0.2)
      ]), new THREE.MeshBasicMaterial({ color: COLORS.accentRed }));
      this.mesh.add(tipL);

      this.rackPoints.push({ x: this.x - 45, y: this.y + curY + 10 });

      // Right rack missile
      const rightRackGeo = new THREE.PlaneGeometry(34, 10);
      const rightRack = new THREE.Mesh(rightRackGeo, fillMat);
      rightRack.position.set(36, curY, 0.15);
      rightRack.add(new THREE.LineSegments(new THREE.EdgesGeometry(rightRackGeo), strokeMat));
      this.mesh.add(rightRack);

      // Right missile tip
      const tipR = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(53, curY, 0.2),
        new THREE.Vector3(45, curY + 6, 0.2),
        new THREE.Vector3(45, curY - 6, 0.2)
      ]), new THREE.MeshBasicMaterial({ color: COLORS.accentRed }));
      this.mesh.add(tipR);

      this.rackPoints.push({ x: this.x + 45, y: this.y + curY + 10 });
    }
  }

  createSearchlight(ox, oy) {
    const pivot = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(210, 760),
      new THREE.MeshBasicMaterial({
        map: mats.searchlightBeamTexture,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    beam.position.set(0, 380, 0);
    pivot.add(beam);
    pivot.position.set(ox, oy, -0.5);
    return pivot;
  }

  update(dt, rocket) {
    this.sweepTime += dt;
    if (this.searchlight && !this.isDestroyed) {
      this.searchlight.rotation.z = Math.sin(this.sweepTime * 0.85) * 0.72;
    }
    // Update active missiles
    for (let i = this.activeMissiles.length - 1; i >= 0; i--) {
      const missile = this.activeMissiles[i];
      missile.update(dt);
      if (missile.isDead) {
        this.activeMissiles.splice(i, 1);
      }
    }

    if (this.isDestroyed || rocket.isDestroyed) {
      this.laserMat.opacity = 0;
      return;
    }

    // Check radar distance to rocket (only engage once launched!)
    const dist = Math.hypot(rocket.x - this.x, rocket.y - this.y);
    if (rocket.hasLaunched && dist < this.radarRange && rocket.y > this.y + 30) {
      // Paint red targeting laser line onto player rocket
      const posAttr = this.laserLine.geometry.attributes.position;
      posAttr.setXYZ(0, this.x, this.y + 125, 0.5);
      posAttr.setXYZ(1, rocket.x, rocket.y, 0.5);
      posAttr.needsUpdate = true;

      this.cooldown -= dt;
      // Laser intensifies as lock-on nears firing
      const lockProgress = Math.max(0, 1 - this.cooldown / this.firerate);
      this.laserMat.opacity = 0.12 + lockProgress * 0.65;

      if (this.cooldown <= 0) {
        this.fireMissile(rocket);
        this.cooldown = this.firerate + (Math.random() * 0.4 - 0.2);
      }
    } else {
      this.laserMat.opacity = 0;
    }
  }

  fireMissile(rocket) {
    if (this.activeMissiles.length >= 6) return;

    // Select launch rack point closest to player side
    const p = this.rackPoints[Math.floor(Math.random() * this.rackPoints.length)];
    const missile = new InterceptorMissile(this.scene, this.particles, p.x, p.y, rocket, this.missileSpeed);
    this.activeMissiles.push(missile);

    sound.playMissileLaunch();
    sound.playWarning();

    // Launch flare/smoke
    this.particles.emitExplosion(p.x, p.y, 16, 90);
  }

  clear() {
    for (const m of this.activeMissiles) {
      m.destroy(false);
    }
    this.activeMissiles = [];
  }

  explode() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.mesh.visible = false;
    if (this.laserMat) this.laserMat.opacity = 0;
    sound.playExplosion();
    this.particles.emitExplosion(this.x, this.y + 45, 95, 340, true);
  }

  destroy() {
    this.clear();
    this.scene.remove(this.mesh);
    if (this.laserLine) {
      this.scene.remove(this.laserLine);
    }
  }
}

// Rapid-Fire AA Flak Tracer Shell
export class FlakShell {
  constructor(scene, particles, x, y, vx, vy, fuseTime = 1.6) {
    this.scene = scene;
    this.particles = particles;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.fuseTime = fuseTime;
    this.isDead = false;
    this.hitRadius = 11;

    this.mesh = new THREE.Group();
    const angle = Math.atan2(vy, vx);
    // Glowing tracer streak
    const core = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 3.5),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 14),
      new THREE.MeshBasicMaterial({
        map: mats.flameGlowTexture,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.mesh.add(core, glow);
    this.mesh.position.set(this.x, this.y, 1.5);
    this.mesh.rotation.z = angle;
    this.scene.add(this.mesh);
  }

  update(dt) {
    if (this.isDead) return;
    this.fuseTime -= dt;
    this.vy -= 45 * dt; // slight ballistic drop
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.mesh.position.set(this.x, this.y, 1.5);
    this.mesh.rotation.z = Math.atan2(this.vy, this.vx);

    if (this.fuseTime <= 0 || this.y < terrain.getHeight(this.x) + 4) {
      this.destroy(true);
    }
  }

  destroy(withFlakBurst = true) {
    if (this.isDead) return;
    this.isDead = true;
    this.scene.remove(this.mesh);
    if (withFlakBurst) {
      // Classic black-orange mid-air AA flak puff!
      this.particles.emitFirePuff(this.x, this.y, 0, 0, 12, 42, 0.16, 0xff9f1c, 0.9);
      this.particles.emitSmokePuff(this.x, this.y, 0, 10, 16, 48, 0.9, 0.85, 0x1e242b, 8);
    }
  }
}

// Anti-Aircraft Flak / Dual-Barrel Autocannon Defender Turret
export class AAGunBattery {
  constructor(scene, particles, x, y = 0, firerate = 2.0, shellSpeed = 520, isNight = false) {
    this.scene = scene;
    this.particles = particles;
    this.x = x;
    this.y = y;
    this.firerate = firerate;
    this.shellSpeed = shellSpeed;
    this.isNight = isNight;
    this.radarRange = 1350;
    this.activeMissiles = [];
    this.isDestroyed = false;
    this.hitRadius = 56;
    this.turretAngle = Math.PI / 2;
    this.burstCooldown = 1.0;
    this.burstRemaining = 0;
    this.shotTimer = 0;

    this.mesh = new THREE.Group();
    this.scene.add(this.mesh);
    this.buildAAGunMesh();
    if (isNight) {
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(185, 680),
        new THREE.MeshBasicMaterial({
          map: mats.searchlightBeamTexture,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      beam.rotation.z = -Math.PI / 2;
      beam.position.set(356, 0, -0.3);
      this.barrelPivot.add(beam);
    }
    this.mesh.position.set(this.x, this.y, 0);
  }

  buildAAGunMesh() {
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });

    // Concrete reinforced bunker pedestal
    const baseShape = new THREE.Shape();
    baseShape.moveTo(-62, 0);
    baseShape.lineTo(62, 0);
    baseShape.lineTo(44, 34);
    baseShape.lineTo(-44, 34);
    baseShape.closePath();
    const baseGeo = normalizeShapeUVs(new THREE.ShapeGeometry(baseShape));
    const base = new THREE.Mesh(baseGeo, mats.concrete);
    base.add(new THREE.LineSegments(new THREE.EdgesGeometry(baseGeo), strokeMat));
    this.mesh.add(base);

    // Armored rotating turret cupola
    const domeShape = new THREE.Shape();
    domeShape.absarc(0, 34, 34, 0, Math.PI, false);
    domeShape.closePath();
    const domeGeo = normalizeShapeUVs(new THREE.ShapeGeometry(domeShape));
    const dome = new THREE.Mesh(domeGeo, mats.darkMetal);
    dome.add(new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo), strokeMat));
    this.mesh.add(dome);

    // Rotating Dual Autocannon Barrels Pivot
    this.barrelPivot = new THREE.Group();
    this.barrelPivot.position.set(0, 48, 0.2);

    for (const offsetY of [-4.5, 4.5]) {
      const barrelGeo = new THREE.PlaneGeometry(58, 5);
      const barrel = new THREE.Mesh(barrelGeo, mats.darkMetal);
      barrel.position.set(29, offsetY, 0);
      barrel.add(new THREE.LineSegments(new THREE.EdgesGeometry(barrelGeo), strokeMat));
      this.barrelPivot.add(barrel);
    }

    // Muzzle brake cuff
    const cuff = new THREE.Mesh(new THREE.PlaneGeometry(8, 16), mats.concrete);
    cuff.position.set(52, 0, 0.05);
    this.barrelPivot.add(cuff);

    this.mesh.add(this.barrelPivot);
  }

  createSearchlight(ox, oy) {
    const pivot = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(210, 760),
      new THREE.MeshBasicMaterial({
        map: mats.searchlightBeamTexture,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    beam.position.set(0, 380, 0);
    pivot.add(beam);
    pivot.position.set(ox, oy, -0.5);
    return pivot;
  }

  update(dt, rocket) {
    this.sweepTime += dt;
    if (this.searchlight && !this.isDestroyed) {
      this.searchlight.rotation.z = Math.sin(this.sweepTime * 0.85) * 0.72;
    }
    for (let i = this.activeMissiles.length - 1; i >= 0; i--) {
      const s = this.activeMissiles[i];
      s.update(dt);
      if (s.isDead) this.activeMissiles.splice(i, 1);
    }

    if (this.isDestroyed || rocket.isDestroyed || !rocket.hasLaunched) return;

    const dx = rocket.x - this.x;
    const dy = rocket.y - (this.y + 48);
    const dist = Math.hypot(dx, dy);

    if (dist < this.radarRange && rocket.y > this.y + 30) {
      // Lead target prediction for realistic AA gun aiming!
      const timeToTarget = dist / this.shellSpeed;
      const leadX = (rocket.x + rocket.vx * timeToTarget * 0.65) - this.x;
      const leadY = (rocket.y + rocket.vy * timeToTarget * 0.65) - (this.y + 48);
      const desiredAngle = Math.max(0.18, Math.min(Math.PI - 0.18, Math.atan2(leadY, leadX)));

      // Smooth turret tracking
      const diff = desiredAngle - this.turretAngle;
      this.turretAngle += Math.sign(diff) * Math.min(Math.abs(diff), 3.4 * dt);
      this.barrelPivot.rotation.z = this.turretAngle;

      // Rapid 4-round flak bursts
      if (this.burstRemaining > 0) {
        this.shotTimer -= dt;
        if (this.shotTimer <= 0) {
          this.fireShell(timeToTarget);
          this.burstRemaining--;
          this.shotTimer = 0.14;
        }
      } else {
        this.burstCooldown -= dt;
        if (this.burstCooldown <= 0 && Math.abs(diff) < 0.25) {
          this.burstRemaining = 4;
          this.shotTimer = 0;
          this.burstCooldown = Math.max(1.2, this.firerate * 0.85);
        }
      }
    }
  }

  fireShell(estTime) {
    const spread = (Math.random() - 0.5) * 0.11;
    const a = this.turretAngle + spread;
    const muzzleX = this.x + Math.cos(a) * 58;
    const muzzleY = this.y + 48 + Math.sin(a) * 58;
    const vx = Math.cos(a) * this.shellSpeed;
    const vy = Math.sin(a) * this.shellSpeed;
    const fuse = Math.max(0.55, Math.min(2.6, estTime * (0.95 + Math.random() * 0.25)));

    const shell = new FlakShell(this.scene, this.particles, muzzleX, muzzleY, vx, vy, fuse);
    this.activeMissiles.push(shell);

    sound.playAAGun();
    // Muzzle flash & gun smoke
    this.particles.emitFirePuff(muzzleX, muzzleY, vx * 0.08, vy * 0.08, 12, 34, 0.1, 0xffe066, 0.95);
    this.particles.emitSmokePuff(muzzleX, muzzleY, vx * 0.05, vy * 0.05 + 15, 8, 24, 0.5, 0.55, 0xcbd5e1, 10);
  }

  clear() {
    for (const s of this.activeMissiles) s.destroy(false);
    this.activeMissiles = [];
  }

  explode() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.mesh.visible = false;
    if (this.laserMat) this.laserMat.opacity = 0;
    sound.playExplosion();
    this.particles.emitExplosion(this.x, this.y + 45, 95, 340, true);
  }

  destroy() {
    this.clear();
    this.scene.remove(this.mesh);
  }
}
