import * as THREE from 'three';
import { mats } from './Materials.js';
import { normalizeShapeUVs } from '../game/PartGeometry.js';
import { terrain } from '../game/Terrain.js';

export class EngineRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.baseWidth = 1280;
    this.baseHeight = 720;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02040a);

    const aspect = this.width / this.height;
    const viewHeight = this.baseHeight;
    const viewWidth = viewHeight * aspect;

    this.camera = new THREE.OrthographicCamera(
      -viewWidth / 2,
      viewWidth / 2,
      viewHeight / 2,
      -viewHeight / 2,
      0.1,
      1000
    );
    this.camera.position.set(0, 180, 100);
    this.camera.lookAt(0, 180, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.shakeIntensity = 0;
    this.shakeDecay = 7.5;
    this.cameraTarget = new THREE.Vector2(0, 180);
    this.cameraSmoothing = 0.08;
    this.targetZoom = 1.0;
    this.currentZoom = 1.0;
    this.time = 0;
    this.isBlueprintMode = false;
    this.isNightMode = false;

    // Infinite world streaming trackers
    this.lastTerrainCenterX = 999999;
    this.lastMountainCenterX = 999999;
    this.clouds = []; // [{ mesh, x, y, w, h, drift }]

    this.terrainGroup = new THREE.Group();
    this.mountainsGroup = new THREE.Group();
    this.scene.add(this.terrainGroup);
    this.scene.add(this.mountainsGroup);

    this.setupEnvironment();

    window.addEventListener('resize', () => this.onResize());
  }

  createMountainRange(minX, maxX, step, baseHeight, amp1, amp2, amp3, seed, z, mat) {
    const shape = new THREE.Shape();
    shape.moveTo(minX, -350);
    for (let x = minX; x <= maxX; x += step) {
      const n1 = 1 - Math.abs(Math.sin(x * 0.0014 + seed));
      const n2 = 1 - Math.abs(Math.sin(x * 0.0039 + seed * 2.1));
      const n3 = Math.sin(x * 0.011 + seed * 4.3) * 0.5 + 0.5;
      const y = baseHeight + (n1 * n1) * amp1 + n2 * amp2 + n3 * amp3;
      shape.lineTo(x, y);
    }
    shape.lineTo(maxX, -350);
    shape.closePath();

    const geo = normalizeShapeUVs(new THREE.ShapeGeometry(shape));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = z;
    return mesh;
  }

  rebuildMountainsAround(centerX) {
    while (this.mountainsGroup.children.length > 0) {
      const c = this.mountainsGroup.children[0];
      this.mountainsGroup.remove(c);
      if (c.geometry) c.geometry.dispose();
    }

    const farMat = this.isNightMode
      ? mats.makeVerticalGradientMat('mtnFarNight', '#17263f', '#101b2e', '#1f3354', 0.88)
      : mats.makeVerticalGradientMat('mtnFar', '#9cb8d4', '#7e9fbe', '#b8d4ea', 0.75);
    const midMat = this.isNightMode
      ? mats.makeVerticalGradientMat('mtnMidNight', '#0e182a', '#09111f', '#15243b', 0.94)
      : mats.makeVerticalGradientMat('mtnMid', '#5a7691', '#48627a', '#7c99b5', 0.88);
    const nearMat = this.isNightMode
      ? mats.makeVerticalGradientMat('mtnNearNight', '#080e18', '#050a12', '#0d1726', 0.98)
      : mats.makeVerticalGradientMat('mtnNear', '#324552', '#263640', '#3f5460', 0.96);

    const span = 9000;
    const minX = centerX - span;
    const maxX = centerX + span;

    this.mountainsGroup.add(
      this.createMountainRange(minX, maxX, 85, 110, 290, 95, 32, 0.7, -15, farMat),
      this.createMountainRange(minX, maxX, 75, 55, 195, 70, 24, 2.4, -12, midMat),
      this.createMountainRange(minX, maxX, 65, 10, 115, 48, 18, 4.9, -9, nearMat)
    );
    this.lastMountainCenterX = centerX;
  }

  setupEnvironment() {
    // 1. Tall Infinite-Tracking Sky-to-Space Vertical Gradient Backdrop
    const skyGeo = new THREE.PlaneGeometry(34000, 11000);
    this.skyMat = new THREE.MeshBasicMaterial({ map: mats.skyGradientTexture });
    this.skyBackdrop = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyBackdrop.position.set(0, 5200, -30);
    this.scene.add(this.skyBackdrop);

    // Blueprint dark overlay + grid (visible ONLY in Build Hangar mode)
    this.blueprintBackdrop = new THREE.Group();
    const bpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 2400),
      new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.94 })
    );
    bpBg.position.set(0, 400, -14);
    this.blueprintBackdrop.add(bpBg);

    const gridHelper = new THREE.GridHelper(3200, 80, 0x1e3554, 0x132238);
    gridHelper.rotation.x = Math.PI / 2;
    gridHelper.position.set(0, 400, -13);
    this.blueprintBackdrop.add(gridHelper);
    this.blueprintBackdrop.visible = false;
    this.scene.add(this.blueprintBackdrop);

    // 2. Infinite-Tracking High-Altitude Starfield
    const starCount = 650;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 4800;
      starPositions[i * 3 + 1] = 1000 + Math.random() * 5500;
      starPositions[i * 3 + 2] = -24;
      const b = 0.5 + Math.random() * 0.5;
      starColors[i * 3] = b * 0.92;
      starColors[i * 3 + 1] = b * 0.96;
      starColors[i * 3 + 2] = b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    this.starsMat = new THREE.PointsMaterial({
      size: 2.2,
      vertexColors: true,
      transparent: true,
      opacity: 0.0
    });
    this.stars = new THREE.Points(starGeo, this.starsMat);
    this.scene.add(this.stars);

    // 2b. Low-Altitude Night Starfield + Moon (visible during Night Ops!)
    const lowStarCount = 260;
    const lowStarPos = new Float32Array(lowStarCount * 3);
    const lowStarCol = new Float32Array(lowStarCount * 3);
    for (let i = 0; i < lowStarCount; i++) {
      lowStarPos[i * 3] = (Math.random() - 0.5) * 4200;
      lowStarPos[i * 3 + 1] = 140 + Math.random() * 1150;
      lowStarPos[i * 3 + 2] = -24;
      const b = 0.45 + Math.random() * 0.55;
      lowStarCol[i * 3] = b * 0.88;
      lowStarCol[i * 3 + 1] = b * 0.94;
      lowStarCol[i * 3 + 2] = b;
    }
    const lowStarGeo = new THREE.BufferGeometry();
    lowStarGeo.setAttribute('position', new THREE.BufferAttribute(lowStarPos, 3));
    lowStarGeo.setAttribute('color', new THREE.BufferAttribute(lowStarCol, 3));
    this.nightStarsMat = new THREE.PointsMaterial({
      size: 2.0,
      vertexColors: true,
      transparent: true,
      opacity: 0.85
    });
    this.nightStars = new THREE.Points(lowStarGeo, this.nightStarsMat);
    this.nightStars.visible = false;
    this.scene.add(this.nightStars);

    this.moonMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshBasicMaterial({
        map: mats.moonTexture,
        transparent: true,
        depthWrite: false
      })
    );
    this.moonMesh.position.set(380, 460, -23);
    this.moonMesh.visible = false;
    this.scene.add(this.moonMesh);

    // 3. Infinite-Wrapping Interactive Volumetric Clouds (Cumulus + High Cirrus)
    this.cloudsGroup = new THREE.Group();
    this.cumulusMat = new THREE.MeshBasicMaterial({
      map: mats.cloudTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    for (let i = 0; i < 20; i++) {
      const scale = 0.9 + Math.random() * 1.25;
      const w = 290 * scale;
      const h = 115 * scale;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.cumulusMat);
      const cx = -2200 + i * 240 + (Math.random() - 0.5) * 120;
      const cy = 340 + Math.random() * 680;
      mesh.position.set(cx, cy, 3.5);
      this.cloudsGroup.add(mesh);
      this.clouds.push({ mesh, x: cx, y: cy, w, h, drift: -(4 + Math.random() * 6), interactive: true });
    }
    this.cirrusMat = new THREE.MeshBasicMaterial({
      map: mats.cloudTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    for (let i = 0; i < 12; i++) {
      const scale = 1.5 + Math.random() * 1.4;
      const w = 340 * scale;
      const h = 65 * scale;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.cirrusMat);
      const cx = -2200 + i * 380 + (Math.random() - 0.5) * 160;
      const cy = 1400 + Math.random() * 750;
      mesh.position.set(cx, cy, 3.2);
      this.cloudsGroup.add(mesh);
      this.clouds.push({ mesh, x: cx, y: cy, w, h, drift: -(8 + Math.random() * 8), interactive: true });
    }
    this.scene.add(this.cloudsGroup);

    // 4. Initial Mountain Ridges
    this.rebuildMountainsAround(0);
  }

  // Check if rocket is flying through a cloud (triggers trailing mist wake!)
  isPointInCloud(x, y) {
    if (this.isBlueprintMode) return false;
    for (const c of this.clouds) {
      if (!c.interactive) continue;
      if (Math.abs(x - c.x) < c.w * 0.42 && Math.abs(y - c.y) < c.h * 0.36) {
        return true;
      }
    }
    return false;
  }

  // Dynamically builds infinite terrain chunk centered around camera X (including all craters!)
  rebuildTerrainMesh(terrainSys = terrain, centerX = this.camera.position.x) {
    while (this.terrainGroup.children.length > 0) {
      const child = this.terrainGroup.children[0];
      this.terrainGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
    }

    const halfSpan = 8200;
    const minX = Math.floor((centerX - halfSpan) / 35) * 35;
    const maxX = Math.ceil((centerX + halfSpan) / 35) * 35;
    const step = 35;
    const bottomY = -3200;

    const shape = new THREE.Shape();
    shape.moveTo(minX, bottomY);

    const ridgePoints = [];
    for (let x = minX; x <= maxX; x += step) {
      const y = terrainSys.getHeight(x);
      shape.lineTo(x, y);
      ridgePoints.push(new THREE.Vector3(x, y + 0.8, -3.8));
    }
    shape.lineTo(maxX, bottomY);
    shape.closePath();

    const geo = normalizeShapeUVs(new THREE.ShapeGeometry(shape));
    const groundMat = new THREE.MeshBasicMaterial({
      map: this.isNightMode ? mats.nightGroundGradientTexture : mats.groundGradientTexture
    });
    const terrainMesh = new THREE.Mesh(geo, groundMat);
    terrainMesh.position.z = -5;
    this.terrainGroup.add(terrainMesh);

    const ridgeGeo = new THREE.BufferGeometry().setFromPoints(ridgePoints);
    const ridgeLine = new THREE.Line(
      ridgeGeo,
      new THREE.LineBasicMaterial({
        color: this.isNightMode ? 0x2b435c : 0x6f8564,
        transparent: true,
        opacity: this.isNightMode ? 0.72 : 0.85
      })
    );
    this.terrainGroup.add(ridgeLine);

    this.lastTerrainCenterX = centerX;
    terrainSys.dirty = false;
  }

  setTimeOfDay(timeOfDay) {
    const nextNight = timeOfDay === 'night';
    const changed = this.isNightMode !== nextNight;
    this.isNightMode = nextNight;

    this.skyMat.map = this.isNightMode ? mats.nightSkyGradientTexture : mats.skyGradientTexture;
    this.skyMat.needsUpdate = true;

    if (this.cumulusMat) {
      this.cumulusMat.color.setHex(this.isNightMode ? 0x1b2942 : 0xffffff);
      this.cumulusMat.opacity = this.isNightMode ? 0.48 : 0.85;
    }
    if (this.cirrusMat) {
      this.cirrusMat.color.setHex(this.isNightMode ? 0x142036 : 0xffffff);
      this.cirrusMat.opacity = this.isNightMode ? 0.30 : 0.42;
    }
    if (this.nightStars) {
      this.nightStars.visible = this.isNightMode && !this.isBlueprintMode;
    }
    if (this.moonMesh) {
      this.moonMesh.visible = this.isNightMode && !this.isBlueprintMode;
    }

    if (changed) {
      this.rebuildMountainsAround(this.camera.position.x);
      this.rebuildTerrainMesh(terrain, this.camera.position.x);
    }
  }

  setBlueprintMode(enabled) {
    this.isBlueprintMode = enabled;
    this.blueprintBackdrop.visible = enabled;
    this.cloudsGroup.visible = !enabled;
    this.mountainsGroup.visible = !enabled;
    if (this.nightStars) this.nightStars.visible = this.isNightMode && !enabled;
    if (this.moonMesh) this.moonMesh.visible = this.isNightMode && !enabled;
  }

  onResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    const aspect = this.width / this.height;
    const viewHeight = this.baseHeight;
    const viewWidth = viewHeight * aspect;

    this.camera.left = -viewWidth / 2;
    this.camera.right = viewWidth / 2;
    this.camera.top = viewHeight / 2;
    this.camera.bottom = -viewHeight / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(this.width, this.height);
  }

  addShake(amount, maxCap = 16, decay = 7.5) {
    this.shakeDecay = decay;
    this.shakeIntensity = Math.min(this.shakeIntensity + amount, maxCap);
  }

  setCameraTarget(x, y) {
    this.cameraTarget.set(x, y);
  }

  setTargetZoom(zoom) {
    this.targetZoom = Math.max(0.08, Math.min(1.25, zoom));
  }

  updateCamera(dt) {
    this.time += dt;

    if (this.beaconMat) {
      const pulse = Math.sin(this.time * 4.5) > 0.2 ? 1.0 : 0.25;
      this.beaconMat.color.setRGB(0.96 * pulse, 0.35 * pulse, 0.1 * pulse);
    }

    const smooth = 1 - Math.exp(-this.cameraSmoothing * 60 * dt);
    this.camera.position.x += (this.cameraTarget.x - this.camera.position.x) * smooth;
    this.camera.position.y += (this.cameraTarget.y - this.camera.position.y) * smooth;

    this.currentZoom += (this.targetZoom - this.currentZoom) * (1 - Math.exp(-4.2 * dt));
    if (Math.abs(this.camera.zoom - this.currentZoom) > 0.0005) {
      this.camera.zoom = this.currentZoom;
      this.camera.updateProjectionMatrix();
    }

    // Infinite terrain streaming + instant crater rebuild
    if (terrain.dirty || Math.abs(this.camera.position.x - this.lastTerrainCenterX) > 650) {
      this.rebuildTerrainMesh(terrain, this.camera.position.x);
    }

    // Infinite mountain ridge streaming
    if (Math.abs(this.camera.position.x - this.lastMountainCenterX) > 1800) {
      this.rebuildMountainsAround(this.camera.position.x);
    }

    // Infinite cloud wrapping around camera X
    const camX = this.camera.position.x;
    const cloudWrapHalf = 2500;
    for (const c of this.clouds) {
      c.x += c.drift * dt;
      if (c.x < camX - cloudWrapHalf) c.x += cloudWrapHalf * 2;
      else if (c.x > camX + cloudWrapHalf) c.x -= cloudWrapHalf * 2;
      c.mesh.position.x = c.x;
    }

    // Stars emerge above 1300m in daytime, or shine brightly everywhere during Night Ops!
    const starVis = this.isNightMode
      ? 0.88
      : Math.max(0.0, Math.min(0.95, (this.camera.position.y - 1300) / 1600));
    this.starsMat.opacity = this.isBlueprintMode ? 0.2 : starVis;
    this.stars.position.x = camX;
    if (this.nightStars) {
      this.nightStars.position.x = camX;
    }
    if (this.moonMesh) {
      this.moonMesh.position.x = camX + 380;
      this.moonMesh.position.y = Math.max(440, this.camera.position.y * 0.72 + 270);
    }

    // Sky backdrop tracks camera infinitely
    this.skyBackdrop.position.x = camX;

    if (this.shakeIntensity > 0.1) {
      const offsetX = (Math.random() - 0.5) * this.shakeIntensity;
      const offsetY = (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.x += offsetX;
      this.camera.position.y += offsetY;
      this.shakeIntensity -= this.shakeIntensity * this.shakeDecay * dt;
    } else {
      this.shakeIntensity = 0;
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
