import * as THREE from 'three';
import { COLORS, GRID, getPartDef } from './Constants.js';
import { mats } from '../engine/Materials.js';

export function normalizeShapeUVs(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const w = Math.max(0.001, bb.max.x - bb.min.x);
  const h = Math.max(0.001, bb.max.y - bb.min.y);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) - bb.min.x) / w;
    uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Creates a Three.js Group for a single modular rocket part with cylindrical metallic gradients.
 */
export function createPartMesh(partId, options = {}) {
  const def = getPartDef(partId);
  const C = GRID.CELL;
  const width = def.w * C;
  const height = def.h * C;
  const isGhost = !!options.ghost;
  const ghostValid = options.valid !== false;
  const hasNozzle = !!options.hasNozzle;
  const side = options.side || 'left';

  const group = new THREE.Group();

  const ghostMat = isGhost
    ? new THREE.MeshBasicMaterial({
        color: ghostValid ? COLORS.ghostValid : COLORS.ghostInvalid,
        transparent: true,
        opacity: 0.45
      })
    : null;

  const bodyMat = isGhost ? ghostMat : mats.rocketBody;
  const darkMat = isGhost ? ghostMat : mats.darkMetal;
  const strokeMat = new THREE.LineBasicMaterial({
    color: isGhost ? (ghostValid ? 0x4ade80 : 0xf87171) : 0x1e293b
  });

  if (def.category === 'head') {
    const topWidthRatio = def.id === 'b1_needle' ? 0.08
      : def.id === 'b1_ballistic' ? 0.14
      : (def.id === 'b1_warhead' || def.id === 'b1_nuke' || def.id === 'b1_mirv') ? 0.34
      : 0.22;
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(width * topWidthRatio / 2, height);
    shape.lineTo(-width * topWidthRatio / 2, height);
    shape.closePath();

    const geo = normalizeShapeUVs(new THREE.ShapeGeometry(shape));
    const headBaseMat = (!isGhost && (def.id === 'b1_nuke' || def.id === 'b1_mirv')) ? mats.darkMetal : bodyMat;
    const mesh = new THREE.Mesh(geo, headBaseMat);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), strokeMat));
    group.add(mesh);

    if (!isGhost) {
      if (def.id === 'b1_nuke') {
        // Radiation yellow-gold band + red tip cap
        const band1 = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.72, 12), mats.separatorGold);
        band1.position.set(0, height * 0.34, 0.15);
        const band2 = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.48, 8), mats.warheadRed);
        band2.position.set(0, height * 0.68, 0.15);
        group.add(band1, band2);
      } else if (def.id === 'b1_mirv') {
        // Cluster fairing with glowing orange/red 3-dot payload bay indicator
        const bayBand = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.74, 10), mats.srbBand);
        bayBand.position.set(0, height * 0.3, 0.15);
        const dotMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        for (const dx of [-8, 0, 8]) {
          const d = new THREE.Mesh(new THREE.CircleGeometry(2.6, 8), dotMat);
          d.position.set(dx, height * 0.56, 0.16);
          group.add(d);
        }
        group.add(bayBand);
      } else if (def.id === 'b1_seeker') {
        // Emerald IR/Radar dome lens at tip + cyan sensor ring
        const dome = new THREE.Mesh(
          new THREE.CircleGeometry(width * 0.19, 12),
          new THREE.MeshBasicMaterial({ color: 0x10b981 })
        );
        dome.position.set(0, height * 0.84, 0.16);
        const ring = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.62, 6), mats.cockpitGlass);
        ring.position.set(0, height * 0.42, 0.15);
        group.add(dome, ring);
      } else if (def.id === 'b1_ballistic') {
        // Rugged olive-orange artillery rocket nose band
        const band = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.68, 9), mats.srbBand);
        band.position.set(0, height * 0.36, 0.15);
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.42, 4), darkMat);
        stripe.position.set(0, height * 0.62, 0.15);
        group.add(band, stripe);
      } else if (def.id === 'b1_warhead') {
        const bandGeo = new THREE.PlaneGeometry(width * 0.66, 11);
        const band = new THREE.Mesh(bandGeo, mats.warheadRed);
        band.position.set(0, height * 0.44, 0.15);
        group.add(band);
      } else {
        const winGeo = new THREE.PlaneGeometry(width * 0.36, 8);
        const win = new THREE.Mesh(winGeo, mats.cockpitGlass);
        win.position.set(0, height * 0.38, 0.15);
        group.add(win);
      }
    }
  } else if (def.category === 'fuel') {
    const geo = new THREE.PlaneGeometry(width, height);
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.position.set(0, height / 2, 0);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), strokeMat));
    group.add(mesh);

    if (def.id === 'b2_srb') {
      const stripeMat = isGhost ? ghostMat : mats.srbBand;
      const s1 = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.96, 10), stripeMat);
      s1.position.set(0, height * 0.78, 0.1);
      const s2 = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.96, 5), darkMat);
      s2.position.set(0, height * 0.22, 0.1);
      group.add(s1, s2);
    } else {
      const bandGeo = new THREE.PlaneGeometry(width * 0.94, 3);
      const band1 = new THREE.Mesh(bandGeo, darkMat);
      band1.position.set(0, height * 0.25, 0.1);
      group.add(band1);
      if (def.h >= 2) {
        const band2 = new THREE.Mesh(bandGeo, darkMat);
        band2.position.set(0, height * 0.75, 0.1);
        group.add(band2);
      }
    }

    if (hasNozzle) {
      const nozzleW = def.id === 'b2_srb' ? 0.56 : 0.46;
      const nozzleShape = new THREE.Shape();
      nozzleShape.moveTo(-width * 0.3, 0);
      nozzleShape.lineTo(width * 0.3, 0);
      nozzleShape.lineTo(width * nozzleW, -15);
      nozzleShape.lineTo(-width * nozzleW, -15);
      nozzleShape.closePath();

      const nGeo = normalizeShapeUVs(new THREE.ShapeGeometry(nozzleShape));
      const nMesh = new THREE.Mesh(nGeo, darkMat);
      nMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(nGeo), strokeMat));
      group.add(nMesh);
    }
  } else if (def.category === 'separator') {
    const sepMat = isGhost ? ghostMat : mats.separatorGold;
    const geo = new THREE.PlaneGeometry(width, height * 0.7);
    const mesh = new THREE.Mesh(geo, sepMat);
    mesh.position.set(0, height / 2, 0);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), strokeMat));
    group.add(mesh);

    const collarGeo = new THREE.PlaneGeometry(width * 0.98, height * 0.15);
    const topCollar = new THREE.Mesh(collarGeo, darkMat);
    topCollar.position.set(0, height * 0.925, 0.05);
    const botCollar = new THREE.Mesh(collarGeo, darkMat);
    botCollar.position.set(0, height * 0.075, 0.05);
    group.add(topCollar, botCollar);

    const midBar = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.78, 4), darkMat);
    midBar.position.set(0, height / 2, 0.12);
    group.add(midBar);
  } else if (def.category === 'flare') {
    // Countermeasure Flare Dispenser Pod
    const geo = new THREE.PlaneGeometry(width * 0.92, height * 0.86);
    const mesh = new THREE.Mesh(geo, darkMat);
    mesh.position.set(0, height / 2, 0);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), strokeMat));
    group.add(mesh);

    if (!isGhost) {
      const tubeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      for (const tx of [-9, 0, 9]) {
        const tube = new THREE.Mesh(new THREE.CircleGeometry(3.2, 10), tubeMat);
        tube.position.set(tx, height / 2, 0.12);
        group.add(tube);
      }
    }
  } else if (def.category === 'wing') {
    const shape = new THREE.Shape();
    if (side === 'left') {
      shape.moveTo(width / 2, height * 0.95);
      shape.lineTo(-width * 0.42, height * 0.32);
      shape.lineTo(-width * 0.42, -6);
      shape.lineTo(width / 2, height * 0.12);
    } else {
      shape.moveTo(-width / 2, height * 0.95);
      shape.lineTo(width * 0.42, height * 0.32);
      shape.lineTo(width * 0.42, -6);
      shape.lineTo(-width / 2, height * 0.12);
    }
    shape.closePath();

    const geo = normalizeShapeUVs(new THREE.ShapeGeometry(shape));
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), strokeMat));
    group.add(mesh);
  }

  return group;
}

