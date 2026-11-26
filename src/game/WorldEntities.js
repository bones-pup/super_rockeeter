import * as THREE from 'three';
import { terrain } from './Terrain.js';
import { mats } from '../engine/Materials.js';
import { sound } from '../engine/Sound.js';
import { COLORS } from './Constants.js';

export class GroundVehicle {
  constructor(scene, particles, opts = {}) {
    this.scene = scene;
    this.particles = particles;
    this.type = opts.type || 'tank'; // 'tank' | 'commandTank' | 'truck' | 'jeep'
    this.faction = opts.faction || 'enemy'; // 'friendly' | 'enemy'
    this.isTarget = !!opts.isTarget;
    this.isNight = !!opts.isNight;

    this.x = opts.x ?? 800;
    this.y = terrain.getHeight(this.x);
    this.minX = opts.minX ?? (this.x - 450);
    this.maxX = opts.maxX ?? (this.x + 450);
    this.dir = opts.dir ?? (this.faction === 'friendly' ? 1 : -1);
    this.speed = opts.speed ?? (
      this.type === 'jeep' ? 56
      : this.type === 'truck' ? 38
      : this.type === 'commandTank' ? 30
      : 26
    );

    this.hitRadius = this.type === 'jeep' ? 24 : this.type === 'truck' ? 34 : 42;
    this.targetCenter = { x: this.x, y: this.y + 18 };
    this.isDestroyed = false;
    this.dustTimer = Math.random() * 0.4;
    this.smokeTimer = 0;
    this.corePulseTime = 0;

    this.mesh = new THREE.Group();
    this.chassis = new THREE.Group();
    this.mesh.add(this.chassis);
    this.buildVisuals();

    this.chassis.scale.x = this.dir;
    this.mesh.position.set(this.x, this.y, this.isTarget ? 0.2 : -0.4);
    this.scene.add(this.mesh);
  }

