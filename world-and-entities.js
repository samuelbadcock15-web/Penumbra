window.GTA7 = window.GTA7 || {};

GTA7.WEAPON_SPECS = {
  pistol:  { cooldown: 16, damage: 45,  spread: 0.02,  pellets: 1, speed: 5.5, maxRange: 120, explosive: false },
  shotgun: { cooldown: 38, damage: 35,  spread: 0.14,  pellets: 5, speed: 4.8, maxRange: 55,  explosive: false },
  rifle:   { cooldown: 8,  damage: 34,  spread: 0.03,  pellets: 1, speed: 6.2, maxRange: 180, explosive: false },
  sniper:  { cooldown: 45, damage: 120, spread: 0.004, pellets: 1, speed: 8.8, maxRange: 380, explosive: false },
  rpg:     { cooldown: 65, damage: 220, spread: 0.015, pellets: 1, speed: 4.0, maxRange: 260, explosive: true }
};

GTA7.initWorld = function (scene) {
  const S = GTA7.State;
  S.scene = scene;
  S.colliders = [];
  S.roofs = [];
  S.interactiveSpots = [];
  S.allBuildings = [];
  S.vehicles = [];
  S.pedestrians = [];
  S.cops = [];
  S.bullets = [];
  S.grenades = [];
  S.smokeClouds = [];
  S.aimTargets = [];

  const skyDome = GTA7.Models.createSkyDome();
  skyDome.raycast = () => {};
  scene.add(skyDome);
  S.skyDome = skyDome;

  const terrainTex = GTA7.Models.createTerrainTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.88, metalness: 0.05 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  S.aimTargets.push(ground);

  const asphalt = GTA7.Models.createAsphaltTextures();
  const roadCoords = [-300, -100, 100, 300];
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    roughnessMap: asphalt.roughnessMap,
    roughness: 0.42,
    metalness: 0.35
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  S.streetLamps = [];

  roadCoords.forEach((pos) => {
    const rH = new THREE.Mesh(new THREE.PlaneGeometry(660, 28), roadMat);
    rH.rotation.x = -Math.PI / 2;
    rH.position.set(0, 0.05, pos);
    rH.receiveShadow = true;
    rH.raycast = () => {};
    scene.add(rH);

    const lH = new THREE.Mesh(new THREE.PlaneGeometry(640, 0.65), lineMat);
    lH.rotation.x = -Math.PI / 2;
    lH.position.set(0, 0.08, pos);
    lH.raycast = () => {};
    scene.add(lH);

    const rV = new THREE.Mesh(new THREE.PlaneGeometry(28, 660), roadMat);
    rV.rotation.x = -Math.PI / 2;
    rV.position.set(pos, 0.06, 0);
    rV.receiveShadow = true;
    rV.raycast = () => {};
    scene.add(rV);

    const lV = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 640), lineMat);
    lV.rotation.x = -Math.PI / 2;
    lV.position.set(pos, 0.08, 0);
    lV.raycast = () => {};
    scene.add(lV);

    for (let offset = -240; offset <= 240; offset += 120) {
      const lx = offset;
      const lz = pos - 16;
      const lamp = GTA7.Models.createStreetLamp(lx, lz);
      const lampCollider = { x: lx, z: lz, halfW: 0.75, halfD: 0.75 };

      const mats = [];
      lamp.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material = child.material.clone();
          mats.push(child.material);
        }
      });

      lamp.userData.materials = mats;
      lamp.userData.collider = lampCollider;
      lamp.userData.lampState = {
        x: lx,
        z: lz,
        knockedDown: false,
        faded: false,
        fallTimer: 0,
        fadeTimer: 0,
        respawnTimer: 0,
        fallAxis: 'x',
        fallDir: 1
      };

      scene.add(lamp);
      S.streetLamps.push(lamp);
      S.aimTargets.push(lamp);
    }
  });

  S.tramTrack = [
    { x: -300, z: -300 },
    { x: 300, z: -300 },
    { x: 300, z: 300 },
    { x: -300, z: 300 }
  ];

  S.busRoute = [
    { x: -106.5, z: -106.5 },
    { x: 106.5, z: -106.5 },
    { x: 106.5, z: 106.5 },
    { x: -106.5, z: 106.5 }
  ];

  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });
  for (let i = 0; i < S.tramTrack.length; i++) {
    const a = S.tramTrack[i];
    const b = S.tramTrack[(i + 1) % S.tramTrack.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const rail = new THREE.Mesh(
      a.x === b.x ? new THREE.BoxGeometry(2.4, 0.28, len) : new THREE.BoxGeometry(len, 0.28, 2.4),
      railMat
    );
    rail.position.set((a.x + b.x) / 2, 0.14, (a.z + b.z) / 2);
    rail.raycast = () => {};
    scene.add(rail);
  }

  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 700),
    new THREE.MeshStandardMaterial({ color: 0x242933, roughness: 0.72, metalness: 0.2 })
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.set(570, 0.05, 0);
  tarmac.receiveShadow = true;
  tarmac.raycast = () => {};
  scene.add(tarmac);

  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 620),
    new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.55, metalness: 0.3 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(630, 0.09, 0);
  runway.receiveShadow = true;
  runway.raycast = () => {};
  scene.add(runway);

  for (let z = -280; z <= 280; z += 25) {
    const stripe = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 11),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(630, 0.12, z);
    stripe.raycast = () => {};
    scene.add(stripe);
  }

  const helipadBase = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 24, 0.25, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  helipadBase.position.set(520, 0.12, -180);
  helipadBase.raycast = () => {};
  scene.add(helipadBase);

  const helipadRing = new THREE.Mesh(
    new THREE.RingGeometry(19, 21.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  helipadRing.rotation.x = -Math.PI / 2;
  helipadRing.position.set(520, 0.26, -180);
  helipadRing.raycast = () => {};
  scene.add(helipadRing);

  // === TARTARUS SUPERMAX PRISON (AT NORTH END OF RUNWAY: x=630, z=-310) ===
  const prisonCfg = {
    name: 'TARTARUS SUPERMAX PRISON',
    x: 630,
    z: -457,
    w: 340,
    d: 290,
    gateOffsetZ: 147,
    cellCenterX: 0,
    cellCenterZ: -78
  };

  S.prisonConfig = prisonCfg;

  const prisonGroup = new THREE.Group();
  prisonGroup.name = 'tartarusSupermaxCompound';
  prisonGroup.position.set(prisonCfg.x, 0, prisonCfg.z);

  const pWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
  const pDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const pFloorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 });
  const pBarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.25 });
  const pAlertMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const pFloor = new THREE.Mesh(
    new THREE.BoxGeometry(prisonCfg.w + 50, 0.3, prisonCfg.d + 50),
    pFloorMat
  );
  pFloor.position.y = 0.15;
  pFloor.raycast = () => {};
  prisonGroup.add(pFloor);

  const pWallH = 22,
    pWallT = 5,
    pGateW = 54,
    pSegW = (prisonCfg.w - pGateW) / 2;
  const pNorth = new THREE.Mesh(new THREE.BoxGeometry(prisonCfg.w, pWallH, pWallT), pWallMat);
  pNorth.position.set(0, pWallH / 2, -prisonCfg.d / 2);
  const pWest = new THREE.Mesh(new THREE.BoxGeometry(pWallT, pWallH, prisonCfg.d), pWallMat);
  pWest.position.set(-prisonCfg.w / 2, pWallH / 2, 0);
  const pEast = new THREE.Mesh(new THREE.BoxGeometry(pWallT, pWallH, prisonCfg.d), pWallMat);
  pEast.position.set(prisonCfg.w / 2, pWallH / 2, 0);
  const pSouthL = new THREE.Mesh(new THREE.BoxGeometry(pSegW, pWallH, pWallT), pWallMat);
  pSouthL.position.set(-(prisonCfg.w / 2 - pSegW / 2), pWallH / 2, prisonCfg.d / 2);
  const pSouthR = new THREE.Mesh(new THREE.BoxGeometry(pSegW, pWallH, pWallT), pWallMat);
  pSouthR.position.set(prisonCfg.w / 2 - pSegW / 2, pWallH / 2, prisonCfg.d / 2);
  prisonGroup.add(pNorth, pWest, pEast, pSouthL, pSouthR);

  const pGate = new THREE.Group();
  pGate.name = 'tartarusGateBars';
  pGate.position.set(0, 0, prisonCfg.d / 2);
  for (let i = -9; i <= 9; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 17, 6), pBarMat);
    bar.position.set(i * 2.8, 8.5, 0);
    pGate.add(bar);
  }
  const pLintel = new THREE.Mesh(new THREE.BoxGeometry(pGateW + 6, 4.5, pWallT + 2.5), pDarkMat);
  pLintel.position.set(0, 19.2, 0);
  const pSign = new THREE.Mesh(new THREE.BoxGeometry(44, 3.2, 1.2), pAlertMat);
  pSign.position.set(0, 23.2, 2.2);
  pGate.add(pLintel, pSign);
  prisonGroup.add(pGate);

  // === 360° CELL #09 CAGE (BARS ON ALL 4 SIDES SO YOU CANNOT GHOST OUT REAR) ===
  const cellW = 48,
    cellD = 38,
    cellH = 14;
  const cellCage = new THREE.Group();
  cellCage.name = 'cell09BarsAllSides';
  cellCage.position.set(prisonCfg.cellCenterX, 0, prisonCfg.cellCenterZ);

  const addBarRow = (count, span, axis, fixedOffset) => {
    const step = span / Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const p = -span / 2 + i * step;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, cellH, 6), pBarMat);
      if (axis === 'x') bar.position.set(p, cellH / 2, fixedOffset);
      else bar.position.set(fixedOffset, cellH / 2, p);
      cellCage.add(bar);
    }
  };

  addBarRow(15, cellW, 'x', -cellD / 2);
  addBarRow(15, cellW, 'x', cellD / 2);
  addBarRow(13, cellD, 'z', -cellW / 2);
  addBarRow(13, cellD, 'z', cellW / 2);

  const cageRoof = new THREE.Mesh(new THREE.BoxGeometry(cellW + 1, 1.2, cellD + 1), pDarkMat);
  cageRoof.position.set(0, cellH + 0.6, 0);
  cageRoof.raycast = () => {};
  cellCage.add(cageRoof);
  prisonGroup.add(cellCage);

  scene.add(prisonGroup);
  S.aimTargets.push(prisonGroup);

  const gateWorldZ = prisonCfg.z + prisonCfg.gateOffsetZ;
  const gateCollider = {
    x: prisonCfg.x,
    z: gateWorldZ,
    halfW: pGateW / 2,
    halfD: 4.5,
    isPrisonGate: true
  };

  S.prisonGate = {
    x: prisonCfg.x,
    z: gateWorldZ,
    name: prisonCfg.name,
    mesh: pGate,
    collider: gateCollider,
    broken: false
  };

  const cellWorldX = prisonCfg.x + prisonCfg.cellCenterX;
  const cellWorldZ = prisonCfg.z + prisonCfg.cellCenterZ;

  S.colliders.push(
    { x: prisonCfg.x, z: prisonCfg.z - prisonCfg.d / 2, halfW: prisonCfg.w / 2, halfD: pWallT / 2 },
    { x: prisonCfg.x - prisonCfg.w / 2, z: prisonCfg.z, halfW: pWallT / 2, halfD: prisonCfg.d / 2 },
    { x: prisonCfg.x + prisonCfg.w / 2, z: prisonCfg.z, halfW: pWallT / 2, halfD: prisonCfg.d / 2 },
    {
      x: prisonCfg.x - (prisonCfg.w / 2 - pSegW / 2),
      z: prisonCfg.z + prisonCfg.d / 2,
      halfW: pSegW / 2,
      halfD: pWallT / 2
    },
    {
      x: prisonCfg.x + (prisonCfg.w / 2 - pSegW / 2),
      z: prisonCfg.z + prisonCfg.d / 2,
      halfW: pSegW / 2,
      halfD: pWallT / 2
    },
    { x: cellWorldX, z: cellWorldZ - cellD / 2, halfW: cellW / 2, halfD: 2.2 },
    { x: cellWorldX, z: cellWorldZ + cellD / 2, halfW: cellW / 2, halfD: 2.2 },
    { x: cellWorldX - cellW / 2, z: cellWorldZ, halfW: 2.2, halfD: cellD / 2 },
    { x: cellWorldX + cellW / 2, z: cellWorldZ, halfW: 2.2, halfD: cellD / 2 },
    gateCollider
  );

  S.allBuildings.push({
    name: prisonCfg.name,
    x: prisonCfg.x,
    z: prisonCfg.z,
    w: prisonCfg.w,
    d: prisonCfg.d,
    interiorType: 'office',
    modal: null
  });

  const spawnPrisonGuard = (gx, gz, yaw) => {
    const gMesh = GTA7.Models.createHumanMesh({ isCop: true });
    gMesh.position.set(gx, 0, gz);
    gMesh.rotation.y = yaw;
    scene.add(gMesh);
    S.aimTargets.push(gMesh);
    S.cops.push({
      cruiser: null,
      side: 0,
      isPrisonGuard: true,
      isDog: false,
      radius: 1.5,
      x: gx,
      z: gz,
      yaw,
      health: 120,
      state: 'combat',
      deathTimer: 1080,
      fadeAlpha: 1,
      fireCooldown: 25 + Math.floor(Math.random() * 35),
      stunTimer: 0,
      walkCycle: Math.random() * 10,
      mesh: gMesh
    });
  };

  const spawnPoliceDog = (dx, dz, yaw) => {
    const dogGroup = new THREE.Group();
    dogGroup.name = 'policeDog';
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.85, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.85 })
    );
    body.position.y = 0.82;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.62, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 })
    );
    head.position.set(0.85, 1.05, 0);
    const snout = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.32, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.8 })
    );
    snout.position.set(1.25, 0.96, 0);
    dogGroup.add(body, head, snout);
    dogGroup.position.set(dx, 0, dz);
    dogGroup.rotation.y = yaw;
    scene.add(dogGroup);
    S.aimTargets.push(dogGroup);

    S.cops.push({
      cruiser: null,
      side: 0,
      isPrisonGuard: true,
      isDog: true,
      radius: 1.4,
      x: dx,
      z: dz,
      yaw,
      health: 75,
      state: 'combat',
      deathTimer: 1080,
      fadeAlpha: 1,
      fireCooldown: 999999,
      stunTimer: 0,
      walkCycle: Math.random() * 10,
      mesh: dogGroup
    });
  };

  [
    [-36, 118],
    [36, 118],
    [-65, 55],
    [65, 55],
    [-28, -42],
    [28, -42]
  ].forEach(([ox, oz]) => spawnPrisonGuard(prisonCfg.x + ox, prisonCfg.z + oz, Math.PI));

  [
    [-18, 126],
    [18, 126],
    [-48, 78],
    [48, 78],
    [0, 35]
  ].forEach(([ox, oz]) => spawnPoliceDog(prisonCfg.x + ox, prisonCfg.z + oz, Math.PI));

  const walkInBuildings = [
    { name: 'VICE-NEO TOWER', x: -200, z: -200, w: 68, h: 175, d: 68, color: '#1e293b', sky: true, neon: 0x38bdf8, interiorType: 'office' },
    { name: 'STARLIGHT PLAZA', x: 0, z: -200, w: 64, h: 140, d: 64, color: '#334155', sky: true, neon: 0xff2a85, interiorType: 'office' },
    { name: 'FIB HEADQUARTERS', x: 0, z: 0, w: 72, h: 205, d: 72, color: '#0f172a', sky: true, neon: 0x38bdf8, interiorType: 'office' },
    { name: 'LSPD CENTRAL HQ', x: -200, z: 0, w: 72, h: 44, d: 64, color: '#1d4ed8', sky: false, neon: 0x60a5fa, interiorType: 'office' },
    { name: 'ALL SAINTS HOSPITAL', x: 200, z: -200, w: 76, h: 50, d: 68, color: '#dc2626', sky: false, neon: 0xf87171, interiorType: 'hospital', yaw: Math.PI },
    { name: 'GTA 7 AIRBASE TERMINAL', x: 430, z: 0, w: 58, h: 38, d: 180, color: '#0f766e', sky: false, neon: 0x2dd4bf, interiorType: 'office' },
    { name: 'AMMU-NATION DOWNTOWN', x: -200, z: -134, w: 46, h: 22, d: 42, color: '#450a0a', sky: false, neon: 0xf43f5e, interiorType: 'gunstore', modal: 'gunstore' },
    { name: 'VICE STYLE HAIR & CLOTHING', x: -200, z: 135, w: 46, h: 22, d: 42, color: '#3b0764', sky: false, neon: 0xc084fc, interiorType: 'style', modal: 'style' },
    { name: '24/7 SUPERMARKET', x: 0, z: -66, w: 44, h: 20, d: 40, color: '#064e3b', sky: false, neon: 0x34d399, interiorType: 'shop', modal: 'shop' },
    { name: 'SAFEHOUSE #101 (OCEAN VIEW)', x: -210, z: 200, w: 44, h: 20, d: 38, color: '#78350f', sky: false, neon: 0x4ade80, interiorType: 'house', modal: 'house' },
    { name: 'SAFEHOUSE #201 (NEON MANOR)', x: -10, z: 205, w: 44, h: 20, d: 38, color: '#0369a1', sky: false, neon: 0x4ade80, interiorType: 'house', modal: 'house' }
  ];

  walkInBuildings.forEach((b) => {
    const built = GTA7.Models.createWalkInBuilding(b);
    scene.add(built.group);
    S.aimTargets.push(built.group);
    S.colliders.push(...built.colliders);
    if (built.roof) S.roofs.push(built.roof);

    S.allBuildings.push({
      name: b.name,
      x: b.x,
      z: b.z,
      w: b.w,
      d: b.d,
      interiorType: b.interiorType || 'office',
      modal: b.modal || null
    });

    if (b.modal) {
      const spotX = b.x - b.w * 0.05;
      const spotZ = b.z;
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.6, 0.3, 24),
        new THREE.MeshBasicMaterial({ color: b.neon })
      );
      pad.position.set(spotX, 0.25, spotZ);
      pad.raycast = () => {};
      scene.add(pad);

      S.interactiveSpots.push({
        name: b.name,
        modal: b.modal,
        x: spotX,
        z: spotZ,
        radius: 6.5,
        requiresVehicle: false
      });
    }
  });

  const customsGarage = GTA7.Models.createWalkInBuilding({
    name: 'VICE CUSTOMS GARAGE',
    x: 135,
    z: -200,
    w: 36,
    h: 18,
    d: 36,
    color: '#713f12',
    sky: false,
    neon: 0xfacc15,
    interiorType: 'office'
  });
  scene.add(customsGarage.group);
  S.aimTargets.push(customsGarage.group);
  S.colliders.push(...customsGarage.colliders);
  if (customsGarage.roof) S.roofs.push(customsGarage.roof);

  S.allBuildings.push({
    name: 'VICE CUSTOMS GARAGE',
    x: 135,
    z: -200,
    w: 36,
    d: 36,
    interiorType: 'customs',
    modal: 'customs'
  });

  const customsPad = new THREE.Mesh(
    new THREE.RingGeometry(4.5, 6.2, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  customsPad.rotation.x = -Math.PI / 2;
  customsPad.position.set(100, 0.16, -200);
  customsPad.raycast = () => {};
  scene.add(customsPad);

  S.interactiveSpots.push({
    name: 'VICE CUSTOMS TUNING BAY',
    modal: 'customs',
    x: 100,
    z: -200,
    radius: 9.5,
    requiresVehicle: true
  });

  S.player.mesh = GTA7.Models.createHumanMesh({
    isPlayer: true,
    jacketHex: 0x0f172a,
    accentHex: 0xff2a85,
    pantsHex: 0x111827,
    skinHex: 0xe0ac69,
    hairHex: 0x18181b
  });
  S.player.mesh.position.set(S.player.x, S.player.y, S.player.z);

  S.player.parachuteMesh = GTA7.Models.createParachuteMesh();
  S.player.parachuteMesh.visible = false;
  S.player.mesh.add(S.player.parachuteMesh);
  scene.add(S.player.mesh);

  const spawnVehicle = (type, name, x, z, yaw, color, maxSpeed) => {
    const mesh = GTA7.Models.createVehicleMesh(type, color);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    S.aimTargets.push(mesh);

    const maxHp =
      type === 'tank'
        ? 450
        : type === 'plane' || type === 'jet'
        ? 260
        : type === 'helicopter' || type === 'bus' || type === 'tram'
        ? 220
        : 130;

    const veh = {
      type,
      name,
      x,
      y: 0,
      z,
      yaw,
      speed: 0,
      maxSpeed,
      baseMaxSpeed: maxSpeed,
      engineTier: 0,
      turboTier: 0,
      n2oTier: 0,
      n2oLevel: 0,
      hp: maxHp,
      maxHp,
      hasNitro: false,
      nitro: 0,
      maxNitro: 0,
      onFire: false,
      burnTimer: 260,
      exploded: false,
      fireMesh: null,
      mesh,
      sirenOn: false,
      aiState: type === 'tram' ? 'tram_route' : type === 'bus' ? 'bus_route' : 'patrol',
      waypointIdx: 1,
      stopTimer: 0,
      targetPed: null,
      doorsOpen: false,
      officers: [],
      fireCooldown: 0
    };

    if (type === 'police') {
      [-1, 1].forEach((side) => {
        const copMesh = GTA7.Models.createHumanMesh({ isCop: true });
        copMesh.visible = false;
        scene.add(copMesh);
        S.aimTargets.push(copMesh);

        const officer = {
          cruiser: veh,
          side,
          x,
          z,
          yaw,
          health: 100,
          state: 'in_car',
          deathTimer: 1080,
          fadeAlpha: 1,
          fireCooldown: 30 + Math.floor(Math.random() * 35),
          stunTimer: 0,
          walkCycle: 0,
          mesh: copMesh
        };
        veh.officers.push(officer);
        S.cops.push(officer);
      });
    }

    S.vehicles.push(veh);
  };

  spawnVehicle('sedan', 'Banshee GT Supercar', -106.5, -140, 0, 0xff2a85, 1.85);
  spawnVehicle('sedan', 'Comet Retro Turbo', -140, -93.5, Math.PI / 2, 0x38bdf8, 1.75);
  spawnVehicle('sedan', 'Downtown Taxi', 93.5, -50, 0, 0xfacc15, 1.45);
  spawnVehicle('police', 'LSPD Interceptor #1', -100, 15, Math.PI / 2, 0x0f172a, 1.9);
  spawnVehicle('police', 'LSPD Interceptor #2', 100, 140, Math.PI, 0x0f172a, 1.9);
  spawnVehicle('ambulance', 'All Saints EMS', 100, -165, Math.PI, 0xf8fafc, 1.75);
  spawnVehicle('tram', 'Vice-Neo Metro Tram', -300, -300, Math.PI / 2, 0x0284c7, 0.95);
  spawnVehicle('bus', 'City Express Bus', -106.5, -106.5, Math.PI / 2, 0xf59e0b, 0.85);

  spawnVehicle('helicopter', 'LSPD Buzzard Chopper', 520, -180, -Math.PI / 2, 0x0f172a, 2.35);
  spawnVehicle('jet', 'P-996 Lazer Fighter Jet', 535, 140, 0, 0x475569, 4.4);
  spawnVehicle('plane', 'GTA-747 Airliner', 630, -220, 0, 0xf8fafc, 3.2);
  spawnVehicle('tank', 'Rhino M1A2 Battle Tank #1', 515, -40, -Math.PI / 2, 0x3f4e3c, 0.95);
  spawnVehicle('tank', 'Rhino M1A2 Battle Tank #2', 565, 220, -Math.PI / 2, 0x3f4e3c, 0.95);

  const jacketPalette = [0x38bdf8, 0xff2a85, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xef4444, 0x14b8a6];
  const skinPalette = [0xffdbac, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
  const hairPalette = [0x090d16, 0x3f2305, 0x713f12, 0xd97706, 0x94a3b8];

  for (let i = 0; i < 32; i++) {
    const px = -280 + Math.random() * 560;
    const pz = -280 + Math.random() * 560;
    const mesh = GTA7.Models.createHumanMesh({
      isPlayer: false,
      jacketHex: jacketPalette[i % jacketPalette.length],
      accentHex: jacketPalette[(i + 2) % jacketPalette.length],
      skinHex: skinPalette[i % skinPalette.length],
      hairHex: hairPalette[i % hairPalette.length]
    });
    mesh.position.set(px, 0, pz);
    scene.add(mesh);
    S.aimTargets.push(mesh);

    S.pedestrians.push({
      x: px,
      z: pz,
      yaw: Math.random() * Math.PI * 2,
      speed: 0.14 + Math.random() * 0.08,
      state: 'walking',
      health: 100,
      deathTimer: 1080,
      fadeAlpha: 1,
      stunTimer: 0,
      walkCycle: Math.random() * 10,
      turnTimer: 60 + Math.floor(Math.random() * 120),
      mesh
    });
  }

  if (typeof GTA7.initBlock2 === 'function') {
    GTA7.initBlock2(scene);
  }
  if (typeof GTA7.initBlock3 === 'function') {
    GTA7.initBlock3(scene);
  }

  GTA7.bindShopUIEvents();
};

GTA7.isPlayerInCellSanctuary = function () {
  const S = GTA7.State;
  const p = S && S.player;
  const m = GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state;
  const f = GTA7.StarlightFinale && GTA7.StarlightFinale.state;
  return Boolean((p && p.inCellSanctuary) || (m && m.phase === 'imprisoned_in_cell' && !(f && f.active)));
};

GTA7.breachPrisonGateIfHit = function (veh) {
  const S = GTA7.State;
  const gate = S && S.prisonGate;
  if (!veh || !gate || gate.broken) return false;
  const speed = Math.abs(veh.speed || 0);
  const dist = Math.hypot((veh.x || 0) - gate.x, (veh.z || 0) - gate.z);
  if (dist < 34 && speed > 0.25) {
    gate.broken = true;
    if (gate.mesh) {
      gate.mesh.rotation.x = -Math.PI / 2;
      gate.mesh.position.y = 0.25;
    }
    if (S.colliders && gate.collider) {
      const idx = S.colliders.indexOf(gate.collider);
      if (idx !== -1) S.colliders.splice(idx, 1);
    }
    if (GTA7.PrisonPoliceOverhaul && GTA7.PrisonPoliceOverhaul.state) {
      GTA7.PrisonPoliceOverhaul.state.pursuitActive = true;
    }
    return true;
  }
  return false;
};

GTA7.canVehicleMoveTo = function (x, z, radius = 1.6) {
  const S = GTA7.State;
  const gate = S && S.prisonGate;
  if (gate && !gate.broken && gate.collider) {
    const c = gate.collider;
    if (Math.abs(x - c.x) < c.halfW + radius * 0.65 && Math.abs(z - c.z) < c.halfD + radius * 0.65) {
      return false;
    }
  }
  const m = GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state;
  if (m && m.cellDoorCollider) {
    const dc = m.cellDoorCollider;
    if (Math.abs(x - dc.x) < dc.halfW + radius * 0.5 && Math.abs(z - dc.z) < dc.halfD + radius * 0.5) {
      return false;
    }
  }
  if (typeof GTA7.collidesWithWorld !== 'function') return true;
  return !GTA7.collidesWithWorld(x, z, radius * 0.65, true);
};

GTA7.stepVehicleWithSlide = function (veh, dx, dz, radius = 1.6) {
  if (!veh) return;
  const effRadius = veh.type === 'ambulance' ? radius * 0.85 : radius;

  if (GTA7.canVehicleMoveTo(veh.x + dx, veh.z, effRadius)) {
    veh.x += dx;
  } else {
    GTA7.breachPrisonGateIfHit(veh);
  }
  if (GTA7.canVehicleMoveTo(veh.x, veh.z + dz, effRadius)) {
    veh.z += dz;
  } else {
    GTA7.breachPrisonGateIfHit(veh);
  }

  const S = GTA7.State;
  const speed = Math.abs(veh.speed || 0);
  if (S && Array.isArray(S.cops) && speed > 0.25) {
    for (const cop of S.cops) {
      if (!cop || cop.state === 'injured' || cop.state === 'faded' || cop.state === 'in_car') continue;
      if (Math.hypot((cop.x || 0) - veh.x, (cop.z || 0) - veh.z) < (cop.radius || 1.5) + radius + 1.2) {
        cop.health = 0;
        cop.state = 'injured';
        cop.speed = 0;
        cop.vx = 0;
        cop.vz = 0;
        cop.deathTimer = 1080;
        cop.recoverTimer = null;
        if (cop.mesh) {
          cop.mesh.rotation.set(0, cop.yaw || 0, Math.PI / 2);
          cop.mesh.position.set(cop.x, 0.55, cop.z);
        }
        if (S.player && !GTA7.isPlayerInCellSanctuary()) {
          S.player.wantedLevel = Math.min(5, (S.player.wantedLevel || 0) + 1);
        }
      }
    }
  }

  if (typeof GTA7.unstickVehicle === 'function') {
    GTA7.unstickVehicle(veh, effRadius);
  }

  if (veh.mesh) {
    veh.mesh.position.set(veh.x, veh.y || 0, veh.z);
    veh.mesh.rotation.y = veh.yaw;
  }
};

GTA7.unstickVehicle = function (veh, radius = 1.6) {
  const S = GTA7.State;
  if (!veh) return;

  if (typeof GTA7.collidesWithWorld === 'function' && GTA7.collidesWithWorld(veh.x, veh.z, radius * 0.65, true)) {
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]
    ];
    for (const [nx, nz] of dirs) {
      for (const step of [1.5, 3.0, 5.0]) {
        const tx = veh.x + nx * step;
        const tz = veh.z + nz * step;
        if (!GTA7.collidesWithWorld(tx, tz, radius * 0.65, true)) {
          veh.x = tx;
          veh.z = tz;
          return;
        }
      }
    }
  }

  if (veh.type === 'ambulance' && S) {
    const minVehGap = 5.2;
    for (const other of S.vehicles || []) {
      if (other === veh || other.exploded || other.type !== 'police') continue;
      const dist = Math.hypot(veh.x - other.x, veh.z - other.z);
      if (dist > 0.001 && dist < minVehGap) {
        const push = (minVehGap - dist) * 0.65;
        const nx = (veh.x - other.x) / dist;
        const nz = (veh.z - other.z) / dist;
        const nextX = veh.x + nx * push;
        const nextZ = veh.z + nz * push;
        if (GTA7.canVehicleMoveTo(nextX, nextZ, radius)) {
          veh.x = nextX;
          veh.z = nextZ;
        }
      }
    }
  }
};

