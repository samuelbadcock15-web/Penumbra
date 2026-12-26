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
    crowdSpawned: false,
    prevInVehicle: null,
    crowdMeshes: [],
    casinoBeacon: null,
    beaconRing: null,
    beaconPillar: null,
    pickupGroup: null,
    pocketRig: null,
    bannerEl: null,
    bannerTimer: 0,
    basementModalEl: null,
    pocketUiEl: null,
    escBound: false,
    messageBound: false,
    pointerBound: false,
    hudBridgeEl: null,
    clockPhase: 0,
    machines: loadPersistedMachines(),
    spinAnimBySlot: {},
    phoneFlow: {
      step: 'id', // 'id' | 'selfie' | 'pin' | 'remote'
      selfieLeft: false,
      selfieRight: false,
      idVerified: false,
      issuedPin: null,
      selectedSlot: 2,
      unlockedSlot: null,
      matPaused: false,
      secondsRemaining: 0,
      credits: 0,
      lastAction: 'Ready for registration'
    }
  };

  function getMachineState(slotNum) {
    const key = String(slotNum);
    if (!Story.machines[key]) {
      Story.machines[key] = {
        unlocked: false,
        armed: false,
        spins: 0,
        net: 0,
        lastWin: 0
      };
    }
    return Story.machines[key];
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

      if (typeof bridge.syncAll3DCabinets === 'function') {
        bridge.syncAll3DCabinets();
      }
    }

    if (window.GTA7 && window.GTA7.PinSlots) {
      const sess = window.GTA7.PinSlots.session;
      if (sess && typeof opts.unlocked === 'boolean' && opts.unlocked) {
        sess.activeSlot = num;
        sess.pinBoundSlot = num;
        sess.secondsLeft = Math.max(sess.secondsLeft || 0, 30 * 60);
      }
      if (typeof window.GTA7.PinSlots.syncVisuals === 'function') {
        window.GTA7.PinSlots.syncVisuals();
      }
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

    syncMachineVisualToBridge(num, {
      unlocked: true,
      spinning: true,
      reelIndices: indices,
      lastWin: winAmount
    });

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
    const selectors = [
      '#pin-slot-modal',
      '#pin-slot-overlay',
      '[data-pin-slot-modal]',
      '.pin-slot-modal'
    ];
    selectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        el.style.display = 'none';
        el.classList.add('hidden');
      });
    });
  }

  window.GTA7.openPinSlotOverlay = function () {
    suppressLegacySlotScreen();
    openPocketUi('phone');
  };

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
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.25,
          metalness: 0.65
        })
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
        new THREE.MeshStandardMaterial({
          color: 0x451a03,
          roughness: 0.78,
          metalness: 0.08
        })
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
          <strong id="pocket-gear-title" style="font-size:14px;color:#38bdf8;">BACK POCKET</strong>
          <button id="pocket-gear-close" type="button" style="background:#1e293b;border:1px solid #475569;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <div id="pocket-gear-body"></div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) closePocketUi();
    });
    document.getElementById('pocket-gear-close').addEventListener('click', closePocketUi);
    Story.pocketUiEl = wrap;
    return wrap;
  }

  function closePocketUi() {
    if (Story.pocketUiEl) Story.pocketUiEl.style.display = 'none';
    const p = GTA7.State && GTA7.State.player;
    if (p && p.activeModal === 'pocket_gear') p.activeModal = null;
  }

  function renderWalletView(p) {
    const cash = Math.round(p && typeof p.money === 'number' ? p.money : 25000);
    const card = (p && p.casinoBankCard) || 'Barclays •••• 4829';
    return `
      <div style="background:#120b05;border:1px solid #b45309;border-radius:12px;padding:14px;margin-bottom:10px;">
        <div style="font-size:11px;color:#fbbf24;font-weight:800;margin-bottom:8px;">VIEW-ONLY BACK-POCKET WALLET</div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(251,191,36,0.2);">
          <span style="color:#cbd5e1;font-size:12px;">CASH</span>
          <strong style="color:#4ade80;font-size:16px;">£${cash.toLocaleString()}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;">
          <span style="color:#cbd5e1;font-size:12px;">CARD</span>
          <strong style="color:#fef08a;font-size:13px;">${card}</strong>
        </div>
      </div>
      <div style="font-size:11px;color:#94a3b8;text-align:center;">Wallet is read-only. Tap your back-pocket Phone to register &amp; get your PIN.</div>
    `;
  }

  function renderMachinePinView(p, slotNum) {
    const m = getMachineState(slotNum);
    const suggestedPin = Story.phoneFlow.issuedPin || '';
    const cash = Math.round(p && typeof p.money === 'number' ? p.money : 25000);
    return `
      <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">MACHINE #0${slotNum} • PIN GATE (£${SPIN_COST}/SPIN • £${MAX_WIN} MAX WIN)</div>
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

  function renderPhoneView(p) {
    const f = Story.phoneFlow;
    const card = (p && p.casinoBankCard) || 'Barclays •••• 4829';

    if (f.step === 'id') {
      return `
        <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">STEP 1/3 • MEMBER REGISTRATION</div>
        <div style="background:#070d19;border:1px solid #334155;border-radius:10px;padding:10px;font-size:12px;line-height:1.6;margin-bottom:10px;">
          <div><strong>Name:</strong> ${PREFILLED_MEMBER.name}</div>
          <div><strong>DOB:</strong> ${PREFILLED_MEMBER.dob}</div>
          <div><strong>Mobile:</strong> ${PREFILLED_MEMBER.phone}</div>
          <div><strong>Address:</strong> ${PREFILLED_MEMBER.address}</div>
          <div><strong>Linked Card:</strong> ${card}</div>
        </div>
        <button id="pf-verify-id" type="button" style="width:100%;padding:10px;border-radius:10px;border:none;background:#38bdf8;color:#04151c;font-weight:900;cursor:pointer;">Confirm ID &amp; Start Selfie Check →</button>
      `;
    }

    if (f.step === 'selfie') {
      return `
        <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">STEP 2/3 • LIVENESS SELFIE</div>
        <div style="background:#070d19;border:1px solid #334155;border-radius:10px;padding:10px;font-size:12px;margin-bottom:10px;">
          <div>Left Pose: <strong style="color:${f.selfieLeft ? '#4ade80' : '#facc15'}">${f.selfieLeft ? 'CAPTURED' : 'PENDING'}</strong></div>
          <div>Right Pose: <strong style="color:${f.selfieRight ? '#4ade80' : '#facc15'}">${f.selfieRight ? 'CAPTURED' : 'PENDING'}</strong></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <button id="pf-snap-left" type="button" style="padding:9px;border-radius:8px;border:1px solid #38bdf8;background:#0f172a;color:#e0f2fe;font-weight:800;cursor:pointer;">Snap Left</button>
          <button id="pf-snap-right" type="button" style="padding:9px;border-radius:8px;border:1px solid #38bdf8;background:#0f172a;color:#e0f2fe;font-weight:800;cursor:pointer;">Snap Right</button>
        </div>
        <button id="pf-issue-pin" type="button" ${f.selfieLeft && f.selfieRight ? '' : 'disabled'} style="width:100%;padding:10px;border-radius:10px;border:none;background:${f.selfieLeft && f.selfieRight ? '#10b981' : '#334155'};color:#04151c;font-weight:900;cursor:pointer;">Issue Single-Use 4-Digit PIN →</button>
      `;
    }

    return `
      <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">REGISTRATION COMPLETE • PIN ISSUED</div>
      <div style="background:#070d19;border:2px solid #10b981;border-radius:12px;padding:12px;text-align:center;margin-bottom:10px;">
        <div style="font-size:11px;color:#6ee7b7;">SINGLE-USE SESSION PIN</div>
        <div style="font-size:28px;font-weight:900;letter-spacing:0.24em;color:#f8fafc;">${f.issuedPin}</div>
      </div>
      <div style="font-size:12px;color:#cbd5e1;text-align:center;">Tap any 3D slot machine to spin immediately.</div>
    `;
  }

  function openPocketUi(mode, slotNum = null) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!hasPocketGear(p)) {
      grantCasinoPocketGear(S, p);
    }
    suppressLegacySlotScreen();
    hideTopPocketBadges();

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
      titleEl.textContent = `🎰 SLOT MACHINE #0${n}`;
      bodyEl.innerHTML = renderMachinePinView(p, n);
      bindMachinePinHandlers(S, p, n);
    } else {
      titleEl.textContent = '📱 BACK-POCKET PHONE • REGISTRATION';
      bodyEl.innerHTML = renderPhoneView(p);
      bindPhoneHandlers(S, p);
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
    const num = Number(slotNum) || 2;
    const m = getMachineState(num);
    Story.phoneFlow.selectedSlot = num;

    // Auto-unlock & arm on tap once a PIN has been issued so clicking a cabinet spins directly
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

  function bindPhoneHandlers(S, p) {
    const f = Story.phoneFlow;
    const verifyBtn = document.getElementById('pf-verify-id');
    if (verifyBtn) {
      verifyBtn.onclick = () => {
        f.idVerified = true;
        f.step = 'selfie';
        openPocketUi('phone');
      };
    }
    const leftBtn = document.getElementById('pf-snap-left');
    if (leftBtn) {
      leftBtn.onclick = () => {
        f.selfieLeft = true;
        openPocketUi('phone');
      };
    }
    const rightBtn = document.getElementById('pf-snap-right');
    if (rightBtn) {
      rightBtn.onclick = () => {
        f.selfieRight = true;
        openPocketUi('phone');
      };
    }
    const issueBtn = document.getElementById('pf-issue-pin');
    if (issueBtn) {
      issueBtn.onclick = () => {
        if (!(f.selfieLeft && f.selfieRight)) return;
        f.issuedPin = String(Math.floor(1000 + Math.random() * 9000));
        f.step = 'pin';
        if (GTA7.PinSlots && GTA7.PinSlots.session) {
          GTA7.PinSlots.session.pinCode = f.issuedPin;
        }
        const bridge = getBridge();
        if (bridge && typeof bridge.issueFreshPinSession === 'function') {
          bridge.issueFreshPinSession(f.issuedPin);
        }
        syncStoryHudBridge(S, p);
        openPocketUi('phone');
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

      const rig = Story.pocketRig && Story.pocketRig.group;
      if (rig && hasPocketGear(p)) {
        const pocketHits = raycaster.intersectObjects(rig.children, true);
        if (pocketHits.length) {
          const target = pocketHits[0].object && pocketHits[0].object.userData && pocketHits[0].object.userData.pocketTarget;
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
    });
  }

  function ensureCasinoPickupProps(scene, p) {
    if (!scene || !window.THREE) return;
    if (!Story.pickupGroup) {
      const grp = new THREE.Group();

      const phoneProp = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.08, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.45 })
      );
      phoneProp.position.set(-0.9, 1.15, 0);
      phoneProp.name = 'casinoPhoneProp';

      const walletProp = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.14, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x78350f, emissive: 0xfacc15, emissiveIntensity: 0.22 })
      );
      walletProp.position.set(0.9, 1.15, 0);
      walletProp.name = 'casinoWalletProp';

      grp.add(phoneProp, walletProp);
      grp.position.set(ROYAL_MIRAGE_CASINO.x, 0, ROYAL_MIRAGE_CASINO.z + 5.5);
      scene.add(grp);
      Story.pickupGroup = { group: grp, phoneProp, walletProp };
    }

    const showProps = !(p && hasPocketGear(p));
    Story.pickupGroup.group.visible = showProps;
    if (showProps && p) {
      Story.pickupGroup.phoneProp.visible = !p.hasCasinoPhone;
      Story.pickupGroup.walletProp.visible = !p.hasCasinoWallet;
      Story.pickupGroup.phoneProp.rotation.y += 0.025;
      Story.pickupGroup.walletProp.rotation.y -= 0.02;
    }
  }

  function grantCasinoPocketGear(S, p) {
    if (!p) return false;
    const hadBoth = hasPocketGear(p);
    p.hasCasinoPhone = true;
    p.hasCasinoWallet = true;
    if (!p.casinoPhoneNumber) p.casinoPhoneNumber = PREFILLED_MEMBER.phone;
    if (!p.casinoBankCard) p.casinoBankCard = 'Barclays •••• 4829';

    ensureBackPocketGear(S, p);
    bindPocketRaycast();
    hideTopPocketBadges();
    ensureCasinoPickupProps(S && S.scene, p);

    if (!hadBoth) {
      showStoryBanner(
        'Phone & Wallet tucked into your back pockets! Tap your phone to register.',
        true,
        '#4ade80'
      );
    }
    return true;
  }

  function isNearCasinoPickup(p) {
    if (!p || p.inVehicle || p.isFreefalling || hasPocketGear(p)) return false;
    const px = ROYAL_MIRAGE_CASINO.x;
    const pz = ROYAL_MIRAGE_CASINO.z + 5.5;
    return Math.hypot((p.x || 0) - px, (p.z || 0) - pz) < ROYAL_MIRAGE_CASINO.pickupRadius;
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
    const dist = p
      ? Math.round(Math.hypot((p.x || 0) - ROYAL_MIRAGE_CASINO.x, (p.z || 0) - ROYAL_MIRAGE_CASINO.z))
      : 0;
    const pinTag = Story.phoneFlow.issuedPin ? `PIN:${Story.phoneFlow.issuedPin}` : 'NO PIN';
    el.textContent = `VINNY DEBT: £${Math.round(debt).toLocaleString()} • [M] ${dist}m • ${pinTag}`;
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
      id: 'four_years_later',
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

  function syncBeaconPosition(scene) {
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
    if (Story.casinoBeacon) {
      Story.casinoBeacon.position.set(ROYAL_MIRAGE_CASINO.x, 0, ROYAL_MIRAGE_CASINO.z);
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

    S.currentMission = 'four_years_later_royal_mirage';
    S.missionName = 'FOUR YEARS LATER — THE ROYAL MIRAGE';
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
    S.fourYearsLaterStory = {
      yearsLater: 4,
      wokeUpAlone: true,
      heroStatus: 'City Hero',
      injury: 'Shattered knee from Starlight Plaza blast',
      role: 'Quiet desk role (chronic pain & missing street adrenaline)',
      addiction: 'Underground high-stakes poker & off-track markers',
      loanShark: 'Vinny "The Clock" Moretti',
      debt: currentDebt,
      hoursLeft: 48,
      lostItem: 'Silver LSPD Lucky Chip',
      mayaMovedToSeparateApartment: true
    };

    if (p) {
      p.kneeInjured = true;
      p.deskRole = true;
      if (typeof p.debtToVinny !== 'number') p.debtToVinny = currentDebt;
      p.vinnyDeadlineHours = 48;
      p.hasSilverLuckyChip = false;
    }

    if (typeof GTA7.setRoyalMirageCasinoCenter === 'function') {
      GTA7.setRoyalMirageCasinoCenter(ROYAL_MIRAGE_CASINO.x, ROYAL_MIRAGE_CASINO.z);
    }

    setMarkerTarget(
      S,
      p,
      ROYAL_MIRAGE_CASINO.x,
      ROYAL_MIRAGE_CASINO.z,
      ROYAL_MIRAGE_CASINO.name,
      Story.arrivedAtCasino ? 'enter_royal_mirage_casino' : 'drive_to_royal_mirage_casino'
    );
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
      m.userData = m.userData || {};
      m.userData.crowdIndex = idx;
      m.traverse((child) => {
        child.userData = child.userData || {};
        child.userData.crowdIndex = idx;
      });
      scene.add(m);
      Story.crowdMeshes.push({ mesh: m, baseX, baseY, baseZ, phase: idx * 0.9, radius: 0.95, hp: 100, alive: true });
    });
  }

  function escalateCrowdHeat(S, p, lethal) {
    if (!S || !p) return;
    if (typeof GTA7.reportCrimeAt === 'function') GTA7.reportCrimeAt(p.x, p.z);
    const nextStars = Math.min(
      5,
      Math.max(Math.max(p.wantedLevel || 0, S.wantedLevel || 0) + (lethal ? 2 : 1), lethal ? 4 : 2)
    );
    p.wantedLevel = nextStars;
    p.wanted = nextStars;
    S.wantedLevel = nextStars;
    S.wanted = nextStars;
  }

  function damageCrowdMember(S, p, c, amount, source = 'gun') {
    if (!c || !c.alive) return;
    c.hp -= amount;
    if (c.hp <= 0) {
      c.alive = false;
      c.vanishTimer = 180;
      c.maxVanishTimer = 180;
      if (c.mesh) {
        c.mesh.rotation.x = Math.PI / 2;
        c.mesh.position.y = c.baseY + 0.35;
      }
      escalateCrowdHeat(S, p, true);
    } else if (source === 'gun' || source === 'explosion') {
      escalateCrowdHeat(S, p, false);
    }
  }

  function resolveCrowdCollisions(S, p) {
    if (!p || !Array.isArray(Story.crowdMeshes)) return;
    const vehicles = S && Array.isArray(S.vehicles) ? S.vehicles : [];
    const activeVeh = p.inVehicle || null;

    for (const c of Story.crowdMeshes) {
      if (!c || !c.alive || !c.mesh) continue;
      const body = activeVeh || p;
      const bodyRadius = activeVeh ? activeVeh.radius || 2.4 : 0.75;
      const dx = (body.x || 0) - c.baseX;
      const dz = (body.z || 0) - c.baseZ;
      const dist = Math.hypot(dx, dz) || 0.0001;
      const minDist = bodyRadius + (c.radius || 0.95);
      if (dist < minDist) {
        const push = (minDist - dist) / dist;
        body.x = (body.x || 0) + dx * push;
        body.z = (body.z || 0) + dz * push;
        if (activeVeh && Math.abs(activeVeh.speed || 0) > 0.35) damageCrowdMember(S, p, c, 120, 'vehicle');
      }
      for (const v of vehicles) {
        if (!v || v === activeVeh || v.exploded) continue;
        const vdx = (v.x || 0) - c.baseX;
        const vdz = (v.z || 0) - c.baseZ;
        const vDist = Math.hypot(vdx, vdz) || 0.0001;
        const vMin = (v.radius || 2.4) + (c.radius || 0.95);
        if (vDist < vMin) {
          const vPush = (vMin - vDist) / vDist;
          v.x = (v.x || 0) + vdx * vPush;
          v.z = (v.z || 0) + vdz * vPush;
        }
      }
    }
  }

  function updateCrowdCheers() {
    for (const c of Story.crowdMeshes) {
      if (!c || !c.mesh) continue;
      if (!c.alive) {
        if (typeof c.vanishTimer === 'number' && c.vanishTimer > 0) {
          c.vanishTimer--;
          const alpha = Math.max(0, c.vanishTimer / (c.maxVanishTimer || 180));
          c.mesh.traverse((child) => {
            if (child.material) {
              for (const m of Array.isArray(child.material) ? child.material : [child.material]) {
                m.transparent = true;
                m.opacity = alpha;
              }
            }
          });
          if (c.vanishTimer === 0) c.mesh.visible = false;
        }
        continue;
      }
      c.phase += 0.28;
      c.mesh.position.set(c.baseX, c.baseY + Math.abs(Math.sin(c.phase)) * 0.35, c.baseZ);
      const rig = c.mesh.userData && c.mesh.userData.rig;
      if (rig) {
        const wave = Math.sin(c.phase) * 0.85;
        if (rig.leftArm) rig.leftArm.rotation.x = -2.4 + wave * 0.3;
        if (rig.rightArm) rig.rightArm.rotation.x = -2.4 - wave * 0.3;
        if (rig.leftLeg) rig.leftLeg.rotation.x = wave * 0.25;
        if (rig.rightLeg) rig.rightLeg.rotation.x = -wave * 0.25;
      }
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
    const debt =
      p && typeof p.debtToVinny === 'number'
        ? p.debtToVinny
        : S && S.royalMirageCasino && typeof S.royalMirageCasino.debtAmount === 'number'
          ? S.royalMirageCasino.debtAmount
          : 85000;
    const cash = p && typeof p.money === 'number' ? p.money : 25000;
    const pocket = {
      hasPhone: Boolean(p && p.hasCasinoPhone),
      hasWallet: Boolean(p && p.hasCasinoWallet),
      phoneNumber: (p && p.casinoPhoneNumber) || PREFILLED_MEMBER.phone,
      bankCard: (p && p.casinoBankCard) || 'Barclays •••• 4829'
    };
    const pinSession = { pinCode: Story.phoneFlow.issuedPin };
    if (frame && frame.contentWindow) {
      try {
        frame.contentWindow.postMessage(
          { type: 'GTA7_SLOTS_INIT', debt, cash, pocket, pinSession },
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
        const bridge = getBridge();
        if (bridge && typeof bridge.issueFreshPinSession === 'function') {
          bridge.issueFreshPinSession(data.pinSession.pinCode);
        }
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
      if (typeof data.debtPayment === 'number' && data.debtPayment > 0) {
        const baseDebt =
          typeof p.debtToVinny === 'number'
            ? p.debtToVinny
            : S && S.royalMirageCasino && typeof S.royalMirageCasino.debtAmount === 'number'
              ? S.royalMirageCasino.debtAmount
              : 85000;
        p.debtToVinny = Math.max(0, baseDebt - data.debtPayment);
        if (S.fourYearsLaterStory) S.fourYearsLaterStory.debt = p.debtToVinny;
        if (S.royalMirageCasino) S.royalMirageCasino.debtAmount = p.debtToVinny;
      }
      syncStoryHudBridge(S, p);
      if (data.exitAfter) {
        closeRoyalMirageBasementSlots();
      }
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
        <span>ROYAL MIRAGE BASEMENT PARLORS — PIN-PROTECTED SLOTS™</span>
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
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (Story.pocketUiEl && Story.pocketUiEl.style.display !== 'none') {
            closePocketUi();
            return;
          }
          if (Story.basementModalEl && Story.basementModalEl.style.display !== 'none') {
            closeRoyalMirageBasementSlots();
          }
        }
      });
    }
    bindSlotsBridge();
    return wrap;
  }

  function openRoyalMirageBasementSlots() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!hasPocketGear(p)) {
      grantCasinoPocketGear(S, p);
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
    const S = GTA7.State;
    const p = S && S.player;
    if (Story.basementModalEl) Story.basementModalEl.style.display = 'none';
    if (p && p.activeModal === 'royal_mirage_slots') p.activeModal = null;
    syncStoryHudBridge(S, p);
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

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !S.scene) return;

    hideTopPocketBadges();
    suppressLegacySlotScreen();
    ensureBackPocketGear(S, p);
    bindPocketRaycast();
    ensureCasinoPickupProps(S.scene, p);

    if (Story.bannerTimer > 0) {
      Story.bannerTimer--;
      if (Story.bannerTimer === 0 && Story.bannerEl) Story.bannerEl.style.display = 'none';
    }

    if (shouldStartFourYearsLater(S, p)) {
      const firstTime = !Story.wokeUpAlone;
      Story.wokeUpAlone = true;
      Story.prevInVehicle = p.inVehicle || null;
      spawnCheeringCrowd(S.scene, p);
      syncBeaconPosition(S.scene);
      animateBeacon();

      if (firstTime) {
        syncFourYearsLaterState(S, p, true);
        showStoryBanner(
          '4 YEARS LATER: Shattered knee, desk job, £85,000 debt to Vinny "The Clock" Moretti (48h) & lost silver LSPD chip. Follow [M] to The Royal Mirage Casino!',
          true,
          '#facc15'
        );
      } else {
        syncFourYearsLaterState(S, p, false);
      }

      updateCrowdCheers();
      resolveCrowdCollisions(S, p);
      syncStoryHudBridge(S, p);

      const distToCasino = Math.hypot((p.x || 0) - ROYAL_MIRAGE_CASINO.x, (p.z || 0) - ROYAL_MIRAGE_CASINO.z);
      if (!Story.arrivedAtCasino && distToCasino < 24) {
        Story.arrivedAtCasino = true;
        showStoryBanner(
          'THE ROYAL MIRAGE CASINO: Press [R] to pick up your phone & wallet, then tap your back-pocket phone.',
          true,
          '#4ade80'
        );
      }
    }

    const banner = document.getElementById('prompt-banner');
    if (banner && !p.activeModal && !p.isFreefalling) {
      if (isNearCasinoPickup(p)) {
        banner.textContent = 'Press [R]: Pick Up Phone & Wallet (Back Pockets)';
        banner.classList.remove('hidden');
      } else if (isNearRoyalMirageBasement(p)) {
        banner.textContent = hasPocketGear(p)
          ? 'Tap Back-Pocket Phone (PIN) or Tap Machine to Spin'
          : 'Press [R]: Pick Up Mobile & Wallet First';
        banner.classList.remove('hidden');
      }
    }
  }

  GTA7.updateFourYearsLater = tick;
  GTA7.ensureRoyalMirageBasementModal = ensureBasementModal;
  GTA7.openRoyalMirageBasementSlots = openRoyalMirageBasementSlots;
  GTA7.closeRoyalMirageBasementSlots = closeRoyalMirageBasementSlots;
  GTA7.openPocketWallet = () => openPocketUi('wallet');
  GTA7.openPocketPhone = () => openPocketUi('phone');
  GTA7.spinSlotMachine = (slotNum) => spinSlotMachine(GTA7.State, GTA7.State && GTA7.State.player, slotNum);
  GTA7.syncCasinoPocketGearVisuals = function () {
    const S = GTA7.State;
    const p = S && S.player;
    ensureBackPocketGear(S, p);
    bindPocketRaycast();
    ensureCasinoPickupProps(S && S.scene, p);
    hideTopPocketBadges();
  };
  GTA7.setCasinoLocation = function (x, z) {
    if (typeof x === 'number') ROYAL_MIRAGE_CASINO.x = x;
    if (typeof z === 'number') ROYAL_MIRAGE_CASINO.z = z;
    Story.arrivedAtCasino = false;
    const S = GTA7.State;
    syncFourYearsLaterState(S, S && S.player, false);
    syncBeaconPosition(S && S.scene);
    if (Story.pickupGroup && Story.pickupGroup.group) {
      Story.pickupGroup.group.position.set(ROYAL_MIRAGE_CASINO.x, 0, ROYAL_MIRAGE_CASINO.z + 5.5);
    }
  };
  GTA7.getCheeringCrowdTargets = function () {
    return Story.crowdMeshes.map((c, index) => ({ ...c, index })).filter((c) => c && c.alive && c.mesh);
  };
  GTA7.damageCheeringCrowdAt = function (index, amount, source) {
    const S = GTA7.State;
    const c = Story.crowdMeshes[index];
    if (!c) return false;
    damageCrowdMember(S, S && S.player, c, amount, source);
    return true;
  };

  if (typeof GTA7.handleInteract === 'function') {
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (p && p.activeModal === 'pocket_gear') {
        closePocketUi();
        return;
      }
      if (p && p.activeModal === 'royal_mirage_slots') {
        closeRoyalMirageBasementSlots();
        return;
      }
      if (!p || p.activeModal || p.inVehicle || isNearAnyVehicle(S, p)) {
        return origInteract.apply(this, arguments);
      }
      if (isNearCasinoPickup(p)) {
        grantCasinoPocketGear(S, p);
        return;
      }
      if (isNearRoyalMirageBasement(p) && hasPocketGear(p)) {
        openPocketUi('phone');
        return;
      }
      return origInteract.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      ensureBasementModal();
      return res;
    };
  }
})();
