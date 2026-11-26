import * as THREE from 'three';
import { terrain } from './Terrain.js';
import { mats } from '../engine/Materials.js';
import { sound } from '../engine/Sound.js';
import { WorldProp } from './WorldEntities.js';

// Incoming enemy ballistic / cruise / MIRV threat
class IncomingThreat {
  constructor(scene, particles, opts = {}) {
    this.scene = scene;
    this.particles = particles;
    this.type = opts.type || 'ballistic'; // 'ballistic' | 'mirv' | 'sub'
    this.x = opts.x ?? 720;
    this.y = opts.y ?? 580;
    this.vx = opts.vx ?? -160;
    this.vy = opts.vy ?? -60;
    this.splitTimer = this.type === 'mirv' ? (2.2 + Math.random() * 1.1) : -1;
    this.hasSplit = false;
    this.hitRadius = this.type === 'mirv' ? 20 : 15;
    this.damage = this.type === 'mirv' ? 28 : this.type === 'sub' ? 14 : 18;
    this.points = this.type === 'mirv' ? 250 : this.type === 'sub' ? 80 : 100;
    this.isDead = false;
    this.trailTimer = 0;

    this.mesh = new THREE.Group();
    const color = this.type === 'mirv' ? 0xf97316 : 0xf85149;
    const size = this.type === 'mirv' ? 1.35 : this.type === 'sub' ? 0.85 : 1.0;

    const cone = new THREE.Shape();
    cone.moveTo(-4 * size, -9 * size);
    cone.lineTo(4 * size, -9 * size);
    cone.lineTo(0, 10 * size);
    cone.closePath();
    const body = new THREE.Mesh(
      new THREE.ShapeGeometry(cone),
      new THREE.MeshBasicMaterial({ color })
    );

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(26 * size, 26 * size),
      new THREE.MeshBasicMaterial({
        map: mats.flameGlowTexture,
        color,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    glow.position.set(0, -6 * size, -0.05);

    this.mesh.add(body, glow);
    this.mesh.position.set(this.x, this.y, 2.5);
    this.mesh.rotation.z = Math.atan2(-this.vx, this.vy);
    this.scene.add(this.mesh);
  }

  update(dt, onMirvSplit) {
    if (this.isDead) return;
    this.vy -= 42 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.mesh.position.set(this.x, this.y, 2.5);
    this.mesh.rotation.z = Math.atan2(-this.vx, this.vy);

    if (this.type === 'mirv' && !this.hasSplit) {
      this.splitTimer -= dt;
      if (this.splitTimer <= 0 && this.y > 220) {
        this.hasSplit = true;
        if (onMirvSplit) onMirvSplit(this);
        this.destroy(false);
        return;
      }
    }

    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = 0.03;
      this.particles.emitFirePuff(this.x, this.y, 0, 0, 4, 8, 0.14, this.type === 'mirv' ? 0xf97316 : 0xef4444, 0.75);
      this.particles.emitSmokePuff(this.x, this.y, 0, 4, 4, 14, 0.85, 0.38, 0x94a3b8, 3);
    }
  }

  destroy(withExplosion = true) {
    if (this.isDead) return;
    this.isDead = true;
    this.scene.remove(this.mesh);
    if (withExplosion) {
      sound.playExplosion();
      this.particles.emitExplosion(this.x, this.y, 42, 190);
    }
  }

  remove() {
    this.scene.remove(this.mesh);
  }
}

// Player-fired Iron Dome Tamir Interceptor Missile
class TamirInterceptor {
  constructor(scene, particles, startX, startY, targetX, targetY, lockedThreat = null) {
    this.scene = scene;
    this.particles = particles;
    this.x = startX;
    this.y = startY;
    this.targetX = targetX;
    this.targetY = targetY;
    this.lockedThreat = lockedThreat;

    const dx = targetX - startX;
    const dy = targetY - startY;
    this.angle = Math.atan2(-dx, dy) + (Math.random() - 0.5) * 0.18;
    this.speed = 460;
    this.vx = -Math.sin(this.angle) * 260;
    this.vy = Math.cos(this.angle) * 260;
    this.life = 4.5;
    this.isDead = false;
    this.trailTimer = 0;

    this.mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 15),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshBasicMaterial({
        map: mats.flameGlowTexture,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    glow.position.set(0, -8, -0.05);
    this.mesh.add(body, glow);
    this.mesh.position.set(this.x, this.y, 2.8);
    this.mesh.rotation.z = this.angle;
    this.scene.add(this.mesh);
  }

  update(dt, threats) {
    if (this.isDead) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.detonate();
      return;
    }

    // Re-acquire nearest threat if locked threat died or none was locked initially
    if (!this.lockedThreat || this.lockedThreat.isDead) {
      let best = null;
      let bestD = 260;
      for (const th of threats) {
        if (th.isDead) continue;
        const d = Math.hypot(th.x - this.x, th.y - this.y);
        if (d < bestD) {
          bestD = d;
          best = th;
        }
      }
      if (best) this.lockedThreat = best;
    }

    const tx = (this.lockedThreat && !this.lockedThreat.isDead) ? this.lockedThreat.x : this.targetX;
    const ty = (this.lockedThreat && !this.lockedThreat.isDead) ? this.lockedThreat.y : this.targetY;

    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);

