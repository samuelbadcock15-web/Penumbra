window.GTA7 = window.GTA7 || {};

(function () {
  const CASINO_DOOR = {
    x: -1425,
    z: -312,
    pickupRadius: 16
  };

  // Default matches world-and-entities.js runway north end (x: 630, z: -310)
  const RUNWAY_END = {
    x: 630,
    z: -310,
    axis: 'z',
    dir: 1
  };

  const PRISON_POS = {
    name: 'TARTARUS SUPERMAX PRISON',
    x: RUNWAY_END.x,
    z: RUNWAY_END.z - 147,
    w: 340,
    d: 290,
    gateOffsetZ: 147,
    breachRadius: 56,
    cellCenterX: 0,
    cellCenterZ: -78
  };

  const FINAL_TOWER_POS = {
    x: 240,
    z: -180,
    name: 'STARLIGHT BUNKER'
  };

  const CONTACTS = [
    { id: 'maya', name: 'Maya', role: 'Fixer', number: '07700 900112', status: 'Available' },
    { id: 'marcus', name: 'Marcus', role: 'Crew', number: '07700 900219', status: 'No answer' },
    { id: 'vinny', name: 'Vinny', role: 'Casino / Loan Shark', number: '07700 900304', status: 'Outside Casino' },
    { id: 'victor', name: 'Victor', role: 'Supermax Wing', number: '07700 900998', status: 'Blocked' },
    { id: 'dante', name: 'Dante', role: 'Comms / Directions', number: '07700 900777', status: 'Gives Directions' }
  ];

  const SLOT_USE_RADIUS = 8.5;
  const MODAL_REOPEN_COOLDOWN_MS = 1800;

  const Mission = {
    hasPhoneAndWallet: false,
    vinnyCalled: false,
    vinnyInCar: false,
    vinnyMesh: null,
    danteCalled: false,
    prisonBuilt: false,
    prisonResolved: false,
    forceFieldCleared: false,
    propsHidden: false,
    lastMarkerText: '',
    prisonGroup: null,
    gateBarsGroup: null,
    gateBreached: false,
    victorMesh: null,
    victorRing: null,
    cellDoorBars: null,
    cellDoorCollider: null,
    cellLocked: false,
    prisonBeacon: null,
    prisonRing: null,
    spotlights: [],
    policeCruisers: [],
    policeLights: [],
    courtyardOfficers: [],
    pursuitStarted: false,
    k9Dogs: [],
    guards: [],
    droppedBatons: [],
    hasGuardBaton: false,
    phase: 'need_phone',
    selectedContactIndex: 2,
    callStatusText: '',
    bannerTimer: 0,
    bannerEl: null,
    phoneBtnEl: null,
    cellHudEl: null,
    keyBound: false,
    lastCloseAt: 0,
    suppressAutoOpenUntil: 0,
    cameraShake: 0,
    animClock: 0,
    lastSample: null,
    pinnedTicks: 0
  };

  function isFinaleActive() {
    return Boolean(window.GTA7 && GTA7.StarlightFinale && GTA7.StarlightFinale.state && GTA7.StarlightFinale.state.active);
  }

  function getModalElements() {
    const modal = document.getElementById('pocket-modal-backdrop') || document.getElementById('pocket-gear-modal');
    const titleEl = document.getElementById('pocket-modal-title') || document.getElementById('pocket-gear-title');
    const bodyEl = document.getElementById('pocket-modal-body') || document.getElementById('pocket-gear-body');
    const closeBtn = document.getElementById('pocket-modal-close') || document.getElementById('pocket-gear-close');
    return { modal, titleEl, bodyEl, closeBtn };
  }

  function isContactsModalOpen() {
    const { modal } = getModalElements();
    if (!modal) return false;
    return !modal.classList.contains('hidden') && modal.style.display !== 'none';
  }

  function getPrisonGateCoords() {
    const S = GTA7.State;
    if (S && S.prisonGate && typeof S.prisonGate.x === 'number' && typeof S.prisonGate.z === 'number') {
      return {
        x: S.prisonGate.x,
        z: S.prisonGate.z,
        name: S.prisonGate.name || PRISON_POS.name
      };
    }
    return {
      x: PRISON_POS.x,
      z: PRISON_POS.z + PRISON_POS.gateOffsetZ,
      name: PRISON_POS.name
    };
  }

  function getFinalTowerCoords(S) {
    if (window.GTA7 && GTA7.NewStarlightBunker && GTA7.NewStarlightBunker.config) {
      const cfg = GTA7.NewStarlightBunker.config;
      return {
        x: cfg.x,
        z: cfg.z + cfg.d / 2 + 8,
        name: cfg.name || FINAL_TOWER_POS.name
      };
    }
    if (isFinaleActive()) {
      const f = GTA7.StarlightFinale.state;
      return {
        x: typeof f.extractX === 'number' ? f.extractX : FINAL_TOWER_POS.x,
        z: typeof f.extractZ === 'number' ? f.extractZ : FINAL_TOWER_POS.z,
        name: FINAL_TOWER_POS.name
      };
    }
    if (S && S.starlightTower && typeof S.starlightTower.x === 'number' && typeof S.starlightTower.z === 'number') {
      return {
        x: S.starlightTower.x,
        z: S.starlightTower.z,
        name: S.starlightTower.name || FINAL_TOWER_POS.name
      };
    }
    return FINAL_TOWER_POS;
  }

  function rebuildPrisonGroup(scene) {
    if (!scene || !window.THREE) return;
    Mission.prisonBuilt = false;
    Mission.forceFieldCleared = false;
    Mission.guards = [];
    Mission.droppedBatons = [];
    Mission.policeCruisers = [];
    Mission.courtyardOfficers = [];
    buildPrisonCompound(scene);
  }

  function setPrisonLocation(x, z, opts = {}) {
    const samePos = Math.abs(PRISON_POS.x - x) < 0.5 && Math.abs(PRISON_POS.z - z) < 0.5;
    PRISON_POS.x = x;
    PRISON_POS.z = z;
    if (typeof opts.gateOffsetZ === 'number') PRISON_POS.gateOffsetZ = opts.gateOffsetZ;
    if (opts.name) PRISON_POS.name = opts.name;
    Mission.prisonResolved = true;
    if (!samePos && GTA7.State && GTA7.State.scene) {
      if (Mission.prisonGroup) {
        Mission.prisonGroup.position.set(PRISON_POS.x, 0, PRISON_POS.z);
      } else {
        rebuildPrisonGroup(GTA7.State.scene);
      }
    }
    if (Mission.vinnyCalled && Mission.prisonBeacon) {
      Mission.prisonBeacon.visible = !Mission.gateBreached;
    }
  }

  function resolveAirbaseLocation(S) {
    if (Mission.prisonResolved || !S) return;
    Mission.prisonResolved = true;
    if (S.prisonConfig) {
      PRISON_POS.name = S.prisonConfig.name || PRISON_POS.name;
      PRISON_POS.x = S.prisonConfig.x;
      PRISON_POS.z = S.prisonConfig.z;
      PRISON_POS.w = S.prisonConfig.w;
      PRISON_POS.d = S.prisonConfig.d;
      PRISON_POS.gateOffsetZ = S.prisonConfig.gateOffsetZ;
      PRISON_POS.cellCenterX = S.prisonConfig.cellCenterX;
      PRISON_POS.cellCenterZ = S.prisonConfig.cellCenterZ;
      RUNWAY_END.x = S.prisonConfig.x;
      RUNWAY_END.z = S.prisonConfig.z + S.prisonConfig.gateOffsetZ;
    } else if (S.prisonGate) {
      RUNWAY_END.x = S.prisonGate.x;
      RUNWAY_END.z = S.prisonGate.z;
      PRISON_POS.x = S.prisonGate.x;
      PRISON_POS.z = S.prisonGate.z - PRISON_POS.gateOffsetZ;
    } else {
      PRISON_POS.x = RUNWAY_END.x;
      PRISON_POS.z = RUNWAY_END.z - PRISON_POS.gateOffsetZ;
    }
  }

  function ensureBanner() {
    if (Mission.bannerEl) return Mission.bannerEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'vinny-prison-banner';
    el.style.cssText = [
      'position:fixed',
      'top:174px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(10,16,32,0.96)',
      'border:2px solid #06b6d4',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:12px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'z-index:35',
      'pointer-events:none',
      'display:none',
      'max-width:94vw',
      'text-align:center',
      'box-shadow:0 10px 26px rgba(0,0,0,0.75)'
    ].join(';');
    hud.appendChild(el);
    Mission.bannerEl = el;
    return el;
  }

  function ensureCallVinnyButton() {
    if (Mission.phoneBtnEl) return Mission.phoneBtnEl;
    const hud = document.getElementById('hud') || document.body;
    const btn = document.createElement('button');
    btn.id = 'call-vinny-phone-btn';
    btn.type = 'button';
    btn.style.cssText = [
      'position:fixed',
      'bottom:96px',
      'right:18px',
      'z-index:45',
      'display:none',
      'padding:10px 16px',
      'border-radius:12px',
      'border:2px solid #38bdf8',
      'background:#0f172a',
      'color:#e0f2fe',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:900',
      'cursor:pointer',
      'box-shadow:0 10px 24px rgba(0,0,0,0.7)'
    ].join(';');
    btn.textContent = '📞 Click Mobile to Call Vinny';
    btn.addEventListener('click', () => openPhoneContactsModal(true));
    hud.appendChild(btn);
    Mission.phoneBtnEl = btn;
    return btn;
  }

  function ensureCellHud() {
    if (Mission.cellHudEl) return Mission.cellHudEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'tartarus-cell-hud';
    el.style.cssText = [
      'position:fixed',
      'bottom:132px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(28,8,12,0.95)',
      'border:2px solid #ef4444',
      'color:#fecaca',
      'padding:10px 18px',
      'border-radius:12px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:900',
      'z-index:36',
      'display:none',
      'text-align:center',
      'box-shadow:0 12px 30px rgba(0,0,0,0.85)'
    ].join(';');
    el.textContent = 'TARTARUS CELL #09 • CLICK MOBILE TO PHONE DANTE OR DRIVE OUT TO [M]';
    hud.appendChild(el);
    Mission.cellHudEl = el;
    return el;
  }

  function showBanner(text, borderHex = '#06b6d4', speak = true) {
    const el = ensureBanner();
    el.style.borderColor = borderHex;
    el.textContent = '';
    el.style.display = 'none';
    Mission.bannerTimer = 0;

    const audio = GTA7.Audio;
    const clean = String(text || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
    if (speak && clean && (!audio || !audio.muted) && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.rate = 1.02;
        u.pitch = 0.88;
        u.volume = 0.85;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function hideAllSlotModals() {
    ['#pocket-modal-backdrop', '#pocket-gear-modal', '#royal-mirage-slots-modal', '#pin-slot-modal', '#pin-slot-overlay'].forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        el.style.display = 'none';
        el.classList.add('hidden');
        el.style.pointerEvents = 'none';
      });
    });
  }

  function closePhoneContactsModal() {
    const now = performance.now();
    Mission.lastCloseAt = now;
    Mission.suppressAutoOpenUntil = Math.max(Mission.suppressAutoOpenUntil || 0, now + MODAL_REOPEN_COOLDOWN_MS);
    Mission.callStatusText = '';

    const S = GTA7.State;
    const p = S && S.player;
    if (p && p.activeModal === 'pocket_gear') p.activeModal = null;

    hideAllSlotModals();

    if (typeof GTA7.closePocketUi === 'function' && !GTA7._closingFromMission) {
      GTA7._closingFromMission = true;
      try {
        GTA7.closePocketUi();
      } catch (_) {} finally {
        GTA7._closingFromMission = false;
      }
    }
    if (!Mission.cellLocked && typeof GTA7.closeRoyalMirageBasementSlots === 'function' && !GTA7._closingSlotsFromMission) {
      GTA7._closingSlotsFromMission = true;
      try {
        GTA7.closeRoyalMirageBasementSlots();
      } catch (_) {} finally {
        GTA7._closingSlotsFromMission = false;
      }
    }
  }

  function bindCloseButtonCleanly() {
    const { closeBtn } = getModalElements();
    if (!closeBtn || closeBtn.dataset.vinnyCloseBound === '1') return;
    closeBtn.dataset.vinnyCloseBound = '1';
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      closePhoneContactsModal();
    });
  }

  function isNearAnySlotMachine(S, p) {
    if (Mission.cellLocked) return false;
    if (!p || !p.hasCasinoPhone || !window.THREE) return false;
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const wp = new THREE.Vector3();
    const meshes = window.GTA7 && window.GTA7._pinSlotMeshes;
    if (Array.isArray(meshes) && meshes.length) {
      for (const entry of meshes) {
        const obj = entry && (entry.mesh || entry.group || entry.cabinet);
        if (obj && obj.position) {
          obj.getWorldPosition(wp);
          if (Math.hypot((px || 0) - wp.x, (pz || 0) - wp.z) <= SLOT_USE_RADIUS) return true;
        }
      }
    }
    return false;
  }

  function reparentCruiserToWorld(S, carOrVeh) {
    if (!S || !S.scene || !carOrVeh) return;
    const entry = carOrVeh.vehicleRef
      ? carOrVeh
      : Mission.policeCruisers.find((c) => c && c.vehicleRef === carOrVeh) || null;
    const veh = carOrVeh.vehicleRef || carOrVeh;
    const mesh = veh.mesh || (entry && entry.mesh);
    if (!mesh) return;

    const worldX = typeof veh.x === 'number' ? veh.x : PRISON_POS.x + (entry ? entry.x : 0);
    const worldZ = typeof veh.z === 'number' ? veh.z : PRISON_POS.z + (entry ? entry.z : 0);
    const yaw = typeof veh.yaw === 'number' ? veh.yaw : mesh.rotation.y || 0;

    if (mesh.parent && mesh.parent !== S.scene) {
      mesh.parent.remove(mesh);
      S.scene.add(mesh);
    }

    veh.x = worldX;
    veh.z = worldZ;
    veh.y = veh.y || 0;
    veh.yaw = yaw;
    veh.isPrisonCruiser = true;
    veh.aiState = veh.aiState || 'parked';
    veh.sirenOn = Boolean(veh.stolenByPlayer || (entry && entry.sirensActive));
    if (typeof veh.maxSpeed !== 'number') veh.maxSpeed = 1.95;
    if (typeof veh.baseMaxSpeed !== 'number') veh.baseMaxSpeed = veh.maxSpeed;
    if (typeof veh.hp !== 'number') veh.hp = 180;
    if (typeof veh.maxHp !== 'number') veh.maxHp = 180;

    mesh.position.set(worldX, veh.y, worldZ);
    mesh.rotation.y = yaw;
    mesh.visible = true;

    if (Array.isArray(S.aimTargets) && !S.aimTargets.includes(mesh)) {
      S.aimTargets.push(mesh);
    }

    if (entry) {
      entry.x = worldX - PRISON_POS.x;
      entry.z = worldZ - PRISON_POS.z;
    }

    const col = veh.collider || (entry && entry.collider);
    if (col && Array.isArray(S.colliders)) {
      const idx = S.colliders.indexOf(col);
      if (idx !== -1) S.colliders.splice(idx, 1);
    }
  }

  function syncPlayerHijackedPrisonCruiser(S, p) {
    if (!S || !p || !p.inVehicle) return;
    const veh = p.inVehicle;
    if (veh.isPrisonCruiser) {
      veh.stolenByPlayer = true;
      veh.aiState = 'player_driven';
      veh.doorsOpen = true;
      const entry = Mission.policeCruisers.find((c) => c && c.vehicleRef === veh);
      if (entry) {
        entry.manned = false;
        entry.stolenByPlayer = true;
      }
      reparentCruiserToWorld(S, veh);
    }
  }

  // Keep prison cruisers in the world during escape without hijacking player-driven cars
  function cleanupUnstolenPrisonCruisers(keepVeh) {
    const S = GTA7.State;
    if (!S) return;
    const activeVeh = keepVeh || (S.player && S.player.inVehicle) || null;

    for (const car of Mission.policeCruisers) {
      if (!car) continue;
      const veh = car.vehicleRef;
      const isPlayerCar =
  Boolean(activeVeh && veh === activeVeh) ||
  Boolean(veh && veh.aiState === 'player_driven') ||
  Boolean(veh && veh.wasDrivenByPlayer) ||
  Boolean(car.stolenByPlayer) ||
  Boolean(veh && veh.stolenByPlayer);

      reparentCruiserToWorld(S, car);
      if (veh && Array.isArray(S.vehicles) && !S.vehicles.includes(veh)) {
        S.vehicles.push(veh);
      }

      if (isPlayerCar) {
        car.manned = false;
        car.stolenByPlayer = true;
        if (veh) {
          veh.stolenByPlayer = true;
          veh.aiState = 'player_driven';
        }
      } else if (Mission.pursuitStarted && veh && veh.aiState === 'parked') {
        veh.aiState = 'patrol';
        veh.sirenOn = true;
      }
    }
  }

  function triggerEscapePursuitToTower(S, p) {
    if (Mission.pursuitStarted) return;
    Mission.pursuitStarted = true;
    Mission.cellLocked = false;
    Mission.phase = 'escape_pursuit';

    if (Mission.cellHudEl) Mission.cellHudEl.style.display = 'none';
    if (Mission.cellDoorBars) Mission.cellDoorBars.visible = false;
    if (S && Array.isArray(S.colliders) && Mission.cellDoorCollider) {
      const idx = S.colliders.indexOf(Mission.cellDoorCollider);
      if (idx !== -1) S.colliders.splice(idx, 1);
      Mission.cellDoorCollider = null;
    }

    if (p) {
      p.trappedInCell = false;
      p.inCellSanctuary = false;
      p.activeModal = null;
      p.wantedLevel = Math.max(p.wantedLevel || 0, 3);
      syncPlayerHijackedPrisonCruiser(S, p);
    }

    cleanupUnstolenPrisonCruisers(p && p.inVehicle ? p.inVehicle : null);

    if (S) {
      S.wantedLevel = Math.max(S.wantedLevel || 0, 3);
      S.prisonGate = S.prisonGate || {};
      S.prisonGate.broken = true;
    }

    Mission.courtyardOfficers.forEach((off, i) => {
      if (!off || !off.mesh || off.state === 'down') return;
      const car = Mission.policeCruisers[i % Math.max(1, Mission.policeCruisers.length)];
      if (car && (car.stolenByPlayer || (car.vehicleRef && car.vehicleRef === (p && p.inVehicle)))) return;
      off.targetCar = car || null;
      off.state = car ? 'running_to_car' : 'pursuit';
      off.mesh.visible = true;
    });

    const tower = getFinalTowerCoords(S);
    if (S) {
      S.missionMarker = 'M';
      S.missionStage = 'starlight_plaza_escape';
      S.missionName = `DRIVE TO ${tower.name}`;
      S.activeObjective = {
        id: 'starlight_tower_escape',
        marker: 'M',
        label: `M — ${tower.name}`,
        x: tower.x,
        z: tower.z,
        targetName: tower.name
      };
      S.waypoint = { x: tower.x, z: tower.z, label: `M: ${tower.name}` };
      S.mMarker = { letter: 'M', x: tower.x, z: tower.z, title: tower.name };
    }
    if (p) {
      p.objectiveMarker = 'M';
      p.objectiveTarget = { x: tower.x, z: tower.z, label: tower.name };
    }
  }

  // Dante gives directions / waypoint; no cutscene or cruiser removal
  function callDante(S, p) {
    S = S || GTA7.State;
    p = p || (S && S.player);
    Mission.danteCalled = true;
    if (Mission.cellLocked) {
      Mission.cellLocked = false;
      if (Mission.cellHudEl) Mission.cellHudEl.style.display = 'none';
      if (Mission.cellDoorBars) Mission.cellDoorBars.visible = false;
      if (S && Array.isArray(S.colliders) && Mission.cellDoorCollider) {
        const idx = S.colliders.indexOf(Mission.cellDoorCollider);
        if (idx !== -1) S.colliders.splice(idx, 1);
        Mission.cellDoorCollider = null;
      }
      if (p) {
        p.trappedInCell = false;
        p.inCellSanctuary = false;
      }
    }
    Mission.pursuitStarted = true;
    Mission.phase = 'escape_pursuit';
    cleanupUnstolenPrisonCruisers(p && p.inVehicle ? p.inVehicle : null);

    const tower = getFinalTowerCoords(S);
    if (S) {
      S.missionMarker = 'M';
      S.missionStage = 'starlight_plaza_escape';
      S.missionName = `DRIVE TO ${tower.name}`;
      S.activeObjective = {
        id: 'starlight_tower_escape',
        marker: 'M',
        label: `M — ${tower.name}`,
        x: tower.x,
        z: tower.z,
        targetName: tower.name
      };
      S.waypoint = { x: tower.x, z: tower.z, label: `M: ${tower.name}` };
      S.mMarker = { letter: 'M', x: tower.x, z: tower.z, title: tower.name };
    }
    if (p) {
      p.objectiveMarker = 'M';
      p.objectiveTarget = { x: tower.x, z: tower.z, label: tower.name };
    }
    showBanner(`DANTE: "Head straight to ${tower.name} [M] (${Math.round(tower.x)}, ${Math.round(tower.z)}) — keep moving!"`, '#f59e0b', true);
  }

  function renderContactsModal() {
    const { modal, titleEl, bodyEl } = getModalElements();
    if (!modal || !titleEl || !bodyEl) return;

    bindCloseButtonCleanly();

    const S = GTA7.State;
    const p = S && S.player;
    const nearSlot = isNearAnySlotMachine(S, p);
    const active = CONTACTS[Mission.selectedContactIndex] || CONTACTS[2];
    const isVinny = active.id === 'vinny';
    const isDante = active.id === 'dante';
    const vinnyDisabled = isVinny && Mission.vinnyCalled;
    const callEnabled = (isVinny && !vinnyDisabled) || isDante;
    const tower = getFinalTowerCoords(S);

    titleEl.textContent = '📱 PHONE • CONTACTS';
    bodyEl.innerHTML = `
      <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">USE PREV / NEXT (OR ↑/↓) TO CYCLE • PRESS CALL • ESC / X TO CLOSE</div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
        ${CONTACTS.map((c, idx) => {
          const selected = idx === Mission.selectedContactIndex;
          let status = c.status;
          if (c.id === 'vinny' && Mission.vinnyCalled) status = 'With You (En Route)';
          if (c.id === 'dante') status = Mission.danteCalled ? `Route Set → ${tower.name}` : 'Gives Directions';
          return `
            <button type="button" data-contact-idx="${idx}" style="display:flex;justify-content:space-between;align-items:center;width:100%;padding:9px 12px;border-radius:10px;border:1px solid ${selected ? '#38bdf8' : '#334155'};background:${selected ? '#132540' : '#070d19'};color:#f8fafc;font-family:inherit;cursor:pointer;text-align:left;">
              <span>
                <strong style="color:${selected ? '#7dd3fc' : '#f8fafc'};">${selected ? '▶ ' : ''}${c.name}</strong>
                <span style="color:#94a3b8;font-size:11px;margin-left:6px;">${c.role}</span>
              </span>
              <span style="font-size:10px;color:${c.id === 'vinny' || c.id === 'dante' ? '#4ade80' : '#64748b'};">${status}</span>
            </button>
          `;
        }).join('')}
      </div>
      <div style="background:#070d19;border:1px solid #334155;border-radius:10px;padding:10px;font-size:12px;margin-bottom:10px;">
        <div><strong>Selected:</strong> ${active.name} (${active.number})</div>
        <div id="vp-call-status" style="margin-top:4px;color:${callEnabled ? '#4ade80' : '#facc15'};">
          ${Mission.callStatusText || (isDante ? `Phone Dante to mark ${tower.name} [M] and hear where to drive.` : vinnyDisabled ? 'Vinny is already with you. Follow [M] to Tartarus Supermax.' : isVinny ? 'Ready to call Vinny outside the casino.' : 'No response from this contact right now.')}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:8px;${nearSlot ? 'margin-bottom:8px;' : ''}">
        <button id="vp-prev-contact" type="button" style="padding:10px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#e2e8f0;font-weight:800;cursor:pointer;">↑ Prev</button>
        <button id="vp-next-contact" type="button" style="padding:10px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#e2e8f0;font-weight:800;cursor:pointer;">↓ Next</button>
        <button id="vp-call-btn" type="button" ${callEnabled ? '' : 'disabled'} style="padding:10px;border-radius:10px;border:none;background:${callEnabled ? '#10b981' : '#334155'};color:${callEnabled ? '#031b12' : '#94a3b8'};font-weight:900;cursor:${callEnabled ? 'pointer' : 'not-allowed'};">
          ${vinnyDisabled ? '✓ With You' : `📞 Call ${active.name}`}
        </button>
      </div>
      ${
        nearSlot
          ? `<button id="vp-open-penumbra" type="button" style="width:100%;padding:10px;border-radius:10px;border:1px solid #facc15;background:#1e293b;color:#fef08a;font-weight:900;cursor:pointer;">🔐 Open Penumbra OS</button>`
          : ''
      }
    `;

    bodyEl.querySelectorAll('[data-contact-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Mission.selectedContactIndex = Number(btn.getAttribute('data-contact-idx')) || 0;
        Mission.callStatusText = '';
        renderContactsModal();
      });
    });

    const prevBtn = document.getElementById('vp-prev-contact');
    const nextBtn = document.getElementById('vp-next-contact');
    const callBtn = document.getElementById('vp-call-btn');
    const penumbraBtn = document.getElementById('vp-open-penumbra');

    if (prevBtn) {
      prevBtn.onclick = () => {
        Mission.selectedContactIndex = (Mission.selectedContactIndex - 1 + CONTACTS.length) % CONTACTS.length;
        Mission.callStatusText = '';
        renderContactsModal();
      };
    }
    if (nextBtn) {
      nextBtn.onclick = () => {
        Mission.selectedContactIndex = (Mission.selectedContactIndex + 1) % CONTACTS.length;
        Mission.callStatusText = '';
        renderContactsModal();
      };
    }
    if (callBtn && callEnabled) {
      callBtn.onclick = () => {
        if (isVinny) {
          callVinny(S, p);
          closePhoneContactsModal();
        } else if (isDante) {
          callDante(S, p);
          closePhoneContactsModal();
        }
      };
    }
    if (penumbraBtn) {
      penumbraBtn.onclick = () => {
        closePhoneContactsModal();
        if (typeof GTA7.openRoyalMirageBasementSlots === 'function') {
          GTA7.openRoyalMirageBasementSlots();
        }
      };
    }

    if (p) p.activeModal = 'pocket_gear';
    modal.style.pointerEvents = 'auto';
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }

  function openPhoneContactsModal(explicitUserAction = false) {
    if (!explicitUserAction && performance.now() < Mission.suppressAutoOpenUntil) return;
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !(p.hasCasinoPhone && p.hasCasinoWallet)) {
      showBanner('Pick up your phone & wallet first.', '#facc15', false);
      return;
    }
    Mission.hasPhoneAndWallet = true;
    if (Mission.cellLocked && !Mission.danteCalled) {
      Mission.selectedContactIndex = 4; // Dante
    }
    renderContactsModal();
  }

  function installPhoneOverride() {
    if (GTA7._vinnyPhoneWrapped || typeof GTA7.openPocketPhone !== 'function') return;
    GTA7._vinnyPhoneWrapped = true;
    const origOpenPhone = GTA7.openPocketPhone;
    GTA7.openPocketPhone = function () {
      if (performance.now() < Mission.suppressAutoOpenUntil) return;
      const S = GTA7.State;
      const p = S && S.player;
      if (Mission.cellLocked || (p && p.hasCasinoPhone && p.hasCasinoWallet)) {
        openPhoneContactsModal(true);
        return;
      }
      return origOpenPhone.apply(this, arguments);
    };
  }

  function hideCasinoPhoneAndWalletProps(scene) {
    if (Mission.propsHidden || !scene || typeof scene.traverse !== 'function') return;
    Mission.propsHidden = true;
    scene.traverse((obj) => {
      if (!obj || !obj.name) return;
      const n = obj.name.toLowerCase();
      if (n.includes('casinophoneprop') || n.includes('casinowalletprop') || n.includes('phone_pickup') || n.includes('wallet_pickup')) {
        obj.visible = false;
      }
    });
  }

  function guardSlotPhoneCalls() {
    if (typeof GTA7.openRoyalMirageBasementSlots === 'function' && !GTA7._slotGuardWrapped) {
      GTA7._slotGuardWrapped = true;
      const origOpen = GTA7.openRoyalMirageBasementSlots;
      GTA7.openRoyalMirageBasementSlots = function () {
        if (Mission.cellLocked) {
          openPhoneContactsModal(true);
          return;
        }
        if (performance.now() < Mission.suppressAutoOpenUntil) return;
        const S = GTA7.State;
        const p = S && S.player;
        if (!isNearAnySlotMachine(S, p)) {
          showBanner(`Get within ${SLOT_USE_RADIUS}m of a slot machine with your phone to use Penumbra OS.`, '#facc15', false);
          return;
        }
        return origOpen.apply(this, arguments);
      };
    }
  }

  function makeFallbackHumanMesh(jacketHex, accentHex, pantsHex = 0x0f172a) {
    const g = new THREE.Group();
    const coat = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 2.25, 0.9),
      new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.72 })
    );
    coat.position.y = 1.65;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xe0ac69 })
    );
    head.position.y = 3.25;
    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.1, 0.75),
      new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.85 })
    );
    legs.position.y = 0.55;
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.28, 0.95),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    trim.position.y = 2.25;
    g.add(coat, head, legs, trim);
    return g;
  }

  function makeGangsterVinnyMesh() {
    const g = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.55, metalness: 0.15 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.88 });
    const crimsonMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.75 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.25, 0.96), coatMat);
    torso.position.y = 1.85;
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 18), goldMat);
    chain.rotation.x = Math.PI / 2.3;
    chain.position.set(0, 2.66, 0.35);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), skinMat);
    head.position.y = 3.42;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.58, 0.12, 16), crimsonMat);
    hatBand.position.y = 3.94;
    g.add(torso, chain, head, hatBand);
    return g;
  }

  function createMeleeWeapon(kind) {
    const grp = new THREE.Group();
    if (kind === 'shield_baton') {
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 2.25, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, transparent: true, opacity: 0.9 })
      );
      shield.position.set(-0.35, 1.65, 0.75);
      const baton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.11, 1.85, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.35 })
      );
      baton.position.set(0.85, 1.9, 0.75);
      baton.rotation.x = Math.PI / 3;
      grp.add(shield, baton);
    } else {
      const baton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.11, 1.85, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 })
      );
      baton.position.y = 0.85;
      grp.add(baton);
    }
    return grp;
  }

  function spawnMeleeGuard(parentGrp, x, z, kind, idx) {
    const createMesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? (opts) => GTA7.Models.createHumanMesh(opts)
        : (opts) => makeFallbackHumanMesh(opts.jacketHex, opts.accentHex, opts.pantsHex);

    const mesh = createMesh({
      isPlayer: false,
      jacketHex: kind === 'shield_baton' ? 0x1e293b : 0x312e81,
      accentHex: kind === 'shield_baton' ? 0x38bdf8 : 0xfacc15,
      pantsHex: 0x090d16,
      skinHex: 0xd9a066,
      hairHex: 0x111827
    });

    const weapon = createMeleeWeapon(kind);
    mesh.add(weapon);
    mesh.position.set(x, 0, z);
    mesh.name = `tartarusMeleeGuard_${idx}`;
    parentGrp.add(mesh);

    return {
      id: idx,
      kind,
      mesh,
      weapon,
      hp: kind === 'shield_baton' ? 120 : 95,
      alive: true,
      droppedBaton: false,
      swingPhase: idx * 0.7,
      hitCooldown: 0
    };
  }

  function createGuardTower(parentGrp, x, z, idx) {
    const tower = new THREE.Group();
    tower.name = `supermaxGuardTower_${idx}`;
    tower.position.set(x, 0, z);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1d4ed8, emissiveIntensity: 0.45 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 16), legMat);
    base.position.y = 11;
    base.raycast = () => {};

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 22), cabinMat);
    cabin.position.y = 26;
    cabin.raycast = () => {};

    const slit = new THREE.Mesh(new THREE.BoxGeometry(22.4, 3.2, 22.4), glassMat);
    slit.position.y = 26.5;
    slit.raycast = () => {};

    const beamPivot = new THREE.Group();
    beamPivot.position.set(0, 32, 0);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(16, 78, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    cone.position.set(0, -36, 28);
    cone.rotation.x = Math.PI * 0.36;
    cone.raycast = () => {};
    beamPivot.add(cone);

    tower.add(base, cabin, slit, beamPivot);
    parentGrp.add(tower);
    Mission.spotlights.push({ pivot: beamPivot, phase: idx * 1.57 });
  }

  function createPoliceCruiser(parentGrp, x, z, rotY, idx) {
    let car = null;
    if (GTA7.Models && typeof GTA7.Models.createVehicleMesh === 'function') {
      try {
        car = GTA7.Models.createVehicleMesh('police', 0x0f172a);
      } catch (_) {
        car = null;
      }
    }

    if (!car) {
      car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 12.2), bodyMat);
      chassis.position.y = 1.4;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.5, 12.0), whiteMat);
      hood.position.y = 2.05;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.5, 5.8), bodyMat);
      cabin.position.set(0, 2.95, -0.4);
      car.add(chassis, hood, cabin);
    }

    car.name = `supermaxPoliceCruiser_${idx}`;
    car.position.set(x, 0, z);
    car.rotation.y = rotY;

    let redLight = car.userData && car.userData.sirenRed;
    let blueLight = car.userData && car.userData.sirenBlue;

    if (!redLight || !blueLight) {
      const redMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
      const blueMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      redLight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.8), redMat);
      redLight.position.set(-0.95, 4.25, -0.4);
      blueLight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.8), blueMat);
      blueLight.position.set(0.95, 4.25, -0.4);
      car.add(redLight, blueLight);
    }

    parentGrp.add(car);

    const S = GTA7.State;
    const worldX = PRISON_POS.x + x;
    const worldZ = PRISON_POS.z + z;

    const collider = {
      x: worldX,
      z: worldZ,
      halfW: 3.4,
      halfD: 6.2,
      yaw: rotY,
      isPrisonCruiserCollider: true
    };

    const vehicleRef = {
      id: `prison_cruiser_${idx}`,
      type: 'police',
      name: `Supermax Cruiser #${idx + 1}`,
      mesh: car,
      x: worldX,
      y: 0,
      z: worldZ,
      yaw: rotY,
      speed: 0,
      maxSpeed: 1.95,
      baseMaxSpeed: 1.95,
      engineTier: 0,
      turboTier: 0,
      n2oTier: 0,
      n2oLevel: 0,
      hp: 180,
      maxHp: 180,
      hasNitro: false,
      nitro: 0,
      maxNitro: 0,
      onFire: false,
      burnTimer: 260,
      exploded: false,
      fireMesh: null,
      sirenOn: false,
      doorsOpen: false,
      aiState: 'parked',
      waypointIdx: 1,
      stopTimer: 0,
      targetPed: null,
      officers: [],
      fireCooldown: 0,
      isPrisonCruiser: true,
      stolenByPlayer: false,
      collider
    };

    if (S && Array.isArray(S.vehicles)) {
      S.vehicles.push(vehicleRef);
    }
    if (S && Array.isArray(S.colliders)) {
      S.colliders.push(collider);
    }
    if (S && Array.isArray(S.aimTargets) && !S.aimTargets.includes(car)) {
      S.aimTargets.push(car);
    }

    Mission.policeCruisers.push({
      id: idx,
      mesh: car,
      vehicleRef,
      collider,
      x,
      z,
      speed: 0,
      manned: false,
      stolenByPlayer: false,
      sirensActive: false
    });
    Mission.policeLights.push({ redLight, blueLight, phase: idx * 0.9, cruiserIdx: idx });
  }

  function spawnCourtyardOfficer(parentGrp, x, z, idx) {
    const mesh = makeFallbackHumanMesh(0x0f172a, 0x38bdf8, 0x090d16);
    mesh.name = `courtyardPoliceOfficer_${idx}`;
    mesh.position.set(x, 0, z);
    parentGrp.add(mesh);
    Mission.courtyardOfficers.push({
      id: idx,
      mesh,
      x,
      z,
      state: 'idle_courtyard',
      targetCar: null
    });
  }

  function createK9Dog(parentGrp, x, z, idx) {
    const dog = new THREE.Group();
    dog.name = `supermaxK9_${idx}`;
    dog.position.set(x, 0, z);

    const fur = new THREE.MeshStandardMaterial({ color: 0x291d14, roughness: 0.9 });
    const vest = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 2.4), fur);
    body.position.y = 1.1;
    const harness = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.65, 1.1), vest);
    harness.position.set(0, 1.25, 0.2);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.78, 1.05), fur);
    head.position.set(0, 1.65, 1.35);

    dog.add(body, harness, head);
    parentGrp.add(dog);
    Mission.k9Dogs.push({ mesh: dog, baseX: x, baseZ: z, phase: idx * 1.1, alive: true });
  }

  function spawnDroppedGuardBaton(worldX, worldZ) {
    const S = GTA7.State;
    if (!S || !S.scene || !window.THREE) return;
    const baton = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.8, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x92400e, roughness: 0.25 })
    );
    baton.rotation.z = Math.PI / 2;
    const y = typeof GTA7.getSurfaceHeightAt === 'function' ? GTA7.getSurfaceHeightAt(worldX, worldZ, 0) : 0;
    baton.position.set(worldX, y + 0.45, worldZ);
    baton.name = `fallenGuardBaton_${Mission.droppedBatons.length}`;
    S.scene.add(baton);
    Mission.droppedBatons.push({ mesh: baton, x: worldX, z: worldZ, collected: false });
    showBanner('Guard down! Walk over the glowing BATON (or click interact) to pick it up.', '#facc15', true);
  }

  function collectGuardBaton(p, idx) {
    const item = Mission.droppedBatons[idx];
    if (!item || item.collected) return;
    item.collected = true;
    if (item.mesh) item.mesh.visible = false;
    Mission.hasGuardBaton = true;
    if (p) {
      p.hasGuardBaton = true;
      p.meleeWeapon = 'guard_baton';
      p.weapon = 'GUARD_BATON';
    }
    showBanner('PICKED UP GUARD BATON! Heavy hits vs shield guards.', '#4ade80', true);
  }

  function clearPrisonForceField() {
    if (Mission.forceFieldCleared) return;
    const S = GTA7.State;
    if (!S) return;
    Mission.forceFieldCleared = true;
    if (Array.isArray(S.colliders)) {
      S.colliders = S.colliders.filter((c) => {
        if (!c) return true;
        if (c.isPrisonGate) return false;
        if (c.isPrisonCruiserCollider) return true;
        const cx = typeof c.x === 'number' ? c.x : 0;
        const cz = typeof c.z === 'number' ? c.z : 0;
        return Math.hypot(cx - PRISON_POS.x, cz - PRISON_POS.z) > PRISON_POS.w * 1.35;
      });
    }
    if (Array.isArray(S.barriers)) {
      S.barriers = S.barriers.filter((b) => {
        if (!b) return true;
        const bx = typeof b.x === 'number' ? b.x : 0;
        const bz = typeof b.z === 'number' ? b.z : 0;
        return Math.hypot(bx - PRISON_POS.x, bz - PRISON_POS.z) > PRISON_POS.w * 1.1;
      });
    }
  }

  function bypassAirbaseForceField(S, p) {
    if (!p || !Mission.vinnyCalled || Mission.gateBreached || Mission.phase === 'imprisoned_in_cell' || isFinaleActive()) return;
    const entity = p.inVehicle || p;
    const gate = getPrisonGateCoords();
    const dist = Math.hypot((entity.x || 0) - gate.x, (entity.z || 0) - gate.z);
    if (dist > 280) {
      Mission.pinnedTicks = 0;
      Mission.lastSample = null;
      return;
    }

    if (Mission.lastSample) {
      const moved = Math.hypot((entity.x || 0) - Mission.lastSample.x, (entity.z || 0) - Mission.lastSample.z);
      const tryingToMove = Math.abs(entity.speed || 0) > 0.1 || (S && S.keys && (S.keys.w || S.keys.ArrowUp));
      if (tryingToMove && moved < 0.05) {
        Mission.pinnedTicks += 1;
      } else {
        Mission.pinnedTicks = 0;
      }
      if (Mission.pinnedTicks > 18) {
        Mission.pinnedTicks = 0;
        const step = 18;
        if (RUNWAY_END.axis === 'x') {
          const dir = gate.x >= (entity.x || 0) ? 1 : -1;
          entity.x = (entity.x || 0) + dir * step;
          if (entity.mesh) entity.mesh.position.x = entity.x;
        } else {
          const dir = gate.z >= (entity.z || 0) ? 1 : -1;
          entity.z = (entity.z || 0) + dir * step;
          if (entity.mesh) entity.mesh.position.z = entity.z;
        }
        p.x = entity.x;
        p.z = entity.z;
        showBanner('⚡ Airbase forcefield bypassed onto runway gate.', '#38bdf8', false);
      }
    }
    Mission.lastSample = { x: entity.x || 0, z: entity.z || 0 };
  }

  function buildPrisonCompound(scene) {
    if (!scene || !window.THREE || Mission.prisonBuilt) return;
    Mission.prisonBuilt = true;
    Mission.spotlights = [];
    Mission.policeCruisers = [];
    Mission.policeLights = [];
    Mission.courtyardOfficers = [];
    Mission.k9Dogs = [];

    const { x: px, z: pz, w, d, gateOffsetZ, cellCenterX, cellCenterZ } = PRISON_POS;
    const barMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.25 });

    let grp = scene.getObjectByName('tartarusSupermaxCompound');
    const reusingExisting = Boolean(grp);
    if (!grp) {
      grp = new THREE.Group();
      grp.name = 'tartarusSupermaxCompound';
      grp.position.set(px, 0, pz);
      scene.add(grp);
    }
    Mission.prisonGroup = grp;

    if (!reusingExisting) {
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 });
      const alertMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

      const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 50, 0.3, d + 50), floorMat);
      floor.position.y = 0.15;
      floor.raycast = () => {};
      grp.add(floor);

      const wallH = 22, wallT = 5, gateW = 54, segW = (w - gateW) / 2;
      const northWall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, wallT), wallMat);
      northWall.position.set(0, wallH / 2, -d / 2);
      const westWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, d), wallMat);
      westWall.position.set(-w / 2, wallH / 2, 0);
      const eastWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, d), wallMat);
      eastWall.position.set(w / 2, wallH / 2, 0);
      const southLeft = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, wallT), wallMat);
      southLeft.position.set(-(w / 2 - segW / 2), wallH / 2, d / 2);
      const southRight = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, wallT), wallMat);
      southRight.position.set(w / 2 - segW / 2, wallH / 2, d / 2);
      grp.add(northWall, westWall, eastWall, southLeft, southRight);

      const gateGroup = new THREE.Group();
      gateGroup.name = 'tartarusGateBars';
      gateGroup.position.set(0, 0, d / 2);
      for (let i = -9; i <= 9; i++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 17, 8), barMat);
        bar.position.set(i * 2.8, 8.5, 0);
        gateGroup.add(bar);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(gateW + 6, 4.5, wallT + 2.5), darkMat);
      lintel.position.set(0, 19.2, 0);
      const titlePlate = new THREE.Mesh(new THREE.BoxGeometry(44, 3.2, 1.2), alertMat);
      titlePlate.position.set(0, 23.2, 2.2);
      gateGroup.add(lintel, titlePlate);
      grp.add(gateGroup);
      Mission.gateBarsGroup = gateGroup;

      const cellW = 48, cellD = 38;
      const cellBack = new THREE.Mesh(new THREE.BoxGeometry(cellW, 14, 4), wallMat);
      cellBack.position.set(cellCenterX, 7, cellCenterZ - cellD / 2);
      const cellLeft = new THREE.Mesh(new THREE.BoxGeometry(4, 14, cellD), wallMat);
      cellLeft.position.set(cellCenterX - cellW / 2, 7, cellCenterZ);
      const cellRight = new THREE.Mesh(new THREE.BoxGeometry(4, 14, cellD), wallMat);
      cellRight.position.set(cellCenterX + cellW / 2, 7, cellCenterZ);
      grp.add(cellBack, cellLeft, cellRight);
    } else {
      Mission.gateBarsGroup = grp.getObjectByName('tartarusGateBars') || null;
    }

    const wireMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const wallH = 22;
    const northWire = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, 2.2), wireMat);
    northWire.position.set(0, wallH + 0.7, -d / 2);
    const westWire = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, d), wireMat);
    westWire.position.set(-w / 2, wallH + 0.7, 0);
    const eastWire = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, d), wireMat);
    eastWire.position.set(w / 2, wallH + 0.7, 0);
    grp.add(northWire, westWire, eastWire);

    const helipadRing = new THREE.Mesh(
      new THREE.RingGeometry(18, 22, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    helipadRing.rotation.x = -Math.PI / 2;
    helipadRing.position.set(-110, 0.35, -80);
    helipadRing.raycast = () => {};
    grp.add(helipadRing);

    createGuardTower(grp, -w / 2 + 14, -d / 2 + 14, 0);
    createGuardTower(grp, w / 2 - 14, -d / 2 + 14, 1);
    createGuardTower(grp, -w / 2 + 14, d / 2 - 14, 2);
    createGuardTower(grp, w / 2 - 14, d / 2 - 14, 3);

    // Parked police cruisers outside the gates (registered in S.vehicles & S.colliders)
    createPoliceCruiser(grp, -42, d / 2 + 22, 0.2, 0);
    createPoliceCruiser(grp, 42, d / 2 + 22, -0.2, 1);
    createPoliceCruiser(grp, -68, d / 2 + 14, 0.45, 2);
    createPoliceCruiser(grp, 68, d / 2 + 14, -0.45, 3);
    createPoliceCruiser(grp, -95, 20, Math.PI / 2, 4);
    createPoliceCruiser(grp, 95, 20, -Math.PI / 2, 5);

    [
      [-28, 72],
      [28, 72],
      [-46, 56],
      [46, 56],
      [-14, 44],
      [14, 44]
    ].forEach(([ox, oz], idx) => spawnCourtyardOfficer(grp, ox, oz, idx));

    [
      [-26, 108],
      [26, 108],
      [-54, 48],
      [54, 48],
      [0, 12]
    ].forEach(([kx, kz], idx) => createK9Dog(grp, kx, kz, idx));

    const cellD = 38;
    const cellDoorGroup = new THREE.Group();
    cellDoorGroup.position.set(cellCenterX, 0, cellCenterZ + cellD / 2);
    for (let i = -9; i <= 9; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 13, 8), barMat);
      bar.position.set(i * 2.4, 6.5, 0);
      cellDoorGroup.add(bar);
    }
    cellDoorGroup.visible = false;
    grp.add(cellDoorGroup);
    Mission.cellDoorBars = cellDoorGroup;

    const beaconGrp = new THREE.Group();
    beaconGrp.position.set(0, 0, gateOffsetZ);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(8, 11, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.45;
    ring.raycast = () => {};
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 75, 16),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.3 })
    );
    pillar.position.y = 37.5;
    pillar.raycast = () => {};
    beaconGrp.add(ring, pillar);
    beaconGrp.visible = false;
    grp.add(beaconGrp);
    Mission.prisonBeacon = beaconGrp;
    Mission.prisonRing = ring;

    const guardSpawns = [
      [-22, 112, 'shield_baton'],
      [22, 112, 'shield_baton'],
      [-34, 86, 'shield_baton'],
      [34, 86, 'shield_baton'],
      [0, 74, 'shield_baton'],
      [-48, 42, 'shield_baton'],
      [48, 42, 'shield_baton'],
      [-18, 18, 'shield_baton'],
      [18, 18, 'shield_baton'],
      [-24, -26, 'shield_baton'],
      [24, -26, 'shield_baton'],
      [0, -34, 'baton']
    ];
    Mission.guards = guardSpawns.map(([gx, gz, kind], idx) => spawnMeleeGuard(grp, gx, gz, kind, idx));

    const victorMesh = makeFallbackHumanMesh(0x7f1d1d, 0xfacc15, 0x111827);
    victorMesh.position.set(cellCenterX, 0, cellCenterZ - 4);
    victorMesh.name = 'victorPrisonerNPC';
    grp.add(victorMesh);
    Mission.victorMesh = victorMesh;

    const vRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.6, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    vRing.rotation.x = -Math.PI / 2;
    vRing.position.set(cellCenterX, 0.4, cellCenterZ - 4);
    vRing.raycast = () => {};
    grp.add(vRing);
    Mission.victorRing = vRing;
  }

  function syncCruiserCollidersAndRefs(p) {
    const S = GTA7.State;
    for (const car of Mission.policeCruisers) {
      if (!car || !car.mesh) continue;
      const veh = car.vehicleRef;
      const isDrivenOrDetached =
        car.stolenByPlayer ||
        (veh && (veh.stolenByPlayer || veh.aiState === 'player_driven' || (p && p.inVehicle === veh))) ||
        (S && car.mesh.parent === S.scene);

      if (isDrivenOrDetached) {
        if (S) reparentCruiserToWorld(S, car);
        continue;
      }

      if (veh) {
        veh.x = PRISON_POS.x + car.x;
        veh.z = PRISON_POS.z + car.z;
        veh.yaw = car.mesh.rotation.y;
        veh.sirenOn = Boolean(car.sirensActive);
      }
      if (car.collider && S && Array.isArray(S.colliders)) {
        car.collider.x = PRISON_POS.x + car.x;
        car.collider.z = PRISON_POS.z + car.z;
        car.collider.yaw = car.mesh.rotation.y;
      }
    }
  }

  // Independent world-space pursuit/intercept AI (never mirrors player yaw/strafe)
  function updateCourtyardPursuit(p) {
    if (!Mission.pursuitStarted) return;
    const S = GTA7.State;
    const playerVeh = p && p.inVehicle ? p.inVehicle : null;
    const px = playerVeh ? playerVeh.x || 0 : (p && p.x) || 0;
    const pz = playerVeh ? playerVeh.z || 0 : (p && p.z) || 0;

    Mission.courtyardOfficers.forEach((off, i) => {
      if (!off || !off.mesh || !off.mesh.visible || off.state === 'down') return;
      if (off.state === 'running_to_car' && off.targetCar) {
        const tVeh = off.targetCar.vehicleRef;
        if (off.targetCar.stolenByPlayer || (tVeh && (tVeh === playerVeh || tVeh.aiState === 'player_driven'))) {
          off.state = 'pursuit';
          return;
        }
        const dx = off.targetCar.x - off.x;
        const dz = off.targetCar.z - off.z;
        const dist = Math.hypot(dx, dz) || 0.0001;
        if (dist > 3.5) {
          off.x += (dx / dist) * 0.55;
          off.z += (dz / dist) * 0.55;
          off.mesh.position.set(off.x, 0, off.z);
          off.mesh.rotation.y = Math.atan2(dx, dz);
        } else {
          off.state = 'pursuit';
          off.mesh.visible = false;
          off.targetCar.manned = true;
          off.targetCar.sirensActive = true;
        }
      } else if (off.state === 'pursuit') {
        const angle = (i / Math.max(1, Mission.courtyardOfficers.length)) * Math.PI * 2;
        const tx = px + Math.cos(angle) * 26;
        const tz = pz + Math.sin(angle) * 26;
        const dx = tx - (PRISON_POS.x + off.x);
        const dz = tz - (PRISON_POS.z + off.z);
        const dist = Math.hypot(dx, dz) || 0.0001;
        if (dist > 6) {
          off.x += (dx / dist) * 0.25;
          off.z += (dz / dist) * 0.25;
          off.mesh.position.set(off.x, 0, off.z);
          off.mesh.rotation.y = Math.atan2(dx, dz);
        }
      }
    });

    const activeCars = Mission.policeCruisers.filter((c) => {
      const veh = c && c.vehicleRef;
      if (!c || !c.mesh || !c.manned || c.stolenByPlayer || !veh || veh.exploded) return false;
      if (veh === playerVeh || veh.aiState === 'player_driven') {
        c.manned = false;
        c.stolenByPlayer = true;
        return false;
      }
      return true;
    });

    const minSpacing = 18;
    activeCars.forEach((car, slotIdx) => {
      const veh = car.vehicleRef;
      const worldCarX = veh.x;
      const worldCarZ = veh.z;

      const ringAngle = (slotIdx / Math.max(1, activeCars.length)) * Math.PI * 2 + Mission.animClock * 0.12;
      const ringRadius = 42 + (slotIdx % 3) * 18;
      const targetX = px + Math.cos(ringAngle) * ringRadius;
      const targetZ = pz + Math.sin(ringAngle) * ringRadius;

      const dx = targetX - worldCarX;
      const dz = targetZ - worldCarZ;
      const dist = Math.hypot(dx, dz) || 0.0001;

      let sepX = 0;
      let sepZ = 0;
      for (const other of activeCars) {
        if (other === car) continue;
        const oVeh = other.vehicleRef;
        const diffX = worldCarX - oVeh.x;
        const diffZ = worldCarZ - oVeh.z;
        const d = Math.hypot(diffX, diffZ);
        if (d > 0.001 && d < minSpacing) {
          const push = (minSpacing - d) / minSpacing;
          sepX += (diffX / d) * push * 1.4;
          sepZ += (diffZ / d) * push * 1.4;
        }
      }

      const desiredYaw = Math.atan2(dx / dist + sepX, dz / dist + sepZ);
      const curYaw = veh.yaw || 0;
      let deltaYaw = desiredYaw - curYaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      const nextYaw = curYaw + Math.max(-0.07, Math.min(0.07, deltaYaw));

      const speed = Math.min(0.9, Math.max(0.25, dist * 0.015));
      const nextX = worldCarX + Math.sin(nextYaw) * speed;
      const nextZ = worldCarZ + Math.cos(nextYaw) * speed;

      if (typeof GTA7.canAiVehicleMoveTo !== 'function' || GTA7.canAiVehicleMoveTo(veh, nextX, nextZ, 3.6)) {
        veh.x = nextX;
        veh.z = nextZ;
        veh.yaw = nextYaw;
        veh.speed = speed;
        if (S && car.mesh.parent === S.scene) {
          car.mesh.position.set(nextX, 0, nextZ);
          car.mesh.rotation.y = nextYaw;
        } else {
          car.x = nextX - PRISON_POS.x;
          car.z = nextZ - PRISON_POS.z;
          car.mesh.position.set(car.x, 0, car.z);
          car.mesh.rotation.y = nextYaw;
        }
      }
    });
  }

  function animateSupermaxSecurity() {
    Mission.animClock += 0.05;
    Mission.spotlights.forEach((s) => {
      if (s && s.pivot) {
        s.pivot.rotation.y = Math.sin(Mission.animClock * 0.7 + s.phase) * 0.95;
      }
    });
    Mission.policeLights.forEach((l, i) => {
      const car = Mission.policeCruisers[l.cruiserIdx];
      const active = Boolean(car && (car.sirensActive || car.stolenByPlayer));
      const flash = active && Math.sin(Mission.animClock * 5.2 + l.phase) > 0;
      if (l.redLight && l.redLight.material) l.redLight.material.color.setHex(!active ? 0x450a0a : flash ? 0xff0000 : 0x450a0a);
      if (l.blueLight && l.blueLight.material) l.blueLight.material.color.setHex(!active ? 0x0f172a : !flash ? 0x2563eb : 0x0f172a);
      if (active && i % 2 === 1 && l.redLight && l.blueLight) {
        const tmp = l.redLight.material.color.getHex();
        l.redLight.material.color.setHex(l.blueLight.material.color.getHex());
        l.blueLight.material.color.setHex(tmp);
      }
    });
    Mission.k9Dogs.forEach((d) => {
      if (!d || !d.mesh || d.alive === false) return;
      d.mesh.position.x = d.baseX + Math.sin(Mission.animClock * 1.4 + d.phase) * 14;
      d.mesh.rotation.y = Math.cos(Mission.animClock * 1.4 + d.phase) > 0 ? Math.PI / 2 : -Math.PI / 2;
    });
  }

  function setPrisonWaypoint(S, p) {
    const { x: gx, z: gz, name } = getPrisonGateCoords();
    if (S) {
      S.vinnyPickedUp = true;
      S.missionMarker = 'M';
      S.missionStage = 'drive_vinny_to_airbase_prison';
      S.missionName = 'SUPERMAX BREAKOUT — TARTARUS';
      S.activeObjective = { id: 'tartarus_prison_run', marker: 'M', label: `M — ${name}`, x: gx, z: gz, targetName: name };
      S.waypoint = { x: gx, z: gz, label: `M: ${name}` };
      S.mMarker = { letter: 'M', x: gx, z: gz, title: name };
      S.marcusMission = { active: true, stage: 'drive_vinny_to_airbase_prison', x: gx, z: gz, label: name };
    }
    if (p) {
      p.objectiveMarker = 'M';
      p.objectiveTarget = { x: gx, z: gz, label: name };
    }
    const nextMarker = `M: ${name}`;
    if (nextMarker !== Mission.lastMarkerText) {
      Mission.lastMarkerText = nextMarker;
      const markerEl =
        document.getElementById('mission-marker') ||
        document.getElementById('m-marker') ||
        document.querySelector('[data-mission-marker]');
      if (markerEl) markerEl.textContent = nextMarker;
    }
    if (Mission.prisonBeacon) Mission.prisonBeacon.visible = !Mission.gateBreached;
  }

  function callVinny(S, p) {
    S = S || GTA7.State;
    p = p || (S && S.player);
    if (!S || !S.scene || !p) return;

    if (p.hasCasinoPhone && p.hasCasinoWallet) {
      Mission.hasPhoneAndWallet = true;
    }
    if (!Mission.hasPhoneAndWallet) {
      showBanner('Pick up your phone & wallet first!', '#facc15', false);
      return;
    }
    if (Mission.vinnyCalled) {
      setPrisonWaypoint(S, p);
      return;
    }

    Mission.vinnyCalled = true;
    Mission.phase = 'vinny_exiting';
    S.vinnyPickedUp = true;

    const btn = ensureCallVinnyButton();
    btn.style.display = 'none';

    const existing = S.scene.getObjectByName('vinnyMorettiNPC');
    if (existing) S.scene.remove(existing);

    const mesh = makeGangsterVinnyMesh();
    const gy = typeof GTA7.getSurfaceHeightAt === 'function' ? GTA7.getSurfaceHeightAt(CASINO_DOOR.x, CASINO_DOOR.z, 0) : 0;
    mesh.position.set(CASINO_DOOR.x, gy, CASINO_DOOR.z);
    mesh.scale.set(1.22, 1.22, 1.22);
    mesh.name = 'vinnyMorettiNPC';
    mesh.visible = true;
    S.scene.add(mesh);
    Mission.vinnyMesh = mesh;

    setPrisonWaypoint(S, p);
    showBanner('VINNY PICKED UP! [M] moved to Tartarus Supermax — drive through the gates!', '#4ade80', true);
  }

  function getDistToPrisonGate(p) {
    if (!p) return Infinity;
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const gate = getPrisonGateCoords();
    return Math.hypot((px || 0) - gate.x, (pz || 0) - gate.z);
  }

  function getDistToVictorLocal(p) {
    if (!p || !Mission.victorMesh) return Infinity;
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    return Math.hypot(
      (px || 0) - (PRISON_POS.x + Mission.victorMesh.position.x),
      (pz || 0) - (PRISON_POS.z + Mission.victorMesh.position.z)
    );
  }

  function breachTartarusGates(S, p) {
    if (Mission.gateBreached) return;
    Mission.gateBreached = true;
    Mission.phase = 'breach_and_fight';
    Mission.cameraShake = 42;
    if (Mission.prisonBeacon) Mission.prisonBeacon.visible = false;

    clearPrisonForceField();

    if (S && S.prisonGate) {
      S.prisonGate.broken = true;
      if (S.colliders && S.prisonGate.collider) {
        const idx = S.colliders.indexOf(S.prisonGate.collider);
        if (idx !== -1) S.colliders.splice(idx, 1);
      }
    }

    if (Mission.gateBarsGroup) {
      Mission.gateBarsGroup.rotation.x = -Math.PI / 2;
      Mission.gateBarsGroup.position.y = 0.25;
    }
    if (Mission.vinnyMesh) {
      Mission.vinnyMesh.visible = true;
      Mission.vinnyMesh.position.set(PRISON_POS.x - 12, 0, PRISON_POS.z + PRISON_POS.gateOffsetZ - 18);
    }
    if (p) p.weapon = Mission.hasGuardBaton ? 'GUARD_BATON' : 'FISTS';
    showBanner('SUPERMAX GATES BREACHED! Fight riot guards, K9 patrols & reach Victor!', '#facc15', true);
  }

  function performMeleeStrike(p) {
    if (!p || Mission.phase === 'imprisoned_in_cell') return;
    const dmg = Mission.hasGuardBaton ? 65 : 35;
    let hits = 0;
    Mission.guards.forEach((g) => {
      if (!g.alive || !g.mesh) return;
      const gx = PRISON_POS.x + g.mesh.position.x;
      const gz = PRISON_POS.z + g.mesh.position.z;
      if (Math.hypot((p.x || 0) - gx, (p.z || 0) - gz) < 11.5) {
        g.hp -= dmg;
        hits += 1;
        if (g.hp <= 0) {
          g.alive = false;
          g.mesh.rotation.x = Math.PI / 2;
          g.mesh.position.y = 0.45;
          if (!g.droppedBaton) {
            g.droppedBaton = true;
            spawnDroppedGuardBaton(gx, gz);
          }
        }
      }
    });
    if (hits > 0) showBanner(`${Mission.hasGuardBaton ? 'Baton' : 'Melee'} strike hit ${hits} guard(s)!`, '#38bdf8', false);
  }

  function triggerVictorDoubleCross(S, p) {
    if (Mission.cellLocked || Mission.pursuitStarted) return;
    Mission.cellLocked = true;
    Mission.phase = 'imprisoned_in_cell';
    Mission.cameraShake = 28;

    if (Mission.victorRing) Mission.victorRing.visible = false;
    if (Mission.cellDoorBars) Mission.cellDoorBars.visible = true;
    if (Mission.victorMesh) Mission.victorMesh.position.set(PRISON_POS.cellCenterX + 7, 0, PRISON_POS.cellCenterZ + 23);
    if (Mission.vinnyMesh) {
      Mission.vinnyMesh.position.set(
        PRISON_POS.x + PRISON_POS.cellCenterX - 8,
        0,
        PRISON_POS.z + PRISON_POS.cellCenterZ + 28
      );
    }

    if (S && Array.isArray(S.colliders) && !Mission.cellDoorCollider) {
      Mission.cellDoorCollider = {
        x: PRISON_POS.x + PRISON_POS.cellCenterX,
        z: PRISON_POS.z + PRISON_POS.cellCenterZ + 19,
        halfW: 24,
        halfD: 2.5,
        isCellDoor: true
      };
      S.colliders.push(Mission.cellDoorCollider);
    }

    if (p) {
      if (p.inVehicle) {
        p.inVehicle.speed = 0;
        p.inVehicle.aiState = 'parked';
        p.inVehicle = null;
      }
      p.x = PRISON_POS.x + PRISON_POS.cellCenterX;
      p.z = PRISON_POS.z + PRISON_POS.cellCenterZ - 4;
      p.y = 0;
      p.trappedInCell = true;
      p.inCellSanctuary = true;
      if (p.mesh) {
        p.mesh.visible = true;
        p.mesh.position.set(p.x, p.y, p.z);
      }
    }
    ensureCellHud().style.display = 'block';
    showBanner('DOUBLE-CROSSED! Click your mobile phone to call Dante for directions to Starlight Bunker [M]!', '#ef4444', true);
  }

  function clampInsideCell(p) {
    const minX = PRISON_POS.x + PRISON_POS.cellCenterX - 18;
    const maxX = PRISON_POS.x + PRISON_POS.cellCenterX + 18;
    const minZ = PRISON_POS.z + PRISON_POS.cellCenterZ - 15;
    const maxZ = PRISON_POS.z + PRISON_POS.cellCenterZ + 15;

    if (p.inVehicle) {
      p.inVehicle.x = Math.max(minX, Math.min(maxX, p.inVehicle.x));
      p.inVehicle.z = Math.max(minZ, Math.min(maxZ, p.inVehicle.z));
      p.inVehicle.speed = 0;
      if (p.inVehicle.mesh) p.inVehicle.mesh.position.set(p.inVehicle.x, p.inVehicle.y || 0, p.inVehicle.z);
    }
    p.x = Math.max(minX, Math.min(maxX, p.x));
    p.z = Math.max(minZ, Math.min(maxZ, p.z));
    if (p.mesh) p.mesh.position.set(p.x, p.y || 0, p.z);
  }

  function updateVinnyExitAndFollow(S, p) {
    if (!Mission.vinnyMesh || !p) return;

    if (Mission.phase === 'vinny_exiting') {
      const tx = p.inVehicle ? p.inVehicle.x : p.x;
      const tz = p.inVehicle ? p.inVehicle.z : p.z;
      const dx = (tx || 0) - Mission.vinnyMesh.position.x;
      const dz = (tz || 0) - Mission.vinnyMesh.position.z;
      const dist = Math.hypot(dx, dz) || 0.0001;

      if (dist > 6.5) {
        Mission.vinnyMesh.position.x += (dx / dist) * 0.38;
        Mission.vinnyMesh.position.z += (dz / dist) * 0.38;
        Mission.vinnyMesh.rotation.y = Math.atan2(dx, dz);
      } else {
        Mission.phase = 'drive_to_prison';
        Mission.vinnyInCar = Boolean(p.inVehicle);
        setPrisonWaypoint(S, p);
      }
      return;
    }

    if (Mission.phase === 'drive_to_prison') {
      if (p.inVehicle) {
        Mission.vinnyMesh.visible = false;
      } else {
        Mission.vinnyMesh.visible = true;
        const tx = (p.x || 0) - Math.sin(p.yaw || 0) * 2.5;
        const tz = (p.z || 0) - Math.cos(p.yaw || 0) * 2.5;
        Mission.vinnyMesh.position.x += (tx - Mission.vinnyMesh.position.x) * 0.08;
        Mission.vinnyMesh.position.z += (tz - Mission.vinnyMesh.position.z) * 0.08;
      }
    }
  }

  function updateGuardsMeleeAI(p) {
    if (!p || Mission.phase === 'imprisoned_in_cell' || isFinaleActive()) return;
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const inside =
      Math.abs((px || 0) - PRISON_POS.x) < PRISON_POS.w * 0.6 &&
      Math.abs((pz || 0) - PRISON_POS.z) < PRISON_POS.d * 0.7;
    if (!inside && Mission.phase !== 'breach_and_fight') return;

    Mission.guards.forEach((g) => {
      if (!g.alive || !g.mesh) return;
      const dx = (px || 0) - (PRISON_POS.x + g.mesh.position.x);
      const dz = (pz || 0) - (PRISON_POS.z + g.mesh.position.z);
      const dist = Math.hypot(dx, dz) || 0.0001;
      if (dist < 78) {
        g.mesh.position.x += (dx / dist) * 0.24;
        g.mesh.position.z += (dz / dist) * 0.24;
        g.mesh.rotation.y = Math.atan2(dx, dz);
        g.swingPhase += 0.26;
        if (g.weapon) g.weapon.rotation.x = Math.PI / 3 + Math.sin(g.swingPhase) * 1.1;
        if (g.hitCooldown > 0) g.hitCooldown--;
        if (dist < 4.5 && g.hitCooldown === 0 && !p.inVehicle) {
          g.hitCooldown = 46;
          p.health = Math.max(15, (p.health || 100) - 10);
          Mission.cameraShake = 8;
        }
      }
    });
  }

  function checkVehicleHitPrisonEntities(p) {
    const S = GTA7.State;
    if (!p || !p.inVehicle || Mission.phase === 'imprisoned_in_cell' || isFinaleActive()) return;
    p.inCellSanctuary = false;
    p.trappedInCell = false;

    const car = p.inVehicle;
    const speed = Math.abs(car.speed || 0);
    if (speed < 0.12) return;

    const cx = car.x || 0;
    const cz = car.z || 0;
    const hitRadius = 6.8;

    Mission.guards.forEach((g) => {
      if (!g.alive || !g.mesh) return;
      const gx = PRISON_POS.x + g.mesh.position.x;
      const gz = PRISON_POS.z + g.mesh.position.z;
      if (Math.hypot(cx - gx, cz - gz) < hitRadius) {
        g.alive = false;
        g.hp = 0;
        g.mesh.rotation.x = Math.PI / 2;
        g.mesh.position.y = 0.45;
        Mission.cameraShake = 10;
        if (!g.droppedBaton) {
          g.droppedBaton = true;
          spawnDroppedGuardBaton(gx, gz);
        }
      }
    });

    Mission.courtyardOfficers.forEach((off) => {
      if (!off || !off.mesh || !off.mesh.visible || off.state === 'down') return;
      const ox = PRISON_POS.x + off.x;
      const oz = PRISON_POS.z + off.z;
      if (Math.hypot(cx - ox, cz - oz) < hitRadius) {
        off.state = 'down';
        off.mesh.rotation.x = Math.PI / 2;
        off.mesh.position.y = 0.45;
        Mission.cameraShake = 9;
      }
    });

    Mission.k9Dogs.forEach((d) => {
      if (!d || !d.mesh || d.alive === false) return;
      const dx = PRISON_POS.x + d.mesh.position.x;
      const dz = PRISON_POS.z + d.mesh.position.z;
      if (Math.hypot(cx - dx, cz - dz) < hitRadius - 0.8) {
        d.alive = false;
        d.mesh.rotation.z = Math.PI / 2;
        d.mesh.position.y = 0.35;
        Mission.cameraShake = 6;
      }
    });

    if (S && Array.isArray(S.cops)) {
      for (const cop of S.cops) {
        if (!cop || !cop.isPrisonGuard || cop.state === 'injured' || cop.state === 'faded' || cop.isDowned) continue;
        if (Math.hypot((cop.x || 0) - cx, (cop.z || 0) - cz) < hitRadius) {
          cop.health = 0;
          cop.state = 'injured';
          cop.isDowned = true;
          cop.stunTimer = 0;
          cop.walkCycle = 0;
          cop.vx = 0;
          cop.vz = 0;
          cop.deathTimer = 1080;
          if (cop.mesh) {
            cop.mesh.rotation.set(0, cop.yaw || 0, Math.PI / 2);
            cop.mesh.position.set(cop.x, 0.55, cop.z);
          }
          Mission.cameraShake = 8;
        }
      }
    }
  }

  function bindHotkeys() {
    if (Mission.keyBound) return;
    Mission.keyBound = true;
    window.addEventListener(
      'keydown',
      (e) => {
        const modalOpen = isContactsModalOpen();
        const S = GTA7.State;
        const p = S && S.player;

        if (modalOpen && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
          closePhoneContactsModal();
          return;
        }

        if (modalOpen && Mission.hasPhoneAndWallet && p && p.activeModal === 'pocket_gear') {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const delta = e.key === 'ArrowUp' ? -1 : 1;
            Mission.selectedContactIndex = (Mission.selectedContactIndex + delta + CONTACTS.length) % CONTACTS.length;
            Mission.callStatusText = '';
            renderContactsModal();
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            const active = CONTACTS[Mission.selectedContactIndex] || CONTACTS[2];
            if (active.id === 'vinny' && !Mission.vinnyCalled) {
              callVinny(S, p);
              closePhoneContactsModal();
            } else if (active.id === 'dante') {
              callDante(S, p);
              closePhoneContactsModal();
            } else if (active.id !== 'vinny') {
              Mission.callStatusText = `Dialing ${active.name}... ${active.status}.`;
              renderContactsModal();
            }
            return;
          }
        }

        // Intercept P before the PIN-protected slots handler so P matches the leg-strapped phone
        if ((e.key === 'p' || e.key === 'P') && (Mission.cellLocked || (p && p.hasCasinoPhone && p.hasCasinoWallet))) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
          openPhoneContactsModal(true);
        }
      },
      true
    );
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !S.scene || !p) return;

    bindHotkeys();
    bindCloseButtonCleanly();
    installPhoneOverride();
    guardSlotPhoneCalls();
    resolveAirbaseLocation(S);
    buildPrisonCompound(S.scene);
    syncCruiserCollidersAndRefs(p);
    updateCourtyardPursuit(p);
    animateSupermaxSecurity();

    if (S.prisonGate && S.prisonGate.broken && !Mission.gateBreached) {
      Mission.gateBreached = true;
      Mission.phase = 'breach_and_fight';
      clearPrisonForceField();
      if (Mission.prisonBeacon) Mission.prisonBeacon.visible = false;
    }

    if (Mission.bannerTimer > 0) {
      Mission.bannerTimer--;
      if (Mission.bannerTimer === 0 && Mission.bannerEl) Mission.bannerEl.style.display = 'none';
    }

    if (!Mission.hasPhoneAndWallet && p.hasCasinoPhone && p.hasCasinoWallet) {
      Mission.hasPhoneAndWallet = true;
      Mission.phase = 'call_vinny';
      hideCasinoPhoneAndWalletProps(S.scene);
      ensureCallVinnyButton().style.display = 'block';
      showBanner('Click your mobile phone to call Vinny — open Contacts to dial him out of the casino.', '#38bdf8', true);
    } else if (Mission.hasPhoneAndWallet) {
      hideCasinoPhoneAndWalletProps(S.scene);
    }

    if (Mission.vinnyCalled && !Mission.gateBreached && Mission.phase !== 'imprisoned_in_cell' && !isFinaleActive()) {
      setPrisonWaypoint(S, p);
      bypassAirbaseForceField(S, p);
    }

    updateVinnyExitAndFollow(S, p);
    updateGuardsMeleeAI(p);
    checkVehicleHitPrisonEntities(p);

    Mission.droppedBatons.forEach((b, idx) => {
      if (!b || b.collected) return;
      if (Math.hypot((p.x || 0) - b.x, (p.z || 0) - b.z) < 4.5) collectGuardBaton(p, idx);
    });

    if (Mission.vinnyCalled && !Mission.gateBreached && getDistToPrisonGate(p) < PRISON_POS.breachRadius) {
      breachTartarusGates(S, p);
    }

    if (
      (Mission.phase === 'breach_and_fight' || Mission.phase === 'free_victor') &&
      !Mission.cellLocked &&
      !Mission.pursuitStarted &&
      getDistToVictorLocal(p) < 13.0
    ) {
      triggerVictorDoubleCross(S, p);
    }

    if (Mission.phase === 'imprisoned_in_cell' && p && !isFinaleActive()) {
      p.wantedLevel = 0;
      S.pendingDispatch = null;
      p.health = Math.max(p.health || 100, 100);
      clampInsideCell(p);
    }

    if (Mission.cameraShake > 0) {
      Mission.cameraShake--;
      const cam = S.camera || (GTA7 && GTA7.camera);
      if (cam) {
        cam.position.x += (Math.random() - 0.5) * 0.65;
        cam.position.y += (Math.random() - 0.5) * 0.45;
      }
    }

    const banner = document.getElementById('prompt-banner');
    if (banner && !p.activeModal && !p.isFreefalling) {
      if (Mission.phase === 'imprisoned_in_cell' && !isFinaleActive()) {
        banner.textContent = 'Click your mobile phone to call Dante for directions to Starlight Bunker [M]';
        banner.classList.remove('hidden');
      } else if (Mission.phase === 'call_vinny') {
        banner.textContent = 'Click your mobile phone to call Vinny';
        banner.classList.remove('hidden');
      } else if (Mission.vinnyCalled && !Mission.gateBreached && getDistToPrisonGate(p) < PRISON_POS.breachRadius + 16) {
        banner.textContent = 'Drive through the Supermax Gates (or click interact to smash)';
        banner.classList.remove('hidden');
      } else if (Mission.phase === 'breach_and_fight') {
        const aliveCount = Mission.guards.filter((g) => g.alive).length;
        banner.textContent = `Click interact: ${Mission.hasGuardBaton ? 'Baton' : 'Melee'} Strike (${aliveCount} guards) • Reach Victor`;
        banner.classList.remove('hidden');
      }
    }
  }

  if (typeof GTA7.handleInteract === 'function' && !GTA7._vinnyInteractWrapped) {
    GTA7._vinnyInteractWrapped = true;
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (p && p.activeModal === 'pocket_gear') {
        closePhoneContactsModal();
        return;
      }
      if (window.GTA7 && GTA7.StarlightFinale && GTA7.StarlightFinale.state && GTA7.StarlightFinale.state.stage === 'rope_ready') {
        GTA7.StarlightFinale.grabRope();
        return;
      }
      if (p && !p.activeModal) {
        const uncollectedIdx = Mission.droppedBatons.findIndex(
          (b) => b && !b.collected && Math.hypot((p.x || 0) - b.x, (p.z || 0) - b.z) < 6.5
        );
        if (uncollectedIdx !== -1) {
          collectGuardBaton(p, uncollectedIdx);
          return;
        }
        if (Mission.vinnyCalled && !Mission.gateBreached && getDistToPrisonGate(p) < PRISON_POS.breachRadius + 14) {
          breachTartarusGates(S, p);
          return;
        }
        if (Mission.phase === 'breach_and_fight') {
          if (getDistToVictorLocal(p) < 13.0) {
            triggerVictorDoubleCross(S, p);
            return;
          }
          performMeleeStrike(p);
          return;
        }
      }
      const res = origInteract.apply(this, arguments);
      syncPlayerHijackedPrisonCruiser(S, p);
      return res;
    };
  }

  if (typeof GTA7.updateStreetLife === 'function' && !GTA7._vinnyStreetLifeWrapped) {
    GTA7._vinnyStreetLifeWrapped = true;
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      tick();
      return res;
    };
  }

  GTA7.cleanupUnstolenPrisonCruisers = cleanupUnstolenPrisonCruisers;

  GTA7.VinnyPrisonMission = {
    state: Mission,
    contacts: CONTACTS,
    getPrisonGateCoords,
    setPrisonGateOverride(coords) {
      if (!coords || typeof coords.x !== 'number' || typeof coords.z !== 'number') return;
      setPrisonLocation(coords.x, coords.z - PRISON_POS.gateOffsetZ, {
        name: coords.name
      });
    },
    openContacts: () => openPhoneContactsModal(true),
    closeContacts: closePhoneContactsModal,
    clearPrisonForceField,
    callVinny: () => GTA7.State && callVinny(GTA7.State, GTA7.State.player),
    callDante: () => GTA7.State && callDante(GTA7.State, GTA7.State.player),
    triggerEscapePursuit: () => GTA7.State && triggerEscapePursuitToTower(GTA7.State, GTA7.State.player),
    setPrisonLocation,
    update: tick
  };
})();
