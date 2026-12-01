window.GTA7 = window.GTA7 || {};

GTA7.initWorld = function (scene) {
  const S = GTA7.State;

  // 0. Sky Dome
  const skyDome = GTA7.Models.createSkyDome();
  scene.add(skyDome);
  S.skyDome = skyDome;

  // 1. Textured Terrain Ground
  const terrainTex = GTA7.Models.createTerrainTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.88, metalness: 0.05 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Wet-Look PBR Asphalt Road Network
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
    scene.add(rH);

    const lH = new THREE.Mesh(new THREE.PlaneGeometry(640, 0.65), lineMat);
    lH.rotation.x = -Math.PI / 2;
    lH.position.set(0, 0.08, pos);
    scene.add(lH);

    const rV = new THREE.Mesh(new THREE.PlaneGeometry(28, 660), roadMat);
    rV.rotation.x = -Math.PI / 2;
    rV.position.set(pos, 0.06, 0);
    rV.receiveShadow = true;
    scene.add(rV);

    const lV = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 640), lineMat);
    lV.rotation.x = -Math.PI / 2;
    lV.position.set(pos, 0.08, 0);
    scene.add(lV);

    for (let offset = -240; offset <= 240; offset += 120) {
      const lamp = GTA7.Models.createStreetLamp(offset, pos - 16);
      scene.add(lamp);
      S.streetLamps.push(lamp);
    }
  });

  // 3. Public Transport Tram Loop & Bus Route
  S.tramTrack = [
    { x: -300, z: -300 },
    { x: 300, z: -300 },
    { x: 300, z: 300 },
    { x: -300, z: 300 }
  ];

  S.busRoute = [
    { x: -100, z: -100 },
    { x: 100, z: -100 },
    { x: 100, z: 100 },
    { x: -100, z: 100 }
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
    scene.add(rail);
  }

  // 4. GTA 7 International Airport + Helipad & Fighter Jet Apron
  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 700),
    new THREE.MeshStandardMaterial({ color: 0x242933, roughness: 0.72, metalness: 0.2 })
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.set(570, 0.05, 0);
  tarmac.receiveShadow = true;
  scene.add(tarmac);

  // Main Commercial Runway
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 620),
    new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.55, metalness: 0.3 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(630, 0.09, 0);
  runway.receiveShadow = true;
  scene.add(runway);

  for (let z = -280; z <= 280; z += 25) {
    const stripe = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 11),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(630, 0.12, z);
    scene.add(stripe);
  }

  // Dedicated Helipad Circle ("H" Pad) on Airpad Apron (X: 520, Z: -180)
  const helipadBase = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 24, 0.25, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  helipadBase.position.set(520, 0.12, -180);
  scene.add(helipadBase);

  const helipadRing = new THREE.Mesh(
    new THREE.RingGeometry(19, 21.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  helipadRing.rotation.x = -Math.PI / 2;
  helipadRing.position.set(520, 0.26, -180);
  scene.add(helipadRing);

  // Letter "H" inside Helipad
  const hMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const hLeft = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 14), hMat);
  hLeft.rotation.x = -Math.PI / 2;
  hLeft.position.set(515.5, 0.27, -180);
  const hRight = hLeft.clone();
  hRight.position.x = 524.5;
  const hBar = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), hMat);
  hBar.rotation.x = -Math.PI / 2;
  hBar.position.set(520, 0.27, -180);
  scene.add(hLeft, hRight, hBar);

  // 5. Buildings, Skyscrapers, Police HQ, Hospital, Airport Terminal & Enterable Houses
  const buildingSpecs = [
    { name: 'VICE-NEO TOWER', x: -200, z: -200, w: 70, h: 175, d: 70, color: '#1e293b', sky: true },
    { name: 'STARLIGHT PLAZA', x: 0, z: -200, w: 65, h: 140, d: 65, color: '#334155', sky: true },
    { name: 'FIB HEADQUARTERS', x: 0, z: 0, w: 75, h: 205, d: 75, color: '#0f172a', sky: true },
    { name: 'LSPD CENTRAL HQ', x: -200, z: 0, w: 75, h: 44, d: 65, color: '#1d4ed8', sky: false },
    { name: 'ALL SAINTS HOSPITAL', x: 200, z: -200, w: 80, h: 50, d: 70, color: '#dc2626', sky: false },
    { name: 'GTA 7 INTL TERMINAL', x: 430, z: 0, w: 60, h: 38, d: 240, color: '#0f766e', sky: false }
  ];

  buildingSpecs.forEach((b) => {
    const mesh = GTA7.Models.createBuildingMesh(b.w, b.h, b.d, b.color, b.sky);
    mesh.position.set(b.x, 0, b.z);
    scene.add(mesh);
    S.colliders.push({ x: b.x, z: b.z, halfW: b.w / 2 + 2, halfD: b.d / 2 + 2 });
  });

  const houseSpecs = [
    { name: 'SAFEHOUSE #101 (OCEAN VIEW)', x: -210, z: 185, color: '#b45309' },
    { name: 'SAFEHOUSE #102 (PALM VILLA)', x: -210, z: 245, color: '#9a3412' },
    { name: 'SAFEHOUSE #201 (NEON MANOR)', x: -10, z: 205, color: '#0369a1' }
  ];

  houseSpecs.forEach((h) => {
    const mesh = GTA7.Models.createBuildingMesh(42, 18, 36, h.color, false);
    mesh.position.set(h.x, 0, h.z);
    scene.add(mesh);
    S.colliders.push({ x: h.x, z: h.z, halfW: 23, halfD: 20 });

    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 0.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    marker.position.set(h.x + 25, 0.22, h.z);
    scene.add(marker);

    S.houses.push({ name: h.name, doorX: h.x + 25, doorZ: h.z });
  });

  // 6. Upgraded Player 3D Mesh (Signature Vice-Neo Jacket, Gold Chain, Shades & Articulated Limbs)
  S.player.mesh = GTA7.Models.createHumanMesh({
    isPlayer: true,
    jacketHex: 0x0f172a,
    accentHex: 0xff2a85,
    pantsHex: 0x111827,
    skinHex: 0xe0ac69,
    hairHex: 0x18181b
  });
  S.player.mesh.position.set(S.player.x, 0, S.player.z);
  scene.add(S.player.mesh);

  // 7. Spawn 3D Vehicles (Including Helicopter & Fighter Jet on Airpad)
  const spawnVehicle = (type, name, x, z, yaw, color, maxSpeed) => {
    const mesh = GTA7.Models.createVehicleMesh(type, color);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);

    S.vehicles.push({
      type,
      name,
      x,
      y: 0,
      z,
      yaw,
      speed: 0,
      maxSpeed,
      mesh,
      sirenOn: false,
      aiState: type === 'tram' ? 'tram_route' : type === 'bus' ? 'bus_route' : 'patrol',
      waypointIdx: 1,
      stopTimer: 0,
      targetPed: null
    });
  };

  spawnVehicle('sedan', 'Banshee GT Supercar', -100, -140, 0, 0xff2a85, 1.85);
  spawnVehicle('sedan', 'Comet Retro Turbo', -140, -100, Math.PI / 2, 0x38bdf8, 1.75);
  spawnVehicle('sedan', 'Downtown Taxi', 100, -50, 0, 0xfacc15, 1.45);
  spawnVehicle('police', 'LSPD Interceptor', -145, 0, Math.PI / 2, 0x0f172a, 1.9);
  spawnVehicle('police', 'LSPD Highway Unit', 100, 140, Math.PI, 0x0f172a, 1.9);
  spawnVehicle('ambulance', 'All Saints EMS', 150, -200, -Math.PI / 2, 0xf8fafc, 1.65);
  spawnVehicle('tram', 'Vice-Neo Metro Tram', -300, -300, Math.PI / 2, 0x0284c7, 0.95);
  spawnVehicle('bus', 'City Express Bus', -100, -100, Math.PI / 2, 0xf59e0b, 0.85);

  // Airport Airpad Fleet: Helicopter on Helipad, Fighter Jet & Jumbo Jet on Runway/Apron
  spawnVehicle('helicopter', 'LSPD Buzzard Chopper', 520, -180, -Math.PI / 2, 0x0f172a, 2.35);
  spawnVehicle('jet', 'P-996 Lazer Fighter Jet', 535, 140, 0, 0x475569, 4.4);
  spawnVehicle('plane', 'GTA-747 Airliner', 630, -220, 0, 0xf8fafc, 3.2);

  // 8. Spawn 32 Upgraded Articulated Pedestrians with Diverse Outfits & Skin Tones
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

    S.pedestrians.push({
      x: px,
      z: pz,
      yaw: Math.random() * Math.PI * 2,
      speed: 0.14 + Math.random() * 0.08,
      state: 'walking',
      health: 100,
      walkCycle: Math.random() * 10,
      turnTimer: 60 + Math.floor(Math.random() * 120),
      mesh
    });
  }

  document.getElementById('btn-sleep').addEventListener('click', () => {
    S.timeOfDay = (S.timeOfDay + 6) % 24;
    S.player.health = S.player.maxHealth;
    document.getElementById('house-status').textContent = 'Slept 6 Hours • Health 100%';
  });

  document.getElementById('btn-exit-house').addEventListener('click', () => {
    GTA7.exitHouse();
  });
};