  buildVisuals() {
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x0f172a });
    const darkMat = mats.darkMetal;
    const isFriendly = this.faction === 'friendly';

    if (this.type === 'tank' || this.type === 'commandTank') {
      const hullColor = this.type === 'commandTank'
        ? 0x4b5563
        : isFriendly ? 0x3b5c49 : 0x434d3b;
      const hullMat = new THREE.MeshBasicMaterial({ color: hullColor });
      const turretMat = new THREE.MeshBasicMaterial({
        color: this.type === 'commandTank' ? 0x374151 : (isFriendly ? 0x2f4a3b : 0x353e2f)
      });

      // Tracks housing
      const trackGeo = new THREE.PlaneGeometry(58, 12);
      const tracks = new THREE.Mesh(trackGeo, darkMat);
      tracks.position.set(0, 6, 0);
      tracks.add(new THREE.LineSegments(new THREE.EdgesGeometry(trackGeo), strokeMat));
      this.chassis.add(tracks);

      // 5 road wheels
      const wheelMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
      for (let i = -2; i <= 2; i++) {
        const w = new THREE.Mesh(new THREE.CircleGeometry(4.2, 10), wheelMat);
        w.position.set(i * 11, 5.5, 0.05);
        this.chassis.add(w);
      }

      // Armored sloped hull
      const hullShape = new THREE.Shape();
      hullShape.moveTo(-28, 10);
      hullShape.lineTo(30, 10);
      hullShape.lineTo(24, 21);
      hullShape.lineTo(-24, 21);
      hullShape.closePath();
      const hullGeo = new THREE.ShapeGeometry(hullShape);
      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.z = 0.08;
      hull.add(new THREE.LineSegments(new THREE.EdgesGeometry(hullGeo), strokeMat));
      this.chassis.add(hull);

      // Turret
      const turretShape = new THREE.Shape();
      turretShape.moveTo(-14, 21);
      turretShape.lineTo(14, 21);
      turretShape.lineTo(10, 32);
      turretShape.lineTo(-12, 32);
      turretShape.closePath();
      const turretGeo = new THREE.ShapeGeometry(turretShape);
      const turret = new THREE.Mesh(turretGeo, turretMat);
      turret.position.z = 0.1;
      turret.add(new THREE.LineSegments(new THREE.EdgesGeometry(turretGeo), strokeMat));
      this.chassis.add(turret);

      // Long tank cannon barrel
      const barrel = new THREE.Mesh(new THREE.PlaneGeometry(34, 4.2), darkMat);
      barrel.position.set(24, 27, 0.09);
      barrel.rotation.z = 0.06;
      this.chassis.add(barrel);

      // Command Tank accent + target beacon beam!
      if (this.type === 'commandTank') {
        const stripe = new THREE.Mesh(
          new THREE.PlaneGeometry(22, 3),
          new THREE.MeshBasicMaterial({ color: COLORS.accentRed })
        );
        stripe.position.set(0, 16, 0.14);
        this.chassis.add(stripe);

        const ant = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 22), darkMat);
        ant.position.set(-8, 42, 0.1);
        this.chassis.add(ant);

        this.coreMesh = new THREE.Mesh(
          new THREE.CircleGeometry(4.5, 12),
          new THREE.MeshBasicMaterial({ color: COLORS.accentRed })
        );
        this.coreMesh.position.set(-8, 54, 0.15);
        this.chassis.add(this.coreMesh);
      }

      if (this.isNight) {
        this.addHeadlight(28, 16, 150, 48);
      }
    } else if (this.type === 'truck') {
      const bodyColor = isFriendly ? 0x3b6998 : 0x4b5542;
      const canvasColor = isFriendly ? 0x64748b : 0x5c6650;

      // Cargo bed canopy
      const cargoGeo = new THREE.PlaneGeometry(34, 18);
      const cargo = new THREE.Mesh(cargoGeo, new THREE.MeshBasicMaterial({ color: canvasColor }));
      cargo.position.set(-8, 18, 0.05);
      cargo.add(new THREE.LineSegments(new THREE.EdgesGeometry(cargoGeo), strokeMat));
      this.chassis.add(cargo);

      // Cab
      const cabGeo = new THREE.PlaneGeometry(16, 16);
      const cab = new THREE.Mesh(cabGeo, new THREE.MeshBasicMaterial({ color: bodyColor }));
      cab.position.set(17, 16, 0.06);
      cab.add(new THREE.LineSegments(new THREE.EdgesGeometry(cabGeo), strokeMat));
      this.chassis.add(cab);

      // Cab windshield
      const win = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), mats.cockpitGlass);
      win.position.set(20, 19, 0.1);
      this.chassis.add(win);

      // Chassis beam
      const frame = new THREE.Mesh(new THREE.PlaneGeometry(52, 5), darkMat);
      frame.position.set(0, 8, 0.04);
      this.chassis.add(frame);

      // 3 wheels
      const wheelMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
      const hubMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
      for (const wx of [-17, -4, 16]) {
        const w = new THREE.Mesh(new THREE.CircleGeometry(5.5, 12), wheelMat);
        w.position.set(wx, 5.5, 0.12);
        const h = new THREE.Mesh(new THREE.CircleGeometry(2.2, 8), hubMat);
        h.position.set(wx, 5.5, 0.14);
        this.chassis.add(w, h);
      }

      if (this.isNight) {
        this.addHeadlight(25, 13, 140, 44);
      }
    } else {
      // Recon Jeep / Patrol Car
      const bodyColor = isFriendly ? 0x475569 : 0x4d5943;
      const bodyGeo = new THREE.PlaneGeometry(30, 11);
      const body = new THREE.Mesh(bodyGeo, new THREE.MeshBasicMaterial({ color: bodyColor }));
      body.position.set(0, 10, 0.05);
      body.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), strokeMat));
      this.chassis.add(body);

      const roof = new THREE.Mesh(new THREE.PlaneGeometry(15, 7), new THREE.MeshBasicMaterial({ color: 0x334155 }));
      roof.position.set(-2, 18, 0.04);
      this.chassis.add(roof);

      const win = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), mats.cockpitGlass);
      win.position.set(5, 17.5, 0.08);
      this.chassis.add(win);

      const ant = new THREE.Mesh(new THREE.PlaneGeometry(1, 16), darkMat);
      ant.position.set(-12, 22, 0.04);
      this.chassis.add(ant);

      const wheelMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
      for (const wx of [-9, 9]) {
        const w = new THREE.Mesh(new THREE.CircleGeometry(4.5, 10), wheelMat);
        w.position.set(wx, 4.5, 0.12);
        this.chassis.add(w);
      }

      if (this.isNight) {
        this.addHeadlight(15, 10, 120, 38);
      }
    }

    // Target beacon beam if this vehicle is a mission target
    if (this.isTarget) {
      this.beamMat = new THREE.MeshBasicMaterial({
        color: 0xe3b341,
        transparent: true,
        opacity: 0.14
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(12, 1600), this.beamMat);
      beam.position.set(0, 800, -1);
      this.mesh.add(beam);
    }
  }

  addHeadlight(ox, oy, length, width) {
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({
        map: mats.searchlightBeamTexture,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    beam.rotation.z = -Math.PI / 2;
    beam.position.set(ox + length * 0.5, oy - 2, -0.05);
    this.chassis.add(beam);
  }

  update(dt) {
    if (this.isDestroyed) {
      // Charred wreck continues smoldering gently
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.25 + Math.random() * 0.25;
        this.particles.emitSmokePuff(
          this.x + (Math.random() - 0.5) * 18,
          this.y + 12,
          (Math.random() - 0.5) * 8,
          20 + Math.random() * 14,
          6,
          24,
          1.4,
          0.42,
          0x1e242b,
          6
        );
      }
      return;
    }

    if (this.coreMesh) {
      this.corePulseTime += dt * 5;
      const s = 1 + Math.sin(this.corePulseTime) * 0.28;
      this.coreMesh.scale.set(s, s, 1);
    }

    // Patrol along terrain
    if (this.speed > 0 && this.maxX > this.minX + 10) {
      this.x += this.dir * this.speed * dt;
      if (this.x >= this.maxX) {
        this.x = this.maxX;
        this.dir = -1;
        this.chassis.scale.x = -1;
      } else if (this.x <= this.minX) {
        this.x = this.minX;
        this.dir = 1;
        this.chassis.scale.x = 1;
      }

      // Wheel dust puff
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.28 + Math.random() * 0.22;
        this.particles.emitSmokePuff(
          this.x - this.dir * 18,
          this.y + 3,
          -this.dir * 10,
          8,
          3,
          11,
          0.55,
          0.25,
          this.isNight ? 0x263242 : 0x7a7668,
          3
        );
      }
    }

    // Snap Y and align chassis slope to terrain contour
    const hCenter = terrain.getHeight(this.x);
    const hLeft = terrain.getHeight(this.x - 14);
    const hRight = terrain.getHeight(this.x + 14);
    const slope = Math.atan2(hRight - hLeft, 28);

    this.y = hCenter;
    this.mesh.position.set(this.x, this.y, this.isTarget ? 0.2 : -0.4);
    this.chassis.rotation.z = slope;
    this.targetCenter.x = this.x;
    this.targetCenter.y = this.y + 18;
  }

  checkCollision(rocket) {
    if (this.isDestroyed || rocket.isDestroyed) return false;
    const dist = Math.hypot(rocket.x - this.targetCenter.x, rocket.y - this.targetCenter.y);
    return dist < (this.hitRadius + rocket.hitRadius);
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    sound.playExplosion();
    terrain.carveCrater(this.x, 34, 16);
    this.particles.emitExplosion(this.x, this.y + 16, this.isTarget ? 75 : 42, this.isTarget ? 320 : 210);
    this.particles.emitTerrainDebris(this.x, this.y + 6, 12, 1.0);

    // Replace intact mesh with charred wreckage hull
    while (this.mesh.children.length > 0) {
      this.mesh.remove(this.mesh.children[0]);
    }
    const wreck = new THREE.Mesh(
      new THREE.PlaneGeometry(this.type === 'jeep' ? 28 : 48, 12),
      new THREE.MeshBasicMaterial({ color: 0x16191e })
    );
    wreck.position.set(0, 6, 0);
    wreck.rotation.z = (Math.random() - 0.5) * 0.22;
    this.mesh.add(wreck);
  }

  remove() {
    this.scene.remove(this.mesh);
  }
}

