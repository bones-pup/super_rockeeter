import * as THREE from 'three';
import { mats } from './Materials.js';
import { terrain } from '../game/Terrain.js';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.maxParticles = 1600;

    // Layered mesh FX
    this.smokePuffs = [];
    this.firePuffs = [];
    this.shockwaves = [];
    this.debris = [];
    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    // Dense organic cloud/smoke puff texture (thick & opaque core!)
    const puffCanvas = document.createElement('canvas');
    puffCanvas.width = 64;
    puffCanvas.height = 64;
    const pctx = puffCanvas.getContext('2d');
    const pgrad = pctx.createRadialGradient(32, 32, 6, 32, 32, 32);
    pgrad.addColorStop(0, 'rgba(250, 252, 255, 0.99)');
    pgrad.addColorStop(0.55, 'rgba(220, 228, 238, 0.88)');
    pgrad.addColorStop(0.84, 'rgba(165, 180, 198, 0.36)');
    pgrad.addColorStop(1, 'rgba(130, 145, 165, 0)');
    pctx.fillStyle = pgrad;
    pctx.beginPath();
    pctx.arc(32, 32, 32, 0, Math.PI * 2);
    pctx.fill();
    this.smokeTex = new THREE.CanvasTexture(puffCanvas);
    this.quadGeo = new THREE.PlaneGeometry(1, 1);

    // Additive spark/ember point particles
    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.sizes = new Float32Array(this.maxParticles);

    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

    const material = new THREE.PointsMaterial({
      size: 14,
      vertexColors: true,
      map: mats.flameGlowTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.points = new THREE.Points(geometry, material);
    this.scene.add(this.points);
  }

  emit(x, y, vx, vy, color, size, life, decay = 1.0, drag = 0.97) {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push({
      x, y, vx, vy,
      r: color.r, g: color.g, b: color.b,
      size, maxSize: size,
      life, maxLife: life,
      decay, drag
    });
  }

  emitSmokePuff(x, y, vx, vy, startSize, endSize, life, opacity = 0.92, tint = 0xe2e8f0, buoyancy = 16, drag = 0.94) {
    if (this.smokePuffs.length > 560) {
      const oldest = this.smokePuffs.shift();
      this.fxGroup.remove(oldest.mesh);
      oldest.mesh.material.dispose();
    }

    const mat = new THREE.MeshBasicMaterial({
      map: this.smokeTex,
      color: tint,
      transparent: true,
      opacity,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.quadGeo, mat);
    mesh.position.set(x, y, 4.2);
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.scale.set(startSize, startSize, 1);
    this.fxGroup.add(mesh);

    this.smokePuffs.push({
      mesh,
      vx, vy,
      startSize, endSize,
      life, maxLife: life,
      baseOpacity: opacity,
      buoyancy,
      drag,
      rotSpeed: (Math.random() - 0.5) * 1.4
    });
  }

  // Additive glowing fireball / thermal flash puff
  emitFirePuff(x, y, vx, vy, startSize, endSize, life, color = 0xffaa33, opacity = 0.95) {
    if (this.firePuffs.length > 140) {
      const oldest = this.firePuffs.shift();
      this.fxGroup.remove(oldest.mesh);
      oldest.mesh.material.dispose();
    }

    const mat = new THREE.MeshBasicMaterial({
      map: mats.flameGlowTexture,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.quadGeo, mat);
    mesh.position.set(x, y, 5.2);
    mesh.scale.set(startSize, startSize, 1);
    this.fxGroup.add(mesh);

    this.firePuffs.push({
      mesh,
      vx, vy,
      startSize, endSize,
      life, maxLife: life,
      baseOpacity: opacity
    });
  }

  emitRocketExhaust(x, y, angle, spread = 0.25) {
    const backAngle = angle + Math.PI + (Math.random() - 0.5) * spread;
    const speed = 110 + Math.random() * 170;
    const vx = Math.cos(backAngle) * speed;
    const vy = Math.sin(backAngle) * speed;

    // Bright glowing spark
    this.emit(
      x + (Math.random() - 0.5) * 4,
      y + (Math.random() - 0.5) * 4,
      vx, vy,
      Math.random() < 0.35
        ? { r: 1.0, g: 0.96, b: 0.75 }
        : { r: 1.0, g: 0.52 + Math.random() * 0.32, b: 0.1 },
      10 + Math.random() * 6,
      0.24 + Math.random() * 0.14,
      1.35
    );

    if (Math.random() > 0.35) {
      this.emitSmokePuff(
        x + (Math.random() - 0.5) * 5,
        y + (Math.random() - 0.5) * 5,
        vx * 0.24 + (Math.random() - 0.5) * 18,
        vy * 0.24 + (Math.random() - 0.5) * 18,
        10 + Math.random() * 6,
        28 + Math.random() * 14,
        0.75 + Math.random() * 0.35,
        0.52,
        0xdce4ee,
        12
      );
    }
  }

  emitThickLiftoffSmoke(x, y, intensity = 1.0) {
    this.emitSmokePuff(
      x + (Math.random() - 0.5) * 20,
      y + Math.random() * 8,
      (Math.random() - 0.5) * 55,
      12 + Math.random() * 25,
      24 + Math.random() * 14,
      68 + Math.random() * 32,
      1.1 + Math.random() * 0.5,
      0.85 * intensity,
      0xf1f5f9,
      18
    );

    for (const side of [-1, 1]) {
      const vx = side * (75 + Math.random() * 175) * intensity;
      const vy = 8 + Math.random() * 34;
      this.emitSmokePuff(
        x + side * (8 + Math.random() * 22),
        y + 4 + Math.random() * 10,
        vx, vy,
        20 + Math.random() * 12,
        72 + Math.random() * 36,
        1.15 + Math.random() * 0.65,
        0.82 * intensity,
        Math.random() > 0.25 ? 0xe2e8f0 : 0xffedd5,
        14
      );
    }
  }

  emitMissileExhaust(x, y, forwardX, forwardY) {
    this.emit(
      x + (Math.random() - 0.5) * 3,
      y + (Math.random() - 0.5) * 3,
      -forwardX * (80 + Math.random() * 80) + (Math.random() - 0.5) * 25,
      -forwardY * (80 + Math.random() * 80) + (Math.random() - 0.5) * 25,
      { r: 1.0, g: 0.58 + Math.random() * 0.32, b: 0.14 },
      8 + Math.random() * 5,
      0.18 + Math.random() * 0.1,
      1.5
    );

    if (Math.random() > 0.25) {
      this.emitSmokePuff(
        x, y,
        -forwardX * 22 + (Math.random() - 0.5) * 14,
        -forwardY * 22 + (Math.random() - 0.5) * 14,
        7 + Math.random() * 4,
        22 + Math.random() * 10,
        0.65 + Math.random() * 0.3,
        0.58,
        0xdbe3ec,
        10
      );
    }
  }

  emitSnapSparks(x, y) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.emit(
        x, y,
        Math.cos(a) * spd, Math.sin(a) * spd,
        { r: 0.25, g: 0.8, b: 1.0 },
        9 + Math.random() * 5,
        0.35 + Math.random() * 0.2,
        1.4,
        0.92
      );
    }
  }

  emitShockwave(x, y, maxRadius = 180, color = 0xfff3d6, duration = 0.45, innerRatio = 0.9, opacity = 0.72) {
    const geo = new THREE.RingGeometry(innerRatio, 1.0, 56);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, 6.2);
    mesh.scale.set(14, 14, 1);
    this.fxGroup.add(mesh);

    this.shockwaves.push({
      mesh,
      radius: 14,
      maxRadius,
      life: duration,
      maxLife: duration,
      baseOpacity: opacity
    });
  }

  emitDebris(x, y, count = 16) {
    for (let i = 0; i < count; i++) {
      const w = 4 + Math.random() * 9;
      const h = 3 + Math.random() * 6;
      const geo = new THREE.PlaneGeometry(w, h);
      const isHot = Math.random() > 0.65;
      const mat = new THREE.MeshBasicMaterial({
        color: isHot ? 0xea580c : 0x334155,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, 5.5);
      this.fxGroup.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 310;
      this.debris.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 110,
        rotSpeed: (Math.random() - 0.5) * 14,
        life: 1.3 + Math.random() * 0.9,
        maxLife: 2.2
      });
    }
  }

  // Jagged rock, soil & grass turf chunks blasted upward when terrain is cratered!
  emitTerrainDebris(x, groundY, count = 26, power = 320, spreadX = 45) {
    const palette = [0x4f6147, 0x3b4837, 0x3f362c, 0x2a2f33, 0x575d63];

    for (let i = 0; i < count; i++) {
      // Create irregular jagged polygon rock chunk
      const r = (4 + Math.random() * 10) * Math.max(0.85, power / 320);
      const sides = 5 + Math.floor(Math.random() * 3);
      const shape = new THREE.Shape();
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const rad = r * (0.65 + Math.random() * 0.5);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (s === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      }
      shape.closePath();

      const col = palette[Math.floor(Math.random() * palette.length)];
      const geo = new THREE.ShapeGeometry(shape);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 1.0
      });
      const mesh = new THREE.Mesh(geo, mat);
      const spawnX = x + (Math.random() - 0.5) * spreadX * 2;
      mesh.position.set(spawnX, groundY + 6 + Math.random() * 12, 5.6);
      this.fxGroup.add(mesh);

      // Eject in realistic V-shaped crater cone (upward + outward)
      const ejectAngle = Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
      const spd = (0.45 + Math.random() * 0.95) * power;

      this.debris.push({
        mesh,
        vx: Math.cos(ejectAngle) * spd,
        vy: Math.sin(ejectAngle) * spd + 80,
        rotSpeed: (Math.random() - 0.5) * 12,
        life: 1.8 + Math.random() * 1.4,
        maxLife: 3.2,
        isRock: true
      });
    }
  }

  // Realistic multi-stage detonation: Thermal Flash -> Clustered Fireball -> Rising Dark Smoke Plume -> Embers & Debris
  emitExplosion(x, y, count = 90, power = 340, withShockwave = true) {
    const scale = Math.max(0.6, power / 320);

    // Stage 1: Blinding thermal flash core
    this.emitFirePuff(x, y, 0, 0, 30 * scale, 190 * scale, 0.24, 0xfffbeb, 0.98);

    if (withShockwave) {
      this.emitShockwave(x, y, power * 0.62, 0xffe4b5);
      this.emitDebris(x, y, Math.min(20, Math.floor(count / 5)));
    }

    // Stage 2: Clustered glowing fireball plumes
    const fireCount = withShockwave ? 14 : 7;
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (25 + Math.random() * 115) * scale;
      const col = i < 4 ? 0xffe066 : (Math.random() > 0.4 ? 0xff7b00 : 0xdc2626);
      this.emitFirePuff(
        x + (Math.random() - 0.5) * 24 * scale,
        y + (Math.random() - 0.5) * 24 * scale,
        Math.cos(a) * spd,
        Math.sin(a) * spd + 25,
        24 * scale,
        (95 + Math.random() * 55) * scale,
        0.42 + Math.random() * 0.38,
        col,
        0.88
      );
    }

    // Stage 3: Extra-dense volumetric billowing smoke clouds
    const smokeCount = withShockwave ? 34 : 14;
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (15 + Math.random() * 125) * scale;
      const roll = Math.random();
      let shade, opacity;
      if (roll < 0.26) {
        shade = 0xffedd5;
        opacity = 0.94;
      } else if (roll < 0.56) {
        shade = 0xb8c5d4;
        opacity = 0.92;
      } else {
        shade = Math.random() > 0.45 ? 0x1e242b : 0x3b4450;
        opacity = 0.95;
      }
      this.emitSmokePuff(
        x + (Math.random() - 0.5) * 38 * scale,
        y + (Math.random() - 0.5) * 28 * scale,
        Math.cos(a) * spd,
        Math.sin(a) * spd + 42,
        28 * scale,
        (115 + Math.random() * 85) * scale,
        1.7 + Math.random() * 1.3,
        opacity,
        shade,
        32
      );
    }

    // Stage 3B: Ground-hugging rolling shockwave smoke billows + Carve physical crater + Terrain Debris!
    const groundY = terrain.getHeight(x);
    if (y - groundY < 180) {
      if (withShockwave) {
        terrain.carveCrater(x, Math.min(110, 55 * scale), Math.min(48, 26 * scale));
        this.emitTerrainDebris(x, groundY, Math.round(22 * scale), 300 * scale, 40 * scale);
      }
      for (let i = 0; i < 7; i++) {
        for (const side of [-1, 1]) {
          const vx = side * (160 + Math.random() * 290) * scale;
          const vy = 10 + Math.random() * 44;
          this.emitSmokePuff(
            x + side * (12 + Math.random() * 28) * scale,
            groundY + 10 + Math.random() * 12,
            vx, vy,
            28 * scale,
            (110 + Math.random() * 68) * scale,
            1.7 + Math.random() * 0.9,
            0.94,
            Math.random() > 0.35 ? 0xe2e8f0 : 0xfde68a,
            12,
            0.968 // rolls much farther along the terrain!
          );
        }
      }
    }

    // Stage 4: Fast outward glowing ember sparks
    const sparkCount = Math.min(75, count);
    for (let i = 0; i < sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (60 + Math.random() * power * 1.15);
      this.emit(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed + 40,
        { r: 1.0, g: 0.65 + Math.random() * 0.3, b: 0.15 },
        7 + Math.random() * 9,
        0.5 + Math.random() * 0.75,
        1.0,
        0.95
      );
    }
  }

  // Swirling white mist pulled behind the rocket as it punches through a cloud!
  emitCloudWake(x, y, vx, vy) {
    for (let i = 0; i < 2; i++) {
      this.emitSmokePuff(
        x + (Math.random() - 0.5) * 18,
        y + (Math.random() - 0.5) * 18,
        vx * 0.38 + (Math.random() - 0.5) * 55,
        vy * 0.38 + (Math.random() - 0.5) * 55,
        18 + Math.random() * 12,
        62 + Math.random() * 32,
        0.9 + Math.random() * 0.45,
        0.52,
        0xf8fafc,
        4
      );
    }
  }

  // APOCALYPTIC Thermonuclear Mushroom Cloud + Giant Shockwave Blast + Massive Crater!
  emitNuclearExplosion(x, y) {
    const groundY = terrain.getHeight(x);
    if (y - groundY < 650) {
      terrain.carveCrater(x, 520, 155);
      // Massive volley of boulders, dirt & turf blasted high into the sky!
      this.emitTerrainDebris(x, groundY, 64, 720, 220);
    }

    // 1. Blinding thermal fireball core + HUGE visible shockwave blast rings!
    this.emitFirePuff(x, y, 0, 0, 240, 2200, 1.35, 0xffffff, 1.0);
    this.emitFirePuff(x, y + 80, 0, 45, 200, 1550, 2.0, 0xffc857, 0.98);
    this.emitShockwave(x, y, 2500, 0xffffff, 1.85, 0.78, 0.92);
    setTimeout(() => this.emitShockwave(x, y, 1950, 0xfde68a, 1.55, 0.84, 0.82), 110);
    setTimeout(() => this.emitShockwave(x, y, 1450, 0xfb923c, 1.3, 0.88, 0.72), 240);
    this.emitDebris(x, y, 52);

    // 2. Massive far-rolling Mach-stem ground dust & smoke wall racing across the horizon!
    const baseWaveY = Math.max(y, groundY + 24);
    for (let i = 0; i < 24; i++) {
      for (const side of [-1, 1]) {
        this.emitSmokePuff(
          x + side * (40 + i * 32),
          baseWaveY + Math.random() * 34,
          side * (520 + Math.random() * 820),
          16 + Math.random() * 75,
          95, 360 + Math.random() * 180,
          4.8 + Math.random() * 1.8,
          0.97,
          Math.random() > 0.3 ? 0xe2e8f0 : 0xfed7aa,
          12,
          0.988
        );
      }
    }

    // 3. Towering Nuclear Stem rising 1000+ meters into the sky
    for (let i = 0; i < 30; i++) {
      const sy = y + i * 34;
      this.emitFirePuff(
        x + (Math.random() - 0.5) * 140,
        sy,
        (Math.random() - 0.5) * 75,
        190 + i * 20,
        120, 380,
        2.2 + Math.random() * 0.9,
        i % 2 === 0 ? 0xff9f1c : 0xff4500,
        0.96
      );
      this.emitSmokePuff(
        x + (Math.random() - 0.5) * 165,
        sy,
        (Math.random() - 0.5) * 85,
        175 + i * 18,
        135, 420,
        5.8 + Math.random() * 2.0,
        0.97,
        i > 15 ? 0x334155 : 0xfde68a,
        62,
        0.96
      );
    }

    // 4. Colossal Horizon-Swallowing Toroidal Mushroom Cap
    for (let i = 0; i < 54; i++) {
      const a = Math.random() * Math.PI * 2;
      const spreadX = Math.cos(a) * (420 + Math.random() * 440);
      const spreadY = Math.sin(a) * (160 + Math.random() * 170) + 480;
      const isHot = i < 24;
      if (isHot) {
        this.emitFirePuff(
          x + spreadX * 0.42,
          y + 360 + Math.random() * 160,
          spreadX * 0.8,
          spreadY,
          170, 580 + Math.random() * 200,
          2.6 + Math.random() * 1.0,
          i < 9 ? 0xfff3b0 : 0xff5a00,
          0.96
        );
      }
      this.emitSmokePuff(
        x + spreadX * 0.48,
        y + 390 + Math.random() * 180,
        spreadX * 0.88,
        spreadY,
        185, 640 + Math.random() * 240,
        6.8 + Math.random() * 2.2,
        0.98,
        i % 3 === 0 ? 0xfed7aa : (i % 2 === 0 ? 0x475569 : 0x1e293b),
        52,
        0.96
      );
    }

    // 5. Dense shower of incandescent fallout embers
    for (let i = 0; i < 200; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 220 + Math.random() * 1100;
      this.emit(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed + 180,
        { r: 1.0, g: 0.78 + Math.random() * 0.22, b: 0.22 },
        12 + Math.random() * 14,
        1.5 + Math.random() * 1.6,
        0.75,
        0.975
      );
    }
  }

  update(dt) {
    // 1. Update additive spark particles
    const pos = this.positions;
    const col = this.colors;
    const siz = this.sizes;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt * p.decay;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.size = p.maxSize * (p.life / p.maxLife);
    }

    let count = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const idx = i * 3;
      pos[idx] = p.x;
      pos[idx + 1] = p.y;
      pos[idx + 2] = 5;

      const alpha = p.life / p.maxLife;
      col[idx] = p.r * alpha;
      col[idx + 1] = p.g * alpha;
      col[idx + 2] = p.b * alpha;
      siz[i] = p.size;
      count++;
    }

    for (let i = count; i < this.maxParticles; i++) {
      const idx = i * 3;
      pos[idx] = 0;
      pos[idx + 1] = 0;
      pos[idx + 2] = -9999;
      siz[i] = 0;
    }

    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.points.geometry.attributes.size.needsUpdate = true;

    // 2. Update Thick Smoke Puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.fxGroup.remove(s.mesh);
        s.mesh.material.dispose();
        this.smokePuffs.splice(i, 1);
        continue;
      }
      const t = 1 - (s.life / s.maxLife);
      const damp = Math.pow(s.drag || 0.94, dt * 60);
      s.vx *= damp;
      s.vy *= damp;
      s.vy += s.buoyancy * dt;
      s.mesh.position.x += s.vx * dt;
      const minGroundY = terrain.getHeight(s.mesh.position.x) + 8;
      s.mesh.position.y = Math.max(minGroundY, s.mesh.position.y + s.vy * dt);
      s.mesh.rotation.z += s.rotSpeed * dt;

      const curSize = s.startSize + (s.endSize - s.startSize) * (1 - Math.pow(1 - t, 2));
      s.mesh.scale.set(curSize, curSize, 1);
      s.mesh.material.opacity = s.baseOpacity * (1 - t);
    }

    // 3. Update Fireball Puffs
    for (let i = this.firePuffs.length - 1; i >= 0; i--) {
      const f = this.firePuffs[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.fxGroup.remove(f.mesh);
        f.mesh.material.dispose();
        this.firePuffs.splice(i, 1);
        continue;
      }
      const t = 1 - (f.life / f.maxLife);
      const damp = Math.pow(0.92, dt * 60);
      f.vx *= damp;
      f.vy *= damp;
      f.vy += 22 * dt;
      f.mesh.position.x += f.vx * dt;
      f.mesh.position.y += f.vy * dt;
      const curSize = f.startSize + (f.endSize - f.startSize) * (1 - Math.pow(1 - t, 3));
      f.mesh.scale.set(curSize, curSize, 1);
      f.mesh.material.opacity = f.baseOpacity * Math.pow(1 - t, 1.4);
    }

    // 4. Update Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = 1 - (sw.life / sw.maxLife);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const r = 14 + (sw.maxRadius - 14) * easeOut;
      sw.mesh.scale.set(r, r, 1);
      sw.mesh.material.opacity = (1 - t) * (sw.baseOpacity || 0.72);
    }

    // 5. Update Debris Shards (bouncing on varied terrain!)
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.fxGroup.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mesh.material.dispose();
        this.debris.splice(i, 1);
        continue;
      }
      d.vy -= 340 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      const groundH = terrain.getHeight(d.mesh.position.x) + 4;
      if (d.mesh.position.y < groundH) {
        d.mesh.position.y = groundH;
        d.vy = Math.abs(d.vy) * 0.4;
        d.vx *= 0.68;
      }
      d.mesh.rotation.z += d.rotSpeed * dt;
      d.mesh.material.opacity = Math.min(1, d.life * 1.1);
    }
  }

  hasActiveExplosionFX() {
    return (
      this.firePuffs.length > 0 ||
      this.shockwaves.length > 0 ||
      this.debris.length > 0 ||
      this.smokePuffs.length > 3
    );
  }

  clear() {
    this.particles = [];
    this.smokePuffs.forEach(s => { this.fxGroup.remove(s.mesh); s.mesh.material.dispose(); });
    this.smokePuffs = [];
    this.firePuffs.forEach(f => { this.fxGroup.remove(f.mesh); f.mesh.material.dispose(); });
    this.firePuffs = [];
    this.shockwaves.forEach(sw => { this.fxGroup.remove(sw.mesh); sw.mesh.geometry.dispose(); sw.mesh.material.dispose(); });
    this.shockwaves = [];
    this.debris.forEach(d => { this.fxGroup.remove(d.mesh); d.mesh.geometry.dispose(); d.mesh.material.dispose(); });
    this.debris = [];
  }
}
