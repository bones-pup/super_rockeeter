// Grid & World Constants
export const GRID = {
  CELL: 40,
  COLS: 7,   // gx: -3 .. +3 (center = 0)
  ROWS: 9,   // gy:  0 ..  8
  MIN_X: -3,
  MAX_X: 3,
  MIN_Y: 0,
  MAX_Y: 8
};

export const COLORS = {
  blueprintFill: 0xd9d9d9,
  blueprintStroke: 0x111111,
  blueprintDark: 0x475569,
  accentBlue: 0x38bdf8,
  accentRed: 0xf85149,
  accentYellow: 0xe3b341,
  accentOrange: 0xf97316,
  accentGreen: 0x2ea043,
  ghostValid: 0x2ea043,
  ghostInvalid: 0xf85149
};

// SFS-style modular part catalog with Costs & Campaign Star Unlocks
export const PART_CATALOG = [
  {
    id: 'b1_std',
    code: 'b1',
    category: 'head',
    name: 'Head of Control',
    desc: 'Balanced guidance nose cone. Required to pilot.',
    w: 1, h: 2, cost: 100, unlockStars: 0,
    mass: 10, turnSpeed: 3.4, drag: 0.992,
    fuel: 0, thrust: 0, lift: 0
  },
  {
    id: 'b1_needle',
    code: 'b1',
    category: 'head',
    name: 'Aero Spear Head',
    desc: 'Low-drag needle nose for high speed & agile turns.',
    w: 1, h: 2, cost: 160, unlockStars: 0,
    mass: 8, turnSpeed: 4.2, drag: 0.996,
    fuel: 0, thrust: 0, lift: 0
  },
  {
    id: 'b1_ballistic',
    code: 'b1',
    category: 'head',
    name: 'Ballistic Nose (Unguided)',
    desc: 'Fire-and-forget! No mid-air steering, auto-burns fuel. On Artillery fires a 5x MLRS Salvo!',
    w: 1, h: 2, cost: 60, unlockStars: 0,
    mass: 6, turnSpeed: 0, drag: 0.996,
    fuel: 0, thrust: 0, lift: 0, guidance: 'ballistic', blastBonus: 15
  },
  {
    id: 'b1_seeker',
    code: 'b1',
    category: 'head',
    name: 'Smart Seeker Head',
    desc: 'Autonomous IR/Radar homing! Locks onto targets & moving tanks automatically.',
    w: 1, h: 2, cost: 220, unlockStars: 1,
    mass: 11, turnSpeed: 3.8, drag: 0.994,
    fuel: 0, thrust: 0, lift: 0, guidance: 'seeker', blastBonus: 18
  },
  {
    id: 'b1_mirv',
    code: 'b1',
    category: 'head',
    name: 'MIRV Cluster Warhead',
    desc: 'Press [C] mid-flight to split into 5 independent homing reentry warheads!',
    w: 1, h: 2, cost: 340, unlockStars: 2,
    mass: 18, turnSpeed: 3.0, drag: 0.991,
    fuel: 0, thrust: 0, lift: 0, mirvCount: 5, blastBonus: 20
  },
  {
    id: 'b1_warhead',
    code: 'b1',
    category: 'head',
    name: 'Heavy Warhead',
    desc: 'Explosive payload nose with larger impact radius.',
    w: 1, h: 2, cost: 220, unlockStars: 1,
    mass: 15, turnSpeed: 2.9, drag: 0.990,
    fuel: 0, thrust: 0, lift: 0, blastBonus: 22
  },
  {
    id: 'b1_nuke',
    code: 'b1',
    category: 'head',
    name: 'Thermonuclear Warhead',
    desc: 'Tactical nuke! Colossal mushroom blast, crater & huge radius.',
    w: 1, h: 2, cost: 650, unlockStars: 3,
    mass: 24, turnSpeed: 2.5, drag: 0.989,
    fuel: 0, thrust: 0, lift: 0, blastBonus: 180, isNuke: true
  },
  {
    id: 'b2_fuel',
    code: 'b2',
    category: 'fuel',
    name: 'Liquid Fuel Tank',
    desc: 'Main propellant tank. Bottom tanks fire thrusters.',
    w: 1, h: 2, cost: 120, unlockStars: 0,
    mass: 18, turnSpeed: 0, drag: 0.994,
    fuel: 130, thrust: 1450, burnRate: 11, lift: 0
  },
  {
    id: 'b2_mini',
    code: 'b2',
    category: 'fuel',
    name: 'Compact Tank',
    desc: 'Short 1x1 upper-stage fuel cell for nimble flight.',
    w: 1, h: 1, cost: 70, unlockStars: 0,
    mass: 10, turnSpeed: 0, drag: 0.994,
    fuel: 75, thrust: 1200, burnRate: 8, lift: 0
  },
  {
    id: 'b2_srb',
    code: 'b2',
    category: 'fuel',
    name: 'Solid Booster (SRB)',
    desc: 'High-thrust booster for rapid liftoff. Pair with Detach!',
    w: 1, h: 2, cost: 180, unlockStars: 1,
    mass: 22, turnSpeed: 0, drag: 0.991,
    fuel: 95, thrust: 2200, burnRate: 18, lift: 0
  },
  {
    id: 'b3_wing',
    code: 'b3',
    category: 'wing',
    name: 'Aero Wing',
    desc: 'Stabilizer fin. Boosts turn authority & control.',
    w: 1, h: 1, cost: 50, unlockStars: 0,
    mass: 4, turnSpeed: 0.95, drag: 0.995,
    fuel: 0, thrust: 0, lift: 45
  },
  {
    id: 'b4_sep',
    code: 'b4',
    category: 'separator',
    name: 'Stage Separator',
    desc: 'Decoupler! Press [E] in flight to detach spent stages.',
    w: 1, h: 1, cost: 80, unlockStars: 0,
    mass: 3, turnSpeed: 0, drag: 0.994,
    fuel: 0, thrust: 0, lift: 0
  },
  {
    id: 'b5_flare',
    code: 'b5',
    category: 'flare',
    name: 'Flare Dispenser',
    desc: 'Press [F] to drop thermal decoy flares that fool SAM missiles!',
    w: 1, h: 1, cost: 140, unlockStars: 0,
    mass: 5, turnSpeed: 0, drag: 0.994,
    fuel: 0, thrust: 0, lift: 0, flareCharges: 3
  }
];