GTA7.bindShopUIEvents = function () {
  if (GTA7._shopUIBound) return;
  GTA7._shopUIBound = true;

  const S = GTA7.State;
  const p = S.player;

  const sleepBtn = document.getElementById('btn-sleep');
  if (sleepBtn) {
    sleepBtn.addEventListener('click', () => {
      S.timeOfDay = (S.timeOfDay + 6) % 24;
      p.health = p.maxHealth;
      const st = document.getElementById('house-status');
      if (st) st.textContent = 'Slept 6 Hours • Health 100%';
    });
  }
  const exitHouse = document.getElementById('btn-exit-house');
  if (exitHouse) exitHouse.addEventListener('click', GTA7.closeAllModals);

  document.querySelectorAll('#gunstore-modal button[data-weapon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.getAttribute('data-weapon');
      const cost = parseInt(btn.getAttribute('data-cost'), 10);
      const statusEl = document.getElementById('gunstore-status');

      if (p.money < cost) {
        if (statusEl) statusEl.textContent = 'Insufficient Funds!';
        return;
      }
      p.money -= cost;

      if (item === 'armor') {
        p.armor = 100;
        if (statusEl) statusEl.textContent = 'Equipped Kevlar Body Armor (+100)!';
      } else if (['frag', 'flash', 'smoke'].includes(item)) {
        p.throwables[item] = (p.throwables[item] || 0) + 3;
        p.currentThrowable = item;
        if (statusEl) statusEl.textContent = `Stocked +3 ${item.toUpperCase()} Grenades!`;
      } else {
        if (!p.weapons.includes(item)) p.weapons.push(item);
        p.currentWeapon = item;
        if (statusEl) statusEl.textContent = `Purchased & Equipped ${item.toUpperCase()}!`;
      }
    });
  });
  const exitGun = document.getElementById('btn-exit-gunstore');
  if (exitGun) exitGun.addEventListener('click', GTA7.closeAllModals);

  document.querySelectorAll('#style-modal button[data-hair]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hex = parseInt(btn.getAttribute('data-hair'), 16);
      if (p.money < 150) return;
      p.money -= 150;
      const head = p.mesh && p.mesh.userData && p.mesh.userData.rig && p.mesh.userData.rig.headGroup;
      if (head) {
        head.children.forEach((child, idx) => {
          if (idx === 1 || idx === 2) child.material.color.setHex(hex);
        });
      }
      p.wantedLevel = Math.max(0, p.wantedLevel - 1);
      const st = document.getElementById('style-status');
      if (st) st.textContent = 'New Hairstyle Applied! (-1 Wanted Star)';
    });
  });

  document.querySelectorAll('#style-modal button[data-outfit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const outfit = btn.getAttribute('data-outfit');
      if (p.money < 350) return;
      p.money -= 350;

      const palettes = {
        suit: { jacket: 0x0f172a, accent: 0x38bdf8, pants: 0x090d16 },
        street: { jacket: 0xff2a85, accent: 0xfacc15, pants: 0x1e293b },
        tactical: { jacket: 0x14532d, accent: 0x4ade80, pants: 0x052e16 },
        casual: { jacket: 0xf8fafc, accent: 0x0284c7, pants: 0xd97706 }
      };
      const pal = palettes[outfit];
      const mats = p.mesh && p.mesh.userData && p.mesh.userData.materials;
      if (mats && pal) {
        mats[1].color.setHex(pal.jacket);
        mats[2].color.setHex(pal.accent);
        mats[3].color.setHex(pal.pants);
      }
      p.wantedLevel = Math.max(0, p.wantedLevel - 2);
      S.pendingDispatch = null;
      const st = document.getElementById('style-status');
      if (st) st.textContent = `Equipped ${outfit.toUpperCase()} Outfit! Cops lost your description (-2 Stars)!`;
    });
  });
  const exitStyle = document.getElementById('btn-exit-style');
  if (exitStyle) exitStyle.addEventListener('click', GTA7.closeAllModals);

  document.querySelectorAll('#customs-modal button[data-paint]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = p.inVehicle;
      if (!v || p.money < 300) return;
      p.money -= 300;
      const hex = parseInt(btn.getAttribute('data-paint'), 16);
      if (v.mesh && v.mesh.userData) {
        if (v.mesh.userData.bodyMat) v.mesh.userData.bodyMat.color.setHex(hex);
        if (v.mesh.userData.cabinMat) v.mesh.userData.cabinMat.color.setHex(hex);
      }
      p.wantedLevel = 0;
      S.pendingDispatch = null;
      const st = document.getElementById('customs-status');
      if (st) st.textContent = 'Respray Complete! Vehicle APB & Wanted Level Cleared!';
    });
  });

  document.querySelectorAll('#customs-modal button[data-mod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = p.inVehicle;
      const mod = btn.getAttribute('data-mod');
      if (!v) return;
      const statusEl = document.getElementById('customs-status');

      if (mod === 'spoiler' && p.money >= 650) {
        p.money -= 650;
        if (v.mesh && v.mesh.userData && v.mesh.userData.spoiler) v.mesh.userData.spoiler.visible = true;
        if (statusEl) statusEl.textContent = 'Installed Carbon GT Wing Spoiler!';
      } else if (mod === 'neon' && p.money >= 500) {
        p.money -= 500;
        if (v.mesh && v.mesh.userData && v.mesh.userData.neonGlow) v.mesh.userData.neonGlow.visible = true;
        if (statusEl) statusEl.textContent = 'Installed Electric Cyan Neon Underglow!';
      } else if (mod === 'turbo' && p.money >= 1500) {
        if ((v.turboTier || 0) >= 5) {
          if (statusEl) statusEl.textContent = 'Turbo Already Maxed (T5)!';
          return;
        }
        p.money -= 1500;
        if (typeof v.baseMaxSpeed !== 'number' || v.baseMaxSpeed <= 0) {
          v.baseMaxSpeed = v.maxSpeed || 1.1;
        }
        v.turboTier = Math.min(5, (v.turboTier || 0) + 1);
        const speedMult = Math.min(1.65, 1 + (v.engineTier || 0) * 0.08 + v.turboTier * 0.04);
        v.maxSpeed = v.baseMaxSpeed * speedMult;
        if (statusEl) statusEl.textContent = `Twin Turbo Upgraded to T${v.turboTier}! Top Speed Boosted!`;
      } else if (mod === 'nitro' && p.money >= 1200) {
        if ((v.n2oTier || 0) >= 5) {
          if (statusEl) statusEl.textContent = 'N2O Already Maxed (T5)!';
          return;
        }
        p.money -= 1200;
        v.hasNitro = true;
        v.n2oTier = Math.min(5, (v.n2oTier || 0) + 1);
        v.n2oLevel = v.n2oTier;
        v.maxNitro = v.n2oTier * 100;
        v.nitro = v.maxNitro;
        if (statusEl) statusEl.textContent = `Nitrous Upgraded to T${v.n2oTier} (${v.maxNitro} Cap)! Hold [SPACE] to Boost!`;
      } else if (mod === 'repair' && p.money >= 250) {
        p.money -= 250;
        p.health = p.maxHealth;
        v.hp = v.maxHp;
        if (v.hasNitro) v.nitro = v.maxNitro || 100;
        v.onFire = false;
        if (v.fireMesh) {
          S.scene.remove(v.fireMesh);
          v.fireMesh = null;
        }
        if (statusEl) statusEl.textContent = 'Chassis & Engine Restored to 100%!';
      }
    });
  });
  const exitCustoms = document.getElementById('btn-exit-customs');
  if (exitCustoms) exitCustoms.addEventListener('click', GTA7.closeAllModals);

  document.querySelectorAll('#shop-modal button[data-snack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const heal = parseInt(btn.getAttribute('data-snack'), 10);
      const cost = parseInt(btn.getAttribute('data-cost'), 10);
      if (p.money < cost) return;
      p.money -= cost;
      p.health = Math.min(p.maxHealth, p.health + heal);
      const st = document.getElementById('shop-status');
      if (st) st.textContent = `Restored +${heal} HP!`;
    });
  });
  const exitShop = document.getElementById('btn-exit-shop');
  if (exitShop) exitShop.addEventListener('click', GTA7.closeAllModals);
};

