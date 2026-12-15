window.GTA7 = window.GTA7 || {};

GTA7.Block3 = {
  // Border separating Block 2 (New Leonida) and Block 3 (Apex Coast & Backcountry) at x = -3420
  BORDER_X: -3420,
  COAST_X: -5750, // West of x = -5750 is open sea & coastal bay
  BOUNDS: {
    minX: -6600,
    maxX: -3450,
    minZ: -2400,
    maxZ: 2400
  },

  // Paved coastal/county highways + off-road dirt trail network
  roadX: [-5400, -4600, -3800],
  roadZ: [-1600, -400, 800, 1800],
  dirtTrails: [
    // Dune & beach off-road loop
    { x: -5620, z: -1800 },
    { x: -5580, z: -400 },
    { x: -5640, z: 900 },
    { x: -5200, z: 1500 },
    // Swamp & marsh backcountry trail
    { x: -4900, z: -1950 },
    { x: -4750, z: -900 },
    { x: -4350, z: -1150 },
    { x: -4150, z: 250 },
    // Farmland perimeter dirt track
    { x: -3650, z: -1750 },
    { x: -3620, z: -200 },
    { x: -3950, z: 1350 },
    { x: -4700, z: 2050 }
  ],

  // Sand dune zones (for quadbike off-roading)
  duneZones: [
    { x: -5600, z: -1200, r: 260 },
    { x: -5560, z: 250, r: 280 },
    { x: -5450, z: 1350, r: 240 }
  ],

  // Marsh & swamp zones
  swampZones: [
    { x: -4850, z: -1350, r: 320 },
    { x: -4250, z: -850, r: 290 },
    { x: -4450, z: 1450, r: 300 }
  ],

  // Farmland zones
  farmZones: [
    { x: -3850, z: -1450, w: 460, d: 420 },
    { x: -3850, z: 350, w: 480, d: 440 }
  ],

  // Coastal & bay boat patrol waypoints
  boatRoute: [
    { x: -5950, z: -1900 },
    { x: -6150, z: -600 },
    { x: -6050, z: 700 },
    { x: -5900, z: 1950 },
    { x: -5820, z: 400 },
    { x: -5850, z: -1100 }
  ],

  // Landmarks, Bank, Marina, Farms & Safehouses (all clear of roadX/roadZ lanes)
  buildings: [
    {
      name: 'FIRST APEX RESERVE BANK & VAULT',
      x: -4510,
      z: -320,
      w: 96,
      h: 68,
      d: 88,
      color: '#1e293b',
      sky: true,
      neon: 0xfacc15,
      interiorType: 'bank',
      modal: 'bank'
    },
    {
      name: 'SUNSET MARINA & BOAT DOCKS',
      x: -5680,
      z: -300,
      w: 84,
      h: 28,
      d: 110,
      color: '#0f766e',
      sky: false,
      neon: 0x38bdf8,
      interiorType: 'marina'
    },
    {
      name: 'DUNE RUNNER QUAD OUTPOST',
      x: -5320,
      z: 720,
      w: 64,
      h: 22,
      d: 58,
      color: '#7c2d12',
      sky: false,
      neon: 0xf97316,
      interiorType: 'customs',
      modal: 'customs',
      requiresVehicle: true
    },
    {
      name: 'HEARTLAND GRAIN BARN & SILOS',
      x: -3680,
      z: -1480,
      w: 90,
      h: 42,
      d: 76,
      color: '#991b1b',
      sky: false,
      neon: 0xfacc15,
      interiorType: 'farm'
    },
    {
      name: 'BAYOU AIRBOAT & MARSH SHACK',
      x: -4710,
      z: -1480,
      w: 58,
      h: 20,
      d: 54,
      color: '#365314',
      sky: false,
      neon: 0x4ade80,
      interiorType: 'swamp'
    },
    {
      name: 'COASTAL GUARD ARMORY',
      x: -4515,
      z: 720,
      w: 68,
      h: 26,
      d: 62,
      color: '#27272a',
      sky: false,
      neon: 0xef4444,
      interiorType: 'gunstore',
      modal: 'gunstore'
    },
    {
      name: 'SURF & SWAMP GENERAL STORE',
      x: -4515,
      z: 1715,
      w: 62,
      h: 22,
      d: 56,
      color: '#064e3b',
      sky: false,
      neon: 0x34d399,
      interiorType: 'shop',
      modal: 'shop'
    },
    {
      name: 'SAFEHOUSE #701 (DRIFTWOOD CABIN)',
      x: -5315,
      z: -1515,
      w: 58,
      h: 24,
      d: 52,
      color: '#78350f',
      sky: false,
      neon: 0x4ade80,
      interiorType: 'house',
      modal: 'house'
    },
    {
      name: 'SAFEHOUSE #702 (FARMSTEAD VILLA)',
      x: -3710,
      z: 720,
      w: 64,
      h: 26,
      d: 58,
      color: '#1e3a8a',
      sky: false,
      neon: 0x4ade80,
      interiorType: 'house',
      modal: 'house'
    }
  ],

  getDistrictName(x, z) {
    if (x > this.BORDER_X) return null;
    if (x < this.COAST_X - 60) return 'APEX OPEN OCEAN & BAY';
    if (x < this.COAST_X + 260) return 'GOLDEN DUNES & COASTLINE';
    if (z < -950 && x < -4500) return 'BLACKWATER MARSH & SWAMPS';
    if (x > -4250) return 'SUNRISE FARMLANDS & DIRT TRAILS';
    return 'APEX COASTAL & BANK DISTRICT';
  }
};
