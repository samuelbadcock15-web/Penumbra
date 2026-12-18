<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Pin-Protected Slots™ — Royal Mirage Basement Parlors</title>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
  <style>
    :root {
      --bg-glass: rgba(9, 14, 26, 0.88);
      --bg-panel: #0f172a;
      --bg-elevated: #1e293b;
      --border-subtle: rgba(148, 163, 184, 0.25);
      --border-glow: rgba(6, 182, 212, 0.6);
      --text-primary: #f8fafc;
      --text-secondary: #cbd5e1;
      --text-muted: #94a3b8;
      --cyan: #06b6d4;
      --emerald: #10b981;
      --amber: #f59e0b;
      --crimson: #ef4444;
      --purple: #a855f7;
      --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }

    input, textarea, select {
      user-select: text;
      -webkit-user-select: text;
    }

    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #040711;
      font-family: var(--font-sans);
      color: var(--text-primary);
      touch-action: none;
    }

    #gameCanvas { display: block; width: 100vw; height: 100vh; cursor: grab; }
    #gameCanvas:active { cursor: grabbing; }

    .hud-top {
      position: fixed; top: 10px; left: 10px; right: 10px; z-index: 20;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
      pointer-events: none;
    }

    .hud-card {
      pointer-events: auto;
      background: var(--bg-glass);
      backdrop-filter: blur(12px);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      padding: 7px 11px;
      display: flex; flex-wrap: wrap; align-items: center; gap: 7px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
    }

    .hud-pill-btn {
      background: rgba(30, 41, 59, 0.94);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      font-size: 0.71rem; font-weight: 800;
      padding: 6px 10px; border-radius: 9px; cursor: pointer;
    }

    .hud-pill-btn:hover { border-color: var(--cyan); }
    .hud-pill-btn.amber { border-color: rgba(245, 158, 11, 0.65); color: #fde68a; }
    .hud-pill-btn.emerald { border-color: rgba(16, 185, 129, 0.65); color: #6ee7b7; }
    .hud-pill-btn.danger { background: rgba(239, 68, 68, 0.24); border-color: rgba(239, 68, 68, 0.6); color: #fca5a5; }

    .badge {
      font-family: var(--font-mono); font-size: 0.72rem; font-weight: 800;
      padding: 6px 9px; border-radius: 9px;
      background: rgba(30, 41, 59, 0.9); border: 1px solid var(--border-subtle); color: #e2e8f0;
    }
    .badge.locked { background: rgba(239, 68, 68, 0.18); border-color: rgba(239, 68, 68, 0.45); color: #fca5a5; }
    .badge.unlocked { background: rgba(16, 185, 129, 0.22); border-color: rgba(16, 185, 129, 0.55); color: #6ee7b7; }
    .badge.debt { background: rgba(250, 204, 21, 0.14); border-color: rgba(250, 204, 21, 0.5); color: #fef08a; }

    .context-stack {
      position: fixed; top: 68px; left: 50%; transform: translateX(-50%); z-index: 18;
      width: 94vw; max-width: 820px; pointer-events: none;
    }

    .context-prompt {
      pointer-events: auto;
      background: rgba(15, 23, 42, 0.94);
      border: 1px solid var(--cyan); border-radius: 999px;
      padding: 7px 15px; display: flex; align-items: center; justify-content: space-between; gap: 10px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6);
    }

    .context-prompt span { font-size: 0.76rem; font-weight: 700; color: #f8fafc; }
    .context-action-btn {
      background: var(--cyan); color: #04151c; border: none; border-radius: 999px;
      padding: 5px 12px; font-size: 0.72rem; font-weight: 900; cursor: pointer; white-space: nowrap;
    }

    .minimap-box {
      position: fixed; top: 124px; right: 12px; z-index: 16;
      width: 126px; height: 116px; border-radius: 16px;
      background: rgba(10, 15, 28, 0.84); border: 1px solid var(--border-subtle); overflow: hidden; pointer-events: none;
    }
    #minimapCanvas { width: 100%; height: 100%; display: block; }

    .selfie-hud-overlay {
      position: fixed; top: 118px; left: 50%; transform: translateX(-50%); z-index: 60;
      width: 92vw; max-width: 440px; background: rgba(7, 13, 25, 0.96);
      border: 2px solid var(--cyan); border-radius: 18px; padding: 12px 14px;
      display: none; flex-direction: column; align-items: center; gap: 8px; text-align: center;
    }
    .selfie-hud-overlay.open { display: flex; }

    .rpg-dialogue-backdrop {
      position: fixed; inset: 0; z-index: 65;
      background: linear-gradient(to top, rgba(2, 6, 16, 0.88) 0%, rgba(2, 6, 16, 0.25) 60%, rgba(2, 6, 16, 0.08) 100%);
      display: none; flex-direction: column; justify-content: flex-end; align-items: center; padding: 16px 14px 22px;
    }
    .rpg-dialogue-backdrop.open { display: flex; }
    .rpg-dialogue-box {
      width: 100%; max-width: 680px; background: rgba(8, 12, 22, 0.96);
      border: 2px solid rgba(251, 191, 36, 0.75); border-radius: 14px; padding: 16px 18px;
    }
    .rpg-speaker-row { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(251, 191, 36, 0.28); padding-bottom: 8px; margin-bottom: 10px; }
    .rpg-speaker-name { font-size: 0.78rem; font-weight: 900; letter-spacing: 0.12em; text-transform: uppercase; color: #fbbf24; }
    .rpg-exit-btn { background: #1e293b; border: 1px solid rgba(148, 163, 184, 0.35); color: #cbd5e1; font-size: 0.72rem; font-weight: 800; padding: 4px 10px; border-radius: 6px; cursor: pointer; }
    .rpg-npc-speech { font-size: 0.98rem; line-height: 1.45; margin-bottom: 12px; }
    .rpg-options-list { display: flex; flex-direction: column; gap: 6px; }
    .rpg-option-btn {
      width: 100%; background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(148, 163, 184, 0.25);
      border-left: 4px solid #fbbf24; border-radius: 8px; padding: 10px 13px; color: #f8fafc;
      font-size: 0.84rem; font-weight: 700; text-align: left; cursor: pointer;
    }
    .rpg-option-btn:hover { background: rgba(251, 191, 36, 0.15); color: #fef08a; }

    .controls-layer {
      position: fixed; bottom: 16px; left: 16px; right: 16px; z-index: 25;
      display: flex; justify-content: space-between; align-items: flex-end; pointer-events: none;
    }
    .dpad-crosshair {
      pointer-events: auto; width: 140px; height: 140px; display: grid;
      grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); gap: 5px;
      background: rgba(11, 16, 28, 0.65); border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 24px; padding: 8px;
    }
    .dpad-btn { background: rgba(30, 41, 59, 0.92); border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 12px; color: #f8fafc; font-size: 1.05rem; font-weight: 900; cursor: pointer; }
    .dpad-up { grid-column: 2; grid-row: 1; }
    .dpad-left { grid-column: 1; grid-row: 2; }
    .dpad-center { grid-column: 2; grid-row: 2; border-radius: 50%; display: grid; place-items: center; font-size: 0.56rem; color: var(--cyan); font-weight: 800; }
    .dpad-right { grid-column: 3; grid-row: 2; }
    .dpad-down { grid-column: 2; grid-row: 3; }

    .look-pad {
      pointer-events: auto; width: 136px; height: 136px; border-radius: 24px;
      background: radial-gradient(circle at center, rgba(6, 182, 212, 0.16), rgba(11, 16, 28, 0.78));
      border: 1px solid rgba(6, 182, 212, 0.42); display: flex; align-items: center; justify-content: center;
    }
    .look-pad-knob { width: 24px; height: 24px; border-radius: 50%; background: var(--cyan); }

    .modal-backdrop {
      position: fixed; inset: 0; z-index: 75; background: rgba(3, 7, 18, 0.82); backdrop-filter: blur(8px);
      display: none; align-items: center; justify-content: center; padding: 14px;
    }
    .modal-backdrop.open { display: flex; }
    .modal-card {
      width: 100%; max-width: 540px; background: var(--bg-panel); border: 1px solid var(--border-glow);
      border-radius: 22px; padding: 18px; max-height: 90vh; overflow-y: auto;
    }
    .modal-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 10px; margin-bottom: 12px; }
    .modal-close { background: var(--bg-elevated); border: 1px solid var(--border-subtle); color: var(--text-primary); width: 30px; height: 30px; border-radius: 50%; cursor: pointer; }

    .info-box { background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 12px; padding: 11px; margin-bottom: 10px; font-size: 0.78rem; line-height: 1.45; color: var(--text-secondary); }
    .pin-showcase { background: #070c17; border: 2px solid var(--crimson); border-radius: 14px; padding: 12px; text-align: center; margin-bottom: 10px; }
    .pin-showcase.ok { border-color: var(--emerald); }
    .pin-big { font-family: var(--font-mono); font-size: 1.95rem; font-weight: 900; letter-spacing: 0.22em; margin: 4px 0; }

    .action-btn-full {
      width: 100%; background: linear-gradient(135deg, var(--cyan), #0284c7); color: #03151c;
      border: none; border-radius: 11px; padding: 11px; font-size: 0.81rem; font-weight: 900;
      cursor: pointer; margin-bottom: 7px; text-align: center;
    }
    .action-btn-full.emerald { background: linear-gradient(135deg, var(--emerald), #059669); color: #021a11; }
    .action-btn-full.amber { background: linear-gradient(135deg, var(--amber), #d97706); color: #1c1002; }
    .action-btn-full.danger { background: linear-gradient(135deg, #dc2626, #991b1b); color: #fff; }
    .action-btn-full.secondary { background: var(--bg-elevated); border: 1px solid var(--border-subtle); color: var(--text-primary); }

    .keypad-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; max-width: 240px; margin: 8px auto; }
    .key-btn { background: var(--bg-elevated); border: 1px solid var(--border-subtle); color: #fff; font-family: var(--font-mono); font-size: 1.05rem; font-weight: 800; padding: 10px 0; border-radius: 10px; cursor: pointer; }

    .toast-box {
      position: fixed; top: 132px; left: 50%; transform: translateX(-50%); z-index: 90;
      background: #0f172a; border: 1px solid var(--cyan); color: #fff; padding: 9px 16px;
      border-radius: 12px; font-size: 0.78rem; font-weight: 700; display: none; text-align: center; max-width: 90vw;
    }
  </style>
</head>
<body>
  <canvas id="gameCanvas"></canvas>

  <header class="hud-top">
    <div class="hud-card">
      <button class="hud-pill-btn danger" type="button" onclick="settleAndExitToCasino()">← Settle &amp; Exit</button>
      <button class="hud-pill-btn" type="button" onclick="openModal('kiosk')">🖥️ Kiosk</button>
      <button class="hud-pill-btn emerald" type="button" onclick="openModal('phone')">📱 Mobile PIN / QR</button>
      <button class="hud-pill-btn amber" type="button" onclick="payVinnyFromCredits(5000)">Pay Vinny $5,000</button>
    </div>
    <div class="hud-card">
      <div class="badge" id="hudCashBadge">CASH: $25,000</div>
      <div class="badge" id="hudWalletBadge">eWALLET: $0</div>
      <div class="badge locked" id="hudPinBadge">🔒 NO PIN</div>
      <div class="badge debt" id="hudDebtBadge">DEBT: $85,000</div>
    </div>
  </header>

  <div class="context-stack">
    <div class="context-prompt">
      <span id="contextLabel">Basement Parlors — Walk to Reception Desk, Kiosk, QR Scanner, or Weighted Mat Slots.</span>
      <button class="context-action-btn" id="contextBtn" type="button" onclick="triggerNearestInteraction()">💬 Interact</button>
    </div>
  </div>

  <div class="minimap-box"><canvas id="minimapCanvas" width="130" height="120"></canvas></div>

  <div class="selfie-hud-overlay" id="selfieHudOverlay">
    <div style="font-size:0.75rem;font-weight:900;color:#38bdf8;">📸 MOBILE SELFIE LIVENESS</div>
    <div id="selfiePromptText" style="font-size:0.86rem;font-weight:800;">LOOK LEFT — Press [A] or ◀ Turn</div>
    <button class="hud-pill-btn danger" type="button" onclick="cancelSelfieCapture()">✕ Lower Phone</button>
  </div>

  <div class="toast-box" id="toastBox"></div>

  <div class="rpg-dialogue-backdrop" id="rpgDialogueBackdrop" onclick="if(event.target===this)closeRpgDialogue()">
    <div class="rpg-dialogue-box" id="rpgDialogueBox"></div>
  </div>

  <div class="controls-layer">
    <div class="dpad-crosshair">
      <button class="dpad-btn dpad-up" id="btnUp" type="button">▲</button>
      <button class="dpad-btn dpad-left" id="btnLeft" type="button">◀</button>
      <div class="dpad-center">WALK</div>
      <button class="dpad-btn dpad-right" id="btnRight" type="button">▶</button>
      <button class="dpad-btn dpad-down" id="btnDown" type="button">▼</button>
    </div>
    <div class="look-pad" id="lookPad"><div class="look-pad-knob" id="lookKnob"></div></div>
  </div>

  <div class="modal-backdrop" id="modalBackdrop" onclick="if(event.target===this)closeModal()">
    <div class="modal-card">
      <div class="modal-header">
        <h2 id="modalTitle">Terminal</h2>
        <button class="modal-close" type="button" onclick="closeModal()">✕</button>
      </div>
      <div id="modalBody"></div>
    </div>
  </div>

  <script>
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    function playTone(freq, type = 'sine', duration = 0.14, gainVal = 0.08) {
      try {
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
      } catch (_) {}
    }
    const sfxSuccess = () => { playTone(587.33, 'triangle', 0.12); setTimeout(() => playTone(880, 'triangle', 0.2), 90); };
    const sfxBlocked = () => { playTone(180, 'sawtooth', 0.22, 0.1); };
    const sfxClick = () => playTone(520, 'sine', 0.06, 0.05);
    const sfxShutter = () => playTone(1100, 'triangle', 0.04, 0.09);

    const SLOT_COORDS = [
      { id: 1, x: -6.2, z: -28.8, seatX: -6.2, seatZ: -27.2 },
      { id: 2, x: -2.0, z: -28.8, seatX: -2.0, seatZ: -27.2 },
      { id: 3, x: 2.0, z: -28.8, seatX: 2.0, seatZ: -27.2 },
      { id: 4, x: 6.2, z: -28.8, seatX: 6.2, seatZ: -27.2 }
    ];
    const REEL_SYMBOLS = ['🍒', '🍋', '🔔', 'BAR', '7️⃣', '💎'];
    const REC_X = 5.4, REC_Z = -9.2, KIOSK_Z = -11.5;

    const state = {
      cashWallet: 25000,
      startingCash: 25000,
      eWallet: 0,
      debtRemaining: 85000,
      debtPaidThisVisit: 0,
      isRegisteredMember: false,
      memberName: 'Kalean Vex',
      checkedIn: false,
      checkedInAsMember: false,
      issuedPin: null,
      pinConsumedOnce: false,
      pinExpiredFromSystem: false,
      reentryWindowSeconds: 0,
      pinBoundSlot: null,
      slotUnlocked: false,
      matPausedSlot: null,
      seatedAtSlot: null,
      pinSessionSecondsRemaining: 0,
      enteredPin: '',
      slotCredits: 0,
      qrCodeActive: false,
      selfieStage: 'idle',
      selfieCheckTimer: 0,
      hasCap: false,
      hasGlasses: false
    };

    function showToast(msg) {
      const box = document.getElementById('toastBox');
      box.textContent = msg;
      box.style.display = 'block';
      clearTimeout(box._t);
      box._t = setTimeout(() => { box.style.display = 'none'; }, 3800);
    }

    function emitSettlement(exitAfter = false) {
      const cashDelta = Number((state.cashWallet + state.eWallet + state.slotCredits - state.startingCash).toFixed(2));
      const payload = {
        type: 'GTA7_SLOTS_SETTLEMENT',
        cashDelta,
        debtPayment: state.debtPaidThisVisit,
        exitAfter
      };
      if (window.parent && window.parent !== window) {
        try { window.parent.postMessage(payload, '*'); } catch (_) {}
      }
      state.startingCash = state.cashWallet + state.eWallet + state.slotCredits;
      state.debtPaidThisVisit = 0;
    }

    function payVinnyFromCredits(amount) {
      const liquid = state.slotCredits + state.eWallet + state.cashWallet;
      const pay = Math.min(amount, state.debtRemaining, liquid);
      if (pay <= 0) { showToast('No funds available to pay Vinny.'); return; }
      let rem = pay;
      const fromSlot = Math.min(state.slotCredits, rem); state.slotCredits -= fromSlot; rem -= fromSlot;
      const fromWallet = Math.min(state.eWallet, rem); state.eWallet -= fromWallet; rem -= fromWallet;
      const fromCash = Math.min(state.cashWallet, rem); state.cashWallet -= fromCash; rem -= fromCash;
      state.debtRemaining -= pay;
      state.debtPaidThisVisit += pay;
      sfxSuccess();
      updateHud();
      emitSettlement(false);
      showToast(`Paid $${pay.toLocaleString()} toward Vinny's debt!`);
    }

    function settleAndExitToCasino() {
      emitSettlement(true);
      if (window.parent && window.parent !== window) {
        try { window.parent.postMessage({ type: 'GTA7_SLOTS_CLOSE' }, '*'); } catch (_) {}
        try {
          if (window.parent.GTA7 && typeof window.parent.GTA7.closeRoyalMirageBasementSlots === 'function') {
            window.parent.GTA7.closeRoyalMirageBasementSlots();
          }
        } catch (_) {}
      }
    }

    window.addEventListener('message', (event) => {
      const data = event && event.data;
      if (!data) return;
      if (data.type === 'GTA7_SLOTS_INIT') {
        if (typeof data.debt === 'number' && Number.isFinite(data.debt)) state.debtRemaining = Math.max(0, data.debt);
        if (typeof data.cash === 'number' && Number.isFinite(data.cash)) {
          state.cashWallet = Math.max(0, data.cash);
          state.startingCash = state.cashWallet + state.eWallet + state.slotCredits;
        }
        updateHud();
      }
    });

    function issuePin(asMember) {
      if (state.hasCap || state.hasGlasses) {
        sfxBlocked();
        showToast('Remove cap/shades at Reception before check-in.');
        return;
      }
      const pin = String(Math.floor(1000 + Math.random() * 9000));
      state.checkedIn = true;
      state.checkedInAsMember = Boolean(asMember);
      state.issuedPin = pin;
      state.pinConsumedOnce = false;
      state.pinExpiredFromSystem = false;
      state.reentryWindowSeconds = 0;
      state.pinBoundSlot = null;
      state.slotUnlocked = false;
      state.matPausedSlot = null;
      state.pinSessionSecondsRemaining = 0;
      sfxShutter(); sfxSuccess();
      updateHud();
      showToast(`${asMember ? 'Member' : 'Guest'} PIN issued: ${pin}`);
    }

    function cancelSelfieCapture() {
      state.selfieStage = 'idle';
      state.selfieCheckTimer = 0;
      document.getElementById('selfieHudOverlay').classList.remove('open');
      sfxClick();
      showToast('Mobile phone lowered.');
    }

    function startMobileSelfie() {
      closeModal();
      state.selfieStage = 'lookLeft';
      state.selfieCheckTimer = 1.4;
      document.getElementById('selfiePromptText').textContent = 'LOOK LEFT — Press [A] or ◀ Turn';
      document.getElementById('selfieHudOverlay').classList.add('open');
      sfxShutter();
    }

    function scanQrAtSlot(slotNum) {
      if (!state.qrCodeActive) {
        sfxBlocked();
        showToast('Enable QR on your Mobile PIN / QR menu first.');
        return;
      }
      if (!state.issuedPin) issuePin(true);
      state.slotUnlocked = true;
      state.pinBoundSlot = slotNum;
      state.matPausedSlot = null;
      state.pinSessionSecondsRemaining = 30 * 60;
      sfxSuccess();
      updateHud();
      showToast(`QR scanned on Slot #0${slotNum} — Unlocked (30m timer)!`);
    }

    function getWeightedMatSlot() {
      return SLOT_COORDS.find((s) => Math.abs(player.position.x - s.seatX) < 1.35 && Math.abs(player.position.z - s.seatZ) < 1.35) || null;
    }

    // Three.js scene
    const canvas = document.getElementById('gameCanvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070d1a);
    const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 190);

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95));
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 0.85);
    dirLight.position.set(18, 34, 24);
    scene.add(dirLight);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.01, -15);
    scene.add(floor);

    const wallB = new THREE.Mesh(new THREE.BoxGeometry(34, 9, 0.8), new THREE.MeshStandardMaterial({ color: 0x172033, roughness: 0.4, metalness: 0.3 }));
    wallB.position.set(0, 4.5, -30);
    scene.add(wallB);

    const recDesk = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.25, 1.65), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    recDesk.position.set(REC_X, 0.625, REC_Z);
    scene.add(recDesk);

    const kioskCanvas = document.createElement('canvas'); kioskCanvas.width = 512; kioskCanvas.height = 512;
    const kioskCtx = kioskCanvas.getContext('2d');
    const kioskTexture = new THREE.CanvasTexture(kioskCanvas);

    function drawKioskScreen() {
      kioskCtx.fillStyle = '#060c18'; kioskCtx.fillRect(0, 0, 512, 512);
      kioskCtx.strokeStyle = '#06b6d4'; kioskCtx.lineWidth = 12; kioskCtx.strokeRect(12, 12, 488, 488);
      kioskCtx.fillStyle = '#38bdf8'; kioskCtx.font = 'bold 28px sans-serif'; kioskCtx.textAlign = 'center';
      kioskCtx.fillText('GUEST / MEMBER KIOSK', 256, 120);
      kioskCtx.fillStyle = '#f8fafc'; kioskCtx.font = 'bold 24px monospace';
      kioskCtx.fillText(state.issuedPin ? `PIN: ${state.issuedPin}` : 'TAP FOR PIN', 256, 260);
      kioskTexture.needsUpdate = true;
    }

    [-6.2, -4.2].forEach((kx) => {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.95, 0.85), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      stand.position.set(kx, 1.475, KIOSK_Z);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.56), new THREE.MeshBasicMaterial({ map: kioskTexture }));
      scr.position.set(kx, 2.02, KIOSK_Z + 0.435);
      scene.add(stand, scr);
    });

    const slotCabinets = [];
    function drawSlotCabinetCanvas(cab) {
      const ctx = cab.ctx;
      const unlocked = state.slotUnlocked && (!state.pinBoundSlot || state.pinBoundSlot === cab.slotNumber);
      const paused = state.matPausedSlot === cab.slotNumber;
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = unlocked ? '#10b981' : (paused ? '#f59e0b' : '#ef4444');
      ctx.lineWidth = 14; ctx.strokeRect(10, 10, 492, 492);
      ctx.fillStyle = unlocked ? '#10b981' : (paused ? '#f59e0b' : '#dc2626');
      ctx.fillRect(22, 22, 468, 64);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`PIN-PROTECTED #0${cab.slotNumber}`, 256, 63);
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 50px sans-serif';
      ctx.fillText(unlocked ? cab.reelIndices.map((i) => REEL_SYMBOLS[i]).join(' ') : (paused ? '⏸️ MAT' : '🔒 PIN'), 256, 250);
      ctx.font = 'bold 22px monospace';
      ctx.fillText(unlocked ? `CREDIT: $${state.slotCredits.toFixed(0)}` : 'QR / PIN / MAT', 256, 400);
      cab.texture.needsUpdate = true;
    }

    SLOT_COORDS.forEach((s) => {
      const grp = new THREE.Group(); grp.position.set(s.x, 0, s.z);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.35, 1.3), new THREE.MeshStandardMaterial({ color: 0x1e1b4b }));
      body.position.y = 1.675;
      const mat = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.05, 1.48), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
      mat.position.set(0, 0.03, 1.55);
      const scanner = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.24), new THREE.MeshBasicMaterial({ color: 0x00ffff }));
      scanner.position.set(1.06, 1.68, 0.55);
      const c = document.createElement('canvas'); c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      const texture = new THREE.CanvasTexture(c);
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.56), new THREE.MeshBasicMaterial({ map: texture }));
      screenMesh.position.set(0, 2.25, 0.665);
      grp.add(body, mat, scanner, screenMesh);
      scene.add(grp);
      const cab = { slotNumber: s.id, ctx, texture, reelIndices: [0, 2, 4] };
      drawSlotCabinetCanvas(cab);
      slotCabinets.push(cab);
    });

    const player = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.6), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
    player.position.set(0, 0.9, 4);
    scene.add(player);

    function updateHud() {
      document.getElementById('hudCashBadge').textContent = `CASH: $${Math.round(state.cashWallet).toLocaleString()}`;
      document.getElementById('hudWalletBadge').textContent = `eWALLET: $${Math.round(state.eWallet).toLocaleString()}`;
      document.getElementById('hudDebtBadge').textContent = `DEBT: $${Math.round(state.debtRemaining).toLocaleString()}`;
      const badge = document.getElementById('hudPinBadge');
      if (state.slotUnlocked && state.pinSessionSecondsRemaining > 0) {
        const m = Math.floor(state.pinSessionSecondsRemaining / 60);
        const s = Math.floor(state.pinSessionSecondsRemaining % 60).toString().padStart(2, '0');
        badge.className = 'badge unlocked'; badge.textContent = `🔓 ${m}:${s}`;
      } else if (state.issuedPin && !state.pinExpiredFromSystem) {
        badge.className = 'badge unlocked'; badge.textContent = `🔑 PIN: ${state.issuedPin}`;
      } else {
        badge.className = 'badge locked'; badge.textContent = '🔒 NO PIN';
      }
      slotCabinets.forEach(drawSlotCabinetCanvas);
      drawKioskScreen();
    }

    function openRpgReceptionDialogue() {
      const box = document.getElementById('rpgDialogueBox');
      box.innerHTML = `
        <div class="rpg-speaker-row">
          <span class="rpg-speaker-name">🛡️ Basement Reception</span>
          <button class="rpg-exit-btn" type="button" onclick="closeRpgDialogue()">Close</button>
        </div>
        <div class="rpg-npc-speech">"Welcome to Royal Mirage Basement Parlors. Guest or Member check-in, QR pairing, or settle Vinny's debt?"</div>
        <div class="rpg-options-list">
          <button class="rpg-option-btn" type="button" onclick="issuePin(false);closeRpgDialogue();">Check In as Guest (Single-Use PIN)</button>
          <button class="rpg-option-btn" type="button" onclick="state.isRegisteredMember=true;issuePin(true);closeRpgDialogue();">Check In as Member (${state.memberName})</button>
          <button class="rpg-option-btn" type="button" onclick="closeRpgDialogue();openModal('phone');">Open Mobile PIN / QR Code</button>
          <button class="rpg-option-btn" type="button" onclick="payVinnyFromCredits(5000);closeRpgDialogue();">Pay Vinny $5,000</button>
        </div>
      `;
      document.getElementById('rpgDialogueBackdrop').classList.add('open');
    }
    function closeRpgDialogue() { document.getElementById('rpgDialogueBackdrop').classList.remove('open'); }

    function openModal(type, slotNum = 2) {
      const body = document.getElementById('modalBody');
      const title = document.getElementById('modalTitle');
      if (type === 'kiosk') {
        title.textContent = '🖥️ Self-Service Check-In Kiosk';
        body.innerHTML = `
          <div class="info-box">Issue a single-use 4-digit PIN for the back-wall weighted-mat slots.</div>
          <button class="action-btn-full emerald" type="button" onclick="issuePin(false);openModal('kiosk');">Log In as Guest (Get PIN)</button>
          <button class="action-btn-full" type="button" onclick="state.isRegisteredMember=true;issuePin(true);openModal('kiosk');">Log In as Member (Get PIN)</button>
          ${state.issuedPin ? `<div class="pin-showcase ok"><div class="pin-big">${state.issuedPin}</div></div>` : ''}
        `;
      } else if (type === 'phone') {
        title.textContent = '📱 Mobile PIN / QR Scanner';
        body.innerHTML = `
          <div class="info-box">eWallet: <strong>$${state.eWallet.toLocaleString()}</strong> • Cash: <strong>$${state.cashWallet.toLocaleString()}</strong> • QR: <strong>${state.qrCodeActive ? 'ACTIVE' : 'OFF'}</strong></div>
          <button class="action-btn-full emerald" type="button" onclick="state.qrCodeActive=!state.qrCodeActive;updateHud();openModal('phone');">${state.qrCodeActive ? 'Disable QR Code' : 'Activate QR Code for Cabinet Scanner'}</button>
          <button class="action-btn-full" type="button" onclick="startMobileSelfie()">Start Selfie Liveness Check</button>
          <button class="action-btn-full amber" type="button" onclick="if(state.cashWallet>=500){state.cashWallet-=500;state.eWallet+=500;updateHud();openModal('phone');}else showToast('Need $500 cash.');">Deposit $500 Cash → eWallet</button>
          ${state.slotUnlocked ? `<button class="action-btn-full emerald" type="button" onclick="if(state.eWallet>=250){state.eWallet-=250;state.slotCredits+=250;updateHud();openModal('phone');}else showToast('Need $250 in eWallet.');">Push $250 eWallet → Active Slot</button>` : ''}
        `;
      } else {
        title.textContent = `Pin-Protected Slot #0${slotNum}`;
        if (!state.slotUnlocked) {
          body.innerHTML = `
            <div class="pin-showcase">
              <div class="pin-big">${state.enteredPin.padEnd(4, '•')}</div>
              <div class="info-box">${state.matPausedSlot === slotNum ? 'Paused off weighted mat — step back on mat or re-enter PIN.' : 'Enter 4-digit PIN or scan QR code on the cabinet.'}</div>
            </div>
            ${state.issuedPin ? `<button class="action-btn-full emerald" type="button" onclick="unlockWithPin('${state.issuedPin}',${slotNum})">Use Issued PIN (${state.issuedPin})</button>` : ''}
            <button class="action-btn-full" type="button" onclick="scanQrAtSlot(${slotNum});openSlotModal(${slotNum});">Scan Mobile QR Code</button>
            <div class="keypad-grid">
              ${[1,2,3,4,5,6,7,8,9,0].map((n) => `<button class="key-btn" type="button" onclick="pressDigit('${n}',${slotNum})">${n}</button>`).join('')}
            </div>
          `;
        } else {
          body.innerHTML = `
            <div class="info-box">Credit: <strong>$${state.slotCredits.toLocaleString()}</strong> • Cash: <strong>$${state.cashWallet.toLocaleString()}</strong></div>
            <button class="action-btn-full amber" type="button" onclick="insertCash(${slotNum})">Insert $100 Cash</button>
            <button class="action-btn-full emerald" type="button" onclick="spinSlot(${slotNum})">Spin Reels ($50)</button>
            <button class="action-btn-full secondary" type="button" onclick="closeModal()">Close</button>
          `;
        }
      }
      document.getElementById('modalBackdrop').classList.add('open');
    }
    const openSlotModal = (s) => openModal('slot', s);
    function closeModal() { document.getElementById('modalBackdrop').classList.remove('open'); }
    function pressDigit(d, s) { state.enteredPin = (state.enteredPin + d).slice(0, 4); if (state.enteredPin.length === 4) unlockWithPin(state.enteredPin, s); else openSlotModal(s); }
    function unlockWithPin(pin, s) {
      if (state.issuedPin && pin === state.issuedPin) {
        state.slotUnlocked = true; state.pinBoundSlot = s; state.matPausedSlot = null; state.enteredPin = '';
        state.pinSessionSecondsRemaining = 30 * 60; sfxSuccess(); updateHud(); openSlotModal(s);
      } else { state.enteredPin = ''; sfxBlocked(); showToast('Invalid PIN.'); openSlotModal(s); }
    }
    function insertCash(s) { if (state.cashWallet < 100) { showToast('Need $100 cash.'); return; } state.cashWallet -= 100; state.slotCredits += 100; updateHud(); openSlotModal(s); }
    function spinSlot(s) {
      if (state.slotCredits < 50) { showToast('Insert cash or push eWallet first.'); return; }
      state.slotCredits -= 50;
      const cab = slotCabinets.find((c) => c.slotNumber === s) || slotCabinets[0];
      if (Math.random() < 0.35) {
        const idx = Math.floor(Math.random() * REEL_SYMBOLS.length);
        cab.reelIndices = [idx, idx, idx]; state.slotCredits += 250; sfxSuccess(); showToast('Win line! +$250');
      } else { cab.reelIndices = [0, 2, 4]; showToast('No match.'); }
      updateHud(); openSlotModal(s);
    }

    function triggerNearestInteraction() {
      if (Math.hypot(player.position.x + 5.2, player.position.z - KIOSK_Z) < 6) { openModal('kiosk'); return; }
      if (player.position.z < -21) { openSlotModal(2); return; }
      openRpgReceptionDialogue();
    }

    const input = { forward: false, backward: false, turnLeft: false, turnRight: false };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'w' || e.key === 'ArrowUp') input.forward = true;
      if (e.key === 's' || e.key === 'ArrowDown') input.backward = true;
      if (e.key === 'a' || e.key === 'ArrowLeft') {
        input.turnLeft = true;
        if (state.selfieStage === 'lookLeft') {
          state.selfieStage = 'done';
          state.isRegisteredMember = true;
          document.getElementById('selfieHudOverlay').classList.remove('open');
          sfxSuccess(); showToast('Selfie verified — Member profile linked!');
        }
      }
      if (e.key === 'd' || e.key === 'ArrowRight') input.turnRight = true;
      if (e.key === 'e' || e.key === 'Enter') triggerNearestInteraction();
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'w' || e.key === 'ArrowUp') input.forward = false;
      if (e.key === 's' || e.key === 'ArrowDown') input.backward = false;
      if (e.key === 'a' || e.key === 'ArrowLeft') input.turnLeft = false;
      if (e.key === 'd' || e.key === 'ArrowRight') input.turnRight = false;
    });

    const mmCtx = document.getElementById('minimapCanvas').getContext('2d');
    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (input.turnLeft) player.rotation.y += 2.2 * dt;
      if (input.turnRight) player.rotation.y -= 2.2 * dt;
      const dir = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      if (dir !== 0) {
        player.position.x = Math.max(-14, Math.min(14, player.position.x - Math.sin(player.rotation.y) * dir * 6 * dt));
        player.position.z = Math.max(-27, Math.min(10, player.position.z - Math.cos(player.rotation.y) * dir * 6 * dt));
      }

      const matSlot = getWeightedMatSlot();
      if (state.slotUnlocked && state.pinBoundSlot && !matSlot) {
        state.matPausedSlot = state.pinBoundSlot;
        state.slotUnlocked = false;
        updateHud();
        showToast(`Paused Slot #0${state.matPausedSlot} — stepped off weighted mat.`);
      } else if (state.matPausedSlot && matSlot && matSlot.id === state.matPausedSlot) {
        state.matPausedSlot = null;
        state.slotUnlocked = true;
        updateHud();
        showToast(`Resumed Slot #0${matSlot.id} on weighted mat.`);
      }

      if (state.slotUnlocked && state.pinSessionSecondsRemaining > 0) {
        state.pinSessionSecondsRemaining = Math.max(0, state.pinSessionSecondsRemaining - dt);
        if (state.pinSessionSecondsRemaining === 0) { state.slotUnlocked = false; updateHud(); }
      }

      camera.position.lerp(new THREE.Vector3(player.position.x + Math.sin(player.rotation.y) * 5.5, 4.2, player.position.z + Math.cos(player.rotation.y) * 5.5), 0.12);
      camera.lookAt(player.position.x, 1.5, player.position.z);

      document.getElementById('contextLabel').textContent =
        matSlot ? `Weighted Mat #0${matSlot.id} — QR scanner & PIN ready.` :
        player.position.z < -21 ? 'Back-Wall Slots — Press [E] to enter PIN or scan QR.' :
        'Basement Parlors — Reception, Kiosk (-5.2, -11.5), Mobile PIN/QR, or North Slots.';

      mmCtx.fillStyle = '#080e1c'; mmCtx.fillRect(0, 0, 130, 120);
      mmCtx.fillStyle = '#38bdf8'; mmCtx.beginPath();
      mmCtx.arc(65 + player.position.x * 2.5, 60 + player.position.z * 1.5, 4, 0, Math.PI * 2);
      mmCtx.fill();
      renderer.render(scene, camera);
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    updateHud();
    animate();
  </script>
</body>
</html>