GTA7.closeAllModals = function () {
  GTA7.State.player.activeModal = null;
  ['house-modal', 'gunstore-modal', 'style-modal', 'customs-modal', 'shop-modal'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
};

GTA7.reportCrimeAt = function (x, z) {
  const S = GTA7.State;
  if (S.player.smokeConcealTimer > 0 || GTA7.isPlayerInCellSanctuary()) return;
  if (S.player.wantedLevel === 0 && !S.pendingDispatch) {
    S.pendingDispatch = { x, z, timer: 420 };
  } else if (S.player.wantedLevel > 0) {
    S.player.wantedLevel = Math.min(5, S.player.wantedLevel + 1);
  }
};

GTA7.triggerMelee = function (type) {
  const S = GTA7.State;
  const p = S.player;
  if (p.inVehicle || p.activeModal || p.isFreefalling || p.meleeTimer > 0) return;

  p.meleeType = type;
  p.meleeTimer = type === 'kick' ? 20 : 15;
  if (type === 'punch') p.punchHand = p.punchHand === 'right' ? 'left' : 'right';

  const reach = type === 'kick' ? 3.2 : 2.5;
  const damage = type === 'kick' ? 65 : 40;
  const knockback = type === 'kick' ? 3.6 : 2.0;

  const strikeX = p.x + Math.sin(p.yaw) * reach;
  const strikeZ = p.z + Math.cos(p.yaw) * reach;

  let hitAny = false;
  for (const ped of S.pedestrians) {
    if (ped.state !== 'walking') continue;
    if (Math.hypot(ped.x - strikeX, ped.z - strikeZ) < 3.6) {
      ped.x += Math.sin(p.yaw) * knockback;
      ped.z += Math.cos(p.yaw) * knockback;
      ped.health -= damage;
      if (ped.health <= 0) {
        ped.state = 'injured';
        ped.speed = 0;
        ped.vx = 0;
        ped.vz = 0;
        ped.deathTimer = 1080;
        ped.recoverTimer = null;
        if (ped.mesh) {
          ped.mesh.rotation.set(0, ped.yaw || 0, Math.PI / 2);
          ped.mesh.position.set(ped.x, 0.55, ped.z);
        }
        GTA7.reportCrimeAt(ped.x, ped.z);
      }
      hitAny = true;
    }
  }

  for (const cop of S.cops) {
    if (cop.state !== 'combat') continue;
    if (Math.hypot(cop.x - strikeX, cop.z - strikeZ) < 3.8) {
      cop.x += Math.sin(p.yaw) * knockback;
      cop.z += Math.cos(p.yaw) * knockback;
      cop.health -= damage;
      if (cop.health <= 0) {
        cop.state = 'injured';
        cop.speed = 0;
        cop.vx = 0;
        cop.vz = 0;
        cop.deathTimer = 1080;
        cop.recoverTimer = null;
        if (cop.mesh) {
          cop.mesh.rotation.set(0, cop.yaw || 0, Math.PI / 2);
          cop.mesh.position.set(cop.x, 0.55, cop.z);
        }
        if (!GTA7.isPlayerInCellSanctuary()) {
          p.wantedLevel = Math.min(5, p.wantedLevel + 1);
        }
      }
      hitAny = true;
    }
  }
  return hitAny;
};

GTA7.getAimDirectionFromClick = function (originX, originY, originZ, aimNDC) {
  const S = GTA7.State;
  const p = S.player;
  const cam = S.camera;
  const target = aimNDC || (S.mouse.hasMoved ? { ndcX: S.mouse.ndcX, ndcY: S.mouse.ndcY } : null);

  const fallback = {
    x: Math.sin(p.yaw),
    y: 0,
    z: Math.cos(p.yaw)
  };

  if (!target || !cam || !window.THREE) {
    return fallback;
  }

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(target.ndcX, target.ndcY), cam);

  let aimPoint = null;
  if (S.aimTargets && S.aimTargets.length > 0) {
    const hits = raycaster.intersectObjects(S.aimTargets, true);
    for (let i = 0; i < hits.length; i++) {
      if (hits[i].distance > 2.5) {
        aimPoint = hits[i].point.clone();
        if (aimPoint.y < 0.5 && Math.hypot(aimPoint.x - originX, aimPoint.z - originZ) > 3) {
          aimPoint.y = 0.5;
        }
        break;
      }
    }
  }

  if (!aimPoint) {
    const orig = raycaster.ray.origin;
    const dir = raycaster.ray.direction;
    aimPoint = new THREE.Vector3(
      orig.x + dir.x * 180,
      orig.y + dir.y * 180,
      orig.z + dir.z * 180
    );
  }

  const dx = aimPoint.x - originX;
  const dy = aimPoint.y - originY;
  const dz = aimPoint.z - originZ;
  const len = Math.hypot(dx, dy, dz);

  if (len < 0.05) return fallback;
  return { x: dx / len, y: dy / len, z: dz / len };
};

