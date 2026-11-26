import { PART_CATALOG, LAUNCHERS, STAGES } from '../game/Constants.js';
import { progression } from '../game/Progression.js';
import { sound } from '../engine/Sound.js';

function getPartSVG(partId) {
  if (partId === 'b1_std') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="15,4 25,4 34,56 6,56" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="15" y="24" width="10" height="6" fill="#38bdf8"/></svg>`;
  }
  if (partId === 'b1_needle') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="18,2 22,2 34,56 6,56" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="16" y="28" width="8" height="5" fill="#38bdf8"/></svg>`;
  }
  if (partId === 'b1_ballistic') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="16,3 24,3 34,56 6,56" fill="#d9d9d9" stroke="#111" stroke-width="2"/><rect x="10" y="34" width="20" height="7" fill="#f97316"/><rect x="14" y="22" width="12" height="4" fill="#334155"/></svg>`;
  }
  if (partId === 'b1_seeker') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="15,6 25,6 34,56 6,56" fill="#d9d9d9" stroke="#111" stroke-width="2"/><circle cx="20" cy="12" r="5" fill="#10b981"/><rect x="11" y="30" width="18" height="5" fill="#38bdf8"/></svg>`;
  }
  if (partId === 'b1_mirv') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="13,5 27,5 34,56 6,56" fill="#334155" stroke="#111" stroke-width="2"/><rect x="10" y="36" width="20" height="7" fill="#f97316"/><circle cx="14" cy="24" r="2.6" fill="#fde047"/><circle cx="20" cy="24" r="2.6" fill="#fde047"/><circle cx="26" cy="24" r="2.6" fill="#fde047"/></svg>`;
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
  if (partId === 'b5_flare') {
    return `<svg viewBox="0 0 40 60" width="32" height="44"><rect x="6" y="16" width="28" height="28" fill="#334155" stroke="#111" stroke-width="2"/><circle cx="13" cy="30" r="3.2" fill="#fde047"/><circle cx="20" cy="30" r="3.2" fill="#fde047"/><circle cx="27" cy="30" r="3.2" fill="#fde047"/></svg>`;
  }
  return `<svg viewBox="0 0 40 60" width="32" height="44"><polygon points="32,8 8,28 8,54 32,42" fill="#d9d9d9" stroke="#111" stroke-width="2"/></svg>`;
}

function renderStars(count) {
  let html = '';
  for (let i = 1; i <= 3; i++) {
    html += `<span class="${i <= count ? 'star-on' : 'star-off'}">★</span>`;
  }
  return html;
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
      <div id="screen-irondome" class="screen" style="display:none;"></div>
      <div id="modal-result" class="modal interactive" style="display:none;"></div>
    `;

    this.flashEl = this.container.querySelector('#impact-flash');
    this.selectScreen = this.container.querySelector('#screen-select');
    this.buildScreen = this.container.querySelector('#screen-build');
    this.hudScreen = this.container.querySelector('#screen-hud');
    this.ironDomeScreen = this.container.querySelector('#screen-irondome');
    this.resultModal = this.container.querySelector('#modal-result');

    this.renderSelectScreen('campaign');
    this.renderBuildScreen('campaign', 'pad', false);
    this.renderHUD();
    this.renderIronDomeHUD();
  }

  showScreen(name) {
    this.selectScreen.style.display = name === 'select' ? 'flex' : 'none';
    this.buildScreen.style.display = name === 'build' ? 'flex' : 'none';
    this.hudScreen.style.display = name === 'hud' ? 'flex' : 'none';
    this.ironDomeScreen.style.display = name === 'irondome' ? 'flex' : 'none';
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

  renderSelectScreen(mode = 'campaign') {
    const totalStars = progression.getTotalStars();
    const maxStars = STAGES.length * 3;

    let bodyHtml = '';
    if (mode === 'endless') {
      bodyHtml = `
        <div class="endless-card">
          <div class="endless-badge">ENDLESS STRIKE MODE</div>
          <h2>INFINITE DOWNRANGE ASSAULT</h2>
          <p>Destroy escalating targets across an infinite landscape. Each target destroyed refills +65% fuel and spawns the next wave farther ahead with Day/Night shifts!</p>
          <div class="endless-stats">
            <div>BEST SCORE: <strong>${progression.data.endlessHighScore} PTS</strong></div>
            <div>BUDGET: <strong>$1,400</strong></div>
          </div>
          <button class="btn btn-lg" id="btn-start-endless">🚀 ENTER ENDLESS HANGAR</button>
        </div>
      `;
    } else if (mode === 'irondome') {
      bodyHtml = `
        <div class="endless-card">
          <div class="endless-badge" style="color:#38bdf8;">AIR DEFENSE COMMAND // NIGHT OPS</div>
          <h2>🛡️ IRON DOME INTERCEPTOR</h2>
          <p>Defend the illuminated city skyline from incoming ballistic barrages & splitting MIRV warheads! Click or tap anywhere in the night sky to launch Tamir Interceptors from your twin SAM batteries.</p>
          <div class="endless-stats">
            <div>BEST SCORE: <strong>${progression.data.ironDomeHighScore} PTS</strong></div>
            <div>MAX WAVE: <strong>WAVE ${progression.data.ironDomeMaxWave}</strong></div>
          </div>
          <button class="btn btn-lg" id="btn-start-irondome">🛡️ ACTIVATE DEFENSE GRID</button>
        </div>
      `;
    } else if (mode === 'spaceops') {
      const sp = progression.data.spaceOps || {};
      bodyHtml = `
        <div class="stage-list">
          <div class="stage-card spaceop-card" data-spaceop="orbital">
            <div class="stage-num">S1</div>
            <div class="stage-info">
              <div class="stage-title-row">
                <h3>Orbital Satellite Deployment</h3>
                <div class="stage-badges">
                  <span class="pill-day">🛰️ SPACE</span>
                  ${sp.orbital ? '<span class="pill-day" style="background:rgba(46,160,67,0.25);color:#4ade80;">✓ COMPLETED</span>' : ''}
                </div>
              </div>
              <p>Design a multi-stage orbital launcher (all parts unlocked, unlimited budget) and reach 2,600m altitude with ≥160 m/s horizontal velocity to deploy a communications satellite!</p>
              <div class="stage-meta">
                <span>🎯 Orbit Altitude ≥ 2600m</span>
                <span>⚡ Horizontal Speed ≥ 160</span>
              </div>
            </div>
            <button class="btn btn-select">LAUNCH</button>
          </div>

          <div class="stage-card spaceop-card" data-spaceop="landing">
            <div class="stage-num">S2</div>
            <div class="stage-info">
              <div class="stage-title-row">
                <h3>Propulsive Booster Landing</h3>
                <div class="stage-badges">
                  <span class="pill-night">🔥 SUICIDE BURN</span>
                  ${sp.landing ? '<span class="pill-day" style="background:rgba(46,160,67,0.25);color:#4ade80;">✓ COMPLETED</span>' : ''}
                </div>
              </div>
              <p>SpaceX-style Stage-1 recovery! Start falling from 1,220m altitude and use gimbal steering [A/D] + retro-burn [SPACE] to touch down softly right on the Landing Pad (0m).</p>
              <div class="stage-meta">
                <span>🎯 Soft Touchdown at 0m Pad</span>
                <span>🔥 Retro-Burn Recovery</span>
              </div>
            </div>
            <button class="btn btn-select">DROP IN</button>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="stage-list">
          ${STAGES.map(s => {
            const stars = progression.getStageStars(s.id);
            const isNight = s.timeOfDay === 'night';
            const isMulti = s.targets.length > 1;
            return `
              <div class="stage-card" data-id="${s.id}">
                <div class="stage-num">0${s.id}</div>
                <div class="stage-info">
                  <div class="stage-title-row">
                    <h3>${s.name}</h3>
                    <div class="stage-badges">
                      ${isNight ? '<span class="pill-night">🌙 NIGHT OP</span>' : '<span class="pill-day">☀️ DAY</span>'}
                      ${isMulti ? '<span class="pill-multi">🎯 2x TARGETS</span>' : ''}
                    </div>
                  </div>
                  <p>${s.desc}</p>
                  <div class="stage-meta">
                    <span>🎯 ${s.targetLabel} (${s.targetDistance}m)</span>
                    <span>🛡️ ${s.defenderCount} Defense</span>
                    <span>💰 ${mode === 'sandbox' ? 'Unlimited' : '$' + s.budget}</span>
                    ${mode === 'campaign' ? `<span class="stars-row">${renderStars(stars)}</span>` : ''}
                  </div>
                </div>
                <button class="btn btn-select">SELECT</button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    this.selectScreen.innerHTML = `
      <div class="panel stage-select-panel">
        <div class="menu-top-bar">
          <div>
            <div class="header-badge">SUPER ROCKEETER // AEROSPACE COMMAND</div>
            <h1 class="title">SELECT OPERATION</h1>
          </div>
          <div class="star-bank" title="Earn stars in Campaign to unlock Nukes, SRBs & Railgun!">
            ★ ${totalStars} / ${maxStars}
          </div>
        </div>

        <div class="mode-tabs">
          <button class="mode-tab ${mode === 'campaign' ? 'active' : ''}" data-mode="campaign">🎖️ CAMPAIGN</button>
          <button class="mode-tab ${mode === 'sandbox' ? 'active' : ''}" data-mode="sandbox">🛠️ SANDBOX</button>
          <button class="mode-tab ${mode === 'endless' ? 'active' : ''}" data-mode="endless">♾️ ENDLESS</button>
          <button class="mode-tab ${mode === 'irondome' ? 'active' : ''}" data-mode="irondome">🛡️ IRON DOME</button>
          <button class="mode-tab ${mode === 'spaceops' ? 'active' : ''}" data-mode="spaceops">🛰️ SPACE OPS</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    this.selectScreen.querySelectorAll('.mode-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        sound.init();
        sound.playClick();
        this.onAction('setMode', tab.getAttribute('data-mode'));
      });
    });

    const endlessBtn = this.selectScreen.querySelector('#btn-start-endless');
    if (endlessBtn) {
      endlessBtn.addEventListener('click', () => {
        sound.init();
        sound.playClick();
        this.onAction('startEndless');
      });
    }

    const ironDomeBtn = this.selectScreen.querySelector('#btn-start-irondome');
    if (ironDomeBtn) {
      ironDomeBtn.addEventListener('click', () => {
        sound.init();
        sound.playClick();
        this.onAction('startIronDome');
      });
    }

    this.selectScreen.querySelectorAll('.spaceop-card').forEach(card => {
      card.addEventListener('click', () => {
        sound.init();
        sound.playClick();
        this.onAction('startSpaceOp', card.getAttribute('data-spaceop'));
      });
    });

    this.selectScreen.querySelectorAll('.stage-card:not(.spaceop-card)').forEach(card => {
      card.addEventListener('click', () => {
        sound.init();
        sound.playClick();
        const id = parseInt(card.getAttribute('data-id'));
        this.selectedStage = STAGES.find(s => s.id === id);
        this.onAction('selectStage', this.selectedStage);
      });
    });
  }

  renderBuildScreen(mode = 'campaign', activeLauncherId = 'pad', sandboxNight = false) {
    this.buildScreen.innerHTML = `
      <div class="build-layout">
        <!-- Left: SFS Draggable Parts Palette -->
        <div class="panel build-panel interactive">
          <div class="build-header">
            <div class="header-badge">${mode.toUpperCase()} HANGAR</div>
            <h2>DRAG PARTS TO STACK</h2>
            <p>Drag onto grid. Drag outside or right-click to delete.</p>
          </div>

          <div class="palette-list">
            ${PART_CATALOG.map(p => {
              const unlocked = progression.isPartUnlocked(p, mode);
              return `
                <div class="palette-item ${unlocked ? '' : 'locked'}" data-part-id="${p.id}" data-unlocked="${unlocked}">
                  <div class="palette-icon">${getPartSVG(p.id)}</div>
                  <div class="palette-info">
                    <div class="palette-title">
                      <span class="part-code ${p.code === 'b4' ? 'part-code-sep' : p.code === 'b5' ? 'part-code-flare' : ''}">${p.code}</span>
                      ${p.name}
                      <span class="part-price">${unlocked ? (mode === 'sandbox' ? 'FREE' : '$' + p.cost) : `🔒 ${p.unlockStars}★`}</span>
                    </div>
                    <div class="palette-desc">${p.desc}</div>
                    <div class="palette-meta">
                      <span>${p.w}×${p.h}</span>
                      <span>${p.mass}kg</span>
                      ${p.fuel ? `<span>${p.fuel}L</span>` : ''}
                      ${p.flareCharges ? `<span>${p.flareCharges}x Flares</span>` : ''}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="builder-tools">
            <button class="btn btn-secondary btn-sm" id="btn-symmetry">🪞 Symmetry: ${this.symmetryOn ? 'ON' : 'OFF'}</button>
            <button class="btn btn-secondary btn-sm" id="btn-clear">🗑️ Clear</button>
          </div>

          <div class="preset-bar">
            <span class="preset-label">Presets:</span>
            <button class="btn-chip" data-preset="basic">Basic</button>
            <button class="btn-chip" data-preset="twoStage">2-Stage</button>
            <button class="btn-chip" data-preset="srbDetach">SRB</button>
            ${progression.isPartUnlocked(PART_CATALOG.find(p => p.id === 'b1_nuke'), mode)
              ? '<button class="btn-chip" data-preset="nukeICBM">☢️ Nuke</button>'
              : ''}
          </div>
        </div>

        <div class="grid-hint-pill">
          Drag parts onto the blueprint grid • Right-click or drag outside to remove
        </div>

        <!-- Right: Telemetry, Budget & Launch Platform -->
        <div class="panel telemetry-panel interactive">
          <div class="telemetry-scroll">
            <div class="header-badge">FLIGHT TELEMETRY</div>
            <h3>ROCKET SPECS</h3>

            <div class="budget-box" id="budget-box"></div>
            <div class="telemetry-stats" id="telemetry-box"></div>
            <div class="validation-box" id="validation-box" style="display:none;"></div>

            <!-- Selectable Launch Platform -->
            <div class="launcher-selector">
              <div class="launcher-header">LAUNCH PLATFORM</div>
              <div class="launcher-grid">
                ${LAUNCHERS.map(l => {
                  const unlocked = progression.isLauncherUnlocked(l, mode);
                  const costLabel = mode === 'sandbox' ? '' : (l.cost > 0 ? ` $${l.cost}` : ' Free');
                  return `
                    <button class="launcher-btn ${l.id === activeLauncherId ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-launcher="${l.id}" ${unlocked ? '' : 'disabled'}>
                      ${unlocked ? `${l.short}${costLabel}` : `🔒 ${l.short} (${l.unlockStars}★)`}
                    </button>
                  `;
                }).join('')}
              </div>
              <div class="launcher-desc" id="launcher-desc">
                ${(LAUNCHERS.find(l => l.id === activeLauncherId) || LAUNCHERS[0]).desc}
              </div>
            </div>

            ${mode === 'sandbox' ? `
              <div class="sandbox-toggles">
                <button class="btn btn-secondary btn-sm" id="btn-sandbox-time" style="width:100%;">
                  ${sandboxNight ? '🌙 Sandbox Time: NIGHT OP' : '☀️ Sandbox Time: DAYLIGHT'}
                </button>
              </div>
            ` : ''}

            <div class="controls-guide">
              <h4>CONTROLS:</h4>
              <div class="key-row"><kbd>A</kbd>/<kbd>D</kbd> Steer / Aim Rail • <kbd>SPACE</kbd> Boost</div>
              <div class="key-row"><kbd>E</kbd> Detach • <kbd>F</kbd> Flare • <kbd>C</kbd> MIRV Split</div>
            </div>
          </div>

          <div class="action-row">
            <button class="btn btn-secondary" id="btn-back-stage">◀ MENU</button>
            <button class="btn" id="btn-launch-rocket">🚀 LAUNCH</button>
          </div>
        </div>
      </div>
    `;

    this.buildScreen.querySelectorAll('.palette-item').forEach(el => {
      el.addEventListener('pointerdown', (e) => {
        if (el.getAttribute('data-unlocked') !== 'true') return;
        e.preventDefault();
        this.onAction('startDragNew', {
          partId: el.getAttribute('data-part-id'),
          clientX: e.clientX,
          clientY: e.clientY
        });
      });
    });

    const symBtn = this.buildScreen.querySelector('#btn-symmetry');
    symBtn.addEventListener('click', () => {
      sound.playClick();
      this.symmetryOn = !this.symmetryOn;
      symBtn.textContent = `🪞 Symmetry: ${this.symmetryOn ? 'ON' : 'OFF'}`;
      this.onAction('toggleSymmetry', this.symmetryOn);
    });

    this.buildScreen.querySelector('#btn-clear').addEventListener('click', () => {
      sound.playClick();
      this.onAction('clearGrid');
    });

    this.buildScreen.querySelectorAll('.btn-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        sound.playClick();
        this.onAction('loadPreset', btn.getAttribute('data-preset'));
      });
    });

    const launcherDescEl = this.buildScreen.querySelector('#launcher-desc');
    this.buildScreen.querySelectorAll('.launcher-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        sound.playClick();
        const id = btn.getAttribute('data-launcher');
        const def = LAUNCHERS.find(l => l.id === id);
        this.buildScreen.querySelectorAll('.launcher-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (launcherDescEl && def) launcherDescEl.textContent = def.desc;
        this.onAction('selectLauncher', id);
      });
    });

    const sbTimeBtn = this.buildScreen.querySelector('#btn-sandbox-time');
    if (sbTimeBtn) {
      let isNight = sandboxNight;
      sbTimeBtn.addEventListener('click', () => {
        sound.playClick();
        isNight = !isNight;
        sbTimeBtn.textContent = isNight ? '🌙 Sandbox Time: NIGHT OP' : '☀️ Sandbox Time: DAYLIGHT';
        this.onAction('toggleSandboxNight', isNight);
      });
    }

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

  updateBuildTelemetry(stats, itemCount, totalCost = 0, budget = Infinity, mode = 'campaign') {
    const box = this.buildScreen.querySelector('#telemetry-box');
    const budgetBox = this.buildScreen.querySelector('#budget-box');
    const valBox = this.buildScreen.querySelector('#validation-box');
    if (!box) return;

    const overBudget = totalCost > budget;
    if (budgetBox) {
      if (mode === 'sandbox') {
        budgetBox.innerHTML = `<div class="budget-line"><span>BUDGET</span><strong style="color:#38bdf8;">UNLIMITED</strong></div>`;
      } else {
        const pct = Math.min(100, (totalCost / budget) * 100);
        budgetBox.innerHTML = `
          <div class="budget-line">
            <span>MISSION BUDGET</span>
            <strong style="color:${overBudget ? '#f85149' : '#2ea043'};">$${totalCost} / $${budget}</strong>
          </div>
          <div class="fuel-bar-wrap" style="height:7px;margin-top:4px;">
            <div class="fuel-bar-fill" style="width:${pct}%;background:${overBudget ? '#f85149' : '#38bdf8'};"></div>
          </div>
        `;
      }
    }

    const twrColor = stats.twr >= 1.2 ? '#2ea043' : stats.twr >= 0.9 ? '#e3b341' : '#f85149';
    const guidanceLabel = stats.mirvCount > 0
      ? `MIRV (${stats.mirvCount}x)`
      : stats.guidanceMode === 'seeker' ? 'Smart Seeker'
      : stats.guidanceMode === 'ballistic' ? 'Ballistic / Salvo'
      : 'Manual';
    const guidanceColor = stats.mirvCount > 0 ? '#f97316'
      : stats.guidanceMode === 'seeker' ? '#10b981'
      : stats.guidanceMode === 'ballistic' ? '#f59e0b'
      : '#38bdf8';

    box.innerHTML = `
      <div class="stat-line"><span>Guidance</span><strong style="color:${guidanceColor};">${guidanceLabel}</strong></div>
      <div class="stat-line"><span>Mass / Fuel</span><strong>${stats.mass}kg • <span style="color:#38bdf8;">${stats.fuel}L</span></strong></div>
      <div class="stat-line"><span>Thrust-to-Weight</span><strong style="color:${twrColor};">${stats.twr.toFixed(2)} TWR</strong></div>
      <div class="stat-line"><span>Turn / Flares</span><strong>${stats.turnSpeed.toFixed(1)} • ${stats.flareCharges}x</strong></div>
    `;

    if (!stats.valid) {
      valBox.style.display = 'block';
      valBox.textContent = `⚠️ ${stats.error}`;
      this.launchBtn.disabled = true;
    } else if (overBudget) {
      valBox.style.display = 'block';
      valBox.textContent = `⚠️ Over Budget! Remove parts or switch to cheaper Launcher.`;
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
          <div class="hud-label" id="hud-radar-label">SECTOR RADAR</div>
          <div class="radar-track">
            <div class="radar-dot radar-pad" title="Launchpad"></div>
            <div class="radar-dot radar-rocket" id="radar-rocket"></div>
            <div class="radar-dot radar-target" title="Target"></div>
          </div>
          <div class="target-distance" id="hud-target-dist">TARGET: 3200m</div>
        </div>

        <div class="hud-box telemetry-hud">
          <div>ALTITUDE: <strong id="hud-alt">0m</strong></div>
          <div>SPEED: <strong id="hud-speed">0 km/h</strong></div>
          <div id="hud-extra-stat" style="color:#fde047;display:none;"></div>
        </div>
      </div>

      <div class="warning-banner" id="hud-warning" style="display:none;">
        ⚠️ MISSILE LOCK-ON DETECTED ⚠️
      </div>

      <div class="aim-banner" id="hud-aim-hint" style="display:none;">
        🎯 AIM LAUNCH RAIL: <kbd>A</kbd> / <kbd>D</kbd> • PRESS <kbd>SPACE</kbd> TO FIRE
      </div>

      <div class="hud-bottom">
        <div class="pill-controls">
          <span><kbd>A</kbd>/<kbd>D</kbd> Steer</span>
          <span><kbd>SPACE</kbd> Boost</span>
          <span><kbd>E</kbd> Detach</span>
          <span><kbd>F</kbd> Flare</span>
          <span><kbd>C</kbd> MIRV</span>
        </div>

        <div class="hud-action-buttons interactive">
          <button class="btn btn-mirv" id="btn-hud-mirv" style="display:none;">☄️ SPLIT [C]</button>
          <button class="btn btn-flare" id="btn-hud-flare" style="display:none;">✨ FLARE [F]</button>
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

    this.flareBtn = this.hudScreen.querySelector('#btn-hud-flare');
    this.flareBtn.addEventListener('click', (e) => {
      e.target.blur();
      this.onAction('flare');
    });

    this.mirvBtn = this.hudScreen.querySelector('#btn-hud-mirv');
    this.mirvBtn.addEventListener('click', (e) => {
      e.target.blur();
      this.onAction('mirvSplit');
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
    this.radarLabel = this.hudScreen.querySelector('#hud-radar-label');
    this.targetDist = this.hudScreen.querySelector('#hud-target-dist');
    this.radarRocket = this.hudScreen.querySelector('#radar-rocket');
    this.hudAlt = this.hudScreen.querySelector('#hud-alt');
    this.hudSpeed = this.hudScreen.querySelector('#hud-speed');
    this.hudExtraStat = this.hudScreen.querySelector('#hud-extra-stat');
    this.hudWarning = this.hudScreen.querySelector('#hud-warning');
    this.hudAimHint = this.hudScreen.querySelector('#hud-aim-hint');
  }

  updateHUD(rocket, target, stage, activeMissilesCount, launcher = null, extra = {}) {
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

    if (extra.totalTargets > 1) {
      this.radarLabel.textContent = `TARGETS LEFT: ${extra.remainingTargets}/${extra.totalTargets}`;
    } else {
      this.radarLabel.textContent = extra.mode === 'endless' ? 'ENDLESS STRIKE RADAR' : 'SECTOR RADAR';
    }
    this.targetDist.textContent = `${stage.targetLabel.toUpperCase()}: ${dist}m ${dirArrow}`;

    if (extra.mode === 'endless') {
      this.hudExtraStat.style.display = 'block';
      this.hudExtraStat.style.color = '#fde047';
      this.hudExtraStat.textContent = `SCORE: ${extra.endlessScore}`;
    } else if (extra.mode === 'spaceops' && extra.spaceOpType === 'orbital') {
      this.hudExtraStat.style.display = 'block';
      const vxAbs = Math.round(Math.abs(rocket.vx));
      this.hudExtraStat.style.color = vxAbs >= 160 ? '#4ade80' : '#38bdf8';
      this.hudExtraStat.textContent = `ORBIT VX: ${vxAbs} / 160`;
    } else if (extra.mode === 'spaceops' && extra.spaceOpType === 'landing') {
      this.hudExtraStat.style.display = 'block';
      const padOff = Math.round(rocket.x);
      const tiltDeg = Math.round((rocket.angle * 180) / Math.PI);
      this.hudExtraStat.style.color = Math.abs(padOff) <= 95 ? '#4ade80' : '#f59e0b';
      this.hudExtraStat.textContent = `PAD: ${padOff >= 0 ? '+' : ''}${padOff}m • TILT: ${tiltDeg}°`;
    } else if (rocket.seekerLocked) {
      this.hudExtraStat.style.display = 'block';
      this.hudExtraStat.style.color = '#10b981';
      this.hudExtraStat.textContent = '🎯 SEEKER LOCKED';
    } else if (rocket.guidanceMode === 'ballistic' && rocket.hasLaunched) {
      this.hudExtraStat.style.display = 'block';
      this.hudExtraStat.style.color = '#f59e0b';
      this.hudExtraStat.textContent = '🚀 BALLISTIC AUTO';
    } else {
      this.hudExtraStat.style.display = 'none';
    }

    if (this.detachBtn) {
      this.detachBtn.style.display = rocket.separatorCount > 0 ? 'inline-flex' : 'none';
    }
    if (this.flareBtn) {
      this.flareBtn.style.display = rocket.flareCharges > 0 ? 'inline-flex' : 'none';
      this.flareBtn.textContent = `✨ FLARE (${rocket.flareCharges}) [F]`;
    }
    if (this.mirvBtn) {
      this.mirvBtn.style.display = (rocket.mirvCount > 0 && !rocket.mirvDeployed && rocket.hasLaunched && !rocket.isDestroyed)
        ? 'inline-flex'
        : 'none';
    }

    const progress = Math.max(0, Math.min(1, rocket.x / Math.max(1, stage.targetDistance)));
    this.radarRocket.style.left = `${progress * 100}%`;

    const speedKmh = Math.round(Math.hypot(rocket.vx, rocket.vy) * 0.36);
    this.hudSpeed.textContent = `${speedKmh} km/h`;
    const alt = Math.max(0, Math.round(rocket.y - (14 + rocket.bottomOffset)));
    this.hudAlt.textContent = `${alt}m`;

    this.hudWarning.style.display = activeMissilesCount > 0 ? 'block' : 'none';

    if (this.hudAimHint) {
      const showAim = rocket.mountedOnLauncher && launcher && launcher.def.canAim;
      this.hudAimHint.style.display = showAim ? 'block' : 'none';
    }
  }

  renderIronDomeHUD() {
    this.ironDomeScreen.innerHTML = `
      <div class="hud-top">
        <div class="hud-box fuel-box">
          <div class="hud-label">CITY INTEGRITY</div>
          <div class="fuel-bar-wrap">
            <div class="fuel-bar-fill" id="id-hp-fill" style="width:100%;"></div>
          </div>
          <div class="fuel-text" id="id-hp-text">100%</div>
        </div>

        <div class="hud-box radar-box" style="text-align:center;">
          <div class="hud-label" id="id-wave-label">IRON DOME // WAVE 1</div>
          <div class="target-distance" id="id-score-text" style="font-size:15px;">SCORE: 0 • INTERCEPTS: 0</div>
        </div>

        <div class="hud-box telemetry-hud">
          <div>TAMIR AMMO: <strong id="id-ammo" style="color:#38bdf8;">12 / 12</strong></div>
          <div>THREATS: <strong id="id-threats" style="color:#f85149;">0</strong></div>
        </div>
      </div>

      <div class="hud-bottom">
        <div class="pill-controls">
          <span>🎯 <strong>CLICK / TAP</strong> anywhere in the night sky to launch Tamir Interceptors!</span>
        </div>
        <div class="hud-action-buttons interactive">
          <button class="btn btn-secondary btn-abort" id="btn-id-exit">◀ MENU</button>
        </div>
      </div>
    `;

    this.ironDomeScreen.querySelector('#btn-id-exit').addEventListener('click', () => {
      sound.playClick();
      this.onAction('backToSelect');
    });

    this.idHpFill = this.ironDomeScreen.querySelector('#id-hp-fill');
    this.idHpText = this.ironDomeScreen.querySelector('#id-hp-text');
    this.idWaveLabel = this.ironDomeScreen.querySelector('#id-wave-label');
    this.idScoreText = this.ironDomeScreen.querySelector('#id-score-text');
    this.idAmmo = this.ironDomeScreen.querySelector('#id-ammo');
    this.idThreats = this.ironDomeScreen.querySelector('#id-threats');
  }

  updateIronDomeHUD(ironDome) {
    if (!this.idHpFill) return;
    this.idHpFill.style.width = `${ironDome.cityHp}%`;
    this.idHpFill.style.background = ironDome.cityHp < 35 ? '#f85149' : ironDome.cityHp < 65 ? '#e3b341' : '#2ea043';
    this.idHpText.textContent = `${ironDome.cityHp}%`;
    this.idWaveLabel.textContent = `IRON DOME // WAVE ${ironDome.wave}`;
    this.idScoreText.textContent = `SCORE: ${ironDome.score} • INTERCEPTS: ${ironDome.intercepts}`;
    this.idAmmo.textContent = `${ironDome.ammo} / ${ironDome.maxAmmo}`;
    this.idThreats.textContent = `${ironDome.threats.length}`;
  }

  showResultModal(isWin, stage, reason = '', meta = {}) {
    this.resultModal.style.display = 'flex';
    const isEndless = meta.mode === 'endless';
    const isIronDome = meta.mode === 'irondome';
    const isSpaceOps = meta.mode === 'spaceops';
    const starsHtml = (isWin && meta.mode === 'campaign')
      ? `<div class="result-stars">${renderStars(meta.stars || 1)}</div>`
      : '';
    const scoreHtml = isEndless
      ? `<div class="endless-result-score">FINAL SCORE: <strong>${meta.endlessScore}</strong> ${meta.isNewRecord ? '🏆 NEW BEST!' : `(Best: ${meta.endlessBest})`}</div>`
      : isIronDome
      ? `<div class="endless-result-score">WAVE ${meta.wave} • SCORE: <strong>${meta.score}</strong> (${meta.intercepts} Intercepts) ${meta.isNewRecord ? '🏆 NEW BEST!' : `(Best: ${meta.bestScore})`}</div>`
      : '';

    const titleText = isWin
      ? (isSpaceOps ? 'SPACE OP ACCOMPLISHED!' : 'ALL TARGETS DESTROYED!')
      : (isIronDome ? 'DEFENSE GRID BREACHED' : 'ROCKET DESTROYED');

    this.resultModal.innerHTML = `
      <div class="panel result-panel ${isWin ? 'win-theme' : 'lose-theme'}">
        <div class="result-badge">${isWin ? 'MISSION ACCOMPLISHED' : (isEndless ? 'ENDLESS RUN ENDED' : isIronDome ? 'IRON DOME REPORT' : 'MISSION FAILED')}</div>
        <h2 class="result-title">${titleText}</h2>
        ${starsHtml}
        ${scoreHtml}
        <p class="result-desc">
          ${isWin ? `Objective in ${stage.name} completed!` : reason || 'The mission failed.'}
        </p>

        <div class="result-actions">
          <button class="btn btn-secondary" id="modal-btn-hangar">${isIronDome ? '◀ MAIN MENU' : 'BLUEPRINT HANGAR'}</button>
          ${isWin
            ? `<button class="btn" id="modal-btn-next">${isSpaceOps ? '◀ MAIN MENU' : 'NEXT SECTOR ▶'}</button>`
            : `<button class="btn btn-danger" id="modal-btn-retry">${isIronDome ? '🛡️ DEFEND AGAIN' : 'RETRY LAUNCH'}</button>`}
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
