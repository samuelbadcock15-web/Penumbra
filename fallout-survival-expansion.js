window.GTA7 = window.GTA7 || {};

(function () {
  if (window.GTA7._falloutExpansionLoaded) return;
  window.GTA7._falloutExpansionLoaded = true;

  const CFG = {
    carryWeightMax: 100,
    // Flanking left/right storage rooms around the Marcus / Ammu-Nation strip + annexes
    storageRooms: [
      { id: 'storage_west', name: 'ARCHIVE STORAGE WEST', x: -155, z: -134, icon: 'scroll' },
      { id: 'storage_east', name: 'ARCHIVE STORAGE EAST', x: -245, z: -134, icon: 'scroll' },
      { id: 'salvage_depot_1', name: 'SALVAGE ANNEX NORTH', x: 145, z: -66, icon: 'scroll' },
      { id: 'salvage_depot_2', name: 'SALVAGE ANNEX SOUTH', x: -145, z: 135, icon: 'scroll' }
    ],
    // Grassy square post-credits [M] for Pip-Boy pickup
    pipBoySquare: { x: -80, z: 95, radius: 10 },
    fogSpreadSpeed: 0.004,
    fogMaxDensity: 0.022,
    turretRange: 85,
    turretCooldown: 28
  };

  const JUNK_CATALOG = [
    { id: 'desk_fan', name: 'Desk Fan', weight: 6, parts: { steel: 2, gears: 2, screws: 1 } },
    { id: 'typewriter', name: 'Carlisle Typewriter', weight: 8, parts: { steel: 3, gears: 3, springs: 2 } },
    { id: 'duct_tape', name: 'Duct Tape Roll', weight: 2, parts: { adhesive: 3, cloth: 1 } },
    { id: 'hot_plate', name: 'Hot Plate', weight: 7, parts: { circuitry: 2, copper: 2, steel: 2 } },
    { id: 'alarm_clock', name: 'Alarm Clock', weight: 3, parts: { aluminum: 2, springs: 2, glass: 1 } },
    { id: 'wrench_kit', name: 'Adjustable Wrench', weight: 4, parts: { steel: 3, gears: 1 } },
    { id: 'fuse_box', name: 'Fuse Relay', weight: 5, parts: { circuitry: 3, copper: 2, rubber: 1 } },
    { id: 'wood_crate_scrap', name: 'Timber Plank Bundle', weight: 12, parts: { wood: 8, nails_steel: 1 } }
  ];

  const BUILD_BLUEPRINTS = {
    wall: {
      label: 'Scrap Wall',
      cost: { steel: 6, wood: 4 },
      hp: 350,
      w: 10,
      h: 7,
      d: 1.6
    },
    shelter: {
      label: 'Rad Shelter',
      cost: { steel: 14, wood: 10, rubber: 4, adhesive: 3 },
      hp: 900,
      w: 18,
      h: 10,
      d: 18
    },
    turret: {
      label: 'Auto Turret',
      cost: { steel: 8, gears: 4, springs: 3, circuitry: 3 },
      hp: 260,
      w: 3.2,
      h: 5.5,
      d: 3.2
    }
  };

  const State = {
    carryWeightMax: CFG.carryWeightMax,
    inventory: [],
    components: {
      steel: 12,
      gears: 4,
      springs: 4,
      circuitry: 2,
      adhesive: 4,
      rubber: 4,
      aluminum: 2,
      wood: 10,
      copper: 2,
      glass: 2,
      cloth: 2,
      screws: 2
    },
    containers: [],
    salvageNpcs: [],
    pipBoyPickedUp: false,
    pipBoyBeacon: null,
    pipBoyWristMesh: null,
    pipBoyOpen: false,
    pipBoyTab: 'SCRAP',
    buildMode: null,
    placedStructures: [],
    cataclysmTriggered: false,
    fogProgress: 0,
    fogCleared: false,
    zombieNightActive: false,
    zombieBackup: new WeakMap(),
    hudEl: null,
    pipBoyEl: null,
    builtRooms: false,
    clickBound: false,
    lastTickMs: 0
  };

  function getCarryWeight() {
    return State.inventory.reduce((sum, item) => sum + (item.weight || 0), 0);
  }

  function toast(text) {
    const el = document.getElementById('prompt-banner');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2000);
  }

  function addJunkItem(item) {
    const cur = getCarryWeight();
    if (cur + item.weight > State.carryWeightMax) {
      toast(`OVERENCUMBERED (${cur}/${State.carryWeightMax} WT) — Scrap or store junk!`);
      return false;
    }
    State.inventory.push({
      ...item,
      uid: `${item.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    });
    toast(`+${item.name} (${item.weight} WT)`);
    renderPipBoy();
    return true;
  }

  function scrapItemAt(index) {
    const item = State.inventory[index];
    if (!item) return;
    State.inventory.splice(index, 1);
    const parts = item.parts || {};
    for (const [k, v] of Object.entries(parts)) {
      if (k === 'nails_steel') {
        State.components.steel = (State.components.steel || 0) + v;
      } else {
        State.components[k] = (State.components[k] || 0) + v;
      }
    }
    toast(`SCRAPPED ${item.name.toUpperCase()}`);
    renderPipBoy();
  }

  function scrapAllJunk() {
    if (!State.inventory.length) return;
    while (State.inventory.length) scrapItemAt(0);
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => (State.components[k] || 0) >= v);
  }

  function spendCost(cost) {
    if (!canAfford(cost)) return false;
    for (const [k, v] of Object.entries(cost)) {
      State.components[k] -= v;
    }
    return true;
  }

  function attachWristPipBoy(player) {
    if (State.pipBoyWristMesh || !player || !player.mesh || !window.THREE) return;
    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.45, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
    );
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.3, 0.46),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    screen.position.set(0.34, 0.04, 0);
    cuff.add(screen);
    cuff.position.set(0.75, 1.85, 0.35);
    cuff.name = 'pipBoyWristMount';
    player.mesh.add(cuff);
    State.pipBoyWristMesh = cuff;
  }

  function createSalvageDudeMesh(label = 'SALVAGER') {
    const g = new THREE.Group();
    g.name = `salvageDude_${label}`;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    ring.raycast = () => {};
    g.add(ring);

    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.6, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
    );
    legs.position.y = 0.8;

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.1, 1.0),
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0x78350f,
        emissiveIntensity: 0.65,
        roughness: 0.55
      })
    );
    torso.position.y = 2.6;

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 1.0, 1.0),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x92400e, emissiveIntensity: 0.4 })
    );
    head.position.y = 4.25;

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    beacon.position.y = 5.6;
    g.userData.beacon = beacon;

    g.add(legs, torso, head, beacon);
    return g;
  }

  function spawnSalvageDudeAndLoot(scene, x, z, roomId = 'bay') {
    if (!scene || !window.THREE) return;
    if (State.salvageNpcs.some((n) => n.roomId === roomId)) return;

    const dude = createSalvageDudeMesh(roomId);
    dude.position.set(x, 0, z + 6);
    scene.add(dude);
    State.salvageNpcs.push({ roomId, x, z: z + 6, mesh: dude, gaveBonus: false });

    const litMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      roughness: 0.45
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });

    const spots = [
      [-6, -2], [0, -2], [6, -2],
      [-6, 4],  [6, 4]
    ];
    spots.forEach(([ox, oz], idx) => {
      const g = new THREE.Group();
      const crate = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.0, 2.4), litMat);
      crate.position.y = 1.0;
      const orb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), coreMat);
      orb.position.y = 2.65;
      g.add(crate, orb);
      g.position.set(x + ox, 0, z + oz);
      scene.add(g);

      const items = [
        JUNK_CATALOG[(idx * 2) % JUNK_CATALOG.length],
        JUNK_CATALOG[(idx * 2 + 1) % JUNK_CATALOG.length]
      ];
      const entry = {
        id: `${roomId}_lit_${idx}`,
        roomId,
        x: x + ox,
        y: 1.4,
        z: z + oz,
        label: `Salvage Crate #${idx + 1}`,
        looted: false,
        items,
        mesh: g,
        orb
      };
      g.userData.storageContainer = entry;
      State.containers.push(entry);
      const S = GTA7.State;
      if (S && Array.isArray(S.aimTargets)) S.aimTargets.push(g);
    });
  }

  function buildStorageContainers(scene) {
    if (State.builtRooms || !scene || !window.THREE) return;
    State.builtRooms = true;

    const S = GTA7.State || {};
    S.mapPins = S.mapPins || [];

    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0x0f172a, roughness: 0.75 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x78350f, emissiveIntensity: 0.6, roughness: 0.6 });

    CFG.storageRooms.forEach((room, rIdx) => {
      if (!S.mapPins.some((pin) => pin.id === room.id)) {
        S.mapPins.push({
          id: room.id,
          label: room.name,
          x: room.x,
          z: room.z,
          icon: room.icon || 'scroll',
          category: 'storage'
        });
      }

      spawnSalvageDudeAndLoot(scene, room.x, room.z, room.id);

      const offsets = [
        [-10, -8], [0, -8], [10, -8],
        [-10, 8],  [0, 8],  [10, 8]
      ];
      offsets.forEach(([ox, oz], cIdx) => {
        const g = new THREE.Group();
        g.name = `storageContainer_${rIdx}_${cIdx}`;
        const rack = new THREE.Mesh(new THREE.BoxGeometry(6, 4.5, 3), shelfMat);
        rack.position.y = 2.25;
        const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.2), crateMat);
        box.position.set(0, 1.0, 1.6);
        const tag = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        tag.position.set(0, 2.6, 1.6);
        g.add(rack, box, tag);
        g.position.set(room.x + ox, 0, room.z + oz);
        scene.add(g);

        const lootCount = 2 + ((rIdx + cIdx) % 2);
        const items = [];
        for (let i = 0; i < lootCount; i++) {
          items.push(JUNK_CATALOG[(rIdx * 3 + cIdx + i) % JUNK_CATALOG.length]);
        }

        const entry = {
          id: `${room.id}_crate_${cIdx}`,
          roomId: room.id,
          x: room.x + ox,
          y: 1.5,
          z: room.z + oz,
          label: `${room.name} Crate #${cIdx + 1}`,
          looted: false,
          items,
          mesh: g,
          orb: tag
        };
        g.userData.storageContainer = entry;
        State.containers.push(entry);
        if (Array.isArray(S.aimTargets)) S.aimTargets.push(g);
      });
    });
  }

  function ensurePipBoyBeacon(scene) {
    if (State.pipBoyBeacon || State.pipBoyPickedUp || !scene || !window.THREE) return;
    const { x, z } = CFG.pipBoySquare;
    const g = new THREE.Group();
    g.name = 'pipBoyPickupBeacon';
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 6.2, 32),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.4;
    const unit = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.4, 2.2),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    unit.position.y = 1.6;
    g.add(ring, unit);
    g.position.set(x, 0, z);
    scene.add(g);
    State.pipBoyBeacon = g;
  }

  function triggerSupermaxCataclysm(S) {
    if (State.cataclysmTriggered) return;
    State.cataclysmTriggered = true;
    State.fogCleared = false;
    State.fogProgress = 0;

    if (S) {
      S.missionMarker = null;
      S.mMarker = null;
      S.waypoint = null;
      S.activeObjective = null;
      S.missionStage = 'wasteland_fog_survival';
      S.missionName = 'WASTELAND NIGHTFALL — BUILD SHELTER';
    }
    const markerEl = document.getElementById('mission-marker') || document.getElementById('m-marker');
    if (markerEl) {
      markerEl.textContent = '';
      markerEl.style.display = 'none';
    }

    const prison = (S && S.prisonConfig) || { x: 630, z: -457 };
    if (typeof GTA7.triggerExplosion === 'function') {
      GTA7.triggerExplosion(prison.x, 4, prison.z, 180);
    } else if (GTA7.Audio && typeof GTA7.Audio.playExplosion === 'function') {
      GTA7.Audio.playExplosion();
    }

    const msg = 'EMERGENCY BROADCAST: Tartarus Supermax just detonated! A thick fog is rolling across Vice-Neo—build shelter before nightfall!';
    if (S) S.policeRadioMessage = msg;
    if (GTA7.Audio && !GTA7.Audio.muted && typeof GTA7.Audio.speakRadioSegment === 'function') {
      GTA7.Audio.speakRadioSegment('news', false, true);
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(msg));
      } catch (_) {}
    }

    if (S && S.scene) {
      const prisonObj = S.scene.getObjectByName('tartarusSupermaxCompound');
      if (prisonObj) prisonObj.visible = false;
    }
  }

  function ensurePipBoyUi() {
    if (State.pipBoyEl) return State.pipBoyEl;
    const el = document.createElement('div');
    el.id = 'gta7-pipboy-dash';
    el.style.cssText = [
      'position:fixed',
      'left:50%',
      'top:50%',
      'transform:translate(-50%,-50%)',
      'width:min(640px,94vw)',
      'max-height:82vh',
      'overflow:auto',
      'background:rgba(4,24,14,0.96)',
      'border:2px solid #4ade80',
      'box-shadow:0 0 36px rgba(74,222,128,0.35)',
      'color:#86efac',
      'font-family:monospace',
      'border-radius:12px',
      'padding:14px',
      'z-index:1200',
      'display:none'
    ].join(';');
    document.body.appendChild(el);
    State.pipBoyEl = el;
    return el;
  }

  function renderPipBoy() {
    const el = ensurePipBoyUi();
    if (!State.pipBoyOpen) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';

    const weight = getCarryWeight();
    const partsHtml = Object.entries(State.components)
      .map(
        ([k, v]) =>
          `<span style="padding:3px 7px;border:1px solid #22c55e;border-radius:6px;font-size:11px;">${k.toUpperCase()}: <b>${v}</b></span>`
      )
      .join(' ');

    const invHtml = State.inventory.length
      ? State.inventory
          .map(
            (it, idx) =>
              `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid rgba(74,222,128,0.2);font-size:12px;">
                <span>${it.name} (${it.weight} WT)</span>
                <button data-scrap-idx="${idx}" style="background:#14532d;color:#dcfce7;border:1px solid #4ade80;border-radius:6px;padding:3px 9px;cursor:pointer;font-weight:800;">SCRAP</button>
              </div>`
          )
          .join('')
      : '<div style="font-size:12px;opacity:0.75;">No junk in carry bag. Loot crates in storage rooms.</div>';

    const buildHtml = Object.entries(BUILD_BLUEPRINTS)
      .map(([key, bp]) => {
        const costText = Object.entries(bp.cost)
          .map(([k, v]) => `${v} ${k}`)
          .join(', ');
        const ok = canAfford(bp.cost);
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(74,222,128,0.2);font-size:12px;">
          <div><b>${bp.label}</b> <span style="opacity:0.8;">(${costText})</span></div>
          <button data-build-key="${key}" ${ok ? '' : 'disabled'} style="background:${ok ? '#22c55e' : '#1e293b'};color:${ok ? '#052e16' : '#64748b'};border:none;border-radius:6px;padding:5px 11px;cursor:pointer;font-weight:900;">PLACE</button>
        </div>`;
      })
      .join('');

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4ade80;padding-bottom:8px;margin-bottom:10px;">
        <strong>PIP-BOY 3000 • WT ${weight}/${State.carryWeightMax} • FOG ${State.fogCleared ? 'CLEARED' : Math.round(State.fogProgress * 100) + '%'}</strong>
        <div style="display:flex;gap:6px;">
          <button data-pb-tab="SCRAP" style="padding:4px 9px;cursor:pointer;background:#14532d;color:#fff;border:1px solid #4ade80;border-radius:6px;">SCRAP</button>
          <button data-pb-tab="BUILD" style="padding:4px 9px;cursor:pointer;background:#14532d;color:#fff;border:1px solid #4ade80;border-radius:6px;">BUILD</button>
          <button data-pb-close="1" style="padding:4px 9px;cursor:pointer;background:#7f1d1d;color:#fff;border:1px solid #f87171;border-radius:6px;">✕</button>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">${partsHtml}</div>
      ${
        State.pipBoyTab === 'BUILD'
          ? buildHtml
          : `<div style="margin-bottom:8px;"><button id="pb-scrap-all" style="padding:5px 10px;background:#22c55e;color:#052e16;border:none;border-radius:6px;font-weight:900;cursor:pointer;">SCRAP ALL JUNK</button></div>${invHtml}`
      }
    `;

    el.querySelectorAll('[data-pb-tab]').forEach((b) => {
      b.onclick = () => {
        State.pipBoyTab = b.getAttribute('data-pb-tab');
        renderPipBoy();
      };
    });
    el.querySelectorAll('[data-scrap-idx]').forEach((b) => {
      b.onclick = () => scrapItemAt(parseInt(b.getAttribute('data-scrap-idx'), 10));
    });
    const scrapAllBtn = el.querySelector('#pb-scrap-all');
    if (scrapAllBtn) scrapAllBtn.onclick = scrapAllJunk;

    el.querySelectorAll('[data-build-key]').forEach((b) => {
      b.onclick = () => {
        State.buildMode = b.getAttribute('data-build-key');
        State.pipBoyOpen = false;
        renderPipBoy();
        toast(`Click/Tap ground to place ${BUILD_BLUEPRINTS[State.buildMode].label}`);
      };
    });
    const closeBtn = el.querySelector('[data-pb-close]');
    if (closeBtn) {
      closeBtn.onclick = () => {
        State.pipBoyOpen = false;
        renderPipBoy();
      };
    }
  }

  function placeStructureAt(scene, type, x, z) {
    const bp = BUILD_BLUEPRINTS[type];
    if (!bp || !scene || !window.THREE || !spendCost(bp.cost)) {
      toast('Not enough scrapped components!');
      return;
    }
    const mat =
      type === 'turret'
        ? new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 })
        : type === 'shelter'
        ? new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 })
        : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bp.w, bp.h, bp.d), mat);
    mesh.position.set(x, bp.h / 2, z);
    scene.add(mesh);

    State.placedStructures.push({
      type,
      x,
      z,
      hp: bp.hp,
      maxHp: bp.hp,
      cooldown: 0,
      mesh
    });
    State.buildMode = null;
    toast(`Built ${bp.label}!`);
  }

  function lootContainer(container, player) {
    if (!container || container.looted) return;
    let addedAny = false;
    for (const item of container.items) {
      if (addJunkItem(item)) addedAny = true;
      else break;
    }
    if (addedAny) {
      container.looted = true;
      if (container.mesh) container.mesh.scale.set(1, 0.45, 1);
      if (player) player.carryWeight = getCarryWeight();
    }
  }

  function bindWorldClicks() {
    if (State.clickBound) return;
    State.clickBound = true;

    window.addEventListener('pointerdown', (e) => {
      const S = GTA7.State;
      const p = S && S.player;
      if (!S || !p || State.pipBoyOpen) return;

      if (State.buildMode && S.scene && S.camera && window.THREE) {
        const canvas = document.querySelector('canvas');
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const ndc = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
          );
          const ray = new THREE.Raycaster();
          ray.setFromCamera(ndc, S.camera);
          const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
          const pt = new THREE.Vector3();
          if (ray.ray.intersectPlane(plane, pt)) {
            placeStructureAt(S.scene, State.buildMode, pt.x, pt.z);
            return;
          }
        }
      }

      for (const npc of State.salvageNpcs) {
        if (!npc.gaveBonus && Math.hypot((p.x || 0) - npc.x, (p.z || 0) - npc.z) < 16) {
          npc.gaveBonus = true;
          addJunkItem(JUNK_CATALOG[1]);
          addJunkItem(JUNK_CATALOG[2]);
          toast('Salvager handed you extra junk to scrap!');
          return;
        }
      }

      for (const c of State.containers) {
        if (!c.looted && Math.hypot((p.x || 0) - c.x, (p.z || 0) - c.z) < 18) {
          lootContainer(c, p);
          return;
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === 'b' && State.pipBoyPickedUp) {
        State.pipBoyOpen = !State.pipBoyOpen;
        renderPipBoy();
      }
    });
  }

  function updateZombieNightCycle(S, p) {
    const tod = S && typeof S.timeOfDay === 'number' ? S.timeOfDay : 12;
    const shouldBeZombieNight = State.cataclysmTriggered && (tod >= 20 || tod < 6);

    if (shouldBeZombieNight !== State.zombieNightActive) {
      State.zombieNightActive = shouldBeZombieNight;
      const peds = (S && S.pedestrians) || [];
      for (const ped of peds) {
        if (!ped || !ped.mesh) continue;
        if (shouldBeZombieNight) {
          if (!State.zombieBackup.has(ped)) {
            State.zombieBackup.set(ped, { speed: ped.speed || 0.16, state: ped.state || 'walking' });
          }
          ped.isZombie = true;
          ped.zombieHp = 90;
          ped.state = 'walking';
          ped.mesh.traverse((child) => {
            if (child.isMesh && child.material && child.material.color) {
              if (!child.userData._origHex) child.userData._origHex = child.material.color.getHex();
              child.material.color.setHex(0x4d7c0f);
            }
          });
        } else {
          ped.isZombie = false;
          const prev = State.zombieBackup.get(ped);
          if (prev) {
            ped.speed = prev.speed;
            ped.state = prev.state;
          }
          ped.mesh.traverse((child) => {
            if (child.isMesh && child.material && child.material.color && child.userData._origHex) {
              child.material.color.setHex(child.userData._origHex);
            }
          });
        }
      }
    }

    if (!State.zombieNightActive || !S || !Array.isArray(S.pedestrians)) return;

    for (const ped of S.pedestrians) {
      if (!ped || !ped.isZombie || (ped.zombieHp || 0) <= 0) continue;
      const targetStruct = State.placedStructures.find(
        (st) => st.hp > 0 && Math.hypot(st.x - ped.x, st.z - ped.z) < 28
      );
      const tx = targetStruct ? targetStruct.x : p.x || 0;
      const tz = targetStruct ? targetStruct.z : p.z || 0;
      const dx = tx - ped.x;
      const dz = tz - ped.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 3.5) {
        ped.x += (dx / d) * 0.24;
        ped.z += (dz / d) * 0.24;
        if (ped.mesh) {
          ped.mesh.position.x = ped.x;
          ped.mesh.position.z = ped.z;
          ped.mesh.rotation.y = Math.atan2(dx, dz);
        }
      } else if (targetStruct) {
        targetStruct.hp = Math.max(0, targetStruct.hp - 0.35);
        if (targetStruct.hp <= 0 && targetStruct.mesh && S.scene) {
          S.scene.remove(targetStruct.mesh);
        }
      }
    }

    for (const st of State.placedStructures) {
      if (st.type !== 'turret' || st.hp <= 0) continue;
      if (st.cooldown > 0) {
        st.cooldown--;
        continue;
      }
      const zombie = S.pedestrians.find(
        (ped) => ped && ped.isZombie && (ped.zombieHp || 0) > 0 && Math.hypot(ped.x - st.x, ped.z - st.z) < CFG.turretRange
      );
      if (zombie) {
        st.cooldown = CFG.turretCooldown;
        zombie.zombieHp -= 45;
        if (zombie.zombieHp <= 0 && zombie.mesh) {
          zombie.mesh.rotation.z = Math.PI / 2;
        }
      }
    }
  }

  function clearFogFromMaps(S) {
    if (S && S.scene) {
      S.scene.fog = null;
    }

    const radar = document.getElementById('radar-canvas');
    if (radar && radar.getContext) {
      const ctx = radar.getContext('2d');
      ctx.clearRect(0, 0, radar.width, radar.height);
    }

    const worldMap =
      document.getElementById('world-map-canvas') ||
      document.getElementById('map-canvas');
    if (worldMap && worldMap.getContext) {
      const ctx = worldMap.getContext('2d');
      ctx.clearRect(0, 0, worldMap.width, worldMap.height);
    }

    const fogOverlay =
      document.getElementById('world-map-fog') ||
      document.getElementById('minimap-fog-overlay');
    if (fogOverlay) {
      fogOverlay.style.display = 'none';
      fogOverlay.remove();
    }
  }

  function drawFogOnMaps() {
    const S = GTA7.State;
    if (!State.cataclysmTriggered) return;

    if (!State.fogCleared) {
      State.fogProgress = Math.min(1, State.fogProgress + CFG.fogSpreadSpeed);
      if (State.fogProgress >= 1) {
        State.fogCleared = true;
        State.fogProgress = 0;
        clearFogFromMaps(S);
        toast('FOG HAS INFECTED THE CITY — RADAR & WORLD MAP CLEARED');
        return;
      }
    } else {
      clearFogFromMaps(S);
      return;
    }

    if (S && S.scene && window.THREE) {
      if (!S.scene.fog) S.scene.fog = new THREE.FogExp2(0x1e293b, 0.002);
      if (S.scene.fog.density !== undefined) {
        S.scene.fog.density = Math.min(CFG.fogMaxDensity, 0.002 + State.fogProgress * CFG.fogMaxDensity);
      }
    }

    const radar = document.getElementById('radar-canvas');
    if (radar && radar.getContext) {
      const ctx = radar.getContext('2d');
      const r = (radar.width / 2) * State.fogProgress;
      ctx.save();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
      ctx.beginPath();
      ctx.arc(radar.width / 2, radar.height / 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;

    const now = performance.now();
    State.lastTickMs = now;

    bindWorldClicks();
    if (S.scene) buildStorageContainers(S.scene);

    const t = now * 0.004;
    for (const npc of State.salvageNpcs) {
      if (npc.mesh && npc.mesh.userData && npc.mesh.userData.beacon) {
        npc.mesh.userData.beacon.rotation.y += 0.04;
        npc.mesh.userData.beacon.position.y = 5.6 + Math.sin(t) * 0.35;
      }
    }
    for (const c of State.containers) {
      if (!c.looted && c.orb) {
        c.orb.rotation.y += 0.03;
      }
    }

    const creditsDone = Boolean(
      S.gameComplete || (GTA7.StarlightFinale && GTA7.StarlightFinale.state && GTA7.StarlightFinale.state.completed)
    );
    if (creditsDone && !State.pipBoyPickedUp) {
      if (S.scene) ensurePipBoyBeacon(S.scene);
      S.missionMarker = 'M';
      S.mMarker = { letter: 'M', x: CFG.pipBoySquare.x, z: CFG.pipBoySquare.z, title: 'PIP-BOY PICKUP' };

      const d = Math.hypot((p.x || 0) - CFG.pipBoySquare.x, (p.z || 0) - CFG.pipBoySquare.z);
      if (d <= CFG.pipBoySquare.radius) {
        State.pipBoyPickedUp = true;
        if (State.pipBoyBeacon && S.scene) S.scene.remove(State.pipBoyBeacon);
        attachWristPipBoy(p);
        triggerSupermaxCataclysm(S);
        State.pipBoyOpen = true;
        renderPipBoy();
      }
    }

    drawFogOnMaps();
    updateZombieNightCycle(S, p);
  }

  GTA7.FalloutSurvival = {
    config: CFG,
    state: State,
    catalog: JUNK_CATALOG,
    blueprints: BUILD_BLUEPRINTS,
    spawnSalvageDudeAndLoot,
    scrapItemAt,
    scrapAllJunk,
    tick
  };

  function wrapStreetLife() {
    if (typeof GTA7.updateStreetLife === 'function' && !GTA7._falloutWrapped) {
      GTA7._falloutWrapped = true;
      const prev = GTA7.updateStreetLife;
      GTA7.updateStreetLife = function () {
        const res = prev.apply(this, arguments);
        tick();
        return res;
      };
    }
  }

  wrapStreetLife();
  setInterval(() => {
    wrapStreetLife();
    if (performance.now() - State.lastTickMs > 250) {
      tick();
    }
  }, 150);
})();