export class InfantryNPC {
  constructor(scene, particles, opts = {}) {
    this.scene = scene;
    this.particles = particles;
    this.faction = opts.faction || 'enemy'; // 'friendly' | 'enemy'
    this.homeX = opts.x ?? 0;
    this.x = this.homeX;
    this.y = terrain.getHeight(this.x);
    this.patrolRadius = opts.patrolRadius ?? 55;
    this.dir = Math.random() > 0.5 ? 1 : -1;
    this.walkSpeed = 14 + Math.random() * 8;
    this.fleeSpeed = 48 + Math.random() * 16;
    this.state = 'patrol'; // 'patrol' | 'idle' | 'flee'
    this.stateTimer = 1 + Math.random() * 3;
    this.fleeTimer = 0;
    this.animTime = Math.random() * 10;
    this.isDead = false;

    this.mesh = new THREE.Group();
    this.buildVisuals();
    this.mesh.position.set(this.x, this.y, 0.15);
    this.scene.add(this.mesh);
  }

  buildVisuals() {
    const isFriendly = this.faction === 'friendly';
    const helmetColor = isFriendly ? 0xfacc15 : 0x3f4e3a;
    const uniformColor = isFriendly ? 0x3b82f6 : 0x4b5544;
    const legColor = 0x1e293b;
    const armColor = isFriendly ? 0x2563eb : 0x3d4737;

    this.bodyGroup = new THREE.Group();
    this.mesh.add(this.bodyGroup);

    // Proper hip pivots at y = 6.4 so legs swing cleanly from the hips!
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.6, 6.4, -0.01);
    const leftLegMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 6.4),
      new THREE.MeshBasicMaterial({ color: legColor })
    );
    leftLegMesh.position.set(0, -3.2, 0);
    this.leftLegPivot.add(leftLegMesh);

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.6, 6.4, 0.01);
    const rightLegMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 6.4),
      new THREE.MeshBasicMaterial({ color: legColor })
    );
    rightLegMesh.position.set(0, -3.2, 0);
    this.rightLegPivot.add(rightLegMesh);

    // Upper body pivot (leans forward when sprinting)
    this.upperBody = new THREE.Group();
    this.upperBody.position.set(0, 6.4, 0);

    // Back arm pivot
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(0, 5.2, -0.02);
    const leftArmMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 5.0),
      new THREE.MeshBasicMaterial({ color: armColor })
    );
    leftArmMesh.position.set(0, -2.2, 0);
    this.leftArmPivot.add(leftArmMesh);

    // Torso
    const torso = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 6.0),
      new THREE.MeshBasicMaterial({ color: uniformColor })
    );
    torso.position.set(0, 3.0, 0.02);

    // Front arm pivot
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0, 5.2, 0.04);
    const rightArmMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 5.0),
      new THREE.MeshBasicMaterial({ color: armColor })
    );
    rightArmMesh.position.set(0, -2.2, 0);
    this.rightArmPivot.add(rightArmMesh);

    // Head + helmet
    const head = new THREE.Mesh(
      new THREE.CircleGeometry(2.3, 8),
      new THREE.MeshBasicMaterial({ color: helmetColor })
    );
    head.position.set(0, 7.6, 0.03);

    this.upperBody.add(this.leftArmPivot, torso, this.rightArmPivot, head);
    this.bodyGroup.add(this.leftLegPivot, this.rightLegPivot, this.upperBody);
  }

  panicFrom(dangerX) {
    if (this.isDead) return;
    this.state = 'flee';
    this.fleeTimer = 3.5 + Math.random() * 2.0;
    this.dir = this.x >= dangerX ? 1 : -1;
    this.mesh.scale.x = this.dir;
  }

  update(dt, rocket) {
    if (this.isDead) return;

    // React to low-flying rocket or launch nearby!
    if (rocket && !rocket.isDestroyed && rocket.hasLaunched) {
      const dist = Math.hypot(rocket.x - this.x, rocket.y - this.y);
      if (dist < 320 && this.state !== 'flee') {
        this.panicFrom(rocket.x);
      }
    }

    let moveSpeed = 0;
    if (this.state === 'flee') {
      this.fleeTimer -= dt;
      moveSpeed = this.fleeSpeed;
      if (this.fleeTimer <= 0) {
        this.state = 'patrol';
        this.stateTimer = 1.5;
      }
    } else if (this.state === 'patrol') {
      moveSpeed = this.walkSpeed;
      this.stateTimer -= dt;
      if (Math.abs(this.x - this.homeX) > this.patrolRadius) {
        this.dir = this.x > this.homeX ? -1 : 1;
      }
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 1.0 + Math.random() * 2.2;
      }
    } else {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'patrol';
        this.dir = Math.random() > 0.5 ? 1 : -1;
        this.stateTimer = 2.0 + Math.random() * 3.0;
      }
    }

    if (moveSpeed > 0) {
      this.x += this.dir * moveSpeed * dt;
      this.mesh.scale.x = this.dir;
      const isFlee = this.state === 'flee';
      this.animTime += dt * (isFlee ? 17 : 8.5);
      const legSwing = Math.sin(this.animTime) * (isFlee ? 0.72 : 0.38);
      const armSwing = Math.sin(this.animTime) * (isFlee ? 0.85 : 0.35);

      this.leftLegPivot.rotation.z = legSwing;
      this.rightLegPivot.rotation.z = -legSwing;
      this.leftArmPivot.rotation.z = -armSwing;
      this.rightArmPivot.rotation.z = armSwing;

      // Natural forward sprint lean & stride bounce
      this.upperBody.rotation.z = isFlee ? -0.22 : -0.05;
      this.bodyGroup.position.y = Math.abs(Math.sin(this.animTime)) * (isFlee ? 1.5 : 0.5);
    } else {
      this.leftLegPivot.rotation.z = 0;
      this.rightLegPivot.rotation.z = 0;
      this.leftArmPivot.rotation.z = 0;
      this.rightArmPivot.rotation.z = 0;
      this.upperBody.rotation.z = 0;
      this.bodyGroup.position.y = 0;
    }

    this.y = terrain.getHeight(this.x);
    this.mesh.position.set(this.x, this.y, 0.15);
  }

  kill() {
    if (this.isDead) return;
    this.isDead = true;
    this.scene.remove(this.mesh);
    this.particles.emitSmokePuff(this.x, this.y + 8, 0, 14, 4, 12, 0.45, 0.4, 0x334155, 4);
  }
}

