import * as THREE from 'three';
import { GRID, PRESETS, getPartDef } from './Constants.js';
import { createPartMesh, getOccupiedCells, analyzeBlueprint } from './PartGeometry.js';
import { sound } from '../engine/Sound.js';

export class BlueprintEditor {
  constructor(renderer, particles, onChange) {
    this.renderer = renderer;
    this.particles = particles;
    this.scene = renderer.scene;
    this.onChange = onChange;

    this.active = false;
    this.symmetry = true;
    this.originY = 20; // world Y where gy=0 bottom sits

    // Placed items: [{ id, partId, gx, gy, side }]
    this.items = [];
    this.nextId = 1;
    this.popAnims = []; // [{ mesh, t }]

    // Drag state
    this.dragging = null; // { mode: 'new'|'move', partId, originItem, originIndex, gx, gy, side, valid }

    // Three.js Groups
    this.root = new THREE.Group();
    this.gridGroup = new THREE.Group();
    this.partsGroup = new THREE.Group();
    this.ghostGroup = new THREE.Group();

    this.root.add(this.gridGroup);
    this.root.add(this.partsGroup);
    this.root.add(this.ghostGroup);
    this.root.visible = false;
    this.scene.add(this.root);

    this.buildGridVisuals();
    this.bindPointerEvents();

    // Load default preset matching plan.svg basic rocket
    this.loadPreset('basic');
  }

