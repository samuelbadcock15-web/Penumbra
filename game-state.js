window.GTA7 = window.GTA7 || {};

GTA7.State = {
  worldSize: 1600,
  timeOfDay: 18.5,
  garageLevel: 1,
  maxGarageLevel: 5,
  keys: {},
  mouse: {
    lookOffset: 0,
    pitch: 0.28,
    isDown: false,
    ndcX: 0,
    ndcY: 0,
    hasMoved: false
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
    activeModal: null,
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
  roofs: [],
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

  if (key === 'r' && typeof GTA7.handleInteract === 'function') {
    GTA7.handleInteract();
  }
  if (key === 'q' && typeof GTA7.triggerMelee === 'function') {
    GTA7.triggerMelee('punch');
  }
  if (key === 'e' && typeof GTA7.triggerMelee === 'function') {
    GTA7.triggerMelee('kick');
  }
  if (key === 'f' && typeof GTA7.firePlayerWeapon === 'function') {
    GTA7.firePlayerWeapon(null);
  }
  if (key === 'g' && typeof GTA7.throwGrenade === 'function') {
    GTA7.throwGrenade();
  }

  if (['1', '2', '3', '4'].includes(key)) {
    const idx = parseInt(key, 10) - 1;
    const wList = GTA7.State.player.weapons;
    if (wList[idx]) {
      GTA7.State.player.currentWeapon = wList[idx];
    }
  }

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
  const m = GTA7.State.mouse;
  m.isDown = true;
  m.ndcX = (e.clientX / window.innerWidth) * 2 - 1;
  m.ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
  m.hasMoved = true;

  if (e.button === 0 && typeof GTA7.firePlayerWeapon === 'function') {
    GTA7.firePlayerWeapon({ ndcX: m.ndcX, ndcY: m.ndcY });
  }
});

window.addEventListener('mouseup', () => {
  GTA7.State.mouse.isDown = false;
  GTA7.State.mouse.lookOffset = 0;
});

window.addEventListener('mousemove', (e) => {
  const m = GTA7.State.mouse;
  m.ndcX = (e.clientX / window.innerWidth) * 2 - 1;
  m.ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
  m.hasMoved = true;

  if (m.isDown && e.buttons === 2) {
    m.lookOffset -= e.movementX * 0.006;
    m.pitch = Math.max(0.12, Math.min(1.1, m.pitch + e.movementY * 0.005));
  }
});

window.addEventListener('contextmenu', (e) => e.preventDefault());
