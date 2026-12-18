window.GTA7 = window.GTA7 || {};

GTA7.initBlock3 = function (scene) {
  const S = GTA7.State;
  const B3 = GTA7.Block3;
  const M3 = GTA7.Block3Models;

  if (!S || !B3 || !M3 || !scene) return;
  if (B3._initialized) return;
  B3._initialized = true;

  // 1. Expand ground base across Block 3 (y = -0.14 so it sits cleanly beneath terrain/water)
  const block3Ground = new THREE.Mesh(
    new THREE.PlaneGeometry(5200, 5600),
    new THREE.MeshStandardMaterial({
      map: GTA7.Models.createTerrainTexture(),
      roughness: 0.9,
      metalness: 0.04
    })
  );
  block3Ground.rotation.x = -Math.PI / 2;
  block3Ground.position.set(-5050, -0.14, 0);
  block3Ground.receiveShadow = true;
  block3Ground.raycast = () => {};
  scene.add(block3Ground);

  // 2. Coastline, Sandy Beach, Pier, Dunes, Swamps & Farmland
  M3.createCoastlineAndPier(scene, B3.COAST_X);
  M3.createDuneAndSwampProps(scene, B3.duneZones, B3.swampZones);
  M3.createFarmProps(scene, B3.farmZones);

  // 3. Paved Highway Grid & Connecting Link from Block 2 (x = -3400 to -3800)
  const asphalt = GTA7.Models.createAsphaltTextures();
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    roughnessMap: asphalt.roughnessMap,
    roughness: 0.45,
    metalness: 0.3
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  // East-West coastal/country avenues (spanning x = -5680 to -3400)
  B3.roadZ.forEach((zPos) => {
    const rH = new THREE.Mesh(new THREE.PlaneGeometry(2280, 30), roadMat);
    rH.rotation.x = -Math.PI / 2;
    rH.position.set(-4540, 0.06, zPos);
    rH.receiveShadow = true;
    rH.raycast = () => {};
    scene.add(rH);

    const lH = new THREE.Mesh(new THREE.PlaneGeometry(2260, 0.7), lineMat);
    lH.rotation.x = -Math.PI / 2;
    lH.position.set(-4540, 0.09, zPos);
    lH.raycast = () => {};
    scene.add(lH);
  });

  // North-South highways (spanning z = -2200 to 2200)
  B3.roadX.forEach((xPos) => {
    const rV = new THREE.Mesh(new THREE.PlaneGeometry(30, 4400), roadMat);
    rV.rotation.x = -Math.PI / 2;
    rV.position.set(xPos, 0.07, 0);
    rV.receiveShadow = true;
    rV.raycast = () => {};
    scene.add(rV);

    const lV = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 4380), lineMat);
    lV.rotation.x = -Math.PI / 2;
    lV.position.set(xPos, 0.09, 0);
    lV.raycast = () => {};
    scene.add(lV);
  });

  // Dirt off-road trail segments connecting B3.dirtTrails
  const dirtMat = M3.getMats().dirtTrail;
  for (let i = 0; i < B3.dirtTrails.length; i++) {
    const a = B3.dirtTrails[i];
    const b = B3.dirtTrails[(i + 1) % B3.dirtTrails.length];
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    if (dist > 1600) continue;
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(14, dist), dirtMat);
    trail.rotation.x = -Math.PI / 2;
    trail.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z);
    trail.position.set((a.x + b.x) / 2, 0.05, (a.z + b.z) / 2);
    trail.receiveShadow = true;
    trail.raycast = () => {};
    scene.add(trail);
  }

  // Register Block 3 paved roads into shared ROAD_AXES for traffic & GPS
  if (Array.isArray(GTA7.ROAD_AXES)) {
    [...B3.roadX, ...B3.roadZ].forEach((coord) => {
      if (!GTA7.ROAD_AXES.includes(coord)) GTA7.ROAD_AXES.push(coord);
    });
    GTA7.ROAD_AXES.sort((a, b) => a - b);
  }

  // 4. Spawn Block 3 Buildings, Bank & Interactive Pads
  S.allBuildings = S.allBuildings || [];

  B3.buildings.forEach((b) => {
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

    if (b.interiorType === 'bank') {
      M3.createBankFacadeProps(scene, b.x, b.z, b.w, b.d);
    }

    if (b.modal) {
      const spotX = b.requiresVehicle ? b.x : b.x - b.w * 0.05;
      const spotZ = b.requiresVehicle ? b.z + b.d * 0.56 : b.z;

      const pad = b.requiresVehicle
        ? new THREE.Mesh(
            new THREE.RingGeometry(4.8, 6.5, 32),
            new THREE.MeshBasicMaterial({ color: b.neon, side: THREE.DoubleSide })
          )
        : new THREE.Mesh(
            new THREE.CylinderGeometry(2.8, 2.8, 0.3, 24),
            new THREE.MeshBasicMaterial({ color: b.neon })
          );

      if (b.requiresVehicle) pad.rotation.x = -Math.PI / 2;
      pad.position.set(spotX, 0.25, spotZ);
      pad.raycast = () => {};
      scene.add(pad);

      S.interactiveSpots.push({
        name: b.name,
        modal: b.modal,
        x: spotX,
        z: spotZ,
        radius: b.requiresVehicle ? 10.0 : 7.0,
        requiresVehicle: Boolean(b.requiresVehicle)
      });
    }
  });

  // 5. Helper for Quadbikes, Boats & Coastal/County Vehicles
  const spawnB3Vehicle = (type, name, x, z, yaw, color, maxSpeed, customMesh = null) => {
    const mesh = customMesh || GTA7.Models.createVehicleMesh(type, color);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    S.aimTargets.push(mesh);

    const maxHp = type === 'boat' ? 210 : type === 'quad' ? 115 : 150;
    const veh = {
      type,
      name,
      jurisdiction: 'APEX_COAST',
      x,
      y: 0,
      z,
      yaw,
      speed: 0,
      maxSpeed,
      hp: maxHp,
      maxHp,
      onFire: false,
      burnTimer: 260,
      exploded: false,
      fireMesh: null,
      mesh,
      sirenOn: false,
      aiState: type === 'boat' ? 'boat_route' : 'patrol',
      waypointIdx: 1,
      stopTimer: 0,
      targetPed: null,
      doorsOpen: false,
      officers: [],
      fireCooldown: 0
    };

    S.vehicles.push(veh);
    return veh;
  };

  // Coastal & Bay Boats
  spawnB3Vehicle('boat', 'Apex Harbor Patrol Boat', -5920, -1400, 0, 0xf8fafc, 2.5, M3.createBoatMesh(0xf8fafc, 0x0284c7));
  spawnB3Vehicle('boat', 'Marlin Offshore Speedboat', -6020, 200, 0.2, 0xe11d48, 2.9, M3.createBoatMesh(0xe11d48, 0xfacc15));
  spawnB3Vehicle('boat', 'Bayou Swamp Skiff', -5880, 1450, -0.3, 0x15803d, 2.1, M3.createBoatMesh(0x15803d, 0xfacc15));

  // Sand Dune & Off-Road Quadbikes
  spawnB3Vehicle('quad', 'SandBlaster 450 Quad #1', -5600, -1180, 0.5, 0xf97316, 2.25, M3.createQuadbikeMesh(0xf97316));
  spawnB3Vehicle('quad', 'SandBlaster 450 Quad #2', -5560, 240, -0.4, 0xfacc15, 2.25, M3.createQuadbikeMesh(0xfacc15));
  spawnB3Vehicle('quad', 'Dune Viper 700 Quad #3', -5460, 1320, 1.1, 0xef4444, 2.4, M3.createQuadbikeMesh(0xef4444));
  spawnB3Vehicle('quad', 'Marsh Mudder 4x4 Quad #4', -4840, -1280, -0.8, 0x22c55e, 2.1, M3.createQuadbikeMesh(0x22c55e));
  spawnB3Vehicle('quad', 'FarmTrail Scrambler #5', -3820, -1380, 0.2, 0x38bdf8, 2.15, M3.createQuadbikeMesh(0x38bdf8));

  // Coastal & Farmland Cruisers / Trucks
  spawnB3Vehicle('sedan', 'Apex Reserve Armored Van', -4593.5, -340, 0, 0x1e293b, 1.85);
  spawnB3Vehicle('sedan', 'Coastal Ranger Cruiser', -4606.5, 420, Math.PI, 0x0f766e, 2.0);
  spawnB3Vehicle('sedan', 'Heartland Pickup Truck', -3806.5, -900, 0, 0xb91c1c, 1.75);
  spawnB3Vehicle('sedan', 'Beachfront Convertible', -5406.5, -200, Math.PI / 2, 0x38bdf8, 2.1);

  // 6. Spawn Coastal, Dune & Farmland Pedestrians
  const coastJackets = [0xf97316, 0x38bdf8, 0xfacc15, 0x22c55e, 0xf43f5e, 0xa855f7];
  for (let i = 0; i < 40; i++) {
    const px = -5680 + Math.random() * 2100;
    const pz = -2100 + Math.random() * 4200;
    const mesh = GTA7.Models.createHumanMesh({
      isPlayer: false,
      jacketHex: coastJackets[i % coastJackets.length],
      accentHex: 0xf8fafc,
      skinHex: 0xe0ac69,
      hairHex: 0x18181b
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

  // 7. Inject First Apex Reserve Bank Modal
  GTA7.injectBlock3BankModal();
};

GTA7.injectBlock3BankModal = function () {
  const hud = document.getElementById('hud');
  if (!hud || document.getElementById('bank-modal')) return;

  const p = GTA7.State.player;
  if (typeof p.bankBalance !== 'number') p.bankBalance = 10000;

  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
<div id="bank-modal" style="position:fixed;inset:0;background:rgba(15,23,42,0.84);display:none;align-items:center;justify-content:center;z-index:42;">
<div class="modal-card" style="border-color:#facc15;">
<h2>🏦 FIRST APEX RESERVE BANK</h2>
<p id="bank-status">Vault Balance: $${p.bankBalance.toLocaleString()} • Safe deposit & high-stakes vault operations</p>
<div class="modal-actions grid-actions">
<button id="btn-bank-deposit">Deposit $5,000 to Vault</button>
<button id="btn-bank-withdraw">Withdraw $5,000 from Vault</button>
<button id="btn-bank-heist">Crack Reserve Vault (+$25,000 • +3 Stars)</button>
</div>
<div class="modal-actions" style="margin-top:12px;">
<button id="btn-exit-bank" class="secondary-btn">Exit Bank [R]</button>
</div>
</div>
</div>
`;
  hud.appendChild(wrapper);

  const refreshBankText = (msg) => {
    const el = document.getElementById('bank-status');
    if (el) el.textContent = `Vault Balance: $${p.bankBalance.toLocaleString()} • ${msg}`;
  };

  const setBankVisible = (visible) => {
    const el = document.getElementById('bank-modal');
    if (!el) return;
    el.style.display = visible ? 'flex' : 'none';
    el.classList.toggle('hidden', !visible);
    if (visible) {
      refreshBankText('Safe deposit & high-stakes vault operations');
    }
  };

  const closeBank = () => {
    p.activeModal = null;
    setBankVisible(false);
  };

  if (typeof GTA7.handleInteract === 'function') {
    const prevInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const wasBankOpen = p.activeModal === 'bank';
      prevInteract.apply(this, arguments);
      if (p.activeModal === 'bank') {
        setBankVisible(true);
      } else if (wasBankOpen) {
        setBankVisible(false);
      }
    };
  }

  if (typeof GTA7.closeAllModals === 'function') {
    const prevClose = GTA7.closeAllModals;
    GTA7.closeAllModals = function () {
      prevClose.apply(this, arguments);
      closeBank();
    };
  }

  document.getElementById('btn-bank-deposit').addEventListener('click', () => {
    if (p.money < 5000) {
      refreshBankText('Not enough cash on hand to deposit $5,000.');
      return;
    }
    p.money -= 5000;
    p.bankBalance += 5000;
    refreshBankText('Deposited $5,000 securely.');
  });

  document.getElementById('btn-bank-withdraw').addEventListener('click', () => {
    if (p.bankBalance < 5000) {
      refreshBankText('Insufficient funds in vault.');
      return;
    }
    p.bankBalance -= 5000;
    p.money += 5000;
    refreshBankText('Withdrew $5,000 in cash.');
  });

  document.getElementById('btn-bank-heist').addEventListener('click', () => {
    const S = GTA7.State;
    p.money = (p.money || 0) + 25000;
    const nextStars = Math.min(5, Math.max(3, (p.wantedLevel || 0) + 3));
    p.wantedLevel = nextStars;
    p.wanted = nextStars;
    if (S) {
      S.wantedLevel = nextStars;
      S.wanted = nextStars;
    }
    refreshBankText('VAULT CRACKED! Grabbed $25,000 — alarms triggered (+3 Stars)!');
  });

  document.getElementById('btn-exit-bank').addEventListener('click', closeBank);
};
