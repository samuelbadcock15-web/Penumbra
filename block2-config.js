window.GTA7 = window.GTA7 || {};

GTA7.Block2 = {
  BORDER_X: -380,
  MONORAIL_Y: 26,
  BOUNDS: {
    minX: -3400,
    maxX: -460,
    minZ: -1400,
    maxZ: 1400
  },

  // 10x scale road grid for New Leonida County
  roadX: [-3200, -2600, -2000, -1400, -800],
  roadZ: [-1200, -600, 0, 600, 1200],

  jurisdiction: {
    lspdStars: 0,
    ncpdStars: 0
  },

  // Elevated Monorail loop at y = 26 so it clears all buildings
  monorailRoute: [
    { x: -3200, z: -1200 },
    { x: -800, z: -1200 },
    { x: -800, z: 1200 },
    { x: -3200, z: 1200 }
  ],

  metroBusRoute: [
    { x: -2606.5, z: -606.5 },
    { x: -806.5, z: -606.5 },
    { x: -806.5, z: 606.5 },
    { x: -2606.5, z: 606.5 }
  ],

  buildings: [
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
    // Positioned safely off the z = -600 and x = -800 roads (canopy is at z - 36 = -566)
    {
      name: 'RON OIL MEGA GAS & REPAIR',
      x: -735,
      z: -530,
      w: 44,
      h: 16,
      d: 36,
      color: '#7f1d1d',
      sky: false,
      neon: 0xfacc15,
      interiorType: 'gas',
      modal: 'gas'
    },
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

  syncJurisdiction(player) {
    const p = player || GTA7.playerState;
    if (!p) return;
    const inBlock2 = p.x <= this.BORDER_X;
    const getWanted = () => (typeof p.wantedLevel === 'number' ? p.wantedLevel : (p.wanted || 0));
    const setWanted = (val) => {
      if (typeof p.wantedLevel === 'number') p.wantedLevel = val;
      if (typeof p.wanted === 'number') p.wanted = val;
      if (typeof GTA7.updateWantedHUD === 'function') GTA7.updateWantedHUD();
    };

    if (this._wasInBlock2 === undefined) {
      this._wasInBlock2 = inBlock2;
      return;
    }

    if (inBlock2 !== this._wasInBlock2) {
      if (inBlock2) {
        this.jurisdiction.lspdStars = getWanted();
        setWanted(this.jurisdiction.lspdStars >= 4 ? 2 : this.jurisdiction.ncpdStars);
      } else {
        this.jurisdiction.ncpdStars = getWanted();
        setWanted(this.jurisdiction.ncpdStars >= 4 ? 2 : this.jurisdiction.lspdStars);
      }
      this._wasInBlock2 = inBlock2;
    } else {
      if (inBlock2) this.jurisdiction.ncpdStars = getWanted();
      else this.jurisdiction.lspdStars = getWanted();
    }
  }
};