    const desiredAngle = Math.atan2(-dx, dy);
    let diff = desiredAngle - this.angle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.angle += Math.sign(diff) * Math.min(Math.abs(diff), 6.2 * dt);

    const fx = -Math.sin(this.angle);
    const fy = Math.cos(this.angle);
    this.vx += fx * 980 * dt;
    this.vy += fy * 980 * dt;
    const spd = Math.hypot(this.vx, this.vy);
    if (spd > this.speed) {
      this.vx = (this.vx / spd) * this.speed;
      this.vy = (this.vy / spd) * this.speed;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.mesh.position.set(this.x, this.y, 2.8);
    this.mesh.rotation.z = this.angle;

    // Iconic Iron Dome dense white curved smoke trail!
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = 0.018;
      this.particles.emitSmokePuff(this.x, this.y, 0, 4, 4, 14, 1.1, 0.55, 0xf1f5f9, 4);
    }

    // Proximity fuse detonation!
    if (dist < 26) {
      this.detonate();
    }
  }

  detonate() {
    if (this.isDead) return;
    this.isDead = true;
    this.scene.remove(this.mesh);
    sound.playExplosion();
    this.particles.emitFirePuff(this.x, this.y, 0, 0, 10, 42, 0.22, 0x38bdf8, 0.95);
    this.particles.emitExplosion(this.x, this.y, 28, 160);
  }

  remove() {
    this.scene.remove(this.mesh);
  }
}

export class IronDomeMode {
  constructor(renderer, particles) {
    this.renderer = renderer;
    this.scene = renderer.scene;
    this.particles = particles;

    this.active = false;
    this.wave = 1;
    this.score = 0;
    this.intercepts = 0;
    this.cityHp = 100;
    this.maxAmmo = 12;
    this.ammo = 12;
    this.reloadTimer = 0;

    this.waveRemainingToSpawn = 0;
    this.spawnTimer = 0;
    this.wavePauseTimer = 0;

    this.threats = [];
    this.interceptors = [];
    this.cityProps = [];
    this.batteries = [];
    this.searchlights = [];
    this.sweepTime = 0;
  }

  start() {
    this.clear();
    this.active = true;
    this.wave = 1;
    this.score = 0;
    this.intercepts = 0;
    this.cityHp = 100;
    this.ammo = this.maxAmmo;
    this.reloadTimer = 0;

    // Configure flat coastal/valley city skyline at x = -600..+600 under Night Ops!
    terrain.configure(7, [-260, 260], 0, true);
    this.renderer.setBlueprintMode(false);
    this.renderer.setTimeOfDay('night');
    this.renderer.rebuildTerrainMesh(terrain, 0);
    this.renderer.camera.position.set(0, 250, 100);
    this.renderer.setCameraTarget(0, 250);
    this.renderer.setTargetZoom(0.92);

    // Build illuminated city buildings + 2 Iron Dome launcher batteries
    const cityXs = [-430, -355, -155, -90, -25, 45, 115, 345, 420];
    for (const cx of cityXs) {
      this.cityProps.push(new WorldProp(this.scene, this.particles, {
        type: Math.abs(cx) === 155 ? 'tower' : 'building',
        x: cx,
        scale: 0.9 + Math.abs(Math.sin(cx * 0.05)) * 0.35,
        isNight: true
      }));
    }

    for (const bx of [-250, 250]) {
      const by = terrain.getHeight(bx);
      const bGroup = new THREE.Group();
      const base = new THREE.Mesh(new THREE.PlaneGeometry(58, 16), mats.concrete);
      base.position.set(0, 8, 0);
      const pod = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), mats.darkMetal);
      pod.position.set(0, 24, 0.1);
      pod.rotation.z = bx < 0 ? -0.35 : 0.35;
      bGroup.add(base, pod);

