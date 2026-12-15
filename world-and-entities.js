window.GTA7 = window.GTA7 || {};

GTA7.initWorld = function (scene) {
  const S = GTA7.State;
  const p = S.player;
  S.scene = scene;

  // Reset dynamic collections on init
  S.vehicles = [];
  S.pedestrians = [];
  S.cops = [];
  S.bullets = [];
  S.grenades = [];
  S.smokeClouds = [];
  S.streetLamps = [];
  S.colliders = [];
  S.roofs = [];
  S.interactiveSpots = [];
  S.aimTargets = [];
  S.tramTrack = [];
  S.busRoute = [];

  // Sky Dome
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(2200, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);
  S.skyDome = skyDome;

  // Block 1 Ground Slab (Vice-Neo & Fort Vanguard Airbase: X [-380 .. 740], Z [-2400 .. 2400])
  const b1Ground = new THREE.Mesh(
    new THREE.BoxGeometry(1120, 2, 4800),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
  );
  b1Ground.position.set(180, -1, 0);
  b1Ground.receiveShadow = true;
  scene.add(b1Ground);

  // Airbase Tarmac strip on eastern Block 1
  const runway = new THREE.Mesh(
    new THREE.BoxGeometry(280, 0.25, 700),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
  );
  runway.position.set(530, 0.12, 0);
  runway.receiveShadow = true;
  scene.add(runway);

  // Block 1 Road Grid
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const axes = GTA7.ROAD_AXES || [-300, -100, 100, 300];
  axes.forEach((ax) => {
    const roadNS = new THREE.Mesh(new THREE.BoxGeometry(22, 0.24, 4800), roadMat);
    roadNS.position.set(ax, 0.12, 0);
    roadNS.receiveShadow = true;
    scene.add(roadNS);

    const roadEW = new THREE.Mesh(new THREE.BoxGeometry(1120, 0.24, 22), roadMat);
    roadEW.position.set(180, 0.12, ax);
    roadEW.receiveShadow = true;
    scene.add(roadEW);
  });

  // Tram & Bus routes in Block 1
  S.tramTrack = [
    { x: -300, z: -300 },
    { x: 300, z: -300 },
    { x: 300, z: 300 },
    { x: -300, z: 300 }
  ];
  S.busRoute = [
    { x: 100, z: -300 },
    { x: 100, z: 300 },
    { x: -100, z: 300 },
    { x: -100, z: -300 }
  ];

  // Block 1 Landmark Buildings & Venues
  const block1Buildings = [
    { name: 'VICE-NEO AMMU-NATION', modal: 'gunstore', x: 150, z: -150, w: 32, h: 20, d: 28, wall: 0x7f1d1d, trim: 0xf87171, radius: 14, requiresVehicle: false },
    { name: 'NEON CUTS HAIR & STYLE', modal: 'style', x: -150, z: -150, w: 30, h: 18, d: 26, wall: 0x4c1d95, trim: 0xc084fc, radius: 14, requiresVehicle: false },
    { name: 'VICE CUSTOMS GARAGE', modal: 'customs', x: 150, z: 150, w: 34, h: 16, d: 28, wall: 0x1e293b, trim: 0xfacc15, radius: 16, requiresVehicle: true },
    { name: 'NEO 24/7 MART', modal: 'shop', x: -150, z: 150, w: 30, h: 16, d: 26, wall: 0x065f46, trim: 0x34d399, radius: 14, requiresVehicle: false },
    { name: 'VANGUARD SAFEHOUSE', modal: 'house', x: 50, z: -200, w: 28, h: 22, d: 26, wall: 0x1e3a8a, trim: 0x4ade80, radius: 14, requiresVehicle: false },
    { name: 'APEX CENTRAL BANK', modal: 'bank', x: -50, z: -50, w: 36, h: 42, d: 32, wall: 0x334155, trim: 0xfacc15, radius: 14, requiresVehicle: false },
    { name: 'STARLIGHT CASINO', modal: 'casino', x: 50, z: 50, w: 40, h: 48, d: 34, wall: 0x581c87, trim: 0xf43f5e, radius: 15, requiresVehicle: false },
    { name: 'IRONWORKS GYM', modal: 'gym', x: -200, z: 50, w: 30, h: 18, d: 26, wall: 0x0c4a6e, trim: 0x38bdf8, radius: 14, requiresVehicle: false },
    { name: 'TURBO FUEL STATION', modal: 'gas', x: 200, z: -50, w: 28, h: 14, d: 24, wall: 0x78350f, trim: 0xfacc15, radius: 15, requiresVehicle: true }
  ];

  block1Buildings.forEach((b) => {
    const mesh = GTA7.Models.createBuildingMesh(b.w, b.h, b.d, b.wall, b.trim, b.modal);
    mesh.position.set(b.x, 0, b.z);
    scene.add(mesh);

    S.colliders.push({ x: b.x, z: b.z, halfW: b.w / 2, halfD: b.d / 2 });
    S.roofs.push({ x: b.x, z: b.z, halfW: b.w / 2, halfD: b.d / 2, topY: b.h });
    S.interactiveSpots.push({
      name: b.name,
      modal: b.modal,
      x: b.x,
      z: b.z + b.d / 2 + 4,
      radius: b.radius,
      requiresVehicle: b.requiresVehicle
    });
  });

  // Tall city towers across Block 1 (including helipad / jump roofs)
  const towers = [
    { x: -250, z: -250, w: 36, h: 78, d: 36, wall: 0x1e293b, trim: 0x38bdf8 },
    { x: 250, z: 250, w: 38, h: 92, d: 38, wall: 0x0f172a, trim: 0xf43f5e },
    { x: -250, z: 250, w: 34, h: 64, d: 34, wall: 0x312e81, trim: 0xfacc15 }
  ];
  towers.forEach((t) => {
    const mesh = GTA7.Models.createBuildingMesh(t.w, t.h, t.d, t.wall, t.trim, '');
    mesh.position.set(t.x, 0, t.z);
    scene.add(mesh);
    S.colliders.push({ x: t.x, z: t.z, halfW: t.w / 2, halfD: t.d / 2 });
    S.roofs.push({ x: t.x, z: t.z, halfW: t.w / 2, halfD: t.d / 2, topY: t.h });
  });

  // Streetlamps along Block 1 roads (can be knocked down / snapped like matchsticks by tanks)
  axes.forEach((ax) => {
    [-220, -40, 160].forEach((offset) => {
      const lx = ax + 12.5;
      const lz = offset;
      const lamp = GTA7.Models.createStreetLampMesh();
      lamp.position.set(lx, 0, lz);
      scene.add(lamp);

      const col = { x: lx, z: lz, halfW: 0.5, halfD: 0.5 };
      S.colliders.push(col);
      lamp.userData.collider = col;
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
      S.streetLamps.push(lamp);
    });
  });

  // Player Character Mesh + Parachute
  const pMesh = GTA7.Models.createHumanMesh({
    isPlayer: true,
    jacketHex: p.appearance.jacketHex,
    accentHex: p.appearance.accentHex,
    skinHex: p.appearance.skinHex,
    hairHex: p.appearance.hairHex
  });
  pMesh.position.set(p.x, p.y, p.z);
  pMesh.rotation.y = p.yaw;
  scene.add(pMesh);
  p.mesh = pMesh;

  const chuteGroup = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 3.2, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, roughness: 0.6 })
  );
  canopy.rotation.x = Math.PI;
  canopy.position.y = 7.5;
  chuteGroup.add(canopy);
  chuteGroup.visible = false;
  pMesh.add(chuteGroup);
  p.parachuteMesh = chuteGroup;

  // Block 1 Vehicles (Tanks, Police Cruisers, Ambulance, Tram, Bus, Sedans, Aircraft)
  const tankSpawns = [
    { name: 'Vanguard Rhino Tank #1', x: 460, z: -120, yaw: Math.PI / 2 },
    { name: 'Vanguard Rhino Tank #2', x: 460, z: 120, yaw: Math.PI / 2 }
  ];
  tankSpawns.forEach((ts) => {
    const tMesh = GTA7.Models.createVehicleMesh('tank', 0x4d7c0f);
    tMesh.position.set(ts.x, 0, ts.z);
    tMesh.rotation.y = ts.yaw;
    scene.add(tMesh);

    S.vehicles.push({
      name: ts.name,
      type: 'tank',
      x: ts.x,
      y: 0,
      z: ts.z,
      yaw: ts.yaw,
      speed: 0,
      maxSpeed: 0.95,
      hp: 1400,
      maxHp: 1400,
      fireCooldown: 0,
      mesh: tMesh
    });
  });

  // Aircraft at Fort Vanguard Airbase
  const jetMesh = GTA7.Models.createVehicleMesh('jet', 0x64748b);
  jetMesh.position.set(540, 0, -220);
  scene.add(jetMesh);
  S.vehicles.push({
    name: 'Hydra Strike Jet',
    type: 'jet',
    x: 540,
    y: 0,
    z: -220,
    yaw: Math.PI / 2,
    speed: 0,
    maxSpeed: 2.8,
    hp: 240,
    maxHp: 240,
    mesh: jetMesh
  });

  const heliMesh = GTA7.Models.createVehicleMesh('helicopter', 0x0284c7);
  heliMesh.position.set(540, 0, 200);
  scene.add(heliMesh);
  S.vehicles.push({
    name: 'Maverick Chopper',
    type: 'helicopter',
    x: 540,
    y: 0,
    z: 200,
    yaw: 0,
    speed: 0,
    maxSpeed: 1.85,
    hp: 200,
    maxHp: 200,
    mesh: heliMesh
  });

  // Tram & City Bus
  const tramMesh = GTA7.Models.createVehicleMesh('tram', 0xfacc15);
  tramMesh.position.set(S.tramTrack[0].x, 0, S.tramTrack[0].z);
  scene.add(tramMesh);
  S.vehicles.push({
    name: 'Vice-Neo Street Tram',
    type: 'tram',
    x: S.tramTrack[0].x,
    y: 0,
    z: S.tramTrack[0].z,
    yaw: Math.PI / 2,
    speed: 0.85,
    maxSpeed: 1.4,
    hp: 320,
    maxHp: 320,
    waypointIdx: 1,
    stopTimer: 0,
    mesh: tramMesh
  });

  const busMesh = GTA7.Models.createVehicleMesh('bus', 0xf97316);
  busMesh.position.set(S.busRoute[0].x, 0, S.busRoute[0].z);
  scene.add(busMesh);
  S.vehicles.push({
    name: 'Metro Express Bus',
    type: 'bus',
    x: S.busRoute[0].x,
    y: 0,
    z: S.busRoute[0].z,
    yaw: 0,
    speed: 0.72,
    maxSpeed: 1.25,
    hp: 260,
    maxHp: 260,
    waypointIdx: 1,
    stopTimer: 0,
    mesh: busMesh
  });

  // Ambulance
  const ambMesh = GTA7.Models.createVehicleMesh('ambulance', 0xf8fafc);
  ambMesh.position.set(106.5, 0, -20);
  scene.add(ambMesh);
  S.vehicles.push({
    name: 'Rescue Ambulance',
    type: 'ambulance',
    x: 106.5,
    y: 0,
    z: -20,
    yaw: 0,
    speed: 0,
    maxSpeed: 1.85,
    hp: 170,
    maxHp: 170,
    sirenOn: false,
    targetPed: null,
    mesh: ambMesh
  });

  // Block 1 Police Cruisers with Officers
  const copSpawns = [
    { x: 93.5, z: -100, yaw: 0 },
    { x: -106.5, z: 100, yaw: Math.PI },
    { x: 293.5, z: 0, yaw: 0 }
  ];
  copSpawns.forEach((sp, idx) => {
    const cMesh = GTA7.Models.createVehicleMesh('police', 0x0f172a);
    cMesh.position.set(sp.x, 0, sp.z);
    cMesh.rotation.y = sp.yaw;
    scene.add(cMesh);

    const cruiser = {
      name: `VCPD Interceptor #${idx + 1}`,
      type: 'police',
      jurisdiction: 'VCPD',
      x: sp.x,
      y: 0,
      z: sp.z,
      yaw: sp.yaw,
      speed: 0,
      maxSpeed: 1.9,
      hp: 160,
      maxHp: 160,
      sirenOn: false,
      doorsOpen: false,
      officers: [],
      mesh: cMesh
    };

    [-1, 1].forEach((side) => {
      const offMesh = GTA7.Models.createHumanMesh({
        isPlayer: false,
        jacketHex: 0x0f172a,
        accentHex: 0x38bdf8,
        skinHex: 0xf1c27d,
        hairHex: 0x090d16
      });
      offMesh.visible = false;
      scene.add(offMesh);
      S.aimTargets.push(offMesh);

      const officer = {
        x: sp.x,
        z: sp.z,
        yaw: sp.yaw,
        side,
        state: 'in_car',
        health: 100,
        stunTimer: 0,
        fireCooldown: 30,
        walkCycle: 0,
        deathTimer: 1080,
        fadeAlpha: 1,
        cruiser,
        mesh: offMesh
      };
      cruiser.officers.push(officer);
      S.cops.push(officer);
    });

    S.vehicles.push(cruiser);
  });

  // Block 1 Traffic Sedans
  const carColors = [0xef4444, 0x38bdf8, 0xfacc15, 0x22c55e, 0xa855f7, 0xec4899];
  axes.forEach((ax, i) => {
    const carMesh = GTA7.Models.createVehicleMesh('sedan', carColors[i % carColors.length]);
    const cz = (i % 2 === 0 ? -1 : 1) * 180;
    const yaw = i % 2 === 0 ? 0 : Math.PI;
    const cx = ax + (yaw === 0 ? -6.5 : 6.5);
    carMesh.position.set(cx, 0, cz);
    carMesh.rotation.y = yaw;
    scene.add(carMesh);

    S.vehicles.push({
      name: 'Vice-Neo Sedan',
      type: 'sedan',
      x: cx,
      y: 0,
      z: cz,
      yaw,
      speed: 0.55,
      maxSpeed: 1.8,
      hp: 130,
      maxHp: 130,
      mesh: carMesh
    });
  });

  // Block 1 Pedestrians
  const pedJackets = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x4ade80, 0xc084fc];
  for (let i = 0; i < 18; i++) {
    const px = -260 + (i % 6) * 110;
    const pz = -220 + Math.floor(i / 6) * 220;
    const pedMesh = GTA7.Models.createHumanMesh({
      isPlayer: false,
      jacketHex: pedJackets[i % pedJackets.length],
      accentHex: 0xffffff,
      skinHex: 0xf1c27d,
      hairHex: 0x1e293b
    });
    pedMesh.position.set(px, 0, pz);
    scene.add(pedMesh);
    S.aimTargets.push(pedMesh);

    S.pedestrians.push({
      x: px,
      z: pz,
      yaw: Math.random() * Math.PI * 2,
      speed: 0.14 + Math.random() * 0.05,
      state: 'walking',
      health: 100,
      deathTimer: 1080,
      fadeAlpha: 1,
      stunTimer: 0,
      walkCycle: Math.random() * 6,
      turnTimer: 60 + Math.floor(Math.random() * 120),
      mesh: pedMesh
    });
  }

  // Initialize Block 2 & Block 3 Worlds and Street Life
  if (typeof GTA7.initBlock2World === 'function') GTA7.initBlock2World(scene);
  if (typeof GTA7.initBlock3World === 'function') GTA7.initBlock3World(scene);
  if (typeof GTA7.initBlock2Life === 'function') GTA7.initBlock2Life(scene);
  if (typeof GTA7.initBlock3Life === 'function') GTA7.initBlock3Life(scene);

  // Venue Modals & Controls
  setupModalsAndControls();
};

