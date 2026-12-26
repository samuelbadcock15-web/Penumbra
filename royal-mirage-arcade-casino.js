window.GTA7 = window.GTA7 || {};

(function () {
  const ROYAL_MIRAGE_CASINO = {
    name: 'THE ROYAL MIRAGE CASINO (BASEMENT PARLORS)',
    x: -1425,
    z: -312,
    radius: 24,
    pickupRadius: 7.5,
    marker: 'M'
  };
  const PRISON_FALLBACK = {
    name: 'TARTARUS SUPERMAX (AIRBASE MILITARY BUILDING)',
    x: 920,
    z: -640,
    gateOffsetZ: 97
  };
  const MACHINE_ACCESS_RADIUS = 8.5;
  const MODAL_REOPEN_COOLDOWN_MS = 1800;
  const BASEMENT_SLOTS_URL = 'royal-mirage-basement-slots.html';
  const STORAGE_KEY = 'gta7_royal_mirage_machines_v1';
  const SPIN_COST = 12; // £12 per spin
  const MAX_WIN = 10;   // £10 max win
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

  function getBridge() {
    return window.RoyalMiragePinSlotsBridge || (window.GTA7 && window.GTA7.pinSlotsBridge) || null;
  }

  const Story = {
    wokeUpAlone: false,
    arrivedAtCasino: false,
    pickupCollected: false,
    floatingPickupGroup: null,
    crowdSpawned: false,
    prevInVehicle: null,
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
    vinnyScriptRequested: false,
    hudBridgeEl: null,
    clockPhase: 0,
    lastCloseAt: 0,
    callingVinnyTimer: null,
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

  function getCooldownDeadline() {
    const vpState = GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state;
    const vpClose = (vpState && vpState.lastCloseAt) || 0;
    const vpSuppress = (vpState && vpState.suppressAutoOpenUntil) || 0;
    return Math.max(Story.lastCloseAt + MODAL_REOPEN_COOLDOWN_MS, vpClose + MODAL_REOPEN_COOLDOWN_MS, vpSuppress);
  }

  function isInModalCooldown() {
    return performance.now() < getCooldownDeadline();
  }

  function isVinnyEnRouteOrPrisonPhase(S) {
    const vp = GTA7.VinnyPrisonMission;
    const phase = vp && vp.state && vp.state.phase;
    if (
      (vp && vp.state && vp.state.vinnyCalled) ||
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
    if (isVinnyEnRouteOrPrisonPhase(S)) {
      const vp = GTA7.VinnyPrisonMission;
      if (vp && typeof vp.getPrisonGateCoords === 'function') {
        return vp.getPrisonGateCoords();
      }
      const wp = S && S.waypoint;
      if (wp && typeof wp.x === 'number' && typeof wp.z === 'number') {
        return { x: wp.x, z: wp.z, name: wp.label || PRISON_FALLBACK.name };
      }
      return {
        x: PRISON_FALLBACK.x,
        z: PRISON_FALLBACK.z + PRISON_FALLBACK.gateOffsetZ,
        name: PRISON_FALLBACK.name
      };
    }
    return { x: ROYAL_MIRAGE_CASINO.x, z: ROYAL_MIRAGE_CASINO.z, name: ROYAL_MIRAGE_CASINO.name };
  }

  function isWithinMachineDistance(S, p) {
    if (!p) return false;
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;

    const list = window.GTA7 && window.GTA7._pinSlotMeshes;
    if (Array.isArray(list) && list.length) {
      for (const entry of list) {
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
    }

    if (S && S.scene && typeof S.scene.traverse === 'function' && window.THREE) {
      let foundMachine = false;
      let nearMachine = false;
      const wp = new THREE.Vector3();
      S.scene.traverse((obj) => {
        if (nearMachine || !obj) return;
        const ud = obj.userData || {};
        const n = String(obj.name || '').toLowerCase();
        if (
          typeof ud.slotNumber === 'number' ||
          typeof ud.slotId === 'number' ||
          n.includes('slotmachine') ||
          n.includes('pinslot')
        ) {
          foundMachine = true;
          obj.getWorldPosition(wp);
          if (Math.hypot((px || 0) - wp.x, (pz || 0) - wp.z) <= MACHINE_ACCESS_RADIUS) {
            nearMachine = true;
          }
        }
      });
      if (foundMachine) return nearMachine;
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
    if (!scene || typeof scene.traverse !== 'function') return;
    scene.traverse((obj) => {
      if (!obj || obj === Story.floatingPickupGroup) return;
      const n = String(obj.name || '').toLowerCase();
      const ud = obj.userData || {};
      if (ud.isOutsideMarkerPickup) return;
      const isPickupProp =
        n.includes('casinophone') ||
        n.includes('casinowallet') ||
        n.includes('phone_pickup') ||
        n.includes('wallet_pickup') ||
        n.includes('phoneprop') ||
        n.includes('walletprop') ||
        ud.pickupType === 'phone' ||
        ud.pickupType === 'wallet' ||
        ud.isCasinoPickup === true;
      if (isPickupProp) obj.visible = false;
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
        new THREE.RingGeometry(1.5, 2.0, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = -1.45;
      glowRing.raycast = () => {};

      group.add(phone, wallet, glowRing);
      scene.add(group);
      Story.floatingPickupGroup = group;
    }

    const shouldShow = !Story.pickupCollected && !isVinnyEnRouteOrPrisonPhase(GTA7.State);
    Story.floatingPickupGroup.visible = shouldShow;
    if (shouldShow) {
      Story.floatingPickupGroup.rotation.y += 0.025;
      Story.floatingPickupGroup.position.y = 1.9 + Math.sin(Story.clockPhase * 2) * 0.32;
    }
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
      document.querySelectorAll(sel).forEach((el) => {
        el.style.display = 'none';
        el.classList.add('hidden');
      });
    });
  }

  function ensureBackPocketGear(S, p) {
    if (!window.THREE || !p) return null;
    const playerMesh = findPlayerMesh(S, p);
    if (!playerMesh) return null;

    const existingRigs = playerMesh.children.filter((c) => c && c.name === 'backPocketGearRig');
    if (existingRigs.length > 1) {
      existingRigs.slice(1).forEach((dup) => playerMesh.remove(dup));
    }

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
    if (isInModalCooldown()) return;

    const S = GTA7.State;
    const p = S && S.player;
    const vp = GTA7.VinnyPrisonMission;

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
          if (GTA7.VinnyPrisonMission && typeof GTA7.VinnyPrisonMission.callVinny === 'function') {
            GTA7.VinnyPrisonMission.callVinny();
          }
          showStoryBanner('Vinny is coming out of the casino!', false, '#4ade80');
          closePocketUi();
        }, 1400);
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
    if (isInModalCooldown()) return;

    const S = GTA7.State;
    const p = S && S.player;
    suppressLegacySlotScreen();
    hideTopPocketBadges();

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
      if (!p || !cam || p.activeModal === 'pocket_gear' || p.activeModal === 'royal_mirage_slots') return;

      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, cam);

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

      if (S && S.scene) {
        const sceneHits = raycaster.intersectObjects(S.scene.children, true);
        for (const hit of sceneHits) {
          const slotNum = findSlotNumber(hit.object);
          if (slotNum) {
            if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
            spinSlotMachine(S, p, slotNum);
            return;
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
    hideTopPocketBadges();
    if (!el) return;
    if (!Story.wokeUpAlone) {
      el.style.display = 'none';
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
    const stageTag = isVinnyEnRouteOrPrisonPhase(S) ? 'PRISON [M]' : 'CASINO [M]';
    el.textContent = `${stageTag} ${dist}m • DEBT £${Math.round(debt).toLocaleString()} • ${pinTag}`;
    el.style.display = 'block';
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
    for (const list of [S.pedestrians, S.cops]) {
      if (!Array.isArray(list)) continue;
      for (const ped of list) {
        if (ped && (ped.isMarcus || ped.name === 'Marcus' || ped.id === 'marcus')) {
          ped.state = 'faded';
          if (ped.mesh) ped.mesh.visible = false;
        }
      }
    }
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
    const markerEl =
      document.getElementById('mission-marker') ||
      document.getElementById('m-marker') ||
      document.querySelector('[data-mission-marker]');
    if (markerEl) markerEl.textContent = `M: ${label}`;
  }

  function syncBeaconPosition(scene, S) {
    if (!Story.casinoBeacon && scene && window.THREE) {
      const beaconGroup = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.5, 6.2, 32),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      ring.raycast = () => {};

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 38, 16),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.32 })
      );
      pillar.position.y = 19;
      pillar.raycast = () => {};

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(7.2, 8.1, 32),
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
    clearMarcusCompanion(S);
    if (resetWanted) {
      clearOldBodiesOnTimeskip(S);
      clearWantedLevel(S, p);
    }

    const currentDebt =
      p && typeof p.debtToVinny === 'number'
        ? p.debtToVinny
        : S.royalMirageCasino && typeof S.royalMirageCasino.debtAmount === 'number'
          ? S.royalMirageCasino.debtAmount
          : 85000;

    if (isVinnyEnRouteOrPrisonPhase(S)) {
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
    if (!scene) return;
    if (Story.crowdSpawned && Story.crowdMeshes.some((c) => c && c.mesh && c.mesh.parent === scene)) return;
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
      Story.crowdMeshes.push({ mesh: m, baseX, baseY, baseZ, phase: idx * 0.9, radius: 0.95, hp: 100, alive: true });
    });
  }

  function updateCrowdCheers() {
    for (const c of Story.crowdMeshes) {
      if (!c || !c.mesh || !c.alive) continue;
      c.phase += 0.28;
      c.mesh.position.set(c.baseX, c.baseY + Math.abs(Math.sin(c.phase)) * 0.35, c.baseZ);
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
    const vpState = GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state;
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
    bindPocketRaycast();

    if (Story.bannerTimer > 0) {
      Story.bannerTimer--;
      if (Story.bannerTimer === 0 && Story.bannerEl) Story.bannerEl.style.display = 'none';
    }

    // Drive or walk into the [M] pickup zone to collect floating phone & wallet
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const distToMarker = Math.hypot((px || 0) - ROYAL_MIRAGE_CASINO.x, (pz || 0) - ROYAL_MIRAGE_CASINO.z);
    if (!Story.pickupCollected && !isVinnyEnRouteOrPrisonPhase(S) && distToMarker < ROYAL_MIRAGE_CASINO.pickupRadius) {
      Story.arrivedAtCasino = true;
      grantCasinoPocketGear(S, p, true);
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
    if (banner && !p.activeModal && !p.isFreefalling && isNearRoyalMirageBasement(p)) {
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
    removeInteriorCasinoPickups(S && S.scene);
    ensureBackPocketGear(S, p);
    bindPocketRaycast();
    hideTopPocketBadges();
  };

  if (typeof GTA7.handleInteract === 'function') {
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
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
