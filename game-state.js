window.GTA7 = window.GTA7 || {};

GTA7.State = {
  scene: null,
  camera: null,
  sirenTick: 0,
  timeOfDay: 19.3,
  skyDome: null,
  pendingDispatch: null,
  keys: {},
  mouse: {
    lookOffset: 0,
    pitch: 0.24,
    isDragging: false,
    lastX: 0,
    lastY: 0
  },
  player: {
    name: 'Vanguard',
    x: 150,
    y: 0,
    z: -180,
    yaw: 0,
    vy: 0,
    speed: 0.42,
    turnSpeed: 0.045,
    health: 100,
    maxHealth: 100,
    armor: 50,
    money: 25000,
    wantedLevel: 0,
    inVehicle: null,
    isFreefalling: false,
    parachuteOpen: false,
    parachuteMesh: null,
    currentWeapon: 'fists',
    ownedWeapons: ['fists', 'pistol'],
    currentThrowable: 'frag',
    throwables: {
      frag: 3,
      flash: 2,
      smoke: 2
    },
    smokeConcealTimer: 0,
    fireCooldown: 0,
    meleeTimer: 0,
    meleeType: null,
    punchHand: 'right',
    walkCycle: 0,
    activeModal: null,
    appearance: {
      jacketHex: 0x38bdf8,
      accentHex: 0xf43f5e,
      skinHex: 0xf1c27d,
      hairHex: 0x1e293b
    },
    mesh: null
  },
  vehicles: [],
  pedestrians: [],
  cops: [],
  bullets: [],
  grenades: [],
  smokeClouds: [],
  streetLamps: [],
  colliders: [],
  roofs: [],
  interactiveSpots: [],
  aimTargets: [],
  tramTrack: [],
  busRoute: []
};

GTA7.getDistrictName = function (x, z) {
  if (x <= -3420 && GTA7.Block3 && Array.isArray(GTA7.Block3.districts)) {
    for (const d of GTA7.Block3.districts) {
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        return d.name;
      }
    }
    return 'APEX COAST & BAY';
  }

  if (x <= -380 && GTA7.Block2 && Array.isArray(GTA7.Block2.districts)) {
    for (const d of GTA7.Block2.districts) {
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        return d.name;
      }
    }
    return 'NEW LEONIDA COUNTY';
  }

  if (x > 385) return 'FORT VANGUARD AIRBASE';
  if (z < -120) return 'VICE-NEO NORTH';
  if (z > 120) return 'VICE-NEO SOUTH';
  return 'VICE-NEO DOWNTOWN';
};

GTA7.reportCrimeAt = function (x, z) {
  const S = GTA7.State;
  const p = S.player;
  if (!p || p.smokeConcealTimer > 0) return;

  if (!S.pendingDispatch) {
    S.pendingDispatch = {
      x,
      z,
      timer: 180
    };
  } else {
    S.pendingDispatch.timer = Math.min(S.pendingDispatch.timer, 120);
  }
};

GTA7.spawnBullet = function (x, y, z, yaw, speed, damage, owner = 'player', explosive = false, customVel = null) {
  const S = GTA7.State;
  if (!S.scene) return;

  const radius = explosive ? 0.55 : owner === 'player' ? 0.22 : 0.2;
  const color = explosive ? 0xf97316 : owner === 'player' ? 0xfef08a : 0xff4d4d;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 8, 8),
    new THREE.MeshBasicMaterial({ color })
  );
  mesh.position.set(x, y, z);
  S.scene.add(mesh);

  const vx = customVel && typeof customVel.vx === 'number' ? customVel.vx : Math.sin(yaw) * speed;
  const vy = customVel && typeof customVel.vy === 'number' ? customVel.vy : 0;
  const vz = customVel && typeof customVel.vz === 'number' ? customVel.vz : Math.cos(yaw) * speed;

  S.bullets.push({
    x,
    y,
    z,
    yaw,
    speed,
    vx,
    vy,
    vz,
    damage,
    owner,
    explosive,
    life: explosive ? 130 : 95,
    mesh
  });

  if (GTA7.Audio && typeof GTA7.Audio.playGunshot === 'function') {
    GTA7.Audio.playGunshot(explosive ? 'rpg' : owner === 'player' ? S.player.currentWeapon : 'pistol');
  }
};
