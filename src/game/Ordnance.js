import * as THREE from 'three';
import { terrain } from './Terrain.js';
import { mats } from '../engine/Materials.js';
import { sound } from '../engine/Sound.js';

// Independent reentry warhead deployed by a MIRV Cluster Warhead ([C])
export class MirvWarhead {
  constructor(scene, particles, x, y, vx, vy) {
    this.scene = scene;
    this.particles = particles;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.angle = Math.atan2(-vx, vy);
    this.hitRadius = 12;
    this.blastRadius = 145;
    this.isDead = false;
    this.life = 14.0;
    this.trailTimer = 0;

    this.mesh = new THREE.Group();
    const cone = new THREE.Shape();
    cone.moveTo(-4.5, -8);
    cone.lineTo(4.5, -8);
    cone.lineTo(0, 10);
    cone.closePath();
    const body = new THREE.Mesh(
      new THREE.ShapeGeometry(cone),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    const tip = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    tip.position.set(0, 5, 0.05);

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({
        map: mats.flameGlowTexture,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    glow.position.set(0, -6, -0.05);

    this.mesh.add(body, tip, glow);
    this.mesh.position.set(this.x, this.y, 2.2);
    this.mesh.rotation.z = this.angle;
    this.scene.add(this.mesh);
  }

  update(dt, wind, targets, defenders) {
    if (this.isDead) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.detonate();
      return;
    }

    // Gravity + wind
    this.vy -= 175 * dt;
    this.vx += (wind || 0) * 0.25 * dt;

    // Terminal homing onto nearest active target (or defender) within 560px!
    let lock = null;
    let bestDist = 560;
    for (const t of targets) {
      if (t.isDestroyed) continue;
      const d = Math.hypot(t.targetCenter.x - this.x, t.targetCenter.y - this.y);
      if (d < bestDist) {
        bestDist = d;
        lock = t.targetCenter;
      }
    }
    if (!lock) {
      for (const def of defenders) {
        if (def.isDestroyed) continue;
        const d = Math.hypot(def.x - this.x, (def.y + 40) - this.y);
        if (d < 420 && d < bestDist) {
          bestDist = d;
          lock = { x: def.x, y: def.y + 40 };
        }
      }
    }

    if (lock) {
      const dx = lock.x - this.x;
      const dy = lock.y - this.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const speed = Math.max(260, Math.hypot(this.vx, this.vy));
      const desiredVx = (dx / len) * speed;
      const desiredVy = (dy / len) * speed;
      const blend = Math.min(1, dt * 3.2);
      this.vx += (desiredVx - this.vx) * blend;
      this.vy += (desiredVy - this.vy) * blend;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle = Math.atan2(-this.vx, this.vy);
    this.mesh.position.set(this.x, this.y, 2.2);
    this.mesh.rotation.z = this.angle;

    // Reentry streak trail
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = 0.025;
      this.particles.emitFirePuff(this.x, this.y, -this.vx * 0.05, -this.vy * 0.05, 5, 10, 0.14, 0xfb923c, 0.75);
      this.particles.emitSmokePuff(this.x, this.y, 0, 6, 4, 15, 0.7, 0.45, 0xcbd5e1, 4);
    }

    if (this.y <= terrain.getHeight(this.x) + 6) {
      this.detonate();
    }
  }

  detonate() {
    if (this.isDead) return;
    this.isDead = true;
    this.scene.remove(this.mesh);
    sound.playExplosion();
    terrain.carveCrater(this.x, 42, 20);
    this.particles.emitExplosion(this.x, this.y, 55, 240);
    this.particles.emitTerrainDebris(this.x, this.y + 4, 14, 1.1);
  }

  remove() {
    this.scene.remove(this.mesh);
  }
}

// Unguided MLRS Salvo Ballistic Rocket (fires in rapid 5x barrage!)
export class SalvoRocket {
  constructor(scene, particles, x, y, angle, initialSpeed, burnTime = 1.65, thrustAccel = 360) {
    this.scene = scene;
    this.particles = particles;
    this.x = x;
    this.y = y;
    this.angle = angle;
    const fx = -Math.sin(angle);
    const fy = Math.cos(angle);
    this.vx = fx * initialSpeed;
    this.vy = fy * initialSpeed;
    this.burnTime = burnTime;
    this.thrustAccel = thrustAccel;
    this.hitRadius = 11;
    this.blastRadius = 140;
    this.isDead = false;
    this.life = 18.0;
    this.trailTimer = 0;

    this.mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 22),
      mats.rocketBody
    );
    const nose = new THREE.Shape();
    nose.moveTo(-2.75, 11);
    nose.lineTo(2.75, 11);
    nose.lineTo(0, 19);
    nose.closePath();
    const noseMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(nose),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    this.flameMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 22),
      new THREE.MeshBasicMaterial({
        map: mats.flameGlowTexture,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.flameMesh.position.set(0, -16, -0.05);

    this.mesh.add(body, noseMesh, this.flameMesh);
    this.mesh.position.set(this.x, this.y, 1.8);
    this.mesh.rotation.z = this.angle;
    this.scene.add(this.mesh);
  }

  update(dt, wind) {
    if (this.isDead) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.detonate();
      return;
    }

    if (this.burnTime > 0) {
      this.burnTime -= dt;
      const fx = -Math.sin(this.angle);
      const fy = Math.cos(this.angle);
      this.vx += fx * this.thrustAccel * dt;
      this.vy += fy * this.thrustAccel * dt;
      this.flameMesh.visible = true;
      this.flameMesh.scale.set(0.9 + Math.random() * 0.3, 0.8 + Math.random() * 0.5, 1);
    } else {
      this.flameMesh.visible = false;
    }

    // Gravity + wind + slight drag
    this.vy -= 170 * dt;
    this.vx += (wind || 0) * 0.35 * dt;
    const drag = Math.pow(0.996, dt * 60);
    this.vx *= drag;
    this.vy *= drag;

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle = Math.atan2(-this.vx, this.vy);
    this.mesh.position.set(this.x, this.y, 1.8);
    this.mesh.rotation.z = this.angle;

    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = this.burnTime > 0 ? 0.022 : 0.055;
      if (this.burnTime > 0) {
        this.particles.emitFirePuff(this.x, this.y, -this.vx * 0.05, -this.vy * 0.05, 5, 10, 0.12, 0xfb923c, 0.7);
      }
      this.particles.emitSmokePuff(this.x, this.y, 0, 5, 5, 18, 0.9, 0.45, 0xe2e8f0, 5);
    }

