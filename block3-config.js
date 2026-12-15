window.GTA7 = window.GTA7 || {};

GTA7.Block3 = {
  // Border separating Block 2 (New Leonida) and Block 3 (Apex Bay) at x = -3420
  BORDER_X: -3420,
  SKYWAY_Y: 34,
  BOUNDS: {
    minX: -6600,
    maxX: -3450,
    minZ: -2400,
    maxZ: 2400
  },

  // 2x-spaced road grid for Apex Bay Sector
  roadX: [-6200, -5400, -4600, -3800],
  roadZ: [-2000, -1000, 0, 1000, 2000],

  // Elevated Skyway Express loop around Apex Bay
  skywayRoute: [
    { x: -6200, z: -2000 },
    { x: -3800, z: -2000 },
    { x: -3800, z: 2000 },
    { x: -6200, z: 2000 }
  ],

  // Apex Bay Inter-District Shuttle route
  shuttleRoute: [
    { x: -5406.5, z: -1006.5 },
    { x: -3806.5, z: -1006.5 },
    { x: -3806.5, z: 1006.5 },
    { x: -5406.5, z: 1006.5 }
  ],

  // Double-detailed landmarks, venues & safehouses
  buildings: [
    {
      name: 'APEX FEDERAL CITADEL HQ',
      x: -5000,
      z: 0,
      w: 150,
      h: 260,
      d: 150,
      color: '#1e1b4b',
      sky: true,
      neon: 0x38bdf8,
      interiorType: 'office'
    },
    {
      name: 'TITAN ORBITAL LAUNCH & CARGO DOCK',
      x: -5800,
      z: -1500,
      w: 170,
      h: 72,
      d: 160,
      color: '#0f172a',
      sky: true,
      neon: 0xf97316,
      interiorType: 'office'
    },
    {
      name: 'APEX GRAND ARENA & SPEEDWAY',
      x: -4200,
      z: -1500,
      w: 180,
      h: 58,
      d: 165,
      color: '#31102f',
      sky: true,
      neon: 0xff2a85,
      interiorType: 'office'
    },
    {
      name: 'LIGHTHOUSE CLIFF RESORT & SPA',
      x: -5800,
      z: 1500,
      w: 130,
      h: 88,
      d: 120,
      color: '#134e4a',
      sky: true,
      neon: 0x2dd4bf,
      interiorType: 'house',
      modal: 'house'
    },
    {
      name: 'APEX TACTICAL ARMORY & RANGE',
      x: -4200,
      z: 500,
      w: 84,
      h: 32,
      d: 78,
      color: '#27272a',
      sky: false,
      neon: 0xef4444,
      interiorType: 'gunstore',
      modal: 'gunstore'
    },
    {
      name: 'APEX MOTORSPORTS TUNING LAB',
      x: -4200,
      z: -500,
      w: 82,
      h: 28,
      d: 74,
      color: '#172554',
      sky: false,
      neon: 0xfacc15,
      interiorType: 'customs',
      modal: 'customs',
      requiresVehicle: true
    },
    {
      name: 'APEX LUXURY ATELIER & STYLIST',
      x: -5000,
      z: -1500,
      w: 78,
      h: 34,
      d: 72,
      color: '#4a044e',
      sky: false,
      neon: 0xe879f9,
      interiorType: 'style',
      modal: 'style'
    },
    {
      name: 'APEX 24/7 HYPERMARKET',
      x: -5000,
      z: 1500,
      w: 76,
      h: 26,
      d: 68,
      color: '#064e3b',
      sky: false,
      neon: 0x34d399,
      interiorType: 'shop',
      modal: 'shop'
    },
    {
      name: 'SAFEHOUSE #601 (APEX SKY PENTHOUSE)',
      x: -4200,
      z: 1500,
      w: 72,
      h: 46,
      d: 66,
      color: '#1e293b',
      sky: false,
      neon: 0x4ade80,
      interiorType: 'house',
      modal: 'house'
    },
    {
      name: 'SAFEHOUSE #602 (HARBOR BASTION)',
      x: -5800,
      z: 500,
      w: 74,
      h: 36,
      d: 68,
      color: '#451a03',
      sky: false,
      neon: 0x4ade80,
      interiorType: 'house',
      modal: 'house'
    },
    {
      name: 'NORTH FOUNDRY REFINERY #1',
      x: -5800,
      z: -500,
      w: 110,
      h: 64,
      d: 96,
      color: '#334155',
      sky: false,
      neon: 0xf59e0b,
      interiorType: 'office'
    },
    {
      name: 'SOUTH LOGISTICS TOWER #2',
      x: -5000,
      z: -500,
      w: 96,
      h: 190,
      d: 96,
      color: '#0f172a',
      sky: true,
      neon: 0x60a5fa,
      interiorType: 'office'
    },
    {
      name: 'EAST GATE CUSTOMS HUB',
      x: -4200,
      z: 0,
      w: 90,
      h: 52,
      d: 86,
      color: '#1e293b',
      sky: false,
      neon: 0x38bdf8,
      interiorType: 'office'
    },
    {
      name: 'WEST COAST OBSERVATORY',
      x: -5800,
      z: 0,
      w: 100,
      h: 95,
      d: 100,
      color: '#1e1b4b',
      sky: true,
      neon: 0xc084fc,
      interiorType: 'office'
    }
  ],

  getDistrictName(x, z) {
    if (x > this.BORDER_X) return null;
    if (z < -1200) return 'APEX NORTHERN SPEEDWAY & ORBITAL DOCKS';
    if (z > 1200) return 'APEX SOUTHERN CLIFFS & RESORT';
    if (x < -5400) return 'APEX WEST HARBOR & REFINERY';
    if (x > -4500) return 'APEX EAST GATE & MOTORSPORTS';
    return 'APEX FEDERAL CITADEL SECTOR';
  }
};