GTA7.getAimDistanceFromClick = function (originX, originY, originZ, aimNDC) {
  const S = GTA7.State;
  const cam = S.camera;
  const target = aimNDC || (S.mouse && S.mouse.hasMoved ? { ndcX: S.mouse.ndcX, ndcY: S.mouse.ndcY } : null);
  if (!target || !cam || !window.THREE) return null;

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(target.ndcX, target.ndcY), cam);

  if (S.aimTargets && S.aimTargets.length > 0) {
    const hits = raycaster.intersectObjects(S.aimTargets, true);
    for (let i = 0; i < hits.length; i++) {
      if (hits[i].distance > 2.5) {
        const pt = hits[i].point;
        return Math.hypot(pt.x - originX, pt.y - originY, pt.z - originZ);
      }
    }
  }

  // Fallback: check nearest living entity close to the aim ray
  const ray = raycaster.ray;
  const tmp = new THREE.Vector3();
  let closestEntityDist = null;
  const pools = [S.cops, S.pedestrians];
  for (const list of pools) {
    if (!Array.isArray(list)) continue;
    for (const ent of list) {
      if (!ent || ent.state === 'injured' || ent.state === 'faded' || ent.state === 'dead' || ent.state === 'in_car') continue;
      const ex = ent.x ?? (ent.mesh && ent.mesh.position.x);
      const ez = ent.z ?? (ent.mesh && ent.mesh.position.z);
      if (typeof ex !== 'number' || typeof ez !== 'number') continue;
      const ey = (ent.y ?? (ent.mesh && ent.mesh.position.y) ?? 0) + (ent.isDog ? 0.9 : 2.2);
      tmp.set(ex, ey, ez);

      if (ray.distanceToPoint(tmp) <= (ent.radius || 1.8) + 2.2) {
        const d = Math.hypot(ex - originX, ey - originY, ez - originZ);
        if (closestEntityDist === null || d < closestEntityDist) {
          closestEntityDist = d;
        }
      }
    }
  }

  return closestEntityDist;
};

