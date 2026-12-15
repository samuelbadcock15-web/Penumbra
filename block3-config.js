window.GTA7 = window.GTA7 || {};

GTA7.Block3 = {
  // Block 3 spans X from -6620 to -3420 and Z from -2400 to 2400 (Apex Coast & Bay)
  COAST_X: -5795,
  roadX: [-5400, -4600, -3800],
  roadZ: [-1600, -400, 800, 1800],

  districts: [
    { name: 'APEX BAY & DEEP WATER', minX: -6620, maxX: -5795, minZ: -2400, maxZ: 2400 },
    { name: 'APEX BOARDWALK & MARINA', minX: -5795, maxX: -4600, minZ: -1200, maxZ: 1400 },
    { name: 'NORTH CLIFFSIDE COVE', minX: -5795, maxX: -4200, minZ: -2400, maxZ: -1200 },
    { name: 'SOUTH HARBOR DOCKS', minX: -5795, maxX: -4200, minZ: 1400, maxZ: 2400 },
    { name: 'COASTAL RIDGE & INLAND', minX: -4600, maxX: -3420, minZ: -2400, maxZ: 2400 }
  ],

  landmarks: [
    { name: 'APEX MARINA SAFEHOUSE', modal: 'house', x: -5400, z: -400, radius: 14, requiresVehicle: false },
    { name: 'HARBOR 24/7 MARKET', modal: 'shop', x: -4600, z: 800, radius: 14, requiresVehicle: false },
    { name: 'COASTAL AMMU-NATION', modal: 'gunstore', x: -3800, z: -400, radius: 14, requiresVehicle: false },
    { name: 'BOARDWALK PAY N SPRAY', modal: 'customs', x: -5400, z: 800, radius: 16, requiresVehicle: true }
  ],

  boatSpawns: [
    { name: 'Apex Speedboat #1', x: -5920, z: -400, yaw: Math.PI / 2 },
    { name: 'Apex Speedboat #2', x: -5950, z: 600, yaw: Math.PI / 2 },
    { name: 'Harbor Patrol Boat', x: -5890, z: 1450, yaw: Math.PI / 2 }
  ]
};