export function getPartDef(id) {
  return PART_CATALOG.find(p => p.id === id) || PART_CATALOG[0];
}

// Selectable Launching Platforms with Costs & Unlocks
export const LAUNCHERS = [
  {
    id: 'pad',
    name: 'Vertical Launchpad',
    short: 'Pad',
    desc: 'Classic concrete pad with gantry tower. Pure vertical liftoff.',
    cost: 0, unlockStars: 0,
    canAim: false,
    defaultAngle: 0, minAngle: 0, maxAngle: 0,
    initialBoost: 0
  },
  {
    id: 'artillery',
    name: 'Mobile Artillery (MLRS)',
    short: 'Artillery',
    desc: 'Armored rocket truck with aimable rail [A/D] & +260 m/s launch kick!',
    cost: 160, unlockStars: 0,
    canAim: true,
    defaultAngle: -0.62, minAngle: -1.25, maxAngle: -0.08,
    initialBoost: 260
  },
  {
    id: 'silo',
    name: 'Underground Missile Silo',
    short: 'Silo',
    desc: 'Cold-launch nuclear bunker with +240 m/s pneumatic gas pop-out!',
    cost: 200, unlockStars: 2,
    canAim: false,
    defaultAngle: 0, minAngle: 0, maxAngle: 0,
    initialBoost: 240
  },
  {
    id: 'railgun',
    name: 'EM Railgun Catapult',
    short: 'Railgun',
    desc: 'Aimable electromagnetic launch rail [A/D] with +430 m/s slingshot!',
    cost: 320, unlockStars: 4,
    canAim: true,
    defaultAngle: -0.58, minAngle: -1.22, maxAngle: -0.10,
    initialBoost: 430
  }
];

export function getLauncherDef(id) {
  return LAUNCHERS.find(l => l.id === id) || LAUNCHERS[0];
}

