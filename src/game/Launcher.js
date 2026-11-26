import * as THREE from 'three';
import { getLauncherDef } from './Constants.js';
import { mats } from '../engine/Materials.js';
import { normalizeShapeUVs } from './PartGeometry.js';
import { sound } from '../engine/Sound.js';

export class LaunchPlatform {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;

    this.mesh = new THREE.Group();
    this.scene.add(this.mesh);

    this.def = getLauncherDef('pad');
    this.aimAngle = 0;
    this.pivotGroup = null;
    this.pivotWorld = { x: 0, y: 14 };
    this.beaconMat = null;
    this.siloDoors = [];
    this.siloOpenProgress = 0;
    this.time = 0;

    this.setType('pad');
  }

  setType(launcherId) {
    this.def = getLauncherDef(launcherId);
    this.aimAngle = this.def.defaultAngle;
    this.pivotGroup = null;
    this.beaconMat = null;
    this.siloDoors = [];
    this.siloOpenProgress = 0;

    while (this.mesh.children.length > 0) {
      this.mesh.remove(this.mesh.children[0]);
    }

    if (launcherId === 'artillery') {
      this.buildArtilleryMesh();
    } else if (launcherId === 'silo') {
      this.buildSiloMesh();
    } else if (launcherId === 'railgun') {
      this.buildRailgunMesh();
    } else {
      this.buildPadMesh();
    }

    this.setAimAngle(this.aimAngle);
  }

  // 1. Classic Vertical Launchpad + Gantry Tower
  buildPadMesh() {
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x334155 });

    const padGeo = new THREE.PlaneGeometry(114, 14);
    const pad = new THREE.Mesh(padGeo, mats.concrete);
    pad.position.set(0, 7, -3);
    pad.add(new THREE.LineSegments(new THREE.EdgesGeometry(padGeo), strokeMat));
    this.mesh.add(pad);

    const towerGeo = new THREE.PlaneGeometry(12, 108);
    const tower = new THREE.Mesh(towerGeo, mats.darkMetal);
    tower.position.set(-56, 54, -3.5);
    tower.add(new THREE.LineSegments(new THREE.EdgesGeometry(towerGeo), strokeMat));
    this.mesh.add(tower);

    this.beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const beacon = new THREE.Mesh(new THREE.CircleGeometry(3.8, 12), this.beaconMat);
    beacon.position.set(-56, 112, -2.5);
    this.mesh.add(beacon);

    this.pivotWorld = { x: 0, y: 14 };
  }

  // 2. Mobile Armored Rocket Artillery Truck (HIMARS / MLRS style!)
  buildArtilleryMesh() {
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
    const oliveMat = mats.makeVerticalGradientMat('oliveArmor', '#5b6b50', '#44523b', '#2f3a29', 1.0);
    const tireMat = new THREE.MeshBasicMaterial({ color: 0x181c22 });
    const rimMat = new THREE.MeshBasicMaterial({ color: 0x64748b });

    // Ground concrete pad strip under truck
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(140, 6), mats.concrete);
    strip.position.set(0, 3, -3.5);
    this.mesh.add(strip);

    // 6x6 Heavy Truck Chassis Bed
    const chassisGeo = new THREE.PlaneGeometry(114, 16);
    const chassis = new THREE.Mesh(chassisGeo, oliveMat);
    chassis.position.set(0, 22, -1.5);
    chassis.add(new THREE.LineSegments(new THREE.EdgesGeometry(chassisGeo), strokeMat));
    this.mesh.add(chassis);

    // Armored Cab (Front-Right facing target!)
    const cabShape = new THREE.Shape();
    cabShape.moveTo(26, 30);
    cabShape.lineTo(57, 30);
    cabShape.lineTo(57, 46);
    cabShape.lineTo(44, 54);
    cabShape.lineTo(26, 54);
    cabShape.closePath();
    const cabGeo = normalizeShapeUVs(new THREE.ShapeGeometry(cabShape));
    const cab = new THREE.Mesh(cabGeo, oliveMat);
    cab.position.z = -1.4;
    cab.add(new THREE.LineSegments(new THREE.EdgesGeometry(cabGeo), strokeMat));
    this.mesh.add(cab);

    // Cab Armored Windshield
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), mats.cockpitGlass);
    glass.position.set(44, 44, -1.2);
    this.mesh.add(glass);

    // Rear Hydraulic Stabilizer Jack
    const jack = new THREE.Mesh(new THREE.PlaneGeometry(7, 22), mats.darkMetal);
    jack.position.set(-54, 13, -1.6);
    this.mesh.add(jack);

    // 3 Heavy Wheels (visible side profile)
    for (const wx of [-36, -12, 40]) {
      const wheel = new THREE.Mesh(new THREE.CircleGeometry(12, 18), tireMat);
      wheel.position.set(wx, 12, -1.0);
      const rim = new THREE.Mesh(new THREE.CircleGeometry(5.5, 12), rimMat);
      rim.position.z = 0.05;
      wheel.add(rim);
      this.mesh.add(wheel);
    }

    // Elevating Artillery Launch Rail Pivot!
    this.pivotWorld = { x: -16, y: 34 };
    this.pivotGroup = new THREE.Group();
    this.pivotGroup.position.set(this.pivotWorld.x, this.pivotWorld.y, -1.8);

    // Steel launch cradle + guide rail extending along +Y in local pivot space
    const railGeo = new THREE.PlaneGeometry(18, 92);
    const rail = new THREE.Mesh(railGeo, mats.darkMetal);
    rail.position.set(0, 42, 0);
    rail.add(new THREE.LineSegments(new THREE.EdgesGeometry(railGeo), strokeMat));
    this.pivotGroup.add(rail);

    // Rear blast deflector plate
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(26, 6), mats.separatorGold);
    plate.position.set(0, -4, 0.05);
    this.pivotGroup.add(plate);

    // Hydraulic elevation piston cylinder
    const piston = new THREE.Mesh(new THREE.PlaneGeometry(6, 36), mats.concrete);
    piston.position.set(14, 16, -0.1);
    piston.rotation.z = -0.45;
    this.pivotGroup.add(piston);

    this.mesh.add(this.pivotGroup);
  }

  // 3. Underground Nuclear Missile Silo
  buildSiloMesh() {
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });

    // Concrete underground shaft collar
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(42, 26), mats.concrete);
    leftWall.position.set(-52, 8, -2.5);
    leftWall.add(new THREE.LineSegments(new THREE.EdgesGeometry(leftWall.geometry), strokeMat));

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(42, 26), mats.concrete);
    rightWall.position.set(52, 8, -2.5);
    rightWall.add(new THREE.LineSegments(new THREE.EdgesGeometry(rightWall.geometry), strokeMat));

    // Dark recessed silo tube pit
    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(62, 34),
      new THREE.MeshBasicMaterial({ color: 0x090d14 })
    );
    pit.position.set(0, -4, -3.2);

    // Hazard stripe rim
    const rimL = new THREE.Mesh(new THREE.PlaneGeometry(40, 5), mats.separatorGold);
    rimL.position.set(-52, 20, -2.2);
    const rimR = new THREE.Mesh(new THREE.PlaneGeometry(40, 5), mats.separatorGold);
    rimR.position.set(52, 20, -2.2);

    // Open blast doors angled outward
    const doorGeo = new THREE.PlaneGeometry(34, 8);
    const doorL = new THREE.Mesh(doorGeo, mats.darkMetal);
    doorL.position.set(-42, 32, -2.0);
    doorL.rotation.z = 1.15;
    const doorR = new THREE.Mesh(doorGeo, mats.darkMetal);
    doorR.position.set(42, 32, -2.0);
    doorR.rotation.z = -1.15;

    // Red silo warning beacon
    this.beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const beaconL = new THREE.Mesh(new THREE.CircleGeometry(3.8, 12), this.beaconMat);
    beaconL.position.set(-68, 24, -1.8);
    const beaconR = new THREE.Mesh(new THREE.CircleGeometry(3.8, 12), this.beaconMat);
    beaconR.position.set(68, 24, -1.8);

    this.mesh.add(pit, leftWall, rightWall, rimL, rimR, doorL, doorR, beaconL, beaconR);
    this.pivotWorld = { x: 0, y: 12 };
  }

  // 4. Electromagnetic Railgun Catapult Track
  buildRailgunMesh() {
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });

    // Heavy futuristic concrete base
    const baseShape = new THREE.Shape();
    baseShape.moveTo(-66, 0);
    baseShape.lineTo(66, 0);
    baseShape.lineTo(48, 26);
    baseShape.lineTo(-48, 26);
    baseShape.closePath();
    const baseGeo = normalizeShapeUVs(new THREE.ShapeGeometry(baseShape));
    const base = new THREE.Mesh(baseGeo, mats.concrete);
    base.position.z = -2.2;
    base.add(new THREE.LineSegments(new THREE.EdgesGeometry(baseGeo), strokeMat));
    this.mesh.add(base);

    // Rotating EM Accelerator Rail
    this.pivotWorld = { x: -12, y: 26 };
    this.pivotGroup = new THREE.Group();
    this.pivotGroup.position.set(this.pivotWorld.x, this.pivotWorld.y, -1.8);

    // Twin conductive magnetic rails
    for (const rx of [-11, 11]) {
      const rGeo = new THREE.PlaneGeometry(5, 118);
      const rail = new THREE.Mesh(rGeo, mats.darkMetal);
      rail.position.set(rx, 54, 0);
      this.pivotGroup.add(rail);
    }

    // Glowing cyan EM induction coils along the track
    const coilMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let cy = 12; cy <= 102; cy += 18) {
      const coil = new THREE.Mesh(new THREE.PlaneGeometry(28, 4), coilMat);
      coil.position.set(0, cy, 0.05);
      this.pivotGroup.add(coil);
    }

    this.mesh.add(this.pivotGroup);
  }

  setVisible(visible) {
    this.mesh.visible = visible;
  }

  setAimAngle(angle) {
    if (!this.def.canAim) {
      this.aimAngle = this.def.defaultAngle;
    } else {
      this.aimAngle = Math.max(this.def.minAngle, Math.min(this.def.maxAngle, angle));
    }
    if (this.pivotGroup) {
      this.pivotGroup.rotation.z = this.aimAngle;
    }
  }

  adjustAim(delta) {
    if (!this.def.canAim) return;
    this.setAimAngle(this.aimAngle + delta);
  }

  // Exact world mount transform for the rocket sitting on this launcher
  getMountTransform(rocketBottomOffset) {
    const a = this.aimAngle;
    const forwardX = -Math.sin(a);
    const forwardY = Math.cos(a);

    // Distance along launcher axis from pivot to rocket center of mass
    const railOffset = this.def.canAim ? (rocketBottomOffset + 12) : rocketBottomOffset;
    return {
      x: this.pivotWorld.x + forwardX * railOffset,
      y: this.pivotWorld.y + forwardY * railOffset,
      angle: a
    };
  }

  // Launcher-specific muzzle/ejection VFX & sound when firing!
  fireLaunchFX(rocketX, rocketY) {
    const a = this.aimAngle;
    const forwardX = -Math.sin(a);
    const forwardY = Math.cos(a);

    if (this.def.id === 'artillery') {
      sound.playArtilleryLaunch();
      // Backblast smoke & flash out the rear of the artillery rail!
      const rearX = this.pivotWorld.x - forwardX * 14;
      const rearY = this.pivotWorld.y - forwardY * 14;
      this.particles.emitFirePuff(rearX, rearY, -forwardX * 90, -forwardY * 90, 20, 75, 0.25, 0xffa629, 0.95);
      for (let i = 0; i < 8; i++) {
        this.particles.emitSmokePuff(
          rearX + (Math.random() - 0.5) * 16,
          Math.max(10, rearY + (Math.random() - 0.5) * 16),
          -forwardX * (120 + Math.random() * 140) + (Math.random() - 0.5) * 60,
          -forwardY * (120 + Math.random() * 140) + 30,
          18, 68, 1.2 + Math.random() * 0.5, 0.88, 0xe2e8f0, 14
        );
      }
    } else if (this.def.id === 'silo') {
      sound.playArtilleryLaunch();
      // Cold-launch dense pressurized steam blast straight out of the silo pit!
      for (let i = 0; i < 14; i++) {
        this.particles.emitSmokePuff(
          (Math.random() - 0.5) * 34,
          16 + Math.random() * 20,
          (Math.random() - 0.5) * 160,
          90 + Math.random() * 180,
          24, 95, 1.5 + Math.random() * 0.6, 0.94, 0xf8fafc, 22
        );
      }
    } else if (this.def.id === 'railgun') {
      sound.playRailgun();
      // High-energy cyan electromagnetic discharge sparks along the track!
      this.particles.emitShockwave(rocketX, rocketY, 140, 0x38bdf8, 0.35, 0.85, 0.85);
      for (let i = 0; i < 28; i++) {
        this.particles.emit(
          this.pivotWorld.x + forwardX * (Math.random() * 95),
          this.pivotWorld.y + forwardY * (Math.random() * 95),
          forwardX * (180 + Math.random() * 260) + (Math.random() - 0.5) * 120,
          forwardY * (180 + Math.random() * 260) + (Math.random() - 0.5) * 120,
          { r: 0.3, g: 0.88, b: 1.0 },
          10 + Math.random() * 8,
          0.35 + Math.random() * 0.25,
          1.3
        );
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.beaconMat) {
      const pulse = Math.sin(this.time * 4.8) > 0.15 ? 1.0 : 0.22;
      if (this.def.id === 'silo') {
        this.beaconMat.color.setRGB(0.95 * pulse, 0.18 * pulse, 0.18 * pulse);
      } else {
        this.beaconMat.color.setRGB(0.96 * pulse, 0.45 * pulse, 0.08 * pulse);
      }
    }
  }
}
