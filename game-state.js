window.GTA7 = window.GTA7 || {};

GTA7.State = {
  worldSize: 1600,
  timeOfDay: 18.5,
  keys: {},
  mouse: {
    lookOffset: 0,
    pitch: 0.28,
    isDown: false
  },
  player: {
    x: -120,
    y: 0,
    z: -120,
    vy: 0,
    yaw: 0,
    speed: 0.55,
    turnSpeed: 0.048,
    health: 100,
    maxHealth: 100,
    armor: 0,
    money: 25000,
    wantedLevel: 0,
    inVehicle: null,
    activeModal: null, // 'house' | 'gunstore' | 'style' | 'customs' | 'shop' | null
    activeBuilding: null,
    isFreefalling: false,
    parachuteOpen: false,
    parachuteMesh: null,
    mesh: null,
    walkCycle: 0,
    meleeTimer: 0,
    meleeType: 'punch',
    punchHand: 'right',
    weapons: ['fists', 'pistol'],
    currentWeapon: 'fists',
    fireCooldown: 0,
    throwables: { frag: 3, flash: 2, smoke: 2 },
    currentThrowable: 'frag',
    smokeConcealTimer: 0
  },
  pendingDispatch: null,
  colliders: [],
  interactiveSpots: [],
  tramTrack: [],
  busRoute: [],
  vehicles: [],
  pedestrians: [],
  cops: [],
  bullets: [],
  grenades: [],
  smokeClouds: [],
  sirenTick: 0
};

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  GTA7.State.keys[key] = true;

  // R = Universal Interact (Vehicles, Parachute, Interiors & Shops)
  if (key === 'r') {
    GTA7.handleInteract();
  }

  // Q = Punch on foot (Ascend in Air)
  if (key === 'q') {
    GTA7.triggerMelee('punch');
  }

  // E = Kick on foot (Descend in Air)
  if (key === 'e') {
    GTA7.triggerMelee('kick');
  }

  // F = Shoot equipped weapon
  if (key === 'f') {
    GTA7.firePlayerWeapon();
  }

  // G = Throw equipped Grenade / Flashbang / Smoke Grenade
  if (key === 'g') {
    GTA7.throwGrenade();
  }

  // 1-4 = Switch Firearm
  if (['1', '2', '3', '4'].includes(key)) {
    const idx = parseInt(key, 10) - 1;
    const wList = GTA7.State.player.weapons;
    if (wList[idx]) {
      GTA7.State.player.currentWeapon = wList[idx];
    }
  }

  // 5 = Cycle Throwable Type (Frag -> Flashbang -> Smoke)
  if (key === '5') {
    const types = ['frag', 'flash', 'smoke'];
    const p = GTA7.State.player;
    const nextIdx = (types.indexOf(p.currentThrowable) + 1) % types.length;
    p.currentThrowable = types[nextIdx];
  }

  if (key === 'c') {
    GTA7.State.player.wantedLevel = 0;
    GTA7.State.pendingDispatch = null;
  }
  if (key === 't') {
    GTA7.State.timeOfDay = (GTA7.State.timeOfDay + 4) % 24;
  }
});

window.addEventListener('keyup', (e) => {
  GTA7.State.keys[e.key.toLowerCase()] = false;
});

window.addEventListener('mousedown', (e) => {
  if (e.target.tagName === 'BUTTON') return;
  GTA7.State.mouse.isDown = true;
  if (e.button === 0) {
    GTA7.firePlayerWeapon();
  }
});
window.addEventListener('mouseup', () => {
  GTA7.State.mouse.isDown = false;
  GTA7.State.mouse.lookOffset = 0;
});
window.addEventListener('mousemove', (e) => {
  if (GTA7.State.mouse.isDown) {
    GTA7.State.mouse.lookOffset -= e.movementX * 0.006;
    GTA7.State.mouse.pitch = Math.max(0.12, Math.min(1.1, GTA7.State.mouse.pitch + e.movementY * 0.005));
  }
});