GTA7.fireTankCannon = function (tank) {
  if (!tank || tank.exploded || GTA7.isPlayerInCellSanctuary()) return;
  if ((tank.fireCooldown || 0) > 0) return;

  tank.fireCooldown = 45;

  const muzzleX = tank.x + Math.sin(tank.yaw) * 7.5;
  const muzzleY = (tank.y || 0) + 2.9;
  const muzzleZ = tank.z + Math.cos(tank.yaw) * 7.5;

  const straightDir = {
    x: Math.sin(tank.yaw),
    y: 0,
    z: Math.cos(tank.yaw)
  };

  GTA7.spawnBullet(muzzleX, muzzleY, muzzleZ, straightDir, 5.2, 220, 'player', true, 75);
  GTA7.reportCrimeAt(tank.x, tank.z);
};

GTA7.firePlayerWeapon = function (aimNDC = null) {
  const S = GTA7.State;
  const p = S.player;
  if (p.activeModal || p.isFreefalling) return { fired: false, outOfRange: false };

  if (p.inVehicle) {
    if (p.inVehicle.type === 'tank') {
      GTA7.fireTankCannon(p.inVehicle);
      return { fired: true, outOfRange: false };
    }
    return { fired: false, outOfRange: false };
  }

  if (p.currentWeapon === 'fists' || p.fireCooldown > 0) return { fired: false, outOfRange: false };

  const cfg = GTA7.WEAPON_SPECS[p.currentWeapon];
  if (!cfg) return { fired: false, outOfRange: false };

  const startX = p.x + Math.sin(p.yaw) * 1.4;
  const startY = p.y + 3.1;
  const startZ = p.z + Math.cos(p.yaw) * 1.4;

  const aimDist = GTA7.getAimDistanceFromClick(startX, startY, startZ, aimNDC);
  if (aimDist !== null && aimDist > cfg.maxRange) {
    p.fireCooldown = 10;
    const promptEl = document.getElementById('prompt-banner');
    if (promptEl) {
      promptEl.textContent = `OUT OF RANGE (${Math.round(aimDist)}m / ${cfg.maxRange}m max)`;
      promptEl.classList.remove('hidden');
      setTimeout(() => promptEl.classList.add('hidden'), 650);
    }
    return { fired: false, outOfRange: true, distance: aimDist, maxRange: cfg.maxRange };
  }

  const baseDir = GTA7.getAimDirectionFromClick(startX, startY, startZ, aimNDC);
  const bulletLife = Math.ceil(cfg.maxRange / cfg.speed);

  p.fireCooldown = cfg.cooldown;
  GTA7.reportCrimeAt(p.x, p.z);

  for (let i = 0; i < cfg.pellets; i++) {
    const yawJitter = (Math.random() - 0.5) * cfg.spread;
    const pitchJitter = (Math.random() - 0.5) * cfg.spread;
    const cosJ = Math.cos(yawJitter);
    const sinJ = Math.sin(yawJitter);
    const dx = baseDir.x * cosJ - baseDir.z * sinJ;
    const dz = baseDir.x * sinJ + baseDir.z * cosJ;
    const dy = baseDir.y + pitchJitter;
    const nLen = Math.hypot(dx, dy, dz) || 1;

    GTA7.spawnBullet(
      startX,
      startY,
      startZ,
      { x: dx / nLen, y: dy / nLen, z: dz / nLen },
      cfg.speed,
      cfg.damage,
      'player',
      cfg.explosive,
      bulletLife
    );
  }

  return { fired: true, outOfRange: false, distance: aimDist, maxRange: cfg.maxRange };
};

