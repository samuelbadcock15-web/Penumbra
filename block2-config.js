window.GTA7 = window.GTA7 || {};

GTA7.Block2 = {
  // County line sits along the Golden Bay Bridge at x = -380
  BORDER_X: -380,
  BOUNDS: {
    minX: -3400,
    maxX: -460,
    minZ: -1400,
    maxZ: 1400
  },

  // 10x scale road grid for New Leonida County
  roadX: [-3200, -2600, -2000, -1400, -800],
  roadZ: [-1200, -600, 0, 600, 1200],

  // Separate jurisdiction wanted tracking
  jurisdiction: {
    lspdStars: 0, // Block 1 (Vice-Neo)
    ncpdStars: 0  // Block 2 (New Leonida County)
  },

  // Elevated Monorail loop around New Leonida
  monorailRoute: [
    { x: -3200, z: -1200 },
    { x: -800, z: -1200 },
    { x: -800, z: 1200 },
    { x: -3200, z: 1200 }
  ],

  // County Metro Coach route
  metroBusRoute: [
    { x: -2606.5, z: -606.5 },
    { x: -806.5, z: -606.5 },
    { x: -806.5, z: 606.5 },
    { x: -2606.5, z: 606.5 }
  ],

  // Landmarks & Walk-in / Interactive Venues
  buildings: [
    // Croft-Style Luxury Mansion Estate (North-West Hills)
    {
      name: 'CROFT MANOR ESTATE (SAFEHOUSE #401)',
      x: -2900,
      z: -950,
      w: 140,
      h: 34,
      d: 110,
      color: '#d6d3d1',
      sky: false,
      neon: 0xfacc15,
      interiorType: 'mansion',
      modal: 'house'
    },
    // The Royal Mirage Mega-Casino
    {
      name: 'THE ROYAL MIRAGE CASINO & RESORT',
      x: -1700,
      z: -300,
      w: 130,
      h: 95,
      d: 120,
      color: '#4c0519',
      sky: true,
      neon: 0xf43f5e,
      interiorType: 'casino',
      modal: 'casino'
    },
    // Iron Temple Pro Gym
    {
      name: 'IRON TEMPLE PRO GYM',
      x: -1100,
      z: 300,
      w: 68,
      h: 26,
      d: 62,
      color: '#1e293b',
      sky: false,
      neon: 0x38bdf8,
      interiorType: 'gym',
      modal: 'gym'
    },
    // Ron Oil Gas Station & Highway Diner
    {
      name: 'RON OIL MEGA GAS & REPAIR',
      x: -800,
      z: -240,
      w: 54,
      h: 18,
      d: 48,
      color: '#7f1d1d',
      sky: false,
      neon: 0xfacc15,
      interiorType: 'gas',
      modal: 'gas'
    },
    // New Leonida County Sheriff HQ
    {
      name: 'NCPD COUNTY SHERIFF HQ',
      x: -1700,
      z: 300,
      w: 84,
      h: 42,
      d: 76,
      color: '#064e3b',
      sky: false,
      neon: 0x34d399,
      interiorType: 'office'
    },
    // Westside Ammu-Nation Superstore
    {
      name: 'AMMU-NATION WESTSIDE DEPOT',
      x: -2300,
      z: 300,
      w: 62,
      h: 24,
      d: 56,
      color: '#3f3f46',
      sky: false,
      neon: 0xf97316,
      interiorType: 'gunstore',
      modal: 'gunstore'
    },
    // Westside Customs & Off-Road Tuning
    {
      name: 'OUTLAW CUSTOMS & LIFT KITS',
      x: -1100,
      z: -900,
      w: 58,
      h: 22,
      d: 54,
      color: '#422006',
      sky: false,
      neon: 0xfacc15,
      interiorType: 'customs',
      modal: 'customs',
      requiresVehicle: true
    },
    // New Leonida Skyline Towers & Industrial Warehouses
    {
      name: 'LEONIDA FINANCIAL CENTER',
      x: -1700,
      z: -900,
      w: 82,
      h: 220,
      d: 82,
      color: '#0f172a',
      sky: true,
      neon: 0x2dd4bf,
      interiorType: 'office'
    },
    {
      name: 'EMERALD BAY HOTEL',
      x: -2300,
      z: -300,
      w: 76,
      h: 165,
      d: 76,
      color: '#1e1b4b',
      sky: true,
      neon: 0xc084fc,
      interiorType: 'office'
    },
    {
      name: 'PORT LEONIDA FREIGHT HUB',
      x: -2900,
      z: 300,
      w: 110,
      h: 36,
      d: 95,
      color: '#334155',
      sky: false,
      neon: 0x38bdf8,
      interiorType: 'office'
    },
    {
      name: 'SAFEHOUSE #402 (SUNSET VILLA)',
      x: -2900,
      z: 900,
      w: 56,
      h: 24,
      d: 52,
      color: '#78350f',
      sky: false,
      neon: 0x4ade80,
      interiorType: 'house',
      modal: 'house'
    }
  ],

  getDistrictName(x, z) {
    if (x > this.BORDER_X) return null;
    if (x < -2550 && z < -600) return 'CROFT HILLS ESTATES (NCPD)';
    if (x < -2550 && z > 0) return 'PORT LEONIDA HARBOR (NCPD)';
    if (z < -600) return 'NORTH LEONIDA HEIGHTS (NCPD)';
    if (Math.abs(z) <= 600 && x > -2100 && x < -1200) return 'ROYAL MIRAGE STRIP (NCPD)';
    return 'NEW LEONIDA COUNTY (NCPD)';
  },

  // Sync jurisdiction wanted stars when crossing the Golden Bay Bridge
  syncJurisdiction(player) {
    if (!player) return;
    const inBlock2 = player.x <= this.BORDER_X;

    if (this._wasInBlock2 === undefined) {
      this._wasInBlock2 = inBlock2;
      return;
    }

    if (inBlock2 !== this._wasInBlock2) {
      if (inBlock2) {
        // Crossed from Vice-Neo (LSPD) into New Leonida (NCPD)
        this.jurisdiction.lspdStars = player.wantedLevel;
        // High-level 4+ star federal heat carries 2 stars across county lines; lower heat stays behind!
        player.wantedLevel = this.jurisdiction.lspdStars >= 4 ? 2 : this.jurisdiction.ncpdStars;
      } else {
        // Crossed back from New Leonida (NCPD) into Vice-Neo (LSPD)
        this.jurisdiction.ncpdStars = player.wantedLevel;
        player.wantedLevel = this.jurisdiction.ncpdStars >= 4 ? 2 : this.jurisdiction.lspdStars;
      }
      this._wasInBlock2 = inBlock2;
    } else {
      if (inBlock2) this.jurisdiction.ncpdStars = player.wantedLevel;
      else this.jurisdiction.lspdStars = player.wantedLevel;
    }
  }
};
