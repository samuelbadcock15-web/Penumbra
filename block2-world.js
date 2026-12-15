window.GTA7 = window.GTA7 || {};

GTA7.initBlock2World = function (scene) {
  const S = GTA7.State;
  const B2 = GTA7.Block2;
  if (!B2) return;

  // Ground slab covering New Leonida County (X: [-3420 .. -380], Z: [-2400 .. 2400])
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a2f,
    roughness: 0.92,
    metalness: 0.05
  });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(3040, 2, 4800), groundMat);
  ground.position.set(-1900, -1, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85
  });

  // North-South highways across Block 2
  B2.roadX.forEach((rx) => {
    const roadNS = new THREE.Mesh(new THREE.BoxGeometry(22, 0.25, 4800), roadMat);
    roadNS.position.set(rx, 0.12, 0);
    roadNS.receiveShadow = true;
    scene.add(roadNS);
  });

  // East-West highways across Block 2
  B2.roadZ.forEach((rz) => {
    const roadEW = new THREE.Mesh(new THREE.BoxGeometry(3040, 0.25, 22), roadMat);
    roadEW.position.set(-1900, 0.12, rz);
    roadEW.receiveShadow = true;
    scene.add(roadEW);
  });

  // Landmark buildings & interactive spots
  const bldgConfigs = [
    { name: 'LEONIDA METRO BANK', modal: 'bank', x: -1100, z: -300, w: 36, h: 34, d: 30, wall: 0x334155, trim: 0xfacc15, radius: 14, requiresVehicle: false },
    { name: 'LEONIDA 24/7 SUPERMARKET', modal: 'shop', x: -800, z: 300, w: 32, h: 16, d: 26, wall: 0x065f46, trim: 0x34d399, radius: 14, requiresVehicle: false },
    { name: 'CANYON AMMU-NATION', modal: 'gunstore', x: -1400, z: 600, w: 28, h: 18, d: 24, wall: 0x7f1d1d, trim: 0xf87171, radius: 14, requiresVehicle: false },
    { name: 'PINE RIDGE SAFEHOUSE', modal: 'house', x: -2000, z: -600, w: 30, h: 20, d: 28, wall: 0x312e81, trim: 0x4ade80, radius: 14, requiresVehicle: false },
    { name: 'HIGHLANDS PAY N SPRAY', modal: 'customs', x: -2600, z: 0, w: 34, h: 15, d: 28, wall: 0x1e293b, trim: 0xfacc15, radius: 16, requiresVehicle: true }
  ];

  bldgConfigs.forEach((cfg) => {
    const mesh = GTA7.Block2Models.createLeonidaBuildingMesh(cfg.w, cfg.h, cfg.d, cfg.wall, cfg.trim);
    mesh.position.set(cfg.x, 0, cfg.z);
    scene.add(mesh);

    S.colliders.push({
      x: cfg.x,
      z: cfg.z,
      halfW: cfg.w / 2,
      halfD: cfg.d / 2
    });

    S.roofs.push({
      x: cfg.x,
      z: cfg.z,
      halfW: cfg.w / 2,
      halfD: cfg.d / 2,
      topY: cfg.h
    });

    S.interactiveSpots.push({
      name: cfg.name,
      modal: cfg.modal,
      x: cfg.x,
      z: cfg.z + cfg.d / 2 + 4,
      radius: cfg.radius,
      requiresVehicle: cfg.requiresVehicle
    });
  });

  // Additional county town blocks
  const countyBlocks = [
    { x: -1100, z: 300, w: 40, h: 28, d: 34, wall: 0x475569, trim: 0x94a3b8 },
    { x: -1700, z: -300, w: 44, h: 24, d: 36, wall: 0x3b0764, trim: 0xc084fc },
    { x: -2300, z: 300, w: 38, h: 22, d: 32, wall: 0x78350f, trim: 0xfbbf24 },
    { x: -2900, z: -900, w: 42, h: 26, d: 36, wall: 0x1e3a8a, trim: 0x60a5fa }
  ];

  countyBlocks.forEach((b) => {
    const mesh = GTA7.Block2Models.createLeonidaBuildingMesh(b.w, b.h, b.d, b.wall, b.trim);
    mesh.position.set(b.x, 0, b.z);
    scene.add(mesh);

    S.colliders.push({
      x: b.x,
      z: b.z,
      halfW: b.w / 2,
      halfD: b.d / 2
    });

    S.roofs.push({
      x: b.x,
      z: b.z,
      halfW: b.w / 2,
      halfD: b.d / 2,
      topY: b.h
    });
  });

  // Pine trees scattered across Redwood Pines, Palomino Ridge & Highlands
  if (GTA7.Block2Models && typeof GTA7.Block2Models.createPineTreeMesh === 'function') {
    for (let i = 0; i < 48; i++) {
      const tx = -1750 - (i % 8) * 195 + ((i * 37) % 50) - 25;
      const tz = -2100 + Math.floor(i / 8) * 700 + ((i * 53) % 80) - 40;

      // Avoid placing trees directly on roads
      const nearRoadX = B2.roadX.some((rx) => Math.abs(tx - rx) < 22);
      const nearRoadZ = B2.roadZ.some((rz) => Math.abs(tz - rz) < 22);
      if (nearRoadX || nearRoadZ) continue;

      const scale = 0.85 + (i % 4) * 0.18;
      const tree = GTA7.Block2Models.createPineTreeMesh(scale);
      tree.position.set(tx, 0, tz);
      scene.add(tree);

      S.colliders.push({
        x: tx,
        z: tz,
        halfW: 1.4 * scale,
        halfD: 1.4 * scale
      });
    }
  }
};