// Q-Key Melee Punch Handler
GTA7.triggerPunch = function () {
  const S = GTA7.State;
  const p = S.player;

  if (p.inVehicle || p.insideHouse || p.punchTimer > 0) return;

  p.punchTimer = 16;
  p.punchHand = p.punchHand === 'right' ? 'left' : 'right';

  // Reach slightly ahead of player facing direction
  const strikeX = p.x + Math.sin(p.yaw) * 2.4;
  const strikeZ = p.z + Math.cos(p.yaw) * 2.4;

  for (const ped of S.pedestrians) {
    if (ped.state === 'injured') continue;
    const dist = Math.hypot(ped.x - strikeX, ped.z - strikeZ);
    if (dist < 3.4) {
      // Knockback + Knockout
      ped.x += Math.sin(p.yaw) * 2.2;
      ped.z += Math.cos(p.yaw) * 2.2;
      ped.state = 'injured';
      p.wantedLevel = Math.min(5, p.wantedLevel + 1);
      break;
    }
  }
};

GTA7.handleInteract = function () {
  const S = GTA7.State;
  const p = S.player;

  if (p.insideHouse) {
    GTA7.exitHouse();
    return;
  }

  if (p.inVehicle) {
    const v = p.inVehicle;
    p.x = v.x + Math.cos(v.yaw) * 5.5;
    p.z = v.z - Math.sin(v.yaw) * 5.5;
    p.y = 0;
    p.inVehicle = null;
    p.mesh.visible = true;
    if (v.type === 'tram') v.aiState = 'tram_route';
    if (v.type === 'bus') v.aiState = 'bus_route';
    return;
  }

  for (const h of S.houses) {
    if (Math.hypot(p.x - h.doorX, p.z - h.doorZ) < 6) {
      p.insideHouse = h;
      p.health = p.maxHealth;
      document.getElementById('house-title').textContent = h.name;
      document.getElementById('house-modal').classList.remove('hidden');
      return;
    }
  }

  let closest = null;
  let minDist = 12;
  for (const v of S.vehicles) {
    const dist = Math.hypot(v.x - p.x, v.z - p.z);
    if (dist < minDist) {
      minDist = dist;
      closest = v;
    }
  }

  if (closest) {
    p.inVehicle = closest;
    p.mesh.visible = false;
    closest.aiState = 'player_driven';

    if (closest.type === 'police' && p.wantedLevel < 2) {
      p.wantedLevel = 2;
      closest.sirenOn = true;
    }
  }
};

GTA7.exitHouse = function () {
  const p = GTA7.State.player;
  p.insideHouse = null;
  document.getElementById('house-modal').classList.add('hidden');
};

GTA7.getDistrictName = function (x, z) {
  if (x > 360) return 'GTA 7 INTL AIRPORT';
  if (z > 140 && x < 60) return 'PALM RESIDENTIAL';
  if (x > 130 && z < -130) return 'ALL SAINTS MEDICAL';
  return 'VICE-NEO DOWNTOWN';
};
