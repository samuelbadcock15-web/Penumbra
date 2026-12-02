window.GTA7 = window.GTA7 || {};

GTA7.initBlock2 = function (scene) {
  const S = GTA7.State;
  const B2 = GTA7.Block2;
  const M2 = GTA7.Block2Models;

  if (!B2 || !M2 || !scene) return;

  // 1. Expand ground terrain coverage to span the 10x Westside Megacity
  const westGround = new THREE.Mesh(
    new THREE.PlaneGeometry(3600, 3600),
    new THREE.MeshStandardMaterial({
      map: GTA7.Models.createTerrainTexture(),
      roughness: 0.9,
      metalness: 0.04
    })
  );
  westGround.rotation.x = -Math.PI / 2;
  westGround.position.set(-2100, -0.02, 0);
  westGround.receiveShadow = true;
  scene.add(westGround);
  S.aimTargets.push(westGround);

  // 2. Build the County River & Twin Golden Bay Suspension Bridges
  M2.createCountyRiverAndBridges(scene);

  // 3. Build New Leonida 10x Road Network
  const asphalt = GTA7.Models.createAsphaltTextures();
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    roughnessMap: asphalt.roughnessMap,
    roughness: 0.44,
    metalness: 0.3
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 }); // Cyan county lane markings

  // East-West avenues (spanning x = -3350 to -480)
  B2.roadZ.forEach((zPos) => {
    const rH = new THREE.Mesh(new THREE.PlaneGeometry(2900, 30), roadMat);
    rH.rotation.x = -Math.PI / 2;
    rH.position.set(-1920, 0.05, zPos);
    rH.receiveShadow = true;
    rH.raycast = () => {};
    scene.add(rH);

    const lH = new THREE.Mesh(new THREE.PlaneGeometry(2880, 0.7), lineMat);
    lH.rotation.x = -Math.PI / 2;
    lH.position.set(-1920, 0.08, zPos);
    lH.raycast = () => {};
    scene.add(lH);
  });

  // North-South boulevards (spanning z = -1350 to 1350)
  B2.roadX.forEach((xPos) => {
    const rV = new THREE.Mesh(new THREE.PlaneGeometry(30, 2700), roadMat);
    rV.rotation.x = -Math.PI / 2;
    rV.position.set(xPos, 0.06, 0);
    rV.receiveShadow = true;
    rV.raycast = () => {};
    scene.add(rV);

    const lV = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2680), lineMat);
    lV.rotation.x = -Math.PI / 2;
    lV.position.set(xPos, 0.08, 0);
    lV.raycast = () => {};
    scene.add(lV);
  });

  // Register Block 2 roads into shared traffic axes so GPS & traffic AI use them
  if (Array.isArray(GTA7.ROAD_AXES)) {
    [...B2.roadX, ...B2.roadZ].forEach((coord) => {
      if (!GTA7.ROAD_AXES.includes(coord)) GTA7.ROAD_AXES.push(coord);
    });
    GTA7.ROAD_AXES.sort((a, b) => a - b);
  }

  // 4. Elevated Monorail Track & Sky-Train
  M2.createElevatedMonorailTrack(scene, B2.monorailRoute);

  const monoMesh = M2.createMonorailTrainMesh();
  monoMesh.position.set(-3200, 17.2, -1200);
  scene.add(monoMesh);
  S.aimTargets.push(monoMesh);

  B2.monorailTrain = {
    type: 'monorail',
    name: 'Leonida Sky-Monorail',
    x: -3200,
    y: 17.2,
    z: -1200,
    yaw: Math.PI / 2,
    speed: 1.45,
    waypointIdx: 1,
    mesh: monoMesh
  };

  // 5. Spawn Buildings, Croft Manor, Casino, Gym, Gas Station & Safehouses
  B2.fuelPumps = [];

  B2.buildings.forEach((b) => {
    const built = GTA7.Models.createWalkInBuilding(b);
    scene.add(built.group);
    S.aimTargets.push(built.group);
    S.colliders.push(...built.colliders);
    if (built.roof) S.roofs.push(built.roof);

    if (b.interiorType === 'mansion') {
      M2.createCroftManorProps(scene, b.x, b.z);
    } else if (b.interiorType === 'gas') {
      const pumps = M2.createGasStationProps(scene, b.x, b.z);
      pumps.forEach((pump) => {
        B2.fuelPumps.push({ x: pump.x, z: pump.z, exploded: false });
      });
    }

    if (b.modal) {
      const spotX = b.requiresVehicle ? b.x : b.x - b.w * 0.05;
      const spotZ = b.requiresVehicle ? b.z + b.d * 0.72 : b.z;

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

  // 6. Spawn NCPD Sheriff Cruisers (with Tan/Green Deputies) & County Vehicles
  const spawnCountyVehicle = (type, name, x, z, yaw, color, maxSpeed, isNcpd = false) => {
    const mesh = isNcpd ? M2.createNcpdCruiserMesh() : GTA7.Models.createVehicleMesh(type, color);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    S.aimTargets.push(mesh);

    const maxHp = type === 'bus' ? 240 : type === 'helicopter' ? 220 : 145;
    const veh = {
      type,
      name,
      jurisdiction: 'NCPD',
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
      aiState: type === 'bus' ? 'bus_route' : 'patrol',
      waypointIdx: 1,
      stopTimer: 0,
      targetPed: null,
      doorsOpen: false,
      officers: [],
      fireCooldown: 0
    };

    if (isNcpd) {
      [-1, 1].forEach((side) => {
        const depMesh = M2.createNcpdDeputyMesh();
        depMesh.visible = false;
        scene.add(depMesh);
        S.aimTargets.push(depMesh);

        const deputy = {
          cruiser: veh,
          jurisdiction: 'NCPD',
          side,
          x,
          z,
          yaw,
          health: 115,
          state: 'in_car',
          deathTimer: 1080,
          fadeAlpha: 1,
          fireCooldown: 28 + Math.floor(Math.random() * 30),
          stunTimer: 0,
          walkCycle: 0,
          mesh: depMesh
        };
        veh.officers.push(deputy);
        S.cops.push(deputy);
      });
    }

    S.vehicles.push(veh);
    return veh;
  };

  // NCPD Sheriff Patrols
  spawnCountyVehicle('police', 'NCPD Sheriff Interceptor #1', -1400, 6.5, Math.PI / 2, 0x065f46, 1.95, true);
  spawnCountyVehicle('police', 'NCPD Sheriff Interceptor #2', -2000, -593.5, Math.PI / 2, 0x065f46, 1.95, true);
  spawnCountyVehicle('police', 'NCPD Highway Patrol #3', -806.5, 220, Math.PI, 0x065f46, 2.0, true);
  spawnCountyVehicle('police', 'NCPD Mirage Strip Unit #4', -1706.5, -240, 0, 0x065f46, 1.95, true);

  // Distinct County Civilian & Luxury Cars
  spawnCountyVehicle('sedan', 'Croft V12 Sovereign', -2860, -880, 0, 0xf8fafc, 2.05, false);
  spawnCountyVehicle('sedan', 'Mirage Diablo Roadster', -1640, -300, Math.PI / 2, 0xe11d48, 2.15, false);
  spawnCountyVehicle('sedan', 'Outlaw Desert Muscle', -1100, -830, Math.PI, 0xf97316, 1.95, false);
  spawnCountyVehicle('sedan', 'Westside Lowrider', -2006.5, 140, 0, 0xa855f7, 1.65, false);
  spawnCountyVehicle('sedan', 'Harbor Cargo Runner', -2600, 6.5, Math.PI / 2, 0x14b8a6, 1.55, false);
  spawnCountyVehicle('bus', 'New Leonida Metro Coach', -2606.5, -606.5, Math.PI / 2, 0x10b981, 0.9, false);
  spawnCountyVehicle('helicopter', 'Croft Estate Heli-7', -2900, -1040, 0, 0x1e293b, 2.45, false);

  // 7. Spawn County Pedestrians
  const westJackets = [0xf43f5e, 0x2dd4bf, 0xfacc15, 0xa855f7, 0xf97316, 0x38bdf8];
  for (let i = 0; i < 36; i++) {
    const px = -3250 + Math.random() * 2650;
    const pz = -1250 + Math.random() * 2500;
    const mesh = GTA7.Models.createHumanMesh({
      isPlayer: false,
      jacketHex: westJackets[i % westJackets.length],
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

  // 8. Inject New Interactive Modals (Casino, Iron Temple Gym, Ron Oil Gas Station)
  GTA7.injectBlock2Modals();
};

GTA7.injectBlock2Modals = function () {
  const hud = document.getElementById('hud');
  if (!hud || document.getElementById('casino-modal')) return;

  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <!-- Royal Mirage Casino Modal -->
    <div id="casino-modal" class="hidden" style="position:fixed;inset:0;background:rgba(15,23,42,0.82);display:flex;align-items:center;justify-content:center;z-index:40;">
      <div class="modal-card" style="border-color:#f43f5e;">
        <h2>🎰 THE ROYAL MIRAGE CASINO</h2>
        <p id="casino-status">Place your bet at the VIP High-Roller Table</p>
        <div class="modal-actions grid-actions">
          <button id="btn-bet-500">Roulette Red/Black ($500)</button>
          <button id="btn-bet-2500">VIP Blackjack ($2,500)</button>
          <button id="btn-jackpot-spin">Mega Slots Spin ($1,000)</button>
          <button id="btn-casino-exclude">Central Self-Exclusion Check</button>
        </div>
        <div class="modal-actions" style="margin-top:12px;">
          <button id="btn-exit-casino" class="secondary-btn">Leave Casino [R]</button>
        </div>
      </div>
    </div>

    <!-- Iron Temple Pro Gym Modal -->
    <div id="gym-modal" class="hidden" style="position:fixed;inset:0;background:rgba(15,23,42,0.82);display:flex;align-items:center;justify-content:center;z-index:40;">
      <div class="modal-card" style="border-color:#38bdf8;">
        <h2>🏋️ IRON TEMPLE PRO GYM</h2>
        <p id="gym-status">Train to increase Max Health, Sprint Speed & Melee Power</p>
        <div class="modal-actions grid-actions">
          <button id="btn-gym-bench">Heavy Bench Press ($100 • +20 Max HP)</button>
          <button id="btn-gym-bag">Heavy Bag Sparring ($100 • +15% Speed)</button>
          <button id="btn-gym-shake">Protein Shake & Heal ($60 • Full HP)</button>
        </div>
        <div class="modal-actions" style="margin-top:12px;">
          <button id="btn-exit-gym" class="secondary-btn">Leave Gym [R]</button>
        </div>
      </div>
    </div>

    <!-- Ron Oil Gas Station Modal -->
    <div id="gas-modal" class="hidden" style="position:fixed;inset:0;background:rgba(15,23,42,0.82);display:flex;align-items:center;justify-content:center;z-index:40;">
      <div class="modal-card" style="border-color:#facc15;">
        <h2>⛽ RON OIL MEGA GAS & DINER</h2>
        <p id="gas-status">Refuel, patch chassis damage, or grab road snacks</p>
        <div class="modal-actions grid-actions">
          <button id="btn-gas-refuel">Full Tank & Nitrous Top-Off ($120)</button>
          <button id="btn-gas-repair">Roadside Mechanic Patch ($200)</button>
          <button id="btn-gas-snack">Highway Coffee & Burger ($45 • +60 HP)</button>
        </div>
        <div class="modal-actions" style="margin-top:12px;">
          <button id="btn-exit-gas" class="secondary-btn">Back to Road [R]</button>
        </div>
      </div>
    </div>
  `;
  hud.appendChild(wrapper);

  const p = GTA7.State.player;
  const closeExtra = () => {
    p.activeModal = null;
    ['casino-modal', 'gym-modal', 'gas-modal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
  };

  // Extend closeAllModals so [R] closes these new modals too
  if (typeof GTA7.closeAllModals === 'function') {
    const origClose = GTA7.closeAllModals;
    GTA7.closeAllModals = function () {
      origClose.apply(this, arguments);
      closeExtra();
    };
  }

  // Casino handlers
  document.getElementById('btn-bet-500').addEventListener('click', () => {
    const st = document.getElementById('casino-status');
    if (p.money < 500) { st.textContent = 'Not enough cash for the $500 table!'; return; }
    p.money -= 500;
    if (Math.random() < 0.48) {
      p.money += 1000;
      st.textContent = 'Roulette landed RED! You won $1,000!';
    } else {
      st.textContent = 'House wins on BLACK. Better luck next spin!';
    }
  });

  document.getElementById('btn-bet-2500').addEventListener('click', () => {
    const st = document.getElementById('casino-status');
    if (p.money < 2500) { st.textContent = 'Need $2,500 for VIP Blackjack!'; return; }
    p.money -= 2500;
    if (Math.random() < 0.46) {
      p.money += 5250;
      st.textContent = 'BLACKJACK! Dealer busted — you won $5,250!';
    } else {
      st.textContent = 'Dealer drew 21! House takes the hand.';
    }
  });

  document.getElementById('btn-jackpot-spin').addEventListener('click', () => {
    const st = document.getElementById('casino-status');
    if (p.money < 1000) { st.textContent = 'Need $1,000 for Mega Slots!'; return; }
    p.money -= 1000;
    const roll = Math.random();
    if (roll < 0.12) {
      p.money += 15000;
      st.textContent = '💎 TRIPLE DIAMOND JACKPOT! You won $15,000!';
    } else if (roll < 0.42) {
      p.money += 2000;
      st.textContent = 'Cherry pair! You won $2,000!';
    } else {
      st.textContent = 'No match — the house edge strikes again!';
    }
  });

  document.getElementById('btn-casino-exclude').addEventListener('click', () => {
    document.getElementById('casino-status').textContent =
      'Self-Exclusion Terminal: "Sorry, Royal Mirage is on a separate license from Vice-Neo!"';
  });
  document.getElementById('btn-exit-casino').addEventListener('click', closeExtra);

  // Gym handlers
  document.getElementById('btn-gym-bench').addEventListener('click', () => {
    const st = document.getElementById('gym-status');
    if (p.money < 100) { st.textContent = 'Need $100 for day pass!'; return; }
    p.money -= 100;
    p.maxHealth = Math.min(250, p.maxHealth + 20);
    p.health = p.maxHealth;
    st.textContent = `Bench Press Complete! Max Health increased to ${p.maxHealth}!`;
  });

  document.getElementById('btn-gym-bag').addEventListener('click', () => {
    const st = document.getElementById('gym-status');
    if (p.money < 100) { st.textContent = 'Need $100 for sparring session!'; return; }
    p.money -= 100;
    p.speed = Math.min(0.85, p.speed * 1.15);
    st.textContent = 'Heavy Bag Session Complete! Sprint Speed boosted +15%!';
  });

  document.getElementById('btn-gym-shake').addEventListener('click', () => {
    const st = document.getElementById('gym-status');
    if (p.money < 60) { st.textContent = 'Need $60 for protein shake!'; return; }
    p.money -= 60;
    p.health = p.maxHealth;
    st.textContent = 'Protein Shake downed! Health 100% restored!';
  });
  document.getElementById('btn-exit-gym').addEventListener('click', closeExtra);

  // Gas station handlers
  document.getElementById('btn-gas-refuel').addEventListener('click', () => {
    const st = document.getElementById('gas-status');
    if (p.money < 120) { st.textContent = 'Need $120 for high-octane fuel!'; return; }
    p.money -= 120;
    if (p.inVehicle) {
      p.inVehicle.maxSpeed = Math.min(3.6, p.inVehicle.maxSpeed * 1.12);
      st.textContent = `${p.inVehicle.name} topped off with 110-Octane Racing Fuel!`;
    } else {
      st.textContent = 'Filled portable jerrycan! (Drive a car onto the pad for speed boost)';
    }
  });

  document.getElementById('btn-gas-repair').addEventListener('click', () => {
    const st = document.getElementById('gas-status');
    if (p.money < 200) { st.textContent = 'Need $200 for mechanic service!'; return; }
    p.money -= 200;
    const targetVeh = p.inVehicle || GTA7.State.vehicles.find((v) => Math.hypot(v.x - p.x, v.z - p.z) < 25);
    if (targetVeh) {
      targetVeh.hp = targetVeh.maxHp;
      targetVeh.onFire = false;
      if (targetVeh.fireMesh) {
        GTA7.State.scene.remove(targetVeh.fireMesh);
        targetVeh.fireMesh = null;
      }
      st.textContent = `${targetVeh.name} patched up and engine cooled!`;
    } else {
      st.textContent = 'No vehicle nearby to repair!';
    }
  });

  document.getElementById('btn-gas-snack').addEventListener('click', () => {
    const st = document.getElementById('gas-status');
    if (p.money < 45) { st.textContent = 'Need $45 for diner combo!'; return; }
    p.money -= 45;
    p.health = Math.min(p.maxHealth, p.health + 60);
    st.textContent = 'Highway Diner Combo eaten! +60 HP!';
  });
  document.getElementById('btn-exit-gas').addEventListener('click', closeExtra);
};
