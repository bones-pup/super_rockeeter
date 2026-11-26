import * as THREE from 'three';
import { COLORS } from './Constants.js';
import { sound } from '../engine/Sound.js';
import { mats } from '../engine/Materials.js';
import { normalizeShapeUVs } from './PartGeometry.js';

export class TargetStation {
  constructor(scene, particles, x, y = 0, targetType = 'radar') {
    this.scene = scene;
    this.particles = particles;
    this.x = x;
    this.baseY = y;
    this.y = y;
    this.targetType = targetType;
    this.isDestroyed = false;
    this.hitRadius = 78;
    this.corePulseTime = 0;

    this.mesh = new THREE.Group();
    this.scene.add(this.mesh);

    if (targetType === 'building') {
      this.buildBuildingMesh();
    } else if (targetType === 'satellite') {
      this.buildSatelliteMesh();
    } else if (targetType === 'reactor') {
      this.buildReactorMesh();
    } else {
      this.buildRadarMesh();
    }

    this.addBeaconBeam();
    this.mesh.position.set(this.x, this.y, 0);
  }

  addBeaconBeam() {
    const beamColor = this.targetType === 'satellite' ? 0x38bdf8
      : this.targetType === 'reactor' ? 0x22d3ee
      : 0xe3b341;

    const beamGeo = new THREE.PlaneGeometry(14, 1800);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: beamColor,
      transparent: true,
      opacity: 0.12
    });
    const beam = new THREE.Mesh(beamGeo, this.beamMat);
    beam.position.set(0, 900, -1);
    this.mesh.add(beam);
  }

  // Type 1: Fortified Command HQ Building
  buildBuildingMesh() {
    const fillMat = mats.concrete;
    const darkMat = mats.darkMetal;
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
    const winMat = mats.cockpitGlass;

    // Main central tower
    const mainGeo = new THREE.PlaneGeometry(96, 175);
    const main = new THREE.Mesh(mainGeo, fillMat);
    main.position.set(0, 87.5, 0.1);
    main.add(new THREE.LineSegments(new THREE.EdgesGeometry(mainGeo), strokeMat));
    this.mesh.add(main);

    // Left & Right armored side wings
    const wingGeo = new THREE.PlaneGeometry(54, 105);
    for (const sx of [-74, 74]) {
      const wing = new THREE.Mesh(wingGeo, fillMat);
      wing.position.set(sx, 52.5, 0.05);
      wing.add(new THREE.LineSegments(new THREE.EdgesGeometry(wingGeo), strokeMat));
      this.mesh.add(wing);

      // Wing windows
      for (let row = 0; row < 3; row++) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(34, 8), winMat);
        w.position.set(sx, 34 + row * 24, 0.15);
        this.mesh.add(w);
      }
    }

    // Main tower glowing windows (5 floors)
    for (let row = 0; row < 5; row++) {
      for (let col = -1; col <= 1; col++) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), winMat);
        w.position.set(col * 28, 42 + row * 26, 0.18);
        this.mesh.add(w);
      }
    }

    // Blast door at ground level
    const doorGeo = new THREE.PlaneGeometry(36, 26);
    const door = new THREE.Mesh(doorGeo, darkMat);
    door.position.set(0, 13, 0.2);
    this.mesh.add(door);

    // Rooftop antenna spire & pulsing core
    const spire = new THREE.Mesh(new THREE.PlaneGeometry(6, 55), darkMat);
    spire.position.set(0, 202, 0.15);
    this.mesh.add(spire);

    this.coreMesh = new THREE.Mesh(
      new THREE.CircleGeometry(10, 18),
      new THREE.MeshBasicMaterial({ color: COLORS.accentRed })
    );
    this.coreMesh.position.set(0, 230, 0.25);
    this.mesh.add(this.coreMesh);

    this.hitRadius = 88;
    this.targetCenter = { x: this.x, y: this.y + 95 };
  }

  // Type 2: Solar Radar Array (from plan.svg)
  buildRadarMesh() {
    const fillMat = mats.concrete;
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
    const solarMat = mats.solarPanel;
    const gridMat = new THREE.LineBasicMaterial({ color: 0x60a5fa });

    const domeShape = new THREE.Shape();
    domeShape.absarc(0, 0, 70, 0, Math.PI, false);
    domeShape.lineTo(-70, 0);
    domeShape.closePath();

    const domeGeo = normalizeShapeUVs(new THREE.ShapeGeometry(domeShape));
    const dome = new THREE.Mesh(domeGeo, fillMat);
    dome.add(new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo), strokeMat));
    this.mesh.add(dome);

    const mastGeo = new THREE.PlaneGeometry(24, 160);
    const mast = new THREE.Mesh(mastGeo, fillMat);
    mast.position.set(0, 90, 0.1);
    mast.add(new THREE.LineSegments(new THREE.EdgesGeometry(mastGeo), strokeMat));
    this.mesh.add(mast);

    for (const by of [75, 95]) {
      const bGeo = new THREE.PlaneGeometry(80, 8);
      const b = new THREE.Mesh(bGeo, fillMat);
      b.position.set(0, by, 0.2);
      b.add(new THREE.LineSegments(new THREE.EdgesGeometry(bGeo), strokeMat));
      this.mesh.add(b);
    }

    this.coreMesh = new THREE.Mesh(
      new THREE.CircleGeometry(16, 24),
      new THREE.MeshBasicMaterial({ color: COLORS.accentYellow })
    );
    this.coreMesh.position.set(0, 150, 0.3);
    this.mesh.add(this.coreMesh);

    const armGeo = new THREE.PlaneGeometry(150, 14);
    const arm = new THREE.Mesh(armGeo, fillMat);
    arm.position.set(0, 150, 0.15);
    arm.add(new THREE.LineSegments(new THREE.EdgesGeometry(armGeo), strokeMat));
    this.mesh.add(arm);

    const panelW = 75;
    const panelH = 88;
    for (const px of [-85, 85]) {
      const pGeo = new THREE.PlaneGeometry(panelW, panelH);
      const panel = new THREE.Mesh(pGeo, fillMat);
      panel.position.set(px, 150, 0.2);
      panel.add(new THREE.LineSegments(new THREE.EdgesGeometry(pGeo), strokeMat));
      this.mesh.add(panel);

      for (let i = 0; i < 6; i++) {
        const segY = -panelH / 2 + 10 + i * 14;
        const segGeo = new THREE.PlaneGeometry(panelW - 10, 8);
        const seg = new THREE.Mesh(segGeo, solarMat);
        seg.position.set(0, segY, 0.05);
        seg.add(new THREE.LineSegments(new THREE.EdgesGeometry(segGeo), gridMat));
        panel.add(seg);
      }
    }

    this.hitRadius = 78;
    this.targetCenter = { x: this.x, y: this.y + 130 };
  }

  // Type 3: High-Altitude Orbital Defense Satellite
  buildSatelliteMesh() {
    const goldMat = mats.separatorGold;
    const fillMat = mats.rocketBody;
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
    const solarMat = mats.solarPanel;
    const gridMat = new THREE.LineBasicMaterial({ color: 0x60a5fa });

    // Central satellite bus (gold foil hull)
    const busGeo = new THREE.PlaneGeometry(54, 48);
    const bus = new THREE.Mesh(busGeo, goldMat);
    bus.add(new THREE.LineSegments(new THREE.EdgesGeometry(busGeo), strokeMat));
    this.mesh.add(bus);

    // Lower parabolic dish pointing down
    const dishShape = new THREE.Shape();
    dishShape.absarc(0, -34, 24, 0, Math.PI, false);
    dishShape.closePath();
    const dishGeo = new THREE.ShapeGeometry(dishShape);
    const dish = new THREE.Mesh(dishGeo, fillMat);
    dish.add(new THREE.LineSegments(new THREE.EdgesGeometry(dishGeo), strokeMat));
    this.mesh.add(dish);

    // Truss arms + Twin Wide Solar Wings
    const truss = new THREE.Mesh(new THREE.PlaneGeometry(240, 8), fillMat);
    truss.position.set(0, 0, -0.05);
    this.mesh.add(truss);

    for (const sx of [-98, 98]) {
      const wGeo = new THREE.PlaneGeometry(115, 42);
      const wing = new THREE.Mesh(wGeo, solarMat);
      wing.position.set(sx, 0, 0.05);
      wing.add(new THREE.LineSegments(new THREE.EdgesGeometry(wGeo), gridMat));
      this.mesh.add(wing);

      // Solar cell grid lines
      for (let gx = -38; gx <= 38; gx += 19) {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(gx, -21, 0.08),
            new THREE.Vector3(gx, 21, 0.08)
          ]),
          gridMat
        );
        wing.add(line);
      }
    }

    // Pulsing sensor core
    this.coreMesh = new THREE.Mesh(
      new THREE.CircleGeometry(12, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    this.coreMesh.position.set(0, 0, 0.2);
    this.mesh.add(this.coreMesh);

    this.hitRadius = 76;
    this.targetCenter = { x: this.x, y: this.y };
  }

  // Type 4: Nuclear Reactor Complex
  buildReactorMesh() {
    const fillMat = mats.concrete;
    const darkMat = mats.darkMetal;
    const strokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b });

    // Twin hyperbolic cooling towers
    for (const tx of [-95, 95]) {
      const shape = new THREE.Shape();
      shape.moveTo(-42, 0);
      shape.lineTo(42, 0);
      shape.lineTo(28, 130);
      shape.lineTo(34, 165);
      shape.lineTo(-34, 165);
      shape.lineTo(-28, 130);
      shape.closePath();

      const geo = normalizeShapeUVs(new THREE.ShapeGeometry(shape));
      const tower = new THREE.Mesh(geo, fillMat);
      tower.position.set(tx, 0, 0.05);
      tower.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), strokeMat));
      this.mesh.add(tower);
    }

    // Central reactor containment dome
    const domeShape = new THREE.Shape();
    domeShape.absarc(0, 35, 68, 0, Math.PI, false);
    domeShape.lineTo(-68, 0);
    domeShape.lineTo(68, 0);
    domeShape.closePath();

    const domeGeo = normalizeShapeUVs(new THREE.ShapeGeometry(domeShape));
    const dome = new THREE.Mesh(domeGeo, darkMat);
    dome.position.set(0, 0, 0.15);
    dome.add(new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo), strokeMat));
    this.mesh.add(dome);

    // Glowing cyan fusion core window
    this.coreMesh = new THREE.Mesh(
      new THREE.CircleGeometry(24, 24),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    this.coreMesh.position.set(0, 58, 0.25);
    this.mesh.add(this.coreMesh);

    this.hitRadius = 92;
    this.targetCenter = { x: this.x, y: this.y + 72 };
  }

  update(dt) {
    if (this.isDestroyed) return;
    this.corePulseTime += dt * 4;

    if (this.coreMesh) {
      const scale = 1.0 + Math.sin(this.corePulseTime) * 0.18;
      this.coreMesh.scale.set(scale, scale, 1);
    }

    if (this.beamMat) {
      this.beamMat.opacity = 0.08 + Math.sin(this.corePulseTime * 0.7) * 0.04;
    }

    // Gentle orbital bobbing for Satellite target
    if (this.targetType === 'satellite') {
      this.y = this.baseY + Math.sin(this.corePulseTime * 0.45) * 22;
      this.mesh.position.y = this.y;
      this.targetCenter.y = this.y;
    }
  }

  checkCollision(rocket) {
    if (this.isDestroyed || rocket.isDestroyed) return false;
    const dist = Math.hypot(rocket.x - this.targetCenter.x, rocket.y - this.targetCenter.y);
    return dist < (this.hitRadius + rocket.hitRadius);
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.mesh.visible = false;
    sound.playExplosion();
    sound.playVictory();

    this.particles.emitExplosion(this.targetCenter.x, this.targetCenter.y, 130, 500, true);
    setTimeout(() => {
      this.particles.emitExplosion(this.targetCenter.x - 75, this.targetCenter.y, 80, 360, true);
      this.particles.emitExplosion(this.targetCenter.x + 75, this.targetCenter.y, 80, 360, true);
    }, 150);
  }

  remove() {
    this.scene.remove(this.mesh);
  }
}