export function getOccupiedCells(item) {
  const def = getPartDef(item.partId);
  const cells = [];
  for (let dx = 0; dx < def.w; dx++) {
    for (let dy = 0; dy < def.h; dy++) {
      cells.push({ gx: item.gx + dx, gy: item.gy + dy });
    }
  }
  return cells;
}

export function analyzeBlueprint(items) {
  let mass = 0;
  let cost = 0;
  let fuel = 0;
  let thrust = 0;
  let burnRate = 0;
  let turnSpeed = 0;
  let lift = 0;
  let dragSum = 0;
  let blastBonus = 0;
  let flareCharges = 0;
  let hasNuke = false;
  let mirvCount = 0;
  let guidanceMode = 'manual'; // 'manual' | 'ballistic' | 'seeker'
  let hasHead = false;
  let hasFuel = false;
  let nozzleCount = 0;
  let separatorCount = 0;

  const cellMap = new Map();
  items.forEach((item, idx) => {
    getOccupiedCells(item).forEach(c => {
      cellMap.set(`${c.gx},${c.gy}`, idx);
    });
  });

  const nozzleIndices = new Set();

  items.forEach((item, idx) => {
    const def = getPartDef(item.partId);
    mass += def.mass;
    cost += def.cost || 0;
    fuel += def.fuel;
    turnSpeed += def.turnSpeed;
    lift += def.lift;
    dragSum += def.drag;
    if (def.blastBonus) blastBonus += def.blastBonus;
    if (def.flareCharges) flareCharges += def.flareCharges;
    if (def.isNuke) hasNuke = true;
    if (def.mirvCount) mirvCount += def.mirvCount;
    if (def.guidance === 'seeker') guidanceMode = 'seeker';
    else if (def.guidance === 'ballistic' && guidanceMode === 'manual') guidanceMode = 'ballistic';

    if (def.category === 'head') hasHead = true;
    if (def.category === 'separator') separatorCount++;
    if (def.category === 'fuel') {
      hasFuel = true;
      const belowKey = `${item.gx},${item.gy - 1}`;
      if (!cellMap.has(belowKey)) {
        nozzleIndices.add(idx);
        nozzleCount++;
        thrust += def.thrust;
        burnRate += def.burnRate;
      }
    }
  });

  // Connectivity check via BFS
  let connected = true;
  if (items.length > 1) {
    const visited = new Set([0]);
    const queue = [0];
    while (queue.length > 0) {
      const curr = queue.shift();
      const cells = getOccupiedCells(items[curr]);
      for (const c of cells) {
        const neighbors = [
          `${c.gx + 1},${c.gy}`,
          `${c.gx - 1},${c.gy}`,
          `${c.gx},${c.gy + 1}`,
          `${c.gx},${c.gy - 1}`
        ];
        for (const nKey of neighbors) {
          if (cellMap.has(nKey)) {
            const nIdx = cellMap.get(nKey);
            if (!visited.has(nIdx)) {
              visited.add(nIdx);
              queue.push(nIdx);
            }
          }
        }
      }
    }
    connected = visited.size === items.length;
  }

  const avgDrag = items.length > 0 ? dragSum / items.length : 0.992;
  const twr = mass > 0 ? (thrust / (mass * 22)) : 0;

  let error = null;
  if (items.length === 0) error = 'Place rocket parts on the grid.';
  else if (!hasHead) error = 'Add a b1 Head of Control.';
  else if (!hasFuel) error = 'Add at least one b2 Fuel Tank.';
  else if (!connected) error = 'All parts must be connected together.';

  return {
    mass,
    cost,
    fuel,
    thrust,
    burnRate: Math.max(8, burnRate),
    turnSpeed: Math.max(1.8, turnSpeed),
    lift,
    drag: avgDrag,
    blastBonus,
    flareCharges,
    hasNuke,
    mirvCount,
    guidanceMode,
    hasHead,
    hasFuel,
    nozzleCount,
    separatorCount,
    nozzleIndices,
    connected,
    twr,
    valid: !error,
    error
  };
}
