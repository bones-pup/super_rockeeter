import { PART_CATALOG, STAGES } from '../game/Constants.js';
import { sound } from '../engine/Sound.js';

function getPartSVG(partId) {
  if (partId === 'b1_std') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="15,4 25,4 34,56 6,56" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="15" y="24" width="10" height="6" fill="#38bdf8"/></svg>`;
  }
  if (partId === 'b1_needle') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="18,2 22,2 34,56 6,56" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="16" y="28" width="8" height="5" fill="#38bdf8"/></svg>`;
  }
  if (partId === 'b1_warhead') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="13,5 27,5 34,56 6,56" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="11" y="24" width="18" height="9" fill="#f85149"/></svg>`;
  }
  if (partId === 'b1_nuke') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="13,5 27,5 34,56 6,56" fill="#334155" stroke="#111" stroke-width="2"/><rect x="10" y="30" width="20" height="10" fill="#f59e0b"/><rect x="13" y="14" width="14" height="7" fill="#dc2626"/></svg>`;
  }
  if (partId === 'b2_fuel') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><rect x="6" y="4" width="28" height="44" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="9" y="14" width="22" height="3" fill="#475569"/><rect x="9" y="36" width="22" height="3" fill="#475569"/><polygon points="12,48 28,48 32,57 8,57" fill="#475569" stroke="#111" stroke-width="1.5"/></svg>`;
  }
  if (partId === 'b2_mini') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><rect x="6" y="16" width="28" height="28" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="9" y="28" width="22" height="3" fill="#475569"/><polygon points="12,44 28,44 32,53 8,53" fill="#475569" stroke="#111" stroke-width="1.5"/></svg>`;
  }
  if (partId === 'b2_srb') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><rect x="6" y="4" width="28" height="44" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="8" y="10" width="24" height="7" fill="#f97316"/><rect x="8" y="36" width="24" height="4" fill="#475569"/><polygon points="11,48 29,48 35,58 5,58" fill="#475569" stroke="#111" stroke-width="1.5"/></svg>`;
  }
  if (partId === 'b4_sep') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><rect x="6" y="18" width="28" height="24" fill="#f59e0b" stroke="#111" stroke-width="2"/><rect x="6" y="15" width="28" height="5" fill="#334155"/><rect x="6" y="40" width="28" height="5" fill="#334155"/><rect x="10" y="28" width="20" height="4" fill="#111"/></svg>`;
  }
  return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="32,8 8,28 8,54 32,42" fill="#d9d9d9" stroke="#111" stroke-width="2"/></svg>`;
}

export class UIManager {
  constructor(container, onAction) {
    this.container = container;
    this.onAction = onAction;
    this.selectedStage = STAGES[0];
    this.symmetryOn = true;

    this.container.innerHTML = `
      <div id="impact-flash"></div>
      <div id="screen-select" class="screen interactive"></div>
      <div id="screen-build" class="screen" style="display:none;"></div>
      <div id="screen-hud" class="screen" style="display:none;"></div>
      <div id="modal-result" class="modal interactive" style="display:none;"></div>
    `;

    this.flashEl = this.container.querySelector('#impact-flash');

    this.selectScreen = this.container.querySelector('#screen-select');
    this.buildScreen = this.container.querySelector('#screen-build');
    this.hudScreen = this.container.querySelector('#screen-hud');
    this.resultModal = this.container.querySelector('#modal-result');

    this.renderSelectScreen();
    this.renderBuildScreen();
    this.renderHUD();
  }

  showScreen(name) {
    this.selectScreen.style.display = name === 'select' ? 'flex' : 'none';
    this.buildScreen.style.display = name === 'build' ? 'flex' : 'none';
    this.hudScreen.style.display = name === 'hud' ? 'flex' : 'none';
    this.resultModal.style.display = 'none';
  }

  triggerFlash(color = 'rgba(255, 255, 255, 0.7)', durationSec = 0.45, holdMs = 0) {
    if (!this.flashEl) return;
    this.flashEl.style.background = color;
    this.flashEl.style.transition = 'none';
    this.flashEl.style.opacity = '1';
    setTimeout(() => {
      requestAnimationFrame(() => {
        this.flashEl.style.transition = `opacity ${durationSec}s ease-out`;
        this.flashEl.style.opacity = '0';
      });
    }, holdMs);
  }

  renderSelectScreen() {
    this.selectScreen.innerHTML = `
      <div class="panel stage-select-panel">
        <div class="header-badge">SUPER ROCKEETER // 2D THREE.JS</div>
        <h1 class="title">SELECT MISSION SECTOR</h1>
        <p class="subtitle">Select a sector, assemble your custom rocket on the blueprint grid, and destroy the target array.</p>
        
        <div class="stage-list">
          ${STAGES.map((s, idx) => `
            <div class="stage-card ${idx === 0 ? 'selected' : ''}" data-id="${s.id}">
              <div class="stage-num">0${s.id}</div>
              <div class="stage-info">
                <h3>${s.name}</h3>
                <p>${s.desc}</p>
                <div class="stage-meta">
                  <span>🎯 ${s.targetLabel} (${s.targetDistance}m)</span>
                  <span>🛡️ ${s.defenderCount} SAM</span>
                  <span>💨 ${s.wind === 0 ? 'Calm' : s.wind > 0 ? '+' + s.wind : s.wind}</span>
                </div>
              </div>
              <button class="btn btn-select">SELECT</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    this.selectScreen.querySelectorAll('.stage-card').forEach(card => {
      card.addEventListener('click', () => {
        sound.init();
        sound.playClick();
        const id = parseInt(card.getAttribute('data-id'));
        this.selectedStage = STAGES.find(s => s.id === id);
        this.selectScreen.querySelectorAll('.stage-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        this.onAction('selectStage', this.selectedStage);
      });
    });
  }

  renderBuildScreen() {
    this.buildScreen.innerHTML = `
      <div class="build-layout">
        <!-- Left: SFS Draggable Parts Palette -->
        <div class="panel build-panel interactive">
          <div class="build-header">
            <div class="header-badge">BLUEPRINT BUILDER</div>
            <h2>DRAG PARTS TO STACK</h2>
            <p>Drag parts onto the grid. Drag off-grid or right-click a part to delete.</p>
          </div>

          <div class="palette-list">
            ${PART_CATALOG.map(p => `
              <div class="palette-item" data-part-id="${p.id}">
                <div class="palette-icon">${getPartSVG(p.id)}</div>
                <div class="palette-info">
                  <div class="palette-title">
                    <span class="part-code ${p.code === 'b4' ? 'part-code-sep' : ''}">${p.code}</span> ${p.name}
                  </div>
                  <div class="palette-desc">${p.desc}</div>
                  <div class="palette-meta">
                    <span>${p.w}×${p.h}</span>
                    <span>${p.mass}kg</span>
                    ${p.fuel ? `<span>${p.fuel}L Fuel</span>` : ''}
                    ${p.lift ? `<span>+${p.turnSpeed} Turn</span>` : ''}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="builder-tools">
            <button class="btn btn-secondary btn-sm" id="btn-symmetry">🪞 Symmetry: ON</button>
            <button class="btn btn-secondary btn-sm" id="btn-clear">🗑️ Clear</button>
          </div>

          <div class="preset-bar">
            <span class="preset-label">Presets:</span>
            <button class="btn-chip" data-preset="basic">Basic</button>
            <button class="btn-chip" data-preset="twoStage">2-Stage</button>
            <button class="btn-chip" data-preset="srbDetach">SRB</button>
            <button class="btn-chip" data-preset="nukeICBM">☢️ Nuke</button>
          </div>
        </div>

        <!-- Center Hint Pill (pointer-events: none so grid is fully clickable!) -->
        <div class="grid-hint-pill">
          Drag parts onto the blueprint grid • Right-click or drag outside to remove
        </div>

        <!-- Right: Telemetry & Launch -->
        <div class="panel telemetry-panel interactive">
          <div>
            <div class="header-badge">FLIGHT TELEMETRY</div>
            <h3>ROCKET SPECS</h3>
            <div class="telemetry-stats" id="telemetry-box"></div>
            <div class="validation-box" id="validation-box" style="display:none;"></div>

            <div class="controls-guide">
              <h4>FLIGHT CONTROLS:</h4>
              <div class="key-row"><kbd>A</kbd> / <kbd>◀</kbd> Rotate Left</div>
              <div class="key-row"><kbd>D</kbd> / <kbd>▶</kbd> Rotate Right</div>
              <div class="key-row"><kbd>SPACE</kbd> / <kbd>W</kbd> Boost Thrusters</div>
              <div class="key-row"><kbd>E</kbd> Detach Stage Separator</div>
            </div>
          </div>

          <div class="action-row">
            <button class="btn btn-secondary" id="btn-back-stage">◀ SECTORS</button>
            <button class="btn" id="btn-launch-rocket">🚀 LAUNCH</button>
          </div>
        </div>
      </div>
    `;

    // Drag start from palette onto Three.js canvas
    this.buildScreen.querySelectorAll('.palette-item').forEach(el => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const partId = el.getAttribute('data-part-id');
        this.onAction('startDragNew', {
          partId,
          clientX: e.clientX,
          clientY: e.clientY
        });
      });
    });

    // Symmetry toggle
    const symBtn = this.buildScreen.querySelector('#btn-symmetry');
    symBtn.addEventListener('click', () => {
      sound.playClick();
      this.symmetryOn = !this.symmetryOn;
      symBtn.textContent = `🪞 Symmetry: ${this.symmetryOn ? 'ON' : 'OFF'}`;
      symBtn.classList.toggle('btn-active', this.symmetryOn);
      this.onAction('toggleSymmetry', this.symmetryOn);
    });

    // Clear button
    this.buildScreen.querySelector('#btn-clear').addEventListener('click', () => {
      sound.playClick();
      this.onAction('clearGrid');
    });

    // Preset chips
    this.buildScreen.querySelectorAll('.btn-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        sound.playClick();
        this.onAction('loadPreset', btn.getAttribute('data-preset'));
      });
    });

    this.buildScreen.querySelector('#btn-back-stage').addEventListener('click', () => {
      sound.playClick();
      this.onAction('backToSelect');
    });

    this.launchBtn = this.buildScreen.querySelector('#btn-launch-rocket');
    this.launchBtn.addEventListener('click', () => {
      sound.init();
      sound.playClick();
      this.launchBtn.blur();
      this.onAction('launch');
    });
  }

  updateBuildTelemetry(stats, itemCount) {
    const box = this.buildScreen.querySelector('#telemetry-box');
    const valBox = this.buildScreen.querySelector('#validation-box');
    if (!box) return;

    const twrColor = stats.twr >= 1.2 ? '#2ea043' : stats.twr >= 0.9 ? '#e3b341' : '#f85149';

    box.innerHTML = `
      <div class="stat-line">
        <span>Parts Placed</span>
        <strong>${itemCount}</strong>
      </div>
      <div class="stat-line">
        <span>Active Thrusters</span>
        <strong>${stats.nozzleCount} Nozzle(s)</strong>
      </div>
      <div class="stat-line">
        <span>Total Mass</span>
        <strong>${stats.mass} kg</strong>
      </div>
      <div class="stat-line">
        <span>Fuel Capacity</span>
        <strong style="color:#38bdf8;">${stats.fuel} L</strong>
      </div>
      <div class="stat-line">
        <span>Thrust-to-Weight</span>
        <strong style="color:${twrColor};">${stats.twr.toFixed(2)} TWR</strong>
      </div>
      <div class="stat-line">
        <span>Turn Authority</span>
        <strong>${stats.turnSpeed.toFixed(1)} rad/s</strong>
      </div>
    `;

    if (!stats.valid) {
      valBox.style.display = 'block';
      valBox.textContent = `⚠️ ${stats.error}`;
      this.launchBtn.disabled = true;
    } else {
      valBox.style.display = 'none';
      this.launchBtn.disabled = false;
    }
  }

  renderHUD() {
    this.hudScreen.innerHTML = `
      <div class="hud-top">
        <div class="hud-box fuel-box">
          <div class="hud-label">PROPELLANT FUEL</div>
          <div class="fuel-bar-wrap">
            <div class="fuel-bar-fill" id="hud-fuel-fill" style="width: 100%;"></div>
          </div>
          <div class="fuel-text" id="hud-fuel-text">100%</div>
        </div>

        <div class="hud-box radar-box">
          <div class="hud-label">SECTOR RADAR</div>
          <div class="radar-track">
            <div class="radar-dot radar-pad" title="Launchpad"></div>
            <div class="radar-dot radar-rocket" id="radar-rocket"></div>
            <div class="radar-dot radar-target" title="Target"></div>
          </div>
          <div class="target-distance" id="hud-target-dist">TARGET: 1400m</div>
        </div>

        <div class="hud-box telemetry-hud">
          <div>ALTITUDE: <strong id="hud-alt">0m</strong></div>
          <div>SPEED: <strong id="hud-speed">0 km/h</strong></div>
        </div>
      </div>

      <div class="warning-banner" id="hud-warning" style="display:none;">
        ⚠️ MISSILE LOCK-ON DETECTED ⚠️
      </div>

      <div class="hud-bottom">
        <div class="pill-controls">
          <span><kbd>A</kbd>/<kbd>D</kbd> Steer</span>
          <span><kbd>SPACE</kbd> Boost</span>
          <span><kbd>E</kbd> Detach</span>
        </div>

        <div class="hud-action-buttons interactive">
          <button class="btn btn-detach" id="btn-hud-detach" style="display:none;">⚡ DETACH [E]</button>
          <button class="btn btn-secondary" id="btn-hud-left">◀</button>
          <button class="btn" id="btn-hud-boost">🔥 BOOST</button>
          <button class="btn btn-secondary" id="btn-hud-right">▶</button>
          <button class="btn btn-secondary btn-abort" id="btn-abort">HANGAR</button>
        </div>
      </div>
    `;

    this.hudScreen.querySelector('#btn-abort').addEventListener('click', (e) => {
      e.target.blur();
      this.onAction('abort');
    });

    this.detachBtn = this.hudScreen.querySelector('#btn-hud-detach');
    this.detachBtn.addEventListener('click', (e) => {
      e.target.blur();
      this.onAction('detach');
    });

    const bindHoldBtn = (selector, actionName) => {
      const btn = this.hudScreen.querySelector(selector);
      const onDown = (e) => { e.preventDefault(); this.onAction(actionName, true); };
      const onUp = (e) => { e.preventDefault(); this.onAction(actionName, false); };
      btn.addEventListener('pointerdown', onDown);
      btn.addEventListener('pointerup', onUp);
      btn.addEventListener('pointerleave', onUp);
      btn.addEventListener('pointercancel', onUp);
    };

    bindHoldBtn('#btn-hud-boost', 'setBoost');
    bindHoldBtn('#btn-hud-left', 'setLeft');
    bindHoldBtn('#btn-hud-right', 'setRight');

    this.fuelFill = this.hudScreen.querySelector('#hud-fuel-fill');
    this.fuelText = this.hudScreen.querySelector('#hud-fuel-text');
    this.targetDist = this.hudScreen.querySelector('#hud-target-dist');
    this.radarRocket = this.hudScreen.querySelector('#radar-rocket');
    this.hudAlt = this.hudScreen.querySelector('#hud-alt');
    this.hudSpeed = this.hudScreen.querySelector('#hud-speed');
    this.hudWarning = this.hudScreen.querySelector('#hud-warning');
  }

  updateHUD(rocket, target, stage, activeMissilesCount) {
    if (!rocket) return;

    const fuelPct = Math.max(0, Math.min(100, (rocket.fuel / rocket.maxFuel) * 100));
    this.fuelFill.style.width = `${fuelPct}%`;
    this.fuelText.textContent = `${Math.round(fuelPct)}%`;
    this.fuelFill.style.background = fuelPct < 25 ? '#f85149' : fuelPct < 50 ? '#e3b341' : '#2ea043';

    const tCenter = target.targetCenter || { x: target.x, y: target.y };
    const dx = tCenter.x - rocket.x;
    const dy = tCenter.y - rocket.y;
    const dist = Math.round(Math.hypot(dx, dy));
    let dirArrow = dx >= 0 ? '▶' : '◀';
    if (dy > 140) dirArrow = dx >= 0 ? '↗' : '↖';
    else if (dy < -140) dirArrow = dx >= 0 ? '↘' : '↙';
    this.targetDist.textContent = `${stage.targetLabel.toUpperCase()}: ${dist}m ${dirArrow}`;

    // Show or hide Stage Detach button dynamically
    if (this.detachBtn) {
      this.detachBtn.style.display = rocket.separatorCount > 0 ? 'inline-flex' : 'none';
    }

    // Radar dot progress
    const progress = Math.max(0, Math.min(1, rocket.x / stage.targetDistance));
    this.radarRocket.style.left = `${progress * 100}%`;

    const speedKmh = Math.round(Math.hypot(rocket.vx, rocket.vy) * 0.36);
    this.hudSpeed.textContent = `${speedKmh} km/h`;
    const alt = Math.max(0, Math.round(rocket.y - (14 + rocket.bottomOffset)));
    this.hudAlt.textContent = `${alt}m`;

    this.hudWarning.style.display = activeMissilesCount > 0 ? 'block' : 'none';
  }

  showResultModal(isWin, stage, reason = '') {
    this.resultModal.style.display = 'flex';
    this.resultModal.innerHTML = `
      <div class="panel result-panel ${isWin ? 'win-theme' : 'lose-theme'}">
        <div class="result-badge">${isWin ? 'MISSION ACCOMPLISHED' : 'MISSION FAILED'}</div>
        <h2 class="result-title">${isWin ? 'TARGET DESTROYED!' : 'ROCKET DESTROYED'}</h2>
        <p class="result-desc">
          ${isWin ? `Target satellite array in ${stage.name} was neutralized!` : reason || 'The rocket was destroyed.'}
        </p>

        <div class="result-actions">
          <button class="btn btn-secondary" id="modal-btn-hangar">BLUEPRINT HANGAR</button>
          ${isWin
            ? '<button class="btn" id="modal-btn-next">NEXT SECTOR ▶</button>'
            : '<button class="btn btn-danger" id="modal-btn-retry">RETRY LAUNCH</button>'}
        </div>
      </div>
    `;

    this.resultModal.querySelector('#modal-btn-hangar').addEventListener('click', () => {
      sound.playClick();
      this.onAction('backToBuild');
    });

    if (isWin) {
      this.resultModal.querySelector('#modal-btn-next').addEventListener('click', () => {
        sound.playClick();
        this.onAction('nextStage');
      });
    } else {
      this.resultModal.querySelector('#modal-btn-retry').addEventListener('click', () => {
        sound.playClick();
        this.onAction('retryLaunch');
      });
    }
  }
}