    if (this.y <= terrain.getHeight(this.x) + 6) {
      this.detonate();
    }
  }

  detonate() {
    if (this.isDead) return;
    this.isDead = true;
    this.scene.remove(this.mesh);
    sound.playExplosion();
    terrain.carveCrater(this.x, 38, 18);
    this.particles.emitExplosion(this.x, this.y, 48, 220);
    this.particles.emitTerrainDebris(this.x, this.y + 4, 12, 1.0);
  }

  remove() {
    this.scene.remove(this.mesh);
  }
}

// Pre-launch Ballistic Aiming Arc Preview (visible on Artillery/Railgun or with Ballistic Nose!)
export class TrajectoryPreview {
  constructor(scene) {
    this.scene = scene;
    this.pointsCount = 46;
    const positions = new Float32Array(this.pointsCount * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.mat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      dashSize: 16,
      gapSize: 12,
      transparent: true,
      opacity: 0.65
    });
    this.line = new THREE.Line(this.geo, this.mat);
    this.line.visible = false;
    this.scene.add(this.line);
  }

  update(rocket, launcher, wind) {
    const show = !rocket.hasLaunched && !rocket.isDestroyed &&
      (launcher.def.canAim || rocket.guidanceMode === 'ballistic');
    this.line.visible = show;
    if (!show) return;

    this.mat.color.setHex(rocket.guidanceMode === 'ballistic' ? 0xf59e0b : 0x38bdf8);

    let x = rocket.x;
    let y = rocket.y;
    const angle = rocket.angle;
    const fx = -Math.sin(angle);
    const fy = Math.cos(angle);
    const boost = launcher.def.initialBoost || 0;
    let vx = fx * boost;
    let vy = fy * boost;

    const mass = Math.max(12, rocket.mass || 40);
    const thrustAccel = (rocket.thrust * 24) / mass;
    let fuel = rocket.fuel;
    const burnRate = rocket.burnRate || 11;
    const simDt = 0.095;

    const posAttr = this.geo.attributes.position;
    for (let i = 0; i < this.pointsCount; i++) {
      posAttr.setXYZ(i, x, y, 2.8);
      if (fuel > 0) {
        const curAngle = Math.hypot(vx, vy) > 25 ? Math.atan2(-vx, vy) : angle;
        vx += -Math.sin(curAngle) * thrustAccel * simDt;
        vy += Math.cos(curAngle) * thrustAccel * simDt;
        fuel = Math.max(0, fuel - burnRate * simDt);
      }
      vy -= 170 * simDt;
      vx += (wind || 0) * 0.35 * simDt;
      const d = Math.pow(rocket.drag || 0.994, simDt * 60);
      vx *= d;
      vy *= d;
      x += vx * simDt;
      y += vy * simDt;
    }
    posAttr.needsUpdate = true;
    this.line.computeLineDistances();
  }

  hide() {
    this.line.visible = false;
  }
}
