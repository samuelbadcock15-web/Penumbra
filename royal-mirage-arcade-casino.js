window.GTA7 = window.GTA7 || {};

(function () {
  const REEL_SYMBOLS = ['🍒', '🍋', '🔔', 'BAR', '7️⃣', '💎'];
  const SLOT_OFFSETS = [
    { id: 1, x: -6.2, z: -12.0, seatX: -6.2, seatZ: -10.4 },
    { id: 2, x: -2.0, z: -12.0, seatX: -2.0, seatZ: -10.4 },
    { id: 3, x: 2.0, z: -12.0, seatX: 2.0, seatZ: -10.4 },
    { id: 4, x: 6.2, z: -12.0, seatX: 6.2, seatZ: -10.4 }
  ];

  const PinSim = {
    built: false,
    rootGroup: null,
    origin: { x: 0, z: 0 },
    cabinets: [],
    interactables: [],
    toastEl: null,
    modalEl: null,
    modalTitleEl: null,
    modalBodyEl: null,
    audioCtx: null,
    sim: {
      cashWallet: 100,
      bankBalance: 450,
      pendingBankAmount: 20,
      selectedBankName: 'Barclays UK Open Banking',
      guestCashVoucher: null,
      isRegisteredMember: false,
      checkedInAsMember: false,
      monthlyLimit28d: 100,
      monthlyDeposited28d: 0,
      mobileAccountBalance: 0,
      limitLocked28d: false,
      qrCodeActive: false,
      isSelfExcluded: false,
      excludedIdentityLocked: false,
      satseDuration: '1 Year',
      satseExpiryStr: '',
      satseCustomVenues: ['Royal Mirage Casino', 'Current System', 'Lucky Star Arcade'],
      satseHistory: [],
      satseTrack: [],
      satseSupportMsgs: [],
      satseAdsConsent: 'yes',
      memberName: 'Kalean Vex',
      phoneScreen: 'phoneHome',
      satseTab: 'dash',
      checkedIn: false,
      checkInSource: null,
      issuedPin: null,
      pinConsumedOnce: false,
      pinExpiredFromSystem: false,
      reentryWindowSeconds: 0,
      pinBoundSlot: null,
      slotUnlocked: false,
      matPausedSlot: null,
      seatedAtSlot: null,
      matAlertActive: false,
      matAlertSlot: null,
      pinSessionSecondsRemaining: 0,
      enteredPin: '',
      slotCredits: 0,
      currentSystemCredits: 0,
      luckyStarCredits: 0,
      staffTask: 'atDesk',
      staffTargetDrink: 'Caramel Latte',
      staffBrewTimer: 0
    }
  };

  function playTone(freq, type = 'sine', duration = 0.14, gainVal = 0.07) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!PinSim.audioCtx) PinSim.audioCtx = new AC();
      if (PinSim.audioCtx.state === 'suspended') PinSim.audioCtx.resume().catch(() => {});
      const osc = PinSim.audioCtx.createOscillator();
      const gain = PinSim.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, PinSim.audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, PinSim.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, PinSim.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(PinSim.audioCtx.destination);
      osc.start();
      osc.stop(PinSim.audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function sfxSuccess() {
    playTone(587.33, 'triangle', 0.12);
    setTimeout(() => playTone(880, 'triangle', 0.2), 90);
  }

  function sfxBlocked() {
    playTone(180, 'sawtooth', 0.22, 0.09);
    setTimeout(() => playTone(135, 'sawtooth', 0.28, 0.09), 130);
  }

  function sfxClick() {
    playTone(520, 'sine', 0.06, 0.05);
  }

  function showPinToast(msg) {
    if (!PinSim.toastEl) {
      const el = document.createElement('div');
      el.id = 'gta7-pin-casino-toast';
      el.style.cssText = [
        'position:fixed',
        'top:132px',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:90',
        'background:#0f172a',
        'border:1px solid #06b6d4',
        'color:#fff',
        'padding:9px 16px',
        'border-radius:12px',
        'font-size:0.78rem',
        'font-weight:700',
        'box-shadow:0 12px 28px rgba(0,0,0,0.75)',
        'display:none',
        'text-align:center',
        'max-width:90vw',
        'pointer-events:none'
      ].join(';');
      (document.getElementById('hud') || document.body).appendChild(el);
      PinSim.toastEl = el;
    }
    PinSim.toastEl.textContent = msg;
    PinSim.toastEl.style.display = 'block';
    clearTimeout(PinSim.toastEl._timer);
    PinSim.toastEl._timer = setTimeout(() => {
      if (PinSim.toastEl) PinSim.toastEl.style.display = 'none';
    }, 4000);
  }

  function syncPlayerMoneyFromSim() {
    const p = GTA7.State && GTA7.State.player;
    if (p && typeof p.money === 'number') {
      p.money = Math.max(0, Math.round(PinSim.sim.cashWallet));
    }
  }

  function syncSimMoneyFromPlayer() {
    const p = GTA7.State && GTA7.State.player;
    if (p && typeof p.money === 'number') {
      PinSim.sim.cashWallet = Math.max(0, Math.floor(p.money));
    }
  }

  function ensurePinModal() {
    if (PinSim.modalEl) return;
    const style = document.createElement('style');
    style.textContent = `
      #gta7PinModalBackdrop {
        position: fixed;
        inset: 0;
        z-index: 80;
        background: rgba(3, 7, 18, 0.82);
        backdrop-filter: blur(8px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        font-family: system-ui, -apple-system, sans-serif;
        color: #f8fafc;
      }
      #gta7PinModalBackdrop.open { display: flex; }
      #gta7PinModalCard {
        width: 100%;
        max-width: 520px;
        max-height: 88vh;
        overflow-y: auto;
        background: #0f172a;
        border: 1px solid rgba(6, 182, 212, 0.65);
        border-radius: 20px;
        padding: 18px;
        box-shadow: 0 24px 60px rgba(0,0,0,0.85);
      }
      .gpm-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid rgba(148,163,184,0.22);
        padding-bottom: 10px;
        margin-bottom: 12px;
      }
      .gpm-head h3 { font-size: 0.95rem; font-weight: 900; }
      .gpm-close {
        background: #1e293b;
        border: 1px solid rgba(148,163,184,0.3);
        color: #f8fafc;
        width: 30px; height: 30px;
        border-radius: 50%;
        cursor: pointer;
        font-weight: 800;
      }
      .gpm-box {
        background: #1e293b;
        border: 1px solid rgba(148,163,184,0.22);
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 0.78rem;
        line-height: 1.45;
        color: #cbd5e1;
        margin-bottom: 10px;
      }
      .gpm-pin-box {
        background: #070c17;
        border: 2px solid #ef4444;
        border-radius: 14px;
        padding: 12px;
        text-align: center;
        margin-bottom: 10px;
      }
      .gpm-pin-big {
        font-family: ui-monospace, monospace;
        font-size: 1.9rem;
        font-weight: 900;
        letter-spacing: 0.22em;
        margin: 4px 0;
      }
      .gpm-pad {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 7px;
        max-width: 230px;
        margin: 8px auto;
      }
      .gpm-key {
        background: #1e293b;
        border: 1px solid rgba(148,163,184,0.3);
        color: #fff;
        font-family: ui-monospace, monospace;
        font-size: 1.02rem;
        font-weight: 800;
        padding: 9px 0;
        border-radius: 9px;
        cursor: pointer;
      }
      .gpm-btn {
        width: 100%;
        border: none;
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 0.8rem;
        font-weight: 800;
        cursor: pointer;
        margin-bottom: 7px;
        background: linear-gradient(135deg, #06b6d4, #0284c7);
        color: #03151c;
        text-align: center;
      }
      .gpm-btn.emerald { background: linear-gradient(135deg, #10b981, #059669); color: #021a11; }
      .gpm-btn.amber { background: linear-gradient(135deg, #f59e0b, #d97706); color: #1c1002; }
      .gpm-btn.danger { background: linear-gradient(135deg, #dc2626, #991b1b); color: #fff; }
      .gpm-btn.secondary { background: #1e293b; border: 1px solid rgba(148,163,184,0.3); color: #f8fafc; }
      .gpm-phone {
        background: #050505;
        border: 2px solid #20C20E;
        border-radius: 22px;
        padding: 14px;
        font-family: ui-monospace, monospace;
        color: #20C20E;
        max-width: 370px;
        margin: 0 auto;
      }
    `;
    document.head.appendChild(style);

    const backdrop = document.createElement('div');
    backdrop.id = 'gta7PinModalBackdrop';
    backdrop.innerHTML = `
      <div id="gta7PinModalCard">
        <div class="gpm-head">
          <h3 id="gta7PinModalTitle">PIN-Protected Slots™</h3>
          <button class="gpm-close" id="gta7PinModalClose">✕</button>
        </div>
        <div id="gta7PinModalBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    PinSim.modalEl = backdrop;
    PinSim.modalTitleEl = document.getElementById('gta7PinModalTitle');
    PinSim.modalBodyEl = document.getElementById('gta7PinModalBody');

    document.getElementById('gta7PinModalClose').addEventListener('click', closePinModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closePinModal();
    });
  }

  function closePinModal() {
    if (PinSim.modalEl) PinSim.modalEl.classList.remove('open');
    const p = GTA7.State && GTA7.State.player;
    if (p && p.activeModal === 'mirage_pin_casino') p.activeModal = null;
  }

  function openPinModal(title, renderFn) {
    ensurePinModal();
    syncSimMoneyFromPlayer();
    PinSim.modalTitleEl.textContent = title;
    renderFn(PinSim.modalBodyEl);
    PinSim.modalEl.classList.add('open');
    const p = GTA7.State && GTA7.State.player;
    if (p) p.activeModal = 'mirage_pin_casino';
  }

  function isExcluded() {
    return Boolean(PinSim.sim.isSelfExcluded || PinSim.sim.excludedIdentityLocked);
  }

  function issueFreshPin(pin) {
    const s = PinSim.sim;
    s.issuedPin = pin;
    s.pinConsumedOnce = false;
    s.pinExpiredFromSystem = false;
    s.reentryWindowSeconds = 0;
    s.pinBoundSlot = null;
    s.slotUnlocked = false;
    s.matPausedSlot = null;
    s.seatedAtSlot = null;
    s.pinSessionSecondsRemaining = 0;
  }

  function drawCabinet(cab) {
    const ctx = cab.ctx;
    const s = PinSim.sim;
    const unlocked = s.slotUnlocked;
    const paused = s.matPausedSlot === cab.slotNumber;

    ctx.fillStyle = '#070b16';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = unlocked ? cab.accentHex : paused ? '#f59e0b' : '#ef4444';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 492);

    ctx.fillStyle = unlocked ? cab.accentHex : paused ? '#f59e0b' : '#dc2626';
    ctx.fillRect(22, 22, 468, 64);
    ctx.fillStyle = unlocked ? '#050811' : '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cab.headerTitle, 256, 62);

    for (let i = 0; i < 3; i++) {
      const rx = 36 + i * 152;
      ctx.fillStyle = unlocked ? '#f8fafc' : '#1e293b';
      ctx.fillRect(rx, 112, 136, 228);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, 112, 136, 228);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (unlocked) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 60px sans-serif';
        ctx.fillText(REEL_SYMBOLS[cab.reelIndices[i]], rx + 68, 226);
      } else {
        ctx.fillStyle = paused ? '#fde68a' : '#fca5a5';
        ctx.font = 'bold 48px sans-serif';
        ctx.fillText(paused ? '⏸️' : '🔒', rx + 68, 214);
        ctx.font = 'bold 18px monospace';
        ctx.fillText(paused ? 'MAT PAUSED' : 'PIN LOCK', rx + 68, 268);
      }
      ctx.textBaseline = 'alphabetic';
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(26, 356, 460, 62);
    ctx.fillStyle = unlocked ? '#6ee7b7' : '#fca5a5';
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      unlocked
        ? `CREDIT: £${s.slotCredits.toFixed(2)} • £2 SPIN`
        : paused
        ? 'STEP BACK ON MAT TO RESUME'
        : 'PIN LOCKED — TAP FOR PIN',
      256,
      394
    );

    ctx.fillStyle = unlocked ? '#10b981' : paused ? '#d97706' : '#ef4444';
    ctx.fillRect(60, 434, 392, 52);
    ctx.fillStyle = unlocked ? '#03151c' : '#ffffff';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(unlocked ? '▶ TAP TO SPIN (£2)' : paused ? '⏸️ PAUSED OFF MAT' : '🔒 ENTER 4-DIGIT PIN', 256, 467);

    cab.texture.needsUpdate = true;
  }

  function refreshCabinets() {
    PinSim.cabinets.forEach(drawCabinet);
  }

  function spinCabinet(cab) {
    const s = PinSim.sim;
    if (!s.slotUnlocked) {
      s.enteredPin = '';
      openPinModal(`🔒 PIN-Protected #0${cab.slotNumber}`, (el) => renderSlotModal(el, cab.slotNumber));
      return;
    }
    if (cab.spinning) return;
    if (s.slotCredits < 2) {
      openPinModal(`🎰 PIN-Protected #0${cab.slotNumber}`, (el) => renderSlotModal(el, cab.slotNumber));
      return;
    }
    s.slotCredits -= 2;
    const win = Math.random() < 0.35;
    if (win) {
      const sym = Math.floor(Math.random() * REEL_SYMBOLS.length);
      cab.targetIndices = [sym, sym, sym];
      cab.pendingPayout = 6;
    } else {
      const a = Math.floor(Math.random() * REEL_SYMBOLS.length);
      const b = (a + 1 + Math.floor(Math.random() * 4)) % REEL_SYMBOLS.length;
      const c = (b + 1 + Math.floor(Math.random() * 4)) % REEL_SYMBOLS.length;
      cab.targetIndices = [a, b, c];
      cab.pendingPayout = 0;
    }
    cab.spinning = true;
    cab.spinElapsed = 0;
    sfxClick();
    drawCabinet(cab);
  }

  function renderSlotModal(el, slotNum) {
    const s = PinSim.sim;
    if (!s.slotUnlocked) {
      const reEntry = s.pinConsumedOnce && !s.pinExpiredFromSystem && s.reentryWindowSeconds > 0;
      const paused = s.matPausedSlot === slotNum;
      el.innerHTML = `
        <div class="gpm-pin-box">
          <div style="font-size:0.74rem; font-weight:800; color:#fca5a5;">
            ${paused ? `⏸️ SLOT #0${slotNum} PAUSED OFF WEIGHTED MAT` : s.pinExpiredFromSystem ? '⌛ PIN EXPIRED — CHECK IN AGAIN' : reEntry ? `🔁 30m RE-ENTRY (${Math.ceil(s.reentryWindowSeconds)}s)` : `🔒 SLOT #0${slotNum} LOCKED — ENTER PIN`}
          </div>
          <div class="gpm-pin-big">${s.enteredPin.padEnd(4, '•')}</div>
          <div style="font-size:0.72rem; color:#cbd5e1;">30-minute timer starts when you unlock a machine.</div>
        </div>
        ${!paused && !s.pinExpiredFromSystem && s.checkedIn && s.issuedPin && (!s.pinConsumedOnce || reEntry)
          ? `<button class="gpm-btn emerald" id="gpmQuickPin">⚡ Enter PIN (${s.issuedPin})</button>`
          : ''}
        <div class="gpm-pad" id="gpmPad"></div>
      `;
      const qBtn = document.getElementById('gpmQuickPin');
      if (qBtn) {
        qBtn.addEventListener('click', () => {
          s.enteredPin = s.issuedPin;
          verifySlotPin(slotNum, el);
        });
      }
      const pad = document.getElementById('gpmPad');
      ['1','2','3','4','5','6','7','8','9','CLR','0','OK'].forEach((k) => {
        const b = document.createElement('button');
        b.className = 'gpm-key';
        b.textContent = k;
        b.addEventListener('click', () => {
          sfxClick();
          if (k === 'CLR') {
            s.enteredPin = '';
            renderSlotModal(el, slotNum);
          } else if (k === 'OK') {
            verifySlotPin(slotNum, el);
          } else if (s.enteredPin.length < 4) {
            s.enteredPin += k;
            if (s.enteredPin.length === 4) verifySlotPin(slotNum, el);
            else renderSlotModal(el, slotNum);
          }
        });
        pad.appendChild(b);
      });
      return;
    }

    const mins = Math.floor(s.pinSessionSecondsRemaining / 60);
    const secs = Math.floor(s.pinSessionSecondsRemaining % 60).toString().padStart(2, '0');
    el.innerHTML = `
      <div class="gpm-box" style="border-color:rgba(16,185,129,0.55);">
        <strong>🔓 Slot #0${slotNum} Unlocked (${s.checkedInAsMember ? 'Member' : 'Guest'})</strong> • Timer: <strong>${mins}:${secs}</strong><br/>
        <strong>Credit:</strong> £${s.slotCredits.toFixed(2)} • <strong>Cash:</strong> £${s.cashWallet} • <strong>eWallet:</strong> £${s.mobileAccountBalance}
      </div>
      <button class="gpm-btn amber" id="gpmCashBtn">💷 Insert Cash (+£10)</button>
      ${s.checkedInAsMember ? `<button class="gpm-btn" id="gpmPushBtn">📲 Push £25 from Penumbra eWallet</button>` : ''}
      <button class="gpm-btn emerald" id="gpmSpinBtn">🎰 Spin Reels (£2)</button>
      ${!s.checkedInAsMember && s.slotCredits > 0 ? `<button class="gpm-btn secondary" id="gpmVchBtn">🎟️ Cash Out to Guest Voucher</button>` : ''}
      <button class="gpm-btn danger" id="gpmLockBtn">🔒 End Session</button>
    `;

    document.getElementById('gpmCashBtn').addEventListener('click', () => {
      if (s.cashWallet < 10) { showPinToast('Not enough cash!'); return; }
      s.cashWallet -= 10;
      s.slotCredits += 10;
      syncPlayerMoneyFromSim();
      refreshCabinets();
      renderSlotModal(el, slotNum);
    });

    const pushBtn = document.getElementById('gpmPushBtn');
    if (pushBtn) {
      pushBtn.addEventListener('click', () => {
        if (s.mobileAccountBalance < 25) { showPinToast('Top up Penumbra eWallet first!'); return; }
        s.mobileAccountBalance -= 25;
        s.slotCredits += 25;
        refreshCabinets();
        renderSlotModal(el, slotNum);
      });
    }

    document.getElementById('gpmSpinBtn').addEventListener('click', () => {
      const cab = PinSim.cabinets[slotNum - 1] || PinSim.cabinets[0];
      closePinModal();
      if (cab) spinCabinet(cab);
    });

    const vchBtn = document.getElementById('gpmVchBtn');
    if (vchBtn) {
      vchBtn.addEventListener('click', () => {
        const code = 'VCH-' + Math.floor(100000 + Math.random() * 900000);
        s.guestCashVoucher = { code, amount: Number(s.slotCredits.toFixed(2)), slotNumber: slotNum };
        s.slotCredits = 0;
        s.slotUnlocked = false;
        s.pinSessionSecondsRemaining = 0;
        s.pinExpiredFromSystem = true;
        s.issuedPin = null;
        refreshCabinets();
        closePinModal();
        showPinToast(`🎟️ Guest Voucher ${code} (£${s.guestCashVoucher.amount.toFixed(2)}) printed!`);
      });
    }

    document.getElementById('gpmLockBtn').addEventListener('click', () => {
      if (s.checkedInAsMember && s.slotCredits > 0) s.mobileAccountBalance += s.slotCredits;
      s.slotCredits = 0;
      s.slotUnlocked = false;
      s.matPausedSlot = null;
      s.seatedAtSlot = null;
      s.pinSessionSecondsRemaining = 0;
      s.reentryWindowSeconds = 0;
      s.pinExpiredFromSystem = true;
      s.pinBoundSlot = null;
      s.enteredPin = '';
      refreshCabinets();
      closePinModal();
    });
  }

  function verifySlotPin(slotNum, el) {
    const s = PinSim.sim;
    if (s.pinExpiredFromSystem || !s.issuedPin) {
      sfxBlocked();
      s.enteredPin = '';
      showPinToast('⌛ PIN expired — check in again for a fresh PIN.');
      renderSlotModal(el, slotNum);
      return;
    }
    if (s.pinConsumedOnce && s.reentryWindowSeconds <= 0) {
      sfxBlocked();
      s.enteredPin = '';
      showPinToast('🚫 PIN already used once!');
      renderSlotModal(el, slotNum);
      return;
    }
    if (s.enteredPin === s.issuedPin) {
      const wasReentry = s.pinConsumedOnce && s.reentryWindowSeconds > 0;
      s.slotUnlocked = true;
      s.matPausedSlot = null;
      s.pinBoundSlot = slotNum;
      s.pinConsumedOnce = true;
      s.reentryWindowSeconds = 0;
      s.pinSessionSecondsRemaining = 30 * 60;
      s.enteredPin = '';
      if (wasReentry) {
        s.pinExpiredFromSystem = true;
        s.issuedPin = null;
      }
      sfxSuccess();
      refreshCabinets();
      showPinToast(`🔓 Slot #0${slotNum} unlocked — 30m timer started!`);
    } else {
      sfxBlocked();
      s.enteredPin = '';
      showPinToast('🚫 Invalid 4-digit PIN.');
    }
    renderSlotModal(el, slotNum);
  }

  function renderKioskModal(el) {
    const s = PinSim.sim;
    if (isExcluded()) {
      el.innerHTML = `<div class="gpm-pin-box"><div style="color:#fca5a5; font-weight:900;">🚫 FLAGGED — SELF-EXCLUDED ACCOUNT MATCHED</div></div>`;
      return;
    }
    el.innerHTML = `
      <div class="gpm-box">
        <strong>Self-Service Check-In Kiosk:</strong> Check in as a Guest or Registered Member to receive a 4-digit slot PIN (30-minute timer starts on machine unlock).
      </div>
      <button class="gpm-btn emerald" id="gpmKioskGuest">🎟️ Log In as Guest (Get 4-Digit PIN)</button>
      <button class="gpm-btn" id="gpmKioskMember">🪪 Log In as Member (Get 4-Digit PIN)</button>
    `;
    const issue = (asMember) => {
      if (asMember && !s.isRegisteredMember) {
        sfxBlocked();
        showPinToast('Register on Penumbra OS or Reception first!');
        return;
      }
      const pin = Math.floor(1000 + Math.random() * 9000).toString();
      s.checkedIn = true;
      s.checkedInAsMember = asMember;
      s.checkInSource = asMember ? `Kiosk (${s.memberName})` : 'Kiosk (Guest)';
      issueFreshPin(pin);
      s.enteredPin = pin;
      sfxSuccess();
      refreshCabinets();
      closePinModal();
      showPinToast(`✅ Checked in! PIN: ${pin} — 30m timer starts on machine unlock.`);
    };
    document.getElementById('gpmKioskGuest').addEventListener('click', () => issue(false));
    document.getElementById('gpmKioskMember').addEventListener('click', () => issue(true));
  }

  function renderReceptionModal(el) {
    const s = PinSim.sim;
    el.innerHTML = `
      <div class="gpm-box">
        <strong>Casino Reception Desk:</strong> Order coffee, check in as guest/member, register membership, or self-exclude.
      </div>
      <button class="gpm-btn amber" id="gpmRecCoffee">☕ Coffee (Staff Brews &amp; Delivers)</button>
      <button class="gpm-btn emerald" id="gpmRecGuest">🎟️ Check In as Guest (4-Digit PIN)</button>
      <button class="gpm-btn" id="gpmRecReg">🪪 Register Membership (${s.memberName})</button>
      <button class="gpm-btn danger" id="gpmRecExcl">🚫 Self-Exclude (1 Year)</button>
    `;
    document.getElementById('gpmRecCoffee').addEventListener('click', () => {
      s.staffTask = 'toCoffee';
      s.staffBrewTimer = 1.5;
      sfxSuccess();
      closePinModal();
      showPinToast(`☕ Receptionist brewing ${s.staffTargetDrink}...`);
    });
    document.getElementById('gpmRecGuest').addEventListener('click', () => {
      if (isExcluded()) { sfxBlocked(); showPinToast('Self-excluded account blocked.'); return; }
      const pin = Math.floor(1000 + Math.random() * 9000).toString();
      s.checkedIn = true;
      s.checkedInAsMember = false;
      issueFreshPin(pin);
      s.enteredPin = pin;
      sfxSuccess();
      refreshCabinets();
      closePinModal();
      showPinToast(`✅ Guest PIN issued: ${pin}`);
    });
    document.getElementById('gpmRecReg').addEventListener('click', () => {
      if (isExcluded()) { sfxBlocked(); showPinToast('Self-excluded account blocked.'); return; }
      const pin = Math.floor(1000 + Math.random() * 9000).toString();
      s.isRegisteredMember = true;
      s.checkedIn = true;
      s.checkedInAsMember = true;
      issueFreshPin(pin);
      s.enteredPin = pin;
      sfxSuccess();
      refreshCabinets();
      closePinModal();
      showPinToast(`✅ Member enrolled (${s.memberName}) — PIN: ${pin}`);
    });
    document.getElementById('gpmRecExcl').addEventListener('click', () => {
      s.isSelfExcluded = true;
      s.excludedIdentityLocked = true;
      s.slotUnlocked = false;
      s.checkedIn = false;
      s.issuedPin = null;
      sfxBlocked();
      refreshCabinets();
      closePinModal();
      showPinToast('🚫 Self-exclusion activated across casino terminals.');
    });
  }

  function renderCashOutModal(el) {
    const s = PinSim.sim;
    if (!s.guestCashVoucher) {
      el.innerHTML = `<div class="gpm-box">No guest voucher held. Cash out on a Guest slot machine first.</div>`;
      return;
    }
    const v = s.guestCashVoucher;
    el.innerHTML = `
      <div class="gpm-box">Voucher <strong>${v.code}</strong> • Amount: <strong>£${v.amount.toFixed(2)}</strong></div>
      <button class="gpm-btn emerald" id="gpmRedeemBtn">💵 Redeem £${v.amount.toFixed(2)} Cash</button>
    `;
    document.getElementById('gpmRedeemBtn').addEventListener('click', () => {
      s.cashWallet += v.amount;
      s.guestCashVoucher = null;
      syncPlayerMoneyFromSim();
      sfxSuccess();
      closePinModal();
      showPinToast(`💵 Redeemed £${v.amount.toFixed(2)} cash!`);
    });
  }

  function renderPenumbraPhoneModal(el) {
    const s = PinSim.sim;
    const rem = Math.max(0, s.monthlyLimit28d - s.monthlyDeposited28d);
    if (isExcluded()) {
      el.innerHTML = `
        <div class="gpm-phone" style="border-color:#ff3b30; color:#ff8877;">
          <div style="font-weight:900; margin-bottom:6px;">FLAGGED — SELF-EXCLUDED ACCOUNT</div>
          <div style="font-size:0.68rem; margin-bottom:10px;">Exclusion active (${s.satseDuration}).</div>
          <button class="gpm-btn secondary" id="gpmResetDemo">Reset Exclusion (Demo)</button>
        </div>
      `;
      document.getElementById('gpmResetDemo').addEventListener('click', () => {
        s.isSelfExcluded = false;
        s.excludedIdentityLocked = false;
        s.phoneScreen = 'phoneHome';
        sfxSuccess();
        renderPenumbraPhoneModal(el);
      });
      return;
    }

    if (s.phoneScreen === 'phoneHome') {
      el.innerHTML = `
        <div class="gpm-phone">
          <div style="font-size:0.78rem; font-weight:900; margin-bottom:8px;">PHONE HOME // IE &amp; PENUMBRA OS</div>
          <button class="gpm-btn emerald" id="gpmOpenPenumbra">🌐 PENUMBRA OS v70.1 (eWallet &amp; S.A.S.E)</button>
          <button class="gpm-btn secondary" id="gpmClosePhone">Lock Phone</button>
        </div>
      `;
      document.getElementById('gpmOpenPenumbra').addEventListener('click', () => {
        s.phoneScreen = 'dashboard';
        renderPenumbraPhoneModal(el);
      });
      document.getElementById('gpmClosePhone').addEventListener('click', closePinModal);
      return;
    }

    el.innerHTML = `
      <div class="gpm-phone">
        <div style="font-size:0.76rem; font-weight:900; color:#00FFFF; margin-bottom:8px;">PENUMBRA OS v70.1</div>
        <div style="font-size:0.68rem; margin-bottom:8px; line-height:1.45;">
          Member: <strong>${s.memberName}</strong><br/>
          eWallet: <strong>£${s.mobileAccountBalance}</strong> • Bank: <strong>£${s.bankBalance}</strong><br/>
          28d Limit: <strong>£${s.monthlyDeposited28d} / £${s.monthlyLimit28d}</strong> (Left: £${rem})<br/>
          ${s.issuedPin ? `PIN: <strong>${s.issuedPin}</strong>` : 'No active PIN'}
        </div>
        <button class="gpm-btn emerald" id="gpmTopUp20">🏦 Bank Transfer +£20 to eWallet</button>
        <button class="gpm-btn" id="gpmCheckInWifi">📍 Check In via Penumbra OS</button>
        <button class="gpm-btn danger" id="gpmSatseExcl">🛡️ S.A.S.E Self-Exclude (1 Yr)</button>
        <button class="gpm-btn secondary" id="gpmBackHome">◀ Phone Home</button>
      </div>
    `;

    document.getElementById('gpmTopUp20').addEventListener('click', () => {
      if (s.monthlyDeposited28d + 20 > s.monthlyLimit28d || s.bankBalance < 20) {
        sfxBlocked();
        showPinToast('28-day limit or bank balance reached.');
        return;
      }
      s.bankBalance -= 20;
      s.monthlyDeposited28d += 20;
      s.mobileAccountBalance += 20;
      sfxSuccess();
      renderPenumbraPhoneModal(el);
    });

    document.getElementById('gpmCheckInWifi').addEventListener('click', () => {
      const pin = (!s.pinExpiredFromSystem && s.issuedPin)
        ? s.issuedPin
        : Math.floor(1000 + Math.random() * 9000).toString();
      s.isRegisteredMember = true;
      s.checkedIn = true;
      s.checkedInAsMember = true;
      issueFreshPin(pin);
      s.enteredPin = pin;
      sfxSuccess();
      refreshCabinets();
      renderPenumbraPhoneModal(el);
      showPinToast(`✅ Checked in! PIN: ${pin} — 30m timer starts on machine unlock.`);
    });

    document.getElementById('gpmSatseExcl').addEventListener('click', () => {
      s.isSelfExcluded = true;
      s.excludedIdentityLocked = true;
      s.slotUnlocked = false;
      s.checkedIn = false;
      s.issuedPin = null;
      sfxBlocked();
      refreshCabinets();
      renderPenumbraPhoneModal(el);
    });

    document.getElementById('gpmBackHome').addEventListener('click', () => {
      s.phoneScreen = 'phoneHome';
      renderPenumbraPhoneModal(el);
    });
  }

  function buildPinCasinoInScene(scene) {
    const S = GTA7.State;
    if (!scene || !window.THREE || PinSim.built) return;
    PinSim.built = true;

    const casinoSpot = (S && S.royalMirageCasino) || { x: 0, z: 0 };
    const ox = typeof casinoSpot.x === 'number' ? casinoSpot.x : 0;
    const oz = typeof casinoSpot.z === 'number' ? casinoSpot.z : 0;
    PinSim.origin = { x: ox, z: oz };

    const group = new THREE.Group();
    group.position.set(ox, 0, oz);
    PinSim.rootGroup = group;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 20),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.28, -5);
    floor.raycast = () => {};
    group.add(floor);

    SLOT_OFFSETS.forEach((slot) => {
      const cabGrp = new THREE.Group();
      cabGrp.position.set(slot.x, 0.28, slot.z);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 3.35, 1.3),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35 })
      );
      body.position.y = 1.675;

      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 512;
      scrCanvas.height = 512;
      const ctx = scrCanvas.getContext('2d');
      const texture = new THREE.CanvasTexture(scrCanvas);

      const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.52, 1.56),
        new THREE.MeshBasicMaterial({ map: texture })
      );
      screenMesh.position.set(0, 2.25, 0.665);

      const matBorder = new THREE.Mesh(
        new THREE.BoxGeometry(1.81, 0.045, 1.51),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b })
      );
      matBorder.position.set(0, 0.02, 1.55);

      const weightedMat = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.04, 1.45),
        new THREE.MeshStandardMaterial({ color: 0x1e293b })
      );
      weightedMat.position.set(0, 0.025, 1.55);

      cabGrp.add(body, screenMesh, matBorder, weightedMat);
      group.add(cabGrp);

      const cab = {
        slotNumber: slot.id,
        headerTitle: `PIN-PROTECTED #0${slot.id}`,
        accentHex: slot.id === 2 ? '#f59e0b' : '#10b981',
        ctx,
        texture,
        reelIndices: [0, 2, 4],
        targetIndices: [0, 2, 4],
        spinning: false,
        spinElapsed: 0,
        pendingPayout: 0
      };
      drawCabinet(cab);
      PinSim.cabinets.push(cab);

      PinSim.interactables.push({
        x: ox + slot.x,
        z: oz + slot.seatZ,
        radius: 2.6,
        title: `🎰 ${cab.headerTitle}`,
        render: (el) => renderSlotModal(el, slot.id)
      });
    });

    // Check-In Kiosk
    const kioskMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 2.8, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4 })
    );
    kioskMesh.position.set(-5.2, 1.68, -4.5);
    group.add(kioskMesh);
    PinSim.interactables.push({
      x: ox - 5.2,
      z: oz - 3.0,
      radius: 3.2,
      title: '🖥️ Self-Service Check-In Kiosk',
      render: renderKioskModal
    });

    // Reception Desk
    const deskMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 1.25, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    deskMesh.position.set(5.2, 0.9, -4.5);
    group.add(deskMesh);
    PinSim.interactables.push({
      x: ox + 5.2,
      z: oz - 3.0,
      radius: 3.5,
      title: '💬 Casino Reception Desk',
      render: renderReceptionModal
    });

    // Guest Voucher Cash-Out Machine
    const cashOutMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.6, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b })
    );
    cashOutMesh.position.set(9.2, 1.58, -8.5);
    group.add(cashOutMesh);
    PinSim.interactables.push({
      x: ox + 9.2,
      z: oz - 7.0,
      radius: 3.0,
      title: '💵 Guest Voucher Cash-Out Machine',
      render: renderCashOutModal
    });

    scene.add(group);
  }

  function findNearestSpot() {
    const p = GTA7.State && GTA7.State.player;
    if (!p || p.inVehicle || p.isFreefalling || p.activeModal) return null;
    for (const spot of PinSim.interactables) {
      if (Math.hypot((p.x || 0) - spot.x, (p.z || 0) - spot.z) <= spot.radius) {
        return spot;
      }
    }
    return null;
  }

  function tickPinCasino(dt = 0.033) {
    const S = GTA7.State;
    buildPinCasinoInScene(S && S.scene);
    const p = S && S.player;
    if (!p) return;

    const s = PinSim.sim;
    if (s.slotUnlocked && s.pinSessionSecondsRemaining > 0) {
      s.pinSessionSecondsRemaining = Math.max(0, s.pinSessionSecondsRemaining - dt);
      if (s.pinSessionSecondsRemaining === 0) {
        s.slotUnlocked = false;
        s.reentryWindowSeconds = 120;
        sfxBlocked();
        refreshCabinets();
        showPinToast('🔒 30 minutes reached — slot locked! Re-enter PIN once within 2m.');
      }
    } else if (!s.slotUnlocked && s.reentryWindowSeconds > 0) {
      s.reentryWindowSeconds = Math.max(0, s.reentryWindowSeconds - dt);
      if (s.reentryWindowSeconds === 0) {
        s.pinExpiredFromSystem = true;
        s.issuedPin = null;
        refreshCabinets();
      }
    }

    const onMat = SLOT_OFFSETS.some(
      (slot) =>
        Math.abs((p.x || 0) - (PinSim.origin.x + slot.seatX)) < 1.2 &&
        Math.abs((p.z || 0) - (PinSim.origin.z + slot.seatZ)) < 1.2
    );
    if (s.slotUnlocked && !onMat && s.pinBoundSlot) {
      s.matPausedSlot = s.pinBoundSlot;
      s.slotUnlocked = false;
      sfxBlocked();
      refreshCabinets();
      showPinToast(`⏸️ Stepped off weighted mat — Slot #0${s.matPausedSlot} paused!`);
    } else if (s.matPausedSlot && onMat) {
      const resumed = s.matPausedSlot;
      s.matPausedSlot = null;
      s.slotUnlocked = true;
      sfxSuccess();
      refreshCabinets();
      showPinToast(`✅ Back on weighted mat — Slot #0${resumed} resumed!`);
    }

    PinSim.cabinets.forEach((cab) => {
      if (!cab.spinning) return;
      cab.spinElapsed += dt;
      cab.reelIndices = cab.reelIndices.map((idx, i) =>
        cab.spinElapsed < 0.65 + i * 0.25 ? (idx + 1) % REEL_SYMBOLS.length : cab.targetIndices[i]
      );
      if (cab.spinElapsed >= 1.15) {
        cab.spinning = false;
        if (cab.pendingPayout > 0) {
          if (s.checkedInAsMember) s.mobileAccountBalance += cab.pendingPayout;
          else s.slotCredits += cab.pendingPayout;
          sfxSuccess();
          showPinToast(`🎉 Win line +£${cab.pendingPayout.toFixed(2)}!`);
        }
      }
      drawCabinet(cab);
    });

    const near = findNearestSpot();
    const banner = document.getElementById('prompt-banner');
    if (banner && near && !p.activeModal && !p.isFreefalling && !p.inVehicle) {
      banner.textContent = `Press [R]: ${near.title}  •  [P]: Penumbra OS Phone`;
      banner.classList.remove('hidden');
    }
  }

  GTA7.openMiragePinPhone = function () {
    openPinModal('📱 Penumbra OS // eWallet & S.A.S.E', renderPenumbraPhoneModal);
  };

  GTA7.openMiragePinSlot = function (slotNum = 1) {
    openPinModal(`🔒 PIN-Protected #0${slotNum}`, (el) => renderSlotModal(el, slotNum));
  };

  GTA7.setMiragePinOrigin = function (x, z) {
    if (typeof x !== 'number' || typeof z !== 'number') return;
    const dx = x - PinSim.origin.x;
    const dz = z - PinSim.origin.z;
    PinSim.origin = { x, z };
    if (PinSim.rootGroup) PinSim.rootGroup.position.set(x, 0, z);
    for (const spot of PinSim.interactables) {
      spot.x += dx;
      spot.z += dz;
    }
  };

  window.addEventListener('keydown', (e) => {
    const p = GTA7.State && GTA7.State.player;
    if (!p) return;
    if (e.key.toLowerCase() === 'p' && !p.activeModal && !p.isFreefalling) {
      GTA7.openMiragePinPhone();
    } else if (e.key === 'Escape' && PinSim.modalEl && PinSim.modalEl.classList.contains('open')) {
      closePinModal();
    }
  });

  if (typeof GTA7.initWorld === 'function') {
    const origInit = GTA7.initWorld;
    GTA7.initWorld = function () {
      const r = origInit.apply(this, arguments);
      buildPinCasinoInScene(GTA7.State && GTA7.State.scene);
      return r;
    };
  }

  if (typeof GTA7.handleInteract === 'function') {
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      if (PinSim.modalEl && PinSim.modalEl.classList.contains('open')) {
        closePinModal();
        return;
      }
      const near = findNearestSpot();
      if (near) {
        openPinModal(near.title, near.render);
        return;
      }
      return origInteract.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const r = origLife.apply(this, arguments);
      tickPinCasino(0.033);
      return r;
    };
  }
})();