GTA7.throwGrenade = function () {
  const S = GTA7.State;
  const p = S.player;
  if (p.inVehicle || p.activeModal || p.isFreefalling) return;

  const type = p.currentThrowable;
  if (!p.throwables[type] || p.throwables[type] <= 0) return;
  p.throwables[type]--;

  const colorMap = { frag: 0x16a34a, flash: 0xe0f2fe, smoke: 0x94a3b8 };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 10, 10),
    new THREE.MeshStandardMaterial({ color: colorMap[type], roughness: 0.3 })
  );
  mesh.position.set(p.x, p.y + 3.2, p.z);
  S.scene.add(mesh);

  S.grenades.push({
    type,
    x: p.x,
    y: p.y + 3.2,
    z: p.z,
    vx: Math.sin(p.yaw) * 1.15,
    vy: 0.45,
    vz: Math.cos(p.yaw) * 1.15,
    fuse: 95,
    mesh
  });
};

GTA7.spawnBullet = function (x, y, z, dirOrYaw, speed, damage, owner, explosive = false, life = 75) {
  const S = GTA7.State;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(explosive ? 0.5 : 0.26, 8, 8),
    new THREE.MeshBasicMaterial({ color: explosive ? 0xf97316 : owner === 'player' ? 0xfacc15 : 0x38bdf8 })
  );
  mesh.position.set(x, y, z);
  S.scene.add(mesh);

  const dirVec =
    typeof dirOrYaw === 'object' && dirOrYaw !== null
      ? dirOrYaw
      : { x: Math.sin(dirOrYaw), y: 0, z: Math.cos(dirOrYaw) };

  S.bullets.push({
    x,
    y,
    z,
    vx: dirVec.x * speed,
    vy: dirVec.y * speed,
    vz: dirVec.z * speed,
    speed,
    damage,
    owner,
    explosive,
    life,
    mesh
  });
};