export class WorldProp {
  constructor(scene, particles, opts = {}) {
    this.scene = scene;
    this.particles = particles;
    this.type = opts.type || 'pine'; // 'pine' | 'oak' | 'hangar' | 'building' | 'tower'
    this.x = opts.x ?? 0;
    this.y = terrain.getHeight(this.x);
    this.scale = opts.scale ?? 1.0;
    this.isNight = !!opts.isNight;
    this.isDestroyed = false;
    this.hitRadius = (this.type === 'pine' || this.type === 'oak') ? 18 : 38;

    this.mesh = new THREE.Group();
    this.buildVisuals();
    this.mesh.scale.set(this.scale, this.scale, 1);
    this.mesh.position.set(this.x, this.y - 2, (this.type === 'pine' || this.type === 'oak') ? -1.4 : -1.8);
    this.scene.add(this.mesh);
  }

  buildVisuals() {
    const night = this.isNight;
    const strokeMat = new THREE.LineBasicMaterial({ color: night ? 0x090f18 : 0x1e293b });

    if (this.type === 'pine') {
      const trunkMat = new THREE.MeshBasicMaterial({ color: night ? 0x1d1a18 : 0x4a3525 });
      const leaf1 = new THREE.MeshBasicMaterial({ color: night ? 0x112420 : 0x2d4c35 });
      const leaf2 = new THREE.MeshBasicMaterial({ color: night ? 0x17302a : 0x3a6142 });

      const trunk = new THREE.Mesh(new THREE.PlaneGeometry(5, 16), trunkMat);
      trunk.position.set(0, 8, 0);
      this.mesh.add(trunk);

      // 3 layered pine tiers
      const tiers = [
        { y: 12, w: 28, h: 24, mat: leaf1 },
        { y: 24, w: 22, h: 22, mat: leaf2 },
        { y: 36, w: 15, h: 18, mat: leaf1 }
      ];
      tiers.forEach((t, idx) => {
        const s = new THREE.Shape();
        s.moveTo(-t.w / 2, t.y);
        s.lineTo(t.w / 2, t.y);
        s.lineTo(0, t.y + t.h);
        s.closePath();
        const m = new THREE.Mesh(new THREE.ShapeGeometry(s), t.mat);
        m.position.z = 0.02 * (idx + 1);
        this.mesh.add(m);
      });
    } else if (this.type === 'oak') {
      const trunkMat = new THREE.MeshBasicMaterial({ color: night ? 0x1c1816 : 0x4d3826 });
      const leafA = new THREE.MeshBasicMaterial({ color: night ? 0x132620 : 0x355938 });
      const leafB = new THREE.MeshBasicMaterial({ color: night ? 0x1b332b : 0x477346 });

      const trunk = new THREE.Mesh(new THREE.PlaneGeometry(6, 20), trunkMat);
      trunk.position.set(0, 10, 0);
      this.mesh.add(trunk);

      const c1 = new THREE.Mesh(new THREE.CircleGeometry(14, 12), leafA);
      c1.position.set(-8, 25, 0.02);
      const c2 = new THREE.Mesh(new THREE.CircleGeometry(13, 12), leafA);
      c2.position.set(8, 24, 0.02);
      const c3 = new THREE.Mesh(new THREE.CircleGeometry(15, 12), leafB);
      c3.position.set(0, 32, 0.04);
      this.mesh.add(c1, c2, c3);
    } else if (this.type === 'hangar') {
      const wallMat = new THREE.MeshBasicMaterial({ color: night ? 0x1a2536 : 0x526173 });
      const roofMat = new THREE.MeshBasicMaterial({ color: night ? 0x111926 : 0x334155 });
      const winColor = night ? 0xfef08a : 0x7dd3fc;

      // Arched hangar shed
      const bodyGeo = new THREE.PlaneGeometry(78, 32);
      const body = new THREE.Mesh(bodyGeo, wallMat);
      body.position.set(0, 16, 0);
      body.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), strokeMat));
      this.mesh.add(body);

      const roofShape = new THREE.Shape();
      roofShape.moveTo(-42, 32);
      roofShape.lineTo(42, 32);
      roofShape.lineTo(30, 44);
      roofShape.lineTo(-30, 44);
      roofShape.closePath();
      const roof = new THREE.Mesh(new THREE.ShapeGeometry(roofShape), roofMat);
      this.mesh.add(roof);

      // Hangar bay door
      const door = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      door.position.set(0, 11, 0.05);
      this.mesh.add(door);

      // Lit windows
      for (const wx of [-27, 27]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), new THREE.MeshBasicMaterial({ color: winColor }));
        w.position.set(wx, 21, 0.06);
        this.mesh.add(w);
      }
    } else if (this.type === 'tower') {
      const wallMat = new THREE.MeshBasicMaterial({ color: night ? 0x1b2738 : 0x5c6b7c });
      const winColor = night ? 0xfde047 : 0x38bdf8;

      const shaftGeo = new THREE.PlaneGeometry(20, 68);
      const shaft = new THREE.Mesh(shaftGeo, wallMat);
      shaft.position.set(0, 34, 0);
      shaft.add(new THREE.LineSegments(new THREE.EdgesGeometry(shaftGeo), strokeMat));
      this.mesh.add(shaft);

      const cabGeo = new THREE.PlaneGeometry(34, 18);
      const cab = new THREE.Mesh(cabGeo, wallMat);
      cab.position.set(0, 74, 0.03);
      cab.add(new THREE.LineSegments(new THREE.EdgesGeometry(cabGeo), strokeMat));
      this.mesh.add(cab);

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(28, 8), new THREE.MeshBasicMaterial({ color: winColor }));
      glass.position.set(0, 75, 0.06);
      this.mesh.add(glass);

      const mast = new THREE.Mesh(new THREE.PlaneGeometry(2, 24), new THREE.MeshBasicMaterial({ color: 0x334155 }));
      mast.position.set(0, 95, 0.02);
      this.mesh.add(mast);

      const beacon = new THREE.Mesh(new THREE.CircleGeometry(2.8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      beacon.position.set(0, 108, 0.06);
      this.mesh.add(beacon);
    } else {
      // Ambient multi-story building / barracks
      const w = 36 + (Math.abs(Math.sin(this.x * 0.13)) * 26);
      const h = 42 + (Math.abs(Math.cos(this.x * 0.09)) * 48);
      const wallMat = new THREE.MeshBasicMaterial({ color: night ? 0x172130 : 0x4b5968 });
      const winColor = night ? 0xfef08a : 0x93c5fd;

      const bodyGeo = new THREE.PlaneGeometry(w, h);
      const body = new THREE.Mesh(bodyGeo, wallMat);
      body.position.set(0, h / 2, 0);
      body.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), strokeMat));
      this.mesh.add(body);

      const rows = Math.max(2, Math.floor(h / 16));
      const cols = Math.max(2, Math.floor(w / 14));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Some windows off at night for realistic skyline!
          if (night && ((r * 7 + c * 13 + Math.floor(this.x)) % 3 === 0)) continue;
          const wx = -w * 0.34 + (c / Math.max(1, cols - 1)) * (w * 0.68);
          const wy = 12 + r * 14;
          if (wy > h - 8) continue;
          const win = new THREE.Mesh(
            new THREE.PlaneGeometry(6, 6),
            new THREE.MeshBasicMaterial({ color: winColor, transparent: true, opacity: night ? 0.9 : 0.55 })
          );
          win.position.set(wx, wy, 0.05);
          this.mesh.add(win);
        }
      }
    }
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.scene.remove(this.mesh);
    this.particles.emitSmokePuff(this.x, this.y + 18, 0, 18, 8, 28, 0.85, 0.5, 0x2a313a, 6);
  }
}

