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
      accent: 0x38bdf8,
      visor: 0x38bdf8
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
      accent: 0xf97316,
      visor: 0xfb923c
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
      accent: 0x4ade80,
      visor: 0x4ade80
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
      accent: 0xc084fc,
      visor: 0xe879f9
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
      accent: 0xef4444,
      visor: 0xf87171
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

  // Victor hides inside this sealed rear vault until the prison mission is complete
  const VICTOR_VAULT = {
    x: 0,
    z: -68,
    w: 34,
    d: 24,
    h: 12,
    doorW: 12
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
    victorVaultDoor: null,
    victorVaultBeacon: null,
    victorVaultUnlocked: false,
    mayaMesh: null,
    mayaRescued: false,
    animClock: 0,
    onRoof: false,
    solids: [],
    coverSpots: [],
    enemies: [],
    victorBoss: null,
    projectiles: [],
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

  function createMayaMesh() {
    const g = new THREE.Group();
    g.name = 'mayaSafeRoomNPC';

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.9, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.35;
    ring.raycast = () => {};
    g.add(ring);
    g.userData.ring = ring;

    addBox(g, 1.0, 1.25, 0.75, 0, 0.62, 0, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
    addBox(g, 1.35, 1.95, 0.88, 0, 2.15, 0, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 }));
    addBox(g, 1.42, 0.32, 0.94, 0, 2.8, 0, new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    addBox(g, 0.92, 0.92, 0.92, 0, 3.6, 0, new THREE.MeshStandardMaterial({ color: 0xe2b086, roughness: 0.75 }));
    addBox(g, 0.98, 0.62, 0.98, 0, 3.92, -0.08, new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.9 }));

    const marker = addBox(g, 0.75, 0.75, 0.75, 0, 4.95, 0, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    marker.rotation.y = Math.PI / 4;
    marker.rotation.x = Math.PI / 4;
    g.userData.marker = marker;

    return g;
  }

  function createSoldierMesh(loadout, isBoss = false) {
    const g = new THREE.Group();
    const scale = isBoss ? 1.85 : 1.05;

    const armorDark = new THREE.MeshStandardMaterial({ color: 0x0b1120, metalness: 0.65, roughness: 0.35 });
    const armorMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x991b1b : loadout.jacket,
      metalness: isBoss ? 0.55 : 0.25,
      roughness: 0.55
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const accentMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xfacc15 : loadout.accent });
    const visorMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xff2a2a : loadout.visor });

    if (isBoss) {
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(4.6, 6.0, 36),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.25;
      aura.raycast = () => {};
      g.add(aura);
      g.userData.aura = aura;
    }

    // Legs + knee pads
    const legL = addBox(g, 0.48 * scale, 1.25 * scale, 0.62 * scale, -0.34 * scale, 0.62 * scale, 0, armorDark);
    const legR = addBox(g, 0.48 * scale, 1.25 * scale, 0.62 * scale, 0.34 * scale, 0.62 * scale, 0, armorDark);
    addBox(g, 0.54 * scale, 0.32 * scale, 0.72 * scale, -0.34 * scale, 0.92 * scale, 0.05 * scale, accentMat);
    addBox(g, 0.54 * scale, 0.32 * scale, 0.72 * scale, 0.34 * scale, 0.92 * scale, 0.05 * scale, accentMat);

    // Torso, tactical rig & backpack
    const torso = addBox(g, 1.52 * scale, 2.05 * scale, 1.0 * scale, 0, 2.22 * scale, 0, armorMat);
    addBox(g, 1.62 * scale, 0.42 * scale, 1.12 * scale, 0, 2.65 * scale, 0.02 * scale, accentMat);
    addBox(g, 1.58 * scale, 0.32 * scale, 1.08 * scale, 0, 1.48 * scale, 0, armorDark);
    addBox(g, 1.12 * scale, 1.45 * scale, 0.52 * scale, 0, 2.25 * scale, -0.68 * scale, armorDark);

    // Shoulder pauldrons (spiked for Victor)
    addBox(g, 0.68 * scale, 0.62 * scale, 1.16 * scale, -1.04 * scale, 2.98 * scale, 0, isBoss ? goldMat : armorMat);
    addBox(g, 0.68 * scale, 0.62 * scale, 1.16 * scale, 1.04 * scale, 2.98 * scale, 0, isBoss ? goldMat : armorMat);
    if (isBoss) {
      addBox(g, 0.34 * scale, 1.1 * scale, 0.34 * scale, -1.16 * scale, 3.68 * scale, 0, goldMat);
      addBox(g, 0.34 * scale, 1.1 * scale, 0.34 * scale, 1.16 * scale, 3.68 * scale, 0, goldMat);
      // Twin thruster packs
      addBox(g, 0.44 * scale, 0.95 * scale, 0.44 * scale, -0.45 * scale, 2.2 * scale, -1.02 * scale, goldMat);
      addBox(g, 0.44 * scale, 0.95 * scale, 0.44 * scale, 0.45 * scale, 2.2 * scale, -1.02 * scale, goldMat);
    }

    // Helmet + glowing visor
    const head = addBox(g, 0.98 * scale, 0.98 * scale, 1.02 * scale, 0, 3.78 * scale, 0, isBoss ? armorDark : armorMat);
    addBox(g, 0.92 * scale, 0.28 * scale, 0.25 * scale, 0, 3.82 * scale, 0.48 * scale, visorMat);
    if (isBoss) {
      const crown = addBox(g, 1.45 * scale, 0.48 * scale, 0.48 * scale, 0, 5.45 * scale, 0, goldMat);
      crown.rotation.z = Math.PI;
      g.userData.crown = crown;
    }

    // Distinct weapons per archetype
    if (loadout.label === 'ROCKET') {
      const tube = addBox(
        g,
        0.62 * scale,
        0.62 * scale,
        5.0 * scale,
        0.95 * scale,
        3.02 * scale,
        1.35 * scale,
        new THREE.MeshStandardMaterial({ color: 0x14532d, metalness: 0.65, roughness: 0.3 }),
        'rocketLauncherTube'
      );
      addBox(g, 0.78 * scale, 0.78 * scale, 0.75 * scale, 0, 0, 2.35 * scale, visorMat).parent = tube;
      addBox(g, 0.36 * scale, 0.36 * scale, 0.9 * scale, 0, 0.55 * scale, 0.4 * scale, goldMat).parent = tube;
    } else if (loadout.label === 'MARKSMAN') {
      addBox(g, 0.22 * scale, 0.26 * scale, 3.8 * scale, 0.76 * scale, 2.38 * scale, 1.25 * scale, armorDark);
      addBox(g, 0.26 * scale, 0.26 * scale, 1.1 * scale, 0.76 * scale, 2.66 * scale, 0.85 * scale, accentMat);
    } else if (loadout.label === 'SHOTGUN') {
      addBox(g, 0.34 * scale, 0.36 * scale, 2.25 * scale, 0.76 * scale, 2.36 * scale, 0.95 * scale, armorDark);
      addBox(g, 0.36 * scale, 0.24 * scale, 0.85 * scale, 0.76 * scale, 2.18 * scale, 1.35 * scale, accentMat);
    } else {
      addBox(g, 0.24 * scale, 0.28 * scale, 1.95 * scale, 0.76 * scale, 2.36 * scale, 0.95 * scale, armorDark);
      addBox(g, 0.28 * scale, 0.28 * scale, 0.55 * scale, 0.76 * scale, 2.36 * scale, 2.02 * scale, accentMat);
    }

    const hpBar = addBox(
      g,
      (isBoss ? 5.6 : 1.9) * scale,
      isBoss ? 0.44 : 0.24,
      0.26,
      0,
      (isBoss ? 6.15 : 4.85) * scale,
      0,
      new THREE.MeshBasicMaterial({ color: isBoss ? 0xef4444 : loadout.color })
    );
    g.userData.hpBar = hpBar;
    g.userData.legL = legL;
    g.userData.legR = legR;
    g.userData.torso = torso;
    g.userData.head = head;
    return g;
  }

  function syncMissionMarkerToBunker() {
    const S = getS();
    if (!S || Bunker.gameComplete || S.gameComplete) return;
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
    S.missionName = Bunker.victorBoss && !Bunker.victorBoss.alive
      ? 'FIND MAYA IN THE ROOF SAFE ROOM'
      : `DEFEAT VICTOR — ${BUNKER_CONFIG.name}`;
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

  function removeLegacyBossDisplayBars() {
    ['starlight-boss-hud', 'starlight-victor-bar'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
  }

  function closeCreditsAndResumeFreeRoam() {
    if (Bunker.creditsEl) {
      Bunker.creditsEl.style.display = 'none';
    }
    removeLegacyBossDisplayBars();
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
  }

  function triggerClosingCredits() {
    if (Bunker.creditsShown) return;
    Bunker.creditsShown = true;
    Bunker.gameComplete = true;
    removeLegacyBossDisplayBars();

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
          <div style="font-size:14px;letter-spacing:4px;color:#38bdf8;margin-bottom:12px;">THE END</div>
          <div style="font-size:42px;font-weight:900;color:#4ade80;letter-spacing:3px;margin-bottom:18px;">MAYA FOUND ALIVE</div>
          <div style="font-size:18px;color:#facc15;margin-bottom:46px;">VICTOR DEFEATED • STARLIGHT BUNKER SECURED</div>

          <div style="font-size:15px;color:#38bdf8;margin-top:34px;">STARRING</div>
          <div style="font-size:22px;font-weight:800;margin:8px 0 28px;">YOU — THE OUTLAW</div>

          <div style="font-size:15px;color:#38bdf8;">FEATURING</div>
          <div style="font-size:18px;line-height:1.9;margin:8px 0 28px;">
            Maya — Safe & Alive<br>
            Vinny Moretti — Casino / Loan Shark<br>
            Dante — Comms & Directions<br>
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
        dormant: false,
        state: 'cover',
        coverIdx: idx % Math.max(1, Bunker.coverSpots.length),
        cooldown: 15 + (idx % 35),
        ramCooldown: 0,
        strafeDir: idx % 2 === 0 ? 1 : -1,
        hitFlash: 0,
        telegraph: 0
      };
      registerAimTarget(mesh, enemyObj);
      Bunker.enemies.push(enemyObj);
    });

    // Victor starts LOCKED inside the rear bunker vault until the prison mission is complete
    const bossLoadout = ENEMY_LOADOUTS.launcher;
    const bossMesh = createSoldierMesh(bossLoadout, true);
    bossMesh.position.set(VICTOR_VAULT.x, 0, VICTOR_VAULT.z);
    bossMesh.name = 'victorRoofRocketBoss';
    grp.add(bossMesh);

    const bossObj = {
      name: 'VICTOR (RPG)',
      weaponKey: 'launcher',
      loadout: bossLoadout,
      mesh: bossMesh,
      x: VICTOR_VAULT.x,
      y: 0,
      z: VICTOR_VAULT.z,
      hp: 650,
      maxHp: 650,
      alive: true,
      dormant: true,
      deployedToRoof: false,
      cooldown: 55,
      ramCooldown: 0,
      strafeDir: 1,
      hitFlash: 0,
      telegraph: 0
    };
    registerAimTarget(bossMesh, bossObj);
    Bunker.victorBoss = bossObj;
  }

  function buildVictorVault(grp, wallMat, steelMat, alertMat) {
    const { x: vx, z: vz, w, d, h, doorW } = VICTOR_VAULT;
    const wallT = 3.0;
    const segW = (w - doorW) / 2;

    addBox(grp, w + 4, 0.5, d + 4, vx, 0.25, vz, steelMat, 'victorVaultFloor');
    addBox(grp, w + 2, 1.8, d + 2, vx, h + 0.9, vz, wallMat, 'victorVaultRoof');

    addSolidBox(grp, w, h, wallT, vx, h / 2, vz - d / 2, wallMat, 'victorVaultWallN');
    addSolidBox(grp, wallT, h, d, vx - w / 2, h / 2, vz, wallMat, 'victorVaultWallW');
    addSolidBox(grp, wallT, h, d, vx + w / 2, h / 2, vz, wallMat, 'victorVaultWallE');

    addSolidBox(grp, segW, h, wallT, vx - (w / 2 - segW / 2), h / 2, vz + d / 2, wallMat, 'victorVaultWallFL');
    addSolidBox(grp, segW, h, wallT, vx + (w / 2 - segW / 2), h / 2, vz + d / 2, wallMat, 'victorVaultWallFR');

    const doorBuilt = addSolidBox(
      grp,
      doorW,
      h - 0.5,
      2.2,
      vx,
      (h - 0.5) / 2,
      vz + d / 2,
      alertMat,
      'victorVaultDoor',
      true
    );
    Bunker.victorVaultDoor = doorBuilt;

    const beacon = addBox(grp, doorW + 3, 1.2, 2.4, vx, h + 0.7, vz + d / 2, alertMat, 'victorVaultBeacon');
    Bunker.victorVaultBeacon = beacon;
  }

  function buildRoofSafeRoom(grp, roofY, wallMat, steelMat, safeMat, cyanMat, alertMat) {
    const { x: sx, z: sz, w, d, h, doorW } = SAFE_ROOM;
    const wallT = 2.2;
    const segW = (w - doorW) / 2;

    addBox(grp, w + 4, 0.5, d + 4, sx, roofY + 0.25, sz, safeMat, 'safeRoomFloor');
    addBox(grp, w + 2, 1.5, d + 2, sx, roofY + h + 0.75, sz, steelMat, 'safeRoomRoof');

    addSolidBox(grp, w, h, wallT, sx, roofY + h / 2, sz - d / 2, wallMat, 'safeRoomWallN');
    addSolidBox(grp, wallT, h, d, sx - w / 2, roofY + h / 2, sz, wallMat, 'safeRoomWallW');
    addSolidBox(grp, wallT, h, d, sx + w / 2, roofY + h / 2, sz, wallMat, 'safeRoomWallE');

    addSolidBox(grp, segW, h, wallT, sx - (w / 2 - segW / 2), roofY + h / 2, sz + d / 2, wallMat, 'safeRoomWallFL');
    addSolidBox(grp, segW, h, wallT, sx + (w / 2 - segW / 2), roofY + h / 2, sz + d / 2, wallMat, 'safeRoomWallFR');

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

    const beacon = addBox(grp, doorW + 2, 1.1, 2.2, sx, roofY + h + 0.6, sz + d / 2, alertMat, 'safeRoomBeacon');
    Bunker.safeRoomBeacon = beacon;

    const pad = addBox(grp, 10, 0.3, 10, sx, roofY + 0.55, sz, cyanMat, 'safeRoomMedPad');
    pad.raycast = () => {};

    const maya = createMayaMesh();
    maya.position.set(sx, roofY + 0.35, sz - 2);
    grp.add(maya);
    Bunker.mayaMesh = maya;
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

    const floor = addBox(grp, w + 40, 0.4, d + 40, 0, 0.2, 0, floorMat, 'bunkerFloor');
    floor.raycast = () => {};

    addBox(grp, w + 32, 0.25, 1.5, 0, 0.45, d / 2 + 16, cyanMat);
    addBox(grp, w + 32, 0.25, 1.5, 0, 0.45, -d / 2 - 16, alertMat);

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

    addSolidBox(grp, 56, 10, 4, -48, 5, 24, darkMat, 'bunkerWallWest');
    addSolidBox(grp, 56, 10, 4, 48, 5, 24, darkMat, 'bunkerWallEast');
    addSolidBox(grp, 4, 10, 44, -68, 5, -18, darkMat, 'bunkerRoomWallL');
    addSolidBox(grp, 4, 10, 44, 68, 5, -18, darkMat, 'bunkerRoomWallR');
    addSolidBox(grp, 44, 5, 8, 0, 2.5, -52, steelMat, 'bossBarricade');
    addBox(grp, 44, 0.8, 1.2, 0, 5.2, -48, alertMat);

    buildVictorVault(grp, wallMat, steelMat, alertMat);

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

    if (unlocked !== Bunker.victorVaultUnlocked) {
      Bunker.victorVaultUnlocked = unlocked;
      if (Bunker.victorVaultDoor) {
        Bunker.victorVaultDoor.collider.disabled = unlocked;
        Bunker.victorVaultDoor.mesh.position.y = unlocked
          ? VICTOR_VAULT.h + 6.5
          : (VICTOR_VAULT.h - 0.5) / 2;
      }
      if (Bunker.victorVaultBeacon && Bunker.victorVaultBeacon.material) {
        Bunker.victorVaultBeacon.material.color.setHex(unlocked ? 0x4ade80 : 0xef4444);
      }
      if (Bunker.victorBoss && Bunker.victorBoss.alive) {
        Bunker.victorBoss.dormant = !unlocked;
        if (unlocked && !Bunker.victorBoss.deployedToRoof) {
          const roofCenterZ = -BUNKER_CONFIG.d / 2 + 52;
          Bunker.victorBoss.deployedToRoof = true;
          Bunker.victorBoss.x = 0;
          Bunker.victorBoss.y = BUNKER_CONFIG.roofY;
          Bunker.victorBoss.z = roofCenterZ;
          Bunker.victorBoss.mesh.position.set(0, BUNKER_CONFIG.roofY, roofCenterZ);
        }
      }
      syncStateAndColliders();
    }

    if (Bunker.mayaMesh) {
      const m = Bunker.mayaMesh.userData.marker;
      if (m) {
        m.rotation.y += 0.05;
        m.position.y = 4.95 + Math.sin(Bunker.animClock * 2) * 0.28;
      }
      if (Bunker.onRoof) {
        Bunker.mayaMesh.rotation.y = Math.atan2(localX - SAFE_ROOM.x, localZ - (SAFE_ROOM.z - 2));
      }
    }

    if (Bunker.safeRoomHealCooldown > 0) Bunker.safeRoomHealCooldown--;

    const insideSafeRoom =
      Bunker.onRoof &&
      Math.abs(localX - SAFE_ROOM.x) < SAFE_ROOM.w / 2 - 2 &&
      Math.abs(localZ - SAFE_ROOM.z) < SAFE_ROOM.d / 2 - 2;

    if (insideSafeRoom && unlocked && p) {
      if (Bunker.safeRoomHealCooldown === 0) {
        p.health = Math.min(100, (p.health || 100) + 25);
        if (p.inVehicle) p.inVehicle.hp = Math.min(200, (p.inVehicle.hp || 200) + 35);
        Bunker.safeRoomHealCooldown = 45;
      }

      const victorDown = Bunker.victorBoss && !Bunker.victorBoss.alive;
      if (victorDown && !Bunker.mayaRescued) {
        Bunker.mayaRescued = true;
        triggerClosingCredits();
      }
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
    if (!p || !Bunker.solids.length || Bunker.gameComplete) return;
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
    if (!target || !target.alive || target.dormant) return;
    target.hp -= amount;
    target.hitFlash = 6;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.ramCooldown = 0;
      target.mesh.scale.setScalar(1.0);
      target.mesh.rotation.x = Math.PI / 2;
      target.mesh.position.y = target.y + 0.55;

      const S = getS();
      if (S) {
        const call = {
          x: BUNKER_CONFIG.x + target.x,
          y: target.y,
          z: BUNKER_CONFIG.z + target.z,
          isBunkerEnemy: true,
          source: 'starlight-tower',
          responded: false
        };
        S.lastDownedPed = call;
        S.ambulanceCalls = S.ambulanceCalls || [];
        if (!S.ambulanceCalls.some((c) => !c.responded && Math.hypot(c.x - call.x, c.z - call.z) < 3)) {
          S.ambulanceCalls.push(call);
        }
      }

      if (target === Bunker.victorBoss) {
        syncMissionMarkerToBunker();
      }
    }
  }

  function fireAtBunkerEnemies() {
    const S = getS();
    const p = S && S.player;
    if (!p || p.activeModal || Bunker.gameComplete || S.gameComplete) return;

    const ent = p.inVehicle || p;
    const px = ent.x || 0;
    const py = (ent.y || 0) + 2.2;
    const pz = ent.z || 0;
    const yaw = ent.yaw || 0;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);

    const candidates = [...Bunker.enemies, Bunker.victorBoss].filter((t) => t && t.alive && !t.dormant);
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

    const targets = [...Bunker.enemies, Bunker.victorBoss].filter((t) => t && !t.dormant);
    targets.forEach((t) => {
      if (!t.alive) {
        t.ramCooldown = 0;
        return;
      }
      if (t.ramCooldown > 0) {
        t.ramCooldown--;
        return;
      }

      const wx = BUNKER_CONFIG.x + t.x;
      const wy = t.y;
      const wz = BUNKER_CONFIG.z + t.z;
      if (Math.abs(cy - wy) > 5) return;

      const dx = wx - cx;
      const dz = wz - cz;
      const dist = Math.hypot(dx, dz);
      if (dist < hitRadius) {
        t.ramCooldown = 20;
        const dmg = Math.max(45, speed * 140);
        const willDie = t.hp - dmg <= 0;
        damageEnemyTarget(t, dmg);

        if (!willDie && t.alive) {
          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          t.x += nx * 2.5;
          t.z += nz * 2.5;
          const pushed = pushOutFromSolids(t.x, t.z, t.y, 1.0);
          t.x = pushed.x;
          t.z = pushed.z;
          t.mesh.position.set(t.x, t.y, t.z);
        }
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

  function animateSoldierStride(mesh, phase, speed) {
    if (!mesh || !mesh.userData) return;
    const swing = Math.sin(phase) * Math.min(0.65, speed * 1.4);
    if (mesh.userData.legL) mesh.userData.legL.rotation.x = swing;
    if (mesh.userData.legR) mesh.userData.legR.rotation.x = -swing;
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

    Bunker.enemies.forEach((en) => {
      if (!en.alive) {
        en.ramCooldown = 0;
        return;
      }

      const worldX = BUNKER_CONFIG.x + en.x;
      const worldY = en.y;
      const worldZ = BUNKER_CONFIG.z + en.z;
      const dist = Math.hypot(px - worldX, pz - worldZ);

      if (en.hitFlash > 0) {
        en.hitFlash--;
        en.mesh.scale.setScalar(1.08);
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
        animateSoldierStride(en.mesh, Bunker.animClock * 4.5 + en.id, en.loadout.speed);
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
    if (boss) {
      if (!boss.alive) {
        boss.ramCooldown = 0;
        return;
      }

      if (boss.hitFlash > 0) boss.hitFlash--;
      if (boss.mesh.userData.hpBar) {
        boss.mesh.userData.hpBar.scale.x = Math.max(0.02, boss.hp / boss.maxHp);
      }
      if (boss.mesh.userData.aura) {
        boss.mesh.userData.aura.rotation.z += 0.04;
      }
      if (boss.mesh.userData.crown) {
        boss.mesh.userData.crown.position.y = 5.45 + Math.sin(Bunker.animClock * 2.5) * 0.35;
      }

      if (!boss.dormant && activeFight) {
        const worldBX = BUNKER_CONFIG.x + boss.x;
        const worldBZ = BUNKER_CONFIG.z + boss.z;
        const bossDist = Math.hypot(px - worldBX, pz - worldBZ);

        boss.mesh.rotation.y = Math.atan2(px - worldBX, pz - worldBZ);
        boss.x += boss.strafeDir * 0.24;
        if (Math.abs(boss.x) > 36) boss.strafeDir *= -1;
        const pushedBoss = pushOutFromSolids(boss.x, boss.z, boss.y, 1.4);
        boss.x = pushedBoss.x;
        boss.z = pushedBoss.z;
        boss.mesh.position.set(boss.x, boss.y, boss.z);
        animateSoldierStride(boss.mesh, Bunker.animClock * 3.8, 0.24);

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
      }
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
    removeLegacyBossDisplayBars();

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

    if (!Bunker.gameComplete && !S.gameComplete) {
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
    } else {
      Bunker.onRoof = overRoofDeck && (ent.y || 0) >= roofY - 4;
    }

    updateSafeRoomDoor(p, lx, lz);
    if (!Bunker.gameComplete && !S.gameComplete) {
      resolveBunkerCollisions(p);
      updateEnemies(p);
      checkVehicleRamEnemies(p);
      updateProjectiles(p);
    }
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

  // Roof-deck support for player & helicopters + suppress false chute lock on deck
  (function installRoofDeckPhysicsFix() {
    const S = getS();
    if (!S || window.GTA7._roofDeckPhysicsFix) return;
    window.GTA7._roofDeckPhysicsFix = true;

    function getDeckBounds() {
      const roofD = 104;
      const roofCenterZ = -BUNKER_CONFIG.d / 2 + roofD / 2;
      return {
        minX: BUNKER_CONFIG.x - BUNKER_CONFIG.w / 2 - 4,
        maxX: BUNKER_CONFIG.x + BUNKER_CONFIG.w / 2 + 4,
        minZ: BUNKER_CONFIG.z - BUNKER_CONFIG.d / 2 - 4,
        maxZ: BUNKER_CONFIG.z + roofCenterZ + roofD / 2 + 4,
        deckY: BUNKER_CONFIG.roofY || 14
      };
    }

    function isOnBunkerRoofXZ(x, z, b) {
      return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
    }

    const prevSurface = GTA7.getSurfaceHeightAt;
    GTA7.getSurfaceHeightAt = function (x, z, currentY) {
      const base = typeof prevSurface === 'function' ? prevSurface.apply(this, arguments) : 0;
      const b = getDeckBounds();
      if (isOnBunkerRoofXZ(x, z, b) && (currentY || 0) >= b.deckY - 6) {
        return Math.max(base, b.deckY);
      }
      return base;
    };

    const origUpdate = GTA7.NewStarlightBunker.update;
    GTA7.NewStarlightBunker.update = function () {
      const res = origUpdate.apply(this, arguments);
      const p = S.player;
      if (!p) return res;

      const b = getDeckBounds();
      const ent = p.inVehicle || p;
      const onDeck = isOnBunkerRoofXZ(ent.x || 0, ent.z || 0, b);

      if (onDeck && (ent.y || 0) >= b.deckY - 6 && (ent.y || 0) <= b.deckY + 18) {
        if ((ent.vy || 0) < 0 && ent.y <= b.deckY + 0.35) {
          ent.y = b.deckY;
          ent.vy = 0;
          ent.onGround = true;
        }
        if (p.inVehicle) {
          p.y = ent.y;
          p.inVehicle.vy = 0;
          if (p.inVehicle.mesh) p.inVehicle.mesh.position.y = ent.y;
        }

        p.isFreefalling = false;
        p.skydiving = false;
        p.freefall = false;
        p.vy = Math.max(p.vy || 0, 0);

        const banner = document.getElementById('chute-warning') || document.getElementById('prompt-banner');
        if (banner && /pull chute|alt\s*140/i.test(banner.textContent || '')) {
          banner.classList.add('hidden');
          banner.style.display = 'none';
        }
      }

      if (Array.isArray(S.vehicles)) {
        for (const v of S.vehicles) {
          if (!v || !['helicopter', 'heli', 'chopper'].includes(v.type)) continue;
          if (isOnBunkerRoofXZ(v.x || 0, v.z || 0, b) && (v.y || 0) < b.deckY && (v.y || 0) > -2) {
            v.y = b.deckY;
            v.vy = 0;
            if (v.mesh) v.mesh.position.y = b.deckY;
          }
        }
      }

      return res;
    };
  })();
})();