function setupModalsAndControls() {
  const S = GTA7.State;
  const p = S.player;
  const backdrop = document.getElementById('modal-backdrop');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  const closeBtn = document.getElementById('modal-close');

  function openModal(spot) {
    if (!backdrop || !titleEl || !bodyEl) return;
    p.activeModal = spot.modal;
    titleEl.textContent = spot.name;
    bodyEl.innerHTML = '';
    backdrop.classList.remove('hidden');

    const addBtn = (label, fn) => {
      const btn = document.createElement('button');
      btn.className = 'modal-btn';
      btn.textContent = label;
      btn.addEventListener('click', fn);
      bodyEl.appendChild(btn);
    };

    if (spot.modal === 'gunstore') {
      [
        { id: 'pistol', label: '9mm Pistol — $500', cost: 500 },
        { id: 'rifle', label: 'Carbine Rifle — $2,500', cost: 2500 },
        { id: 'sniper', label: 'Marksman Sniper — $4,500', cost: 4500 },
        { id: 'rpg', label: 'Rocket Launcher (RPG) — $8,000', cost: 8000 }
      ].forEach((w) => {
        addBtn(w.label, () => {
          if (p.money >= w.cost) {
            p.money -= w.cost;
            if (!p.ownedWeapons.includes(w.id)) p.ownedWeapons.push(w.id);
            p.currentWeapon = w.id;
            closeModal();
          }
        });
      });
      addBtn('+3 Frag Grenades — $600', () => {
        if (p.money >= 600) {
          p.money -= 600;
          p.throwables.frag = (p.throwables.frag || 0) + 3;
        }
      });
      addBtn('+50 Body Armor — $750', () => {
        if (p.money >= 750) {
          p.money -= 750;
          p.armor = Math.min(100, p.armor + 50);
        }
      });
    } else if (spot.modal === 'shop') {
      addBtn('Full Health Snack Pack — $250', () => {
        if (p.money >= 250) {
          p.money -= 250;
          p.health = p.maxHealth;
        }
      });
      addBtn('+2 Smoke & +2 Flash Grenades — $500', () => {
        if (p.money >= 500) {
          p.money -= 500;
          p.throwables.smoke = (p.throwables.smoke || 0) + 2;
          p.throwables.flash = (p.throwables.flash || 0) + 2;
        }
      });
    } else if (spot.modal === 'customs' || spot.modal === 'gas') {
      addBtn('Repair & Refuel Current Vehicle — $400', () => {
        if (p.inVehicle && p.money >= 400) {
          p.money -= 400;
          p.inVehicle.hp = p.inVehicle.maxHp || 160;
          p.inVehicle.onFire = false;
          p.inVehicle.exploded = false;
          p.inVehicle.mesh.visible = true;
          p.inVehicle.mesh.scale.set(1, 1, 1);
          closeModal();
        }
      });
    } else if (spot.modal === 'house') {
      addBtn('Rest & Clear Wanted Level — FREE', () => {
        p.health = p.maxHealth;
        p.wantedLevel = 0;
        S.pendingDispatch = null;
        closeModal();
      });
    } else if (spot.modal === 'bank') {
      addBtn('Withdraw $5,000 Cash Bonus', () => {
        p.money += 5000;
      });
    } else if (spot.modal === 'casino') {
      addBtn('High-Roller Spin ($1,000 -> up to $5,000)', () => {
        if (p.money >= 1000) {
          p.money -= 1000;
          if (Math.random() < 0.45) p.money += 3500;
        }
      });
    } else if (spot.modal === 'gym') {
      addBtn('Sprint & Stamina Conditioning (+20 Max HP) — $1,000', () => {
        if (p.money >= 1000) {
          p.money -= 1000;
          p.maxHealth = Math.min(200, p.maxHealth + 20);
          p.health = p.maxHealth;
        }
      });
    } else if (spot.modal === 'style') {
      addBtn('Cycle Jacket Style', () => {
        const colors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x10b981, 0xc084fc];
        const next = colors[(colors.indexOf(p.appearance.jacketHex) + 1) % colors.length];
        p.appearance.jacketHex = next;
        if (p.mesh && p.mesh.userData.materials && p.mesh.userData.materials[1]) {
          p.mesh.userData.materials[1].color.setHex(next);
        }
      });
    }
  }

  function closeModal() {
    p.activeModal = null;
    if (backdrop) backdrop.classList.add('hidden');
  }

  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  function firePlayerWeapon() {
    if (p.activeModal || p.fireCooldown > 0) return;

    if (p.inVehicle && p.inVehicle.type === 'tank') {
      const t = p.inVehicle;
      p.fireCooldown = 42;
      GTA7.spawnBullet(
        t.x + Math.sin(t.yaw) * 7.2,
        2.9,
        t.z + Math.cos(t.yaw) * 7.2,
        t.yaw,
        4.6,
        140,
        'player',
        true
      );
      return;
    }

    const w = p.currentWeapon;
    if (w === 'fists') return;

    const cooldowns = { pistol: 14, rifle: 7, sniper: 38, rpg: 50 };
    const damages = { pistol: 26, rifle: 22, sniper: 95, rpg: 160 };
    const speeds = { pistol: 4.5, rifle: 5.5, sniper: 7.5, rpg: 3.4 };

    p.fireCooldown = cooldowns[w] || 14;
    const muzzleX = p.x + Math.sin(p.yaw) * 1.6;
    const muzzleZ = p.z + Math.cos(p.yaw) * 1.6;
    GTA7.spawnBullet(
      muzzleX,
      p.y + 2.8,
      muzzleZ,
      p.yaw,
      speeds[w] || 4.5,
      damages[w] || 25,
      'player',
      w === 'rpg'
    );
  }

  function throwGrenade() {
    if (p.activeModal || p.inVehicle) return;
    const tType = p.currentThrowable;
    if ((p.throwables[tType] || 0) <= 0) return;

    p.throwables[tType]--;
    const gMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 8, 8),
      new THREE.MeshStandardMaterial({
        color: tType === 'frag' ? 0x16a34a : tType === 'flash' ? 0xf8fafc : 0x94a3b8
      })
    );
    const gx = p.x + Math.sin(p.yaw) * 1.5;
    const gz = p.z + Math.cos(p.yaw) * 1.5;
    gMesh.position.set(gx, p.y + 2.4, gz);
    S.scene.add(gMesh);

    S.grenades.push({
      type: tType,
      x: gx,
      y: p.y + 2.4,
      z: gz,
      vx: Math.sin(p.yaw) * 1.25,
      vy: 0.45,
      vz: Math.cos(p.yaw) * 1.25,
      fuse: 95,
      mesh: gMesh
    });
  }

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    S.keys[key] = true;

    if (key === 'escape' && p.activeModal) {
      closeModal();
      return;
    }
    if (p.activeModal) return;

    if (key === '1' && p.ownedWeapons.includes('fists')) p.currentWeapon = 'fists';
    if (key === '2' && p.ownedWeapons.includes('pistol')) p.currentWeapon = 'pistol';
    if (key === '3' && p.ownedWeapons.includes('rifle')) p.currentWeapon = 'rifle';
    if (key === '4' && p.ownedWeapons.includes('sniper')) p.currentWeapon = 'sniper';
    if (key === '5') {
      if (p.ownedWeapons.includes('rpg')) {
        const order = ['fists', 'pistol', 'rifle', 'sniper', 'rpg'];
        p.currentWeapon = order[(order.indexOf(p.currentWeapon) + 1) % order.length];
      } else {
        const tOrder = ['frag', 'flash', 'smoke'];
        p.currentThrowable = tOrder[(tOrder.indexOf(p.currentThrowable) + 1) % tOrder.length];
      }
    }
    if (key === 'g') throwGrenade();
    if (key === 'f') firePlayerWeapon();

    if (!p.inVehicle && !p.isFreefalling) {
      if (key === 'q' && p.meleeTimer <= 0) {
        p.meleeTimer = 15;
        p.meleeType = 'punch';
        p.punchHand = p.punchHand === 'right' ? 'left' : 'right';
      } else if (key === 'e' && p.meleeTimer <= 0) {
        p.meleeTimer = 20;
        p.meleeType = 'kick';
      }
    }

    if (key === 'r') {
      if (p.isFreefalling) {
        if (!p.parachuteOpen) {
          p.parachuteOpen = true;
          if (p.parachuteMesh) p.parachuteMesh.visible = true;
        }
        return;
      }

      if (p.inVehicle) {
        // Check vehicle-entry interactive spot first
        for (const spot of S.interactiveSpots) {
          if (spot.requiresVehicle && Math.hypot(p.inVehicle.x - spot.x, p.inVehicle.z - spot.z) < spot.radius) {
            openModal(spot);
            return;
          }
        }

        // Exit vehicle
        const v = p.inVehicle;
        if (v.type === 'police') v.aiState = 'player_driven';
        p.inVehicle = null;
        p.mesh.visible = true;
        p.x = v.x - Math.cos(v.yaw) * 3.4;
        p.z = v.z + Math.sin(v.yaw) * 3.4;
        p.y = v.y || 0;
        p.mesh.position.set(p.x, p.y, p.z);
      } else {
        // Check on-foot interactive spot first
        for (const spot of S.interactiveSpots) {
          if (!spot.requiresVehicle && Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius) {
            openModal(spot);
            return;
          }
        }

        // Otherwise board nearest vehicle within 13 units
        for (const v of S.vehicles) {
          if (v.exploded) continue;
          if (Math.hypot(v.x - p.x, v.z - p.z) < 13) {
            if (v.type === 'sedan' && Math.abs(v.speed) > 0.15 && typeof GTA7.ejectDriverFromVehicle === 'function') {
              GTA7.ejectDriverFromVehicle(v);
            }
            p.inVehicle = v;
            p.mesh.visible = false;
            if (v.type === 'police') v.aiState = 'player_driven';
            break;
          }
        }
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    S.keys[e.key.toLowerCase()] = false;
  });

  window.addEventListener('mousedown', (e) => {
    if (p.activeModal) return;
    if (e.target && e.target.tagName === 'CANVAS') {
      S.mouse.isDragging = true;
      S.mouse.lastX = e.clientX;
      S.mouse.lastY = e.clientY;
      if (e.button === 0) firePlayerWeapon();
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!S.mouse.isDragging || p.activeModal) return;
    const dx = e.clientX - S.mouse.lastX;
    const dy = e.clientY - S.mouse.lastY;
    S.mouse.lastX = e.clientX;
    S.mouse.lastY = e.clientY;
    S.mouse.lookOffset -= dx * 0.006;
    S.mouse.pitch = Math.max(-0.25, Math.min(0.85, S.mouse.pitch + dy * 0.004));
  });

  window.addEventListener('mouseup', () => {
    S.mouse.isDragging = false;
  });
}