export const PRESETS = {
  basic: [
    { partId: 'b2_fuel', gx: 0, gy: 0 },
    { partId: 'b2_fuel', gx: 0, gy: 2 },
    { partId: 'b1_std', gx: 0, gy: 4 },
    { partId: 'b3_wing', gx: -1, gy: 0, side: 'left' },
    { partId: 'b3_wing', gx: 1, gy: 0, side: 'right' }
  ],
  twoStage: [
    { partId: 'b2_srb', gx: 0, gy: 0 },
    { partId: 'b3_wing', gx: -1, gy: 0, side: 'left' },
    { partId: 'b3_wing', gx: 1, gy: 0, side: 'right' },
    { partId: 'b4_sep', gx: 0, gy: 2 },
    { partId: 'b2_fuel', gx: 0, gy: 3 },
    { partId: 'b5_flare', gx: 0, gy: 5 },
    { partId: 'b3_wing', gx: -1, gy: 3, side: 'left' },
    { partId: 'b3_wing', gx: 1, gy: 3, side: 'right' },
    { partId: 'b1_needle', gx: 0, gy: 6 }
  ],
  srbDetach: [
    { partId: 'b2_fuel', gx: 0, gy: 0 },
    { partId: 'b2_fuel', gx: 0, gy: 2 },
    { partId: 'b1_warhead', gx: 0, gy: 4 },
    { partId: 'b4_sep', gx: -1, gy: 1 },
    { partId: 'b4_sep', gx: 1, gy: 1 },
    { partId: 'b2_srb', gx: -2, gy: 0 },
    { partId: 'b2_srb', gx: 2, gy: 0 },
    { partId: 'b3_wing', gx: -3, gy: 0, side: 'left' },
    { partId: 'b3_wing', gx: 3, gy: 0, side: 'right' }
  ],
  nukeICBM: [
    { partId: 'b2_srb', gx: 0, gy: 0 },
    { partId: 'b3_wing', gx: -1, gy: 0, side: 'left' },
    { partId: 'b3_wing', gx: 1, gy: 0, side: 'right' },
    { partId: 'b4_sep', gx: 0, gy: 2 },
    { partId: 'b2_fuel', gx: 0, gy: 3 },
    { partId: 'b2_fuel', gx: 0, gy: 5 },
    { partId: 'b3_wing', gx: -1, gy: 3, side: 'left' },
    { partId: 'b3_wing', gx: 1, gy: 3, side: 'right' },
    { partId: 'b1_nuke', gx: 0, gy: 7 }
  ]
};

export const STAGES = [
  {
    id: 1,
    name: 'Sector Alpha: Command HQ',
    targetLabel: 'Command Building',
    desc: 'Fortified military HQ across rolling hills guarded by 3 air-defense units.',
    budget: 750,
    timeOfDay: 'day',
    targetDistance: 3200,
    targets: [{ type: 'building', x: 3200, yOffset: 0 }],
    defenderCount: 3,
    defenderFirerate: 3.1,
    missileSpeed: 215,
    wind: 0
  },
  {
    id: 2,
    name: 'Sector Bravo: Night Radar Raid',
    targetLabel: 'Radar Station',
    desc: 'Night infiltration! Evade searchlights, AA flak & SAMs to destroy the radar.',
    budget: 950,
    timeOfDay: 'night',
    targetDistance: 4600,
    targets: [{ type: 'radar', x: 4600, yOffset: 0 }],
    defenderCount: 5,
    defenderFirerate: 2.5,
    missileSpeed: 245,
    wind: -18
  },
  {
    id: 3,
    name: 'Sector Charlie: Orbital Satellite',
    targetLabel: 'Orbital Satellite',
    desc: 'Target orbits high in the stratosphere! Use multi-stage Detach & Flares.',
    budget: 1200,
    timeOfDay: 'day',
    targetDistance: 5600,
    targets: [{ type: 'satellite', x: 5600, yOffset: 1350 }],
    defenderCount: 6,
    defenderFirerate: 2.2,
    missileSpeed: 260,
    wind: 22
  },
  {
    id: 4,
    name: 'Sector Delta: Twin Facility Strike',
    targetLabel: '2x Base Targets',
    desc: 'Multi-Target Night Op! Destroy BOTH the Command HQ & Reactor Core (tip: Detach or Nuke!).',
    budget: 1650,
    timeOfDay: 'night',
    targetDistance: 6400,
    targets: [
      { type: 'building', x: 5900, yOffset: 0 },
      { type: 'reactor', x: 6550, yOffset: 0 }
    ],
    defenderCount: 7,
    defenderFirerate: 2.0,
    missileSpeed: 270,
    wind: -24
  },
  {
    id: 5,
    name: 'Sector Sigma: Armored Convoy',
    targetLabel: '2x Moving Command Tanks',
    desc: 'Moving armored convoy! Intercept BOTH patrolling Command Tanks across the valley.',
    budget: 1450,
    timeOfDay: 'day',
    targetDistance: 5200,
    targets: [
      { type: 'convoy', x: 4200, minX: 3600, maxX: 4850 },
      { type: 'convoy', x: 5100, minX: 4550, maxX: 5750 }
    ],
    defenderCount: 5,
    defenderFirerate: 2.3,
    missileSpeed: 255,
    wind: 16
  },
  {
    id: 6,
    name: 'Sector Omega: Fortress Core',
    targetLabel: 'Nuclear Reactor',
    desc: 'Final 7.5km deep-strike mission defended by 8 heavy SAM & AA batteries.',
    budget: 2000,
    timeOfDay: 'day',
    targetDistance: 7500,
    targets: [{ type: 'reactor', x: 7500, yOffset: 0 }],
    defenderCount: 8,
    defenderFirerate: 1.85,
    missileSpeed: 285,
    wind: 30
  }
];
