window.GTA7 = window.GTA7 || {};

GTA7.Block2 = {
  // Block 2 spans X from -3420 to -380 and Z from -2400 to 2400 (New Leonida County)
  roadX: [-3200, -2600, -2000, -1400, -800],
  roadZ: [-1200, -600, 0, 600, 1200],

  districts: [
    { name: 'LEONIDA PLAZA & METRO', minX: -1700, maxX: -380, minZ: -900, maxZ: 900 },
    { name: 'REDWOOD PINES & FOOTHILLS', minX: -2600, maxX: -1700, minZ: -2400, maxZ: 0 },
    { name: 'PALOMINO RIDGE & CANYON', minX: -2600, maxX: -1700, minZ: 0, maxZ: 2400 },
    { name: 'NORTH LEONIDA HIGHLANDS', minX: -3420, maxX: -2600, minZ: -2400, maxZ: 0 },
    { name: 'SOUTH LEONIDA OUTLANDS', minX: -3420, maxX: -2600, minZ: 0, maxZ: 2400 }
  ],

  landmarks: [
    { name: 'LEONIDA METRO BANK', modal: 'bank', x: -1100, z: -300, radius: 14, requiresVehicle: false },
    { name: 'LEONIDA 24/7 SUPERMARKET', modal: 'shop', x: -800, z: 300, radius: 14, requiresVehicle: false },
    { name: 'CANYON AMMU-NATION', modal: 'gunstore', x: -1400, z: 600, radius: 14, requiresVehicle: false },
    { name: 'PINE RIDGE SAFEHOUSE', modal: 'house', x: -2000, z: -600, radius: 14, requiresVehicle: false },
    { name: 'HIGHLANDS PAY N SPRAY', modal: 'customs', x: -2600, z: 0, radius: 16, requiresVehicle: true }
  ],

  metroBusRoute: [
    { x: -800, z: -1200 },
    { x: -800, z: 1200 },
    { x: -2000, z: 1200 },
    { x: -2000, z: -1200 },
    { x: -1400, z: -1200 },
    { x: -1400, z: 1200 }
  ]
};