  buildGridVisuals() {
    const C = GRID.CELL;
    const minX = (GRID.MIN_X - 0.5) * C;
    const maxX = (GRID.MAX_X + 0.5) * C;
    const minY = this.originY;
    const maxY = this.originY + GRID.ROWS * C;
    const width = maxX - minX;
    const height = maxY - minY;

    // Blueprint backing plate
    const bgGeo = new THREE.PlaneGeometry(width, height);
    const bgMat = new THREE.MeshBasicMaterial({
      color: 0x0b1628,
      transparent: true,
      opacity: 0.85
    });
    const bg = new THREE.Mesh(bgGeo, bgMat);
    bg.position.set(0, minY + height / 2, -2);
    this.gridGroup.add(bg);

    // Outer border
    const borderGeo = new THREE.EdgesGeometry(bgGeo);
    const borderMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const border = new THREE.LineSegments(borderGeo, borderMat);
    border.position.set(0, minY + height / 2, -1.5);
    this.gridGroup.add(border);

    // Grid lines
    const linePoints = [];
    for (let x = GRID.MIN_X; x <= GRID.MAX_X + 1; x++) {
      const wx = (x - 0.5) * C;
      linePoints.push(new THREE.Vector3(wx, minY, -1.6), new THREE.Vector3(wx, maxY, -1.6));
    }
    for (let y = 0; y <= GRID.ROWS; y++) {
      const wy = minY + y * C;
      linePoints.push(new THREE.Vector3(minX, wy, -1.6), new THREE.Vector3(maxX, wy, -1.6));
    }

    const linesGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
    const linesMat = new THREE.LineBasicMaterial({
      color: 0x1e3a5f,
      transparent: true,
      opacity: 0.9
    });
    this.gridGroup.add(new THREE.LineSegments(linesGeo, linesMat));

    // Symmetry Centerline (x = 0)
    const centerGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, minY, -1.4),
      new THREE.Vector3(0, maxY, -1.4)
    ]);
    const centerMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35
    });
    this.gridGroup.add(new THREE.Line(centerGeo, centerMat));
  }

  setActive(isActive) {
    this.active = isActive;
    this.root.visible = isActive;
    if (!isActive) {
      this.cancelDrag();
    } else {
      this.rebuildMeshes();
    }
  }

  setSymmetry(enabled) {
    this.symmetry = enabled;
    this.notifyChange();
  }

  loadPreset(presetKey) {
    const preset = PRESETS[presetKey] || PRESETS.basic;
    this.items = preset.map(p => ({
      id: this.nextId++,
      partId: p.partId,
      gx: p.gx,
      gy: p.gy,
      side: p.side || (p.gx < 0 ? 'left' : 'right')
    }));
    this.rebuildMeshes();
    this.notifyChange();
  }

  clearAll() {
    this.items = [];
    this.rebuildMeshes();
    this.notifyChange();
  }

  getBlueprint() {
    return this.items.map(i => ({ ...i }));
  }

  getStats() {
    return analyzeBlueprint(this.items);
  }

  notifyChange() {
    if (this.onChange) {
      this.onChange(this.getStats(), this.items);
    }
  }

  // Convert client pointer to Three.js world coordinates
  screenToWorld(clientX, clientY) {
    const rect = this.renderer.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const cam = this.renderer.camera;
    const wx = cam.position.x + ndcX * ((cam.right - cam.left) / 2);
    const wy = cam.position.y + ndcY * ((cam.top - cam.bottom) / 2);
    return { wx, wy };
  }

  worldToGrid(wx, wy, partId) {
    const def = getPartDef(partId);
    const C = GRID.CELL;
    const gx = Math.round(wx / C);
    // Snap bottom of part so dragging feels centered on the part
    const gy = Math.floor((wy - this.originY - (def.h - 1) * C * 0.5) / C);
    return { gx, gy };
  }

  isInsideGrid(gx, gy, partId) {
    const def = getPartDef(partId);
    return (
      gx >= GRID.MIN_X &&
      gx + def.w - 1 <= GRID.MAX_X &&
      gy >= GRID.MIN_Y &&
      gy + def.h - 1 <= GRID.MAX_Y
    );
  }

  canPlace(partId, gx, gy, ignoreIndices = new Set()) {
    if (!this.isInsideGrid(gx, gy, partId)) return false;
    const candidateCells = getOccupiedCells({ partId, gx, gy });
    const occupied = new Set();

    this.items.forEach((item, idx) => {
      if (ignoreIndices.has(idx)) return;
      getOccupiedCells(item).forEach(c => occupied.add(`${c.gx},${c.gy}`));
    });

    for (const c of candidateCells) {
      if (occupied.has(`${c.gx},${c.gy}`)) return false;
    }
    return true;
  }

  findItemAtWorld(wx, wy) {
    const C = GRID.CELL;
    const gx = Math.round(wx / C);
    const gy = Math.floor((wy - this.originY) / C);

    for (let i = this.items.length - 1; i >= 0; i--) {
      const cells = getOccupiedCells(this.items[i]);
      if (cells.some(c => c.gx === gx && c.gy === gy)) {
        return i;
      }
    }
    return -1;
  }

  resolveSide(partId, gx) {
    const def = getPartDef(partId);
    if (def.category !== 'wing') return 'left';
    if (gx < 0) return 'left';
    if (gx > 0) return 'right';
    return 'left';
  }

  // Called by UI palette when user starts dragging a new part
  startDragNew(partId, clientX, clientY) {
    if (!this.active) return;
    sound.init();
    this.dragging = {
      mode: 'new',
      partId,
      originItem: null,
      gx: 0,
      gy: 0,
      side: 'left',
      valid: false
    };
    this.updateDragPosition(clientX, clientY);
  }

  bindPointerEvents() {
    const canvas = this.renderer.canvas;

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.button === 2) return; // handled by contextmenu

      const { wx, wy } = this.screenToWorld(e.clientX, e.clientY);
      const hitIdx = this.findItemAtWorld(wx, wy);

      if (hitIdx !== -1) {
        sound.init();
        sound.playClick();
        const item = this.items[hitIdx];
        this.items.splice(hitIdx, 1);
        this.dragging = {
          mode: 'move',
          partId: item.partId,
          originItem: { ...item },
          gx: item.gx,
          gy: item.gy,
          side: item.side,
          valid: true
        };
        this.rebuildMeshes();
        this.updateDragPosition(e.clientX, e.clientY);
      }
    });

    // Right-click to delete a placed part
    canvas.addEventListener('contextmenu', (e) => {
      if (!this.active) return;
      e.preventDefault();
      const { wx, wy } = this.screenToWorld(e.clientX, e.clientY);
      const hitIdx = this.findItemAtWorld(wx, wy);
      if (hitIdx !== -1) {
        const removed = this.items[hitIdx];
        this.items.splice(hitIdx, 1);
        // Also remove symmetric twin if symmetry is ON
        if (this.symmetry && removed.gx !== 0) {
          const twinIdx = this.items.findIndex(
            it => it.partId === removed.partId && it.gx === -removed.gx && it.gy === removed.gy
          );
          if (twinIdx !== -1) this.items.splice(twinIdx, 1);
        }
        sound.playDelete();
        this.rebuildMeshes();
        this.notifyChange();
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.active || !this.dragging) return;
      this.updateDragPosition(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.active || !this.dragging) return;
      this.finishDrag(e.clientX, e.clientY);
    });
  }

  updateDragPosition(clientX, clientY) {
    if (!this.dragging) return;
    const { wx, wy } = this.screenToWorld(clientX, clientY);
    const { gx, gy } = this.worldToGrid(wx, wy, this.dragging.partId);
    const side = this.resolveSide(this.dragging.partId, gx);

    this.dragging.gx = gx;
    this.dragging.gy = gy;
    this.dragging.side = side;
    this.dragging.inside = this.isInsideGrid(gx, gy, this.dragging.partId);
    this.dragging.valid = this.canPlace(this.dragging.partId, gx, gy);

    this.renderGhost(wx, wy);
  }

  renderGhost(rawWx, rawWy) {
    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }
    if (!this.dragging) return;

    const C = GRID.CELL;
    const { partId, gx, gy, side, valid, inside } = this.dragging;

    const ghost = createPartMesh(partId, {
      ghost: true,
      valid: inside && valid,
      side,
      hasNozzle: getPartDef(partId).category === 'fuel'
    });

    if (inside) {
      ghost.position.set(gx * C, this.originY + gy * C, 3);
    } else {
      const def = getPartDef(partId);
      ghost.position.set(rawWx, rawWy - (def.h * C) / 2, 3);
    }
    this.ghostGroup.add(ghost);

    // Symmetry mirror ghost + connecting cyan link line
    if (this.symmetry && inside && gx !== 0) {
      const mirrorGx = -gx;
      const mirrorSide = this.resolveSide(partId, mirrorGx);
      const mirrorValid = this.canPlace(partId, mirrorGx, gy);
      const mirrorGhost = createPartMesh(partId, {
        ghost: true,
        valid: mirrorValid,
        side: mirrorSide,
        hasNozzle: getPartDef(partId).category === 'fuel'
      });
      mirrorGhost.position.set(mirrorGx * C, this.originY + gy * C, 3);
      this.ghostGroup.add(mirrorGhost);

      const def = getPartDef(partId);
      const linkY = this.originY + (gy + def.h * 0.5) * C;
      const linkGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(gx * C, linkY, 2.8),
        new THREE.Vector3(mirrorGx * C, linkY, 2.8)
      ]);
      const linkMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
      this.ghostGroup.add(new THREE.Line(linkGeo, linkMat));
    }
  }

  finishDrag(clientX, clientY) {
    const d = this.dragging;
    this.dragging = null;
    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }

    const newlyPlacedIds = new Set();

    if (d.inside && d.valid) {
      const C = GRID.CELL;
      const def = getPartDef(d.partId);
      const newId = this.nextId++;
      this.items.push({
        id: newId,
        partId: d.partId,
        gx: d.gx,
        gy: d.gy,
        side: d.side
      });
      newlyPlacedIds.add(newId);

      if (this.particles) {
        this.particles.emitSnapSparks(d.gx * C, this.originY + (d.gy + def.h * 0.5) * C);
      }

      // Place mirrored twin if symmetry ON and valid
      if (this.symmetry && d.gx !== 0) {
        const mirrorGx = -d.gx;
        if (this.canPlace(d.partId, mirrorGx, d.gy)) {
          const twinId = this.nextId++;
          this.items.push({
            id: twinId,
            partId: d.partId,
            gx: mirrorGx,
            gy: d.gy,
            side: this.resolveSide(d.partId, mirrorGx)
          });
          newlyPlacedIds.add(twinId);
          if (this.particles) {
            this.particles.emitSnapSparks(mirrorGx * C, this.originY + (d.gy + def.h * 0.5) * C);
          }
        }
      }
      sound.playSnap();
    } else if (d.mode === 'move' && d.inside && !d.valid && d.originItem) {
      this.items.push(d.originItem);
    } else if (d.mode === 'move' && !d.inside) {
      sound.playDelete();
    }

    this.rebuildMeshes(newlyPlacedIds);
    this.notifyChange();
  }

  update(dt) {
    for (let i = this.popAnims.length - 1; i >= 0; i--) {
      const anim = this.popAnims[i];
      anim.t += dt * 7.5;
      if (anim.t >= 1) {
        anim.mesh.scale.set(1, 1, 1);
        this.popAnims.splice(i, 1);
      } else {
        // Spring overshoot curve
        const s = 1 + Math.sin(anim.t * Math.PI) * 0.18 * (1 - anim.t);
        anim.mesh.scale.set(s, s, 1);
      }
    }
  }

  cancelDrag() {
    if (this.dragging && this.dragging.mode === 'move' && this.dragging.originItem) {
      this.items.push(this.dragging.originItem);
    }
    this.dragging = null;
    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }
  }

  rebuildMeshes(popIds = new Set()) {
    while (this.partsGroup.children.length > 0) {
      this.partsGroup.remove(this.partsGroup.children[0]);
    }
    this.popAnims = [];

    const C = GRID.CELL;
    const stats = analyzeBlueprint(this.items);

    this.items.forEach((item, idx) => {
      const hasNozzle = stats.nozzleIndices.has(idx);
      const mesh = createPartMesh(item.partId, {
        hasNozzle,
        side: item.side
      });
      mesh.position.set(item.gx * C, this.originY + item.gy * C, 1);
      this.partsGroup.add(mesh);

      if (popIds.has(item.id)) {
        mesh.scale.set(1.16, 1.16, 1);
        this.popAnims.push({ mesh, t: 0 });
      }
    });
  }
}