GTA7.handleInteract = function () {
  const S = GTA7.State;
  const p = S.player;

  if (p.activeModal) {
    GTA7.closeAllModals();
    return;
  }

  if (p.isFreefalling && !p.parachuteOpen) {
    p.parachuteOpen = true;
    p.vy = -0.35;
    if (p.parachuteMesh) p.parachuteMesh.visible = true;
    return;
  }

  if (p.inVehicle) {
    for (const spot of S.interactiveSpots) {
      if (spot.requiresVehicle && Math.hypot(p.inVehicle.x - spot.x, p.inVehicle.z - spot.z) < spot.radius) {
        p.activeModal = spot.modal;
        const modalEl = document.getElementById(`${spot.modal}-modal`);
        if (modalEl) modalEl.classList.remove('hidden');
        return;
      }
    }

    const v = p.inVehicle;
    let exitX = v.x + Math.cos(v.yaw) * 6.5;
    let exitZ = v.z - Math.sin(v.yaw) * 6.5;
    if (typeof GTA7.collidesWithWorld === 'function' && GTA7.collidesWithWorld(exitX, exitZ, 1.4, true)) {
      exitX = v.x - Math.cos(v.yaw) * 6.5;
      exitZ = v.z + Math.sin(v.yaw) * 6.5;
    }

    p.x = exitX;
    p.z = exitZ;
    p.y = v.y || 0;
    p.inVehicle = null;
    if (p.mesh) p.mesh.visible = true;

    if (v.type === 'tram') {
      v.aiState = 'tram_route';
    } else if (v.type === 'bus') {
      v.aiState = 'bus_route';
    } else if (Math.abs(v.speed || 0) > 0.04) {
      v.aiState = 'bailing_stop';
    } else {
      v.speed = 0;
      v.aiState = 'parked';
    }

    const surfaceY = typeof GTA7.getSurfaceHeightAt === 'function' ? GTA7.getSurfaceHeightAt(p.x, p.z, p.y) : 0;
    if (p.y - surfaceY > 4) {
      p.isFreefalling = true;
      p.parachuteOpen = false;
      p.vy = -0.15;
    } else {
      p.y = surfaceY;
    }
    return;
  }

  for (const spot of S.interactiveSpots) {
    if (!spot.requiresVehicle && Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius) {
      p.activeModal = spot.modal;
      if (spot.modal === 'house') {
        p.health = p.maxHealth;
        const titleEl = document.getElementById('house-title');
        if (titleEl) titleEl.textContent = spot.name;
      }
      const modalEl = document.getElementById(`${spot.modal}-modal`);
      if (modalEl) modalEl.classList.remove('hidden');
      return;
    }
  }

  if (GTA7.isPlayerInCellSanctuary()) return;

  let closest = null;
  let minDist = 13;
  for (const v of S.vehicles || []) {
    if (!v || v.exploded) continue;
    const dist = Math.hypot((v.x || 0) - p.x, (v.z || 0) - p.z);
    if (dist < minDist) {
      minDist = dist;
      closest = v;
    }
  }

  if (closest) {
    // Reparent prison cruisers out of tartarusSupermaxCompound into world space on enter
    if (closest.isPrisonCruiser && closest.mesh && closest.mesh.parent && closest.mesh.parent !== S.scene) {
      const parent = closest.mesh.parent;
      parent.remove(closest.mesh);
      closest.mesh.position.set(closest.x, closest.y || 0, closest.z);
      closest.mesh.rotation.y = closest.yaw || 0;
      S.scene.add(closest.mesh);
      if (Array.isArray(S.aimTargets) && !S.aimTargets.includes(closest.mesh)) {
        S.aimTargets.push(closest.mesh);
      }
    }

    if (typeof closest.maxSpeed !== 'number') closest.maxSpeed = 1.9;
    if (typeof closest.baseMaxSpeed !== 'number') closest.baseMaxSpeed = closest.maxSpeed;
    if (typeof closest.hp !== 'number') closest.hp = 180;
    if (typeof closest.maxHp !== 'number') closest.maxHp = 180;

    const wasDrivenByNpc =
      closest.type !== 'police' &&
      closest.aiState !== 'player_driven' &&
      closest.aiState !== 'parked' &&
      closest.aiState !== 'bailing_stop';

    p.inVehicle = closest;
    p.isFreefalling = false;
    p.parachuteOpen = false;
    if (p.parachuteMesh) p.parachuteMesh.visible = false;
    if (p.mesh) p.mesh.visible = false;
    closest.aiState = 'player_driven';
    if (closest.isPrisonCruiser) closest.stolenByPlayer = true;

    if (wasDrivenByNpc && typeof GTA7.ejectDriverFromVehicle === 'function') {
      GTA7.ejectDriverFromVehicle(closest);
    }

    if (closest.type === 'police' && Array.isArray(closest.officers)) {
      closest.doorsOpen = true;
      for (const off of closest.officers) {
        if (!off || !off.mesh) continue;
        if (off.state === 'in_car') {
          const sideX = Math.cos(closest.yaw) * (off.side * 3.4);
          const sideZ = -Math.sin(closest.yaw) * (off.side * 3.4);
          off.x = closest.x + sideX;
          off.z = closest.z + sideZ;
          off.yaw = closest.yaw + off.side * (Math.PI * 0.5);
          off.state = 'combat';
          off.stunTimer = 95;
          off.fireCooldown = 20;
          off.mesh.visible = true;
          off.mesh.position.set(off.x, 0.55, off.z);
          off.mesh.rotation.y = off.yaw;
          off.mesh.rotation.z = Math.PI / 2;
        }
      }
    }

    if (
      (closest.type === 'police' || closest.type === 'tank') &&
      !closest.isKaleanCruiser &&
      p.wantedLevel < 2 &&
      !GTA7.isPlayerInCellSanctuary()
    ) {
      p.wantedLevel = closest.type === 'tank' ? 5 : 2;
      closest.sirenOn = true;
    }
  }
};

GTA7.getDistrictName = function (x, z) {
  const f = GTA7.StarlightFinale && GTA7.StarlightFinale.state;
  if (f && f.active) return 'STARLIGHT PLAZA TOWER';
  if (x > 460 && x < 800 && z < -300 && z > -610) return 'TARTARUS SUPERMAX PRISON';
  if (GTA7.Block3 && typeof GTA7.Block3.getDistrictName === 'function') {
    const b3Name = GTA7.Block3.getDistrictName(x, z);
    if (b3Name) return b3Name;
  }
  if (GTA7.Block2 && typeof GTA7.Block2.getDistrictName === 'function') {
    const b2Name = GTA7.Block2.getDistrictName(x, z);
    if (b2Name) return b2Name;
  }
  if (x > 385) return 'GTA 7 MILITARY AIRBASE';
  if (z > 140 && x < 60) return 'PALM RESIDENTIAL';
  if (x > 130 && z < -130) return 'ALL SAINTS MEDICAL';
  return 'VICE-NEO DOWNTOWN';
};
