window.GTA7 = window.GTA7 || {};

GTA7.State = {
  worldWidth: 4000,
  worldHeight: 4000,
  camera: {
    x: 0,
    y: 0,
    zoom: 1
  },
  keys: {},
  player: {
    x: 1150,
    y: 1150,
    width: 18,
    height: 18,
    angle: 0,
    speed: 3.4,
    health: 100,
    maxHealth: 100,
    money: 5000,
    wantedLevel: 0,
    wantedTimer: 0,
    inVehicle: null
  },
  buildings: [],
  roads: [],
  tramTrack: [],
  tramStations: [],
  vehicles: [],
  pedestrians: [],
  particles: [],
  sirenTick: 0
};

// Input listeners
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  GTA7.State.keys[key] = true;

  if (key === 'e') {
    GTA7.toggleVehicle();
  }
  if (key === 'c') {
    GTA7.State.player.wantedLevel = 0;
  }
});

window.addEventListener('keyup', (e) => {
  GTA7.State.keys[e.key.toLowerCase()] = false;
});
