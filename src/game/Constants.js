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

// SFS-style modular part catalog
export const PART_CATALOG = [
  {
    id: 'b1_std',
    code: 'b1',
    category: 'head',
    name: 'Head of Control',
    desc: 'Balanced guidance nose cone. Required to pilot.',
    w: 1, h: 2,
    mass: 10, turnSpeed: 3.4, drag: 0.992,
    fuel: 0, thrust: 0, lift: 0
  },
  {
    id: 'b1_needle',
    code: 'b1',
    category: 'head',
    name: 'Aero Spear Head',
    desc: 'Low-drag needle nose for high speed & agile turns.',
    w: 1, h: 2,
    mass: 8, turnSpeed: 4.2, drag: 0.996,
    fuel: 0, thrust: 0, lift: 0
  },
  {
    id: 'b1_warhead',
    code: 'b1',
    category: 'head',
    name: 'Heavy Warhead',
    desc: 'Explosive payload nose with larger impact radius.',
    w: 1, h: 2,
    mass: 15, turnSpeed: 2.9, drag: 0.990,
    fuel: 0, thrust: 0, lift: 0, blastBonus: 18
  },
  {
    id: 'b1_nuke',
    code: 'b1',
    category: 'head',
    name: 'Thermonuclear Warhead',
    desc: 'Tactical nuke! Massive mushroom blast, crater & huge radius.',
    w: 1, h: 2,
    mass: 24, turnSpeed: 2.5, drag: 0.989,
    fuel: 0, thrust: 0, lift: 0, blastBonus: 180, isNuke: true
  },
  {
    id: 'b2_fuel',
    code: 'b2',
    category: 'fuel',
    name: 'Liquid Fuel Tank',
    desc: 'Main propellant tank. Bottom tanks fire thrusters.',
    w: 1, h: 2,
    mass: 18, turnSpeed: 0, drag: 0.994,
    fuel: 130, thrust: 1450, burnRate: 11, lift: 0
  },
  {
    id: 'b2_mini',
    code: 'b2',
    category: 'fuel',
    name: 'Compact Tank',
    desc: 'Short 1x1 upper-stage fuel cell for nimble flight.',
    w: 1, h: 1,
    mass: 10, turnSpeed: 0, drag: 0.994,
    fuel: 75, thrust: 1200, burnRate: 8, lift: 0
  },
  {
    id: 'b2_srb',
    code: 'b2',
    category: 'fuel',
    name: 'Solid Booster (SRB)',
    desc: 'High-thrust booster for rapid liftoff. Pair with Detach!',
    w: 1, h: 2,
    mass: 22, turnSpeed: 0, drag: 0.991,
    fuel: 95, thrust: 2200, burnRate: 18, lift: 0
  },
  {
    id: 'b3_wing',
    code: 'b3',
    category: 'wing',
    name: 'Aero Wing',
    desc: 'Stabilizer fin. Boosts turn authority & control.',
    w: 1, h: 1,
    mass: 4, turnSpeed: 0.95, drag: 0.995,
    fuel: 0, thrust: 0, lift: 45
  },
  {
    id: 'b4_sep',
    code: 'b4',
    category: 'separator',
    name: 'Stage Separator',
    desc: 'Decoupler! Press [E] in flight to detach spent stages.',
    w: 1, h: 1,
    mass: 3, turnSpeed: 0, drag: 0.994,
    fuel: 0, thrust: 0, lift: 0
  }
];

export function getPartDef(id) {
  return PART_CATALOG.find(p => p.id === id) || PART_CATALOG[0];
}

// Presets showcasing single-stage, 2-stage vertical detach, and radial SRB detach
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
    { partId: 'b3_wing', gx: -1, gy: 3, side: 'left' },
    { partId: 'b3_wing', gx: 1, gy: 3, side: 'right' },
    { partId: 'b1_needle', gx: 0, gy: 5 }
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
    targetType: 'building',
    targetLabel: 'Command Building',
    desc: 'Fortified military HQ across rolling hills guarded by 3 SAM batteries.',
    targetDistance: 3200,
    targetY: 0,
    defenderCount: 3,
    defenderFirerate: 3.0,
    missileSpeed: 215,
    wind: 0
  },
  {
    id: 2,
    name: 'Sector Bravo: Solar Radar Array',
    targetType: 'radar',
    targetLabel: 'Radar Station',
    desc: 'Long-range ridge assault through 5 surface-to-air defense batteries.',
    targetDistance: 4800,
    targetY: 0,
    defenderCount: 5,
    defenderFirerate: 2.5,
    missileSpeed: 245,
    wind: -18
  },
  {
    id: 3,
    name: 'Sector Charlie: Orbital Satellite',
    targetType: 'satellite',
    targetLabel: 'Orbital Satellite',
    desc: 'Target orbits high in the stratosphere! Use multi-stage Detach to climb.',
    targetDistance: 5800,
    targetY: 1350,
    defenderCount: 6,
    defenderFirerate: 2.2,
    missileSpeed: 260,
    wind: 22
  },
  {
    id: 4,
    name: 'Sector Delta: Reactor Core',
    targetType: 'reactor',
    targetLabel: 'Nuclear Reactor',
    desc: 'Deep-strike mission across 7.5km defended by 8 SAM batteries.',
    targetDistance: 7500,
    targetY: 0,
    defenderCount: 8,
    defenderFirerate: 1.9,
    missileSpeed: 280,
    wind: -28
  }
];
