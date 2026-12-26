/* ============================================================================
 * Royal Mirage Pin-Protected Slots & Penumbra OS Bridge
 * Ports the full Pin-Protected Slots simulation into the Royal Mirage casino.
 * ============================================================================ */
(function () {
  'use strict';

  if (window.RoyalMiragePinSlotsBridge) return;

  const REEL_SYMBOLS = ['🍒', '🍋', '🔔', 'BAR', '7️⃣', '💎'];

  const COFFEE_MENU = [
    { id: 'espresso', name: 'Double Espresso', icon: '☕', color: '#3b1d0e' },
    { id: 'latte', name: 'Caramel Latte', icon: '🥛', color: '#d97706' },
    { id: 'cappuccino', name: 'Foam Cappuccino', icon: '☁️', color: '#fef3c7' },
    { id: 'americano', name: 'Black Americano', icon: '🖤', color: '#1c1917' },
    { id: 'mocha', name: 'Choc Mocha', icon: '🍫', color: '#78350f' },
    { id: 'hotchoc', name: 'Hot Chocolate', icon: '🍫', color: '#f59e0b' }
  ];

  const PHONE_SHOP_CATALOG = [
    { id: 'burner', name: 'Pocket Burner A1', price: 30, desc: 'Basic prepaid handset + unlinked SIM' },
    { id: 'droid', name: 'MetroDroid Lite', price: 50, desc: 'Everyday touchscreen handset + unlinked SIM' },
    { id: 'pro', name: 'Apex Max Pro', price: 80, desc: 'Flagship glass handset + unlinked SIM' }
  ];

  const PREFILLED_MEMBER_DETAILS = {
    name: 'Kalean Vex',
    dob: '1996-04-18',
    phone: '07700 900***',
    address: '** High Street, Gateshead, NE8 1EP'
  };

  function nowTime() {
    return new Date().toTimeString().split(' ')[0];
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const state = {
    cashWallet: 100,
    bankBalance: 450,
    pendingBankAmount: 20,
    selectedBankName: 'Barclays UK Open Banking',
    guestCashVoucher: null,

    isRegisteredMember: false,
    checkedInAsMember: false,
    accountTier: 'Anonymous Guest',
    accountOnHold: false,
    monthlyLimit28d: 100,
    monthlyDeposited28d: 0,
    mobileAccountBalance: 0,
    limitLocked28d: false,
    qrCodeActive: false,

    isSelfExcluded: false,
    excludedIdentityLocked: false,
    currentSystemExcluded: false,
    currentSystemExclDuration: '1 Year',
    luckyStarExcluded: false,
    luckyStarExclDuration: '1 Year',
    luckyStarMemberNumber: null,
    luckyStarMemberName: '',

    venueFlow: 'currentSystemDesk',
    venueStage: 'main',
    pendingExclusionDuration: '1 Year',

    satseDuration: '1 Year',
    satseExpiryStr: '',
    satseCustomVenues: ['Royal Mirage Casino', 'Current System', 'Lucky Star Arcade'],
    satseHistory: [],
    satseTrack: [],
    satseSupportMsgs: [],
    satseAdsConsent: 'yes',

    phoneType: 'Personal Smartphone',
    additionalPhonesBought: 0,
    maxAdditionalPhones: 1,
    phoneShopNotice: '',
    hairName: 'Dark Natural',
    eyeName: 'Blue Eyes',
    markName: 'Left Cheek Scar',
    jacketName: 'Blue Jacket',
    hasSunglasses: false,
    hasLowCap: false,
    hasRealisedHatGlassesPenalty: false,

    activePhoneId: 'personal',
    phones: {
      personal: { id: 'personal', label: 'Personal Smartphone', screen: 'phoneHome', satseTab: 'dash', selectedContactId: 'dave', lockedFromSelfExclusion: false },
      extra: { id: 'extra', label: 'Extra Phone', screen: 'phoneHome', satseTab: 'dash', selectedContactId: 'dave', lockedFromSelfExclusion: false }
    },
    penumbraChatMsgs: [{ sender: 'SYS', text: 'PENUMBRA OS v70.1 LIVE COMMS ONLINE.' }],
    webAccount: null,
    webLoggedIn: false,

    selfieVerified: false,
    idFlashedVerified: false,
    rpgDialogueMode: 'main',
    rpgReplyText: '"Hi, How can I help you?"',
    pendingRegData: { name: '', dob: '', phone: '', address: '' },
    deskChipPinVerified: false,

    checkedIn: false,
    checkInSource: null,
    issuedPin: null,
    pinConsumedOnce: false,
    pinExpiredFromSystem: false,
    reentryWindowSeconds: 0,
    pinBoundSlot: null,

    slotUnlocked: false,
    unlockedByBuddy: false,
    matPausedSlot: null,
    matAlertActive: false,
    matAlertSlot: null,
    pinSessionSecondsRemaining: 0,
    enteredPin: '',
    slotCredits: 0,
    currentSystemCredits: 0,
    luckyStarCredits: 0,
    netSessionSpend: 0,

    selectedDrink: null,
    contacts: [
      { id: 'dave', name: 'Dave', role: 'Mate', avatar: '🧔🏽', number: '07700 900412' },
      { id: 'sarah', name: 'Sarah', role: 'Sister', avatar: '👩🏻', number: '07700 900188' },
      { id: 'marcus', name: 'Marcus', role: 'Work Mate', avatar: '🧔🏾', number: '07700 900733' },
      { id: 'support', name: 'Safe-Play & GamCare', role: '24/7 Support', avatar: '🛡️', number: '0808 8020 133' }
    ],
    smsThreads: { dave: [], sarah: [], marcus: [], support: [] },
    daveAgreedToMeet: false,
    daveSaidNoToAsk: false,
    pocketHistory: [{ time: nowTime(), label: 'Initialized Royal Mirage PIN Bridge', amount: 'READY', level: 'info' }],
    lastSlotNumber: 1,
    spinAnimBySlot: {}
  };

  function getActivePhone() {
    return state.activePhoneId === 'extra' && state.additionalPhonesBought > 0
      ? state.phones.extra
      : state.phones.personal;
  }

  function isIdentityExcluded() {
    return Boolean(state.isSelfExcluded || state.excludedIdentityLocked);
  }

  function getMemberDisplayName() {
    return (state.webAccount && state.webAccount.name) ? state.webAccount.name.trim() : PREFILLED_MEMBER_DETAILS.name;
  }

  function getMemberSurname() {
    const parts = getMemberDisplayName().split(/\s+/).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : 'Vex';
  }

  function logPocket(label, amount, level = 'info') {
    state.pocketHistory.unshift({ time: nowTime(), label, amount, level });
  }

  function toast(msg) {
    const el = document.getElementById('toastBox');
    if (el) {
      el.textContent = msg;
      el.style.display = 'block';
      clearTimeout(toast._t);
      toast._t = setTimeout(() => { el.style.display = 'none'; }, 4000);
    }
    if (window.GTA7 && typeof window.GTA7.showBanner === 'function') {
      window.GTA7.showBanner(msg);
    }
  }

  function issueFreshPinSession(pinValue) {
    state.issuedPin = String(pinValue);
    state.pinConsumedOnce = false;
    state.pinExpiredFromSystem = false;
    state.reentryWindowSeconds = 0;
    state.pinBoundSlot = null;
    state.slotUnlocked = false;
    state.matPausedSlot = null;
    state.pinSessionSecondsRemaining = 0;
  }

  function startThirtyMinPinSession(slotNum) {
    state.pinBoundSlot = slotNum;
    state.pinConsumedOnce = true;
    state.reentryWindowSeconds = 0;
    state.pinSessionSecondsRemaining = 30 * 60;
  }

  function triggerThirtyMinLock() {
    const slotNum = state.pinBoundSlot || state.lastSlotNumber || 1;
    state.slotUnlocked = false;
    state.unlockedByBuddy = false;
    state.matPausedSlot = null;
    state.enteredPin = '';
    state.pinSessionSecondsRemaining = 0;
    state.reentryWindowSeconds = 120;
    toast(`🔒 30m reached — Slot #0${slotNum} locked! Re-enter PIN once within 2m.`);
    syncAll3DCabinets();
    emitBridgeState('pin_30m_lock', { slotNumber: slotNum });
  }

  function activateExclusionEverywhere(sourceLabel, duration = '1 Year') {
    const exp = new Date();
    let years = 1;
    if (duration.includes('6')) years = 0.5;
    else if (duration.includes('5')) years = 5;
    else if (duration.includes('Indefinite')) years = 100;
    exp.setFullYear(exp.getFullYear() + years);

    if (state.mobileAccountBalance > 0) {
      const refunded = state.mobileAccountBalance;
      state.mobileAccountBalance = 0;
      state.cashWallet += refunded;
      logPocket('S.A.S.E Balance Refund', `+£${refunded}.00`, 'green');
    }

    state.isSelfExcluded = true;
    state.excludedIdentityLocked = true;
    state.satseDuration = duration;
    state.satseExpiryStr = exp.toLocaleDateString();
    state.checkedIn = false;
    state.checkedInAsMember = false;
    state.webLoggedIn = false;
    state.issuedPin = null;
    state.slotUnlocked = false;
    state.pinSessionSecondsRemaining = 0;
    state.slotCredits = 0;

    const p = getActivePhone();
    p.lockedFromSelfExclusion = true;
    p.screen = 'lockdown';

    state.satseTrack.unshift({ name: getMemberDisplayName(), status: 'Excluded', duration, expiry: state.satseExpiryStr });
    state.satseHistory.unshift({ action: `Self-Excluded (${sourceLabel})`, details: `${duration} | Exp: ${state.satseExpiryStr}`, date: nowTime() });
    toast(`🚫 Self-excluded via ${sourceLabel} (${duration}).`);
    syncAll3DCabinets();
    emitBridgeState('self_excluded', { source: sourceLabel, duration });
  }

  function emitBridgeState(type, extra = {}) {
    window.dispatchEvent(new CustomEvent('royal-mirage:pin-slots', {
      detail: { type, slotNumber: state.lastSlotNumber, unlocked: state.slotUnlocked, pin: state.issuedPin, ...extra }
    }));
    try {
      window.postMessage({
        source: 'royal-mirage-pin-slots-bridge',
        type,
        slotNumber: state.lastSlotNumber,
        unlocked: state.slotUnlocked,
        pin: state.issuedPin,
        credits: state.slotCredits,
        eWallet: state.mobileAccountBalance,
        ...extra
      }, '*');
    } catch (_) {}
  }

  /* ---------- Styles & Modal/RPG Host Injection ---------- */
  function ensureHostElements() {
    if (!document.getElementById('rmPinSlotsStyle')) {
      const style = document.createElement('style');
      style.id = 'rmPinSlotsStyle';
      style.textContent = `
        .rm-modal-backdrop{position:fixed;inset:0;z-index:120;background:rgba(3,7,18,.82);backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;padding:14px}
        .rm-modal-backdrop.open{display:flex}
        .rm-modal-card{width:100%;max-width:560px;background:#0f172a;border:1px solid rgba(6,182,212,.6);border-radius:22px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,.85);max-height:90vh;overflow-y:auto;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
        .rm-modal-hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,.25);padding-bottom:10px;margin-bottom:12px}
        .rm-modal-hdr h2{font-size:.96rem;font-weight:800;margin:0}
        .rm-modal-close{background:#1e293b;border:1px solid rgba(148,163,184,.35);color:#f8fafc;width:30px;height:30px;border-radius:50%;cursor:pointer}
        .rm-info{background:#1e293b;border:1px solid rgba(148,163,184,.25);border-radius:12px;padding:11px;margin-bottom:10px;font-size:.78rem;line-height:1.42;color:#cbd5e1}
        .rm-pin-box{background:#070c17;border:2px solid #ef4444;border-radius:14px;padding:12px;text-align:center;margin-bottom:10px}
        .rm-pin-big{font-family:ui-monospace,Menlo,monospace;font-size:1.95rem;font-weight:900;letter-spacing:.22em;margin:4px 0}
        .rm-btn{width:100%;background:linear-gradient(135deg,#06b6d4,#0284c7);color:#03151c;border:none;border-radius:11px;padding:10px 12px;font-size:.8rem;font-weight:900;cursor:pointer;margin-bottom:7px;text-align:center}
        .rm-btn.emerald{background:linear-gradient(135deg,#10b981,#059669);color:#021a11}
        .rm-btn.amber{background:linear-gradient(135deg,#f59e0b,#d97706);color:#1c1002}
        .rm-btn.danger{background:linear-gradient(135deg,#dc2626,#991b1b);color:#fff}
        .rm-btn.secondary{background:#1e293b;border:1px solid rgba(148,163,184,.3);color:#f8fafc}
        .rm-keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;max-width:240px;margin:8px auto}
        .rm-key{background:#1e293b;border:1px solid rgba(148,163,184,.3);color:#fff;font-family:ui-monospace,monospace;font-size:1.05rem;font-weight:800;padding:10px 0;border-radius:10px;cursor:pointer}
        .rm-phone{background:#060c18;border:4px solid #334155;border-radius:30px;padding:12px 14px 16px;max-width:380px;margin:0 auto;color:#f8fafc}
        .rm-phone.penumbra{background:#050505;border-color:#20C20E;font-family:"Courier New",monospace;color:#20C20E}
        .rm-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:10px 0}
        .rm-tile{background:#0f172a;border:1px solid rgba(148,163,184,.28);border-radius:16px;padding:14px 10px;color:#f8fafc;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:.76rem;font-weight:800}
        .rm-pen-btn{background:#000;border:1px solid #20C20E;color:#20C20E;padding:8px 10px;cursor:pointer;font-family:"Courier New",monospace;font-weight:700;text-transform:uppercase;font-size:.7rem;width:100%;margin-bottom:6px;border-radius:4px}
        .rm-pen-btn:hover:not(:disabled){background:#20C20E;color:#000}
        .rm-pen-btn:disabled{background:#111;border-color:#444;color:#666;cursor:not-allowed}
        .rm-pen-btn.cyan{border-color:#00FFFF;color:#00FFFF}
        .rm-pen-btn.amber{border-color:#FFAA00;color:#FFAA00}
        .rm-pen-btn.red{border-color:#ff3b30;color:#ff3b30}
        .rm-pen-in{background:#111;border:1px solid #333;color:#20C20E;padding:7px;font-family:"Courier New",monospace;font-size:.74rem;margin-bottom:6px;width:100%;text-align:center}
        .rm-satse-nav{display:flex;gap:3px;flex-wrap:wrap;margin-bottom:8px}
        .rm-satse-nav button{flex:1 1 calc(33% - 3px);padding:5px 2px;font-size:.54rem;background:#111;color:#20C20E;border:1px solid #20C20E;cursor:pointer;font-family:"Courier New",monospace}
        .rm-satse-nav button.active{background:#20C20E;color:#000;font-weight:700}
        .rm-satse-box{border:1px solid #333;padding:8px;margin-bottom:8px;border-radius:6px;background:#080808;text-align:left;font-size:.66rem;line-height:1.45}
        .rm-rpg-backdrop{position:fixed;inset:0;z-index:115;background:linear-gradient(to top,rgba(2,6,16,.88),rgba(2,6,16,.2));display:none;flex-direction:column;justify-content:flex-end;align-items:center;padding:16px}
        .rm-rpg-backdrop.open{display:flex}
        .rm-rpg-box{width:100%;max-width:680px;background:rgba(8,12,22,.95);border:2px solid rgba(251,191,36,.75);border-radius:14px;padding:16px 18px;color:#f8fafc}
        .rm-rpg-opt{width:100%;background:rgba(15,23,42,.85);border:1px solid rgba(148,163,184,.25);border-left:4px solid #fbbf24;border-radius:8px;padding:9px 12px;color:#f8fafc;font-size:.84rem;font-weight:700;text-align:left;cursor:pointer;margin-bottom:6px}
        .rm-toast{position:fixed;top:92px;left:50%;transform:translateX(-50%);z-index:130;background:#0f172a;border:1px solid #06b6d4;color:#fff;padding:9px 16px;border-radius:12px;font-size:.78rem;font-weight:700;display:none}
      `;
      document.head.appendChild(style);
    }

    if (!document.getElementById('rmPinModalBackdrop')) {
      const m = document.createElement('div');
      m.id = 'rmPinModalBackdrop';
      m.className = 'rm-modal-backdrop';
      m.innerHTML = `<div class="rm-modal-card"><div class="rm-modal-hdr"><h2 id="rmPinModalTitle">Terminal</h2><button class="rm-modal-close" id="rmPinModalClose">✕</button></div><div id="rmPinModalBody"></div></div>`;
      m.addEventListener('click', (e) => { if (e.target === m) closeModal(); });
      document.body.appendChild(m);
      document.getElementById('rmPinModalClose').addEventListener('click', closeModal);
    }

    if (!document.getElementById('rmRpgBackdrop')) {
      const r = document.createElement('div');
      r.id = 'rmRpgBackdrop';
      r.className = 'rm-rpg-backdrop';
      r.innerHTML = `<div class="rm-rpg-box" id="rmRpgBox"></div>`;
      r.addEventListener('click', (e) => { if (e.target === r) closeRpg(); });
      document.body.appendChild(r);
    }

    if (!document.getElementById('toastBox')) {
      const t = document.createElement('div');
      t.id = 'toastBox';
      t.className = 'rm-toast';
      document.body.appendChild(t);
    }
  }

  function closeModal() {
    const el = document.getElementById('rmPinModalBackdrop');
    if (el) el.classList.remove('open');
  }

  function closeRpg() {
    const el = document.getElementById('rmRpgBackdrop');
    if (el) el.classList.remove('open');
  }

  /* ---------- 3D Cabinet Texture & Spin Sync ---------- */
  function getPinSlotEntries() {
    const g = window.GTA7 || {};
    if (Array.isArray(g._pinSlotMeshes)) return g._pinSlotMeshes;
    if (g.WorldVenues && Array.isArray(g.WorldVenues.pinSlotMeshes)) return g.WorldVenues.pinSlotMeshes;
    return [];
  }

  function syncAll3DCabinets() {
    const entries = getPinSlotEntries();
    entries.forEach((entry) => {
      const slotNum = entry.slotNumber || entry.slotNum || 1;
      const anim = state.spinAnimBySlot[slotNum] || { spinning: false, reelIndices: [0, 2, 4], lastWin: 0 };
      const unlocked = state.slotUnlocked && (!state.pinBoundSlot || state.pinBoundSlot === slotNum);
      const paused = state.matPausedSlot === slotNum;

      if (entry.ctx && entry.tex) {
        const ctx = entry.ctx;
        const w = entry.canvas ? entry.canvas.width : 256;
        const h = entry.canvas ? entry.canvas.height : 256;
        const borderCol = anim.spinning ? '#facc15' : unlocked ? '#10b981' : paused ? '#f59e0b' : '#ef4444';

        ctx.fillStyle = '#070b16';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = Math.max(6, w * 0.035);
        ctx.strokeRect(6, 6, w - 12, h - 12);

        ctx.fillStyle = unlocked ? '#059669' : paused ? '#d97706' : '#dc2626';
        ctx.fillRect(14, 14, w - 28, h * 0.18);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(w * 0.08)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`PIN #0${slotNum}`, w / 2, h * 0.26);

        const label = anim.spinning ? 'SPINNING' : unlocked ? 'UNLOCKED' : paused ? 'PAUSED' : 'LOCKED';
        ctx.fillStyle = anim.spinning ? '#fef08a' : unlocked ? '#6ee7b7' : '#fca5a5';
        ctx.font = `bold ${Math.round(w * 0.1)}px monospace`;
        ctx.fillText(label, w / 2, h * 0.48);

        const reels = anim.reelIndices.map((i) => REEL_SYMBOLS[i % REEL_SYMBOLS.length]).join(' | ');
        ctx.fillStyle = '#38bdf8';
        ctx.font = `bold ${Math.round(w * 0.075)}px sans-serif`;
        ctx.fillText(unlocked || anim.spinning ? reels : '£12 / SPIN • £10 CAP', w / 2, h * 0.68);

        ctx.fillStyle = anim.lastWin > 0 ? '#6ee7b7' : '#94a3b8';
        ctx.font = `bold ${Math.round(w * 0.062)}px monospace`;
        ctx.fillText(anim.lastWin > 0 ? `WIN +£${anim.lastWin.toFixed(2)}` : `BAL £${state.slotCredits.toFixed(2)}`, w / 2, h * 0.86);

        entry.tex.needsUpdate = true;
      }

      if (entry.lockHeader && entry.lockHeader.material) {
        entry.lockHeader.material.color.setHex(unlocked ? 0x10b981 : paused ? 0xf59e0b : 0xef4444);
      }
      if (entry.matMesh && entry.matMesh.material) {
        entry.matMesh.material.color.setHex(unlocked ? 0x10b981 : 0xf59e0b);
      }
    });
  }

  /* ---------- Modal Views ---------- */
  function openModal(type, slotNum = 1) {
    ensureHostElements();
    state.lastSlotNumber = Number(slotNum) || 1;
    const backdrop = document.getElementById('rmPinModalBackdrop');
    const titleEl = document.getElementById('rmPinModalTitle');
    const bodyEl = document.getElementById('rmPinModalBody');
    backdrop.classList.add('open');

    if (type === 'phone' || type === 'portal') {
      titleEl.textContent = '📱 PENUMBRA OS // S.A.S.E & MOBILE';
      if (type === 'portal') getActivePhone().screen = 'satse';
      renderPhone(bodyEl);
    } else if (type === 'wallet') {
      titleEl.textContent = '👛 Back-Pocket Wallet';
      renderWallet(bodyEl);
    } else if (type === 'phoneShop') {
      titleEl.textContent = '📲 Mobile Express — Pick a Phone';
      renderPhoneShop(bodyEl);
    } else if (type === 'barberShop') {
      titleEl.textContent = '💈 Sharp Cuts — Styling';
      renderBarber(bodyEl);
    } else if (type === 'cashOutMachine') {
      titleEl.textContent = '💵 Guest Cash-Out Machine';
      renderCashOut(bodyEl);
    } else if (type === 'currentSystemSlot') {
      titleEl.textContent = `🎰 Current System #0${state.lastSlotNumber}`;
      renderLegacySlot(bodyEl, 'currentSystem', state.lastSlotNumber);
    } else if (type === 'luckyStarSlot') {
      titleEl.textContent = `🎰 Lucky Star Arcade #0${state.lastSlotNumber}`;
      renderLegacySlot(bodyEl, 'luckyStar', state.lastSlotNumber);
    } else {
      titleEl.textContent = `🔒 Pin-Protected Slot #0${state.lastSlotNumber}`;
      renderSlot(bodyEl, state.lastSlotNumber);
    }
  }

  function renderSlot(el, slotNum) {
    if (!state.slotUnlocked) {
      const canQuick = Boolean(state.checkedIn && state.issuedPin && !state.pinExpiredFromSystem && (!state.pinConsumedOnce || state.reentryWindowSeconds > 0));
      el.innerHTML = `
        <div class="rm-pin-box">
          <div style="font-size:.74rem;font-weight:800;color:#fca5a5">${state.pinExpiredFromSystem ? '⌛ PIN EXPIRED — CHECK IN AGAIN' : `🔒 SLOT #0${slotNum} LOCKED — ENTER 4-DIGIT PIN`}</div>
          <div class="rm-pin-big">${escapeHtml(state.enteredPin.padEnd(4, '•'))}</div>
          <div style="font-size:.72rem;color:#cbd5e1">30m timer starts on unlock • £12/spin • £10 max win</div>
        </div>
        ${canQuick ? `<button class="rm-btn emerald" id="rmQuickPin">⚡ Enter Issued PIN (${escapeHtml(state.issuedPin)})</button>` : ''}
        <div class="rm-keypad">
          ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="rm-key" data-d="${n}">${n}</button>`).join('')}
          <button class="rm-key" data-act="clr">CLR</button>
          <button class="rm-key" data-d="0">0</button>
          <button class="rm-key" data-act="ok">OK</button>
        </div>
      `;
      el.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
        if (state.enteredPin.length < 4) {
          state.enteredPin += b.dataset.d;
          if (state.enteredPin.length === 4) verifyPin(slotNum);
          else renderSlot(el, slotNum);
        }
      }));
      el.querySelector('[data-act="clr"]')?.addEventListener('click', () => { state.enteredPin = ''; renderSlot(el, slotNum); });
      el.querySelector('[data-act="ok"]')?.addEventListener('click', () => verifyPin(slotNum));
      document.getElementById('rmQuickPin')?.addEventListener('click', () => { state.enteredPin = state.issuedPin; verifyPin(slotNum); });
      return;
    }

    const mins = Math.floor(state.pinSessionSecondsRemaining / 60);
    const secs = Math.floor(state.pinSessionSecondsRemaining % 60).toString().padStart(2, '0');
    el.innerHTML = `
      <div class="rm-info" style="border-color:#10b981">
        <strong>🔓 Slot #0${slotNum} Unlocked</strong> • Timer: <strong>${mins}:${secs}</strong><br/>
        Credits: <strong>£${state.slotCredits.toFixed(2)}</strong> • eWallet: <strong>£${state.mobileAccountBalance}</strong> • Cash: <strong>£${state.cashWallet}</strong>
      </div>
      ${state.checkedInAsMember ? `<button class="rm-btn" id="rmPush25">📲 Push £25 from eWallet</button>` : ''}
      <button class="rm-btn amber" id="rmInsCash">💷 Insert Cash (+£10)</button>
      <button class="rm-btn emerald" id="rmSpin12">🎰 Spin Reels (£12)</button>
      ${!state.checkedInAsMember ? `<button class="rm-btn secondary" id="rmVoucher">🎟️ Cash Out (Guest Voucher)</button>` : ''}
      <button class="rm-btn danger" id="rmLock">🔒 End Session</button>
    `;
    document.getElementById('rmPush25')?.addEventListener('click', () => {
      if (state.mobileAccountBalance < 25) return toast('Top up eWallet in Penumbra OS first.');
      state.mobileAccountBalance -= 25; state.slotCredits += 25; logPocket('eWallet → Slot', '-£25', 'amber'); renderSlot(el, slotNum); syncAll3DCabinets();
    });
    document.getElementById('rmInsCash')?.addEventListener('click', () => {
      if (state.cashWallet < 10) return toast('No cash left.');
      state.cashWallet -= 10; state.slotCredits += 10; logPocket(`Slot #0${slotNum} Cash`, '-£10', 'red'); renderSlot(el, slotNum); syncAll3DCabinets();
    });
    document.getElementById('rmSpin12')?.addEventListener('click', () => { spinSlot(slotNum); renderSlot(el, slotNum); });
    document.getElementById('rmVoucher')?.addEventListener('click', () => {
      if (state.slotCredits <= 0) return toast('No credits to cash out.');
      state.guestCashVoucher = { code: 'VCH-' + Math.floor(100000 + Math.random() * 900000), amount: state.slotCredits, slotNumber: slotNum };
      state.slotCredits = 0; state.slotUnlocked = false; state.pinExpiredFromSystem = true; state.issuedPin = null;
      toast(`🎟️ Printed Guest Voucher £${state.guestCashVoucher.amount.toFixed(2)}.`);
      syncAll3DCabinets(); closeModal();
    });
    document.getElementById('rmLock')?.addEventListener('click', () => {
      if (state.checkedInAsMember && state.slotCredits > 0) { state.mobileAccountBalance += state.slotCredits; }
      state.slotCredits = 0; state.slotUnlocked = false; state.pinSessionSecondsRemaining = 0; state.pinExpiredFromSystem = true; state.issuedPin = null;
      syncAll3DCabinets(); closeModal();
    });
  }

  function verifyPin(slotNum) {
    if (state.pinExpiredFromSystem || !state.issuedPin) {
      state.enteredPin = '';
      toast('⌛ PIN expired — check in at Reception or Penumbra OS.');
      return renderSlot(document.getElementById('rmPinModalBody'), slotNum);
    }
    if (state.enteredPin === state.issuedPin) {
      const wasReentry = state.pinConsumedOnce && state.reentryWindowSeconds > 0;
      state.slotUnlocked = true;
      state.matPausedSlot = null;
      state.enteredPin = '';
      startThirtyMinPinSession(slotNum);
      if (wasReentry) { state.pinExpiredFromSystem = true; state.issuedPin = null; }
      toast(`🔓 Slot #0${slotNum} unlocked! 30m timer started.`);
      syncAll3DCabinets();
      emitBridgeState('slot_unlocked', { slotNumber: slotNum });
    } else {
      state.enteredPin = '';
      toast('🚫 Invalid PIN.');
    }
    renderSlot(document.getElementById('rmPinModalBody'), slotNum);
  }

  function spinSlot(slotNum = 1) {
    if (!state.slotUnlocked) {
      openModal('slot', slotNum);
      return false;
    }
    const SPIN_COST = 12;
    const MAX_WIN = 10;
    if (state.slotCredits < SPIN_COST) {
      if (state.checkedInAsMember && state.mobileAccountBalance >= SPIN_COST) {
        state.mobileAccountBalance -= SPIN_COST;
        state.slotCredits += SPIN_COST;
      } else if (state.cashWallet >= 10) {
        state.cashWallet -= 10;
        state.slotCredits += 10;
        if (state.slotCredits < SPIN_COST) { toast('Insert more cash or push from eWallet (£12/spin).'); return false; }
      } else {
        toast('Insufficient credits (£12/spin).');
        return false;
      }
    }

    state.slotCredits -= SPIN_COST;
    const win = Math.random() < 0.35 ? Math.min(MAX_WIN, [2, 4, 5, 10][Math.floor(Math.random() * 4)]) : 0;
    if (win > 0) {
      if (state.checkedInAsMember) state.mobileAccountBalance += win;
      else state.slotCredits += win;
      state.netSessionSpend += win;
      logPocket(`Slot #0${slotNum} Win`, `+£${win}`, 'green');
    } else {
      state.netSessionSpend -= SPIN_COST;
      logPocket(`Slot #0${slotNum} Spin`, `-£${SPIN_COST}`, 'info');
    }

    const anim = {
      spinning: true,
      reelIndices: [Math.floor(Math.random() * 6), Math.floor(Math.random() * 6), Math.floor(Math.random() * 6)],
      lastWin: win,
      ticksLeft: 16
    };
    state.spinAnimBySlot[slotNum] = anim;
    syncAll3DCabinets();

    const iv = setInterval(() => {
      anim.ticksLeft -= 1;
      anim.reelIndices = anim.reelIndices.map((r) => (r + 1) % REEL_SYMBOLS.length);
      if (anim.ticksLeft <= 0) {
        clearInterval(iv);
        anim.spinning = false;
        if (win > 0) anim.reelIndices = [4, 4, 4];
      }
      syncAll3DCabinets();
    }, 65);

    emitBridgeState('slot_spin', { slotNumber: slotNum, cost: SPIN_COST, win });
    return true;
  }

  function renderPhone(el) {
    const p = getActivePhone();
    const isPen = !['phoneHome', 'ieBrowser', 'contacts', 'sms'].includes(p.screen);
    let inner = '';

    if (p.screen === 'phoneHome') {
      inner = `
        <div style="text-align:center;font-weight:900;margin-bottom:6px">PHONE HOME</div>
        <div class="rm-grid">
          <button class="rm-tile" data-nav="ieBrowser">🌐<span>Internet Explorer</span></button>
          <button class="rm-tile" data-nav="contacts">📇<span>Contacts</span></button>
          <button class="rm-tile" data-nav="sms">💬<span>SMS (Dave)</span></button>
          <button class="rm-tile" data-nav="close">📱<span>Lock Phone</span></button>
        </div>
      `;
    } else if (p.screen === 'ieBrowser') {
      inner = `
        <div style="font-size:.75rem;color:#38bdf8;margin-bottom:6px">🌐 IE FAVOURITES</div>
        <button class="rm-pen-btn" data-nav="${isIdentityExcluded() ? 'lockdown' : 'dashboard'}">★ PENUMBRA OS v70.1 (ioii.io) ▶</button>
        <button class="rm-btn secondary" data-nav="phoneHome">◀ Back</button>
      `;
    } else if (p.screen === 'lockdown') {
      inner = `
        <div style="border:2px solid #ff3b30;border-radius:14px;padding:12px;color:#ff3b30;text-align:center;margin-bottom:8px">
          <div><strong>FLAGGED — SELF-EXCLUDED</strong></div>
          <div style="font-size:.66rem;color:#ff8877;margin-top:4px">${escapeHtml(state.satseDuration)} lock active.</div>
        </div>
        <button class="rm-pen-btn amber" data-nav="satse">S.A.S.E PORTAL</button>
        <button class="rm-pen-btn red" id="rmResetExcl">RESET DEMO</button>
      `;
    } else if (p.screen === 'deposit') {
      inner = `
        <div style="text-align:center;font-size:.72rem;margin-bottom:8px">Bank £${state.bankBalance} • eWallet £${state.mobileAccountBalance} • 28d £${state.monthlyDeposited28d}/£${state.monthlyLimit28d}</div>
        <button class="rm-pen-btn" data-top="10">BANK TRANSFER +£10</button>
        <button class="rm-pen-btn" data-top="20">BANK TRANSFER +£20</button>
        <button class="rm-pen-btn" data-top="50">BANK TRANSFER +£50</button>
        <button class="rm-pen-btn" data-nav="dashboard">BACK</button>
      `;
    } else if (p.screen === 'satse') {
      const t = p.satseTab;
      const tabs = [['dash','STATUS'],['form','EXCLUDE'],['venues','VENUES'],['notify','ALERT'],['history','LOG'],['track','TRACK'],['support','HELP'],['consent','ADS'],['freedom','INFO']];
      let body = '';
      if (t === 'dash') body = `<div class="rm-satse-box">Status: <strong>${isIdentityExcluded() ? `Excluded (${escapeHtml(state.satseDuration)})` : 'Active'}</strong>${state.satseExpiryStr ? `<br/>Exp: ${escapeHtml(state.satseExpiryStr)}` : ''}</div>`;
      else if (t === 'form') body = `<div class="rm-satse-box"><select class="rm-pen-in" id="rmSatseDur"><option>6 Months</option><option selected>1 Year</option><option>5 Years</option><option>Indefinite</option></select><button class="rm-pen-btn red" id="rmConfirmExcl">CONFIRM EXCLUSION</button></div>`;
      else body = `<div class="rm-satse-box">S.A.S.E Registry synced (${state.satseCustomVenues.length} venues • ${state.satseHistory.length} logs).</div>`;
      inner = `<div class="rm-satse-nav">${tabs.map(([id,lbl]) => `<button class="${t===id?'active':''}" data-stab="${id}">${lbl}</button>`).join('')}</div>${body}<button class="rm-pen-btn" data-nav="${isIdentityExcluded()?'lockdown':'dashboard'}">BACK</button>`;
    } else if (p.screen === 'contacts') {
      inner = state.contacts.map(c => `<div class="rm-satse-box" style="display:flex;justify-content:space-between;align-items:center"><span>${c.avatar} <b>${c.name}</b></span><button class="rm-key" style="padding:4px 8px;font-size:.65rem" data-sms="${c.id}">SMS</button></div>`).join('') + `<button class="rm-btn secondary" data-nav="phoneHome">◀ Home</button>`;
    } else if (p.screen === 'sms') {
      const cid = p.selectedContactId || 'dave';
      const thread = state.smsThreads[cid] || [];
      inner = `
        <div class="rm-satse-box" style="max-height:130px;overflow-y:auto">${thread.map(m => `<div><b>${m.sender}:</b> ${escapeHtml(m.text)}</div>`).join('') || 'No SMS yet.'}</div>
        <input class="rm-pen-in" id="rmSmsIn" placeholder="Text Dave (e.g. can you unlock?)">
        <button class="rm-pen-btn" id="rmSmsSend">SEND SMS</button>
        <button class="rm-btn secondary" data-nav="phoneHome">◀ Home</button>
      `;
    } else {
      const rem = Math.max(0, state.monthlyLimit28d - state.monthlyDeposited28d);
      inner = `
        <div class="rm-satse-box">
          <div>Member: <strong>${escapeHtml(getMemberDisplayName())}</strong></div>
          <div>eWallet: <strong>£${state.mobileAccountBalance}</strong> • Bank: £${state.bankBalance}</div>
          <div>28d Left: <strong>£${rem}</strong> • PIN: <strong>${escapeHtml(state.issuedPin || 'NONE')}</strong></div>
        </div>
        <button class="rm-pen-btn cyan" id="rmRegSync">${state.isRegisteredMember ? 'REFRESH CHECK-IN (WI-FI)' : 'REGISTER & ISSUE PIN'}</button>
        <button class="rm-pen-btn" data-nav="deposit">TOP UP VIA BANKING APP</button>
        <button class="rm-pen-btn amber" data-nav="satse">S.A.S.E SELF-EXCLUSION PORTAL</button>
        <button class="rm-pen-btn" data-nav="phoneHome">PHONE HOME</button>
      `;
    }

    el.innerHTML = `<div class="rm-phone ${isPen ? 'penumbra' : ''}">${inner}</div>`;
    el.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.nav === 'close') return closeModal();
      p.screen = b.dataset.nav; renderPhone(el);
    }));
    el.querySelectorAll('[data-stab]').forEach(b => b.addEventListener('click', () => { p.satseTab = b.dataset.stab; renderPhone(el); }));
    el.querySelectorAll('[data-sms]').forEach(b => b.addEventListener('click', () => { p.selectedContactId = b.dataset.sms; p.screen = 'sms'; renderPhone(el); }));
    el.querySelectorAll('[data-top]').forEach(b => b.addEventListener('click', () => {
      const amt = Number(b.dataset.top);
      if (state.monthlyDeposited28d + amt > state.monthlyLimit28d) return toast('Exceeds 28-day limit.');
      if (state.bankBalance < amt) return toast('Insufficient bank balance.');
      state.bankBalance -= amt; state.monthlyDeposited28d += amt; state.mobileAccountBalance += amt;
      logPocket(`Bank Top-Up +£${amt}`, `+£${amt}`, 'green'); p.screen = 'dashboard'; renderPhone(el);
    }));
    document.getElementById('rmConfirmExcl')?.addEventListener('click', () => {
      activateExclusionEverywhere('S.A.S.E Portal', document.getElementById('rmSatseDur')?.value || '1 Year');
      renderPhone(el);
    });
    document.getElementById('rmResetExcl')?.addEventListener('click', () => {
      state.isSelfExcluded = false; state.excludedIdentityLocked = false; p.lockedFromSelfExclusion = false; p.screen = 'phoneHome';
      toast('🔓 Demo exclusion reset.'); syncAll3DCabinets(); renderPhone(el);
    });
    document.getElementById('rmRegSync')?.addEventListener('click', () => {
      if (isIdentityExcluded()) { p.screen = 'lockdown'; return renderPhone(el); }
      state.isRegisteredMember = true; state.checkedIn = true; state.checkedInAsMember = true; state.webLoggedIn = true;
      state.webAccount = state.webAccount || { ...PREFILLED_MEMBER_DETAILS };
      if (!state.issuedPin || state.pinExpiredFromSystem) issueFreshPinSession(String(Math.floor(1000 + Math.random() * 9000)));
      toast(`✅ Checked in! PIN: ${state.issuedPin}`); syncAll3DCabinets(); renderPhone(el);
    });
    document.getElementById('rmSmsSend')?.addEventListener('click', () => {
      const inp = document.getElementById('rmSmsIn');
      const txt = inp?.value.trim(); if (!txt) return;
      const cid = p.selectedContactId || 'dave';
      state.smsThreads[cid].push({ sender: 'me', text: txt }); inp.value = '';
      const reply = /unlock|pin|slot|bookie/i.test(txt)
        ? (state.daveSaidNoToAsk ? 'Fine, heading over outside now.' : 'No mate, not unlocking a machine for you.')
        : 'Sound mate, catch you later.';
      state.daveSaidNoToAsk = true;
      state.smsThreads[cid].push({ sender: 'dave', text: reply });
      renderPhone(el);
    });
  }

  function renderWallet(el) {
    el.innerHTML = `
      <div class="rm-info">Cash Wallet: <strong>£${state.cashWallet}</strong> • Bank: <strong>£${state.bankBalance}</strong> • eWallet: <strong>£${state.mobileAccountBalance}</strong></div>
      <div class="rm-info">Guest Voucher: <strong>${state.guestCashVoucher ? `${state.guestCashVoucher.code} (£${state.guestCashVoucher.amount})` : 'NONE'}</strong></div>
      <button class="rm-btn secondary" id="rmCloseW">Put Back</button>
    `;
    document.getElementById('rmCloseW')?.addEventListener('click', closeModal);
  }

  function renderPhoneShop(el) {
    el.innerHTML = PHONE_SHOP_CATALOG.map(m => `<button class="rm-btn" data-buy="${m.id}">📲 ${m.name} — £${m.price}</button>`).join('') + `<div class="rm-info">Bought: ${state.additionalPhonesBought}/${state.maxAdditionalPhones}</div>`;
    el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const item = PHONE_SHOP_CATALOG.find(x => x.id === b.dataset.buy);
      if (!item) return;
      if (state.additionalPhonesBought >= state.maxAdditionalPhones) return toast('Max 1 extra phone reached.');
      if (state.cashWallet < item.price) return toast('Not enough cash.');
      state.cashWallet -= item.price; state.additionalPhonesBought += 1; state.phoneType = item.name; state.activePhoneId = 'extra';
      toast(`📲 Bought ${item.name}.`); closeModal();
    }));
  }

  function renderBarber(el) {
    el.innerHTML = `
      <button class="rm-btn" id="rmCap">${state.hasLowCap ? 'Remove Low Cap' : 'Put On Low Cap'}</button>
      <button class="rm-btn amber" id="rmShades">${state.hasSunglasses ? 'Remove Sunglasses' : 'Put On Sunglasses'}</button>
    `;
    document.getElementById('rmCap')?.addEventListener('click', () => { state.hasLowCap = !state.hasLowCap; closeModal(); });
    document.getElementById('rmShades')?.addEventListener('click', () => { state.hasSunglasses = !state.hasSunglasses; closeModal(); });
  }

  function renderCashOut(el) {
    if (!state.guestCashVoucher) {
      el.innerHTML = `<div class="rm-info">No Guest Cash-Out Voucher held.</div>`;
      return;
    }
    el.innerHTML = `
      <div class="rm-info">Voucher <strong>${state.guestCashVoucher.code}</strong> — <strong>£${state.guestCashVoucher.amount.toFixed(2)}</strong></div>
      <button class="rm-btn emerald" id="rmRedeem">💵 Dispense Cash</button>
    `;
    document.getElementById('rmRedeem')?.addEventListener('click', () => {
      state.cashWallet += state.guestCashVoucher.amount; state.guestCashVoucher = null;
      toast('💵 Voucher redeemed.'); closeModal();
    });
  }

  function renderLegacySlot(el, venue, slotNum) {
    const bal = venue === 'currentSystem' ? state.currentSystemCredits : state.luckyStarCredits;
    el.innerHTML = `
      <div class="rm-info">${venue === 'currentSystem' ? 'Current System (Face Book & iPad)' : 'Lucky Star Arcade (Flash-ID Member)'} • Credits: <strong>£${bal.toFixed(2)}</strong></div>
      <button class="rm-btn amber" id="rmLegCash">💷 Insert Cash (+£10)</button>
      <button class="rm-btn secondary" id="rmLegClose">Step Away</button>
    `;
    document.getElementById('rmLegCash')?.addEventListener('click', () => {
      if (state.cashWallet < 10) return toast('No cash.');
      state.cashWallet -= 10;
      if (venue === 'currentSystem') state.currentSystemCredits += 10; else state.luckyStarCredits += 10;
      renderLegacySlot(el, venue, slotNum);
    });
    document.getElementById('rmLegClose')?.addEventListener('click', closeModal);
  }

  function openRpgReception(flow = 'main') {
    ensureHostElements();
    state.venueFlow = flow;
    state.venueStage = 'main';
    const bd = document.getElementById('rmRpgBackdrop');
    const box = document.getElementById('rmRpgBox');
    bd.classList.add('open');

    const title = flow === 'currentSystemDesk' ? '📖 Current System Desk' : flow === 'luckyStarDesk' ? '🪪 Lucky Star Desk' : '🛡️ Receptionist';
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;color:#fbbf24;font-weight:900"><span>${title}</span><button class="rm-modal-close" id="rmRpgX">✕</button></div>
      <div style="margin-bottom:10px">${state.rpgReplyText}</div>
      <button class="rm-rpg-opt" id="rmGuestIn">◆ Check in as Guest (Issues 4-digit PIN)</button>
      <button class="rm-rpg-opt" id="rmMemIn">◆ Check in as Member (Issues 4-digit PIN)</button>
      <button class="rm-rpg-opt" id="rmExclDesk">◆ Self-Exclude at Front Desk (1 Year)</button>
    `;
    document.getElementById('rmRpgX')?.addEventListener('click', closeRpg);
    document.getElementById('rmGuestIn')?.addEventListener('click', () => {
      if (isIdentityExcluded()) return toast('🚫 Flagged: Self-excluded match.');
      state.checkedIn = true; state.checkedInAsMember = false;
      issueFreshPinSession(String(Math.floor(1000 + Math.random() * 9000)));
      toast(`✅ Guest PIN issued: ${state.issuedPin}`); syncAll3DCabinets(); closeRpg();
    });
    document.getElementById('rmMemIn')?.addEventListener('click', () => {
      if (isIdentityExcluded()) return toast('🚫 Flagged: Self-excluded match.');
      state.isRegisteredMember = true; state.checkedIn = true; state.checkedInAsMember = true;
      issueFreshPinSession(String(Math.floor(1000 + Math.random() * 9000)));
      toast(`✅ Member PIN issued: ${state.issuedPin}`); syncAll3DCabinets(); closeRpg();
    });
    document.getElementById('rmExclDesk')?.addEventListener('click', () => {
      activateExclusionEverywhere('Front Desk', '1 Year'); closeRpg();
    });
  }

  /* ---------- Bridge API & Timers ---------- */
  setInterval(() => {
    if (state.slotUnlocked && state.pinSessionSecondsRemaining > 0) {
      state.pinSessionSecondsRemaining -= 1;
      if (state.pinSessionSecondsRemaining <= 0) triggerThirtyMinLock();
    }
    if (!state.slotUnlocked && state.reentryWindowSeconds > 0) {
      state.reentryWindowSeconds = Math.max(0, state.reentryWindowSeconds - 1);
      if (state.reentryWindowSeconds === 0) {
        state.pinExpiredFromSystem = true;
        state.issuedPin = null;
        syncAll3DCabinets();
      }
    }
  }, 1000);

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'pin_slots_init' || d.type === 'royal_mirage_slots_init') {
      if (typeof d.balance === 'number') state.cashWallet = Math.max(state.cashWallet, d.balance);
      if (typeof d.pin === 'string' && d.pin) issueFreshPinSession(d.pin);
      syncAll3DCabinets();
    } else if (d.type === 'pin_slots_unlock') {
      const slot = Number(d.slotNumber || d.slotNum || 1);
      state.slotUnlocked = true;
      startThirtyMinPinSession(slot);
      syncAll3DCabinets();
    } else if (d.type === 'pin_slots_mat_pause') {
      state.matPausedSlot = Number(d.slotNumber || 1);
      state.slotUnlocked = false;
      state.matAlertActive = true;
      state.matAlertSlot = state.matPausedSlot;
      syncAll3DCabinets();
    } else if (d.type === 'pin_slots_mat_resume') {
      state.matPausedSlot = null;
      state.slotUnlocked = true;
      syncAll3DCabinets();
    }
  });

  window.RoyalMiragePinSlotsBridge = {
    state,
    openModal,
    closeModal,
    openRpgReception,
    spinSlot,
    verifyPin,
    issueFreshPinSession,
    activateExclusionEverywhere,
    syncAll3DCabinets
  };
})();
