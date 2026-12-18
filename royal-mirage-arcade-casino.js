window.GTA7 = window.GTA7 || {};

(function () {
  let CASINO_CENTER = { x: -1700, z: -300 };
  let PARLOR_CENTER = { x: -1700, z: -292 };
  const REEL_SYMBOLS = ['🍒', '🍋', '🔔', 'BAR', '7️⃣', '💎'];

  const Arcade = {
    initialized: false,
    arcadeGroup: null,
    cabinets: [],
    interactables: [],
    toastEl: null,
    toastTimer: 0,
    modalBackdrop: null,
    modalTitle: null,
    modalBody: null,
    staffMesh: null,
    staffTask: 'atDesk',
    staffBrewTimer: 0,
    staffTargetDrink: 'Caramel Latte',
    vinnyMesh: null,
    clockHandMesh: null,
    slotTimer: 0,
    sim: {
      cashWallet: 100,
      bankBalance: 450,
      mobileAccountBalance: 0,
      monthlyLimit28d: 100,
      monthlyDeposited28d: 0,
      limitLocked28d: false,
      isRegisteredMember: false,
      checkedIn: false,
      checkedInAsMember: false,
      issuedPin: null,
      pinConsumedOnce: false,
      pinExpiredFromSystem: false,
      reentryWindowSeconds: 0,
      pinBoundSlot: null,
      pinSessionSecondsRemaining: 0,
      slotUnlocked: false,
      matPausedSlot: null,
      slotCredits: 0,
      guestCashVoucher: null,
      isSelfExcluded: false,
      excludedIdentityLocked: false,
      satseDuration: '1 Year',
      satseExpiryStr: '',
      satseHistory: [],
      phoneScreen: 'phoneHome',
      satseTab: 'dash',
      enteredPin: '',
      qrActive: false,
      // Basement Parlors & Vinny "The Clock" Moretti state
      vinnyDebt: 85000,
      vinnyHoursLeft: 48,
      lostSilverChip: true,
      mayaApartmentAlert: true,
      parlorHandsPlayed: 0
    }
  };

  function syncCashFromPlayer() {
    const p = GTA7.State && GTA7.State.player;
    if (p && typeof p.money === 'number') {
      Arcade.sim.cashWallet = Math.max(0, Math.floor(p.money));
    }
  }

  function syncCashToPlayer() {
    const p = GTA7.State && GTA7.State.player;
    if (p) {
      p.money = Math.max(0, Math.round(Arcade.sim.cashWallet));
      p.debtToVinny = Arcade.sim.vinnyDebt;
      p.vinnyDeadlineHours = Arcade.sim.vinnyHoursLeft;
      p.hasSilverLuckyChip = !Arcade.sim.lostSilverChip;
    }
    const S = GTA7.State;
    if (S) {
      S.vinnyMoretti = {
        name: 'Vinny "The Clock" Moretti',
        debt: Arcade.sim.vinnyDebt,
        hoursLeft: Arcade.sim.vinnyHoursLeft,
        lostChipHeld: Arcade.sim.lostSilverChip,
        mayaEstranged: Arcade.sim.mayaApartmentAlert,
        settled: Arcade.sim.vinnyDebt <= 0
      };
    }
  }

  function showArcadeToast(msg, borderColor = '#06b6d4') {
    if (!Arcade.toastEl) {
      const hud = document.getElementById('hud') || document.body;
      const el = document.createElement('div');
      el.id = 'mirage-arcade-toast';
      el.style.cssText = [
        'position:fixed',
        'top:118px',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:92',
        'background:rgba(15,23,42,0.95)',
        `border:1.5px solid ${borderColor}`,
        'color:#f8fafc',
        'padding:9px 16px',
        'border-radius:12px',
        'font-family:monospace',
        'font-size:12.5px',
        'font-weight:800',
        'max-width:90vw',
        'text-align:center',
        'box-shadow:0 12px 28px rgba(0,0,0,0.75)',
        'pointer-events:none'
      ].join(';');
      hud.appendChild(el);
      Arcade.toastEl = el;
    }
    Arcade.toastEl.style.borderColor = borderColor;
    Arcade.toastEl.textContent = msg;
    Arcade.toastEl.style.display = 'block';
    clearTimeout(Arcade.toastEl._timer);
    Arcade.toastEl._timer = setTimeout(() => {
      if (Arcade.toastEl) Arcade.toastEl.style.display = 'none';
    }, 3800);
  }

  function ensureArcadeModal() {
    if (Arcade.modalBackdrop) return;
    const style = document.createElement('style');
    style.textContent = `
      #mirageArcadeBackdrop {
        position: fixed;
        inset: 0;
        z-index: 82;
        background: rgba(3, 7, 18, 0.84);
        backdrop-filter: blur(8px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        font-family: system-ui, -apple-system, sans-serif;
        color: #f8fafc;
      }
      #mirageArcadeBackdrop.open { display: flex; }
      #mirageArcadeCard {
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
      .ma-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid rgba(148,163,184,0.22);
        padding-bottom: 10px;
        margin-bottom: 12px;
      }
      .ma-head h3 { font-size: 0.95rem; font-weight: 900; }
      .ma-close {
        background: #1e293b;
        border: 1px solid rgba(148,163,184,0.3);
        color: #f8fafc;
        width: 30px; height: 30px;
        border-radius: 50%;
        cursor: pointer;
        font-weight: 800;
      }
      .ma-box {
        background: #1e293b;
        border: 1px solid rgba(148,163,184,0.22);
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 0.78rem;
        line-height: 1.45;
        color: #cbd5e1;
        margin-bottom: 10px;
      }
      .ma-btn {
        width: 100%;
        border: none;
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 0.8rem;
        font-weight: 800;
        cursor: pointer;
        margin-bottom: 7px;
        text-align: left;
        background: linear-gradient(135deg, #06b6d4, #0284c7);
        color: #03151c;
      }
      .ma-btn.center { text-align: center; }
      .ma-btn.emerald { background: linear-gradient(135deg, #10b981, #059669); color: #021a11; }
      .ma-btn.amber { background: linear-gradient(135deg, #f59e0b, #d97706); color: #1c1002; }
      .ma-btn.danger { background: linear-gradient(135deg, #dc2626, #991b1b); color: #fff; }
      .ma-btn.secondary { background: #1e293b; border: 1px solid rgba(148,163,184,0.3); color: #f8fafc; }
      .ma-pin {
        font-family: monospace;
        font-size: 1.8rem;
        font-weight: 900;
        letter-spacing: 0.22em;
        text-align: center;
        padding: 8px;
        background: #070c17;
        border-radius: 10px;
        border: 1px solid rgba(239,68,68,0.55);
        margin-bottom: 10px;
      }
      .ma-pad {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 7px;
        max-width: 230px;
        margin: 0 auto 8px;
      }
      .ma-key {
        background: #1e293b;
        border: 1px solid rgba(148,163,184,0.3);
        color: #fff;
        font-family: monospace;
        font-size: 1rem;
        font-weight: 800;
        padding: 9px 0;
        border-radius: 9px;
        cursor: pointer;
      }
      .ma-phone {
        background: #050805;
        border: 2px solid #20C20E;
        border-radius: 20px;
        padding: 12px;
        font-family: monospace;
        color: #20C20E;
        max-width: 360px;
        margin: 0 auto;
      }
    `;
    document.head.appendChild(style);

    const backdrop = document.createElement('div');
    backdrop.id = 'mirageArcadeBackdrop';
    backdrop.innerHTML = `
      <div id="mirageArcadeCard">
        <div class="ma-head">
          <h3 id="mirageArcadeTitle">Royal Mirage Arcade</h3>
          <button class="ma-close" id="mirageArcadeCloseBtn">✕</button>
        </div>
        <div id="mirageArcadeBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    Arcade.modalBackdrop = backdrop;
    Arcade.modalTitle = document.getElementById('mirageArcadeTitle');
    Arcade.modalBody = document.getElementById('mirageArcadeBody');

    document.getElementById('mirageArcadeCloseBtn').addEventListener('click', closeArcadeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeArcadeModal();
    });
  }

  function openArcadeModal(title, renderFn) {
    ensureArcadeModal();
    syncCashFromPlayer();
    Arcade.modalTitle.textContent = title;
    renderFn(Arcade.modalBody);
    Arcade.modalBackdrop.classList.add('open');
    if (GTA7.State && GTA7.State.player) {
      GTA7.State.player.activeModal = 'mirage_arcade';
    }
  }

  function closeArcadeModal() {
    if (Arcade.modalBackdrop) {
      Arcade.modalBackdrop.classList.remove('open');
    }
    if (GTA7.State && GTA7.State.player && GTA7.State.player.activeModal === 'mirage_arcade') {
      GTA7.State.player.activeModal = null;
    }
  }

  function makeBannerTexture(title, subtitle, borderCol = '#10b981', titleCol = '#6ee7b7', subCol = '#38bdf8') {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, c.width - 24, c.height - 24);
    ctx.fillStyle = titleCol;
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 512, 110);
    ctx.fillStyle = subCol;
    ctx.font = 'bold 25px monospace';
    ctx.fillText(subtitle, 512, 182);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function drawCabinet(cab) {
    const ctx = cab.ctx;
    const unlocked = Arcade.sim.slotUnlocked;
    const paused = Arcade.sim.matPausedSlot === cab.slotNumber;

    ctx.fillStyle = '#070b16';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = unlocked ? cab.accentHex : paused ? '#f59e0b' : '#ef4444';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 492);

    ctx.fillStyle = unlocked ? cab.accentHex : paused ? '#f59e0b' : '#dc2626';
    ctx.fillRect(22, 22, 468, 62);
    ctx.fillStyle = unlocked ? '#050811' : '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cab.headerTitle, 256, 62);

    for (let i = 0; i < 3; i++) {
      const rx = 36 + i * 152;
      ctx.fillStyle = unlocked ? '#f8fafc' : '#1e293b';
      ctx.fillRect(rx, 110, 136, 225);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, 110, 136, 225);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (unlocked) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 58px sans-serif';
        ctx.fillText(REEL_SYMBOLS[cab.reelIndices[i]], rx + 68, 222);
      } else {
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 46px sans-serif';
        ctx.fillText(paused ? '⏸️' : '🔒', rx + 68, 214);
        ctx.font = 'bold 18px monospace';
        ctx.fillText(paused ? 'PAUSED' : 'PIN', rx + 68, 268);
      }
      ctx.textBaseline = 'alphabetic';
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(26, 354, 460, 62);
    ctx.fillStyle = unlocked ? '#6ee7b7' : '#fca5a5';
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      unlocked
        ? `CREDIT: £${Arcade.sim.slotCredits.toFixed(2)} • £2 SPIN`
        : paused
        ? 'STEP BACK ON MAT TO RESUME'
        : 'PIN LOCKED — TAP TO UNLOCK',
      256,
      392
    );

    ctx.fillStyle = unlocked ? '#10b981' : '#ef4444';
    ctx.fillRect(60, 432, 392, 52);
    ctx.fillStyle = unlocked ? '#03151c' : '#ffffff';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(unlocked ? '▶ TAP TO SPIN (£2)' : '🔒 ENTER 4-DIGIT PIN', 256, 465);

    cab.texture.needsUpdate = true;
  }

  function refreshCabinets() {
    Arcade.cabinets.forEach(drawCabinet);
  }

  function spinCabinet(cab) {
    if (!Arcade.sim.slotUnlocked) {
      Arcade.sim.enteredPin = '';
      openArcadeModal(`🔒 Slot #0${cab.slotNumber} — PIN Lock`, renderSlotModal);
      return;
    }
    if (cab.spinning) return;
    if (Arcade.sim.slotCredits < 2) {
      openArcadeModal(`🎰 Slot #0${cab.slotNumber} — Session & Credit`, renderSlotModal);
      return;
    }

    Arcade.sim.slotCredits -= 2;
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
    cab.spinBtn.position.y = 1.32;
    drawCabinet(cab);
  }

  function renderSlotModal(body) {
    const s = Arcade.sim;
    if (!s.slotUnlocked) {
      body.innerHTML = `
        <div class="ma-box">
          <strong>Slot Locked:</strong> Enter your 4-digit check-in PIN to start a 30-minute session.<br/>
          ${s.issuedPin ? `Issued PIN: <strong>${s.issuedPin}</strong>` : 'No PIN issued yet — use the Check-In Kiosk or Reception Desk.'}
        </div>
        <div class="ma-pin">${s.enteredPin.padEnd(4, '•')}</div>
        ${s.issuedPin && !s.pinExpiredFromSystem ? `<button class="ma-btn emerald center" id="maQuickPinBtn">⚡ Auto-Fill PIN (${s.issuedPin})</button>` : ''}
        <div class="ma-pad" id="maKeypad"></div>
      `;
      if (s.issuedPin && !s.pinExpiredFromSystem) {
        document.getElementById('maQuickPinBtn').addEventListener('click', () => {
          s.enteredPin = s.issuedPin;
          verifyPin();
        });
      }
      const pad = document.getElementById('maKeypad');
      ['1','2','3','4','5','6','7','8','9','CLR','0','OK'].forEach((k) => {
        const b = document.createElement('button');
        b.className = 'ma-key';
        b.textContent = k;
        b.addEventListener('click', () => {
          if (k === 'CLR') {
            s.enteredPin = '';
            renderSlotModal(body);
          } else if (k === 'OK') {
            verifyPin();
          } else if (s.enteredPin.length < 4) {
            s.enteredPin += k;
            if (s.enteredPin.length === 4) verifyPin();
            else renderSlotModal(body);
          }
        });
        pad.appendChild(b);
      });
      return;
    }

    const mins = Math.floor(s.pinSessionSecondsRemaining / 60);
    const secs = Math.floor(s.pinSessionSecondsRemaining % 60).toString().padStart(2, '0');
    body.innerHTML = `
      <div class="ma-box">
        <strong>Unlocked (${s.checkedInAsMember ? 'Member' : 'Guest'})</strong> • Timer: <strong>${mins}:${secs}</strong><br/>
        <strong>Machine Credit:</strong> £${s.slotCredits.toFixed(2)} • <strong>Cash:</strong> £${s.cashWallet} • <strong>eWallet:</strong> £${s.mobileAccountBalance}
      </div>
      <button class="ma-btn amber center" id="maInsertCashBtn">💷 Insert Cash (+£10)</button>
      ${s.checkedInAsMember ? `<button class="ma-btn center" id="maPushWalletBtn">📲 Push £25 from Penumbra eWallet</button>` : ''}
      <button class="ma-btn emerald center" id="maSpinBtn">🎰 Spin Reels (£2)</button>
      ${!s.checkedInAsMember && s.slotCredits > 0 ? `<button class="ma-btn secondary center" id="maVoucherBtn">🎟️ Cash Out to Guest Voucher</button>` : ''}
      <button class="ma-btn danger center" id="maLockBtn">🔒 End &amp; Lock Session</button>
    `;

    document.getElementById('maInsertCashBtn').addEventListener('click', () => {
      if (s.cashWallet < 10) {
        showArcadeToast('Not enough cash on hand!', '#ef4444');
        return;
      }
      s.cashWallet -= 10;
      s.slotCredits += 10;
      syncCashToPlayer();
      refreshCabinets();
      renderSlotModal(body);
    });

    const pushBtn = document.getElementById('maPushWalletBtn');
    if (pushBtn) {
      pushBtn.addEventListener('click', () => {
        if (s.mobileAccountBalance < 25) {
          showArcadeToast('Top up your Penumbra eWallet first!', '#f59e0b');
          return;
        }
        s.mobileAccountBalance -= 25;
        s.slotCredits += 25;
        refreshCabinets();
        renderSlotModal(body);
      });
    }

    document.getElementById('maSpinBtn').addEventListener('click', () => {
      const cab = Arcade.cabinets[0];
      closeArcadeModal();
      if (cab) spinCabinet(cab);
    });

    const vBtn = document.getElementById('maVoucherBtn');
    if (vBtn) {
      vBtn.addEventListener('click', () => {
        const code = 'VCH-' + Math.floor(100000 + Math.random() * 900000);
        s.guestCashVoucher = { code, amount: Number(s.slotCredits.toFixed(2)) };
        s.slotCredits = 0;
        s.slotUnlocked = false;
        s.pinSessionSecondsRemaining = 0;
        refreshCabinets();
        closeArcadeModal();
        showArcadeToast(`🎟️ Printed Guest Voucher ${code} (£${s.guestCashVoucher.amount.toFixed(2)}) — redeem at Cash-Out Machine!`, '#f59e0b');
      });
    }

    document.getElementById('maLockBtn').addEventListener('click', () => {
      if (s.checkedInAsMember && s.slotCredits > 0) {
        s.mobileAccountBalance += s.slotCredits;
      }
      s.slotCredits = 0;
      s.slotUnlocked = false;
      s.matPausedSlot = null;
      s.pinSessionSecondsRemaining = 0;
      s.enteredPin = '';
      refreshCabinets();
      closeArcadeModal();
    });
  }

  function verifyPin() {
    const s = Arcade.sim;
    if (s.issuedPin && !s.pinExpiredFromSystem && s.enteredPin === s.issuedPin) {
      s.slotUnlocked = true;
      s.matPausedSlot = null;
      s.pinConsumedOnce = true;
      s.pinBoundSlot = 1;
      s.pinSessionSecondsRemaining = 30 * 60;
      s.enteredPin = '';
      refreshCabinets();
      showArcadeToast('🔓 Slot unlocked! 30-minute timer active.', '#10b981');
      renderSlotModal(Arcade.modalBody);
    } else {
      s.enteredPin = '';
      showArcadeToast('🚫 Invalid or expired PIN.', '#ef4444');
      renderSlotModal(Arcade.modalBody);
    }
  }

  function renderKioskModal(body) {
    const s = Arcade.sim;
    if (s.isSelfExcluded || s.excludedIdentityLocked) {
      body.innerHTML = `<div class="ma-box" style="border-color:#ef4444;color:#fca5a5;">🚫 Flagged: Self-excluded account matched — check-in blocked.</div>`;
      return;
    }
    body.innerHTML = `
      <div class="ma-box">
        <strong>Royal Mirage Check-In Kiosk:</strong> Check in as a Guest or Registered Member to receive a 4-digit slot PIN.
      </div>
      <button class="ma-btn emerald center" id="maKioskGuest">🎟️ Check In as Guest (Get 4-Digit PIN)</button>
      <button class="ma-btn center" id="maKioskMember">🪪 Check In as Member (Get 4-Digit PIN)</button>
    `;
    const issue = (asMember) => {
      if (asMember && !s.isRegisteredMember) {
        showArcadeToast('Register as a member at Reception or Penumbra OS first!', '#f59e0b');
        return;
      }
      const pin = Math.floor(1000 + Math.random() * 9000).toString();
      s.checkedIn = true;
      s.checkedInAsMember = asMember;
      s.issuedPin = pin;
      s.pinConsumedOnce = false;
      s.pinExpiredFromSystem = false;
      s.slotUnlocked = false;
      s.enteredPin = pin;
      refreshCabinets();
      closeArcadeModal();
      showArcadeToast(`✅ Checked in! Your 4-digit PIN is ${pin}.`, '#10b981');
    };
    document.getElementById('maKioskGuest').addEventListener('click', () => issue(false));
    document.getElementById('maKioskMember').addEventListener('click', () => issue(true));
  }

  function renderReceptionModal(body) {
    const s = Arcade.sim;
    body.innerHTML = `
      <div class="ma-box">
        <strong>Casino Reception Desk:</strong> "Welcome to The Royal Mirage Arcade. Need a coffee, membership, guest PIN, or self-exclusion?"
      </div>
      <button class="ma-btn amber center" id="maRecCoffee">☕ Order Coffee (Staff Brews &amp; Delivers)</button>
      <button class="ma-btn emerald center" id="maRecGuest">🎟️ Quick Guest Check-In (4-Digit PIN)</button>
      <button class="ma-btn center" id="maRecReg">🪪 Register Membership (Kalean Vex)</button>
      <button class="ma-btn danger center" id="maRecExcl">🚫 Self-Exclude (1 Year)</button>
    `;
    document.getElementById('maRecCoffee').addEventListener('click', () => {
      Arcade.staffTask = 'toCoffee';
      Arcade.staffBrewTimer = 1.5;
      closeArcadeModal();
      showArcadeToast('☕ Receptionist is brewing your coffee...', '#f59e0b');
    });
    document.getElementById('maRecGuest').addEventListener('click', () => {
      if (s.isSelfExcluded) { showArcadeToast('Self-excluded account blocked.', '#ef4444'); return; }
      const pin = Math.floor(1000 + Math.random() * 9000).toString();
      s.checkedIn = true;
      s.checkedInAsMember = false;
      s.issuedPin = pin;
      s.pinConsumedOnce = false;
      s.pinExpiredFromSystem = false;
      s.enteredPin = pin;
      refreshCabinets();
      closeArcadeModal();
      showArcadeToast(`✅ Reception Guest PIN: ${pin}`, '#10b981');
    });
    document.getElementById('maRecReg').addEventListener('click', () => {
      if (s.isSelfExcluded) { showArcadeToast('Self-excluded account blocked.', '#ef4444'); return; }
      const pin = Math.floor(1000 + Math.random() * 9000).toString();
      s.isRegisteredMember = true;
      s.checkedIn = true;
      s.checkedInAsMember = true;
      s.issuedPin = pin;
      s.pinConsumedOnce = false;
      s.pinExpiredFromSystem = false;
      s.enteredPin = pin;
      refreshCabinets();
      closeArcadeModal();
      showArcadeToast(`✅ Member Registered (Kalean Vex) — PIN: ${pin}`, '#10b981');
    });
    document.getElementById('maRecExcl').addEventListener('click', () => {
      s.isSelfExcluded = true;
      s.excludedIdentityLocked = true;
      s.slotUnlocked = false;
      s.checkedIn = false;
      s.issuedPin = null;
      refreshCabinets();
      closeArcadeModal();
      showArcadeToast('🚫 Self-exclusion activated across casino terminals.', '#ef4444');
    });
  }

  function renderVinnyParlorModal(body) {
    const s = Arcade.sim;
    const chipStatus = s.lostSilverChip
      ? 'Held by Vinny (Silver LSPD Lucky Chip)'
      : 'Recovered by Kalean';

    body.innerHTML = `
      <div class="ma-box" style="border-color:rgba(244,63,94,0.55);">
        <strong style="color:#fda4af;">Vinny "The Clock" Moretti — Basement Parlor:</strong><br/>
        "Four years of medals don't cover a marker, Kalean. Your knee aches, Maya's across town, and the clock is ticking."<br/><br/>
        <strong>Marker Debt:</strong> $${Number(s.vinnyDebt).toLocaleString()} • <strong>Clock:</strong> ${s.vinnyHoursLeft}h left<br/>
        <strong>Lucky Chip:</strong> ${chipStatus} • <strong>Cash on Hand:</strong> $${Number(s.cashWallet).toLocaleString()}
      </div>
      <button class="ma-btn emerald center" id="maVinnyPay5k">💵 Pay $5,000 Toward Debt</button>
      <button class="ma-btn amber center" id="maVinnyPoker">♠️ High-Stakes Parlor Hand ($2,500 Buy-In)</button>
      <button class="ma-btn secondary center" id="maVinnyBargain">⏱️ Negotiate 12 Extra Hours on the Clock</button>
    `;

    document.getElementById('maVinnyPay5k').addEventListener('click', () => {
      if (s.vinnyDebt <= 0) {
        showArcadeToast('Your $85,000 debt to Vinny is already cleared!', '#10b981');
        return;
      }
      if (s.cashWallet < 5000) {
        showArcadeToast('Need $5,000 cash on hand to make that payment!', '#ef4444');
        return;
      }
      const paid = Math.min(5000, s.vinnyDebt);
      s.cashWallet -= paid;
      s.vinnyDebt = Math.max(0, s.vinnyDebt - paid);
      if (s.vinnyDebt === 0) s.lostSilverChip = false;
      syncCashToPlayer();
      showArcadeToast(
        s.vinnyDebt === 0
          ? '🏆 Debt paid in full! Vinny tosses back your Silver LSPD Lucky Chip.'
          : `💵 Paid $${paid.toLocaleString()} — $${s.vinnyDebt.toLocaleString()} left on Vinny's ledger.`,
        '#10b981'
      );
      renderVinnyParlorModal(body);
    });

    document.getElementById('maVinnyPoker').addEventListener('click', () => {
      if (s.cashWallet < 2500) {
        showArcadeToast('Need $2,500 cash on hand for a basement parlor hand!', '#ef4444');
        return;
      }
      s.cashWallet -= 2500;
      s.parlorHandsPlayed += 1;
      const wonHand = Math.random() < 0.45;
      if (wonHand) {
        const pot = 7500;
        s.cashWallet += pot;
        const debtCut = 2500;
        s.vinnyDebt = Math.max(0, s.vinnyDebt - debtCut);
        if (s.vinnyDebt <= 60000 && s.lostSilverChip) {
          s.lostSilverChip = false;
          showArcadeToast('♠️ You took the parlor pot (+$7,500) & won back your Silver LSPD Lucky Chip!', '#10b981');
        } else {
          showArcadeToast('♠️ Full house! Won $7,500 and knocked $2,500 off Vinny’s marker.', '#10b981');
        }
      } else {
        s.vinnyDebt += 2500;
        showArcadeToast('♠️ Vinny’s clock runs cold—lost the $2,500 buy-in and added $2,500 to your marker.', '#f43f5e');
      }
      syncCashToPlayer();
      renderVinnyParlorModal(body);
    });

    document.getElementById('maVinnyBargain').addEventListener('click', () => {
      s.vinnyHoursLeft += 12;
      syncCashToPlayer();
      showArcadeToast(`⏱️ Vinny taps his pocket watch: +12 hours (${s.vinnyHoursLeft}h remaining) before he visits Maya.`, '#f59e0b');
      renderVinnyParlorModal(body);
    });
  }

  function renderCashOutModal(body) {
    const s = Arcade.sim;
    if (!s.guestCashVoucher) {
      body.innerHTML = `<div class="ma-box">No guest voucher held. Cash out on a Guest slot machine first to print a voucher.</div>`;
      return;
    }
    const v = s.guestCashVoucher;
    body.innerHTML = `
      <div class="ma-box">
        <strong>Voucher ${v.code}</strong> • Amount: <strong>£${v.amount.toFixed(2)}</strong>
      </div>
      <button class="ma-btn emerald center" id="maRedeemBtn">💵 Redeem £${v.amount.toFixed(2)} Cash</button>
    `;
    document.getElementById('maRedeemBtn').addEventListener('click', () => {
      s.cashWallet += v.amount;
      s.guestCashVoucher = null;
      syncCashToPlayer();
      closeArcadeModal();
      showArcadeToast(`💵 Redeemed £${v.amount.toFixed(2)} cash!`, '#10b981');
    });
  }

  function renderPenumbraPhoneModal(body) {
    const s = Arcade.sim;
    const rem = Math.max(0, s.monthlyLimit28d - s.monthlyDeposited28d);
    body.innerHTML = `
      <div class="ma-phone">
        <div style="font-size:0.75rem; font-weight:900; margin-bottom:8px;">PENUMBRA OS // eWALLET &amp; S.A.S.E</div>
        <div style="font-size:0.68rem; color:#00ffff; margin-bottom:8px;">
          eWallet: £${s.mobileAccountBalance} • Bank: £${s.bankBalance} • 28d Left: £${rem}<br/>
          Vinny Debt: $${Number(s.vinnyDebt).toLocaleString()} (${s.vinnyHoursLeft}h) • Status: ${s.isSelfExcluded ? 'SELF-EXCLUDED' : 'ACTIVE'}
        </div>
        <button class="ma-btn emerald center" id="maTopUp20">🏦 Bank Transfer +£20 to eWallet</button>
        <button class="ma-btn center" id="maShowQr">📲 Toggle Slot QR Code</button>
        <button class="ma-btn danger center" id="maPhoneExcl">🛡️ S.A.S.E Self-Exclude (1 Yr)</button>
      </div>
    `;
    document.getElementById('maTopUp20').addEventListener('click', () => {
      if (s.isSelfExcluded) { showArcadeToast('Excluded — transfers blocked.', '#ef4444'); return; }
      if (s.monthlyDeposited28d + 20 > s.monthlyLimit28d || s.bankBalance < 20) {
        showArcadeToast('Limit or bank balance reached.', '#f59e0b');
        return;
      }
      s.bankBalance -= 20;
      s.monthlyDeposited28d += 20;
      s.mobileAccountBalance += 20;
      renderPenumbraPhoneModal(body);
    });
    document.getElementById('maShowQr').addEventListener('click', () => {
      s.qrActive = !s.qrActive;
      showArcadeToast(s.qrActive ? '📲 QR Code ready for machine scanner!' : 'QR Code hidden.', '#20C20E');
    });
    document.getElementById('maPhoneExcl').addEventListener('click', () => {
      s.isSelfExcluded = true;
      s.excludedIdentityLocked = true;
      s.slotUnlocked = false;
      s.checkedIn = false;
      s.issuedPin = null;
      refreshCabinets();
      renderPenumbraPhoneModal(body);
    });
  }

  function buildArcadeInsideCasino(scene) {
    if (!scene || !window.THREE || Arcade.initialized) return;
    Arcade.initialized = true;
    Arcade.cabinets = [];
    Arcade.interactables = [];

    const S = GTA7.State;
    if (S && Array.isArray(S.interactiveSpots)) {
      for (let i = S.interactiveSpots.length - 1; i >= 0; i--) {
        if (S.interactiveSpots[i].modal === 'casino') {
          S.interactiveSpots.splice(i, 1);
        }
      }
    }

    const { x: cx, z: cz } = CASINO_CENTER;
    const arcadeGroup = new THREE.Group();
    arcadeGroup.position.set(cx, 0, cz);
    Arcade.arcadeGroup = arcadeGroup;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({ color: 0x0b1222, roughness: 0.45 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.28;
    floor.raycast = () => {};
    arcadeGroup.add(floor);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(16, 2.2, 0.3),
      new THREE.MeshBasicMaterial({
        map: makeBannerTexture('ROYAL MIRAGE ARCADE & BASEMENT PARLORS', 'KIOSK • RECEPTION • VINNY "THE CLOCK" MORETTI')
      })
    );
    sign.position.set(0, 7.6, -12.5);
    arcadeGroup.add(sign);

    // Check-In Kiosk
    const kioskStand = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.8, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    kioskStand.position.set(-8, 1.65, -4);
    arcadeGroup.add(kioskStand);
    Arcade.interactables.push({
      x: cx - 8,
      z: cz - 2.2,
      radius: 3.4,
      title: '🖥️ Royal Mirage Check-In Kiosk',
      render: renderKioskModal
    });

    // Reception Desk & Staff
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.2, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    desk.position.set(7, 0.85, -4);
    arcadeGroup.add(desk);

    const staff = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 2.2, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
    );
    staff.position.set(7, 1.35, -5.3);
    arcadeGroup.add(staff);
    Arcade.staffMesh = staff;

    Arcade.interactables.push({
      x: cx + 7,
      z: cz - 2.2,
      radius: 3.6,
      title: '💬 Casino Reception & Coffee Desk',
      render: renderReceptionModal
    });

    // Cash-Out Machine
    const cashOutMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.6, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b })
    );
    cashOutMesh.position.set(12.5, 1.55, -8);
    arcadeGroup.add(cashOutMesh);
    Arcade.interactables.push({
      x: cx + 10.8,
      z: cz - 8,
      radius: 3.2,
      title: '💵 Guest Voucher Cash-Out Machine',
      render: renderCashOutModal
    });

    // Basement Parlors (High-Stakes Poker Table + Pocket Clock + Vinny "The Clock" Moretti)
    const parlorCarpet = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 10),
      new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.7 })
    );
    parlorCarpet.rotation.x = -Math.PI / 2;
    parlorCarpet.position.set(0, 0.3, 8);
    parlorCarpet.raycast = () => {};
    arcadeGroup.add(parlorCarpet);

    const parlorSign = new THREE.Mesh(
      new THREE.BoxGeometry(12, 1.5, 0.25),
      new THREE.MeshBasicMaterial({
        map: makeBannerTexture('BASEMENT PARLORS — HIGH STAKES', 'VINNY "THE CLOCK" MORETTI • $85,000 MARKER', '#f43f5e', '#fda4af', '#facc15')
      })
    );
    parlorSign.position.set(0, 4.2, 12.2);
    arcadeGroup.add(parlorSign);

    const pokerTable = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 1.0, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.5 })
    );
    pokerTable.position.set(-2.5, 0.8, 8);
    arcadeGroup.add(pokerTable);

    const clockStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.1, 3.6, 16),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.4, metalness: 0.5 })
    );
    clockStand.position.set(5.2, 2.1, 9.5);
    arcadeGroup.add(clockStand);

    const clockHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.85, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    clockHand.position.set(5.2, 3.3, 8.9);
    clockHand.raycast = () => {};
    arcadeGroup.add(clockHand);
    Arcade.clockHandMesh = clockHand;

    const vinny = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.25, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.45 })
    );
    vinny.position.set(2.5, 1.4, 8);
    arcadeGroup.add(vinny);
    Arcade.vinnyMesh = vinny;

    Arcade.interactables.push({
      x: PARLOR_CENTER.x + 2.5,
      z: PARLOR_CENTER.z + 2.2,
      radius: 4.2,
      title: '🕰️ Vinny "The Clock" Moretti — Basement Parlor',
      render: renderVinnyParlorModal
    });

    // 4 PIN-Protected Slot Cabinets + Weighted Mats
    [-4.5, -1.5, 1.5, 4.5].forEach((ox, idx) => {
      const slotNum = idx + 1;
      const cabGrp = new THREE.Group();
      cabGrp.position.set(ox, 0.28, -10.5);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 3.2, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35 })
      );
      body.position.y = 1.6;

      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 512;
      scrCanvas.height = 512;
      const ctx = scrCanvas.getContext('2d');
      const texture = new THREE.CanvasTexture(scrCanvas);
      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(1.48, 1.5),
        new THREE.MeshBasicMaterial({ map: texture })
      );
      scr.position.set(0, 2.15, 0.62);

      const spinBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.18, 0.1, 14),
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      spinBtn.position.set(0.42, 1.25, 0.78);

      const matMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.04, 1.45),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      matMesh.position.set(0, 0.02, 1.45);

      cabGrp.add(body, scr, spinBtn, matMesh);
      arcadeGroup.add(cabGrp);

      const cab = {
        slotNumber: slotNum,
        headerTitle: `MIRAGE SLOT #0${slotNum}`,
        accentHex: slotNum === 2 ? '#f59e0b' : '#10b981',
        ctx,
        texture,
        spinBtn,
        reelIndices: [0, 2, 4],
        targetIndices: [0, 2, 4],
        spinning: false,
        spinElapsed: 0,
        pendingPayout: 0
      };
      drawCabinet(cab);
      Arcade.cabinets.push(cab);

      Arcade.interactables.push({
        x: cx + ox,
        z: cz - 9.0,
        radius: 2.6,
        cabinet: cab,
        title: `🎰 ${cab.headerTitle}`,
        render: renderSlotModal
      });
    });

    scene.add(arcadeGroup);
    syncCashToPlayer();
  }

  function findNearestArcadeSpot() {
    const p = GTA7.State && GTA7.State.player;
    if (!p || p.inVehicle || p.isFreefalling || p.activeModal) return null;
    for (const spot of Arcade.interactables) {
      if (Math.hypot(p.x - spot.x, p.z - spot.z) <= spot.radius) {
        return spot;
      }
    }
    return null;
  }

  function tickArcade(dt = 0.033) {
    buildArcadeInsideCasino(GTA7.State && GTA7.State.scene);
    const p = GTA7.State && GTA7.State.player;
    if (!p) return;

    const s = Arcade.sim;
    if (Arcade.clockHandMesh) {
      Arcade.clockHandMesh.rotation.z -= dt * 0.65;
    }
    if (Arcade.vinnyMesh) {
      Arcade.vinnyMesh.rotation.y = Math.atan2(p.x - (CASINO_CENTER.x + 2.5), p.z - (CASINO_CENTER.z + 8));
    }

    if (s.slotUnlocked && s.pinSessionSecondsRemaining > 0) {
      s.pinSessionSecondsRemaining = Math.max(0, s.pinSessionSecondsRemaining - dt);
      if (s.pinSessionSecondsRemaining === 0) {
        s.slotUnlocked = false;
        s.pinSessionSecondsRemaining = 0;
        refreshCabinets();
        showArcadeToast('🔒 30-minute slot session ended — re-enter PIN to continue.', '#f59e0b');
      }
    }

    if (Arcade.staffTask === 'toCoffee') {
      Arcade.staffBrewTimer -= dt;
      if (Arcade.staffMesh) {
        Arcade.staffMesh.position.x = THREE.MathUtils.lerp(Arcade.staffMesh.position.x, 3.5, dt * 3);
      }
      if (Arcade.staffBrewTimer <= 0) {
        Arcade.staffTask = 'returning';
        showArcadeToast(`☕ Receptionist brewed your ${Arcade.staffTargetDrink}!`, '#10b981');
      }
    } else if (Arcade.staffTask === 'returning' && Arcade.staffMesh) {
      Arcade.staffMesh.position.x = THREE.MathUtils.lerp(Arcade.staffMesh.position.x, 7.0, dt * 3);
      if (Math.abs(Arcade.staffMesh.position.x - 7.0) < 0.08) {
        Arcade.staffMesh.position.x = 7.0;
        Arcade.staffTask = 'atDesk';
      }
    }

    Arcade.cabinets.forEach((cab) => {
      if (!cab.spinning) return;
      cab.spinElapsed += dt;
      cab.reelIndices = cab.reelIndices.map((idx, i) =>
        cab.spinElapsed < 0.65 + i * 0.25 ? (idx + 1) % REEL_SYMBOLS.length : cab.targetIndices[i]
      );
      if (cab.spinElapsed >= 1.15) {
        cab.spinning = false;
        cab.spinBtn.position.y = 1.25;
        if (cab.pendingPayout > 0) {
          if (s.checkedInAsMember) s.mobileAccountBalance += cab.pendingPayout;
          else s.slotCredits += cab.pendingPayout;
          showArcadeToast(`🎉 Win line +£${cab.pendingPayout.toFixed(2)}!`, '#10b981');
        }
      }
      drawCabinet(cab);
    });

    const near = findNearestArcadeSpot();
    const banner = document.getElementById('prompt-banner');
    if (banner && near && !p.activeModal && !p.isFreefalling && !p.inVehicle) {
      banner.textContent = `Press [R]: ${near.title}  •  [P]: Penumbra OS Phone`;
      banner.classList.remove('hidden');
    }
  }

  GTA7.setRoyalMirageCasinoCenter = function (x, z) {
    if (typeof x !== 'number' || typeof z !== 'number') return;
    const prevX = CASINO_CENTER.x;
    const prevZ = CASINO_CENTER.z;
    CASINO_CENTER = { x, z };
    PARLOR_CENTER = { x, z: z + 8 };

    const dx = x - prevX;
    const dz = z - prevZ;

    if (Arcade.arcadeGroup) {
      Arcade.arcadeGroup.position.set(x, 0, z);
    }
    for (const spot of Arcade.interactables) {
      spot.x += dx;
      spot.z += dz;
    }
  };

  GTA7.goToMirageSlots = function () {
    const S = GTA7.State;
    buildArcadeInsideCasino(S && S.scene);
    const p = S && S.player;
    if (!p) return;
    p.inVehicle = null;
    p.x = CASINO_CENTER.x - 4.5;
    p.y = 0.28;
    p.z = CASINO_CENTER.z - 9.0;
    p.yaw = Math.PI;
    if (p.mesh) {
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.y = p.yaw;
    }
    showArcadeToast('🎰 Snapped to MIRAGE SLOT #01 — press [R] to enter PIN.', '#10b981');
  };

  window.addEventListener('keydown', (e) => {
    const p = GTA7.State && GTA7.State.player;
    if (!p) return;
    if (e.key.toLowerCase() === 'p' && !p.activeModal && !p.isFreefalling) {
      openArcadeModal('📱 Penumbra OS // eWallet & S.A.S.E', renderPenumbraPhoneModal);
    } else if (e.key === 'Escape' && Arcade.modalBackdrop && Arcade.modalBackdrop.classList.contains('open')) {
      closeArcadeModal();
    }
  });

  if (typeof GTA7.initWorld === 'function') {
    const origInit = GTA7.initWorld;
    GTA7.initWorld = function () {
      const r = origInit.apply(this, arguments);
      buildArcadeInsideCasino(GTA7.State && GTA7.State.scene);
      return r;
    };
  }

  if (typeof GTA7.handleInteract === 'function') {
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      if (Arcade.modalBackdrop && Arcade.modalBackdrop.classList.contains('open')) {
        closeArcadeModal();
        return;
      }
      const near = findNearestArcadeSpot();
      if (near) {
        openArcadeModal(near.title, near.render);
        return;
      }
      return origInteract.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const r = origLife.apply(this, arguments);
      tickArcade(0.033);
      return r;
    };
  }
})();
