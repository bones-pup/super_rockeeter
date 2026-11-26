// Procedural Infinite Varied Terrain with Flat Pads & Deformable Explosion Craters

export class TerrainSystem {
  constructor() {
    this.seed = 1.0;
    this.plateaus = [
      { x: 0, halfW: 150, blend: 160, height: 0 }
    ];
    this.craters = []; // [{ x, radius, depth }]
    this.dirty = true;
  }

  rawHeight(x) {
    const s = this.seed;
    const h =
      Math.sin(x * 0.0018 + s) * 95 +
      Math.sin(x * 0.0047 + s * 2.3) * 48 +
      Math.sin(x * 0.0115 + s * 0.7) * 18 +
      Math.cos(x * 0.0009 - s) * 45;
    return Math.max(-25, h + 65);
  }

  configure(stageId, defenderXs = [], targetX = 3200, isGroundTarget = true) {
    this.seed = stageId * 1.73 + 0.5;
    this.craters = [];
    this.plateaus = [
      { x: 0, halfW: 150, blend: 180, height: 0 }
    ];

    defenderXs.forEach(dx => {
      const naturalH = Math.max(0, this.rawHeight(dx));
      this.plateaus.push({
        x: dx,
        halfW: 90,
        blend: 130,
        height: naturalH
      });
    });

    if (isGroundTarget) {
      const targetH = Math.max(15, this.rawHeight(targetX));
      this.plateaus.push({
        x: targetX,
        halfW: 165,
        blend: 180,
        height: targetH
      });
    }

    this.dirty = true;
  }

  // Carve a physical blast crater into the terrain!
  carveCrater(x, radius = 65, depth = 32) {
    // Protect launchpad concrete base from being deleted under the rocket spawn
    if (Math.abs(x) < 60 && radius < 120) return;

    this.craters.push({ x, radius, depth });
    if (this.craters.length > 60) {
      this.craters.shift();
    }
    this.dirty = true;
  }

  getHeight(x) {
    let h = this.rawHeight(x);

    // Blend into flat pads
    for (const p of this.plateaus) {
      const dist = Math.abs(x - p.x);
      if (dist <= p.halfW) {
        h = p.height;
        break;
      } else if (dist < p.halfW + p.blend) {
        const t = (dist - p.halfW) / p.blend;
        const s = t * t * (3 - 2 * t);
        h = p.height * (1 - s) + h * s;
      }
    }

    // Apply deformable explosion craters
    for (const c of this.craters) {
      const dist = Math.abs(x - c.x);
      if (dist < c.radius) {
        const u = dist / c.radius;
        // Smooth parabolic bowl with subtle raised rim edge
        const bowl = Math.cos(u * Math.PI * 0.5);
        h -= bowl * bowl * c.depth;
      } else if (dist < c.radius * 1.25) {
        // Subtle ejecta rim lip around crater edge
        const rimT = (dist - c.radius) / (c.radius * 0.25);
        h += Math.sin(rimT * Math.PI) * c.depth * 0.08;
      }
    }

    return Math.max(-220, h);
  }
}

export const terrain = new TerrainSystem();
