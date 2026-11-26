import * as THREE from 'three';

function makeCanvasTexture(width, height, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

class MaterialLibrary {
  constructor() {
    this._cache = {};
  }

  getCylinderMetal(key, stops) {
    if (this._cache[key]) return this._cache[key];
    const tex = makeCanvasTexture(128, 64, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      stops.forEach(([pos, col]) => g.addColorStop(pos, col));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(w * 0.24, 0, w * 0.08, h);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, w, 2);
      ctx.fillRect(0, h - 2, w, 2);
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    this._cache[key] = mat;
    return mat;
  }

  get rocketBody() {
    return this.getCylinderMetal('rocketBody', [
      [0.0, '#9aa5b4'],
      [0.22, '#eef2f6'],
      [0.42, '#ffffff'],
      [0.72, '#cbd5e1'],
      [0.92, '#7c8a9d'],
      [1.0, '#5a6678']
    ]);
  }

  get darkMetal() {
    return this.getCylinderMetal('darkMetal', [
      [0.0, '#27303f'],
      [0.28, '#556378'],
      [0.52, '#3d495c'],
      [0.85, '#1e2633'],
      [1.0, '#131922']
    ]);
  }

  get srbBand() {
    return this.getCylinderMetal('srbBand', [
      [0.0, '#9a3412'],
      [0.25, '#fb923c'],
      [0.45, '#f97316'],
      [0.82, '#c2410c'],
      [1.0, '#7c2d12']
    ]);
  }

  get warheadRed() {
    return this.getCylinderMetal('warheadRed', [
      [0.0, '#7f1d1d'],
      [0.28, '#f87171'],
      [0.5, '#dc2626'],
      [0.85, '#991b1b'],
      [1.0, '#5c1111']
    ]);
  }

  get separatorGold() {
    return this.getCylinderMetal('separatorGold', [
      [0.0, '#78350f'],
      [0.28, '#fcd34d'],
      [0.5, '#f59e0b'],
      [0.85, '#b45309'],
      [1.0, '#662b0b']
    ]);
  }

  get cockpitGlass() {
    return this.getCylinderMetal('cockpitGlass', [
      [0.0, '#0c4a6e'],
      [0.3, '#38bdf8'],
      [0.55, '#bae6fd'],
      [0.85, '#0284c7'],
      [1.0, '#082f49']
    ]);
  }

  get concrete() {
    return this.getCylinderMetal('concrete', [
      [0.0, '#64748b'],
      [0.25, '#cbd5e1'],
      [0.6, '#94a3b8'],
      [0.9, '#64748b'],
      [1.0, '#475569']
    ]);
  }

  get solarPanel() {
    if (this._cache.solarPanel) return this._cache.solarPanel;
    const tex = makeCanvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0.0, '#1e3a8a');
      g.addColorStop(0.35, '#2563eb');
      g.addColorStop(0.55, '#1d4ed8');
      g.addColorStop(1.0, '#0f172a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= w; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y <= h; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    });
    this._cache.solarPanel = new THREE.MeshBasicMaterial({ map: tex });
    return this._cache.solarPanel;
  }

  // Soft additive radial glow halo for rocket & missile flames!
  get flameGlowTexture() {
    if (this._cache.flameGlowTex) return this._cache.flameGlowTex;
    const tex = makeCanvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0.0, 'rgba(255, 252, 220, 0.95)');
      g.addColorStop(0.22, 'rgba(255, 195, 70, 0.72)');
      g.addColorStop(0.52, 'rgba(255, 100, 20, 0.28)');
      g.addColorStop(1.0, 'rgba(255, 50, 0, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this._cache.flameGlowTex = tex;
    return tex;
  }

  // Vertical atmospheric mountain gradient (top peak -> misty base)
  makeVerticalGradientMat(key, topColor, midColor, botColor, opacity = 1.0) {
    if (this._cache[key]) return this._cache[key];
    const tex = makeCanvasTexture(16, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.0, topColor);
      g.addColorStop(0.55, midColor);
      g.addColorStop(1.0, botColor);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: opacity < 1.0,
      opacity
    });
    this._cache[key] = mat;
    return mat;
  }

  get cloudTexture() {
    if (this._cache.cloudTex) return this._cache.cloudTex;
    const tex = makeCanvasTexture(320, 128, (ctx, w, h) => {
      // Multi-layered sunlit volumetric cumulus cloud (bright white crest, soft blue-gray shadowed underside)
      const shadowPuffs = [
        [w * 0.24, h * 0.66, 38],
        [w * 0.44, h * 0.64, 46],
        [w * 0.64, h * 0.66, 42],
        [w * 0.78, h * 0.68, 30]
      ];
      shadowPuffs.forEach(([cx, cy, r]) => {
        const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        g.addColorStop(0.0, 'rgba(176, 196, 218, 0.72)');
        g.addColorStop(0.6, 'rgba(160, 184, 210, 0.42)');
        g.addColorStop(1.0, 'rgba(150, 175, 205, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      });

      const sunlitPuffs = [
        [w * 0.22, h * 0.56, 34],
        [w * 0.38, h * 0.40, 48],
        [w * 0.54, h * 0.38, 50],
        [w * 0.68, h * 0.48, 40],
        [w * 0.80, h * 0.58, 28]
      ];
      sunlitPuffs.forEach(([cx, cy, r]) => {
        const g = ctx.createRadialGradient(cx - r * 0.15, cy - r * 0.28, r * 0.08, cx, cy, r);
        g.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
        g.addColorStop(0.5, 'rgba(240, 246, 252, 0.78)');
        g.addColorStop(0.82, 'rgba(212, 226, 242, 0.32)');
        g.addColorStop(1.0, 'rgba(200, 218, 238, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    });
    this._cache.cloudTex = tex;
    return tex;
  }

  // Tall realistic atmospheric sky gradient (0m horizon -> 6500m orbital black space)
  get skyGradientTexture() {
    if (this._cache.skyTex) return this._cache.skyTex;
    const tex = makeCanvasTexture(32, 1024, (ctx, w, h) => {
      // y=0 is TOP (deep space), y=h is BOTTOM (horizon)
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.00, '#02040a'); // Deep space
      g.addColorStop(0.28, '#050b18'); // Thermosphere
      g.addColorStop(0.50, '#0d2248'); // Upper stratosphere
      g.addColorStop(0.70, '#1e4d8c'); // Mid stratosphere
      g.addColorStop(0.84, '#4182c4'); // Daylight blue sky
      g.addColorStop(0.94, '#84bee4'); // Lower troposphere
      g.addColorStop(1.00, '#cde6f7'); // Bright atmospheric horizon haze
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this._cache.skyTex = tex;
    return tex;
  }

  get nightSkyGradientTexture() {
    if (this._cache.nightSkyTex) return this._cache.nightSkyTex;
    const tex = makeCanvasTexture(32, 1024, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.00, '#010205');
      g.addColorStop(0.45, '#030712');
      g.addColorStop(0.78, '#081226');
      g.addColorStop(0.94, '#10203a');
      g.addColorStop(1.00, '#1c304f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this._cache.nightSkyTex = tex;
    return tex;
  }

  get groundGradientTexture() {
    if (this._cache.groundTex) return this._cache.groundTex;
    const tex = makeCanvasTexture(32, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.00, '#506149'); // Sunlit highland grass/moss
      g.addColorStop(0.12, '#3c4a3a'); // Topsoil
      g.addColorStop(0.32, '#2d3330'); // Rocky earth
      g.addColorStop(0.65, '#1d2224'); // Deep stone
      g.addColorStop(1.00, '#101316'); // Bedrock
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this._cache.groundTex = tex;
    return tex;
  }

  get nightGroundGradientTexture() {
    if (this._cache.nightGroundTex) return this._cache.nightGroundTex;
    const tex = makeCanvasTexture(32, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.00, '#192633'); // Moonlit nocturnal highland
      g.addColorStop(0.14, '#111a24'); // Dark topsoil
      g.addColorStop(0.36, '#0c121a'); // Night rock
      g.addColorStop(0.68, '#080c12'); // Deep stone
      g.addColorStop(1.00, '#04060a'); // Bedrock
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this._cache.nightGroundTex = tex;
    return tex;
  }

  get moonTexture() {
    if (this._cache.moonTex) return this._cache.moonTex;
    const tex = makeCanvasTexture(256, 256, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      // Outer atmospheric moonlight halo
      const halo = ctx.createRadialGradient(cx, cy, 24, cx, cy, w * 0.48);
      halo.addColorStop(0.0, 'rgba(210, 232, 255, 0.52)');
      halo.addColorStop(0.32, 'rgba(147, 197, 253, 0.20)');
      halo.addColorStop(0.68, 'rgba(96, 165, 250, 0.05)');
      halo.addColorStop(1.0, 'rgba(59, 130, 246, 0.0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Moon disc
      const discR = 38;
      const disc = ctx.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, discR);
      disc.addColorStop(0.0, '#f8fafc');
      disc.addColorStop(0.65, '#dbeafe');
      disc.addColorStop(1.0, '#93c5fd');
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(cx, cy, discR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle lunar craters
      ctx.fillStyle = 'rgba(100, 125, 160, 0.22)';
      [
        [cx - 12, cy - 6, 9],
        [cx + 10, cy + 8, 11],
        [cx + 12, cy - 12, 6],
        [cx - 6, cy + 14, 7]
      ].forEach(([mx, my, mr]) => {
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      });
    });
    this._cache.moonTex = tex;
    return tex;
  }

  // Volumetric Night Ops searchlight cone with soft feathered edges & vertical atmospheric falloff
  get searchlightBeamTexture() {
    if (this._cache.searchlightTex) return this._cache.searchlightTex;
    const tex = makeCanvasTexture(256, 512, (ctx, w, h) => {
      const cx = w / 2;
      // Draw soft layered volumetric cone from bottom emitter (cx, h) fanning out to top (0..w, 0)
      for (let y = 0; y < h; y++) {
        // t = 0 at emitter (bottom), t = 1 at far end (top)
        const t = 1 - y / h;
        const halfW = 6 + t * (w * 0.46);
        // Smooth vertical fade: bright near lamp, fading smoothly to 0 at tip
        const vAlpha = Math.pow(1 - t, 1.55) * 0.34;
        if (vAlpha <= 0.001) continue;

        const g = ctx.createLinearGradient(cx - halfW, y, cx + halfW, y);
        g.addColorStop(0.0, 'rgba(224, 242, 254, 0)');
        g.addColorStop(0.22, `rgba(254, 249, 195, ${(vAlpha * 0.55).toFixed(4)})`);
        g.addColorStop(0.5, `rgba(255, 253, 232, ${vAlpha.toFixed(4)})`);
        g.addColorStop(0.78, `rgba(254, 249, 195, ${(vAlpha * 0.55).toFixed(4)})`);
        g.addColorStop(1.0, 'rgba(224, 242, 254, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - halfW, y, halfW * 2, 1.5);
      }

      // Bright lamp lens flare right at the emitter base
      const lamp = ctx.createRadialGradient(cx, h - 6, 1, cx, h - 6, 26);
      lamp.addColorStop(0.0, 'rgba(255, 255, 245, 0.85)');
      lamp.addColorStop(0.4, 'rgba(254, 240, 138, 0.35)');
      lamp.addColorStop(1.0, 'rgba(254, 240, 138, 0.0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(cx - 28, h - 34, 56, 34);
    });
    this._cache.searchlightTex = tex;
    return tex;
  }
}

export const mats = new MaterialLibrary();
