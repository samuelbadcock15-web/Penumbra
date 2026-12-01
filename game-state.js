window.GTA7 = window.GTA7 || {};

GTA7.State = {
  worldSize: 1600, // 3D world coordinates from -800 to +800
  timeOfDay: 18.5, // 24-hour clock (18.5 = Sunset)
  keys: {},
  mouse: {
    yaw: 0,
    pitch: 0.32,
    isDown: false
  },
  player: {
    x: -120,
    y: 0,
    z: -120,
    yaw: 0,
    speed: 0.55,
    health: 100,
    maxHealth: 100,
    money: 25000,
    wantedLevel: 0,
    inVehicle: null,
    insideHouse: null,
    mesh: null
  },
  colliders: [], // Bounding boxes for buildings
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

// Mouse camera orbit controls
window.addEventListener('mousedown', () => {
  GTA7.State.mouse.isDown = true;
});
window.addEventListener('mouseup', () => {
  GTA7.State.mouse.isDown = false;
});
window.addEventListener('mousemove', (e) => {
  if (GTA7.State.mouse.isDown) {
    GTA7.State.mouse.yaw -= e.movementX * 0.006;
    GTA7.State.mouse.pitch = Math.max(0.12, Math.min(1.15, GTA7.State.mouse.pitch + e.movementY * 0.005));
  }
});
