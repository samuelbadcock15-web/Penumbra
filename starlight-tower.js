window.GTA7 = window.GTA7 || {};

(function () {
  // Default midpoint slot between Tartarus Prison (x: 630, z: -457) and the bridge corridor.
  // Call GTA7.NewStarlightBunker.setBetweenPrisonAndBridge(bridgeX, bridgeZ, 0.5) to lock exact midpoint.
  const BUNKER_CONFIG = {
    name: 'STARLIGHT BUNKER',
    x: 240,
    z: -457,
    w: 220,
    d: 180,
    wallH: 14,
    roofY: 14,
    gateW: 48,
    enemyCount: 36
  };

  const ENEMY_LOADOUTS = {
    smg: {
      label: 'SMG',
      hp: 85,
      speed: 0.34,
      range: 75,
      cooldown: 16,
      damage: 7,
      color: 0xfacc15,
      tracerColor: 0xfef08a,
      jacket: 0x1e293b,
      accent: 0x38bdf8
    },
    shotgun: {
      label: 'SHOTGUN',
      hp: 120,
      speed: 0.28,
      range: 46,
      cooldown: 38,
      damage: 13,
      pellets: 4,
      color: 0xf97316,
      tracerColor: 0xfdba74,
      jacket: 0x3f1d1d,
      accent: 0xf97316
    },
    rifle: {
      label: 'RIFLE',
      hp: 105,
      speed: 0.24,
      range: 115,
      cooldown: 26,
      damage: 14,
      color: 0x22c55e,
      tracerColor: 0x86efac,
      jacket: 0x14532d,
      accent: 0x4ade80
    },
    sniper: {
      label: 'MARKSMAN',
      hp: 90,
      speed: 0.14,
      range: 165,
      cooldown: 68,
      damage: 28,
      color: 0xa855f7,
      tracerColor: 0xe9d5ff,
      jacket: 0x3b0764,
      accent: 0xc084fc
    },
    launcher: {
      label: 'ROCKET',
      hp: 150,
      speed: 0.17,
      range: 145,
      cooldown: 115,
      damage: 42,
      splashRadius: 18,
      color: 0xef4444,
      tracerColor: 0xf87171,
      jacket: 0x450a0a,
      accent: 0xef4444
    }
  };

  const SAFE_ROOM = {
    x: -66,
    z: -48,
    w: 36,
    d: 28,
    h: 11,
    doorW: 10
  };

  const Bunker = {
    built: false,
    group: null,
    collidersAdded: false,
    beaconLight: null,
    safeRoomDoor: null,
    safeRoomBeacon: null,
    safeRoomUnlocked: false,
    safeRoomHealCooldown: 0,
    animClock: 0,
    onRoof: false,
    solids: [],
    coverSpots: [],
    enemies: [],
    victorBoss: null,
    projectiles: [],
    hudEl: null,
    bossBarEl: null,
    creditsEl: null,
    creditsShown: false,
    gameComplete: false,
    combatBound: false
  };

  function getS() {
    return window.GTA7 && GTA7.State;
  }

  function isPrisonMissionComplete() {
    const S = getS();
    const vp = window.GTA7 && GTA7.VinnyPrisonMission;
    const vs = vp && vp.state;
    if (S && (S.prisonMissionComplete || S.prisonBreakComplete || S.tartarusCleared)) return true;
    if (vs && (vs.completed || vs.prisonCleared || vs.escapedPrison || vs.missionComplete)) return true;
    if (S && (S.missionStage === 'starlight_plaza_escape' || S.missionStage === 'free_roam_complete')) return true;
    return false;
  }

  function getPrisonAnchor() {
    const S = getS();
    if (S && S.prisonConfig && typeof S.prisonConfig.x === 'number' && typeof S.prisonConfig.z === 'number') {
      return { x: S.prisonConfig.x, z: S.prisonConfig.z };
    }
    const vp = window.GTA7 && GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.getPrisonGateCoords;
    if (typeof vp === 'function') {
      const g = vp();
      if (g && typeof g.x === 'number' && typeof g.z === 'number') {
        return { x: g.x, z: g.z - 147 };
      }
    }
    return { x: 630, z: -457 };
  }

  function addBox(parent, w, h, d, x, y, z, mat, name) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (name) m.name = name;
    parent.add(m);
    return m;
  }

  function addSolidBox(parent, w, h, d, lx, ly, lz, mat, name, dynamicGate = false) {
    const m = addBox(parent, w, h, d, lx, ly, lz, mat, name);
    const entry = {
      x: lx,
      y: ly,
      z: lz,
      halfW: w / 2,
      halfH: h / 2,
      halfD: d / 2,
      name: name || 'bunkerSolid',
      dynamicGate
    };
    Bunker.solids.push(entry);
    return { mesh: m, collider: entry };
  }

  function createSoldierMesh(loadout, isBoss = false) {
    const g = new THREE.Group();
    const scale = isBoss ? 1.75 : 1.0;

    if (isBoss) {
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(4.2, 5.4, 32),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.25;
      aura.raycast = () => {};
      g.add(aura);
      g.userData.aura = aura;
    }

    const legs = addBox(
      g,
      1.1 * scale,
      1.2 * scale,
      0.8 * scale,
      0,
      0.6 * scale,
      0,
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 })
    );
    const torso = addBox(
      g,
      1.45 * scale,
      2.1 * scale,
      0.95 * scale,
      0,
      2.2 * scale,
      0,
      new THREE.MeshStandardMaterial({ color: isBoss ? 0x7f1d1d : loadout.jacket, roughness: 0.7 })
    );
    addBox(
      g,
      1.56 * scale,
      0.38 * scale,
      1.06 * scale,
      0,
      2.65 * scale,
      0,
      new THREE.MeshBasicMaterial({ color: isBoss ? 0xfacc15 : loadout.accent })
    );
    const head = addBox(
      g,
      0.95 * scale,
      0.95 * scale,
      0.95 * scale,
      0,
      3.75 * scale,
      0,
      new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.75 })
    );

    if (isBoss) {
      addBox(g, 1.25 * scale, 0.45 * scale, 1.25 * scale, 0, 4.35 * scale, 0, new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    }

    if (loadout.label === 'ROCKET') {
      const tube = addBox(
        g,
        0.58 * scale,
        0.58 * scale,
        4.8 * scale,
        0.92 * scale,
        2.95 * scale,
        1.45 * scale,
        new THREE.MeshStandardMaterial({ color: 0x14532d, metalness: 0.6, roughness: 0.35 }),
        'rocketLauncherTube'
      );
      addBox(
        g,
        0.72 * scale,
        0.72 * scale,
        0.75 * scale,
        0,
        0,
        2.2 * scale,
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      ).parent = tube;
    } else {
      const len = loadout.label === 'MARKSMAN' ? 3.2 : loadout.label === 'SHOTGUN' ? 2.1 : 1.7;
      addBox(
        g,
        0.24 * scale,
        0.28 * scale,
        len * scale,
        0.75 * scale,
        2.35 * scale,
        0.9 * scale,
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 })
      );
    }

    const hpBar = addBox(
      g,
      (isBoss ? 5.2 : 1.8) * scale,
      isBoss ? 0.42 : 0.24,
      0.26,
      0,
      (isBoss ? 5.65 : 4.75) * scale,
      0,
      new THREE.MeshBasicMaterial({ color: isBoss ? 0xef4444 : loadout.color })
    );
    g.userData.hpBar = hpBar;
    g.userData.legs = legs;
    g.userData.torso = torso;
    g.userData.head = head;
    return g;
  }

  function syncMissionMarkerToBunker() {
    const S = getS();
    if (!S || Bunker.gameComplete) return;
    const p = S.player;
    const gateX = BUNKER_CONFIG.x;
    const gateZ = BUNKER_CONFIG.z + BUNKER_CONFIG.d / 2 + 8;

    const shouldMoveM =
      S.missionStage === 'starlight_plaza_escape' ||
      isPrisonMissionComplete() ||
      (S.activeObjective && S.activeObjective.id === 'starlight_tower_escape') ||
      (window.GTA7 && GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state && GTA7.VinnyPrisonMission.state.pursuitStarted);

    if (!shouldMoveM) return;

    S.missionMarker = 'M';
    S.missionName = `DEFEAT VICTOR — ${BUNKER_CONFIG.name}`;
    S.activeObjective = {
      id: 'starlight_tower_escape',
      marker: 'M',
      label: `M — ${BUNKER_CONFIG.name}`,
      x: gateX,
      z: gateZ,
      targetName: BUNKER_CONFIG.name
    };
    S.waypoint = { x: gateX, z: gateZ, label: `M: ${BUNKER_CONFIG.name}` };
    S.mMarker = { letter: 'M', x: gateX, z: gateZ, title: BUNKER_CONFIG.name };

    if (p) {
      p.objectiveMarker = 'M';
      p.objectiveTarget = { x: gateX, z: gateZ, label: BUNKER_CONFIG.name };
    }

    const markerEl =
      document.getElementById('mission-marker') ||
      document.getElementById('m-marker') ||
      document.querySelector('[data-mission-marker]');
    if (markerEl) markerEl.textContent = `M: ${BUNKER_CONFIG.name}`;
  }

  function syncStateAndColliders() {
    const S = getS();
    if (!S) return;
    const { x: bx, z: bz, roofY, d } = BUNKER_CONFIG;

    S.starlightTower = {
      name: BUNKER_CONFIG.name,
      x: bx,
      z: bz + d / 2 + 8,
      roofY
    };

    if (Array.isArray(S.colliders)) {
      S.colliders = S.colliders.filter((c) => !c || !c.isBunkerWall);
      for (const s of Bunker.solids) {
        if (s.disabled) continue;
        S.colliders.push({
          x: bx + s.x,
          z: bz + s.z,
          halfW: s.halfW,
          halfD: s.halfD,
          isBunkerWall: true,
          name: s.name
        });
      }
      Bunker.collidersAdded = true;
    }

    syncMissionMarkerToBunker();
  }

  function ensureCombatHud() {
    if (!Bunker.hudEl) {
      const el = document.createElement('div');
      el.id = 'starlight-boss-hud';
      el.style.cssText = [
        'position:fixed',
        'top:164px',
        'left:50%',
        'transform:translateX(-50%)',
        'background:rgba(15,23,42,0.92)',
        'border:1px solid #475569',
        'color:#e2e8f0',
        'padding:5px 14px',
        'border-radius:8px',
        'font-family:monospace',
        'font-size:11px',
        'font-weight:800',
        'z-index:42',
        'display:none',
        'text-align:center'
      ].join(';');
      (document.getElementById('hud') || document.body).appendChild(el);
      Bunker.hudEl = el;
    }

    if (!Bunker.bossBarEl) {
      const bar = document.createElement('div');
      bar.id = 'starlight-victor-bar';
      bar.style.cssText = [
        'position:fixed',
        'top:116px',
        'left:50%',
        'transform:translateX(-50%)',
        'width:min(640px,82vw)',
        'background:rgba(15,6,10,0.96)',
        'border:2px solid #facc15',
        'border-radius:10px',
        'padding:7px 12px',
        'font-family:monospace',
        'z-index:43',
        'display:none',
        'box-shadow:0 10px 28px rgba(0,0,0,0.85)'
      ].join(';');
      bar.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;color:#fef08a;font-size:12px;font-weight:900;letter-spacing:1.5px;margin-bottom:5px;">
          <span>☠ VICTOR — ROCKET OVERLORD</span>
          <span id="starlight-victor-hp-text">650 / 650</span>
        </div>
        <div style="width:100%;height:14px;background:#271016;border-radius:6px;overflow:hidden;border:1px solid #7f1d1d;">
          <div id="starlight-victor-hp-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#dc2626,#ef4444,#facc15);transition:width 0.12s linear;"></div>
        </div>
      `;
      (document.getElementById('hud') || document.body).appendChild(bar);
      Bunker.bossBarEl = bar;
    }

    return Bunker.hudEl;
  }

  function closeCreditsAndResumeFreeRoam() {
    if (Bunker.creditsEl) {
      Bunker.creditsEl.style.display = 'none';
    }
    if (Bunker.bossBarEl) {
      Bunker.bossBarEl.style.display = 'none';
    }
    const S = getS();
    const p = S && S.player;
    if (S) {
      S.gameComplete = true;
      S.missionStage = 'free_roam_complete';
      S.missionName = 'GAME COMPLETE — FREE ROAM';
      S.missionMarker = null;
      S.activeObjective = null;
      S.waypoint = null;
      S.mMarker = null;
      S.wantedLevel = 0;
    }
    if (p) {
      p.activeModal = null;
      p.objectiveMarker = null;
      p.objectiveTarget = null;
      p.wantedLevel = 0;
      p.skydiving = false;
      p.freefall = false;
      p.ragdoll = false;
      p.health = Math.max(p.health || 100, 100);
    }
    const hud = ensureCombatHud();
    hud.style.borderColor = '#4ade80';
    hud.style.color = '#dcfce7';
    hud.textContent = 'GAME COMPLETE • FREE ROAM UNLOCKED';
    hud.style.display = 'block';
    setTimeout(() => {
      if (Bunker.hudEl && Bunker.gameComplete) Bunker.hudEl.style.display = 'none';
    }, 5500);
  }

  function triggerClosingCredits() {
    if (Bunker.creditsShown) return;
    Bunker.creditsShown = true;
    Bunker.gameComplete = true;

    const S = getS();
    if (S && S.player) {
      S.player.activeModal = 'closing_credits';
    }

    if (!document.getElementById('gta7-credits-style')) {
      const style = document.createElement('style');
      style.id = 'gta7-credits-style';
      style.textContent = `
        @keyframes gta7CreditsScroll {
          0% { transform: translateY(100vh); }
          100% { transform: translateY(-130%); }
        }
      `;
      document.head.appendChild(style);
    }

    let overlay = document.getElementById('gta7-closing-credits');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'gta7-closing-credits';
      overlay.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:9999',
        'background:radial-gradient(circle at top, #1e1b4b 0%, #020617 70%)',
        'color:#f8fafc',
        'font-family:monospace',
        'overflow:hidden',
        'display:flex',
        'flex-direction:column',
        'align-items:center',
        'justify-content:center'
      ].join(';');

      overlay.innerHTML = `
        <div id="gta7-credits-scroll" style="position:absolute;top:0;width:90%;max-width:680px;text-align:center;animation:gta7CreditsScroll 26s linear forwards;">
          <div style="font-size:14px;letter-spacing:4px;color:#38bdf8;margin-bottom:12px;">MISSION COMPLETE</div>
          <div style="font-size:42px;font-weight:900;color:#facc15;letter-spacing:3px;margin-bottom:28px;">VICTOR DEFEATED</div>
          <div style="font-size:18px;color:#94a3b8;margin-bottom:46px;">STARLIGHT BUNKER SECURED • CITY LIBERATED</div>

          <div style="font-size:15px;color:#38bdf8;margin-top:34px;">STARRING</div>
          <div style="font-size:22px;font-weight:800;margin:8px 0 28px;">YOU — THE OUTLAW</div>

          <div style="font-size:15px;color:#38bdf8;">FEATURING</div>
          <div style="font-size:18px;line-height:1.9;margin:8px 0 28px;">
            Vinny Moretti — Casino / Loan Shark<br>
            Dante — Comms & Directions<br>
            Maya — Fixer<br>
            Marcus — Crew<br>
            Victor — Tartarus & Starlight Boss
          </div>

          <div style="font-size:15px;color:#38bdf8;">LOCATIONS</div>
          <div style="font-size:18px;line-height:1.9;margin:8px 0 28px;">
            Vice-Neo Downtown<br>
            Royal Mirage Casino<br>
            Tartarus Supermax Prison<br>
            Starlight Bunker
          </div>

          <div style="font-size:28px;font-weight:900;color:#4ade80;margin-top:42px;">THANK YOU FOR PLAYING</div>
          <div style="font-size:14px;color:#cbd5e1;margin-top:12px;">FREE ROAM CONTINUES WHEN CREDITS END</div>
        </div>
        <button id="gta7-credits-continue" type="button" style="position:fixed;bottom:28px;right:28px;z-index:10000;padding:12px 22px;border-radius:10px;border:2px solid #4ade80;background:#0f172a;color:#4ade80;font-family:monospace;font-size:13px;font-weight:900;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.7);">
          CONTINUE PLAYING (FREE ROAM) →
        </button>
      `;

      document.body.appendChild(overlay);
      const btn = document.getElementById('gta7-credits-continue');
      if (btn) btn.addEventListener('click', closeCreditsAndResumeFreeRoam);
      const scrollEl = document.getElementById('gta7-credits-scroll');
      if (scrollEl) scrollEl.addEventListener('animationend', closeCreditsAndResumeFreeRoam);
    }

    Bunker.creditsEl = overlay;
    overlay.style.display = 'flex';
  }

  function registerAimTarget(mesh, enemyRef) {
    mesh.userData.bunkerEnemyRef = enemyRef;
    const S = getS();
    if (S && Array.isArray(S.aimTargets) && !S.aimTargets.includes(mesh)) {
      S.aimTargets.push(mesh);
    }
  }

  function spawnEnemyRoster(grp, roofY, roofCenterZ) {
    Bunker.enemies = [];
    const types = ['smg', 'shotgun', 'rifle', 'sniper', 'launcher'];

    const slots = [
      [-55, 78, 0, 'shotgun'], [55, 78, 0, 'shotgun'], [-25, 68, 0, 'smg'], [25, 68, 0, 'smg'],
      [-88, 56, 0, 'rifle'], [88, 56, 0, 'rifle'], [0, 54, 0, 'launcher'],
      [-54, 16, 0, 'smg'], [54, 16, 0, 'smg'], [-92, 6, 0, 'shotgun'], [92, 6, 0, 'shotgun'],
      [-22, 8, 0, 'rifle'], [22, 8, 0, 'rifle'], [0, -14, 0, 'launcher'],
      [-62, -38, 0, 'rifle'], [62, -38, 0, 'rifle'], [-34, -46, 0, 'smg'], [34, -46, 0, 'smg'],
      [-88, -62, 0, 'sniper'], [88, -62, 0, 'sniper'],
      [-42, roofCenterZ + 22, roofY, 'sniper'], [42, roofCenterZ + 22, roofY, 'sniper'],
      [-32, roofCenterZ - 26, roofY, 'launcher'], [32, roofCenterZ - 26, roofY, 'launcher'],
      [-48, roofCenterZ, roofY, 'rifle'], [48, roofCenterZ, roofY, 'rifle']
    ];

    for (let i = slots.length; i < BUNKER_CONFIG.enemyCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lx = side * (24 + ((i * 19) % 68));
      const lz = -62 + ((i * 29) % 130);
      const onRoof = i % 5 === 0;
      slots.push([lx, onRoof ? roofCenterZ + ((i % 3) - 1) * 18 : lz, onRoof ? roofY : 0, types[i % types.length]]);
    }

    slots.forEach(([lx, lz, ly, weaponKey], idx) => {
      const loadout = ENEMY_LOADOUTS[weaponKey] || ENEMY_LOADOUTS.smg;
      const mesh = createSoldierMesh(loadout, false);
      mesh.position.set(lx, ly, lz);
      mesh.name = `bunkerEnemy_${idx}`;
      grp.add(mesh);

      const enemyObj = {
        id: idx,
        weaponKey,
        loadout,
        mesh,
        x: lx,
        y: ly,
        z: lz,
        hp: loadout.hp,
        maxHp: loadout.hp,
        alive: true,
        state: 'cover',
        coverIdx: idx % Math.max(1, Bunker.coverSpots.length),
        cooldown: 15 + (idx % 35),
        strafeDir: idx % 2 === 0 ? 1 : -1,
        hitFlash: 0,
        telegraph: 0
      };
      registerAimTarget(mesh, enemyObj);
      Bunker.enemies.push(enemyObj);
    });

    const bossLoadout = ENEMY_LOADOUTS.launcher;
    const bossMesh = createSoldierMesh(bossLoadout, true);
    bossMesh.position.set(0, roofY, roofCenterZ);
    bossMesh.name = 'victorRoofRocketBoss';
    grp.add(bossMesh);

    const bossObj = {
      name: 'VICTOR (RPG)',
      weaponKey: 'launcher',
      loadout: bossLoadout,
      mesh: bossMesh,
      x: 0,
      y: roofY,
      z: roofCenterZ,
      hp: 650,
      maxHp: 650,
      alive: true,
      cooldown: 55,
      strafeDir: 1,
      hitFlash: 0,
      telegraph: 0
    };
    registerAimTarget(bossMesh, bossObj);
    Bunker.victorBoss = bossObj;
  }

  function buildRoofSafeRoom(grp, roofY, wallMat, steelMat, safeMat, cyanMat, alertMat) {
    const { x: sx, z: sz, w, d, h, doorW } = SAFE_ROOM;
    const wallT = 2.2;
    const segW = (w - doorW) / 2;

    // Floor & ceiling
    addBox(grp, w + 4, 0.5, d + 4, sx, roofY + 0.25, sz, safeMat, 'safeRoomFloor');
    addBox(grp, w + 2, 1.5, d + 2, sx, roofY + h + 0.75, sz, steelMat, 'safeRoomRoof');

    // Back, left, right walls
    addSolidBox(grp, w, h, wallT, sx, roofY + h / 2, sz - d / 2, wallMat, 'safeRoomWallN');
    addSolidBox(grp, wallT, h, d, sx - w / 2, roofY + h / 2, sz, wallMat, 'safeRoomWallW');
    addSolidBox(grp, wallT, h, d, sx + w / 2, roofY + h / 2, sz, wallMat, 'safeRoomWallE');

    // Front wall with doorway
    addSolidBox(grp, segW, h, wallT, sx - (w / 2 - segW / 2), roofY + h / 2, sz + d / 2, wallMat, 'safeRoomWallFL');
    addSolidBox(grp, segW, h, wallT, sx + (w / 2 - segW / 2), roofY + h / 2, sz + d / 2, wallMat, 'safeRoomWallFR');

    // Blast door (slides up when prison mission is completed)
    const doorBuilt = addSolidBox(
      grp,
      doorW,
      h - 0.5,
      1.6,
      sx,
      roofY + (h - 0.5) / 2,
      sz + d / 2,
      alertMat,
      'safeRoomDoor',
      true
    );
    Bunker.safeRoomDoor = doorBuilt;

    // Lock beacon above door
    const beacon = addBox(grp, doorW + 2, 1.1, 2.2, sx, roofY + h + 0.6, sz + d / 2, alertMat, 'safeRoomBeacon');
    Bunker.safeRoomBeacon = beacon;

    // Interior med/ammo glow pad
    const pad = addBox(grp, 10, 0.3, 10, sx, roofY + 0.55, sz, cyanMat, 'safeRoomMedPad');
    pad.raycast = () => {};
  }

  function buildBunker(scene) {
    if (!scene || !window.THREE || Bunker.built) return;
    Bunker.built = true;

    const { x: bx, z: bz, w, d, wallH, roofY, gateW } = BUNKER_CONFIG;

    const grp = new THREE.Group();
    grp.name = 'starlightFinalBossBunker';
    grp.position.set(bx, 0, bz);
    scene.add(grp);
    Bunker.group = grp;
    Bunker.solids = [];
    Bunker.coverSpots = [];

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.94 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86, metalness: 0.15 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.75 });
    const safeMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7, metalness: 0.3 });
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const alertMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // 1. Flat apron & interior floor (non-colliding)
    const floor = addBox(grp, w + 40, 0.4, d + 40, 0, 0.2, 0, floorMat, 'bunkerFloor');
    floor.raycast = () => {};

    addBox(grp, w + 32, 0.25, 1.5, 0, 0.45, d / 2 + 16, cyanMat);
    addBox(grp, w + 32, 0.25, 1.5, 0, 0.45, -d / 2 - 16, alertMat);

    // 2. Solid outer blast walls & gate pillars
    const wallT = 6;
    const segW = (w - gateW) / 2;

    addSolidBox(grp, w, wallH, wallT, 0, wallH / 2, -d / 2, wallMat, 'bunkerNorthWall');
    addSolidBox(grp, wallT, wallH, d, -w / 2, wallH / 2, 0, wallMat, 'bunkerWestWall');
    addSolidBox(grp, wallT, wallH, d, w / 2, wallH / 2, 0, wallMat, 'bunkerEastWall');

    addSolidBox(grp, segW, wallH, wallT, -(w / 2 - segW / 2), wallH / 2, d / 2, wallMat, 'bunkerSouthLeft');
    addSolidBox(grp, segW, wallH, wallT, w / 2 - segW / 2, wallH / 2, d / 2, wallMat, 'bunkerSouthRight');

    addBox(grp, gateW + 10, 4.5, wallT + 4, 0, wallH + 2.25, d / 2, darkMat, 'bunkerGateLintel');
    addBox(grp, gateW, 1.2, 1.4, 0, wallH + 2.25, d / 2 + 5.2, alertMat);
    addSolidBox(grp, 4.5, wallH, 4.5, -gateW / 2, wallH / 2, d / 2 + 2, hazardMat, 'bunkerGatePillarL');
    addSolidBox(grp, 4.5, wallH, 4.5, gateW / 2, wallH / 2, d / 2 + 2, hazardMat, 'bunkerGatePillarR');

    // 3. Solid interior walls, boss barricade & steel cover crates
    addSolidBox(grp, 56, 10, 4, -48, 5, 24, darkMat, 'bunkerWallWest');
    addSolidBox(grp, 56, 10, 4, 48, 5, 24, darkMat, 'bunkerWallEast');
    addSolidBox(grp, 4, 10, 44, -68, 5, -18, darkMat, 'bunkerRoomWallL');
    addSolidBox(grp, 4, 10, 44, 68, 5, -18, darkMat, 'bunkerRoomWallR');
    addSolidBox(grp, 44, 5, 8, 0, 2.5, -52, steelMat, 'bossBarricade');
    addBox(grp, 44, 0.8, 1.2, 0, 5.2, -48, alertMat);

    [
      [-26, 52], [26, 52],
      [-86, 48], [86, 48],
      [-34, 0],  [34, 0],
      [-84, -48], [84, -48],
      [-22, -28], [22, -28]
    ].forEach(([cx, cz], idx) => {
      addSolidBox(grp, 10, 4.5, 7, cx, 2.25, cz, steelMat, `bunkerCrate_${idx}`);
      addBox(grp, 10.2, 0.6, 0.6, cx, 4.2, cz + 3.5, hazardMat);
      Bunker.coverSpots.push({ x: cx, y: 0, z: cz + 7.5 });
      Bunker.coverSpots.push({ x: cx, y: 0, z: cz - 7.5 });
    });

    // 4. Flat roof slab, parapets & safe room
    const roofW = w;
    const roofD = 104;
    const roofCenterZ = -d / 2 + roofD / 2;
    addBox(grp, roofW, 2.2, roofD, 0, roofY - 1.1, roofCenterZ, wallMat, 'bunkerRoofSlab');

    addSolidBox(grp, roofW, 2.4, 1.6, 0, roofY + 1.2, -d / 2 + 0.8, steelMat, 'roofParapetN');
    addSolidBox(grp, 1.6, 2.4, roofD, -w / 2 + 0.8, roofY + 1.2, roofCenterZ, steelMat, 'roofParapetW');
    addSolidBox(grp, 1.6, 2.4, roofD, w / 2 - 0.8, roofY + 1.2, roofCenterZ, steelMat, 'roofParapetE');

    buildRoofSafeRoom(grp, roofY, wallMat, steelMat, safeMat, cyanMat, alertMat);

    [
      [-38, roofCenterZ + 18],
      [38, roofCenterZ + 18],
      [-28, roofCenterZ - 22],
      [28, roofCenterZ - 22]
    ].forEach(([rx, rz], idx) => {
      addSolidBox(grp, 11, 4.2, 7, rx, roofY + 2.1, rz, steelMat, `roofCrate_${idx}`);
      Bunker.coverSpots.push({ x: rx, y: roofY, z: rz + 7.5 });
    });

    // 5. Roof Helipad
    const padX = 0;
    const padZ = roofCenterZ;
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(24, 28, 40),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(padX, roofY + 0.2, padZ);
    padRing.raycast = () => {};
    grp.add(padRing);

    addBox(grp, 3.6, 0.25, 24, padX - 8, roofY + 0.22, padZ, hazardMat);
    addBox(grp, 3.6, 0.25, 24, padX + 8, roofY + 0.22, padZ, hazardMat);
    addBox(grp, 18, 0.25, 3.6, padX, roofY + 0.22, padZ, hazardMat);

    // 6. Solid corner beacon towers & light beam
    [
      [-w / 2 + 3, -d / 2 + 3],
      [w / 2 - 3, -d / 2 + 3],
      [-w / 2 + 3, d / 2 - 3],
      [w / 2 - 3, d / 2 - 3]
    ].forEach(([lx, lz], idx) => {
      addSolidBox(grp, 3.4, 22, 3.4, lx, 11, lz, steelMat, `bunkerBeaconTower_${idx}`);
      addBox(grp, 4.2, 2.2, 4.2, lx, 22.5, lz, alertMat);
    });

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 2.8, 120, 16),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.16 })
    );
    beacon.position.set(padX, roofY + 60, padZ);
    beacon.raycast = () => {};
    grp.add(beacon);
    Bunker.beaconLight = beacon;

    spawnEnemyRoster(grp, roofY, roofCenterZ);
    syncStateAndColliders();
  }

  function updateSafeRoomDoor(p, localX, localZ) {
    const unlocked = isPrisonMissionComplete();
    if (unlocked !== Bunker.safeRoomUnlocked) {
      Bunker.safeRoomUnlocked = unlocked;
      if (Bunker.safeRoomDoor) {
        Bunker.safeRoomDoor.collider.disabled = unlocked;
        Bunker.safeRoomDoor.mesh.position.y = unlocked
          ? BUNKER_CONFIG.roofY + SAFE_ROOM.h + 5.5
          : BUNKER_CONFIG.roofY + (SAFE_ROOM.h - 0.5) / 2;
      }
      if (Bunker.safeRoomBeacon && Bunker.safeRoomBeacon.material) {
        Bunker.safeRoomBeacon.material.color.setHex(unlocked ? 0x4ade80 : 0xef4444);
      }
      syncStateAndColliders();
    }

    if (Bunker.safeRoomHealCooldown > 0) Bunker.safeRoomHealCooldown--;

    const insideSafeRoom =
      Bunker.onRoof &&
      Math.abs(localX - SAFE_ROOM.x) < SAFE_ROOM.w / 2 - 2 &&
      Math.abs(localZ - SAFE_ROOM.z) < SAFE_ROOM.d / 2 - 2;

    if (insideSafeRoom && unlocked && Bunker.safeRoomHealCooldown === 0 && p) {
      p.health = Math.min(100, (p.health || 100) + 25);
      if (p.inVehicle) p.inVehicle.hp = Math.min(200, (p.inVehicle.hp || 200) + 35);
      Bunker.safeRoomHealCooldown = 45;
    }
  }

  function pushOutFromSolids(localX, localZ, entityY, pad) {
    let lx = localX;
    let lz = localZ;
    let hit = false;

    for (const s of Bunker.solids) {
      if (s.disabled) continue;
      const minY = s.y - s.halfH;
      const maxY = s.y + s.halfH;
      if (entityY + 2.5 < minY || entityY > maxY) continue;

      const dx = lx - s.x;
      const dz = lz - s.z;
      const overlapX = s.halfW + pad - Math.abs(dx);
      const overlapZ = s.halfD + pad - Math.abs(dz);

      if (overlapX > 0 && overlapZ > 0) {
        hit = true;
        if (overlapX < overlapZ) {
          lx += dx >= 0 ? overlapX : -overlapX;
        } else {
          lz += dz >= 0 ? overlapZ : -overlapZ;
        }
      }
    }

    return { x: lx, z: lz, hit };
  }

  function resolveBunkerCollisions(p) {
    if (!p || !Bunker.solids.length) return;
    const ent = p.inVehicle || p;
    const pad = p.inVehicle ? 3.2 : 1.15;
    const lx = (ent.x || 0) - BUNKER_CONFIG.x;
    const lz = (ent.z || 0) - BUNKER_CONFIG.z;

    const res = pushOutFromSolids(lx, lz, ent.y || 0, pad);
    if (res.hit) {
      const newX = BUNKER_CONFIG.x + res.x;
      const newZ = BUNKER_CONFIG.z + res.z;
      ent.x = newX;
      ent.z = newZ;
      if (ent.mesh) ent.mesh.position.set(newX, ent.y || 0, newZ);
      if (p.inVehicle) {
        p.x = newX;
        p.z = newZ;
        p.inVehicle.speed *= -0.15;
      }
    }
  }

  function spawnProjectile(originX, originY, originZ, targetX, targetY, targetZ, isRocket, colorHex, damage, splashRadius) {
    const S = getS();
    if (!S || !S.scene || !window.THREE) return;

    const dx = targetX - originX;
    const dy = targetY - originY;
    const dz = targetZ - originZ;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const speed = isRocket ? 1.55 : 3.4;

    const mesh = new THREE.Mesh(
      isRocket ? new THREE.CylinderGeometry(0.45, 0.45, 2.6, 8) : new THREE.BoxGeometry(0.35, 0.35, 2.2),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    mesh.position.set(originX, originY, originZ);
    mesh.lookAt(targetX, targetY, targetZ);
    if (isRocket) mesh.rotateX(Math.PI / 2);
    S.scene.add(mesh);

    Bunker.projectiles.push({
      mesh,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      vz: (dz / dist) * speed,
      life: isRocket ? 180 : 65,
      isRocket,
      damage,
      splashRadius: splashRadius || 0
    });
  }

  function pickBestCover(enemy, playerLocalX, playerLocalZ) {
    const sameLevel = Bunker.coverSpots.filter((c) => Math.abs(c.y - enemy.y) < 4);
    if (!sameLevel.length) return null;

    let best = null;
    let bestScore = Infinity;
    for (const spot of sameLevel) {
      const distToEnemy = Math.hypot(spot.x - enemy.x, spot.z - enemy.z);
      const distToPlayer = Math.hypot(spot.x - playerLocalX, spot.z - playerLocalZ);
      const rangePenalty = Math.abs(distToPlayer - enemy.loadout.range * 0.55) * 0.7;
      const score = distToEnemy * 0.45 + rangePenalty;
      if (score < bestScore) {
        bestScore = score;
        best = spot;
      }
    }
    return best;
  }

  function damageEnemyTarget(target, amount) {
    if (!target || !target.alive) return;
    target.hp -= amount;
    target.hitFlash = 6;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.mesh.rotation.x = Math.PI / 2;
      target.mesh.position.y = target.y + 0.55;
      if (target === Bunker.victorBoss) {
        triggerClosingCredits();
      }
    }
  }

  function fireAtBunkerEnemies() {
    const S = getS();
    const p = S && S.player;
    if (!p || p.activeModal || Bunker.gameComplete) return;

    const ent = p.inVehicle || p;
    const px = ent.x || 0;
    const py = (ent.y || 0) + 2.2;
    const pz = ent.z || 0;
    const yaw = ent.yaw || 0;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);

    const candidates = [...Bunker.enemies, Bunker.victorBoss].filter((t) => t && t.alive);
    let bestTarget = null;
    let bestDist = 195;

    for (const t of candidates) {
      const tx = BUNKER_CONFIG.x + t.x;
      const ty = t.y + 2.2;
      const tz = BUNKER_CONFIG.z + t.z;
      const dx = tx - px;
      const dy = ty - py;
      const dz = tz - pz;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > bestDist) continue;
      const dot = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1);
      if (dot > 0.65) {
        bestDist = dist;
        bestTarget = t;
      }
    }

    if (bestTarget) {
      damageEnemyTarget(bestTarget, 45);
    }
  }

  function bindPlayerFireHook() {
    if (Bunker.combatBound) return;
    Bunker.combatBound = true;
    window.addEventListener('pointerdown', (e) => {
      if (e.button === 0) fireAtBunkerEnemies();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'f' || e.key === 'F') fireAtBunkerEnemies();
    });
  }

  function checkVehicleRamEnemies(p) {
    if (!p || !p.inVehicle || Bunker.gameComplete) return;
    const car = p.inVehicle;
    const speed = Math.abs(car.speed || 0);
    if (speed < 0.08) return;

    const cx = car.x || 0;
    const cy = car.y || 0;
    const cz = car.z || 0;
    const hitRadius = 6.5;

    const targets = [...Bunker.enemies, Bunker.victorBoss].filter((t) => t && t.alive);
    targets.forEach((t) => {
      const wx = BUNKER_CONFIG.x + t.x;
      const wy = t.y;
      const wz = BUNKER_CONFIG.z + t.z;
      if (Math.abs(cy - wy) > 5) return;

      const dx = wx - cx;
      const dz = wz - cz;
      const dist = Math.hypot(dx, dz);
      if (dist < hitRadius) {
        damageEnemyTarget(t, Math.max(45, speed * 140));
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        t.x += nx * 4.5;
        t.z += nz * 4.5;
        const pushed = pushOutFromSolids(t.x, t.z, t.y, 1.0);
        t.x = pushed.x;
        t.z = pushed.z;
        t.mesh.position.set(t.x, t.y, t.z);
      }
    });
  }

  function updateProjectiles(p) {
    const S = getS();
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const py = (p.inVehicle ? p.inVehicle.y : p.y) + 1.8;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;

    for (let i = Bunker.projectiles.length - 1; i >= 0; i--) {
      const pr = Bunker.projectiles[i];
      pr.life--;
      pr.mesh.position.x += pr.vx;
      pr.mesh.position.y += pr.vy;
      pr.mesh.position.z += pr.vz;

      const lx = pr.mesh.position.x - BUNKER_CONFIG.x;
      const lz = pr.mesh.position.z - BUNKER_CONFIG.z;
      const ly = pr.mesh.position.y;
      const hitWall = Bunker.solids.some(
        (s) =>
          !s.disabled &&
          Math.abs(lx - s.x) < s.halfW &&
          Math.abs(lz - s.z) < s.halfD &&
          ly >= s.y - s.halfH &&
          ly <= s.y + s.halfH
      );
      if (hitWall) pr.life = 0;

      const dist = Math.hypot(pr.mesh.position.x - px, pr.mesh.position.y - py, pr.mesh.position.z - pz);
      const hitRadius = pr.isRocket ? pr.splashRadius : 3.4;

      if (pr.life > 0 && dist <= hitRadius) {
        const falloff = pr.isRocket ? Math.max(0.25, 1 - dist / pr.splashRadius) : 1;
        p.health = Math.max(0, (p.health || 100) - pr.damage * falloff);
        if (p.inVehicle) {
          p.inVehicle.hp = Math.max(0, (p.inVehicle.hp || 180) - pr.damage * 0.65);
        }
        pr.life = 0;
      }

      if (pr.life <= 0) {
        if (S && S.scene && pr.mesh.parent === S.scene) {
          S.scene.remove(pr.mesh);
        }
        Bunker.projectiles.splice(i, 1);
      }
    }
  }

  function updateEnemies(p) {
    const ent = p.inVehicle || p;
    const px = ent.x || 0;
    const py = ent.y || 0;
    const pz = ent.z || 0;
    const localPX = px - BUNKER_CONFIG.x;
    const localPZ = pz - BUNKER_CONFIG.z;

    const distToBunker = Math.hypot(localPX, localPZ);
    const activeFight = distToBunker < 275 && !Bunker.gameComplete;

    let aliveCount = 0;

    Bunker.enemies.forEach((en) => {
      if (!en.alive) return;
      aliveCount++;

      const worldX = BUNKER_CONFIG.x + en.x;
      const worldY = en.y;
      const worldZ = BUNKER_CONFIG.z + en.z;
      const dist = Math.hypot(px - worldX, pz - worldZ);

      if (en.hitFlash > 0) {
        en.hitFlash--;
        en.mesh.scale.setScalar(1.06);
      } else {
        en.mesh.scale.setScalar(1.0);
      }

      if (en.mesh.userData.hpBar) {
        en.mesh.userData.hpBar.scale.x = Math.max(0.05, en.hp / en.maxHp);
      }

      if (!activeFight) return;

      en.mesh.rotation.y = Math.atan2(px - worldX, pz - worldZ);

      const cover = pickBestCover(en, localPX, localPZ);
      const isPeeking = en.cooldown < 14;
      let targetX = en.x;
      let targetZ = en.z;

      if (cover && !isPeeking) {
        targetX = cover.x + en.strafeDir * 3.5;
        targetZ = cover.z;
      } else if (dist > en.loadout.range * 0.75) {
        const dx = localPX - en.x;
        const dz = localPZ - en.z;
        const d = Math.hypot(dx, dz) || 1;
        targetX = en.x + (dx / d) * 14;
        targetZ = en.z + (dz / d) * 14;
      } else {
        targetX = en.x + en.strafeDir * 8;
      }

      const mdx = targetX - en.x;
      const mdz = targetZ - en.z;
      const mdist = Math.hypot(mdx, mdz);
      if (mdist > 1.5 && dist > 10) {
        en.x += (mdx / mdist) * en.loadout.speed;
        en.z += (mdz / mdist) * en.loadout.speed;
        const pushed = pushOutFromSolids(en.x, en.z, en.y, 1.0);
        en.x = pushed.x;
        en.z = pushed.z;
        en.mesh.position.set(en.x, en.y, en.z);
      }

      if (en.cooldown > 0) {
        en.cooldown--;
      } else if (dist <= en.loadout.range) {
        const isRocket = en.weaponKey === 'launcher';
        const pellets = en.loadout.pellets || 1;
        for (let k = 0; k < pellets; k++) {
          const spread = isRocket ? 1.5 : 4.2;
          spawnProjectile(
            worldX,
            worldY + 2.6,
            worldZ,
            px + (Math.random() - 0.5) * spread,
            py + 1.8,
            pz + (Math.random() - 0.5) * spread,
            isRocket,
            en.loadout.tracerColor,
            en.loadout.damage,
            en.loadout.splashRadius
          );
        }
        en.cooldown = en.loadout.cooldown + Math.floor(Math.random() * 14);
        en.strafeDir *= -1;
      }
    });

    const boss = Bunker.victorBoss;
    const hud = ensureCombatHud();
    if (boss && activeFight) {
      if (Bunker.bossBarEl) {
        Bunker.bossBarEl.style.display = 'block';
        const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
        const fill = document.getElementById('starlight-victor-hp-fill');
        const txt = document.getElementById('starlight-victor-hp-text');
        if (fill) fill.style.width = `${pct}%`;
        if (txt) txt.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      }

      hud.style.display = 'block';
      const worldBX = BUNKER_CONFIG.x + boss.x;
      const worldBZ = BUNKER_CONFIG.z + boss.z;
      const bossDist = Math.hypot(px - worldBX, pz - worldBZ);

      if (boss.hitFlash > 0) boss.hitFlash--;
      if (boss.mesh.userData.hpBar) {
        boss.mesh.userData.hpBar.scale.x = Math.max(0.02, boss.hp / boss.maxHp);
      }

      if (boss.alive) {
        boss.mesh.rotation.y = Math.atan2(px - worldBX, pz - worldBZ);
        boss.x += boss.strafeDir * 0.24;
        if (Math.abs(boss.x) > 36) boss.strafeDir *= -1;
        const pushedBoss = pushOutFromSolids(boss.x, boss.z, boss.y, 1.4);
        boss.x = pushedBoss.x;
        boss.z = pushedBoss.z;
        boss.mesh.position.set(boss.x, boss.y, boss.z);

        if (boss.cooldown > 0) {
          boss.cooldown--;
          if (boss.cooldown === 24) boss.telegraph = 24;
        } else if (bossDist < 220) {
          spawnProjectile(
            worldBX,
            boss.y + 3.4,
            worldBZ,
            px,
            py + 1.5,
            pz,
            true,
            0xef4444,
            boss.loadout.damage,
            boss.loadout.splashRadius
          );
          boss.cooldown = 95;
          boss.telegraph = 0;
        }

        const safeStatus = Bunker.safeRoomUnlocked ? 'SAFE ROOM: OPEN (HEAL)' : 'SAFE ROOM: LOCKED (CLEAR PRISON)';
        const warn = boss.cooldown <= 24 ? ' • ⚠️ ROCKET LOCK!' : '';
        hud.textContent = `SQUAD ALIVE: ${aliveCount} • ${safeStatus}${warn}`;
      }
    } else if (!Bunker.gameComplete) {
      hud.style.display = 'none';
      if (Bunker.bossBarEl) Bunker.bossBarEl.style.display = 'none';
    }
  }

  function setLocation(x, z) {
    if (typeof x !== 'number' || typeof z !== 'number') return;
    BUNKER_CONFIG.x = x;
    BUNKER_CONFIG.z = z;
    if (Bunker.group) {
      Bunker.group.position.set(x, 0, z);
    }
    syncStateAndColliders();
  }

  function setBetweenPrisonAndBridge(bridgeX, bridgeZ, ratio = 0.5) {
    const prison = getPrisonAnchor();
    const t = Math.max(0.1, Math.min(0.9, ratio));
    const midX = prison.x + (bridgeX - prison.x) * t;
    const midZ = prison.z + (bridgeZ - prison.z) * t;
    setLocation(midX, midZ);
  }

  function update() {
    const S = getS();
    const p = S && S.player;
    if (!S || !S.scene || !p) return;

    bindPlayerFireHook();
    buildBunker(S.scene);
    syncMissionMarkerToBunker();

    Bunker.animClock += 0.04;
    if (Bunker.beaconLight && Bunker.beaconLight.material) {
      Bunker.beaconLight.material.opacity = 0.1 + Math.sin(Bunker.animClock) * 0.06;
    }

    const ent = p.inVehicle || p;
    const lx = (ent.x || 0) - BUNKER_CONFIG.x;
    const lz = (ent.z || 0) - BUNKER_CONFIG.z;
    const { w, d, roofY } = BUNKER_CONFIG;
    const roofD = 104;
    const roofCenterZ = -d / 2 + roofD / 2;

    const overRoofDeck = Math.abs(lx) <= w / 2 && lz >= -d / 2 && lz <= roofCenterZ + roofD / 2;
    const overBunkerApron = Math.abs(lx) <= w / 2 + 20 && Math.abs(lz) <= d / 2 + 20;

    if (overRoofDeck && (ent.y || 0) >= roofY - 6) {
      ent.y = roofY;
      Bunker.onRoof = true;
      p.skydiving = false;
      p.freefall = false;
      p.ragdoll = false;
      if (p.mesh) p.mesh.rotation.x = 0;
      if (ent.mesh) {
        ent.mesh.position.y = roofY;
        ent.mesh.rotation.x = 0;
      }
      if (p.inVehicle) p.y = roofY;
    } else if (overBunkerApron && (ent.y || 0) < 4) {
      ent.y = 0;
      Bunker.onRoof = false;
      p.skydiving = false;
      p.freefall = false;
      p.ragdoll = false;
      if (p.mesh) p.mesh.rotation.x = 0;
      if (ent.mesh) ent.mesh.position.y = 0;
      if (p.inVehicle) p.y = 0;
    } else if (!overRoofDeck) {
      Bunker.onRoof = false;
    }

    updateSafeRoomDoor(p, lx, lz);
    resolveBunkerCollisions(p);
    updateEnemies(p);
    checkVehicleRamEnemies(p);
    updateProjectiles(p);
  }

  if (typeof GTA7.updateStreetLife === 'function' && !GTA7._starlightBunkerWrapped) {
    GTA7._starlightBunkerWrapped = true;
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      update();
      return res;
    };
  }

  GTA7.NewStarlightBunker = {
    config: BUNKER_CONFIG,
    state: Bunker,
    setLocation,
    setBetweenPrisonAndBridge,
    damageEnemyTarget,
    triggerClosingCredits,
    resumeFreeRoam: closeCreditsAndResumeFreeRoam,
    update
  };
})();
