window.GTA7 = {
  // Core Three.js references
  scene: null,
  camera: null,
  renderer: null,
  clock: new THREE.Clock(),
  hemiLight: null,
  sunLight: null,

  // World dimensions & constants
  worldSize: 1600,
  roadWidth: 22,
  sidewalkWidth: 6,
  blockSize: 120,
  waterLevel: -1.4,

  // Player state
  player: null,
  playerState: {
    x: 0,
    y: 0,
    z: 24,
    rotY: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 14,
    sprintMult: 1.55,
    onGround: true,
    health: 100,
    maxHealth: 100,
    armor: 0,
    maxArmor: 100,
    money: 25000,
    wanted: 0,
    wantedTimer: 0,
    dispatchActive: false,
    dispatchTimer: 0,
    inVehicle: null,
    weapon: "fists",
    weapons: {
      fists: true,
      pistol: false,
      shotgun: false,
      rifle: false,
      sniper: false,
      rpg: false
    },
    throwableType: "frag",
    throwables: {
      frag: 3,
      flash: 2,
      smoke: 2
    },
    parachuteOpen: false,
    freefalling: false,
    hairColor: 0x090d16,
    outfit: "casual",
    meleeCooldown: 0,
    shootCooldown: 0,
    throwCooldown: 0
  },

  // Time of day (hours 0 - 24)
  timeOfDay: 18.5,

  // Input tracking
  keys: {},
  mouseDown: false,

  // World entity arrays
  buildings: [],
  colliders: [],
  vehicles: [],
  peds: [],
  cops: [],
  projectiles: [],
  grenades: [],
  particles: [],
  interactables: [],
  lights: [],

  // Active modal tracking
  activeModal: null,

  // Utility: check if (x, z) is in ocean/water area
  isWaterAt(x, z) {
    // East beachfront ocean + south bay
    return x > 220 || z > 240;
  },

  // Utility: district label based on coordinates
  getDistrictName(x, z) {
    if (x > 200) return "VICE-NEO BEACH";
    if (z > 190) return "BAYFRONT MARINA";
    if (x < -140 && z < -120) return "INDUSTRIAL DOCKS";
    if (x > 60 && z < -80) return "PALM HEIGHTS";
    if (x < -60 && z > 60) return "NEON QUARTER";
    return "VICE-NEO DOWNTOWN";
  },

  // Utility: close all shop/interaction modals
  closeAllModals() {
    const ids = [
      "house-modal",
      "gunstore-modal",
      "style-modal",
      "customs-modal",
      "shop-modal"
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
    this.activeModal = null;
  },

  // Utility: add or remove money safely
  addMoney(amount) {
    this.playerState.money = Math.max(0, this.playerState.money + amount);
    const el = document.getElementById("money-display");
    if (el) {
      el.textContent = "$" + this.playerState.money.toLocaleString();
    }
  },

  // Utility: update wanted stars & dispatch alert
  setWanted(level) {
    this.playerState.wanted = Math.max(0, Math.min(5, Math.floor(level)));
    if (this.playerState.wanted > 0) {
      this.playerState.wantedTimer = 28;
      this.playerState.dispatchActive = true;
      this.playerState.dispatchTimer = 7.0;
    } else {
      this.playerState.wantedTimer = 0;
      this.playerState.dispatchActive = false;
      this.playerState.dispatchTimer = 0;
    }
    this.updateWantedHUD();
  },

  updateWantedHUD() {
    const el = document.getElementById("wanted-stars");
    if (el) {
      const filled = "★".repeat(this.playerState.wanted);
      const empty = "☆".repeat(5 - this.playerState.wanted);
      el.textContent = filled + empty;
    }
    const alert = document.getElementById("dispatch-alert");
    if (alert) {
      if (this.playerState.dispatchActive && this.playerState.dispatchTimer > 0) {
        alert.classList.remove("hidden");
        alert.textContent = `911 DISPATCH IN ${this.playerState.dispatchTimer.toFixed(1)}s — LEAVE AREA!`;
      } else {
        alert.classList.add("hidden");
      }
    }
  },

  // Initialize Three.js scene, camera, renderer, lights
  initEngine() {
    const container = document.getElementById("canvas-container");
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b1233);
    this.scene.fog = new THREE.FogExp2(0x1b1233, 0.0028);

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.5,
      1400
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = false;
    container.innerHTML = "";
    container.appendChild(this.renderer.domElement);

    // Ambient hemisphere lighting
    this.hemiLight = new THREE.HemisphereLight(0xff8ccf, 0x1e1b4b, 0.95);
    this.scene.add(this.hemiLight);

    // Primary sun/moon directional light
    this.sunLight = new THREE.DirectionalLight(0xffc994, 1.1);
    this.sunLight.position.set(160, 220, 120);
    this.scene.add(this.sunLight);

    window.addEventListener("resize", () => {
      if (!this.camera || !this.renderer) return;
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  },

  // Simple AABB collider registration
  addCollider(minX, maxX, minZ, maxZ, tag = "solid") {
    this.colliders.push({ minX, maxX, minZ, maxZ, tag });
  },

  // Check point-circle vs AABB collision
  collidesAt(x, z, radius = 0.7) {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  },

  // Register interactive zone (shops, safehouse, etc.)
  addInteractable(x, z, radius, label, onInteract) {
    this.interactables.push({ x, z, radius, label, onInteract });
  }
};

// Boot engine immediately on script load
window.GTA7.initEngine();
