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
    activeModal: null, // 'house' | 'gunstore' | 'style' | 'customs' | 'shop'
    activeHouse: null,
    isFreefalling: false,
    parachuteOpen: false,
    parachuteMesh: null,
    mesh: null,
    walkCycle: 0,
    meleeTimer: 0,
    meleeType: 'punch',
    punchHand: 'right',
    weapons: ['fists', 'pistol'],
    currentWeapon: 'pistol',
    throwables: { frag: 3, flash: 2, smoke: 2 },
    currentThrowable: 'frag',
    fireCooldown: 0,
    throwCooldown: 0
  },
  pendingDispatch: null,
  colliders: [],
  houses: [],
  stations: [], // Interactive counters/garages inside & outside buildings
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

  // R = Universal Interact (Enter/Bail Out Vehicle, Deploy Chute, Use Store/Barber/Customs Counters)
  if (key === 'r') {
    GTA7.handleInteract();
  }

  // Q = Punch when on foot (Ascend in Air)
  if (key === 'q') {
    GTA7.triggerMelee('punch');
  }

  // E = Kick when on foot (Descend in Air)
  if (key === 'e') {
    GTA7.triggerMelee('kick');
  }

  // F = Fire Weapon
  if (key === 'f') {
    GTA7.firePlayerWeapon();
  }

  // G = Throw Grenade (Frag / Flashbang / Smoke), Tab = Cycle Throwable
  if (key === 'g') {
    GTA7.throwGrenade();
  }
  if (key === 'tab') {
    e.preventDefault();
    const order = ['frag', 'flash', 'smoke'];
    const cur = GTA7.State.player.currentThrowable;
    GTA7.State.player.currentThrowable = order[(order.indexOf(cur) + 1) % order.length];
  }

  // Weapon hotkeys 1-7
  if (['1', '2', '3', '4', '5', '6', '7'].includes(key)) {
    const idx = parseInt(key, 10) - 1;
    const wList = GTA7.State.player.weapons;
    if (wList[idx]) {
      GTA7.State.player.currentWeapon = wList[idx];
    }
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
