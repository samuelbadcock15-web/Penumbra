window.GTA7 = window.GTA7 || {};

(function () {
  const TOWER = {
    x: 0,
    z: -200,
    triggerRange: 165,
    floorHeight: 12,
    floors: [1, 2, 3, 4]
  };

  const LIFT = {
    x: TOWER.x + 10,
    z: TOWER.z + 10,
    w: 7.6,
    d: 7.6,
    h: 5.2,
    speed: 0.42
  };

  const WEAPON_RANGES = {
    fists: 3.8,
    pistol: 68,
    shotgun: 40,
    rifle: 110,
    sniper: 185,
    rpg: 130
  };

  const FLOOR_LOADOUTS = {
    1: {
      name: 'FLOOR 1 LOBBY CREW',
      weapon: 'pistol',
      hp: 85,
      fireCooldown: 46,
      bulletSpeed: 3.4,
      damage: 7,
      color: 0x334155,
      accent: 0xf43f5e
    },
    2: {
      name: 'FLOOR 2 BREACHERS',
      weapon: 'shotgun',
      hp: 105,
      fireCooldown: 56,
      bulletSpeed: 3.1,
      damage: 9,
      pellets: 3,
      spread: 0.16,
      color: 0x1e293b,
      accent: 0xf97316
    },
    3: {
      name: 'FLOOR 3 RIFLE SQUAD',
      weapon: 'rifle',
      hp: 120,
      fireCooldown: 38,
      bulletSpeed: 4.3,
      damage: 10,
      color: 0x0f172a,
      accent: 0x38bdf8
    },
    4: {
      name: 'TOP FLOOR BOSS — VIKTOR KANE',
      weapon: 'rpg',
      hp: 240,
      fireCooldown: 54,
      bulletSpeed: 3.8,
      damage: 20,
      explosive: true,
      color: 0x7f1d1d,
      accent: 0xfacc15
    }
  };

  const Siege = {
    armed: false,
    barrierActive: false,
    crewSpawned: false,
    breached: false,
    deviceSecured: false,
    unlockedFloor: 1,
    liftY: 0,
    targetLiftY: 0,
    liftCalled: false,
    liftState: 'IDLE', // 'IDLE' | 'DESCENDING' | 'ASCENDING'
    liftGroup: null,
    liftFloorMat: null,
    liftBeaconMat: null,
    liftButtons: [],
    towerGroup: null,
    barrierColliders: [],
    suppressedColliders: [],
    coverPoints: [],
    enemies: [],
    hostages: [],
    boss: null,
    suitcaseMesh: null,
    deviceCoreMesh: null,
    sparkMesh: null,
    sparkTimer: 0,
    marcus: {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      walkCycle: 0,
      fireCooldown: 0,
      flankSide: 1,
      calloutCooldown: 0,
      mesh: null
    },
    shotOrigin: null,
    bannerEl: null,
    bannerTimer: 0
  };

  function floorY(floorNum) {
    return floorNum * TOWER.floorHeight;
  }

  function ensureBanner() {
    if (Siege.bannerEl) return Siege.bannerEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'starlight-1034-banner';
    el.style.cssText = [
      'position:fixed',
      'top:126px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(15,23,42,0.95)',
      'border:2px solid #f43f5e',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'letter-spacing:0.4px',
      'z-index:31',
      'pointer-events:none',
      'display:none',
      'max-width:92vw',
      'text-align:center',
      'box-shadow:0 8px 24px rgba(0,0,0,0.7)'
    ].join(';');
    hud.appendChild(el);
    Siege.bannerEl = el;
    return el;
  }

  function notify1034(text, speak = true, color = '#f43f5e') {
    const el = ensureBanner();
    if (el) {
      el.style.borderColor = color;
      el.textContent = text;
      el.style.display = 'block';
      Siege.bannerTimer = 360;
    }
    const audio = GTA7.Audio;
    if (speak && (!audio || !audio.muted) && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.06;
        u.pitch = 0.94;
        u.volume = 0.85;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function suppressInteriorColliders() {
    const S = GTA7.State;
    if (!S || !Array.isArray(S.colliders) || Siege.suppressedColliders.length > 0) return;

    for (let i = S.colliders.length - 1; i >= 0; i--) {
      const c = S.colliders[i];
      if (!c || Siege.barrierColliders.includes(c)) continue;
      if (Math.abs((c.x || 0) - TOWER.x) < 30 && Math.abs((c.z || 0) - TOWER.z) < 46) {
        Siege.suppressedColliders.push(c);
        S.colliders.splice(i, 1);
      }
    }
  }

  function canWalk(x, z, r = 1.35) {
    if (Math.abs(x - TOWER.x) < 26 && Math.abs(z - TOWER.z) < 44) {
      return true;
    }
    if (typeof GTA7.canPedMoveTo === 'function') {
      return GTA7.canPedMoveTo(x, z, r);
    }
    if (typeof GTA7.collidesWithWorld === 'function') {
      return !GTA7.collidesWithWorld(x, z, r, true, 0, 3.5);
    }
    return true;
  }

  function isOnLift(x, z) {
    return (
      Siege.barrierActive &&
      Math.abs(x - LIFT.x) <= LIFT.w / 2 + 0.6 &&
      Math.abs(z - LIFT.z) <= LIFT.d / 2 + 0.6
    );
  }

  function getInteriorClimbHeight(x, z, currentY = 0) {
    if (!Siege.barrierActive) return null;

    if (isOnLift(x, z)) {
      return Siege.liftY;
    }

    const deckHalfW = 24;
    const deckHalfD = 26;
    if (Math.abs(x - TOWER.x) <= deckHalfW && Math.abs(z - TOWER.z) <= deckHalfD) {
      for (let f = 4; f >= 1; f--) {
        const fy = floorY(f);
        if (currentY >= fy - 4.5 && currentY <= fy + 4.5) {
          return fy;
        }
      }
      if (currentY <= 2.0) {
        return 0;
      }
    }

    return null;
  }

  function hookSurfaceHeightForInteriorFloors() {
    if (GTA7._starlightSurfaceHooked) return;
    GTA7._starlightSurfaceHooked = true;
    const origGetSurface = GTA7.getSurfaceHeightAt;
    GTA7.getSurfaceHeightAt = function (x, z, currentY = 0) {
      const climbY = getInteriorClimbHeight(x, z, currentY);
      if (typeof climbY === 'number') {
        return climbY;
      }
      return typeof origGetSurface === 'function' ? origGetSurface.apply(this, arguments) : 0;
    };
  }

  function hookCollidesWithWorldForInterior() {
    if (GTA7._starlightCollideHooked) return;
    GTA7._starlightCollideHooked = true;
    const origCollide = GTA7.collidesWithWorld;
    if (typeof origCollide === 'function') {
      GTA7.collidesWithWorld = function (x, z, radius, ignoreRoof, altitudeY, craftHeight) {
        if (
          Siege.barrierActive &&
          Math.abs(x - TOWER.x) < 25 &&
          Math.abs(z - TOWER.z) < 45
        ) {
          return false;
        }
        return origCollide.apply(this, arguments);
      };
    }
  }

  function updateLiftButtonsVisuals() {
    for (const btn of Siege.liftButtons) {
      if (!btn || !btn.mat) continue;
      const isRed = btn.isRed;
      btn.mat.color.setHex(isRed ? 0xef4444 : 0x22c55e);
    }
    if (Siege.liftBeaconMat) {
      const movingOrRed = Siege.liftState !== 'IDLE' || Siege.liftCalled;
      Siege.liftBeaconMat.color.setHex(movingOrRed ? 0xef4444 : 0x22c55e);
    }
  }

  function callLiftToFloor(floorNum, fromGroundCall = false) {
    const clampedFloor = Math.max(0, Math.min(4, floorNum));
    if (clampedFloor > Siege.unlockedFloor) {
      notify1034(
        `🔒 Floor ${clampedFloor} is locked! Clear Floor ${Siege.unlockedFloor} first.`,
        false,
        '#f59e0b'
      );
      return;
    }

    Siege.targetLiftY = clampedFloor === 0 ? 0 : floorY(clampedFloor);
    Siege.liftCalled = fromGroundCall;

    for (const btn of Siege.liftButtons) {
      if (btn.floor === clampedFloor || (fromGroundCall && btn.floor === 0)) {
        btn.isRed = true;
      } else if (btn.floor <= Siege.unlockedFloor) {
        btn.isRed = false;
      }
    }
    updateLiftButtonsVisuals();

    if (Siege.targetLiftY < Siege.liftY - 0.1) {
      Siege.liftState = 'DESCENDING';
      notify1034(
        '🔴 Lift button turned RED — calling lift down! Watch out, bad guys are inside!',
        true,
        '#ef4444'
      );
    } else if (Siege.targetLiftY > Siege.liftY + 0.1) {
      Siege.liftState = 'ASCENDING';
      notify1034(
        `🔴 Lift ascending to ${clampedFloor === 4 ? 'TOP FLOOR (BOSS)' : `FLOOR ${clampedFloor}`}!`,
        true,
        '#ef4444'
      );
    } else {
      Siege.liftState = 'IDLE';
    }
  }

  function buildDeckedOutLift(scene, aimTargets) {
    const liftGroup = new THREE.Group();
    liftGroup.position.set(LIFT.x, 0, LIFT.z);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.8 });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.65,
      transparent: true,
      opacity: 0.78
    });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    Siege.liftFloorMat = deckMat;
    Siege.liftBeaconMat = beaconMat;

    // Decked-out lift floor + trim + corner posts + light beacon
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(LIFT.w, 0.7, LIFT.d), deckMat);
    floorMesh.position.y = -0.35;
    liftGroup.add(floorMesh);
    if (Array.isArray(aimTargets)) aimTargets.push(floorMesh);

    const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(LIFT.w + 0.4, 0.25, LIFT.d + 0.4), trimMat);
    trimMesh.position.y = 0.08;
    trimMesh.raycast = () => {};
    liftGroup.add(trimMesh);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(LIFT.w, LIFT.h, 0.3), wallMat);
    backWall.position.set(0, LIFT.h / 2, -LIFT.d / 2);
    liftGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, LIFT.h, LIFT.d), wallMat);
    leftWall.position.set(-LIFT.w / 2, LIFT.h / 2, 0);
    liftGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, LIFT.h, LIFT.d), wallMat);
    rightWall.position.set(LIFT.w / 2, LIFT.h / 2, 0);
    liftGroup.add(rightWall);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.4), beaconMat);
    beacon.position.set(0, LIFT.h - 0.3, -LIFT.d / 2 + 0.25);
    beacon.raycast = () => {};
    liftGroup.add(beacon);

    // Interactive lift buttons that turn GREEN -> RED when pressed/called
    Siege.liftButtons = [];
    const buttonFloors = [0, 1, 2, 3, 4];
    buttonFloors.forEach((fNum, idx) => {
      const btnMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const btnMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.25), btnMat);
      btnMesh.position.set(-LIFT.w / 2 + 0.2, 1.3 + idx * 0.72, LIFT.d / 2 - 1.2);
      liftGroup.add(btnMesh);
      if (Array.isArray(aimTargets)) aimTargets.push(btnMesh);

      const entry = { floor: fNum, mesh: btnMesh, mat: btnMat, isRed: false };
      btnMesh.userData.liftButton = entry;
      Siege.liftButtons.push(entry);
    });

    scene.add(liftGroup);
    Siege.liftGroup = liftGroup;

    // Ground call button right outside the lift at ground level (y = 0)
    const callMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const callMesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.4), callMat);
    callMesh.position.set(LIFT.x - LIFT.w / 2 - 1.2, 1.6, LIFT.z + LIFT.d / 2 + 1.0);
    scene.add(callMesh);
    if (Array.isArray(aimTargets)) aimTargets.push(callMesh);

    const callEntry = { floor: 0, mesh: callMesh, mat: callMat, isRed: false };
    callMesh.userData.liftButton = callEntry;
    Siege.liftButtons.push(callEntry);
  }

  function updateLiftAndCarryPlayer(p) {
    if (!Siege.liftGroup) return;

    // Auto-call lift down to ground when Kalean approaches the plaza entrance if lift is up
    if (p && Siege.liftState === 'IDLE' && Siege.liftY > 0.5) {
      const distLift = Math.hypot((p.x || 0) - LIFT.x, (p.z || 0) - LIFT.z);
      if (distLift < 22 && (p.y || 0) < 2.0 && !Siege.liftCalled) {
        callLiftToFloor(0, true);
      }
    }

    const prevY = Siege.liftY;
    if (Siege.liftState === 'DESCENDING') {
      Siege.liftY = Math.max(Siege.targetLiftY, Siege.liftY - LIFT.speed);
      if (Math.abs(Siege.liftY - Siege.targetLiftY) < 0.05) {
        Siege.liftY = Siege.targetLiftY;
        Siege.liftState = 'IDLE';
        Siege.liftCalled = false;
        for (const btn of Siege.liftButtons) {
          if (btn.floor === 0) btn.isRed = false;
        }
        updateLiftButtonsVisuals();
      }
    } else if (Siege.liftState === 'ASCENDING') {
      Siege.liftY = Math.min(Siege.targetLiftY, Siege.liftY + LIFT.speed);
      if (Math.abs(Siege.liftY - Siege.targetLiftY) < 0.05) {
        Siege.liftY = Siege.targetLiftY;
        Siege.liftState = 'IDLE';
        for (const btn of Siege.liftButtons) {
          btn.isRed = false;
        }
        updateLiftButtonsVisuals();
        const reachedFloor = Math.round(Siege.liftY / TOWER.floorHeight);
        notify1034(
          `✅ Arrived at ${reachedFloor === 4 ? 'TOP FLOOR (BOSS VIKTOR KANE)' : `FLOOR ${reachedFloor}`}!`,
          true,
          '#4ade80'
        );
      }
    }

    const deltaY = Siege.liftY - prevY;
    Siege.liftGroup.position.y = Siege.liftY;

    // Carry Kalean with the lift if standing on it
    if (p && !p.inVehicle && isOnLift(p.x, p.z)) {
      p.isFreefalling = false;
      p.parachuteOpen = false;
      p.vy = 0;
      p.y = Siege.liftY;
      if (p.mesh) p.mesh.position.y = p.y;
    }

    // Carry enemies inside the lift with the lift car
    if (Math.abs(deltaY) > 0.0001) {
      for (const e of Siege.enemies) {
        if (!e.alive || !e.inLift) continue;
        e.y = Siege.liftY;
        if (e.mesh) e.mesh.position.y = e.y;
      }
    }
  }

  function buildTopElevatorShaftAndSuitcase(group, aimTargets, topFloorY, shaftX, shaftZ) {
    const shaftWallMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.7, metalness: 0.65 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.8 });
    const suitcaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
    const deviceMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(9, 11, 1.2), shaftWallMat);
    backWall.position.set(shaftX, topFloorY + 5.5, shaftZ - 4.2);
    group.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11, 8.5), shaftWallMat);
    leftWall.position.set(shaftX - 4.2, topFloorY + 5.5, shaftZ);
    group.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11, 8.5), shaftWallMat);
    rightWall.position.set(shaftX + 4.2, topFloorY + 5.5, shaftZ);
    group.add(rightWall);

    const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.2, 0.5), doorMat);
    leftDoor.position.set(shaftX - 3.3, topFloorY + 3.6, shaftZ + 3.8);
    leftDoor.rotation.z = 0.06;
    group.add(leftDoor);

    const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.2, 0.5), doorMat);
    rightDoor.position.set(shaftX + 2.6, topFloorY + 3.6, shaftZ + 3.8);
    rightDoor.rotation.z = -0.15;
    group.add(rightDoor);

    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), sparkMat);
    spark.position.set(shaftX + 0.5, topFloorY + 6.8, shaftZ + 3.9);
    spark.raycast = () => {};
    group.add(spark);
    Siege.sparkMesh = spark;

    const suitcase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.8), suitcaseMat);
    suitcase.position.set(shaftX + 5.4, topFloorY + 0.7, shaftZ + 2.0);
    suitcase.rotation.y = -0.35;
    group.add(suitcase);
    if (Array.isArray(aimTargets)) aimTargets.push(suitcase);
    Siege.suitcaseMesh = suitcase;

    const core = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.9), deviceMat);
    core.position.set(shaftX + 5.4, topFloorY + 1.55, shaftZ + 2.0);
    core.raycast = () => {};
    group.add(core);
    Siege.deviceCoreMesh = core;
  }

  function makeFallbackCharacterMesh(jacketHex, accentHex) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 2.2, 0.8),
      new THREE.MeshStandardMaterial({ color: jacketHex })
    );
    body.position.y = 1.6;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xe0ac69 })
    );
    head.position.y = 3.25;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.35, 0.86),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    stripe.position.y = 2.2;
    stripe.raycast = () => {};
    g.add(body, head, stripe);
    return g;
  }

  function spawnCrewAndHostages(scene) {
    const S = GTA7.State;
    if (!S || !scene || Siege.crewSpawned) return;

    const createMesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? (opts) => GTA7.Models.createHumanMesh(opts)
        : (opts) => makeFallbackCharacterMesh(opts.jacketHex, opts.accentHex);

    const frontZ = TOWER.z + 36;

    const hostageCoords = [
      { floor: 1, x: TOWER.x - 10, z: TOWER.z + 14 },
      { floor: 2, x: TOWER.x - 10, z: TOWER.z + 8 },
      { floor: 3, x: TOWER.x - 10, z: TOWER.z + 2 },
      { floor: 4, x: TOWER.x + 10, z: TOWER.z + 4 }
    ];

    Siege.hostages = [];
    hostageCoords.forEach((hc, idx) => {
      const hy = floorY(hc.floor);
      const hMesh = createMesh({
        isPlayer: false,
        jacketHex: 0x38bdf8,
        accentHex: 0x4ade80,
        pantsHex: 0x1e293b,
        skinHex: 0xf1c27d,
        hairHex: 0x3f2305
      });
      hMesh.position.set(hc.x, hy, hc.z);
      scene.add(hMesh);
      if (Array.isArray(S.aimTargets)) S.aimTargets.push(hMesh);

      Siege.hostages.push({
        id: idx + 1,
        floor: hc.floor,
        x: hc.x,
        y: hy,
        z: hc.z,
        yaw: 0,
        untied: false,
        fleeing: false,
        walkCycle: 0,
        mesh: hMesh
      });
    });

    // Bad guys inside the lift + crew on Floors 1..3 + Boss Viktor Kane on Top Floor (Floor 4)
    const enemyRoster = [
      // Inside the lift
      { floor: 1, x: LIFT.x - 1.5, z: LIFT.z, inLift: true, isBoss: false },
      { floor: 1, x: LIFT.x + 1.5, z: LIFT.z, inLift: true, isBoss: false },

      // Floor 1
      { floor: 1, x: TOWER.x - 12, z: frontZ + 4, isBoss: false },
      { floor: 1, x: TOWER.x - 8, z: TOWER.z + 12, isBoss: false },

      // Floor 2
      { floor: 2, x: TOWER.x - 12, z: TOWER.z + 8, isBoss: false },
      { floor: 2, x: TOWER.x + 6, z: TOWER.z + 12, isBoss: false },

      // Floor 3
      { floor: 3, x: TOWER.x - 12, z: TOWER.z + 2, isBoss: false },
      { floor: 3, x: TOWER.x + 6, z: TOWER.z + 4, isBoss: false },

      // Top Floor (Floor 4) — Viktor Kane with Rocket Launcher
      { floor: 4, x: TOWER.x - 2, z: TOWER.z - 10, isBoss: true, name: 'Viktor Kane' }
    ];

    Siege.enemies = [];
    enemyRoster.forEach((sp, i) => {
      const cfg = FLOOR_LOADOUTS[sp.floor] || FLOOR_LOADOUTS[1];
      const ey = sp.inLift ? Siege.liftY : floorY(sp.floor);
      const mesh = createMesh({
        isPlayer: false,
        jacketHex: sp.isBoss ? 0x991b1b : cfg.color,
        accentHex: sp.isBoss ? 0xfacc15 : cfg.accent,
        pantsHex: 0x090d16,
        skinHex: 0xe0ac69,
        hairHex: 0x18181b
      });
      mesh.position.set(sp.x, ey, sp.z);
      mesh.rotation.y = Math.PI;
      mesh.visible = true;
      scene.add(mesh);
      if (Array.isArray(S.aimTargets)) S.aimTargets.push(mesh);

      const unit = {
        id: i,
        name: sp.name || `Floor ${sp.floor} Enforcer`,
        floor: sp.floor,
        weapon: cfg.weapon,
        inLift: Boolean(sp.inLift),
        isBoss: Boolean(sp.isBoss),
        x: sp.x,
        y: ey,
        z: sp.z,
        yaw: Math.PI,
        hp: sp.isBoss ? 240 : cfg.hp,
        alive: true,
        fireCooldown: 25 + (i % 6) * 10,
        walkCycle: 0,
        mesh
      };
      Siege.enemies.push(unit);
      if (sp.isBoss) Siege.boss = unit;
    });

    Siege.crewSpawned = Siege.enemies.length > 0;
  }

  function buildMassiveTowerAndCrew(scene) {
    const S = GTA7.State;
    if (!S || !scene) return;
    if (!Siege.barrierActive) {
      Siege.barrierActive = true;
      hookSurfaceHeightForInteriorFloors();
      hookCollidesWithWorldForInterior();

      const group = new THREE.Group();
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.75 });
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.6
      });
      const hazardMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

      // Floor decks for Floors 1, 2, 3, and 4 (no stairs anywhere)
      [1, 2, 3, 4].forEach((f) => {
        const fy = floorY(f);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(46, 0.9, 48), floorMat);
        slab.position.set(TOWER.x, fy - 0.45, TOWER.z);
        group.add(slab);
        if (Array.isArray(S.aimTargets)) S.aimTargets.push(slab);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(46.4, 0.35, 48.4), f === 4 ? goldMat : hazardMat);
        trim.position.set(TOWER.x, fy, TOWER.z);
        trim.raycast = () => {};
        group.add(trim);
      });

      const pillars = [
        { x: TOWER.x - 22, z: TOWER.z + 22 },
        { x: TOWER.x + 22, z: TOWER.z + 22 },
        { x: TOWER.x - 22, z: TOWER.z - 22 },
        { x: TOWER.x + 22, z: TOWER.z - 22 }
      ];
      pillars.forEach((pil) => {
        const colMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, floorY(4) + 6, 2.2), steelMat);
        colMesh.position.set(pil.x, (floorY(4) + 6) / 2, pil.z);
        group.add(colMesh);
        if (Array.isArray(S.aimTargets)) S.aimTargets.push(colMesh);
      });

      const frontZ = TOWER.z + 36;
      const barrierOffsets = [-18, -10, -2, 2, 10, 18];
      Siege.barrierColliders = [];
      Siege.coverPoints = [];

      barrierOffsets.forEach((ox, idx) => {
        const bx = TOWER.x + ox;
        const bz = frontZ;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.8, 1.5), steelMat);
        bar.position.set(bx, 0.9, bz);
        group.add(bar);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.25, 1.6), hazardMat);
        strip.position.set(bx, 1.65, bz);
        strip.raycast = () => {};
        group.add(strip);

        if (Array.isArray(S.aimTargets)) S.aimTargets.push(bar);
        const col = { x: bx, z: bz, halfW: 3.0, halfD: 0.8 };
        Siege.barrierColliders.push(col);
        if (Array.isArray(S.colliders)) S.colliders.push(col);

        Siege.coverPoints.push({
          x: bx,
          z: bz + (idx % 2 === 0 ? 3.2 : -3.2)
        });
      });

      suppressInteriorColliders();
      buildTopElevatorShaftAndSuitcase(group, S.aimTargets, floorY(4), TOWER.x - 8, TOWER.z - 14);
      buildDeckedOutLift(scene, S.aimTargets);

      scene.add(group);
      Siege.towerGroup = group;
    }

    if (!Siege.crewSpawned) {
      spawnCrewAndHostages(scene);
    }
  }

  function untieHostage(h) {
    if (!h || h.untied) return;
    h.untied = true;
    h.fleeing = true;
    if (h.mesh) {
      h.mesh.scale.set(1.08, 1.12, 1.08);
    }
    notify1034(
      `🙌 Floor ${h.floor} hostage untied! Running out of Starlight Plaza to safety!`,
      true,
      '#4ade80'
    );
  }

  function bindTapOrClickInteractions() {
    if (Siege._tapBound) return;
    Siege._tapBound = true;

    const onPointerDown = (e) => {
      const S = GTA7.State;
      const p = S && S.player;
      if (!p || !S.scene || !S.camera || !Siege.barrierActive) return;

      const targetCanvas =
        (S.scene.userData && S.scene.userData.domElement) ||
        document.querySelector('#canvas-container canvas');
      if (!targetCanvas) return;

      const rect = targetCanvas.getBoundingClientRect();
      const clientX = e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY;
      if (typeof clientX !== 'number' || typeof clientY !== 'number') return;

      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

      if (window.THREE) {
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), S.camera);

        // 1. Check lift buttons first
        const btnMeshes = Siege.liftButtons.map((b) => b.mesh);
        const btnHits = raycaster.intersectObjects(btnMeshes, true);
        if (btnHits.length > 0) {
          const hitObj = btnHits[0].object;
          const matchedBtn = Siege.liftButtons.find((b) => b.mesh === hitObj || b.mesh === hitObj.parent);
          if (matchedBtn) {
            callLiftToFloor(matchedBtn.floor, matchedBtn.floor === 0);
            return;
          }
        }

        // 2. Check hostages
        const hMeshes = Siege.hostages.filter((h) => !h.untied && h.mesh).map((h) => h.mesh);
        const hHits = raycaster.intersectObjects(hMeshes, true);
        if (hHits.length > 0) {
          const hitObj = hHits[0].object;
          const matched = Siege.hostages.find((h) => {
            if (!h.mesh || h.untied) return false;
            let cur = hitObj;
            while (cur) {
              if (cur === h.mesh) return true;
              cur = cur.parent;
            }
            return false;
          });
          if (matched && Math.hypot(p.x - matched.x, p.z - matched.z) < 24) {
            untieHostage(matched);
            return;
          }
        }
      }

      // Proximity fallback for untying hostages
      for (const h of Siege.hostages) {
        if (!h.untied && Math.hypot(p.x - h.x, p.z - h.z) < 10) {
          untieHostage(h);
          return;
        }
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
  }

  function updateHostages(scene) {
    for (const h of Siege.hostages) {
      if (!h || !h.mesh) continue;
      if (!h.untied) {
        h.yaw += 0.015;
        h.mesh.position.set(h.x, h.y || 0, h.z);
        h.mesh.rotation.y = h.yaw;
      } else if (h.fleeing) {
        const fleeAngle = Math.atan2(h.x - TOWER.x, h.z - (TOWER.z + 65));
        h.yaw = fleeAngle;
        h.x += Math.sin(h.yaw) * 0.42;
        h.z += Math.cos(h.yaw) * 0.42;
        h.y = Math.max(0, (h.y || 0) - 0.35);
        h.walkCycle += 0.35;

        h.mesh.position.set(h.x, (h.y || 0) + Math.abs(Math.sin(h.walkCycle)) * 0.25, h.z);
        h.mesh.rotation.set(0, h.yaw, 0);

        const rig = h.mesh.userData && h.mesh.userData.rig;
        if (rig) {
          const cheer = Math.sin(h.walkCycle) * 0.7;
          rig.leftLeg.rotation.x = cheer;
          rig.rightLeg.rotation.x = -cheer;
          rig.leftArm.rotation.x = -2.35 + cheer * 0.25;
          rig.rightArm.rotation.x = -2.35 - cheer * 0.25;
        }

        if (Math.hypot(h.x - TOWER.x, h.z - TOWER.z) > 145) {
          h.fleeing = false;
          if (scene) scene.remove(h.mesh);
          h.mesh = null;
        }
      }
    }
  }

  function updateSparkingShaft() {
    if (!Siege.sparkMesh) return;
    Siege.sparkTimer++;
    Siege.sparkMesh.visible = Siege.sparkTimer % 9 < 4;
    const s = 0.85 + Math.sin(Siege.sparkTimer * 0.9) * 0.45;
    Siege.sparkMesh.scale.set(s, s, s);
    Siege.sparkMesh.rotation.y += 0.25;
  }

  function ensureMarcusCompanionMesh(scene) {
    if (Siege.marcus.mesh) return Siege.marcus.mesh;
    if (!scene) return null;
    const S = GTA7.State;
    const mesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? GTA7.Models.createHumanMesh({
            isCop: true,
            jacketHex: 0x1e3a8a,
            accentHex: 0xfacc15,
            pantsHex: 0x172554,
            skinHex: 0xc68642,
            hairHex: 0x090d16
          })
        : makeFallbackCharacterMesh(0x1e3a8a, 0xfacc15);
    mesh.visible = false;
    scene.add(mesh);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(mesh);
    Siege.marcus.mesh = mesh;
    return mesh;
  }

  function pickMarcusTarget(p) {
    const alive = Siege.enemies.filter((e) => e.alive && e.floor <= Siege.unlockedFloor);
    if (alive.length === 0) return null;

    if (Siege.shotOrigin) {
      let bestShot = null;
      let bestDist = 48;
      for (const e of alive) {
        const d = Math.hypot(e.x - Siege.shotOrigin.x, e.z - Siege.shotOrigin.z);
        if (d < bestDist) {
          bestDist = d;
          bestShot = e;
        }
      }
      if (bestShot) return bestShot;
    }

    let nearest = null;
    let bestD = 120;
    for (const e of alive) {
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bestD) {
        bestD = d;
        nearest = e;
      }
    }
    return nearest;
  }

  function updateMarcusTacticalAI(p, scene) {
    const m = Siege.marcus;
    if (!p || p.inVehicle || p.isFreefalling || p.activeModal) {
      if (m.mesh) m.mesh.visible = false;
      return;
    }

    const mesh = ensureMarcusCompanionMesh(scene);
    if (!mesh) return;
    mesh.visible = true;

    if (m.fireCooldown > 0) m.fireCooldown--;
    if (m.calloutCooldown > 0) m.calloutCooldown--;

    const fwdX = Math.sin(p.yaw || 0);
    const fwdZ = Math.cos(p.yaw || 0);
    const rightX = Math.cos(p.yaw || 0);
    const rightZ = -Math.sin(p.yaw || 0);

    const targetEnemy = pickMarcusTarget(p);
    const distToTower = Math.hypot(p.x - TOWER.x, p.z - TOWER.z);
    const nearSiege = Siege.barrierActive && !Siege.breached && distToTower < TOWER.triggerRange + 25;

    let goalX = p.x + rightX * (3.6 * m.flankSide);
    let goalZ = p.z + rightZ * (3.6 * m.flankSide);

    const relX = m.x - p.x;
    const relZ = m.z - p.z;
    const behindDot = -(relX * fwdX + relZ * fwdZ);
    const sideDot = Math.abs(relX * rightX + relZ * rightZ);
    if (behindDot > 1.8 && sideDot < 3.0) {
      m.flankSide = sideDot === 0 ? 1 : relX * rightX + relZ * rightZ >= 0 ? 1 : -1;
      goalX = p.x + rightX * (4.0 * m.flankSide) + fwdX * 1.2;
      goalZ = p.z + rightZ * (4.0 * m.flankSide) + fwdZ * 1.2;
    }

    if (nearSiege && Siege.coverPoints.length > 0 && (p.y || 0) < 3) {
      let bestCover = null;
      let bestScore = Infinity;
      for (const cp of Siege.coverPoints) {
        const dPlayer = Math.hypot(cp.x - p.x, cp.z - p.z);
        const dMarcus = Math.hypot(cp.x - m.x, cp.z - m.z);
        if (dPlayer < 28 && dMarcus < 26) {
          const score = dMarcus * 0.6 + dPlayer * 0.4;
          if (score < bestScore) {
            bestScore = score;
            bestCover = cp;
          }
        }
      }
      if (bestCover) {
        goalX = bestCover.x;
        goalZ = bestCover.z;
      }
    }

    const gdx = goalX - m.x;
    const gdz = goalZ - m.z;
    const gDist = Math.hypot(gdx, gdz);
    const moveSpeed = Math.max(0.32, (p.speed || 0.55) * 0.96);

    if (gDist > 1.35) {
      const ang = Math.atan2(gdx, gdz);
      const step = Math.min(moveSpeed, gDist - 0.8);
      const nx = m.x + Math.sin(ang) * step;
      const nz = m.z + Math.cos(ang) * step;
      if (canWalk(nx, nz, 1.35)) {
        m.x = nx;
        m.z = nz;
      }
      m.walkCycle += 0.24;
    } else {
      m.walkCycle = 0;
    }

    const climbY = getInteriorClimbHeight(m.x, m.z, m.y || 0);
    m.y = typeof climbY === 'number' ? climbY : p.y || 0;

    if (targetEnemy) {
      m.yaw = Math.atan2(targetEnemy.x - m.x, targetEnemy.z - m.z);
      const eDist = Math.hypot(targetEnemy.x - m.x, targetEnemy.z - m.z);
      if (eDist < 115 && m.fireCooldown <= 0 && typeof GTA7.spawnBullet === 'function') {
        m.fireCooldown = 22;
        const spread = (Math.random() - 0.5) * 0.07;
        GTA7.spawnBullet(
          m.x + Math.sin(m.yaw) * 1.3,
          m.y + 3.0,
          m.z + Math.cos(m.yaw) * 1.3,
          m.yaw + spread,
          5.8,
          32,
          'player',
          false
        );
        if (m.calloutCooldown <= 0) {
          m.calloutCooldown = 360;
          const cfg = FLOOR_LOADOUTS[targetEnemy.floor] || FLOOR_LOADOUTS[1];
          notify1034(
            `Officer Marcus Vance: Engaging ${targetEnemy.name} [${cfg.weapon.toUpperCase()}] on Floor ${targetEnemy.floor}!`,
            true,
            '#38bdf8'
          );
        }
      }
    } else if (gDist > 0.4) {
      m.yaw = Math.atan2(gdx, gdz);
    } else {
      m.yaw = p.yaw || 0;
    }

    mesh.position.set(m.x, m.y, m.z);
    mesh.rotation.set(0, m.yaw, 0);

    const rig = mesh.userData && mesh.userData.rig;
    if (rig) {
      const swing = m.walkCycle > 0 ? Math.sin(m.walkCycle) * 0.55 : 0;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.6;
      rig.rightArm.rotation.x = targetEnemy ? -1.45 : swing * 0.6;
    }
  }

  function checkVehicleRunOverSiegeEnemies(p) {
    if (!p || !p.inVehicle || p.inVehicle.exploded) return;
    if (!Siege.barrierActive || Siege.breached) return;

    const v = p.inVehicle;
    const speed = Math.abs(v.speed || 0);
    if (speed < 0.12 || Math.abs(v.y || 0) >= 4.0) return;

    const vehRadius = v.type === 'tank' ? 4.8 : v.type === 'quad' ? 2.8 : 3.8;
    const hitRadius = vehRadius + 1.6;
    const impactDamage = v.type === 'tank' ? 250 : speed * 140;

    for (const e of Siege.enemies) {
      if (!e.alive || (e.y || 0) > 3.5) continue;
      if (Math.hypot(v.x - e.x, v.z - e.z) < hitRadius) {
        e.hp -= impactDamage;
        if (e.hp <= 0) {
          e.alive = false;
          if (e.mesh) {
            e.mesh.rotation.z = Math.PI / 2;
            e.mesh.position.set(e.x, 0.55, e.z);
          }
        }
      }
    }
  }

  function updateFloorUnlockProgress() {
    if (Siege.unlockedFloor >= 4) return;
    const currentFloorAlive = Siege.enemies.filter(
      (e) => e.alive && !e.inLift && e.floor <= Siege.unlockedFloor
    );
    if (currentFloorAlive.length === 0) {
      Siege.unlockedFloor = Math.min(4, Siege.unlockedFloor + 1);
      const label =
        Siege.unlockedFloor === 4
          ? 'TOP FLOOR (BOSS VIKTOR KANE) UNLOCKED!'
          : `FLOOR ${Siege.unlockedFloor} UNLOCKED!`;
      notify1034(`🔓 ${label} Press lift button ${Siege.unlockedFloor} to ride up!`, true, '#4ade80');
    }
  }

  function updateSiegeEnemiesAndBreach(p) {
    if (!Siege.barrierActive || Siege.breached || !Siege.crewSpawned || Siege.enemies.length === 0) return;

    updateFloorUnlockProgress();

    const alive = Siege.enemies.filter((e) => e.alive);
    if (alive.length === 0) {
      Siege.breached = true;
      Siege.deviceSecured = true;
      if (GTA7.State && GTA7.State.marcusMission) {
        GTA7.State.marcusMission.active = false;
      }
      if (GTA7.State && GTA7.State.siegeReport) {
        GTA7.State.siegeReport.status = 'DEVICE_SECURED_KANE_DOWN';
        GTA7.State.siegeReport.cleared = true;
      }
      if (Siege.deviceCoreMesh && Siege.deviceCoreMesh.material && Siege.deviceCoreMesh.material.color) {
        Siege.deviceCoreMesh.material.color.setHex(0x4ade80);
      }
      for (const col of Siege.barrierColliders) {
        const idx = (GTA7.State.colliders || []).indexOf(col);
        if (idx !== -1) GTA7.State.colliders.splice(idx, 1);
      }
      Siege.barrierColliders = [];
      if (typeof p.money === 'number') p.money += 3000;
      notify1034(
        '✅ Viktor Kane & crew defeated! Self-exclusion reset device secured from the suitcase (+$3,000)!',
        true,
        '#4ade80'
      );
      return;
    }

    for (const e of alive) {
      if (!e.mesh) continue;
      e.mesh.visible = true;
      const cfg = FLOOR_LOADOUTS[e.floor] || FLOOR_LOADOUTS[1];
      const distPlayer = Math.hypot(p.x - e.x, p.z - e.z);
      const sameFloorOrLift = e.inLift || Math.abs((p.y || 0) - (e.y || 0)) < 6.0;

      e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
      e.mesh.position.set(e.x, e.y || 0, e.z);
      e.mesh.rotation.y = e.yaw;

      if (e.fireCooldown > 0) e.fireCooldown--;
      if (
        e.fireCooldown <= 0 &&
        sameFloorOrLift &&
        distPlayer < 105 &&
        !p.activeModal &&
        typeof GTA7.spawnBullet === 'function'
      ) {
        e.fireCooldown = cfg.fireCooldown;
        const pellets = cfg.pellets || 1;
        const spreadBase = cfg.spread || 0.12;
        for (let k = 0; k < pellets; k++) {
          const ang = e.yaw + (Math.random() - 0.5) * spreadBase;
          GTA7.spawnBullet(
            e.x + Math.sin(ang) * 1.4,
            (e.y || 0) + 3.0,
            e.z + Math.cos(ang) * 1.4,
            ang,
            cfg.bulletSpeed,
            cfg.damage,
            'cop',
            Boolean(cfg.explosive)
          );
        }
      }
    }
  }

  function handleBulletsAndCombat(p, scene) {
    const S = GTA7.State;
    if (!S || !p || !Array.isArray(S.bullets)) return;

    const maxR = WEAPON_RANGES[p.currentWeapon || 'fists'] || 80;

    for (let i = S.bullets.length - 1; i >= 0; i--) {
      const b = S.bullets[i];
      if (!b) continue;

      if (b.owner === 'player') {
        if (typeof b._startX !== 'number') {
          b._startX = b.x;
          b._startY = b.y;
          b._startZ = b.z;
        }
        const traveled = Math.hypot(b.x - b._startX, b.y - b._startY, b.z - b._startZ);
        if (traveled > maxR) {
          if (b.mesh && scene) scene.remove(b.mesh);
          S.bullets.splice(i, 1);
          continue;
        }

        if (Siege.barrierActive && !Siege.breached) {
          let hitEnemy = false;
          for (const e of Siege.enemies) {
            if (!e.alive) continue;
            const hitRad = b.explosive ? 15 : 2.3;
            const eY = e.y || 0;
            if (Math.hypot(b.x - e.x, b.z - e.z) < hitRad && Math.abs(b.y - (eY + 2.6)) < 4.2) {
              e.hp -= b.damage;
              hitEnemy = true;
              if (e.hp <= 0) {
                e.alive = false;
                if (e.mesh) e.mesh.visible = false;
              }
              break;
            }
          }
          if (hitEnemy) {
            if (b.mesh && scene) scene.remove(b.mesh);
            S.bullets.splice(i, 1);
          }
        }
      } else if (b.owner === 'cop' && Siege.barrierActive && !Siege.breached) {
        const hitRad = b.explosive ? 12 : 2.0;
        if (Math.hypot(b.x - p.x, b.z - p.z) < hitRad && Math.abs(b.y - ((p.y || 0) + 2.4)) < 4.0 && !p.activeModal) {
          let dmg = b.damage || 8;
          if ((p.armor || 0) > 0) {
            const absorbed = Math.min(p.armor, dmg * 0.65);
            p.armor -= absorbed;
            dmg -= absorbed;
          }
          p.health = Math.max(0, (p.health || 100) - dmg);
          if (b.mesh && scene) scene.remove(b.mesh);
          S.bullets.splice(i, 1);
        }
      }
    }
  }

  function shouldArmSiege(S, p) {
    const mm = S && S.marcusMission;
    const distToTower = Math.hypot((p.x || 0) - TOWER.x, (p.z || 0) - TOWER.z);
    if (mm && (mm.stage === 'starlight_1034' || mm.active === false)) return true;
    if (distToTower < TOWER.triggerRange) return true;
    return false;
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !S.scene) return;

    bindTapOrClickInteractions();

    if (Siege.bannerTimer > 0) {
      Siege.bannerTimer--;
      if (Siege.bannerTimer === 0 && Siege.bannerEl) {
        Siege.bannerEl.style.display = 'none';
      }
    }

    if (!Siege.armed && shouldArmSiege(S, p)) {
      Siege.armed = true;
      buildMassiveTowerAndCrew(S.scene);
      notify1034(
        '🚨 10-34: Call the lift (green buttons flip red!), fight the crew inside, & climb Floor 1 up to Boss Viktor Kane!',
        true,
        '#f43f5e'
      );
    }

    if (Siege.armed) {
      if (!Siege.barrierActive || !Siege.crewSpawned) {
        buildMassiveTowerAndCrew(S.scene);
      } else {
        suppressInteriorColliders();
      }
      updateLiftAndCarryPlayer(p);
      updateSparkingShaft();
      updateHostages(S.scene);
      checkVehicleRunOverSiegeEnemies(p);
      updateSiegeEnemiesAndBreach(p);
      updateMarcusTacticalAI(p, S.scene);
      handleBulletsAndCombat(p, S.scene);
    }
  }

  GTA7.updateStarlight1034 = tick;

  if (typeof GTA7.firePlayerWeapon === 'function') {
    const origFire = GTA7.firePlayerWeapon;
    GTA7.firePlayerWeapon = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (p) {
        Siege.shotOrigin = { x: p.x, z: p.z };
      }
      return origFire.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      tick();
      return res;
    };
  }

  setInterval(() => {
    if (typeof GTA7.updateStreetLife !== 'function') {
      tick();
    }
  }, 100);
})();
