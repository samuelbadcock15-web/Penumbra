window.GTA7 = window.GTA7 || {};

(function () {
  if (window.GTA7._royalMirageStoryLoaded) return;
  window.GTA7._royalMirageStoryLoaded = true;

  const ROYAL_MIRAGE_CASINO = {
    name: 'THE ROYAL MIRAGE CASINO (BASEMENT PARLORS)',
    x: -1425,
    z: -312,
    radius: 24,
    pickupRadius: 7.5,
    marker: 'M'
  };
  const STARLIGHT_PLAZA = {
    name: 'STARLIGHT PLAZA',
    x: 0,
    z: -200
  };
  const PRISON_FALLBACK = {
    name: 'TARTARUS SUPERMAX PRISON',
    x: 630,
    z: -457,
    gateOffsetZ: 147,
    runwayAxis: 'z'
  };
  const MACHINE_ACCESS_RADIUS = 8.5;
  const MODAL_REOPEN_COOLDOWN_MS = 1800;
  const BASEMENT_SLOTS_URL = 'royal-mirage-basement-slots.html';
  const STORAGE_KEY = 'gta7_royal_mirage_machines_v1';
  const SAVE_KEY = 'gta7_chapter_checkpoint_v1';
  const SAVES_LIST_KEY = 'gta7_saved_games_v1';
  const MAX_SAVES = 12;
  const SPIN_COST = 12;
  const MAX_WIN = 10;
  const REEL_SYMBOLS = ['🍒', '🍋', '🔔', 'BAR', '7️⃣', '💎'];

  const PREFILLED_MEMBER = {
    name: 'Kalean Vex',
    dob: '1996-04-18',
    phone: '07700 900482',
    address: '14 High Street, Gateshead, NE8 1EP'
  };

  function loadPersistedMachines() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function savePersistedMachines(map) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function loadAllSaves() {
    try {
      const raw = localStorage.getItem(SAVES_LIST_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list) && list.length) return list;
      const legacy = localStorage.getItem(SAVE_KEY);
      if (legacy) {
        const d = JSON.parse(legacy);
        return [{ id: 'legacy_1', label: d.label || 'Autosave', ...d }];
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  function writeAllSaves(list) {
    try {
      localStorage.setItem(SAVES_LIST_KEY, JSON.stringify(list.slice(0, MAX_SAVES)));
    } catch (_) {}
  }

  function getBridge() {
    return window.RoyalMiragePinSlotsBridge || (window.GTA7 && window.GTA7.pinSlotsBridge) || null;
  }

  const Story = {
    wokeUpAlone: false,
    arrivedAtCasino: false,
    pickupCollected: false,
    interiorPickupsHidden: false,
    floatingPickupGroup: null,
    floatingSaveGroup: null,
    floatingLoadKioskGroup: null,
    crowdSpawned: false,
    crowdMeshes: [],
    casinoBeacon: null,
    beaconRing: null,
    beaconPillar: null,
    pocketRig: null,
    bannerEl: null,
    bannerTimer: 0,
    basementModalEl: null,
    pocketUiEl: null,
    escBound: false,
    messageBound: false,
    pointerBound: false,
    hotkeyBound: false,
    vinnyScriptRequested: false,
    hudBridgeEl: null,
    lastHudText: '',
    lastMarkerText: '',
    topBadgesHidden: false,
    clockPhase: 0,
    lastCloseAt: 0,
    callingVinnyTimer: null,
    policeDrones: [],
    dronesBuilt: false,
    lastPos: null,
    stuckTicks: 0,
    cachedSlotPositions: null,
    machines: loadPersistedMachines(),
    spinAnimBySlot: {},
    phoneFlow: {
      step: 'id',
      selfieLeft: false,
      selfieRight: false,
      idVerified: false,
      issuedPin: null,
      selectedSlot: 2,
      unlockedSlot: null,
      matPaused: false,
      secondsRemaining: 0,
      credits: 0,
      lastAction: 'Ready'
    }
  };

  function getVinnyState() {
    return (GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state) || null;
  }

  function isCellLocked() {
    const vp = getVinnyState();
    return Boolean(vp && (vp.cellLocked || vp.phase === 'imprisoned_in_cell'));
  }

  function getPrisonCoords(S) {
    if (S && S.prisonConfig && typeof S.prisonConfig.x === 'number' && typeof S.prisonConfig.z === 'number') {
      return {
        x: S.prisonConfig.x,
        z: S.prisonConfig.z,
        gateOffsetZ: typeof S.prisonConfig.gateOffsetZ === 'number' ? S.prisonConfig.gateOffsetZ : PRISON_FALLBACK.gateOffsetZ,
        name: S.prisonConfig.name || PRISON_FALLBACK.name,
        axis: PRISON_FALLBACK.runwayAxis
      };
    }
    const vp = GTA7.VinnyPrisonMission;
    if (vp && typeof vp.getPrisonGateCoords === 'function') {
      const gate = vp.getPrisonGateCoords();
      return {
        x: gate.x,
        z: gate.z - PRISON_FALLBACK.gateOffsetZ,
        gateOffsetZ: PRISON_FALLBACK.gateOffsetZ,
        name: gate.name || PRISON_FALLBACK.name,
        axis: PRISON_FALLBACK.runwayAxis
      };
    }
    return PRISON_FALLBACK;
  }

  function getCooldownDeadline() {
    const vpState = getVinnyState();
    const vpClose = (vpState && vpState.lastCloseAt) || 0;
    const vpSuppress = (vpState && vpState.suppressAutoOpenUntil) || 0;
    return Math.max(Story.lastCloseAt + MODAL_REOPEN_COOLDOWN_MS, vpClose + MODAL_REOPEN_COOLDOWN_MS, vpSuppress);
  }

  function isInModalCooldown() {
    return performance.now() < getCooldownDeadline();
  }

  function isFinaleActive() {
    return Boolean(GTA7.StarlightFinale && GTA7.StarlightFinale.state && GTA7.StarlightFinale.state.active);
  }

  function isPrisonGateBroken(S) {
    const vp = getVinnyState();
    return Boolean((S && S.prisonGate && S.prisonGate.broken) || (vp && vp.gateBreached));
  }

  function isVinnyEnRouteOrPrisonPhase(S) {
    const vp = getVinnyState();
    const phase = vp && vp.phase;
    if (
      (vp && vp.vinnyCalled) ||
      phase === 'vinny_exiting' ||
      phase === 'drive_to_prison' ||
      phase === 'breach_and_fight' ||
      phase === 'free_victor' ||
      phase === 'imprisoned_in_cell'
    ) {
      return true;
    }
    return Boolean(S && (S.missionStage === 'drive_vinny_to_airbase_prison' || S.vinnyPickedUp));
  }

  function getActiveObjectiveCoords(S) {
    if (isFinaleActive()) {
      const f = GTA7.StarlightFinale.state;
      return {
        x: f.extractX || STARLIGHT_PLAZA.x,
        z: f.extractZ || STARLIGHT_PLAZA.z,
        name: 'STARLIGHT PLAZA HELIPAD'
      };
    }
    if (isPrisonGateBroken(S)) {
      if (S && S.starlightTower && typeof S.starlightTower.x === 'number' && typeof S.starlightTower.z === 'number') {
        return {
          x: S.starlightTower.x,
          z: S.starlightTower.z,
          name: S.starlightTower.name || 'STARLIGHT TOWER'
        };
      }
      return {
        x: STARLIGHT_PLAZA.x,
        z: STARLIGHT_PLAZA.z,
        name: STARLIGHT_PLAZA.name
      };
    }
    if (isVinnyEnRouteOrPrisonPhase(S)) {
      const vp = GTA7.VinnyPrisonMission;
      if (vp && typeof vp.getPrisonGateCoords === 'function') {
        return vp.getPrisonGateCoords();
      }
      const pr = getPrisonCoords(S);
      return {
        x: pr.x,
        z: pr.z + pr.gateOffsetZ,
        name: pr.name
      };
    }
    return { x: ROYAL_MIRAGE_CASINO.x, z: ROYAL_MIRAGE_CASINO.z, name: ROYAL_MIRAGE_CASINO.name };
  }

  function saveCheckpoint(label = 'Saved') {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p) return;
    const vp = getVinnyState();
    const payload = {
      id: `save_${Date.now()}`,
      label,
      savedAt: Date.now(),
      x: p.x,
      y: p.y || 0,
      z: p.z,
      money: p.money,
      debtToVinny: p.debtToVinny,
      hasCasinoPhone: Boolean(p.hasCasinoPhone),
      hasCasinoWallet: Boolean(p.hasCasinoWallet),
      pickupCollected: Story.pickupCollected,
      wokeUpAlone: Story.wokeUpAlone,
      arrivedAtCasino: Story.arrivedAtCasino,
      missionStage: S.missionStage || null,
      vinnyPhase: (vp && vp.phase) || null,
      issuedPin: Story.phoneFlow.issuedPin || null
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      const all = loadAllSaves();
      all.unshift(payload);
      writeAllSaves(all);
      showStoryBanner(`💾 Saved "${label}". Use the Load Kiosk next to the Save icon or press [F9].`, false, '#38bdf8');
    } catch (_) {}
  }

  function applySaveData(d) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p || !d) return;

    S.timeskipYears = 4;
    S.fourYearsLater = true;
    Story.wokeUpAlone = true;

    const placeEntity = (x, z) => {
      const y = typeof GTA7.getSurfaceHeightAt === 'function' ? GTA7.getSurfaceHeightAt(x, z, 0) : 0;
      if (p.inVehicle) {
        p.inVehicle.speed = 0;
        p.inVehicle.x = x;
        p.inVehicle.z = z;
        p.inVehicle.y = y;
        if (p.inVehicle.mesh) p.inVehicle.mesh.position.set(x, y, z);
      }
      p.x = x;
      p.z = z;
      p.y = y;
      if (p.mesh) p.mesh.position.set(x, y, z);
    };

    p.money = typeof d.money === 'number' ? d.money : p.money;
    p.debtToVinny = typeof d.debtToVinny === 'number' ? d.debtToVinny : p.debtToVinny;
    p.hasCasinoPhone = Boolean(d.hasCasinoPhone);
    p.hasCasinoWallet = Boolean(d.hasCasinoWallet);
    Story.pickupCollected = Boolean(d.pickupCollected);
    Story.arrivedAtCasino = Boolean(d.arrivedAtCasino);
    Story.phoneFlow.issuedPin = d.issuedPin || null;
    if (d.missionStage) S.missionStage = d.missionStage;

    const vp = getVinnyState();
    if (d.vinnyPhase && vp) {
      vp.phase = d.vinnyPhase;
      vp.vinnyCalled = d.vinnyPhase !== 'idle';
      vp.cellLocked = d.vinnyPhase === 'imprisoned_in_cell';
      if (p.hasCasinoPhone && p.hasCasinoWallet) {
        vp.hasPhoneAndWallet = true;
      }
    }
    ensureBackPocketGear(S, p);
    placeEntity(d.x || ROYAL_MIRAGE_CASINO.x, d.z || ROYAL_MIRAGE_CASINO.z);
    syncFourYearsLaterState(S, p, false);
    syncStoryHudBridge(S, p);
    showStoryBanner(`💾 Loaded "${d.label || 'Save'}".`, false, '#4ade80');
  }

  function loadLatestSave() {
    const saves = loadAllSaves();
    if (!saves.length) {
      showStoryBanner('No saved games yet.', false, '#f59e0b');
      return;
    }
    applySaveData(saves[0]);
  }

  function bindHotkeys() {
    if (Story.hotkeyBound) return;
    Story.hotkeyBound = true;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F8') saveCheckpoint('F8 Quick Save');
      if (e.key === 'F9') openLoadKioskModal();
    });
  }

  function openLoadKioskModal() {
    if (isInModalCooldown()) return;
    const S = GTA7.State;
    const p = S && S.player;
    const modal = ensurePocketUiModal();
    const titleEl = document.getElementById('pocket-gear-title');
    const bodyEl = document.getElementById('pocket-gear-body');
    if (!titleEl || !bodyEl) return;

    const saves = loadAllSaves();
    titleEl.textContent = '📂 LOAD GAME KIOSK';

    if (!saves.length) {
      bodyEl.innerHTML = `
        <div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px 0;">
          No saved games yet. Tap the blue <strong>SAVE</strong> icon (or press <strong>F8</strong>) to create one.
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <div style="max-height:300px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${saves
            .map((s, idx) => {
              const dt = s.savedAt ? new Date(s.savedAt).toLocaleString() : 'Unknown time';
              const cash = Math.round(typeof s.money === 'number' ? s.money : 0).toLocaleString();
              const stage = s.vinnyPhase || s.missionStage || 'roam';
              return `
                <div style="background:#070d19;border:1px solid #334155;border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div style="min-width:0;">
                    <div style="font-size:12px;font-weight:800;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.label || `Save #${idx + 1}`}</div>
                    <div style="font-size:10px;color:#94a3b8;">${dt} • £${cash} • ${stage}</div>
                  </div>
                  <div style="display:flex;gap:6px;flex-shrink:0;">
                    <button data-load-idx="${idx}" type="button" style="padding:6px 10px;border-radius:6px;border:none;background:#22c55e;color:#041a0b;font-weight:900;font-size:11px;cursor:pointer;">Load</button>
                    <button data-del-idx="${idx}" type="button" style="padding:6px 8px;border-radius:6px;border:1px solid #ef4444;background:#1e293b;color:#fca5a5;font-weight:900;font-size:11px;cursor:pointer;">Del</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    if (p) p.activeModal = 'pocket_gear';
    modal.style.display = 'flex';

    bodyEl.querySelectorAll('[data-load-idx]').forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.getAttribute('data-load-idx'));
        const list = loadAllSaves();
        if (list[i]) {
          closePocketUi();
          applySaveData(list[i]);
        }
      };
    });
    bodyEl.querySelectorAll('[data-del-idx]').forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.getAttribute('data-del-idx'));
        const list = loadAllSaves();
        list.splice(i, 1);
        writeAllSaves(list);
        openLoadKioskModal();
      };
    });
  }

  function buildPoliceDroneMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.55, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 })
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.16, 1.3),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    const beaconR = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    beaconR.position.set(-0.65, 0.36, 0);
    const beaconB = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    );
    beaconB.position.set(0.65, 0.36, 0);

    const rotors = [];
    [
      [-1.35, 0.25, -1.25],
      [1.35, 0.25, -1.25],
      [-1.35, 0.25, 1.25],
      [1.35, 0.25, 1.25]
    ].forEach(([rx, ry, rz]) => {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.12, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      arm.position.set(rx * 0.65, ry - 0.12, rz * 0.65);
      arm.rotation.y = Math.atan2(rz, rx);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.05, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
      );
      blade.position.set(rx, ry, rz);
      g.add(arm, blade);
      rotors.push(blade);
    });

    g.add(body, stripe, beaconR, beaconB);
    g.userData.rotors = rotors;
    g.userData.beaconR = beaconR;
    g.userData.beaconB = beaconB;
    return g;
  }

  function syncPoliceDrones(scene, S) {
    if (!scene || !window.THREE) return;
    if (isFinaleActive() || isCellLocked() || (S && S.player && S.player.inCellSanctuary)) {
      Story.policeDrones.forEach((d) => {
        if (d.mesh) d.mesh.visible = false;
      });
      return;
    }
    if (!Story.dronesBuilt) {
      Story.dronesBuilt = true;
      const pr = getPrisonCoords(S);
      const offsets = [-90, -45, 0, 45, 90];
      offsets.forEach((ox, i) => {
        const drone = buildPoliceDroneMesh();
        drone.position.set(pr.x + ox, 22, pr.z + pr.gateOffsetZ + 55);
        scene.add(drone);
        Story.policeDrones.push({
          mesh: drone,
          baseX: drone.position.x,
          baseY: drone.position.y,
          baseZ: drone.position.z,
          phase: i * 1.15
        });
      });
    }

    for (let i = 0; i < Story.policeDrones.length; i++) {
      const d = Story.policeDrones[i];
      if (d.mesh) d.mesh.visible = true;
      d.phase += 0.04;
      const rotors = d.mesh.userData.rotors;
      for (let r = 0; r < rotors.length; r++) {
        rotors[r].rotation.y += 0.95;
      }
      d.mesh.position.set(
        d.baseX + Math.cos(d.phase * 0.6) * 10,
        d.baseY + Math.sin(d.phase) * 1.4,
        d.baseZ + Math.sin(d.phase * 0.6) * 8
      );
      const flash = Math.floor(Story.clockPhase * 4 + i) % 2 === 0;
      if (d.mesh.userData.beaconR) d.mesh.userData.beaconR.visible = flash;
      if (d.mesh.userData.beaconB) d.mesh.userData.beaconB.visible = !flash;
    }
  }

  function guardAgainstForcefield(S, p) {
    if (!p || isCellLocked() || p.inCellSanctuary || isFinaleActive() || isPrisonGateBroken(S) || !isVinnyEnRouteOrPrisonPhase(S)) return;
    const pr = getPrisonCoords(S);
    const target = p.inVehicle || p;
    const distPrison = Math.hypot((target.x || 0) - pr.x, (target.z || 0) - pr.z);
    if (distPrison > 280) return;

    if (Story.lastPos) {
      const moved = Math.hypot((target.x || 0) - Story.lastPos.x, (target.z || 0) - Story.lastPos.z);
      const pressingForward = Math.abs(target.speed || 0) > 0.15;
      Story.stuckTicks = pressingForward && moved < 0.04 ? Story.stuckTicks + 1 : 0;

      if (Story.stuckTicks > 20) {
        Story.stuckTicks = 0;
        const step = 14;
        if (pr.axis === 'x') {
          const dir = pr.x >= (target.x || 0) ? 1 : -1;
          target.x = (target.x || 0) + dir * step;
          if (target.mesh) target.mesh.position.x = target.x;
        } else {
          const dir = pr.z >= (target.z || 0) ? 1 : -1;
          target.z = (target.z || 0) + dir * step;
          if (target.mesh) target.mesh.position.z = target.z;
        }
        showStoryBanner('⚡ Barrier nudged toward the prison gate.', false, '#38bdf8');
      }
    }
    Story.lastPos = { x: target.x || 0, z: target.z || 0 };
  }

  function isWithinMachineDistance(S, p) {
    if (!p || isCellLocked()) return false;
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;

    const list = window.GTA7 && window.GTA7._pinSlotMeshes;
    if (Array.isArray(list) && list.length) {
      for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        const obj = entry && (entry.mesh || entry.group || entry.root || entry.cabinet);
        if (obj && obj.position) {
          const wp =
            obj.getWorldPosition && window.THREE
              ? obj.getWorldPosition(new THREE.Vector3())
              : obj.position;
          if (Math.hypot((px || 0) - wp.x, (pz || 0) - wp.z) <= MACHINE_ACCESS_RADIUS) {
            return true;
          }
        }
      }
      return false;
    }

    if (Story.cachedSlotPositions === null && S && S.scene && window.THREE) {
      Story.cachedSlotPositions = [];
      const wp = new THREE.Vector3();
      S.scene.traverse((obj) => {
        if (!obj) return;
        const ud = obj.userData || {};
        const n = String(obj.name || '').toLowerCase();
        if (
          typeof ud.slotNumber === 'number' ||
          typeof ud.slotId === 'number' ||
          n.includes('slotmachine') ||
          n.includes('pinslot')
        ) {
          obj.getWorldPosition(wp);
          Story.cachedSlotPositions.push({ x: wp.x, z: wp.z });
        }
      });
    }

    if (Story.cachedSlotPositions && Story.cachedSlotPositions.length) {
      for (let i = 0; i < Story.cachedSlotPositions.length; i++) {
        const pos = Story.cachedSlotPositions[i];
        if (Math.hypot((px || 0) - pos.x, (pz || 0) - pos.z) <= MACHINE_ACCESS_RADIUS) {
          return true;
        }
      }
      return false;
    }

    return Math.hypot((px || 0) - ROYAL_MIRAGE_CASINO.x, (pz || 0) - ROYAL_MIRAGE_CASINO.z) <= MACHINE_ACCESS_RADIUS;
  }

  function getMachineState(slotNum) {
    const key = String(slotNum);
    if (!Story.machines[key]) {
      Story.machines[key] = { unlocked: false, armed: false, spins: 0, net: 0, lastWin: 0 };
    }
    return Story.machines[key];
  }

  function removeInteriorCasinoPickups(scene) {
    if (Story.interiorPickupsHidden || !scene || typeof scene.traverse !== 'function') return;
    Story.interiorPickupsHidden = true;
    scene.traverse((obj) => {
      if (
        !obj ||
        obj === Story.floatingPickupGroup ||
        obj === Story.floatingSaveGroup ||
        obj === Story.floatingLoadKioskGroup
      ) return;
      const n = String(obj.name || '').toLowerCase();
      const ud = obj.userData || {};
      if (ud.isOutsideMarkerPickup || ud.isSaveIcon || ud.isLoadKiosk) return;
      if (
        n.includes('casinophone') ||
        n.includes('casinowallet') ||
        n.includes('phone_pickup') ||
        n.includes('wallet_pickup') ||
        n.includes('phoneprop') ||
        n.includes('walletprop') ||
        ud.pickupType === 'phone' ||
        ud.pickupType === 'wallet' ||
        ud.isCasinoPickup === true
      ) {
        obj.visible = false;
      }
    });
  }

  function ensureOutsideMarkerPickup(scene) {
    if (!scene || !window.THREE) return null;
    if (!Story.floatingPickupGroup) {
      const group = new THREE.Group();
      group.name = 'outsideMarkerPhoneWalletPickup';
      group.userData = { isOutsideMarkerPickup: true };
      group.position.set(ROYAL_MIRAGE_CASINO.x, 1.8, ROYAL_MIRAGE_CASINO.z);

      const phone = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 1.15, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.7 })
      );
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.48, 0.92),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      screen.position.z = 0.08;
      phone.add(screen);
      phone.position.set(-0.75, 0, 0);
      phone.userData = { isOutsideMarkerPickup: true };

      const wallet = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.72, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x92400e, emissive: 0x451a03, emissiveIntensity: 0.3, roughness: 0.55 })
      );
      const clasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.16, 0.06),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      clasp.position.z = 0.14;
      wallet.add(clasp);
      wallet.position.set(0.75, -0.05, 0);
      wallet.userData = { isOutsideMarkerPickup: true };

      const glowRing = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.0, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = -1.45;
      glowRing.raycast = () => {};

      group.add(phone, wallet, glowRing);
      scene.add(group);
      Story.floatingPickupGroup = group;
    }

    if (!Story.floatingSaveGroup) {
      const saveGroup = new THREE.Group();
      saveGroup.name = 'outsideSaveCheckpointIcon';
      saveGroup.userData = { isSaveIcon: true };
      saveGroup.position.set(ROYAL_MIRAGE_CASINO.x + 8.5, 2.1, ROYAL_MIRAGE_CASINO.z - 5.2);

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 0.22, 18),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x0284c7, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.25 })
      );
      disc.rotation.x = Math.PI / 2;
      disc.userData = { isSaveIcon: true };

      const label = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.55, 0.26),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      label.userData = { isSaveIcon: true };

      saveGroup.add(disc, label);
      scene.add(saveGroup);
      Story.floatingSaveGroup = saveGroup;
    }

    if (!Story.floatingLoadKioskGroup) {
      const kioskGroup = new THREE.Group();
      kioskGroup.name = 'outsideLoadGameKiosk';
      kioskGroup.userData = { isLoadKiosk: true };
      kioskGroup.position.set(ROYAL_MIRAGE_CASINO.x + 12.2, 0, ROYAL_MIRAGE_CASINO.z - 5.2);

      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 2.6, 0.8),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.35 })
      );
      stand.position.y = 1.3;
      stand.userData = { isLoadKiosk: true };

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 0.95),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
      );
      screen.position.set(0, 1.75, 0.42);
      screen.userData = { isLoadKiosk: true };

      const header = new THREE.Mesh(
        new THREE.BoxGeometry(1.58, 0.32, 0.86),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      header.position.y = 2.7;
      header.userData = { isLoadKiosk: true };

      kioskGroup.add(stand, screen, header);
      scene.add(kioskGroup);
      Story.floatingLoadKioskGroup = kioskGroup;
    }

    const shouldShow = !Story.pickupCollected && !isVinnyEnRouteOrPrisonPhase(GTA7.State);
    Story.floatingPickupGroup.visible = shouldShow;
    if (shouldShow) {
      Story.floatingPickupGroup.rotation.y += 0.025;
      Story.floatingPickupGroup.position.y = 1.9 + Math.sin(Story.clockPhase * 2) * 0.32;
    }

    const showSave = Story.wokeUpAlone;
    Story.floatingSaveGroup.visible = showSave;
    if (showSave) {
      Story.floatingSaveGroup.rotation.y -= 0.02;
      Story.floatingSaveGroup.position.y = 2.1 + Math.cos(Story.clockPhase * 1.8) * 0.28;
    }
    Story.floatingLoadKioskGroup.visible = showSave;

    return Story.floatingPickupGroup;
  }

  function paintFallback3DCabinets(slotNum, opts = {}) {
    const list = window.GTA7 && window.GTA7._pinSlotMeshes;
    if (!Array.isArray(list) || !list.length) return;

    const targetSlot = Number(slotNum) || 1;
    const isSpinning = Boolean(opts.spinning);
    const isUnlocked = Boolean(opts.unlocked) || isSpinning;
    const reelIndices = Array.isArray(opts.reelIndices) ? opts.reelIndices : [0, 2, 4];

    list.forEach((entry) => {
      if (!entry) return;
      const cabSlot = Number(entry.slotNumber || entry.slotNum || 0);
      const m = getMachineState(cabSlot);
      const activeHere = cabSlot === targetSlot && (isSpinning || isUnlocked || m.unlocked || m.armed);
      const spinningHere = cabSlot === targetSlot && isSpinning;

      if (entry.lockHeader && entry.lockHeader.material) {
        entry.lockHeader.material.color.setHex(
          spinningHere ? 0xfacc15 : activeHere ? 0x10b981 : 0xef4444
        );
      }
      if (entry.matMesh && entry.matMesh.material) {
        entry.matMesh.material.color.setHex(
          spinningHere ? 0xfacc15 : activeHere ? 0x10b981 : 0xf59e0b
        );
      }

      if (entry.ctx && entry.tex) {
        const ctx = entry.ctx;
        const reelText = reelIndices.map((idx) => REEL_SYMBOLS[idx % REEL_SYMBOLS.length]).join(' ');
        ctx.fillStyle = '#070b16';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = spinningHere ? '#facc15' : activeHere ? '#10b981' : '#ef4444';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 240);

        ctx.fillStyle = spinningHere ? '#d97706' : activeHere ? '#059669' : '#dc2626';
        ctx.fillRect(18, 18, 220, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`PIN #0${cabSlot}`, 128, 47);

        ctx.fillStyle = spinningHere ? '#fef08a' : activeHere ? '#6ee7b7' : '#fca5a5';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(spinningHere ? 'SPINNING' : activeHere ? 'UNLOCKED' : 'LOCKED', 128, 126);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(spinningHere ? reelText : `£${SPIN_COST} / TAP`, 128, 204);
        entry.tex.needsUpdate = true;
      }
    });
  }

  function syncMachineVisualToBridge(slotNum, opts = {}) {
    const num = Number(slotNum) || 1;
    const prevAnim = Story.spinAnimBySlot[num] || { spinning: false, reelIndices: [0, 2, 4], lastWin: 0 };
    const nextAnim = {
      spinning: typeof opts.spinning === 'boolean' ? opts.spinning : prevAnim.spinning,
      reelIndices: Array.isArray(opts.reelIndices) ? opts.reelIndices : prevAnim.reelIndices,
      lastWin: typeof opts.lastWin === 'number' ? opts.lastWin : prevAnim.lastWin
    };
    Story.spinAnimBySlot[num] = nextAnim;

    const bridge = getBridge();
    if (bridge && bridge.state) {
      const s = bridge.state;
      s.lastSlotNumber = num;
      s.spinAnimBySlot = s.spinAnimBySlot || {};
      s.spinAnimBySlot[num] = nextAnim;
      if (typeof opts.unlocked === 'boolean') {
        s.slotUnlocked = opts.unlocked;
        s.pinBoundSlot = opts.unlocked ? num : null;
        if (opts.unlocked && (!s.pinSessionSecondsRemaining || s.pinSessionSecondsRemaining <= 0)) {
          s.pinSessionSecondsRemaining = 30 * 60;
        }
      }
      if (typeof bridge.syncAll3DCabinets === 'function') bridge.syncAll3DCabinets();
    }

    if (window.GTA7 && window.GTA7.PinSlots) {
      const sess = window.GTA7.PinSlots.session;
      if (sess && typeof opts.unlocked === 'boolean' && opts.unlocked) {
        sess.activeSlot = num;
        sess.pinBoundSlot = num;
        sess.secondsLeft = Math.max(sess.secondsLeft || 0, 30 * 60);
      }
      if (typeof window.GTA7.PinSlots.syncVisuals === 'function') window.GTA7.PinSlots.syncVisuals();
    }

    paintFallback3DCabinets(num, {
      unlocked: opts.unlocked,
      spinning: nextAnim.spinning,
      reelIndices: nextAnim.reelIndices
    });
  }

  function animate3DMachineReels(slotNum, winAmount) {
    const num = Number(slotNum) || 1;
    if (Story.spinAnimBySlot[num] && Story.spinAnimBySlot[num].timerId) {
      clearInterval(Story.spinAnimBySlot[num].timerId);
    }

    let ticks = 14;
    let indices = [
      Math.floor(Math.random() * REEL_SYMBOLS.length),
      Math.floor(Math.random() * REEL_SYMBOLS.length),
      Math.floor(Math.random() * REEL_SYMBOLS.length)
    ];

    syncMachineVisualToBridge(num, { unlocked: true, spinning: true, reelIndices: indices, lastWin: winAmount });

    const iv = setInterval(() => {
      ticks -= 1;
      indices = indices.map((r) => (r + 1) % REEL_SYMBOLS.length);
      const done = ticks <= 0;
      syncMachineVisualToBridge(num, {
        unlocked: true,
        spinning: !done,
        reelIndices: done && winAmount > 0 ? [4, 4, 4] : indices,
        lastWin: winAmount
      });
      if (done) {
        clearInterval(iv);
        if (Story.spinAnimBySlot[num]) Story.spinAnimBySlot[num].timerId = null;
      }
    }, 65);

    Story.spinAnimBySlot[num] = {
      ...(Story.spinAnimBySlot[num] || {}),
      spinning: true,
      reelIndices: indices,
      lastWin: winAmount,
      timerId: iv
    };
  }

  function hideTopPocketBadges() {
    if (Story.topBadgesHidden) return;
    Story.topBadgesHidden = true;
    const pocketHud = document.getElementById('pocket-hud');
    if (pocketHud) pocketHud.style.display = 'none';
    for (const id of ['pocket-phone-badge', 'pocket-wallet-badge', 'pocket-pin-badge']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
  }

  function hasPocketGear(p) {
    return Boolean(p && p.hasCasinoPhone && p.hasCasinoWallet);
  }

  function findPlayerMesh(S, p) {
    if (p && p.mesh && p.mesh.isObject3D) return p.mesh;
    if (S && S.playerMesh && S.playerMesh.isObject3D) return S.playerMesh;
    if (p && p.rig && p.rig.root && p.rig.root.isObject3D) return p.rig.root;
    return null;
  }

  function findCamera(S) {
    if (S && S.camera && S.camera.isCamera) return S.camera;
    if (window.GTA7 && window.GTA7.camera && window.GTA7.camera.isCamera) return window.GTA7.camera;
    return null;
  }

  function getCanvasEl() {
    return (
      document.getElementById('gameCanvas') ||
      document.querySelector('#canvas-container canvas') ||
      document.querySelector('canvas')
    );
  }

  function suppressLegacySlotScreen() {
    ['#pin-slot-modal', '#pin-slot-overlay', '[data-pin-slot-modal]', '.pin-slot-modal'].forEach((sel) => {
      const el = document.querySelector(sel);
      if (el && el.style.display !== 'none') {
        el.style.display = 'none';
        el.classList.add('hidden');
      }
    });
  }

  function ensureBackPocketGear(S, p) {
    if (!window.THREE || !p) return null;
    const playerMesh = findPlayerMesh(S, p);
    if (!playerMesh) return null;

    if (!Story.pocketRig || Story.pocketRig.parent !== playerMesh) {
      if (Story.pocketRig && Story.pocketRig.parent) {
        Story.pocketRig.parent.remove(Story.pocketRig.group);
      }

      const rig = new THREE.Group();
      rig.name = 'backPocketGearRig';

      const phoneMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.34, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.65 })
      );
      const phoneScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.13, 0.27),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      phoneScreen.position.z = -0.032;
      phoneScreen.rotation.y = Math.PI;
      phoneMesh.add(phoneScreen);
      phoneMesh.position.set(-0.24, 0.92, -0.26);
      phoneMesh.rotation.set(0.08, 0, -0.08);
      phoneMesh.userData.pocketTarget = 'phone';
      phoneScreen.userData.pocketTarget = 'phone';

      const walletMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.2, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78, metalness: 0.08 })
      );
      const walletClasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.06, 0.02),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 })
      );
      walletClasp.position.z = -0.045;
      walletMesh.add(walletClasp);
      walletMesh.position.set(0.24, 0.91, -0.26);
      walletMesh.rotation.set(-0.05, 0, 0.06);
      walletMesh.userData.pocketTarget = 'wallet';
      walletClasp.userData.pocketTarget = 'wallet';

      rig.add(phoneMesh, walletMesh);
      playerMesh.add(rig);
      Story.pocketRig = { parent: playerMesh, group: rig, phoneMesh, walletMesh };
    }

    Story.pocketRig.phoneMesh.visible = Boolean(p.hasCasinoPhone);
    Story.pocketRig.walletMesh.visible = Boolean(p.hasCasinoWallet);
    return Story.pocketRig;
  }

  function closePocketUi() {
    if (Story.callingVinnyTimer) {
      clearTimeout(Story.callingVinnyTimer);
      Story.callingVinnyTimer = null;
    }
    const now = performance.now();
    Story.lastCloseAt = now;
    const modal = document.getElementById('pocket-gear-modal') || Story.pocketUiEl;
    if (modal) modal.style.display = 'none';
    const S = GTA7.State;
    const p = S && S.player;
    if (p && p.activeModal === 'pocket_gear') p.activeModal = null;
    const vp = GTA7.VinnyPrisonMission;
    if (vp && vp.state) {
      vp.state.callStatusText = '';
      vp.state.lastCloseAt = now;
      vp.state.suppressAutoOpenUntil = Math.max(vp.state.suppressAutoOpenUntil || 0, now + MODAL_REOPEN_COOLDOWN_MS);
    }
    if (vp && typeof vp.closeContacts === 'function' && !GTA7._closingFromStory) {
      GTA7._closingFromStory = true;
      try {
        vp.closeContacts();
      } finally {
        GTA7._closingFromStory = false;
      }
    }
  }

  function ensurePocketUiModal() {
    if (Story.pocketUiEl) return Story.pocketUiEl;
    const wrap = document.createElement('div');
    wrap.id = 'pocket-gear-modal';
    wrap.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:950',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'background:rgba(2,6,16,0.78)',
      'backdrop-filter:blur(6px)',
      'padding:14px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,monospace'
    ].join(';');
    wrap.innerHTML = `
      <div id="pocket-gear-card" style="width:100%;max-width:440px;background:#0b1222;border:2px solid #38bdf8;border-radius:18px;padding:16px;color:#f8fafc;box-shadow:0 24px 60px rgba(0,0,0,0.88);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:10px;margin-bottom:12px;">
          <strong id="pocket-gear-title" style="font-size:14px;color:#38bdf8;">PHONE</strong>
          <button id="pocket-gear-close" type="button" style="background:#1e293b;border:1px solid #475569;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <div id="pocket-gear-body"></div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        closePocketUi();
      }
    });
    const closeBtn = document.getElementById('pocket-gear-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        closePocketUi();
      });
    }
    Story.pocketUiEl = wrap;
    return wrap;
  }

  function renderWalletView(p) {
    const cash = Math.round(p && typeof p.money === 'number' ? p.money : 25000);
    const card = (p && p.casinoBankCard) || 'Barclays •••• 4829';
    const batonTag = p && p.hasGuardBaton ? ' • RIOT BATON LOOTED' : '';
    return `
      <div style="background:#120b05;border:1px solid #b45309;border-radius:12px;padding:14px;margin-bottom:10px;">
        <div style="font-size:11px;color:#fbbf24;font-weight:800;margin-bottom:8px;">VIEW-ONLY BACK-POCKET WALLET${batonTag}</div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(251,191,36,0.2);">
          <span style="color:#cbd5e1;font-size:12px;">CASH</span>
          <strong style="color:#4ade80;font-size:16px;">£${cash.toLocaleString()}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;">
          <span style="color:#cbd5e1;font-size:12px;">CARD</span>
          <strong style="color:#fef08a;font-size:13px;">${card}</strong>
        </div>
      </div>
      <div style="font-size:11px;color:#94a3b8;text-align:center;">Wallet is read-only. Tap your back-pocket Phone to call contacts.</div>
    `;
  }

  function renderMachinePinView(p, slotNum) {
    const m = getMachineState(slotNum);
    const suggestedPin = Story.phoneFlow.issuedPin || '';
    const cash = Math.round(p && typeof p.money === 'number' ? p.money : 25000);
    return `
      <div style="font-size:11px;color:#38bdf8;margin-bottom:8px;">PENUMBRA OS • MACHINE #0${slotNum} (£${SPIN_COST}/SPIN • £${MAX_WIN} MAX WIN)</div>
      <div style="background:#070d19;border:1px solid #334155;border-radius:10px;padding:10px;font-size:12px;margin-bottom:10px;">
        <div>Balance: <strong style="color:#4ade80;">£${cash.toLocaleString()}</strong></div>
        <div>Saved Spins: <strong>${m.spins}</strong> • Net: <strong style="color:${m.net >= 0 ? '#4ade80' : '#f87171'};">£${m.net}</strong></div>
        <div>Status: <strong style="color:${m.armed ? '#4ade80' : m.unlocked ? '#38bdf8' : '#fbbf24'};">${m.armed ? 'ARMED (TAP MACHINE TO SPIN)' : m.unlocked ? 'PIN VERIFIED' : 'LOCKED'}</strong></div>
      </div>
      <label style="display:block;font-size:11px;color:#cbd5e1;margin-bottom:6px;">Enter 4-Digit PIN${suggestedPin ? ` (Issued: ${suggestedPin})` : ''}:</label>
      <input id="mp-pin-input" type="text" maxlength="4" value="${suggestedPin}" placeholder="1234" style="width:100%;box-sizing:border-box;padding:10px;border-radius:8px;border:1px solid #38bdf8;background:#070d19;color:#f8fafc;font-size:18px;letter-spacing:0.25em;text-align:center;margin-bottom:10px;" />
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button id="mp-verify-pin" type="button" style="padding:10px;border-radius:8px;border:none;background:#38bdf8;color:#04151c;font-weight:900;cursor:pointer;">Unlock PIN</button>
        <button id="mp-play-arm" type="button" style="padding:10px;border-radius:8px;border:none;background:#10b981;color:#021a11;font-weight:900;cursor:pointer;">Play (Arm Tap)</button>
      </div>
      <button id="mp-spin-now" type="button" style="width:100%;margin-top:8px;padding:10px;border-radius:8px;border:1px solid #facc15;background:#1e293b;color:#fef08a;font-weight:900;cursor:pointer;">Spin Now (£${SPIN_COST})</button>
    `;
  }

  function tryLoadVinnyScriptOnce() {
    if (Story.vinnyScriptRequested || typeof document === 'undefined') return;
    Story.vinnyScriptRequested = true;
    const existing = Array.from(document.scripts || []).find((s) =>
      (s.src || '').includes('vinny-and-prison-mission')
    );
    if (existing) return;
    const script = document.createElement('script');
    script.src = 'vinny-and-prison-mission.js';
    script.async = true;
    document.head.appendChild(script);
  }

  function openContactsModal() {
    if (isCellLocked() && GTA7.VinnyPrisonMission && typeof GTA7.VinnyPrisonMission.openContacts === 'function') {
      GTA7.VinnyPrisonMission.openContacts();
      return;
    }
    if (isInModalCooldown()) return;

    const S = GTA7.State;
    const p = S && S.player;
    tryLoadVinnyScriptOnce();

    const modal = ensurePocketUiModal();
    const titleEl = document.getElementById('pocket-gear-title');
    const bodyEl = document.getElementById('pocket-gear-body');
    if (!titleEl || !bodyEl) return;

    titleEl.textContent = '📱 PHONE • CONTACTS';
    const showPenumbraBtn = isWithinMachineDistance(S, p);
    bodyEl.innerHTML = `
      <div style="font-size:11px;color:#94a3b8;margin-bottom:10px;">
        MY NUMBER: <strong style="color:#e2e8f0;">${(p && p.casinoPhoneNumber) || PREFILLED_MEMBER.phone}</strong>
      </div>
      <div id="pc-vinny-row" style="background:#070d19;border:1px solid #334155;border-radius:12px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <div style="font-size:13px;font-weight:800;color:#f8fafc;">Vinny "The Clock" Moretti</div>
          <div id="pc-call-status" style="font-size:11px;color:#94a3b8;">Royal Mirage Marker</div>
        </div>
        <button id="pc-call-vinny" type="button" style="padding:9px 14px;border-radius:8px;border:none;background:#22c55e;color:#041a0b;font-weight:900;cursor:pointer;">Call Vinny</button>
      </div>
      ${
        showPenumbraBtn
          ? `<button id="pc-open-slots" type="button" style="width:100%;padding:10px;border-radius:8px;border:1px solid #facc15;background:#1e293b;color:#fef08a;font-weight:900;cursor:pointer;">🔐 Open Penumbra OS</button>`
          : ''
      }
    `;
    if (p) p.activeModal = 'pocket_gear';
    modal.style.display = 'flex';

    const callBtn = document.getElementById('pc-call-vinny');
    const statusEl = document.getElementById('pc-call-status');
    if (callBtn) {
      callBtn.onclick = () => {
        callBtn.disabled = true;
        callBtn.textContent = 'Ringing...';
        callBtn.style.background = '#facc15';
        if (statusEl) {
          statusEl.textContent = 'Ringing Vinny...';
          statusEl.style.color = '#facc15';
        }
        showStoryBanner('📞 Ringing Vinny...', true, '#facc15');
        if (Story.callingVinnyTimer) clearTimeout(Story.callingVinnyTimer);
        Story.callingVinnyTimer = setTimeout(() => {
          Story.callingVinnyTimer = null;
          grantCasinoPocketGear(S, p, false);
          if (GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state) {
            GTA7.VinnyPrisonMission.state.hasPhoneAndWallet = true;
          }
          if (GTA7.VinnyPrisonMission && typeof GTA7.VinnyPrisonMission.callVinny === 'function') {
            GTA7.VinnyPrisonMission.callVinny();
          }
          showStoryBanner('Vinny is coming out of the casino!', false, '#4ade80');
          closePocketUi();
        }, 1200);
      };
    }
    const slotsBtn = document.getElementById('pc-open-slots');
    if (slotsBtn) {
      slotsBtn.onclick = () => {
        closePocketUi();
        openRoyalMirageBasementSlots();
      };
    }
  }

  function openPocketUi(mode, slotNum = null) {
    if (mode === 'phone' && isCellLocked() && GTA7.VinnyPrisonMission && typeof GTA7.VinnyPrisonMission.openContacts === 'function') {
      GTA7.VinnyPrisonMission.openContacts();
      return;
    }
    if (isInModalCooldown()) return;

    const S = GTA7.State;
    const p = S && S.player;
    suppressLegacySlotScreen();

    if (mode === 'phone') {
      if (!hasPocketGear(p)) {
        showStoryBanner('Head to [M] outside the casino to pick up your phone & wallet.', false, '#f59e0b');
        return;
      }
      openContactsModal();
      return;
    }

    if (mode === 'wallet' && !hasPocketGear(p)) {
      showStoryBanner('No wallet yet — pick up your gear at [M] first.', false, '#f59e0b');
      return;
    }

    if (mode === 'machine' && !isWithinMachineDistance(S, p)) {
      showStoryBanner(`Move within ${MACHINE_ACCESS_RADIUS}m of a slot machine to use Penumbra OS.`, false, '#f59e0b');
      return;
    }

    const modal = ensurePocketUiModal();
    const titleEl = document.getElementById('pocket-gear-title');
    const bodyEl = document.getElementById('pocket-gear-body');
    if (!titleEl || !bodyEl) return;

    if (mode === 'wallet') {
      titleEl.textContent = '👛 BACK-POCKET WALLET';
      bodyEl.innerHTML = renderWalletView(p);
    } else if (mode === 'machine') {
      const n = Number(slotNum) || Story.phoneFlow.selectedSlot || 2;
      Story.phoneFlow.selectedSlot = n;
      titleEl.textContent = `🔐 PENUMBRA OS • SLOT #0${n}`;
      bodyEl.innerHTML = renderMachinePinView(p, n);
      bindMachinePinHandlers(S, p, n);
    }

    if (p) p.activeModal = 'pocket_gear';
    modal.style.display = 'flex';
  }

  function rollBiasedMicroWin() {
    const r = Math.random();
    if (r < 0.82) return 0;
    if (r < 0.94) return 2 + Math.floor(Math.random() * 4);
    return 6 + Math.floor(Math.random() * (MAX_WIN - 5));
  }

  function spinSlotMachine(S, p, slotNum) {
    if (!isWithinMachineDistance(S, p)) {
      showStoryBanner(`Move within ${MACHINE_ACCESS_RADIUS}m of the machine to use Penumbra OS.`, false, '#f59e0b');
      return;
    }

    const num = Number(slotNum) || 2;
    const m = getMachineState(num);
    Story.phoneFlow.selectedSlot = num;

    if ((!m.unlocked || !m.armed) && Story.phoneFlow.issuedPin) {
      m.unlocked = true;
      m.armed = true;
      savePersistedMachines(Story.machines);
      syncMachineVisualToBridge(num, { unlocked: true });
    }

    if (!m.unlocked || !m.armed) {
      openPocketUi('machine', num);
      return;
    }

    if (!p || (p.money || 0) < SPIN_COST) {
      showStoryBanner(`Need £${SPIN_COST} cash to spin Machine #0${num}.`, false, '#ef4444');
      return;
    }

    p.money -= SPIN_COST;
    const win = rollBiasedMicroWin();
    if (win > 0) p.money += win;

    m.spins += 1;
    m.lastWin = win;
    m.net += win - SPIN_COST;
    savePersistedMachines(Story.machines);

    animate3DMachineReels(num, win);
    syncStoryHudBridge(S, p);

    showStoryBanner(
      win > 0
        ? `Slot #0${num}: -£${SPIN_COST} / +£${win} (Net £${m.net})`
        : `Slot #0${num}: -£${SPIN_COST} (Net £${m.net})`,
      false,
      win > 0 ? '#facc15' : '#38bdf8'
    );
  }

  function verifyMachinePin(slotNum, enteredPin) {
    const clean = String(enteredPin || '').trim();
    const expected = Story.phoneFlow.issuedPin;
    if (!/^\d{4}$/.test(clean)) {
      showStoryBanner('Enter a 4-digit PIN first.', false, '#ef4444');
      return false;
    }
    if (expected && clean !== expected) {
      showStoryBanner(`PIN mismatch. Use your issued PIN ${expected}.`, false, '#ef4444');
      return false;
    }
    const m = getMachineState(slotNum);
    m.unlocked = true;
    savePersistedMachines(Story.machines);

    const bridge = getBridge();
    if (bridge && bridge.engine && bridge.engine.state) {
      bridge.engine.state.pinSession.checkedIn = true;
      bridge.engine.state.pinSession.issuedPin = clean;
      bridge.engine.unlockSlot(Number(slotNum), clean);
    }
    syncMachineVisualToBridge(slotNum, { unlocked: true });
    return true;
  }

  function bindMachinePinHandlers(S, p, slotNum) {
    const inputEl = document.getElementById('mp-pin-input');
    const verifyBtn = document.getElementById('mp-verify-pin');
    const playBtn = document.getElementById('mp-play-arm');
    const spinBtn = document.getElementById('mp-spin-now');

    if (verifyBtn) {
      verifyBtn.onclick = () => {
        if (!verifyMachinePin(slotNum, inputEl && inputEl.value)) return;
        showStoryBanner(`Machine #0${slotNum} unlocked. Press Play to arm tap-to-spin.`, false, '#4ade80');
        openPocketUi('machine', slotNum);
      };
    }
    if (playBtn) {
      playBtn.onclick = () => {
        if (!verifyMachinePin(slotNum, inputEl && inputEl.value)) return;
        const m = getMachineState(slotNum);
        m.armed = true;
        savePersistedMachines(Story.machines);
        syncMachineVisualToBridge(slotNum, { unlocked: true });
        closePocketUi();
        showStoryBanner(`PLAY ARMED: Tap Machine #0${slotNum} to spin (£${SPIN_COST}).`, false, '#4ade80');
      };
    }
    if (spinBtn) {
      spinBtn.onclick = () => {
        if (!verifyMachinePin(slotNum, inputEl && inputEl.value)) return;
        const m = getMachineState(slotNum);
        m.armed = true;
        savePersistedMachines(Story.machines);
        closePocketUi();
        spinSlotMachine(S, p, slotNum);
      };
    }
  }

  function findSlotNumber(obj) {
    let cur = obj;
    while (cur) {
      const ud = cur.userData;
      if (ud) {
        if (typeof ud.slotNumber === 'number') return ud.slotNumber;
        if (typeof ud.slotId === 'number') return ud.slotId;
        if (typeof ud.slot === 'number') return ud.slot;
      }
      cur = cur.parent;
    }
    return null;
  }

  function bindPocketRaycast() {
    if (Story.pointerBound) return;
    Story.pointerBound = true;
    const canvas = getCanvasEl();
    if (!canvas || !window.THREE) return;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    canvas.addEventListener('pointerdown', (ev) => {
      const S = GTA7.State;
      const p = S && S.player;
      const cam = findCamera(S);
      if (!p || !cam || p.activeModal) return;

      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, cam);

      if (Story.floatingSaveGroup && Story.floatingSaveGroup.visible) {
        if (raycaster.intersectObjects(Story.floatingSaveGroup.children, true).length > 0) {
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          saveCheckpoint('Save Disc');
          return;
        }
      }

      if (Story.floatingLoadKioskGroup && Story.floatingLoadKioskGroup.visible) {
        if (raycaster.intersectObjects(Story.floatingLoadKioskGroup.children, true).length > 0) {
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          openLoadKioskModal();
          return;
        }
      }

      const rig = Story.pocketRig && Story.pocketRig.group;
      if (rig && hasPocketGear(p)) {
        const pocketHits = raycaster.intersectObjects(rig.children, true);
        if (pocketHits.length) {
          const target =
            pocketHits[0].object &&
            pocketHits[0].object.userData &&
            pocketHits[0].object.userData.pocketTarget;
          if (target === 'wallet') {
            if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
            openPocketUi('wallet');
            return;
          }
          if (target === 'phone') {
            if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
            openPocketUi('phone');
            return;
          }
        }
      }

      if (isCellLocked()) return;

      const slotList = window.GTA7 && window.GTA7._pinSlotMeshes;
      if (Array.isArray(slotList) && slotList.length) {
        for (let i = 0; i < slotList.length; i++) {
          const obj = slotList[i] && (slotList[i].mesh || slotList[i].group || slotList[i].cabinet);
          if (!obj) continue;
          const hits = raycaster.intersectObject(obj, true);
          if (hits.length) {
            const slotNum = slotList[i].slotNumber || findSlotNumber(hits[0].object);
            if (slotNum) {
              if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
              spinSlotMachine(S, p, slotNum);
              return;
            }
          }
        }
      }
    });
  }

  function grantCasinoPocketGear(S, p, announce = true) {
    if (!p) return false;
    const hadBoth = hasPocketGear(p);
    p.hasCasinoPhone = true;
    p.hasCasinoWallet = true;
    Story.pickupCollected = true;
    if (Story.floatingPickupGroup) Story.floatingPickupGroup.visible = false;
    if (!p.casinoPhoneNumber) p.casinoPhoneNumber = PREFILLED_MEMBER.phone;
    if (!p.casinoBankCard) p.casinoBankCard = 'Barclays •••• 4829';

    if (GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state) {
      GTA7.VinnyPrisonMission.state.hasPhoneAndWallet = true;
    }

    ensureBackPocketGear(S, p);
    bindPocketRaycast();
    hideTopPocketBadges();
    removeInteriorCasinoPickups(S && S.scene);

    if (!hadBoth && announce) {
      showStoryBanner('Phone & Wallet collected! Click your phone to call Vinny.', true, '#4ade80');
    }
    return true;
  }

  function isNearRoyalMirageBasement(p) {
    if (!p || p.inVehicle || p.isFreefalling) return false;
    const center = (GTA7.State && GTA7.State.royalMirageCasino) || ROYAL_MIRAGE_CASINO;
    const cx = typeof center.x === 'number' ? center.x : ROYAL_MIRAGE_CASINO.x;
    const cz = typeof center.z === 'number' ? center.z : ROYAL_MIRAGE_CASINO.z;
    return Math.hypot((p.x || 0) - cx, (p.z || 0) - cz) < ROYAL_MIRAGE_CASINO.radius;
  }

  function isNearAnyVehicle(S, p) {
    if (!S || !p || !Array.isArray(S.vehicles)) return false;
    return S.vehicles.some(
      (v) => v && !v.exploded && Math.hypot((v.x || 0) - (p.x || 0), (v.z || 0) - (p.z || 0)) < (v.radius || 3.4) + 3.5
    );
  }

  function ensureBanner() {
    if (Story.bannerEl) return Story.bannerEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'four-years-later-banner';
    el.style.cssText = [
      'position:fixed',
      'top:126px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(10,16,32,0.96)',
      'border:2px solid #facc15',
      'color:#f8fafc',
      'padding:10px 18px',
      'border-radius:12px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'letter-spacing:0.4px',
      'z-index:32',
      'pointer-events:none',
      'display:none',
      'max-width:94vw',
      'text-align:center',
      'box-shadow:0 10px 28px rgba(0,0,0,0.78)'
    ].join(';');
    hud.appendChild(el);
    Story.bannerEl = el;
    return el;
  }

  function ensureStoryHudBridge() {
    if (Story.hudBridgeEl) return Story.hudBridgeEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'royal-mirage-story-hud';
    el.style.cssText = [
      'position:fixed',
      'top:54px',
      'right:14px',
      'background:rgba(9,15,34,0.92)',
      'border:1px solid rgba(250,204,21,0.65)',
      'color:#fef08a',
      'padding:6px 12px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:11px',
      'font-weight:800',
      'z-index:31',
      'pointer-events:none',
      'display:none',
      'box-shadow:0 6px 18px rgba(0,0,0,0.55)'
    ].join(';');
    hud.appendChild(el);
    Story.hudBridgeEl = el;
    return el;
  }

  function syncStoryHudBridge(S, p) {
    const el = ensureStoryHudBridge();
    if (!el) return;
    if (!Story.wokeUpAlone) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    const debt =
      p && typeof p.debtToVinny === 'number'
        ? p.debtToVinny
        : S && S.royalMirageCasino && typeof S.royalMirageCasino.debtAmount === 'number'
          ? S.royalMirageCasino.debtAmount
          : 85000;
    const target = getActiveObjectiveCoords(S);
    const dist = p ? Math.round(Math.hypot((p.x || 0) - target.x, (p.z || 0) - target.z)) : 0;
    const pinTag = Story.phoneFlow.issuedPin ? `PIN:${Story.phoneFlow.issuedPin}` : 'NO PIN';
    const stageTag = isFinaleActive()
      ? 'FINALE'
      : isCellLocked()
        ? 'CELL #09'
        : isPrisonGateBroken(S)
          ? 'STARLIGHT [M]'
          : isVinnyEnRouteOrPrisonPhase(S)
            ? 'PRISON [M]'
            : 'CASINO [M]';
    const nextText = `${stageTag} ${dist}m • DEBT £${Math.round(debt).toLocaleString()} • ${pinTag}`;
    if (nextText !== Story.lastHudText) {
      Story.lastHudText = nextText;
      el.textContent = nextText;
    }
    if (el.style.display !== 'block') el.style.display = 'block';
  }

  function showStoryBanner(text, speak = true, borderHex = '#facc15') {
    const el = ensureBanner();
    if (el) {
      el.style.borderColor = borderHex;
      el.textContent = text;
      el.style.display = 'block';
      Story.bannerTimer = 420;
    }
    const audio = GTA7.Audio;
    if (speak && (!audio || !audio.muted) && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.03;
        u.pitch = 0.94;
        u.volume = 0.85;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function clearWantedLevel(S, p) {
    if (S) {
      S.wantedLevel = 0;
      S.wanted = 0;
      S.pendingDispatch = null;
      S.policeRadioMessage = null;
    }
    if (p) {
      p.wantedLevel = 0;
      p.wanted = 0;
      p.smokeConcealTimer = 0;
    }
    const B2 = GTA7.Block2;
    if (B2) {
      if (B2.jurisdiction) {
        B2.jurisdiction.lspdStars = 0;
        B2.jurisdiction.ncpdStars = 0;
      }
      B2._wasInBlock2 = undefined;
    }
  }

  function clearMarcusCompanion(S) {
    if (!S) return;
    S.marcusActive = false;
    S.marcusCompanion = null;
    if (S.marcusMesh) S.marcusMesh.visible = false;
  }

  function clearOldBodiesOnTimeskip(S) {
    if (!S) return;
    for (const list of [S.pedestrians, S.cops]) {
      if (!Array.isArray(list)) continue;
      for (const entity of list) {
        if (!entity) continue;
        const dead =
          entity.state === 'injured' ||
          entity.state === 'faded' ||
          (typeof entity.health === 'number' && entity.health <= 0);
        if (dead) {
          entity.state = 'faded';
          entity.deathTimer = 0;
          if (entity.mesh) entity.mesh.visible = false;
        }
      }
    }
  }

  function setMarkerTarget(S, p, targetX, targetZ, label, stage) {
    if (!S) return;
    S.missionMarker = 'M';
    S.missionStage = stage;
    S.marcusMission = { active: true, stage, x: targetX, z: targetZ, label };
    S.activeObjective = {
      id: stage === 'drive_vinny_to_airbase_prison' ? 'tartarus_prison_run' : 'four_years_later',
      marker: 'M',
      label: `M — ${label}`,
      x: targetX,
      z: targetZ,
      targetName: label
    };
    S.waypoint = { x: targetX, z: targetZ, label: `M: ${label}` };
    S.mMarker = { letter: 'M', x: targetX, z: targetZ, title: label };
    if (p) {
      p.objectiveMarker = 'M';
      p.objectiveTarget = { x: targetX, z: targetZ, label };
    }
    const nextMarker = `M: ${label}`;
    if (nextMarker !== Story.lastMarkerText) {
      Story.lastMarkerText = nextMarker;
      const markerEl =
        document.getElementById('mission-marker') ||
        document.getElementById('m-marker') ||
        document.querySelector('[data-mission-marker]');
      if (markerEl) markerEl.textContent = nextMarker;
    }
  }

  function syncBeaconPosition(scene, S) {
    if (!Story.casinoBeacon && scene && window.THREE) {
      const beaconGroup = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.5, 6.2, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      ring.raycast = () => {};

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 38, 12),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.32 })
      );
      pillar.position.y = 19;
      pillar.raycast = () => {};

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(7.2, 8.1, 24),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.3;
      halo.raycast = () => {};

      beaconGroup.add(ring, pillar, halo);
      scene.add(beaconGroup);
      Story.casinoBeacon = beaconGroup;
      Story.beaconRing = ring;
      Story.beaconPillar = pillar;
    }
    const target = getActiveObjectiveCoords(S);
    if (Story.casinoBeacon) {
      Story.casinoBeacon.position.set(target.x, 0, target.z);
    }
  }

  function animateBeacon() {
    if (!Story.casinoBeacon) return;
    Story.clockPhase += 0.06;
    const pulse = 1 + Math.sin(Story.clockPhase) * 0.08;
    if (Story.beaconRing) Story.beaconRing.scale.set(pulse, pulse, 1);
    if (Story.beaconPillar && Story.beaconPillar.material) {
      Story.beaconPillar.material.opacity = 0.24 + Math.abs(Math.sin(Story.clockPhase)) * 0.16;
    }
  }

  function syncFourYearsLaterState(S, p, resetWanted = false) {
    if (!S) return;
    if (resetWanted) {
      clearMarcusCompanion(S);
      clearOldBodiesOnTimeskip(S);
      clearWantedLevel(S, p);
    }

    const currentDebt =
      p && typeof p.debtToVinny === 'number'
        ? p.debtToVinny
        : S.royalMirageCasino && typeof S.royalMirageCasino.debtAmount === 'number'
          ? S.royalMirageCasino.debtAmount
          : 85000;

    const vp = getVinnyState();
    if (isFinaleActive()) {
      const target = getActiveObjectiveCoords(S);
      setMarkerTarget(S, p, target.x, target.z, target.name, 'starlight_finale');
    } else if (vp && vp.pursuitStarted) {
      const target = getActiveObjectiveCoords(S);
      setMarkerTarget(S, p, target.x, target.z, target.name, 'starlight_plaza_escape');
    } else if (isPrisonGateBroken(S)) {
      const target = getActiveObjectiveCoords(S);
      setMarkerTarget(S, p, target.x, target.z, target.name, 'starlight_plaza_escape');
    } else if (isVinnyEnRouteOrPrisonPhase(S)) {
      const target = getActiveObjectiveCoords(S);
      setMarkerTarget(S, p, target.x, target.z, target.name, 'drive_vinny_to_airbase_prison');
    } else {
      S.currentMission = 'four_years_later_royal_mirage';
      S.missionName = 'FOUR YEARS LATER — THE ROYAL MIRAGE';
      setMarkerTarget(
        S,
        p,
        ROYAL_MIRAGE_CASINO.x,
        ROYAL_MIRAGE_CASINO.z,
        ROYAL_MIRAGE_CASINO.name,
        Story.arrivedAtCasino ? 'enter_royal_mirage_casino' : 'drive_to_royal_mirage_casino'
      );
    }

    if (!S.royalMirageCasino) {
      S.royalMirageCasino = {
        x: ROYAL_MIRAGE_CASINO.x,
        z: ROYAL_MIRAGE_CASINO.z,
        hasBasementParlors: true,
        loanShark: 'Vinny "The Clock" Moretti',
        debtAmount: currentDebt,
        deadlineHours: 48,
        lostChip: 'Silver LSPD Lucky Chip',
        estrangedWife: 'Maya'
      };
    } else {
      S.royalMirageCasino.debtAmount = currentDebt;
    }
  }

  function makeFallbackPersonMesh(jacketHex, accentHex) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 2.1, 0.8),
      new THREE.MeshStandardMaterial({ color: jacketHex })
    );
    body.position.y = 1.55;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xe0ac69 })
    );
    head.position.y = 3.15;
    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.32, 0.85),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    accent.position.y = 2.1;
    accent.raycast = () => {};
    g.add(body, head, accent);
    return g;
  }

  function spawnCheeringCrowd(scene, p) {
    if (!scene || Story.crowdSpawned) return;
    Story.crowdSpawned = true;

    const createMesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? (opts) => GTA7.Models.createHumanMesh(opts)
        : (opts) => makeFallbackPersonMesh(opts.jacketHex, opts.accentHex);

    const ax = p && typeof p.x === 'number' ? p.x : 0;
    const ay = p && typeof p.y === 'number' ? p.y : 0;
    const az = p && typeof p.z === 'number' ? p.z : 0;

    const offsets = [
      { x: -5, z: 5, jacket: 0x38bdf8, accent: 0xfacc15 },
      { x: -2.5, z: 6.5, jacket: 0xf43f5e, accent: 0x4ade80 },
      { x: 2.5, z: 6.5, jacket: 0xa855f7, accent: 0xfacc15 },
      { x: 5, z: 5, jacket: 0x22c55e, accent: 0x38bdf8 },
      { x: -6.5, z: 2.5, jacket: 0xf97316, accent: 0xf8fafc },
      { x: 6.5, z: 2.5, jacket: 0x06b6d4, accent: 0xf43f5e }
    ];

    Story.crowdMeshes = [];
    offsets.forEach((o, idx) => {
      const m = createMesh({
        isPlayer: false,
        jacketHex: o.jacket,
        accentHex: o.accent,
        pantsHex: 0x1e293b,
        skinHex: 0xe0ac69,
        hairHex: 0x18181b
      });
      const baseX = ax + o.x;
      const baseZ = az + o.z;
      const baseY = typeof GTA7.getSurfaceHeightAt === 'function' ? GTA7.getSurfaceHeightAt(baseX, baseZ, ay) : ay;
      m.position.set(baseX, baseY, baseZ);
      m.rotation.y = Math.atan2(ax - baseX, az - baseZ);
      scene.add(m);
      Story.crowdMeshes.push({ mesh: m, baseX, baseY, baseZ, phase: idx * 0.9, alive: true });
    });
  }

  function updateCrowdCheers() {
    for (let i = 0; i < Story.crowdMeshes.length; i++) {
      const c = Story.crowdMeshes[i];
      if (!c || !c.mesh || !c.alive) continue;
      c.phase += 0.28;
      c.mesh.position.y = c.baseY + Math.abs(Math.sin(c.phase)) * 0.35;
    }
  }

  function shouldStartFourYearsLater(S, p) {
    if (!p) return false;
    return Boolean(
      (S &&
        (S.homeWakeup ||
          S.playerRetired ||
          S.timeskipYears === 4 ||
          S.fourYearsLater ||
          (S.siegeReport && S.siegeReport.cleared) ||
          S.storyChapter === 'RETIRED_AT_HOME_NO_MARCUS')) ||
        p.retired
    );
  }

  function postSlotsInit(frame) {
    const S = GTA7.State;
    const p = S && S.player;
    const debt = p && typeof p.debtToVinny === 'number' ? p.debtToVinny : 85000;
    const cash = p && typeof p.money === 'number' ? p.money : 25000;
    if (frame && frame.contentWindow) {
      try {
        frame.contentWindow.postMessage(
          { type: 'GTA7_SLOTS_INIT', debt, cash, pinSession: { pinCode: Story.phoneFlow.issuedPin } },
          '*'
        );
      } catch (_) {}
    }
  }

  function bindSlotsBridge() {
    if (Story.messageBound) return;
    Story.messageBound = true;
    window.addEventListener('message', (event) => {
      const data = event && event.data;
      if (!data) return;
      if (data.type === 'GTA7_SLOTS_CLOSE') {
        closeRoyalMirageBasementSlots();
        return;
      }
      if (data.type === 'GTA7_SLOTS_PIN_SYNC' && data.pinSession && data.pinSession.pinCode) {
        Story.phoneFlow.issuedPin = data.pinSession.pinCode;
        syncStoryHudBridge(GTA7.State, GTA7.State && GTA7.State.player);
        return;
      }
      if (data.type !== 'GTA7_SLOTS_SETTLEMENT') return;
      const S = GTA7.State;
      const p = S && S.player;
      if (!p) return;
      if (typeof data.cashDelta === 'number' && Number.isFinite(data.cashDelta)) {
        p.money = Math.max(0, (p.money || 0) + data.cashDelta);
      }
      syncStoryHudBridge(S, p);
      if (data.exitAfter) closeRoyalMirageBasementSlots();
    });
  }

  function ensureBasementModal() {
    if (Story.basementModalEl) return Story.basementModalEl;
    const existing = document.getElementById('royal-mirage-slots-modal');
    if (existing) {
      Story.basementModalEl = existing;
      bindSlotsBridge();
      return existing;
    }

    const wrap = document.createElement('div');
    wrap.id = 'royal-mirage-slots-modal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;display:none;background:rgba(2,6,23,0.92);flex-direction:column;';
    wrap.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;background:#0f172a;border-bottom:1px solid #facc15;font-family:monospace;color:#f8fafc;">
        <span>PENUMBRA OS — PIN-PROTECTED SLOTS™</span>
        <button id="close-royal-mirage-slots" type="button" style="padding:4px 10px;border-radius:6px;border:1px solid #facc15;background:#1e293b;color:#facc15;font-weight:800;cursor:pointer;">Exit [ESC]</button>
      </div>
      <iframe id="royal-mirage-slots-frame" src="" style="flex:1;width:100%;border:0;background:#040711;" sandbox="allow-scripts allow-same-origin"></iframe>
    `;
    document.body.appendChild(wrap);
    document.getElementById('close-royal-mirage-slots').addEventListener('click', closeRoyalMirageBasementSlots);

    const frame = document.getElementById('royal-mirage-slots-frame');
    if (frame) frame.addEventListener('load', () => postSlotsInit(frame));
    Story.basementModalEl = wrap;

    if (!Story.escBound) {
      Story.escBound = true;
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.key === 'Escape') {
            if (Story.pocketUiEl && Story.pocketUiEl.style.display !== 'none') {
              e.preventDefault();
              e.stopPropagation();
              if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
              closePocketUi();
            } else if (Story.basementModalEl && Story.basementModalEl.style.display !== 'none') {
              e.preventDefault();
              e.stopPropagation();
              if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
              closeRoyalMirageBasementSlots();
            }
          }
        },
        true
      );
    }
    bindSlotsBridge();
    return wrap;
  }

  function openRoyalMirageBasementSlots() {
    if (isCellLocked() && GTA7.VinnyPrisonMission && typeof GTA7.VinnyPrisonMission.openContacts === 'function') {
      GTA7.VinnyPrisonMission.openContacts();
      return;
    }
    if (isInModalCooldown()) return;
    const S = GTA7.State;
    const p = S && S.player;
    if (!isWithinMachineDistance(S, p)) {
      showStoryBanner(`Move within ${MACHINE_ACCESS_RADIUS}m of a slot machine to launch Penumbra OS.`, false, '#f59e0b');
      return;
    }
    suppressLegacySlotScreen();
    const modal = ensureBasementModal();
    const frame = document.getElementById('royal-mirage-slots-frame');
    const url = GTA7.BASEMENT_SLOTS_URL || BASEMENT_SLOTS_URL;
    if (frame) {
      if (frame.getAttribute('src') !== url) frame.src = url;
      else postSlotsInit(frame);
    }
    if (p) p.activeModal = 'royal_mirage_slots';
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    modal.style.display = 'flex';
  }

  function closeRoyalMirageBasementSlots() {
    const now = performance.now();
    Story.lastCloseAt = now;
    const vpState = getVinnyState();
    if (vpState) {
      vpState.lastCloseAt = now;
      vpState.suppressAutoOpenUntil = Math.max(vpState.suppressAutoOpenUntil || 0, now + MODAL_REOPEN_COOLDOWN_MS);
    }
    const S = GTA7.State;
    const p = S && S.player;
    if (Story.basementModalEl) Story.basementModalEl.style.display = 'none';
    if (p && p.activeModal === 'royal_mirage_slots') p.activeModal = null;
    syncStoryHudBridge(S, p);
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !S.scene) return;

    hideTopPocketBadges();
    suppressLegacySlotScreen();
    removeInteriorCasinoPickups(S.scene);
    ensureBackPocketGear(S, p);
    ensureOutsideMarkerPickup(S.scene);
    bindHotkeys();
    bindPocketRaycast();
    syncPoliceDrones(S.scene, S);
    guardAgainstForcefield(S, p);

    if (Story.bannerTimer > 0) {
      Story.bannerTimer--;
      if (Story.bannerTimer === 0 && Story.bannerEl) Story.bannerEl.style.display = 'none';
    }

    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const distToMarker = Math.hypot((px || 0) - ROYAL_MIRAGE_CASINO.x, (pz || 0) - ROYAL_MIRAGE_CASINO.z);
    if (!Story.pickupCollected && !isVinnyEnRouteOrPrisonPhase(S) && distToMarker < ROYAL_MIRAGE_CASINO.pickupRadius) {
      Story.arrivedAtCasino = true;
      grantCasinoPocketGear(S, p, true);
      saveCheckpoint('Casino [M]');
    }

    if (shouldStartFourYearsLater(S, p)) {
      const firstTime = !Story.wokeUpAlone;
      Story.wokeUpAlone = true;
      spawnCheeringCrowd(S.scene, p);
      syncFourYearsLaterState(S, p, firstTime);
      syncBeaconPosition(S.scene, S);
      animateBeacon();
      updateCrowdCheers();
      syncStoryHudBridge(S, p);

      if (firstTime) {
        showStoryBanner('4 YEARS LATER: Drive to [M] at The Royal Mirage Casino.', true, '#facc15');
      }
    }

    const banner = document.getElementById('prompt-banner');
    if (banner && !p.activeModal && !p.isFreefalling && !isCellLocked() && isNearRoyalMirageBasement(p)) {
      const nearSlot = isWithinMachineDistance(S, p);
      const vinnyActive = isVinnyEnRouteOrPrisonPhase(S);
      if (nearSlot) {
        banner.textContent = 'Press [R] or click machine: Open Penumbra OS';
        banner.classList.remove('hidden');
      } else if (hasPocketGear(p) && !vinnyActive) {
        banner.textContent = 'Tap phone to call Vinny';
        banner.classList.remove('hidden');
      }
    }
  }

  GTA7.updateFourYearsLater = tick;
  GTA7.saveCheckpoint = saveCheckpoint;
  GTA7.openLoadKioskModal = openLoadKioskModal;
  GTA7.loadLatestSave = loadLatestSave;
  GTA7.isWithinPenumbraMachineRange = () => isWithinMachineDistance(GTA7.State, GTA7.State && GTA7.State.player);
  GTA7.ensureRoyalMirageBasementModal = ensureBasementModal;
  GTA7.openRoyalMirageBasementSlots = openRoyalMirageBasementSlots;
  GTA7.closeRoyalMirageBasementSlots = closeRoyalMirageBasementSlots;
  GTA7.closePocketUi = closePocketUi;
  GTA7.openPocketWallet = () => openPocketUi('wallet');
  GTA7.openPocketPhone = () => openPocketUi('phone');
  GTA7.openPinSlotOverlay = function () {
    suppressLegacySlotScreen();
    openPocketUi('machine', Story.phoneFlow.selectedSlot || 2);
  };
  GTA7.spinSlotMachine = (slotNum) => spinSlotMachine(GTA7.State, GTA7.State && GTA7.State.player, slotNum);
  GTA7.syncCasinoPocketGearVisuals = function () {
    const S = GTA7.State;
    const p = S && S.player;
    Story.interiorPickupsHidden = false;
    removeInteriorCasinoPickups(S && S.scene);
    ensureBackPocketGear(S, p);
    bindPocketRaycast();
    hideTopPocketBadges();
  };

  if (typeof GTA7.handleInteract === 'function' && !GTA7._royalMirageInteractWrapped) {
    GTA7._royalMirageInteractWrapped = true;
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (isCellLocked() && GTA7.VinnyPrisonMission && typeof GTA7.VinnyPrisonMission.openContacts === 'function') {
        GTA7.VinnyPrisonMission.openContacts();
        return;
      }
      if (p && p.activeModal === 'pocket_gear') return closePocketUi();
      if (p && p.activeModal === 'royal_mirage_slots') return closeRoyalMirageBasementSlots();
      if (!p || p.activeModal || p.inVehicle || isNearAnyVehicle(S, p)) {
        return origInteract.apply(this, arguments);
      }
      if (!isInModalCooldown() && isWithinMachineDistance(S, p)) {
        openRoyalMirageBasementSlots();
        return;
      }
      if (!isInModalCooldown() && isNearRoyalMirageBasement(p) && hasPocketGear(p) && !isVinnyEnRouteOrPrisonPhase(S)) {
        openPocketUi('phone');
        return;
      }
      return origInteract.apply(this, arguments);
    };
  }
})();

starlight-finale.js
window.GTA7 = window.GTA7 || {};

(function () {
  const FINALE_CONFIG = {
    towerX: 0,
    towerZ: -200,
    midFloorY: 70,
    roofDeckY: 140,
    crownPadY: 154,
    liftOffsetX: 34,
    liftOffsetZ: 0,
    liftCallRadius: 12,
    extractRadius: 16,
    holdSeconds: 8,
    victorMaxHp: 450,
    storageKey: 'gta7_starlight_finale_v4',
    bannerId: 'starlight-finale-banner',
    modalId: 'starlight-finale-modal'
  };

  const state = {
    active: false,
    completed: false,
    freeRoamUnlocked: false,
    extractX: FINALE_CONFIG.towerX,
    extractZ: FINALE_CONFIG.towerZ,
    phase: 'idle', // idle | heli_escort | lift_approach | lift_riding | victor_boss | rescue_maya | roof_siege | extract_hold | epilogue | free_roam
    liftY: 0,
    liftTargetY: 0,
    liftState: 'ground', // ground | moving | mid | roof
    playerOnLift: false,
    victorHp: FINALE_CONFIG.victorMaxHp,
    victorDefeated: false,
    mayaSaved: false,
    pylonsRemaining: 4,
    guardsRemaining: 6,
    holdRemaining: FINALE_CONFIG.holdSeconds,
    danteCalled: false,
    danteArrived: false,
    heliX: 630,
    heliY: 44,
    heliZ: -310,
    bannerTimer: 0,
    lastBannerText: ''
  };

  const Rig = {
    towerGroup: null,
    liftGroup: null,
    liftCar: null,
    midRing: null,
    victorMesh: null,
    victorAura: null,
    mayaMesh: null,
    padRing: null,
    beam: null,
    chopper: null,
    escortChopper: null,
    rotors: [],
    pylons: [],
    drones: [],
    guards: [],
    searchlights: [],
    bannerEl: null,
    hudEl: null,
    modalEl: null,
    escBound: false,
    inputBound: false,
    callTimer: null,
    clock: 0,
    lastFrameMs: 0
  };

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(FINALE_CONFIG.storageKey);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && typeof d === 'object') {
        state.completed = Boolean(d.completed);
        state.freeRoamUnlocked = Boolean(d.freeRoamUnlocked || d.completed);
        state.victorDefeated = Boolean(d.victorDefeated);
        state.mayaSaved = Boolean(d.mayaSaved);
        if (typeof d.extractX === 'number') state.extractX = d.extractX;
        if (typeof d.extractZ === 'number') state.extractZ = d.extractZ;
      }
    } catch (_) {}
  }

  function savePersisted() {
    try {
      localStorage.setItem(
        FINALE_CONFIG.storageKey,
        JSON.stringify({
          completed: state.completed,
          freeRoamUnlocked: state.freeRoamUnlocked,
          victorDefeated: state.victorDefeated,
          mayaSaved: state.mayaSaved,
          extractX: state.extractX,
          extractZ: state.extractZ
        })
      );
    } catch (_) {}
  }

  function ensureBanner() {
    if (Rig.bannerEl) return Rig.bannerEl;
    const host = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = FINALE_CONFIG.bannerId;
    el.style.cssText = [
      'position:fixed',
      'top:168px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(7,11,24,0.96)',
      'border:2px solid #facc15',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:12px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'z-index:34',
      'pointer-events:none',
      'display:none',
      'max-width:94vw',
      'text-align:center',
      'box-shadow:0 12px 32px rgba(0,0,0,0.85)'
    ].join(';');
    host.appendChild(el);
    Rig.bannerEl = el;
    return el;
  }

  function ensureBossHud() {
    if (Rig.hudEl) return Rig.hudEl;
    const host = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'starlight-boss-hud';
    el.style.cssText = [
      'position:fixed',
      'top:88px',
      'left:50%',
      'transform:translateX(-50%)',
      'width:min(420px,90vw)',
      'background:rgba(15,23,42,0.94)',
      'border:1px solid #ef4444',
      'border-radius:10px',
      'padding:8px 12px',
      'font-family:monospace',
      'color:#f8fafc',
      'z-index:33',
      'pointer-events:none',
      'display:none'
    ].join(';');
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:5px;">
        <span style="color:#fca5a5;">VICTOR • ATRIUM BOSS</span>
        <span id="starlight-victor-hp-text">450 / 450</span>
      </div>
      <div style="height:8px;background:#1e293b;border-radius:999px;overflow:hidden;">
        <div id="starlight-victor-hp-bar" style="height:100%;width:100%;background:linear-gradient(90deg,#ef4444,#f97316);"></div>
      </div>
    `;
    host.appendChild(el);
    Rig.hudEl = el;
    return el;
  }

  function syncBossHud(nearMidFloor) {
    const el = ensureBossHud();
    if (!state.active || state.victorDefeated || !nearMidFloor) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    const pct = Math.max(0, Math.min(100, (state.victorHp / FINALE_CONFIG.victorMaxHp) * 100));
    const bar = document.getElementById('starlight-victor-hp-bar');
    const txt = document.getElementById('starlight-victor-hp-text');
    if (bar) bar.style.width = `${pct}%`;
    if (txt) txt.textContent = `${Math.max(0, Math.ceil(state.victorHp))} / ${FINALE_CONFIG.victorMaxHp}`;
  }

  function showBanner(text, borderHex = '#facc15', durationFrames = 380) {
    const el = ensureBanner();
    el.style.borderColor = borderHex;
    el.textContent = text;
    el.style.display = 'block';
    state.lastBannerText = text;
    state.bannerTimer = durationFrames;
  }

  function ensureFinaleModal() {
    if (Rig.modalEl) return Rig.modalEl;
    const wrap = document.createElement('div');
    wrap.id = FINALE_CONFIG.modalId;
    wrap.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:980',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'background:rgba(2,6,18,0.86)',
      'backdrop-filter:blur(6px)',
      'padding:16px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,monospace'
    ].join(';');
    wrap.innerHTML = `
      <div style="width:100%;max-width:490px;background:#091021;border:2px solid #facc15;border-radius:18px;padding:20px;color:#f8fafc;box-shadow:0 24px 64px rgba(0,0,0,0.92);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:10px;margin-bottom:14px;">
          <strong id="starlight-finale-title" style="color:#facc15;font-size:14px;">🚁 STARLIGHT TOWER • EXTRACTION</strong>
          <button id="starlight-finale-close" type="button" style="background:#1e293b;border:1px solid #475569;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <div id="starlight-finale-summary" style="font-size:12px;line-height:1.65;color:#cbd5e1;margin-bottom:16px;"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button id="starlight-finale-stay" type="button" style="padding:9px 14px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-weight:800;cursor:pointer;">Continue Free Roam</button>
          <button id="starlight-finale-confirm" type="button" style="padding:9px 16px;border-radius:8px;border:none;background:#22c55e;color:#052e16;font-weight:900;cursor:pointer;">Extract With Maya & Dante</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const closeToFreeRoam = () => {
      wrap.style.display = 'none';
      const p = GTA7.State && GTA7.State.player;
      if (p && p.activeModal === 'starlight_finale') p.activeModal = null;
      if (state.completed) {
        state.freeRoamUnlocked = true;
        state.phase = 'free_roam';
        savePersisted();
      }
    };

    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) closeToFreeRoam();
    });
    document.getElementById('starlight-finale-close').addEventListener('click', closeToFreeRoam);
    document.getElementById('starlight-finale-stay').addEventListener('click', closeToFreeRoam);
    document.getElementById('starlight-finale-confirm').addEventListener('click', () => {
      completeFinale();
      const summary = document.getElementById('starlight-finale-summary');
      const title = document.getElementById('starlight-finale-title');
      const confirmBtn = document.getElementById('starlight-finale-confirm');
      if (title) title.textContent = '✨ FINALE COMPLETE • FREE ROAM UNLOCKED';
      if (summary) {
        summary.innerHTML = `
          <div>Maya is safe and the syndicate is broken.</div>
          <div style="margin-top:8px;color:#4ade80;">+£50,000 payout • Vinny debt cleared.</div>
          <div style="margin-top:8px;color:#94a3b8;">Close this window to keep exploring, riding the lift, or adding side missions later.</div>
        `;
      }
      if (confirmBtn) confirmBtn.style.display = 'none';
    });

    if (!Rig.escBound) {
      Rig.escBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && wrap.style.display !== 'none') {
          e.preventDefault();
          closeToFreeRoam();
        }
      });
    }

    Rig.modalEl = wrap;
    return wrap;
  }

  function buildHumanoid(torsoHex, accentHex, scale = 1) {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(1.4 * scale, 2.3 * scale, 0.95 * scale),
      new THREE.MeshStandardMaterial({ color: torsoHex, metalness: 0.55, roughness: 0.3 })
    );
    torso.position.y = 1.65 * scale;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.95 * scale, 0.95 * scale, 0.95 * scale),
      new THREE.MeshStandardMaterial({ color: 0xe0ac69, roughness: 0.6 })
    );
    head.position.y = 3.25 * scale;
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.5 * scale, 0.32 * scale, 1.05 * scale),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    trim.position.y = 2.4 * scale;
    g.add(torso, head, trim);
    return g;
  }

  function buildDrone() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.7, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.2 })
    );
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    eye.position.set(0, -0.2, 1.15);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.12, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(hull, eye, ring);
    g.raycast = () => {};
    return g;
  }

  function buildChopper(accentHex = 0x22c55e, scale = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.8 * scale, 2.3 * scale, 9.2 * scale),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.2 })
    );
    body.position.y = 2.2 * scale;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(3.92 * scale, 0.48 * scale, 7.6 * scale),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    stripe.position.y = 2.4 * scale;
    const rotor = new THREE.Mesh(
      new THREE.BoxGeometry(14 * scale, 0.2 * scale, 0.55 * scale),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    rotor.position.y = 3.8 * scale;
    g.add(body, stripe, rotor);
    g.userData.rotor = rotor;
    return g;
  }

  function ensureTowerCitadel(scene) {
    if (!scene || !window.THREE) return;
    if (!Rig.escortChopper) {
      Rig.escortChopper = buildChopper(0x38bdf8, 1.05);
      Rig.escortChopper.visible = false;
      scene.add(Rig.escortChopper);
    }
    if (Rig.towerGroup) return;

    const cx = state.extractX;
    const cz = state.extractZ;
    const midY = FINALE_CONFIG.midFloorY;
    const roofY = FINALE_CONFIG.roofDeckY;
    const padY = FINALE_CONFIG.crownPadY;

    const group = new THREE.Group();
    group.name = 'starlightCitadelTowerRig';
    group.position.set(cx, 0, cz);

    const midRing = new THREE.Mesh(
      new THREE.RingGeometry(18, 24, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    midRing.rotation.x = -Math.PI / 2;
    midRing.position.y = midY + 0.4;
    midRing.raycast = () => {};

    const victorMesh = buildHumanoid(0x111827, 0xef4444, 1.35);
    victorMesh.position.set(0, midY, 0);
    const victorAura = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    victorAura.rotation.x = -Math.PI / 2;
    victorAura.position.y = 0.25;
    victorMesh.add(victorAura);

    const mayaMesh = buildHumanoid(0xf43f5e, 0xfacc15, 0.95);
    mayaMesh.position.set(6, midY, -5);
    mayaMesh.visible = state.mayaSaved;

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 28, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0x0b1222, metalness: 0.8, roughness: 0.25 })
    );
    crown.position.y = roofY + 6;
    crown.raycast = () => {};

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 42, 6),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    spire.position.y = roofY + 32;
    spire.raycast = () => {};

    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(11.5, 13.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = padY + 0.3;
    padRing.raycast = () => {};

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 80, 14),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.18 })
    );
    beam.position.y = padY + 40;
    beam.raycast = () => {};

    const chopper = buildChopper(0x22c55e, 1);
    chopper.position.set(0, padY + 1.2, 0);
    chopper.visible = false;

    group.add(midRing, victorMesh, mayaMesh, crown, spire, padRing, beam, chopper);

    Rig.pylons = [];
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5;
      const pMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 2.1, 12, 6),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x0284c7, emissiveIntensity: 0.7 })
      );
      pMesh.position.set(Math.cos(ang) * 24, padY + 5, Math.sin(ang) * 24);
      group.add(pMesh);
      Rig.pylons.push({ mesh: pMesh, alive: true, angle: ang });
    }

    Rig.guards = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const gMesh = buildHumanoid(0x1e293b, 0xef4444, 1);
      gMesh.position.set(Math.cos(ang) * 18, padY, Math.sin(ang) * 18);
      group.add(gMesh);
      Rig.guards.push({ mesh: gMesh, alive: true, angle: ang, radius: 18 });
    }

    Rig.drones = [];
    for (let i = 0; i < 6; i++) {
      const dMesh = buildDrone();
      const ang = (i / 6) * Math.PI * 2;
      dMesh.position.set(Math.cos(ang) * 44, padY + 14 + (i % 2) * 10, Math.sin(ang) * 44);
      group.add(dMesh);
      Rig.drones.push({ mesh: dMesh, alive: true, angle: ang, radius: 44, altitude: padY + 14 + (i % 2) * 10 });
    }

    Rig.searchlights = [];
    for (let i = 0; i < 4; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(7, 75, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.12, side: THREE.DoubleSide })
      );
      cone.position.set(0, padY + 30, 0);
      cone.rotation.z = 0.55;
      cone.rotation.y = (i / 4) * Math.PI * 2;
      cone.raycast = () => {};
      group.add(cone);
      Rig.searchlights.push(cone);
    }

    scene.add(group);

    const liftGroup = new THREE.Group();
    liftGroup.name = 'starlightExpressLift';
    liftGroup.position.set(cx + FINALE_CONFIG.liftOffsetX, 0, cz + FINALE_CONFIG.liftOffsetZ);

    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, padY + 2, 8),
      new THREE.MeshBasicMaterial({ color: 0x64748b })
    );
    cable.position.y = (padY + 2) * 0.5;
    cable.raycast = () => {};

    const car = new THREE.Group();
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.6, 7.8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0369a1, emissiveIntensity: 0.55 })
    );
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 5.4, 7.9),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
    );
    frame.position.y = 2.7;
    car.add(floor, frame);
    liftGroup.add(cable, car);
    scene.add(liftGroup);

    Rig.towerGroup = group;
    Rig.liftGroup = liftGroup;
    Rig.liftCar = car;
    Rig.midRing = midRing;
    Rig.victorMesh = victorMesh;
    Rig.victorAura = victorAura;
    Rig.mayaMesh = mayaMesh;
    Rig.padRing = padRing;
    Rig.beam = beam;
    Rig.chopper = chopper;
    Rig.rotors = [chopper.userData.rotor, Rig.escortChopper.userData.rotor].filter(Boolean);
  }

  function closePhoneModalIfOpen() {
    if (typeof GTA7.closePocketUi === 'function') GTA7.closePocketUi();
    const pocket = document.getElementById('pocket-gear-modal');
    if (pocket) pocket.style.display = 'none';
    const contacts = document.querySelector('[data-phone-contacts], #phone-contacts-modal, .phone-contacts-modal');
    if (contacts) {
      contacts.style.display = 'none';
      contacts.classList.add('hidden');
    }
    const p = GTA7.State && GTA7.State.player;
    if (p && (p.activeModal === 'pocket_gear' || p.activeModal === 'phone_contacts')) {
      p.activeModal = null;
    }
  }

  function clearWantedForFinale(S, p) {
    if (S) {
      S.wantedLevel = 0;
      S.wanted = 0;
      S.pendingDispatch = null;
      S.policeRadioMessage = null;
    }
    if (p) {
      p.wantedLevel = 0;
      p.wanted = 0;
      p.inCellSanctuary = false;
    }
  }

  function startFinale(coords = {}) {
    const S = GTA7.State;
    const p = S && S.player;
    if (typeof coords.x === 'number') state.extractX = coords.x;
    if (typeof coords.z === 'number') state.extractZ = coords.z;

    state.active = true;
    state.danteCalled = true;
    state.danteArrived = true;
    state.liftY = 0;
    state.liftTargetY = FINALE_CONFIG.midFloorY;
    state.liftState = 'ground';
    state.playerOnLift = false;
    state.victorHp = FINALE_CONFIG.victorMaxHp;
    state.victorDefeated = false;
    state.mayaSaved = false;
    state.pylonsRemaining = 4;
    state.guardsRemaining = 6;
    state.holdRemaining = FINALE_CONFIG.holdSeconds;
    state.phase = 'heli_escort';

    const anchor = (p && p.inVehicle) || p || { x: 630, z: -310 };
    state.heliX = (anchor.x || 630) + 18;
    state.heliZ = (anchor.z || -310) - 18;
    state.heliY = (anchor.y || 0) + 32;

    if (S && S.scene) {
      ensureTowerCitadel(S.scene);
      if (Rig.escortChopper) {
        Rig.escortChopper.visible = true;
        Rig.escortChopper.position.set(state.heliX, state.heliY, state.heliZ);
      }
      if (Rig.victorMesh) Rig.victorMesh.visible = true;
      if (Rig.mayaMesh) Rig.mayaMesh.visible = false;
      Rig.pylons.forEach((x) => {
        x.alive = true;
        x.mesh.visible = true;
      });
      Rig.guards.forEach((g) => {
        g.alive = true;
        g.mesh.visible = true;
      });
      Rig.drones.forEach((d) => {
        d.alive = true;
        d.mesh.visible = true;
      });
    }

    clearWantedForFinale(S, p);
    showBanner('🚁 Dante’s chopper is inbound — escorting your car to Starlight Plaza [M]!', '#38bdf8', 520);

    if (typeof GTA7.updateFourYearsLater === 'function') {
      GTA7.updateFourYearsLater();
    }
  }

  function callDanteFromPhone(coords = {}) {
    showBanner('📞 Ringing Dante...', '#facc15', 220);
    if (Rig.callTimer) clearTimeout(Rig.callTimer);
    Rig.callTimer = setTimeout(() => {
      Rig.callTimer = null;
      closePhoneModalIfOpen();
      startFinale(coords);
    }, 1100);
  }

  function rideLiftTo(targetY, label) {
    if (!state.active && !state.freeRoamUnlocked) return;
    const S = GTA7.State;
    const p = S && S.player;
    if (p && p.inVehicle) {
      const v = p.inVehicle;
      p.inVehicle = null;
      if (p.mesh) p.mesh.visible = true;
      v.aiState = 'parked';
      v.speed = 0;
    }
    state.liftTargetY = targetY;
    state.liftState = 'moving';
    state.playerOnLift = true;
    state.phase = 'lift_riding';
    showBanner(label || `🛗 EXPRESS LIFT → ${targetY}m...`, '#38bdf8', 320);
  }

  function damageVictor(amount = 90) {
    if (!state.active || state.victorDefeated) return false;
    state.victorHp = Math.max(0, state.victorHp - amount);
    if (state.victorHp > 0) {
      showBanner(`⚔️ VICTOR HIT! (${Math.ceil(state.victorHp)}/${FINALE_CONFIG.victorMaxHp} HP)`, '#f97316', 220);
      return true;
    }
    state.victorDefeated = true;
    state.phase = 'rescue_maya';
    if (Rig.victorMesh) Rig.victorMesh.visible = false;
    if (Rig.mayaMesh) Rig.mayaMesh.visible = true;
    savePersisted();
    showBanner('💥 VICTOR DEFEATED! Press [E] or [F] to rescue Maya.', '#4ade80', 460);
    return true;
  }

  function rescueMaya() {
    if (!state.victorDefeated || state.mayaSaved) return false;
    state.mayaSaved = true;
    state.phase = 'roof_siege';
    savePersisted();
    showBanner('💛 MAYA RESCUED! Ride the Express Lift to the Crown Helipad (154m).', '#facc15', 480);
    return true;
  }

  function breachNearestRoofDefense() {
    const alivePylon = Rig.pylons.find((x) => x.alive);
    if (alivePylon) {
      alivePylon.alive = false;
      alivePylon.mesh.visible = false;
      state.pylonsRemaining = Rig.pylons.filter((x) => x.alive).length;
      showBanner(`⚡ PYLON SHATTERED! (${state.pylonsRemaining} left)`, '#4ade80', 240);
      return true;
    }
    const aliveGuard = Rig.guards.find((g) => g.alive);
    if (aliveGuard) {
      aliveGuard.alive = false;
      aliveGuard.mesh.visible = false;
      state.guardsRemaining = Rig.guards.filter((g) => g.alive).length;
      Rig.drones.forEach((d, idx) => {
        if (d.alive && idx < 2) {
          d.alive = false;
          d.mesh.visible = false;
        }
      });
      showBanner(`🎯 GUARD DOWN! (${state.guardsRemaining} left)`, '#f97316', 240);
      return true;
    }
    return false;
  }

  function openExtractModal() {
    const S = GTA7.State;
    const p = S && S.player;
    if (p && p.activeModal === 'starlight_finale') return;
    const modal = ensureFinaleModal();
    const title = document.getElementById('starlight-finale-title');
    const summary = document.getElementById('starlight-finale-summary');
    const confirmBtn = document.getElementById('starlight-finale-confirm');

    if (title) title.textContent = '🚁 STARLIGHT TOWER • EXTRACTION';
    if (confirmBtn) confirmBtn.style.display = state.completed ? 'none' : 'inline-block';
    if (summary) {
      summary.innerHTML = `
        <div>Victor: <strong style="color:${state.victorDefeated ? '#4ade80' : '#f87171'};">${state.victorDefeated ? 'Defeated' : 'Active'}</strong> • Maya: <strong style="color:${state.mayaSaved ? '#4ade80' : '#facc15'};">${state.mayaSaved ? 'Rescued' : 'Atrium'}</strong></div>
        <div style="margin-top:6px;">Roof Pylons Left: <strong>${state.pylonsRemaining}</strong> • Guards Left: <strong>${state.guardsRemaining}</strong></div>
        <div style="margin-top:6px;color:#94a3b8;">Completing extraction keeps you in free roam for future side missions.</div>
      `;
    }

    if (p) p.activeModal = 'starlight_finale';
    modal.style.display = 'flex';
  }

  function completeFinale() {
    const S = GTA7.State;
    const p = S && S.player;
    state.completed = true;
    state.freeRoamUnlocked = true;
    state.mayaSaved = true;
    state.phase = 'epilogue';
    savePersisted();

    if (p) {
      p.money = (p.money || 0) + 50000;
      p.debtToVinny = 0;
      p.inCellSanctuary = false;
    }
    if (S && S.royalMirageCasino) S.royalMirageCasino.debtAmount = 0;
    clearWantedForFinale(S, p);
    showBanner('✨ FINALE COMPLETE! Free roam active — side missions ready.', '#4ade80', 540);

    if (typeof GTA7.saveCheckpoint === 'function') {
      GTA7.saveCheckpoint('Starlight Finale Complete');
    }
  }

  function stopFinale() {
    if (Rig.callTimer) {
      clearTimeout(Rig.callTimer);
      Rig.callTimer = null;
    }
    state.active = false;
    state.playerOnLift = false;
    state.phase = state.completed ? 'free_roam' : 'idle';
    if (Rig.hudEl) Rig.hudEl.style.display = 'none';
    if (Rig.chopper) Rig.chopper.visible = false;
    if (Rig.escortChopper) Rig.escortChopper.visible = false;
    if (Rig.bannerEl) Rig.bannerEl.style.display = 'none';
    if (Rig.modalEl) Rig.modalEl.style.display = 'none';
    const p = GTA7.State && GTA7.State.player;
    if (p && p.activeModal === 'starlight_finale') p.activeModal = null;
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;
    if (!state.active && !state.freeRoamUnlocked) return;

    const now = performance.now();
    const dt = Rig.lastFrameMs ? Math.min(0.1, (now - Rig.lastFrameMs) / 1000) : 0.016;
    Rig.lastFrameMs = now;
    Rig.clock += dt;

    if (S.scene) {
      ensureTowerCitadel(S.scene);

      if (Rig.escortChopper && state.danteArrived) {
        const anchor = p.inVehicle || p;
        const desiredX = (anchor.x || 0) + Math.cos(Rig.clock * 0.7) * 16;
        const desiredZ = (anchor.z || 0) + Math.sin(Rig.clock * 0.7) * 16;
        const desiredY = (anchor.y || 0) + 26 + Math.sin(Rig.clock * 2.2) * 1.4;
        state.heliX += (desiredX - state.heliX) * Math.min(1, dt * 2.4);
        state.heliZ += (desiredZ - state.heliZ) * Math.min(1, dt * 2.4);
        state.heliY += (desiredY - state.heliY) * Math.min(1, dt * 2.4);
        Rig.escortChopper.visible = true;
        Rig.escortChopper.position.set(state.heliX, state.heliY, state.heliZ);
        Rig.escortChopper.rotation.y = Math.atan2((anchor.x || 0) - state.heliX, (anchor.z || 0) - state.heliZ);
      }

      if (state.liftState === 'moving') {
        const diff = state.liftTargetY - state.liftY;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 32);
        state.liftY += step;
        if (Math.abs(state.liftTargetY - state.liftY) < 0.25) {
          state.liftY = state.liftTargetY;
          state.playerOnLift = false;
          if (state.liftY <= 0.5) state.liftState = 'ground';
          else if (Math.abs(state.liftY - FINALE_CONFIG.midFloorY) < 2) {
            state.liftState = 'mid';
            state.phase = state.victorDefeated ? 'rescue_maya' : 'victor_boss';
          } else {
            state.liftState = 'roof';
            state.phase = 'roof_siege';
          }
        }
      }

      if (Rig.liftCar) Rig.liftCar.position.y = state.liftY;
      if (state.playerOnLift) {
        p.x = state.extractX + FINALE_CONFIG.liftOffsetX;
        p.z = state.extractZ + FINALE_CONFIG.liftOffsetZ;
        p.y = state.liftY + 0.8;
        if (p.mesh) p.mesh.position.set(p.x, p.y, p.z);
      }

      if (Rig.victorMesh && !state.victorDefeated) {
        Rig.victorMesh.rotation.y += dt * 1.1;
      }
      Rig.pylons.forEach((py, i) => {
        if (py.alive) py.mesh.position.y = FINALE_CONFIG.crownPadY + 5 + Math.sin(Rig.clock * 2.5 + i) * 0.6;
      });
      Rig.guards.forEach((g) => {
        if (!g.alive) return;
        g.angle += dt * 0.35;
        g.mesh.position.x = Math.cos(g.angle) * g.radius;
        g.mesh.position.z = Math.sin(g.angle) * g.radius;
      });
      Rig.drones.forEach((d, i) => {
        if (!d.alive) return;
        d.angle += dt * (0.7 + i * 0.05);
        d.mesh.position.x = Math.cos(d.angle) * d.radius;
        d.mesh.position.z = Math.sin(d.angle) * d.radius;
        d.mesh.position.y = d.altitude + Math.sin(Rig.clock * 3 + i) * 2.2;
      });
      Rig.searchlights.forEach((cone, i) => {
        cone.rotation.y += dt * (i % 2 === 0 ? 0.55 : -0.45);
      });
      if (Rig.chopper) {
        Rig.chopper.visible = state.active || state.completed;
        Rig.chopper.position.y = Math.sin(Rig.clock * 1.5) * 0.3;
      }
      Rig.rotors.forEach((r) => {
        r.rotation.y += dt * 36;
      });
    }

    if (state.bannerTimer > 0) {
      state.bannerTimer -= 1;
      if (state.bannerTimer === 0 && Rig.bannerEl) Rig.bannerEl.style.display = 'none';
    }

    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const py = p.y || 0;
    const nearMid =
      Math.abs(py - FINALE_CONFIG.midFloorY) < 14 &&
      Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ) < 35;
    const nearRoof = py >= FINALE_CONFIG.roofDeckY - 8;
    const liftDist = Math.hypot(
      (px || 0) - (state.extractX + FINALE_CONFIG.liftOffsetX),
      (pz || 0) - (state.extractZ + FINALE_CONFIG.liftOffsetZ)
    );
    const padDist = Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ);

    syncBossHud(nearMid);

    if (nearRoof && padDist <= FINALE_CONFIG.extractRadius && !state.completed && !p.activeModal) {
      state.holdRemaining = Math.max(0, state.holdRemaining - dt);
      if (state.holdRemaining <= 0) openExtractModal();
    }

    const promptEl = document.getElementById('prompt-banner');
    if (promptEl && !p.activeModal) {
      if (liftDist <= FINALE_CONFIG.liftCallRadius) {
        promptEl.textContent = 'Press [E]: Express Lift (Ground ↔ Atrium 70m ↔ Crown 154m)';
        promptEl.classList.remove('hidden');
      } else if (nearMid && !state.victorDefeated) {
        promptEl.textContent = 'Press [F]: Strike Victor in the Atrium';
        promptEl.classList.remove('hidden');
      } else if (nearMid && state.victorDefeated && !state.mayaSaved) {
        promptEl.textContent = 'Press [E] or [F]: Rescue Maya';
        promptEl.classList.remove('hidden');
      } else if (nearRoof && (state.pylonsRemaining > 0 || state.guardsRemaining > 0)) {
        promptEl.textContent = `Press [F]: Breach Crown Defenses (${state.pylonsRemaining + state.guardsRemaining} left)`;
        promptEl.classList.remove('hidden');
      } else if (nearRoof && padDist <= FINALE_CONFIG.extractRadius && !state.completed) {
        promptEl.textContent = `HOLDING LZ: ${state.holdRemaining.toFixed(1)}s (or Press [E] to board)`;
        promptEl.classList.remove('hidden');
      }
    }

    if (!Rig.inputBound) {
      Rig.inputBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.key !== 'f' && e.key !== 'F') return;
        const curP = GTA7.State && GTA7.State.player;
        if (!curP || curP.activeModal) return;
        const cx = curP.inVehicle ? curP.inVehicle.x : curP.x;
        const cz = curP.inVehicle ? curP.inVehicle.z : curP.z;
        const cy = curP.y || 0;
        const curMid =
          Math.abs(cy - FINALE_CONFIG.midFloorY) < 14 &&
          Math.hypot((cx || 0) - state.extractX, (cz || 0) - state.extractZ) < 35;
        const curRoof = cy >= FINALE_CONFIG.roofDeckY - 8;

        if (curMid && !state.victorDefeated) damageVictor(95);
        else if (curMid && state.victorDefeated && !state.mayaSaved) rescueMaya();
        else if (curRoof) breachNearestRoofDefense();
      });
    }
  }

  loadPersisted();

  GTA7.StarlightFinale = {
    state,
    sideMissions: [],
    start: startFinale,
    startHeliExtract: startFinale,
    callDanteFromPhone,
    rideLiftTo,
    damageVictor,
    rescueMaya,
    breachNearestRoofDefense,
    openExtractModal,
    complete: completeFinale,
    stop: stopFinale,
    tick,
    update: tick
  };

  if (typeof GTA7.handleInteract === 'function' && !GTA7._starlightFinaleInteractWrapped) {
    GTA7._starlightFinaleInteractWrapped = true;
    const orig = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (!p || p.activeModal) return orig.apply(this, arguments);
      if (!state.active && !state.freeRoamUnlocked) return orig.apply(this, arguments);

      const px = p.inVehicle ? p.inVehicle.x : p.x;
      const pz = p.inVehicle ? p.inVehicle.z : p.z;
      const py = p.y || 0;
      const liftDist = Math.hypot(
        (px || 0) - (state.extractX + FINALE_CONFIG.liftOffsetX),
        (pz || 0) - (state.extractZ + FINALE_CONFIG.liftOffsetZ)
      );
      const padDist = Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ);

      if (liftDist <= FINALE_CONFIG.liftCallRadius) {
        if (py < 20) rideLiftTo(FINALE_CONFIG.midFloorY, '🛗 LIFT → ATRIUM (70m)');
        else if (py < FINALE_CONFIG.roofDeckY - 12) rideLiftTo(FINALE_CONFIG.crownPadY, '🛗 LIFT → CROWN (154m)');
        else rideLiftTo(0, '🛗 LIFT → GROUND (0m)');
        return;
      }

      if (Math.abs(py - FINALE_CONFIG.midFloorY) < 14 && state.victorDefeated && !state.mayaSaved) {
        rescueMaya();
        return;
      }

      if (py >= FINALE_CONFIG.roofDeckY - 8 && padDist <= FINALE_CONFIG.extractRadius) {
        openExtractModal();
        return;
      }

      return orig.apply(this, arguments);
    };
  }
})();
