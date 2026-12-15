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
    yaw: 0,
    speed: 0.55,
    turnSpeed: 0.048,
    health: 100,
    maxHealth: 100,
    armor: 0,
    money: 25000,
    wantedLevel: 0,
    inVehicle: null,
    insideHouse: null,
    insideGunStore: false,
    mesh: null,
    walkCycle: 0,
    meleeTimer: 0,
    meleeType: 'punch', // 'punch' | 'kick'
    punchHand: 'right',
    weapons: ['fists'],
    currentWeapon: 'fists',
    fireCooldown: 0
  },
  pendingDispatch: null, // { x, z, timer } — gives player window to escape before cops trigger
  colliders: [],
  houses: [],
  gunStores: [],
  tramTrack: [],
  busRoute: [],
  vehicles: [],
  pedestrians: [],
  cops: [],
  bullets: [],
  sirenTick: 0
};

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  GTA7.State.keys[key] = true;

  // R = Universal Interact (Enter/Exit Vehicle, House, Gun Store)
  if (key === 'r') {
    GTA7.handleInteract();
  }

  // Q = Punch when on foot (Ascend in Helicopter/Jet is handled continuously in game-loop)
  if (key === 'q') {
    GTA7.triggerMelee('punch');
  }

  // E = Kick when on foot (Descend in Helicopter/Jet is handled continuously in game-loop)
  if (key === 'e') {
    GTA7.triggerMelee('kick');
  }

  // F = Fire weapon
  if (key === 'f') {
    GTA7.firePlayerWeapon();
  }

  // Weapon hotkeys 1-4
  if (['1', '2', '3', '4'].includes(key)) {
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
