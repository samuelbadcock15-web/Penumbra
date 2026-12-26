/* ============================================================================
 * royal-mirage-pin-slots-bridge.js
 * Unified Bridge for Royal Mirage Casino + KaleanVexPinSlotsBridge
 * ============================================================================ */
(function () {
  'use strict';

  window.GTA7 = window.GTA7 || {};

  const REEL_SYMBOLS = ['🍒', '🍋', '🔔', 'BAR', '7️⃣', '💎'];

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

  function toast(msg) {
    const el = document.getElementById('pocket-toast') || document.getElementById('toastBox');
    if (el) {
      el.textContent = msg;
      el.classList.remove('hidden');
      el.style.display = 'block';
      clearTimeout(toast._t);
      toast._t = setTimeout(() => {
        el.classList.add('hidden');
        el.style.display = 'none';
      }, 4000);
    }
    if (window.GTA7 && typeof window.GTA7.showBanner === 'function') {
      window.GTA7.showBanner(msg);
    }
  }

  function emitBridgeState(type, engine, extra = {}) {
    const p = engine.state.pinSession;
    const w = engine.state.wallet;
    const detail = {
      type,
      slotNumber: state.lastSlotNumber,
      unlocked: p.unlocked,
      pin: p.issuedPin,
      credits: p.credits,
      eWallet: w.ewallet,
      cash: w.cash,
      ...extra
    };
    window.dispatchEvent(new CustomEvent('royal-mirage:pin-slots', { detail }));
    try {
      window.postMessage({ source: 'royal-mirage-pin-slots-bridge', ...detail }, '*');
    } catch (_) {}
  }

  // Fallback class if kaleanVexPinSlotsBridge.js was not loaded first
  const EngineClass =
    window.GTA7.KaleanVexPinSlotsBridge ||
    class FallbackBridge {
      constructor(opts = {}) {
        this.onHudUpdate = opts.onHudUpdate || (() => {});
        this.onToast = opts.onToast || (() => {});
        this.onLockdown = opts.onLockdown || (() => {});
        this.onMatAlert = opts.onMatAlert || (() => {});
        this.state = {
          character: { name: 'Kalean Vex', dob: '1996-04-18', hasHat: false, hasGlasses: false },
          wallet: { cash: 100, bank: 450, ewallet: 0, monthlyLimit28d: 100, monthlyDeposited28d: 0, guestVoucher: null },
          exclusion: { isExcluded: false, identityLocked: false, duration: '1 Year', expiryStr: '' },
          pinSession: {
            checkedIn: false, asMember: false, issuedPin: null, consumedOnce: false,
            expired: false, reentrySeconds: 0, boundSlot: null, unlocked: false,
            matPausedSlot: null, seatedSlot: null, secondsRemaining: 0, credits: 0
          },
          auditLog: []
        };
      }
      log(tag, detail, level = 'info') {
        this.state.auditLog.unshift({ ts: nowTime(), tag, detail, level });
      }
      canPassScanner(source = 'Scanner') {
        const { hasHat, hasGlasses } = this.state.character;
        if (hasHat || hasGlasses) {
          this.onToast(`🚫 ${source}: Remove hat/sunglasses before biometric check.`);
          return false;
        }
        return true;
      }
      checkIn(asMember = false, source = 'Kiosk') {
        if (!this.canPassScanner(source)) return { ok: false, reason: 'HEADWEAR' };
        if (this.state.exclusion.isExcluded || this.state.exclusion.identityLocked) {
          this.onLockdown(this.state.exclusion);
          return { ok: false, reason: 'EXCLUDED' };
        }
        const pin = String(Math.floor(1000 + Math.random() * 9000));
        this.state.pinSession = {
          ...this.state.pinSession,
          checkedIn: true, asMember, issuedPin: pin, consumedOnce: false,
          expired: false, reentrySeconds: 0, boundSlot: null, unlocked: false,
          matPausedSlot: null, secondsRemaining: 0
        };
        this.onHudUpdate(this.getHudSnapshot());
        return { ok: true, pin };
      }
      unlockSlot(slotNumber, enteredPin) {
        const p = this.state.pinSession;
        if (p.expired || !p.issuedPin) return { ok: false, reason: 'EXPIRED' };
        if (p.consumedOnce && p.reentrySeconds <= 0) return { ok: false, reason: 'ALREADY_USED' };
        if (enteredPin !== p.issuedPin) return { ok: false, reason: 'BAD_PIN' };
        const wasReentry = p.consumedOnce && p.reentrySeconds > 0;
        p.boundSlot = slotNumber;
        p.unlocked = true;
        p.matPausedSlot = null;
        p.consumedOnce = true;
        p.reentrySeconds = 0;
        p.secondsRemaining = 30 * 60;
        if (wasReentry) { p.expired = true; p.issuedPin = null; }
        this.onHudUpdate(this.getHudSnapshot());
        return { ok: true, wasReentry };
      }
      activateGlobalExclusion(duration = '1 Year', source = 'S.A.S.E') {
        const ex = this.state.exclusion;
        ex.isExcluded = true; ex.identityLocked = true; ex.duration = duration;
        if (this.state.wallet.ewallet > 0) {
          this.state.wallet.cash += this.state.wallet.ewallet;
          this.state.wallet.ewallet = 0;
        }
        this.state.pinSession.checkedIn = false;
        this.state.pinSession.unlocked = false;
        this.state.pinSession.issuedPin = null;
        this.state.pinSession.secondsRemaining = 0;
        this.onLockdown(ex);
        this.onHudUpdate(this.getHudSnapshot());
      }
      tick(dt, playerOnMatSlotId = null) {
        const p = this.state.pinSession;
        if (p.unlocked && p.boundSlot && playerOnMatSlotId !== p.boundSlot && p.seatedSlot !== p.boundSlot) {
          p.matPausedSlot = p.boundSlot; p.unlocked = false;
          this.onMatAlert({ slotNumber: p.boundSlot });
          this.onHudUpdate(this.getHudSnapshot());
        } else if (p.matPausedSlot && playerOnMatSlotId === p.matPausedSlot) {
          p.matPausedSlot = null; p.unlocked = true;
          this.onHudUpdate(this.getHudSnapshot());
        }
        if (p.unlocked && p.secondsRemaining > 0) {
          p.secondsRemaining = Math.max(0, p.secondsRemaining - dt);
          if (p.secondsRemaining === 0) {
            p.unlocked = false; p.reentrySeconds = 120;
            this.onToast('🔒 30-minute PIN session locked. Re-enter once within 2m.');
            this.onHudUpdate(this.getHudSnapshot());
          }
        } else if (!p.unlocked && p.reentrySeconds > 0) {
          p.reentrySeconds = Math.max(0, p.reentrySeconds - dt);
          if (p.reentrySeconds === 0) { p.expired = true; p.issuedPin = null; this.onHudUpdate(this.getHudSnapshot()); }
        }
      }
      getHudSnapshot() {
        const p = this.state.pinSession;
        return {
          unlocked: p.unlocked,
          matPausedSlot: p.matPausedSlot,
          secondsRemaining: p.secondsRemaining,
          issuedPin: p.issuedPin,
          expired: p.expired
        };
      }
    };

  const state = {
    lastSlotNumber: 1,
    enteredPin: '',
    isRegisteredMember: false,
    webAccount: { ...PREFILLED_MEMBER_DETAILS },
    webLoggedIn: false,
    currentSystemCredits: 0,
    luckyStarCredits: 0,
    netSessionSpend: 0,
    additionalPhonesBought: 0,
    maxAdditionalPhones: 1,
    phoneType: 'Personal Smartphone',
    activePhoneId: 'personal',
    phones: {
      personal: { id: 'personal', screen: 'phoneHome', satseTab: 'dash', selectedContactId: 'dave', lockedFromSelfExclusion: false },
      extra: { id: 'extra', screen: 'phoneHome', satseTab: 'dash', selectedContactId: 'dave', lockedFromSelfExclusion: false }
    },
    satseCustomVenues: ['Royal Mirage Casino', 'Current System', 'Lucky Star Arcade'],
    satseHistory: [],
    satseTrack: [],
    contacts: [
      { id: 'dave', name: 'Dave', role: 'Mate', avatar: '🧔🏽', number: '07700 900412' },
      { id: 'sarah', name: 'Sarah', role: 'Sister', avatar: '👩🏻', number: '07700 900188' },
      { id: 'marcus', name: 'Marcus', role: 'Work Mate', avatar: '🧔🏾', number: '07700 900733' },
      { id: 'support', name: 'Safe-Play & GamCare', role: '24/7 Support', avatar: '🛡️', number: '0808 8020 133' }
    ],
    smsThreads: { dave: [], sarah: [], marcus: [], support: [] },
    daveSaidNoToAsk: false,
    pocketHistory: [{ time: nowTime(), label: 'Bridge initialized', amount: 'READY', level: 'info' }],
    spinAnimBySlot: {},
    // Compatibility getters/setters synced to engine
    get cashWallet() { return engine.state.wallet.cash; },
    set cashWallet(v) { engine.state.wallet.cash = v; },
    get bankBalance() { return engine.state.wallet.bank; },
    set bankBalance(v) { engine.state.wallet.bank = v; },
    get mobileAccountBalance() { return engine.state.wallet.ewallet; },
    set mobileAccountBalance(v) { engine.state.wallet.ewallet = v; },
    get monthlyLimit28d() { return engine.state.wallet.monthlyLimit28d; },
    get monthlyDeposited28d() { return engine.state.wallet.monthlyDeposited28d; },
    set monthlyDeposited28d(v) { engine.state.wallet.monthlyDeposited28d = v; },
    get guestCashVoucher() { return engine.state.wallet.guestVoucher; },
    set guestCashVoucher(v) { engine.state.wallet.guestVoucher = v; },
    get isSelfExcluded() { return engine.state.exclusion.isExcluded; },
    set isSelfExcluded(v) { engine.state.exclusion.isExcluded = v; },
    get excludedIdentityLocked() { return engine.state.exclusion.identityLocked; },
    set excludedIdentityLocked(v) { engine.state.exclusion.identityLocked = v; },
    get satseDuration() { return engine.state.exclusion.duration; },
    set satseDuration(v) { engine.state.exclusion.duration = v; },
    get satseExpiryStr() { return engine.state.exclusion.expiryStr; },
    set satseExpiryStr(v) { engine.state.exclusion.expiryStr = v; },
    get checkedIn() { return engine.state.pinSession.checkedIn; },
    set checkedIn(v) { engine.state.pinSession.checkedIn = v; },
    get checkedInAsMember() { return engine.state.pinSession.asMember; },
    set checkedInAsMember(v) { engine.state.pinSession.asMember = v; },
    get issuedPin() { return engine.state.pinSession.issuedPin; },
    set issuedPin(v) { engine.state.pinSession.issuedPin = v; },
    get pinConsumedOnce() { return engine.state.pinSession.consumedOnce; },
    set pinConsumedOnce(v) { engine.state.pinSession.consumedOnce = v; },
    get pinExpiredFromSystem() { return engine.state.pinSession.expired; },
    set pinExpiredFromSystem(v) { engine.state.pinSession.expired = v; },
    get reentryWindowSeconds() { return engine.state.pinSession.reentrySeconds; },
    set reentryWindowSeconds(v) { engine.state.pinSession.reentrySeconds = v; },
    get pinBoundSlot() { return engine.state.pinSession.boundSlot; },
    set pinBoundSlot(v) { engine.state.pinSession.boundSlot = v; },
    get slotUnlocked() { return engine.state.pinSession.unlocked; },
    set slotUnlocked(v) { engine.state.pinSession.unlocked = v; },
    get matPausedSlot() { return engine.state.pinSession.matPausedSlot; },
    set matPausedSlot(v) { engine.state.pinSession.matPausedSlot = v; },
    get pinSessionSecondsRemaining() { return engine.state.pinSession.secondsRemaining; },
    set pinSessionSecondsRemaining(v) { engine.state.pinSession.secondsRemaining = v; },
    get slotCredits() { return engine.state.pinSession.credits; },
    set slotCredits(v) { engine.state.pinSession.credits = v; },
    get hasLowCap() { return engine.state.character.hasHat; },
    set hasLowCap(v) { engine.state.character.hasHat = v; },
    get hasSunglasses() { return engine.state.character.hasGlasses; },
    set hasSunglasses(v) { engine.state.character.hasGlasses = v; }
  };

  const engine = new EngineClass({
    onToast: (msg) => toast(msg),
    onHudUpdate: () => {
      syncAll3DCabinets();
      emitBridgeState('hud_update', engine);
    },
    onLockdown: (ex) => {
      const p = getActivePhone();
      p.lockedFromSelfExclusion = true;
      p.screen = 'lockdown';
      toast(`🚫 Excluded (${ex.duration}).`);
      syncAll3DCabinets();
      emitBridgeState('self_excluded', engine, { duration: ex.duration });
    },
    onMatAlert: ({ slotNumber }) => {
      toast(`⚠️ Step back onto mat #0${slotNumber} to resume PIN session.`);
      syncAll3DCabinets();
      emitBridgeState('pin_slots_mat_pause', engine, { slotNumber });
    }
  });

  function getActivePhone() {
    return state.activePhoneId === 'extra' && state.additionalPhonesBought > 0
      ? state.phones.extra
      : state.phones.personal;
  }

  function isIdentityExcluded() {
    return Boolean(engine.state.exclusion.isExcluded || engine.state.exclusion.identityLocked);
  }

  function logPocket(label, amount, level = 'info') {
    state.pocketHistory.unshift({ time: nowTime(), label, amount, level });
    engine.log(label, amount, level);
  }

  function issueFreshPinSession(pinValue) {
    engine.state.pinSession = {
      ...engine.state.pinSession,
      checkedIn: true,
      issuedPin: String(pinValue),
      consumedOnce: false,
      expired: false,
      reentrySeconds: 0,
      boundSlot: null,
      unlocked: false,
      matPausedSlot: null,
      secondsRemaining: 0
    };
    syncAll3DCabinets();
    emitBridgeState('pin_issued', engine);
  }

  function activateExclusionEverywhere(sourceLabel, duration = '1 Year') {
    const exp = new Date();
    let years = 1;
    if (duration.includes('6')) years = 0.5;
    else if (duration.includes('5')) years = 5;
    else if (duration.includes('Indefinite')) years = 100;
    exp.setFullYear(exp.getFullYear() + years);
    engine.state.exclusion.expiryStr = exp.toLocaleDateString();
    engine.activateGlobalExclusion(duration, sourceLabel);
    state.satseTrack.unshift({ name: engine.state.character.name, status: 'Excluded', duration, expiry: engine.state.exclusion.expiryStr });
    state.satseHistory.unshift({ action: `Self-Excluded (${sourceLabel})`, details: `${duration} | Exp: ${engine.state.exclusion.expiryStr}`, date: nowTime() });
  }

  /* ---------- 3D Cabinet Texture & Spin Sync ---------- */
  function getPinSlotEntries() {
    const g = window.GTA7 || {};
    if (Array.isArray(g._pinSlotMeshes)) return g._pinSlotMeshes;
    if (g.WorldVenues && Array.isArray(g.WorldVenues.pinSlotMeshes)) return g.WorldVenues.pinSlotMeshes;
    return [];
  }

  function syncAll3DCabinets() {
    const p = engine.state.pinSession;
    getPinSlotEntries().forEach((entry) => {
      const slotNum = entry.slotNumber || entry.slotNum || 1;
      const anim = state.spinAnimBySlot[slotNum] || { spinning: false, reelIndices: [0, 2, 4], lastWin: 0 };
      const unlocked = p.unlocked && (!p.boundSlot || p.boundSlot === slotNum);
      const paused = p.matPausedSlot === slotNum;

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
        ctx.fillText(anim.lastWin > 0 ? `WIN +£${anim.lastWin.toFixed(2)}` : `BAL £${p.credits.toFixed(2)}`, w / 2, h * 0.86);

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

  /* ---------- Modal & RPG Rendering (uses index.html's pocket-modal-backdrop) ---------- */
  function getModalElements() {
    let backdrop = document.getElementById('pocket-modal-backdrop');
    let titleEl = document.getElementById('pocket-modal-title');
    let bodyEl = document.getElementById('pocket-modal-body');
    let closeBtn = document.getElementById('pocket-modal-close');

    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'pocket-modal-backdrop';
      backdrop.innerHTML = `<div class="pocket-modal-card"><div class="pocket-modal-header"><h2 id="pocket-modal-title">Terminal</h2><button id="pocket-modal-close" class="pocket-modal-close">✕</button></div><div id="pocket-modal-body"></div></div>`;
      document.body.appendChild(backdrop);
      titleEl = document.getElementById('pocket-modal-title');
      bodyEl = document.getElementById('pocket-modal-body');
      closeBtn = document.getElementById('pocket-modal-close');
    }

    if (closeBtn && !closeBtn._bound) {
      closeBtn._bound = true;
      closeBtn.addEventListener('click', closeModal);
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
    }
    return { backdrop, titleEl, bodyEl };
  }

  function closeModal() {
    const backdrop = document.getElementById('pocket-modal-backdrop');
    if (backdrop) backdrop.classList.add('hidden');
  }

  function closeRpg() {
    const bd = document.getElementById('rpg-dialogue-backdrop');
    if (bd) bd.classList.add('hidden');
  }

  function openModal(type, slotNum = 1) {
    state.lastSlotNumber = Number(slotNum) || 1;
    const { backdrop, titleEl, bodyEl } = getModalElements();
    backdrop.classList.remove('hidden');

    if (type === 'phone' || type === 'portal') {
      titleEl.textContent = '📱 PENUMBRA OS // S.A.S.E & MOBILE';
      if (type === 'portal') getActivePhone().screen = 'satse';
      renderPhone(bodyEl);
    } else if (type === 'wallet') {
      titleEl.textContent = '👛 Back-Pocket Wallet';
      renderWallet(bodyEl);
    } else if (type === 'phoneShop') {
      titleEl.textContent = '📲 Mobile Express';
      renderPhoneShop(bodyEl);
    } else if (type === 'barberShop') {
      titleEl.textContent = '💈 Sharp Cuts';
      renderBarber(bodyEl);
    } else if (type === 'cashOutMachine') {
      titleEl.textContent = '💵 Guest Cash-Out Machine';
      renderCashOut(bodyEl);
    } else {
      titleEl.textContent = `🔒 Pin-Protected Slot #0${state.lastSlotNumber}`;
      renderSlot(bodyEl, state.lastSlotNumber);
    }
  }

  function verifyPin(slotNum) {
    const res = engine.unlockSlot(slotNum, state.enteredPin);
    state.enteredPin = '';
    if (res.ok) {
      toast(`🔓 Slot #0${slotNum} unlocked! 30m timer started.`);
      syncAll3DCabinets();
      emitBridgeState('slot_unlocked', engine, { slotNumber: slotNum, wasReentry: res.wasReentry });
    } else {
      toast(res.reason === 'EXPIRED' ? '⌛ PIN expired — check in again.' : '🚫 Invalid or already-used PIN.');
    }
    renderSlot(document.getElementById('pocket-modal-body'), slotNum);
  }

  function renderSlot(el, slotNum) {
    const p = engine.state.pinSession;
    const w = engine.state.wallet;
    if (!p.unlocked) {
      const canQuick = Boolean(p.checkedIn && p.issuedPin && !p.expired && (!p.consumedOnce || p.reentrySeconds > 0));
      el.innerHTML = `
        <div class="pin-display-box">${escapeHtml(state.enteredPin.padEnd(4, '•'))}</div>
        <p style="font-size:12px;color:#cbd5e1;margin-bottom:8px">${p.expired ? '⌛ PIN expired — check in at Reception or Penumbra OS.' : `Slot #0${slotNum} locked • £12/spin • £10 max win`}</p>
        ${canQuick ? `<button class="pocket-action-btn emerald" id="rmQuickPin">⚡ Enter Issued PIN (${escapeHtml(p.issuedPin)})</button>` : ''}
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:240px;margin:0 auto">
          ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="pocket-action-btn secondary" data-d="${n}">${n}</button>`).join('')}
          <button class="pocket-action-btn secondary" data-act="clr">CLR</button>
          <button class="pocket-action-btn secondary" data-d="0">0</button>
          <button class="pocket-action-btn emerald" data-act="ok">OK</button>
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
      document.getElementById('rmQuickPin')?.addEventListener('click', () => { state.enteredPin = p.issuedPin; verifyPin(slotNum); });
      return;
    }

    const mins = Math.floor(p.secondsRemaining / 60);
    const secs = Math.floor(p.secondsRemaining % 60).toString().padStart(2, '0');
    el.innerHTML = `
      <p style="font-size:13px;margin-bottom:10px">
        🔓 <strong>Slot #0${slotNum} Unlocked</strong> • Timer: <strong>${mins}:${secs}</strong><br/>
        Credits: <strong>£${p.credits.toFixed(2)}</strong> • eWallet: <strong>£${w.ewallet}</strong> • Cash: <strong>£${w.cash}</strong>
      </p>
      ${p.asMember ? `<button class="pocket-action-btn" id="rmPush25">📲 Push £25 from eWallet</button>` : ''}
      <button class="pocket-action-btn secondary" id="rmInsCash">💷 Insert Cash (+£10)</button>
      <button class="pocket-action-btn emerald" id="rmSpin12">🎰 Spin Reels (£12)</button>
      ${!p.asMember ? `<button class="pocket-action-btn secondary" id="rmVoucher">🎟️ Cash Out (Guest Voucher)</button>` : ''}
      <button class="pocket-action-btn secondary" id="rmLock">🔒 End Session</button>
    `;
    document.getElementById('rmPush25')?.addEventListener('click', () => {
      if (w.ewallet < 25) return toast('Top up eWallet in Penumbra OS first.');
      w.ewallet -= 25; p.credits += 25; logPocket('eWallet → Slot', '-£25', 'amber'); renderSlot(el, slotNum); syncAll3DCabinets();
    });
    document.getElementById('rmInsCash')?.addEventListener('click', () => {
      if (w.cash < 10) return toast('No cash left.');
      w.cash -= 10; p.credits += 10; logPocket(`Slot #0${slotNum} Cash`, '-£10', 'red'); renderSlot(el, slotNum); syncAll3DCabinets();
    });
    document.getElementById('rmSpin12')?.addEventListener('click', () => { spinSlot(slotNum); renderSlot(el, slotNum); });
    document.getElementById('rmVoucher')?.addEventListener('click', () => {
      if (p.credits <= 0) return toast('No credits to cash out.');
      w.guestVoucher = { code: 'VCH-' + Math.floor(100000 + Math.random() * 900000), amount: p.credits, slotNumber: slotNum };
      p.credits = 0; p.unlocked = false; p.expired = true; p.issuedPin = null;
      toast(`🎟️ Printed Guest Voucher £${w.guestVoucher.amount.toFixed(2)}.`);
      syncAll3DCabinets(); closeModal();
    });
    document.getElementById('rmLock')?.addEventListener('click', () => {
      if (p.asMember && p.credits > 0) w.ewallet += p.credits;
      p.credits = 0; p.unlocked = false; p.secondsRemaining = 0; p.expired = true; p.issuedPin = null;
      syncAll3DCabinets(); closeModal();
    });
  }

  function spinSlot(slotNum = 1) {
    const p = engine.state.pinSession;
    const w = engine.state.wallet;
    if (!p.unlocked) { openModal('slot', slotNum); return false; }

    const SPIN_COST = 12;
    const MAX_WIN = 10;
    if (p.credits < SPIN_COST) {
      if (p.asMember && w.ewallet >= SPIN_COST) { w.ewallet -= SPIN_COST; p.credits += SPIN_COST; }
      else if (w.cash >= 10) {
        w.cash -= 10; p.credits += 10;
        if (p.credits < SPIN_COST) { toast('Insert more cash or push from eWallet (£12/spin).'); return false; }
      } else { toast('Insufficient credits (£12/spin).'); return false; }
    }

    p.credits -= SPIN_COST;
    const win = Math.random() < 0.35 ? Math.min(MAX_WIN, [2, 4, 5, 10][Math.floor(Math.random() * 4)]) : 0;
    if (win > 0) {
      if (p.asMember) w.ewallet += win; else p.credits += win;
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

    emitBridgeState('slot_spin', engine, { slotNumber: slotNum, cost: SPIN_COST, win });
    return true;
  }

  function renderPhone(el) {
    const p = getActivePhone();
    const ex = engine.state.exclusion;
    const w = engine.state.wallet;
    const pin = engine.state.pinSession;

    if (p.screen === 'lockdown' || isIdentityExcluded()) {
      el.innerHTML = `<div class="smartphone-chassis"><div class="phone-notch"></div><p style="color:#f87171;font-weight:800;text-align:center">🚫 FLAGGED — SELF-EXCLUDED (${escapeHtml(ex.duration)})</p><button class="pocket-action-btn secondary" id="rmResetExcl">Reset Demo Exclusion</button></div>`;
      document.getElementById('rmResetExcl')?.addEventListener('click', () => {
        ex.isExcluded = false; ex.identityLocked = false; p.lockedFromSelfExclusion = false; p.screen = 'phoneHome';
        toast('🔓 Demo exclusion reset.'); syncAll3DCabinets(); renderPhone(el);
      });
      return;
    }

    if (p.screen === 'satse') {
      el.innerHTML = `<div class="smartphone-chassis"><div class="phone-notch"></div><p style="font-size:12px;margin-bottom:8px">S.A.S.E Self-Exclusion Portal</p><select id="rmDur" style="width:100%;padding:8px;margin-bottom:8px;background:#0f172a;color:#fff;border-radius:8px"><option>6 Months</option><option selected>1 Year</option><option>5 Years</option><option>Indefinite</option></select><button class="pocket-action-btn" id="rmExcl">Confirm Global Exclusion</button><button class="pocket-action-btn secondary" id="rmBack">Back</button></div>`;
      document.getElementById('rmExcl')?.addEventListener('click', () => { activateExclusionEverywhere('S.A.S.E Portal', document.getElementById('rmDur')?.value || '1 Year'); renderPhone(el); });
      document.getElementById('rmBack')?.addEventListener('click', () => { p.screen = 'phoneHome'; renderPhone(el); });
      return;
    }

    el.innerHTML = `
      <div class="smartphone-chassis">
        <div class="phone-notch"></div>
        <div class="phone-statusbar"><span>PENUMBRA OS</span><span>eWallet £${w.ewallet}</span></div>
        <p style="font-size:12px;color:#cbd5e1">Member: <strong>${escapeHtml(engine.state.character.name)}</strong> • PIN: <strong>${escapeHtml(pin.issuedPin || 'NONE')}</strong></p>
        <div class="phone-app-grid">
          <button class="phone-app-tile" id="rmLogin">🔑<span>Check-In & PIN</span></button>
          <button class="phone-app-tile" id="rmTopUp">🏦<span>Top Up +£20</span></button>
          <button class="phone-app-tile" id="rmSatse">🚫<span>S.A.S.E Portal</span></button>
          <button class="phone-app-tile" id="rmClose">📱<span>Lock</span></button>
        </div>
      </div>
    `;
    document.getElementById('rmLogin')?.addEventListener('click', () => {
      const res = engine.checkIn(true, 'Penumbra OS');
      if (res.ok) { toast(`✅ Checked in! PIN: ${res.pin}`); syncAll3DCabinets(); renderPhone(el); }
    });
    document.getElementById('rmTopUp')?.addEventListener('click', () => {
      if (w.bank < 20) return toast('Insufficient bank balance.');
      w.bank -= 20; w.ewallet += 20; toast('🏦 Transferred £20 to eWallet.'); renderPhone(el);
    });
    document.getElementById('rmSatse')?.addEventListener('click', () => { p.screen = 'satse'; renderPhone(el); });
    document.getElementById('rmClose')?.addEventListener('click', closeModal);
  }

  function renderWallet(el) {
    const w = engine.state.wallet;
    el.innerHTML = `<p style="font-size:13px">Cash: <strong>£${w.cash}</strong> • Bank: <strong>£${w.bank}</strong> • eWallet: <strong>£${w.ewallet}</strong></p><p style="font-size:12px;color:#94a3b8">Voucher: ${w.guestVoucher ? `${w.guestVoucher.code} (£${w.guestVoucher.amount})` : 'NONE'}</p>`;
  }

  function renderPhoneShop(el) {
    const w = engine.state.wallet;
    el.innerHTML = PHONE_SHOP_CATALOG.map(m => `<button class="pocket-action-btn" data-buy="${m.id}">📲 ${m.name} — £${m.price}</button>`).join('');
    el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const item = PHONE_SHOP_CATALOG.find(x => x.id === b.dataset.buy);
      if (!item || w.cash < item.price) return toast('Not enough cash.');
      w.cash -= item.price; state.additionalPhonesBought += 1; state.activePhoneId = 'extra';
      toast(`📲 Bought ${item.name}.`); closeModal();
    }));
  }

  function renderBarber(el) {
    el.innerHTML = `<button class="pocket-action-btn" id="rmCap">${engine.state.character.hasHat ? 'Remove Cap' : 'Put On Cap'}</button><button class="pocket-action-btn secondary" id="rmShades">${engine.state.character.hasGlasses ? 'Remove Sunglasses' : 'Put On Sunglasses'}</button>`;
    document.getElementById('rmCap')?.addEventListener('click', () => { engine.state.character.hasHat = !engine.state.character.hasHat; closeModal(); });
    document.getElementById('rmShades')?.addEventListener('click', () => { engine.state.character.hasGlasses = !engine.state.character.hasGlasses; closeModal(); });
  }

  function renderCashOut(el) {
    const w = engine.state.wallet;
    if (!w.guestVoucher) { el.innerHTML = '<p style="font-size:13px">No Guest Voucher held.</p>'; return; }
    el.innerHTML = `<p style="font-size:13px">Voucher <strong>${w.guestVoucher.code}</strong> — <strong>£${w.guestVoucher.amount}</strong></p><button class="pocket-action-btn emerald" id="rmRedeem">💵 Dispense Cash</button>`;
    document.getElementById('rmRedeem')?.addEventListener('click', () => { w.cash += w.guestVoucher.amount; w.guestVoucher = null; toast('💵 Voucher redeemed.'); closeModal(); });
  }

  function openRpgReception() {
    const bd = document.getElementById('rpg-dialogue-backdrop');
    const box = document.getElementById('rpg-dialogue-box');
    if (!bd || !box) return;
    bd.classList.remove('hidden');
    box.innerHTML = `
      <div class="rpg-speaker-row"><span class="rpg-speaker-name">🛡️ Reception Desk</span><button class="rpg-exit-btn" id="rmRpgX">✕</button></div>
      <div class="rpg-npc-speech">"Hi, how can I help you?"</div>
      <div class="rpg-options-list">
        <button class="rpg-option-btn" id="rmGuestIn">◆ Check in as Guest (Issues 4-digit PIN)</button>
        <button class="rpg-option-btn" id="rmMemIn">◆ Check in as Member (Issues 4-digit PIN)</button>
        <button class="rpg-option-btn" id="rmExclDesk">◆ Self-Exclude at Front Desk (1 Year)</button>
      </div>
    `;
    document.getElementById('rmRpgX')?.addEventListener('click', closeRpg);
    document.getElementById('rmGuestIn')?.addEventListener('click', () => {
      const res = engine.checkIn(false, 'Reception');
      if (res.ok) { toast(`✅ Guest PIN issued: ${res.pin}`); syncAll3DCabinets(); closeRpg(); }
    });
    document.getElementById('rmMemIn')?.addEventListener('click', () => {
      const res = engine.checkIn(true, 'Reception');
      if (res.ok) { toast(`✅ Member PIN issued: ${res.pin}`); syncAll3DCabinets(); closeRpg(); }
    });
    document.getElementById('rmExclDesk')?.addEventListener('click', () => { activateExclusionEverywhere('Front Desk', '1 Year'); closeRpg(); });
  }

  // Keep 30m timer, 120s re-entry window, and weighted-mat check alive
  setInterval(() => {
    const p = engine.state.pinSession;
    const matSlot = window.GTA7?.playerOnMatSlotId ?? (p.unlocked ? p.boundSlot : null);
    engine.tick(1, matSlot);
  }, 1000);

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'pin_slots_init' || d.type === 'royal_mirage_slots_init') {
      if (typeof d.balance === 'number') engine.state.wallet.cash = Math.max(engine.state.wallet.cash, d.balance);
      if (typeof d.pin === 'string' && d.pin) issueFreshPinSession(d.pin);
      syncAll3DCabinets();
    } else if (d.type === 'pin_slots_unlock') {
      const slot = Number(d.slotNumber || d.slotNum || 1);
      if (!engine.state.pinSession.issuedPin) issueFreshPinSession(String(Math.floor(1000 + Math.random() * 9000)));
      engine.unlockSlot(slot, engine.state.pinSession.issuedPin);
      syncAll3DCabinets();
    } else if (d.type === 'pin_slots_mat_pause') {
      engine.state.pinSession.matPausedSlot = Number(d.slotNumber || 1);
      engine.state.pinSession.unlocked = false;
      syncAll3DCabinets();
    } else if (d.type === 'pin_slots_mat_resume') {
      engine.state.pinSession.matPausedSlot = null;
      engine.state.pinSession.unlocked = true;
      syncAll3DCabinets();
    }
  });

  const api = {
    engine,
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

  window.RoyalMiragePinSlotsBridge = api;
  window.GTA7.pinSlotsBridge = api;
})();
