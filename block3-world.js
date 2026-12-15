window.GTA7 = window.GTA7 || {};

GTA7.initBlock3World = function (scene) {
  const S = GTA7.State;
  const B3 = GTA7.Block3;
  if (!B3) return;

  const coastX = typeof B3.COAST_X === 'number' ? B3.COAST_X : -5795;

  // Deep ocean across western Apex Coast (X: [-6620 .. coastX], Z: [-2400 .. 2400])
  const oceanWidth = coastX - -6620;
  const oceanCenterX = -6620 + oceanWidth / 2;
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.25,
    metalness: 0.55
  });
  const ocean = new THREE.Mesh(new THREE.BoxGeometry(oceanWidth, 1.5, 4800), oceanMat);
  ocean.position.set(oceanCenterX, -0.75, 0);
  ocean.receiveShadow = true;
  scene.add(ocean);

  // Coastal land & boardwalk slab (X: [coastX .. -3420], Z: [-2400 .. 2400])
  const landWidth = -3420 - coastX;
  const landCenterX = coastX + landWidth / 2;
  const landMat = new THREE.MeshStandardMaterial({
    color: 0xd6b87c,
    roughness: 0.88,
    metalness: 0.05
  });
  const land = new THREE.Mesh(new THREE.BoxGeometry(landWidth, 2, 4800), landMat);
  land.position.set(landCenterX, -1, 0);
  land.receiveShadow = true;
  scene.add(land);

  // Boardwalk promenade strip along the shoreline
  const boardwalkMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.75
  });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(28, 0.35, 4800), boardwalkMat);
  boardwalk.position.set(coastX + 24, 0.17, 0);
  boardwalk.receiveShadow = true;
  scene.add(boardwalk);

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85
  });

  // North-South coastal avenues
  B3.roadX.forEach((rx) => {
    const roadNS = new THREE.Mesh(new THREE.BoxGeometry(22, 0.25, 4800), roadMat);
    roadNS.position.set(rx, 0.12, 0);
    roadNS.receiveShadow = true;
    scene.add(roadNS);
  });

  // East-West coastal streets
  B3.roadZ.forEach((rz) => {
    const roadEW = new THREE.Mesh(new THREE.BoxGeometry(landWidth, 0.25, 22), roadMat);
    roadEW.position.set(landCenterX, 0.12, rz);
    roadEW.receiveShadow = true;
    scene.add(roadEW);
  });

  // Landmark buildings & interactive spots
  const bldgConfigs = [
    { name: 'APEX MARINA SAFEHOUSE', modal: 'house', x: -5400, z: -400, w: 32, h: 20, d: 28, wall: 0x0369a1, trim: 0x38bdf8, radius: 14, requiresVehicle: false },
    { name: 'HARBOR 24/7 MARKET', modal: 'shop', x: -4600, z: 800, w: 32, h: 16, d: 26, wall: 0x065f46, trim: 0x34d399, radius: 14, requiresVehicle: false },
    { name: 'COASTAL AMMU-NATION', modal: 'gunstore', x: -3800, z: -400, w: 28, h: 18, d: 24, wall: 0x7f1d1d, trim: 0xf87171, radius: 14, requiresVehicle: false },
    { name: 'BOARDWALK PAY N SPRAY', modal: 'customs', x: -5400, z: 800, w: 34, h: 15, d: 28, wall: 0x1e293b, trim: 0xfacc15, radius: 16, requiresVehicle: true }
  ];

  bldgConfigs.forEach((cfg) => {
    const mesh = GTA7.Block3Models.createBoardwalkBuildingMesh(cfg.w, cfg.h, cfg.d, cfg.wall, cfg.trim);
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

  // Additional marina & coastal blocks
  const marinaBlocks = [
    { x: -5000, z: 200, w: 38, h: 24, d: 32, wall: 0x0f766e, trim: 0x2dd4bf },
    { x: -4200, z: 1300, w: 42, h: 28, d: 34, wall: 0x1e3a8a, trim: 0x93c5fd },
    { x: -4200, z: -1000, w: 36, h: 22, d: 30, wall: 0x7c2d12, trim: 0xfb923c }
  ];

  marinaBlocks.forEach((b) => {
    const mesh = GTA7.Block3Models.createBoardwalkBuildingMesh(b.w, b.h, b.d, b.wall, b.trim);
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
};