export class WorldEntityManager {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.vehicles = [];
    this.npcs = [];
    this.props = [];
  }

  clear() {
    for (const v of this.vehicles) {
      this.scene.remove(v.mesh);
    }
    for (const n of this.npcs) {
      this.scene.remove(n.mesh);
    }
    for (const p of this.props) {
      this.scene.remove(p.mesh);
    }
    this.vehicles = [];
    this.npcs = [];
    this.props = [];
  }

  spawnConvoyTarget(x, minX, maxX, isNight) {
    const tank = new GroundVehicle(this.scene, this.particles, {
      type: 'commandTank',
      faction: 'enemy',
      isTarget: true,
      isNight,
      x,
      minX,
      maxX,
      dir: 1,
      speed: 32
    });
    this.vehicles.push(tank);
    return tank;
  }

  populateSector(stage, defenderXs, isNight) {
    // 1. Friendly Launchpad Ground Crew & Support Truck
    for (const offset of [-135, -92, 95, 140]) {
      this.npcs.push(new InfantryNPC(this.scene, this.particles, {
        faction: 'friendly',
        x: offset,
        patrolRadius: 36
      }));
    }
    this.vehicles.push(new GroundVehicle(this.scene, this.particles, {
      type: 'truck',
      faction: 'friendly',
      isNight,
      x: -230,
      minX: -340,
      maxX: -140,
      dir: 1,
      speed: 22
    }));

    // 2. Enemy Patrol Vehicles (Tanks, Trucks, Jeeps) roaming downrange valleys
    const maxDist = stage.targetDistance || 3500;
    const vehicleCount = Math.min(8, Math.max(3, Math.floor(maxDist / 950)));
    const types = ['tank', 'truck', 'jeep'];

    for (let i = 0; i < vehicleCount; i++) {
      const segStart = 500 + (i / vehicleCount) * (maxDist - 700);
      const segEnd = segStart + Math.min(680, (maxDist - 700) / vehicleCount);
      const startX = (segStart + segEnd) * 0.5;
      this.vehicles.push(new GroundVehicle(this.scene, this.particles, {
        type: types[i % types.length],
        faction: 'enemy',
        isNight,
        x: startX,
        minX: segStart,
        maxX: segEnd,
        dir: i % 2 === 0 ? 1 : -1
      }));
    }

    // 3. Enemy Infantry Squads guarding Defender Bunkers & Target Zones
    for (const defX of defenderXs) {
      for (const off of [-85, 85]) {
        this.npcs.push(new InfantryNPC(this.scene, this.particles, {
          faction: 'enemy',
          x: defX + off,
          patrolRadius: 42
        }));
      }
    }

    const stageTargets = stage.targets || [];
    for (const t of stageTargets) {
      if (t.type === 'satellite' || t.type === 'convoy') continue;
      for (const off of [-115, -70, 80, 120]) {
        this.npcs.push(new InfantryNPC(this.scene, this.particles, {
          faction: 'enemy',
          x: t.x + off,
          patrolRadius: 50
        }));
      }
    }

    // 4. Ambient World Props: Launch Base Hangar + Control Tower + Forests + Outpost Buildings!
    this.props.push(
      new WorldProp(this.scene, this.particles, { type: 'tower', x: -190, scale: 0.92, isNight }),
      new WorldProp(this.scene, this.particles, { type: 'hangar', x: -290, scale: 0.95, isNight })
    );

    const avoidZones = [
      { x: 0, r: 165 },
      { x: -240, r: 130 },
      ...defenderXs.map(dx => ({ x: dx, r: 120 })),
      ...stageTargets.filter(t => t.type !== 'satellite').map(t => ({ x: t.x, r: 170 }))
    ];
    const isClear = (px) => !avoidZones.some(z => Math.abs(px - z.x) < z.r);

    // Scatter forest trees & ambient buildings from -500m to targetDistance + 700m
    for (let px = -460; px <= maxDist + 650; px += 95) {
      const jitterX = px + Math.sin(px * 0.17) * 32;
      if (!isClear(jitterX)) continue;
      const roll = Math.abs(Math.sin(jitterX * 0.031 + stage.id * 1.7));

      if (roll > 0.84) {
        // Outpost building / warehouse cluster
        this.props.push(new WorldProp(this.scene, this.particles, {
          type: roll > 0.93 ? 'hangar' : 'building',
          x: jitterX,
          scale: 0.8 + (roll - 0.84) * 2.0,
          isNight
        }));
      } else if (roll > 0.34) {
        // Pine or Oak tree
        this.props.push(new WorldProp(this.scene, this.particles, {
          type: roll > 0.62 ? 'pine' : 'oak',
          x: jitterX,
          scale: 0.78 + (roll * 0.52),
          isNight
        }));
      }
    }
  }

  handleBlast(bx, by, blastRadius) {
    const panicRadius = blastRadius + 680;
    for (const v of this.vehicles) {
      if (v.isDestroyed) continue;
      const dist = Math.hypot(v.targetCenter.x - bx, v.targetCenter.y - by);
      if (dist <= blastRadius + v.hitRadius) {
        v.destroy();
      }
    }
    for (const p of this.props) {
      if (p.isDestroyed) continue;
      const dist = Math.hypot(p.x - bx, (p.y + 16) - by);
      if (dist <= blastRadius + p.hitRadius) {
        p.destroy();
      }
    }
    for (const n of this.npcs) {
      if (n.isDead) continue;
      const dist = Math.hypot(n.x - bx, (n.y + 8) - by);
      if (dist <= blastRadius + 16) {
        n.kill();
      } else if (dist <= panicRadius) {
        n.panicFrom(bx);
      }
    }
  }

  update(dt, rocket) {
    for (const v of this.vehicles) {
      // Target convoy tanks are updated in Game's target loop if active, otherwise update here
      if (!v.isTarget || v.isDestroyed) {
        v.update(dt);
      }
    }
    for (const n of this.npcs) {
      n.update(dt, rocket);
    }
  }
}