      // Sweeping volumetric searchlight
      const lightPivot = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 740),
        new THREE.MeshBasicMaterial({
          map: mats.searchlightBeamTexture,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      beam.position.set(0, 370, 0);
      lightPivot.add(beam);
      lightPivot.position.set(0, 24, -0.5);
      bGroup.add(lightPivot);

      bGroup.position.set(bx, by, 0.2);
      this.scene.add(bGroup);
      this.batteries.push({ x: bx, y: by + 28, mesh: bGroup });
      this.searchlights.push(lightPivot);
    }

    this.startWave(1);
  }

  startWave(num) {
    this.wave = num;
    this.waveRemainingToSpawn = 5 + num * 3;
    this.spawnTimer = 0.7;
    this.wavePauseTimer = 0;
  }

  fireAtWorldPos(wx, wy) {
    if (!this.active || this.ammo <= 0 || this.cityHp <= 0) return false;
    this.ammo--;
    sound.playFlare();

    // Pick closest battery
    let bestBat = this.batteries[0];
    let bestDist = Infinity;
    for (const b of this.batteries) {
      const d = Math.abs(wx - b.x);
      if (d < bestDist) {
        bestDist = d;
        bestBat = b;
      }
    }

    // Auto-snap lock onto closest threat near the click (180px assist radius!)
    let locked = null;
    let lockDist = 185;
    for (const th of this.threats) {
      if (th.isDead) continue;
      const d = Math.hypot(th.x - wx, th.y - wy);
      if (d < lockDist) {
        lockDist = d;
        locked = th;
      }
    }

    this.interceptors.push(new TamirInterceptor(
      this.scene,
      this.particles,
      bestBat.x,
      bestBat.y,
      wx,
      Math.max(80, wy),
      locked
    ));
    return true;
  }

  spawnThreat() {
    const fromRight = Math.random() > 0.35;
    const startX = fromRight ? (580 + Math.random() * 240) : -(580 + Math.random() * 240);
    const startY = 480 + Math.random() * 190;
    const targetX = (Math.random() - 0.5) * 760;
    const targetY = terrain.getHeight(targetX);

    const flightTime = Math.max(3.0, 5.4 - this.wave * 0.22) + Math.random() * 1.1;
    const vx = (targetX - startX) / flightTime;
    const vy = (targetY - startY + 0.5 * 42 * flightTime * flightTime) / flightTime;

    const isMirv = this.wave >= 2 && Math.random() < Math.min(0.4, 0.14 + this.wave * 0.05);
    this.threats.push(new IncomingThreat(this.scene, this.particles, {
      type: isMirv ? 'mirv' : 'ballistic',
      x: startX,
      y: startY,
      vx,
      vy
    }));
  }

  update(dt, onCityHit, onGameOver) {
    if (!this.active) return;

    this.sweepTime += dt;
    this.searchlights.forEach((sl, idx) => {
      sl.rotation.z = Math.sin(this.sweepTime * 0.75 + idx * 2.1) * 0.68;
    });

    // Auto-recharge interceptor ammo
    if (this.ammo < this.maxAmmo) {
      this.reloadTimer += dt;
      if (this.reloadTimer >= 0.85) {
        this.reloadTimer = 0;
        this.ammo++;
      }
    }

    // Wave spawning
    if (this.waveRemainingToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnThreat();
        this.waveRemainingToSpawn--;
        this.spawnTimer = Math.max(0.45, 1.55 - this.wave * 0.12) + Math.random() * 0.45;
      }
    } else if (this.threats.length === 0) {
      this.wavePauseTimer += dt;
      if (this.wavePauseTimer >= 2.2) {
        this.cityHp = Math.min(100, this.cityHp + 10);
        this.score += 300;
        this.startWave(this.wave + 1);
      }
    }

    // Update incoming threats
    for (let i = this.threats.length - 1; i >= 0; i--) {
      const th = this.threats[i];
      th.update(dt, (mirv) => {
        // Split into 3 sub-munitions if not intercepted in time!
        for (const spread of [-65, 0, 65]) {
          this.threats.push(new IncomingThreat(this.scene, this.particles, {
            type: 'sub',
            x: mirv.x,
            y: mirv.y,
            vx: mirv.vx + spread,
            vy: mirv.vy + 15
          }));
        }
      });

      if (!th.isDead && th.y <= terrain.getHeight(th.x) + 12) {
        th.destroy(true);
        terrain.carveCrater(th.x, 38, 16);
        this.cityHp = Math.max(0, this.cityHp - th.damage);
        if (onCityHit) onCityHit();
        if (this.cityHp <= 0 && onGameOver) {
          this.active = false;
          onGameOver();
          return;
        }
      }
      if (th.isDead) {
        this.threats.splice(i, 1);
      }
    }

    // Update interceptors & check mid-air intercepts (blast radius 64px!)
    for (let i = this.interceptors.length - 1; i >= 0; i--) {
      const ic = this.interceptors[i];
      ic.update(dt, this.threats);

      if (ic.isDead) {
        // Proximity blast destroys all threats within 68px!
        for (const th of this.threats) {
          if (th.isDead) continue;
          if (Math.hypot(th.x - ic.x, th.y - ic.y) <= 68) {
            th.destroy(true);
            this.intercepts++;
            this.score += th.points;
          }
        }
        this.interceptors.splice(i, 1);
      } else {
        for (const th of this.threats) {
          if (th.isDead) continue;
          if (Math.hypot(th.x - ic.x, th.y - ic.y) <= 28) {
            ic.detonate();
            th.destroy(true);
            this.intercepts++;
            this.score += th.points;
            break;
          }
        }
        if (ic.isDead) {
          this.interceptors.splice(i, 1);
        }
      }
    }
  }

  clear() {
    this.active = false;
    for (const th of this.threats) th.remove();
    for (const ic of this.interceptors) ic.remove();
    for (const p of this.cityProps) this.scene.remove(p.mesh);
    for (const b of this.batteries) this.scene.remove(b.mesh);
    this.threats = [];
    this.interceptors = [];
    this.cityProps = [];
    this.batteries = [];
    this.searchlights = [];
  }
}
