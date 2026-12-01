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
    money: 25000,
    wantedLevel: 0,
    inVehicle: null,
    insideHouse: null,
    mesh: null,
    walkCycle: 0,
    punchTimer: 0,
    punchHand: 'right'
  },
  colliders: [],
  houses: [],
  tramTrack: [],
  busRoute: [],
  vehicles: [],
  pedestrians: [],
  sirenTick: 0,
  nearestInteractable: null
};

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  GTA7.State.keys[key] = true;

  if (key === 'e') {
    GTA7.handleInteract();
  }
  if (key === 'q') {
    GTA7.triggerPunch();
  }
  if (key === 'c') {
    GTA7.State.player.wantedLevel = 0;
  }
  if (key === 't') {
    GTA7.State.timeOfDay = (GTA7.State.timeOfDay + 4) % 24;
  }
});

window.addEventListener('keyup', (e) => {
  GTA7.State.keys[e.key.toLowerCase()] = false;
});

window.addEventListener('mousedown', () => {
  GTA7.State.mouse.isDown = true;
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
