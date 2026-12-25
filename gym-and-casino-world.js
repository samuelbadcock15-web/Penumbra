window.GTA7 = window.GTA7 || {};

(function () {
  const GYM_POS = { x: -1100, z: 300, w: 68, d: 62 };
  const CASINO_POS = { x: -1700, z: -300, w: 130, d: 120 };
  const ROYAL_MIRAGE_POS = { x: -1425, z: -312, radius: 24 };
  const BASEMENT_SLOTS_URL = 'royal-mirage-basement-slots.html';

  const WorldVenues = {
    initialized: false,
    spots: [],
    toastEl: null,
    toastTimer: 0,
    liftAnimTimer: 0,
    hudPinBtnEl: null,
    hudPocketEl: null,
    terminalEl: null,
    pocketDrawerEl: null,
    escBound: false,
    clickBound: false,
    pinSlotMeshes: [],
    pickupGroup: null,
    pickupPos: { x: CASINO_POS.x - 8, z: CASINO_POS.z - 21.2 },
    pickupCollected: false,
    pinSession: {
      activeSlot: null,
      pinBoundSlot: null,
      pinCode: null,
      pinConsumedOnce: false,
      pinExpiredFromSystem: false,
      reentryWindowSeconds: 0,
      qrPaired: false,
      matPaused: false,
      matPausedSlot: null,
      matAlertActive: false,
      matAlertSlot: null,
      credits: 0,
      secondsLeft: 0,
      enteredDigits: '',
      checkedInVia: null,
      statusText: 'LOCKED — CHECK IN OR ENTER 4-DIGIT PIN'
    }
  };

  function ensureToast() {
    if (WorldVenues.toastEl) return WorldVenues.toastEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'venue-world-toast';
    el.style.cssText = [
      'position:fixed',
      'bottom:92px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(9,14,26,0.94)',
      'border:1px solid rgba(6,182,212,0.75)',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:999px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace',
      'font-size:12px',
      'font-weight:800',
      'z-index:26',
      'pointer-events:none',
      'display:none',
      'box-shadow:0 10px 28px rgba(0,0,0,0.68)'
    ].join(';');
    hud.appendChild(el);
    WorldVenues.toastEl = el;
    return el;
  }

  function showToast(msg, borderColor = '#06b6d4') {
    const el = ensureToast();
    if (!el) return;
    el.style.borderColor = borderColor;
    el.textContent = msg;
    el.style.display = 'block';
    WorldVenues.toastTimer = 175;
  }

  function issueFreshPinSession(sourceLabel) {
    const sess = WorldVenues.pinSession;
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    sess.pinCode = pin;
    sess.pinConsumedOnce = false;
    sess.pinExpiredFromSystem = false;
    sess.reentryWindowSeconds = 0;
    sess.pinBoundSlot = null;
    sess.activeSlot = null;
    sess.matPaused = false;
    sess.matPausedSlot = null;
    sess.matAlertActive = false;
    sess.matAlertSlot = null;
    sess.secondsLeft = 0;
    sess.enteredDigits = '';
    sess.checkedInVia = sourceLabel;
    sess.statusText = `ISSUED PIN ${pin} — ENTER AT SLOT`;
    return pin;
  }

  function unlockSlotWithPinSession(slotNum, viaLabel) {
    const sess = WorldVenues.pinSession;
    sess.activeSlot = slotNum;
    sess.pinBoundSlot = slotNum;
    sess.pinConsumedOnce = true;
    sess.pinExpiredFromSystem = false;
    sess.reentryWindowSeconds = 0;
    sess.matPaused = false;
    sess.matPausedSlot = null;
    sess.matAlertActive = false;
    sess.matAlertSlot = null;
    sess.secondsLeft = 30 * 60;
    sess.enteredDigits = '';
    if (viaLabel) sess.checkedInVia = viaLabel;
    sess.statusText = 'UNLOCKED — 30M SESSION';
    syncPinCabinetVisuals();
  }

  function triggerThirtyMinLock() {
    const sess = WorldVenues.pinSession;
    const slotNum = sess.pinBoundSlot || sess.activeSlot || 1;
    sess.activeSlot = null;
    sess.matPaused = false;
    sess.matPausedSlot = null;
    sess.secondsLeft = 0;
    sess.enteredDigits = '';
    sess.reentryWindowSeconds = 120;
    sess.statusText = `30M LOCKED — RE-ENTER PIN WITHIN 2M (#0${slotNum})`;
    syncPinCabinetVisuals();
    showToast(`30 minutes reached — Slot #0${slotNum} locked. Re-enter PIN within 2m.`, '#f59e0b');
  }

  function isNearRoyalMirageBasement(p) {
    if (!p || p.inVehicle || p.isFreefalling) return false;
    const center = (GTA7.State && GTA7.State.royalMirageCasino) || ROYAL_MIRAGE_POS;
    const cx = typeof center.x === 'number' ? center.x : ROYAL_MIRAGE_POS.x;
    const cz = typeof center.z === 'number' ? center.z : ROYAL_MIRAGE_POS.z;
    return Math.hypot((p.x || 0) - cx, (p.z || 0) - cz) < ROYAL_MIRAGE_POS.radius;
  }

  function isPlayerInCasinoArea(p) {
    if (!p) return false;
    const inMainCasino =
      Math.abs((p.x || 0) - CASINO_POS.x) <= CASINO_POS.w * 0.62 &&
      Math.abs((p.z || 0) - CASINO_POS.z) <= CASINO_POS.d * 0.62;
    return inMainCasino || isNearRoyalMirageBasement(p);
  }

  function hasPocketGear(p) {
    return Boolean(p && p.hasCasinoPhone && p.hasCasinoWallet);
  }

  function isNearAnyVehicle(S, p) {
    if (!S || !p || !Array.isArray(S.vehicles)) return false;
    return S.vehicles.some(
      (v) =>
        v &&
        !v.exploded &&
        Math.hypot((v.x || 0) - (p.x || 0), (v.z || 0) - (p.z || 0)) < (v.radius || 3.4) + 3.5
    );
  }

  function clearCasinoModals() {
    const p = GTA7.State && GTA7.State.player;
    if (WorldVenues.terminalEl) WorldVenues.terminalEl.style.display = 'none';
    if (WorldVenues.pocketDrawerEl) WorldVenues.pocketDrawerEl.style.display = 'none';
    const basement = document.getElementById('royal-mirage-slots-modal');
    if (basement) basement.style.display = 'none';
    if (
      p &&
      (p.activeModal === 'pin_slot_quick' ||
        p.activeModal === 'casino_pocket' ||
        p.activeModal === 'royal_mirage_slots')
    ) {
      p.activeModal = null;
    }
  }

  function ensurePinSlotsButton() {
    if (WorldVenues.hudPinBtnEl) return WorldVenues.hudPinBtnEl;
    const hud = document.getElementById('hud') || document.body;
    const btn = document.createElement('button');
    btn.id = 'hud-pin-slots-btn';
    btn.type = 'button';
    btn.textContent = 'PIN SLOTS [R]';
    btn.style.cssText = [
      'position:fixed',
      'top:14px',
      'left:192px',
      'background:rgba(9,14,26,0.92)',
      'border:1px solid rgba(250,204,21,0.75)',
      'color:#fde047',
      'padding:7px 12px',
      'border-radius:12px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace',
      'font-size:11px',
      'font-weight:800',
      'z-index:35',
      'cursor:pointer',
      'display:none',
      'box-shadow:0 8px 24px rgba(0,0,0,0.55)'
    ].join(';');
    btn.addEventListener('click', () => {
      const p = GTA7.State && GTA7.State.player;
      if (!hasPocketGear(p)) {
        showToast('Pick up your mobile & wallet near the PIN slots first.', '#ef4444');
        return;
      }
      const sess = WorldVenues.pinSession;
      openPinSlotTerminal(sess.activeSlot || sess.pinBoundSlot || 1);
    });
    hud.appendChild(btn);
    WorldVenues.hudPinBtnEl = btn;
    return btn;
  }

  function ensurePocketPill() {
    if (WorldVenues.hudPocketEl) return WorldVenues.hudPocketEl;
    const hud = document.getElementById('hud') || document.body;
    const wrap = document.createElement('div');
    wrap.id = 'hud-casino-pocket';
    wrap.style.cssText = 'position:fixed;top:14px;left:322px;display:none;gap:6px;z-index:35;';

    const phoneBtn = document.createElement('button');
    phoneBtn.type = 'button';
    phoneBtn.textContent = '📱 PHONE';
    phoneBtn.style.cssText =
      'background:rgba(9,14,26,0.92);border:1px solid rgba(6,182,212,0.75);color:#67e8f9;padding:7px 11px;border-radius:12px;font-family:ui-monospace,monospace;font-size:11px;font-weight:800;cursor:pointer;';
    phoneBtn.addEventListener('click', () => openPocketDrawer('phone'));

    const walletBtn = document.createElement('button');
    walletBtn.type = 'button';
    walletBtn.textContent = '👛 WALLET';
    walletBtn.style.cssText =
      'background:rgba(9,14,26,0.92);border:1px solid rgba(16,185,129,0.75);color:#6ee7b7;padding:7px 11px;border-radius:12px;font-family:ui-monospace,monospace;font-size:11px;font-weight:800;cursor:pointer;';
    walletBtn.addEventListener('click', () => openPocketDrawer('wallet'));

    wrap.append(phoneBtn, walletBtn);
    hud.appendChild(wrap);
    WorldVenues.hudPocketEl = wrap;
    return wrap;
  }

  function syncCasinoHudButtons(p) {
    const inArea = Boolean(p && !p.inVehicle && isPlayerInCasinoArea(p) && !p.activeModal);
    const pinBtn = ensurePinSlotsButton();
    const pocket = ensurePocketPill();
    const sess = WorldVenues.pinSession;

    if (sess.pinExpiredFromSystem) {
      pinBtn.textContent = 'PIN EXPIRED';
    } else if (sess.activeSlot && sess.secondsLeft > 0 && !sess.matPaused) {
      const m = Math.floor(sess.secondsLeft / 60);
      const s = String(Math.floor(sess.secondsLeft % 60)).padStart(2, '0');
      pinBtn.textContent = `🔓 ${m}:${s}`;
    } else if (sess.matPausedSlot) {
      pinBtn.textContent = `⏸️ MAT #0${sess.matPausedSlot}`;
    } else if (sess.reentryWindowSeconds > 0 && sess.pinCode) {
      pinBtn.textContent = `🔁 RE-PIN (${Math.ceil(sess.reentryWindowSeconds)}s)`;
    } else if (sess.pinCode) {
      pinBtn.textContent = `PIN ${sess.pinCode}`;
    } else {
      pinBtn.textContent = 'PIN SLOTS [R]';
    }

    pinBtn.style.display = inArea ? 'inline-flex' : 'none';
    pocket.style.display = inArea && hasPocketGear(p) ? 'flex' : 'none';
  }

  function collectCasinoPhoneAndWallet(p) {
    if (!p) return;
    if (!hasPocketGear(p)) {
      p.hasCasinoPhone = true;
      p.hasCasinoWallet = true;
      p.casinoPhoneNumber = p.casinoPhoneNumber || '07700 900482';
      p.casinoBankCard = p.casinoBankCard || 'Barclays •••• 4829';
      p.casinoWalletCash = typeof p.casinoWalletCash === 'number' ? p.casinoWalletCash : 250;
      p.money = (p.money || 0) + p.casinoWalletCash;
      WorldVenues.pickupCollected = true;
      if (WorldVenues.pickupGroup) WorldVenues.pickupGroup.visible = false;
      showToast('Mobile & wallet in back pocket (+$250 cash + card).', '#10b981');
      syncCasinoHudButtons(p);
    } else {
      openPocketDrawer('phone');
    }
  }

  function closePocketDrawer() {
    const p = GTA7.State && GTA7.State.player;
    if (WorldVenues.pocketDrawerEl) WorldVenues.pocketDrawerEl.style.display = 'none';
    if (p && p.activeModal === 'casino_pocket') p.activeModal = null;
  }

  function openPocketDrawer(tab = 'phone') {
    const S = GTA7.State;
    const p = S && S.player;
    if (!hasPocketGear(p)) {
      showToast('Pick up mobile & wallet near the PIN slots first.', '#ef4444');
      return;
    }

    let el = WorldVenues.pocketDrawerEl;
    if (!el) {
      el = document.createElement('div');
      el.id = 'casino-pocket-drawer';
      el.style.cssText = [
        'position:fixed',
        'top:50%',
        'left:50%',
        'transform:translate(-50%,-50%)',
        'width:min(92vw,390px)',
        'z-index:74',
        'display:none',
        'background:#060c18',
        'border:2px solid #20C20E',
        'border-radius:28px',
        'padding:16px',
        'color:#f8fafc',
        'font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace',
        'box-shadow:0 24px 64px rgba(0,0,0,0.88)'
      ].join(';');
      document.body.appendChild(el);
      WorldVenues.pocketDrawerEl = el;
    }

    const sess = WorldVenues.pinSession;
    const cash = Math.round(p.money || 0);
    const card = p.casinoBankCard || 'Barclays •••• 4829';
    const phoneNo = p.casinoPhoneNumber || '07700 900482';

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:10px;margin-bottom:12px;">
        <div style="display:flex;gap:6px;">
          <button id="pk-tab-phone" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid ${tab === 'phone' ? '#20C20E' : '#334155'};background:${tab === 'phone' ? '#0a1810' : '#0f172a'};color:${tab === 'phone' ? '#20C20E' : '#cbd5e1'};font-weight:800;cursor:pointer;">PENUMBRA OS</button>
          <button id="pk-tab-wallet" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid ${tab === 'wallet' ? '#10b981' : '#334155'};background:${tab === 'wallet' ? '#064e3b' : '#0f172a'};color:${tab === 'wallet' ? '#6ee7b7' : '#cbd5e1'};font-weight:800;cursor:pointer;">WALLET</button>
        </div>
        <button id="pk-close" type="button" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:50%;width:28px;height:28px;cursor:pointer;">✕</button>
      </div>
      ${
        tab === 'phone'
          ? `
        <div style="background:#050505;border:1px solid rgba(32,194,14,0.45);border-radius:16px;padding:12px;margin-bottom:10px;font-size:12px;line-height:1.6;color:#20C20E;">
          <div>LINE: <strong>${phoneNo}</strong> • WI-FI: <strong>ROYAL_MIRAGE</strong></div>
          <div>CHECK-IN: <strong>${sess.checkedInVia || 'NOT CHECKED IN'}</strong></div>
          <div>PIN: <strong>${sess.pinExpiredFromSystem ? 'EXPIRED' : sess.pinCode || '----'}</strong> • QR: <strong>${sess.qrPaired ? 'PAIRED' : 'READY'}</strong></div>
        </div>
        <button id="pk-checkin-kiosk" type="button" style="width:100%;padding:10px;border-radius:10px;border:1px solid #06b6d4;background:#0f2942;color:#38bdf8;font-weight:900;cursor:pointer;margin-bottom:7px;">Kiosk Check-In (Issue Fresh PIN)</button>
        <button id="pk-checkin-desk" type="button" style="width:100%;padding:10px;border-radius:10px;border:1px solid #10b981;background:#064e3b;color:#6ee7b7;font-weight:900;cursor:pointer;margin-bottom:7px;">Reception Desk Check-In + QR Pair</button>
        <button id="pk-open-slots" type="button" style="width:100%;padding:10px;border-radius:10px;border:0;background:#f59e0b;color:#1c1002;font-weight:900;cursor:pointer;">Open PIN Slot Terminal</button>
      `
          : `
        <div style="background:#451a03;border:2px solid #92400e;border-radius:16px;padding:12px;margin-bottom:10px;">
          <div style="background:linear-gradient(135deg,#059669,#34d399);color:#022c22;border-radius:10px;padding:10px;font-weight:900;display:flex;justify-content:space-between;margin-bottom:10px;">
            <span>CASH NOTES</span>
            <span>$${cash.toLocaleString()}</span>
          </div>
          <div style="background:linear-gradient(135deg,#0284c7,#1e3a8a);border-radius:10px;padding:10px;border:1px solid rgba(125,211,252,0.45);font-size:12px;">
            <div style="font-weight:900;color:#f8fafc;">${card}</div>
            <div style="color:#bae6fd;margin-top:4px;">CONTACTLESS &amp; CHIP READY</div>
          </div>
        </div>
      `
      }
    `;

    p.activeModal = 'casino_pocket';
    el.style.display = 'block';
    el.querySelector('#pk-close').onclick = closePocketDrawer;
    el.querySelector('#pk-tab-phone').onclick = () => openPocketDrawer('phone');
    el.querySelector('#pk-tab-wallet').onclick = () => openPocketDrawer('wallet');

    const kioskBtn = el.querySelector('#pk-checkin-kiosk');
    if (kioskBtn) {
      kioskBtn.onclick = () => {
        const pin = issueFreshPinSession('KIOSK');
        showToast(`Kiosk check-in complete — PIN ${pin}`, '#38bdf8');
        syncPinCabinetVisuals();
        openPocketDrawer('phone');
      };
    }
    const deskBtn = el.querySelector('#pk-checkin-desk');
    if (deskBtn) {
      deskBtn.onclick = () => {
        const pin = !sess.pinCode || sess.pinExpiredFromSystem ? issueFreshPinSession('RECEPTION') : sess.pinCode;
        sess.qrPaired = true;
        sess.checkedInVia = 'RECEPTION';
        showToast(`Reception check-in & QR paired — PIN ${pin}`, '#10b981');
        syncPinCabinetVisuals();
        openPocketDrawer('phone');
      };
    }
    const slotsBtn = el.querySelector('#pk-open-slots');
    if (slotsBtn) {
      slotsBtn.onclick = () => {
        closePocketDrawer();
        openPinSlotTerminal(sess.activeSlot || sess.pinBoundSlot || 1);
      };
    }
  }

  function makePinCabinetFaceTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return { ctx, tex };
  }

  function syncPinCabinetVisuals() {
    const sess = WorldVenues.pinSession;
    const unlocked = Boolean(sess.activeSlot && sess.secondsLeft > 0 && !sess.matPaused);

    WorldVenues.pinSlotMeshes.forEach(({ slotNum, lockHeader, matMesh, ctx, tex }) => {
      const isThisUnlocked = unlocked && sess.activeSlot === slotNum;
      const isThisPaused = (sess.matPausedSlot === slotNum) || (sess.matPaused && sess.pinBoundSlot === slotNum);

      if (lockHeader && lockHeader.material) {
        lockHeader.material.color.setHex(isThisUnlocked ? 0x10b981 : isThisPaused ? 0xf59e0b : 0xef4444);
      }
      if (matMesh && matMesh.material) {
        matMesh.material.color.setHex(isThisUnlocked ? 0x10b981 : isThisPaused ? 0xef4444 : 0xf59e0b);
      }
      if (ctx && tex) {
        ctx.fillStyle = '#070b16';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = isThisUnlocked ? '#10b981' : isThisPaused ? '#f59e0b' : '#ef4444';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 240);

        ctx.fillStyle = isThisUnlocked ? '#059669' : isThisPaused ? '#d97706' : '#dc2626';
        ctx.fillRect(18, 18, 220, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`PIN #0${slotNum}`, 128, 47);

        ctx.fillStyle = isThisUnlocked ? '#6ee7b7' : isThisPaused ? '#fde68a' : '#fca5a5';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(
          isThisUnlocked ? 'UNLOCKED' : isThisPaused ? 'MAT PAUSED' : sess.pinExpiredFromSystem ? 'EXPIRED' : 'LOCKED',
          128,
          130
        );

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(
          isThisUnlocked ? `$${Math.round(sess.credits).toLocaleString()} CR` : sess.pinCode ? `PIN ${sess.pinCode}` : 'MOBILE / PIN',
          128,
          204
        );
        tex.needsUpdate = true;
      }
    });
  }

  function closePinSlotTerminal() {
    const p = GTA7.State && GTA7.State.player;
    if (WorldVenues.terminalEl) WorldVenues.terminalEl.style.display = 'none';
    if (p && p.activeModal === 'pin_slot_quick') p.activeModal = null;
  }

  function settlePinSessionToPlayer() {
    const S = GTA7.State;
    const p = S && S.player;
    const sess = WorldVenues.pinSession;
    if (p && sess.credits > 0) {
      p.money = (p.money || 0) + sess.credits;
      showToast(`Cashed out $${Math.round(sess.credits).toLocaleString()} to wallet.`, '#10b981');
      sess.credits = 0;
    }
    sess.activeSlot = null;
    sess.pinBoundSlot = null;
    sess.secondsLeft = 0;
    sess.matPaused = false;
    sess.matPausedSlot = null;
    sess.matAlertActive = false;
    sess.matAlertSlot = null;
    sess.qrPaired = false;
    sess.enteredDigits = '';
    sess.statusText = 'LOCKED — CHECK IN OR ENTER 4-DIGIT PIN';
    syncPinCabinetVisuals();
  }

  function renderPinSlotTerminal(slotNum) {
    const el = WorldVenues.terminalEl;
    if (!el) return;
    const S = GTA7.State;
    const p = (S && S.player) || {};
    const sess = WorldVenues.pinSession;
    const unlocked = Boolean(sess.activeSlot === slotNum && sess.secondsLeft > 0 && !sess.matPaused);
    const pausedOnMat = sess.matPausedSlot === slotNum || (sess.matPaused && sess.pinBoundSlot === slotNum);
    const mins = Math.floor(sess.secondsLeft / 60);
    const secs = String(Math.floor(sess.secondsLeft % 60)).padStart(2, '0');

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:10px;margin-bottom:12px;">
        <div>
          <div style="font-size:15px;font-weight:900;color:#f8fafc;">PIN-PROTECTED SLOT #0${slotNum}</div>
          <div style="font-size:11px;color:#67e8f9;">CASH $${Math.round(p.money || 0).toLocaleString()} • ${sess.checkedInVia || 'PENDING CHECK-IN'}</div>
        </div>
        <button id="pin-term-close" type="button" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:50%;width:30px;height:30px;cursor:pointer;">✕</button>
      </div>
      <div style="background:#070c17;border:2px solid ${unlocked ? '#10b981' : pausedOnMat ? '#f59e0b' : '#ef4444'};border-radius:14px;padding:12px;text-align:center;margin-bottom:12px;">
        <div style="font-size:11px;color:#cbd5e1;margin-bottom:4px;">${sess.statusText}</div>
        <div style="font-size:26px;font-weight:900;letter-spacing:0.22em;color:${unlocked ? '#6ee7b7' : '#f8fafc'};">
          ${unlocked ? `🔓 ${mins}:${secs}` : sess.enteredDigits.padEnd(4, '•')}
        </div>
      </div>
      ${
        !unlocked
          ? `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;max-width:260px;margin:0 auto 10px;">
          ${['1','2','3','4','5','6','7','8','9','CLR','0','OK'].map((k) => `
            <button data-pin-key="${k}" type="button" style="padding:10px 0;border-radius:10px;border:1px solid rgba(148,163,184,0.3);background:#1e293b;color:#f8fafc;font-weight:900;cursor:pointer;">${k}</button>
          `).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button id="pin-use-mobile" type="button" style="padding:10px;border-radius:11px;border:0;background:linear-gradient(135deg,#06b6d4,#0284c7);color:#03151c;font-weight:900;cursor:pointer;">Unlock via Mobile QR</button>
          <button id="pin-kiosk-pin" type="button" style="padding:10px;border-radius:11px;border:0;background:linear-gradient(135deg,#10b981,#059669);color:#021a11;font-weight:900;cursor:pointer;">Kiosk / Desk PIN</button>
        </div>
      `
          : `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <button id="pin-load" type="button" style="padding:11px;border-radius:11px;border:0;background:linear-gradient(135deg,#f59e0b,#d97706);color:#1c1002;font-weight:900;cursor:pointer;">Card / Cash +$500</button>
          <button id="pin-spin" type="button" style="padding:11px;border-radius:11px;border:0;background:linear-gradient(135deg,#10b981,#059669);color:#021a11;font-weight:900;cursor:pointer;">Spin ($100)</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button id="pin-mat" type="button" style="padding:10px;border-radius:11px;border:1px solid #475569;background:#1e293b;color:#fde68a;font-weight:800;cursor:pointer;">${pausedOnMat ? 'Resume Mat' : 'Pause Mat'}</button>
          <button id="pin-settle" type="button" style="padding:10px;border-radius:11px;border:0;background:linear-gradient(135deg,#dc2626,#991b1b);color:#fff;font-weight:900;cursor:pointer;">Settle &amp; Lock</button>
        </div>
      `
      }
    `;

    el.querySelector('#pin-term-close').onclick = closePinSlotTerminal;

    const commitPin = () => {
      if (sess.pinExpiredFromSystem || !sess.pinCode) {
        sess.enteredDigits = '';
        sess.statusText = 'PIN EXPIRED — CHECK IN AT KIOSK OR DESK';
        renderPinSlotTerminal(slotNum);
        return;
      }
      if (sess.enteredDigits === sess.pinCode) {
        if (sess.pinConsumedOnce && sess.reentryWindowSeconds <= 0 && sess.pinBoundSlot !== slotNum) {
          sess.enteredDigits = '';
          sess.statusText = 'PIN ALREADY CONSUMED — CHECK IN FOR NEW PIN';
          renderPinSlotTerminal(slotNum);
          return;
        }
        unlockSlotWithPinSession(slotNum, sess.checkedInVia || 'PIN');
        showToast(`Unlocked Slot #0${slotNum} (30m session).`, '#10b981');
      } else {
        sess.enteredDigits = '';
        sess.statusText = 'PIN MISMATCH — CHECK IN AT KIOSK OR MOBILE';
      }
      renderPinSlotTerminal(slotNum);
    };

    el.querySelectorAll('[data-pin-key]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.getAttribute('data-pin-key');
        if (key === 'CLR') {
          sess.enteredDigits = '';
          renderPinSlotTerminal(slotNum);
        } else if (key === 'OK') {
          commitPin();
        } else if (sess.enteredDigits.length < 4) {
          sess.enteredDigits += key;
          if (sess.enteredDigits.length === 4) {
            commitPin();
          } else {
            renderPinSlotTerminal(slotNum);
          }
        }
      };
    });

    const mobileBtn = el.querySelector('#pin-use-mobile');
    if (mobileBtn) {
      mobileBtn.onclick = () => {
        if (!sess.pinCode || sess.pinExpiredFromSystem) {
          issueFreshPinSession('MOBILE QR');
        }
        sess.qrPaired = true;
        unlockSlotWithPinSession(slotNum, 'MOBILE QR');
        showToast(`Unlocked Slot #0${slotNum} via Mobile QR.`, '#06b6d4');
        renderPinSlotTerminal(slotNum);
      };
    }

    const kioskBtn = el.querySelector('#pin-kiosk-pin');
    if (kioskBtn) {
      kioskBtn.onclick = () => {
        const pin = issueFreshPinSession('KIOSK / DESK');
        sess.enteredDigits = pin;
        sess.statusText = `ISSUED PIN ${pin} — TAP OK`;
        syncPinCabinetVisuals();
        renderPinSlotTerminal(slotNum);
      };
    }

    const loadBtn = el.querySelector('#pin-load');
    if (loadBtn) {
      loadBtn.onclick = () => {
        if ((p.money || 0) < 500) {
          showToast('Not enough cash/card balance for $500.', '#ef4444');
          return;
        }
        p.money -= 500;
        sess.credits += 500;
        syncPinCabinetVisuals();
        renderPinSlotTerminal(slotNum);
      };
    }

    const spinBtn = el.querySelector('#pin-spin');
    if (spinBtn) {
      spinBtn.onclick = () => {
        if (sess.matPaused || sess.matPausedSlot === slotNum) {
          showToast('Step back onto the weighted mat to resume.', '#f59e0b');
          return;
        }
        if (sess.credits < 100) {
          showToast('Load $500 first.', '#ef4444');
          return;
        }
        sess.credits -= 100;
        const win = Math.random() < 0.38 ? 350 : 0;
        sess.credits += win;
        showToast(win ? 'WIN LINE +$350' : 'NO WIN -$100', win ? '#10b981' : '#ef4444');
        syncPinCabinetVisuals();
        renderPinSlotTerminal(slotNum);
      };
    }

    const matBtn = el.querySelector('#pin-mat');
    if (matBtn) {
      matBtn.onclick = () => {
        const nextPaused = !(sess.matPaused || sess.matPausedSlot === slotNum);
        sess.matPaused = nextPaused;
        sess.matPausedSlot = nextPaused ? slotNum : null;
        sess.matAlertActive = nextPaused;
        sess.matAlertSlot = nextPaused ? slotNum : null;
        sess.statusText = nextPaused ? 'PAUSED OFF WEIGHTED MAT' : 'UNLOCKED ON WEIGHTED MAT';
        syncPinCabinetVisuals();
        renderPinSlotTerminal(slotNum);
      };
    }

    const settleBtn = el.querySelector('#pin-settle');
    if (settleBtn) {
      settleBtn.onclick = () => {
        settlePinSessionToPlayer();
        renderPinSlotTerminal(slotNum);
      };
    }
  }

  function openPinSlotTerminal(slotNum = 1) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!hasPocketGear(p)) {
      showToast('Pick up mobile & wallet near the PIN slots first.', '#ef4444');
      return;
    }

    let el = WorldVenues.terminalEl;
    if (!el) {
      el = document.createElement('div');
      el.id = 'pin-slot-quick-card';
      el.style.cssText = [
        'position:fixed',
        'top:50%',
        'left:50%',
        'transform:translate(-50%,-50%)',
        'width:min(92vw,480px)',
        'max-height:80vh',
        'overflow:auto',
        'z-index:70',
        'display:none',
        'background:rgba(9,14,26,0.96)',
        'border:1px solid rgba(6,182,212,0.75)',
        'border-radius:22px',
        'padding:18px',
        'color:#f8fafc',
        'font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace',
        'box-shadow:0 24px 60px rgba(0,0,0,0.85)'
      ].join(';');
      document.body.appendChild(el);
      WorldVenues.terminalEl = el;
    }

    if (!WorldVenues.escBound) {
      WorldVenues.escBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (WorldVenues.pocketDrawerEl && WorldVenues.pocketDrawerEl.style.display !== 'none') {
            closePocketDrawer();
          } else if (WorldVenues.terminalEl && WorldVenues.terminalEl.style.display !== 'none') {
            closePinSlotTerminal();
          }
        }
      });
    }

    p.activeModal = 'pin_slot_quick';
    renderPinSlotTerminal(slotNum);
    el.style.display = 'block';
  }

  function bindCanvasPickupTap() {
    if (WorldVenues.clickBound || !window.THREE) return;
    const S = GTA7.State;
    const canvas = (S && S.renderer && S.renderer.domElement) || document.querySelector('canvas');
    if (!canvas) return;
    WorldVenues.clickBound = true;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    canvas.addEventListener('pointerup', (e) => {
      const curS = GTA7.State;
      const p = curS && curS.player;
      const cam = curS && curS.camera;
      if (!p || !cam || p.inVehicle || p.activeModal) return;

      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, cam);

      if (WorldVenues.pickupGroup && WorldVenues.pickupGroup.visible) {
        if (raycaster.intersectObjects(WorldVenues.pickupGroup.children, true).length > 0) {
          collectCasinoPhoneAndWallet(p);
          return;
        }
      }
      for (const entry of WorldVenues.pinSlotMeshes) {
        const hits = raycaster.intersectObjects([entry.screen, entry.lockHeader].filter(Boolean), false);
        if (hits.length > 0) {
          if (!hasPocketGear(p)) {
            showToast('Pick up mobile & wallet near the PIN slots first.', '#ef4444');
            return;
          }
          openPinSlotTerminal(entry.slotNum);
          return;
        }
      }
    });
  }

  function stripGymAndCasinoPopups() {
    const S = GTA7.State;
    if (Array.isArray(S && S.interactiveSpots)) {
      for (let i = S.interactiveSpots.length - 1; i >= 0; i--) {
        const m = S.interactiveSpots[i].modal;
        if (m === 'gym' || m === 'casino') S.interactiveSpots.splice(i, 1);
      }
    }
    ['gym-modal', 'casino-modal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.add('hidden');
        el.style.display = 'none';
      }
    });
    if (S && S.player && (S.player.activeModal === 'gym' || S.player.activeModal === 'casino')) {
      S.player.activeModal = null;
    }
  }

  function createStaffMember(scene, x, z, yaw, shirtHex, accentHex, roleLabel) {
    const S = GTA7.State;
    const mesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? GTA7.Models.createHumanMesh({
            isPlayer: false,
            jacketHex: shirtHex,
            accentHex: accentHex,
            pantsHex: 0x090d16,
            skinHex: 0xe0ac69,
            hairHex: 0x18181b
          })
        : new THREE.Group();
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    mesh.userData.staffRole = roleLabel;
    scene.add(mesh);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(mesh);
    return mesh;
  }

  function registerSpot(spot) {
    WorldVenues.spots.push(spot);
  }

  function buildGymInteriorAndWeights(scene) {
    const S = GTA7.State;
    const { x: gx, z: gz } = GYM_POS;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 });
    const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matGreen = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });

    const benchGroup = new THREE.Group();
    benchGroup.position.set(gx - 12, 0, gz - 8);
    const gymMat = new THREE.Mesh(new THREE.BoxGeometry(7, 0.2, 6), matGreen);
    gymMat.position.y = 0.1;
    const benchPad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 4.2), plateMat);
    benchPad.position.set(0, 0.45, 0);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 10), steelMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 2.3, 0.8);
    [-2.2, 2.2].forEach((wx) => {
      const weightPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.28, 18), accentMat);
      weightPlate.rotation.z = Math.PI / 2;
      weightPlate.position.set(wx, 2.3, 0.8);
      benchGroup.add(weightPlate);
    });
    benchGroup.add(gymMat, benchPad, bar);
    scene.add(benchGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(benchGroup);

    const benchRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    benchRing.rotation.x = -Math.PI / 2;
    benchRing.position.set(gx - 12, 0.26, gz - 5.2);
    benchRing.raycast = () => {};
    scene.add(benchRing);

    registerSpot({
      id: 'gym_bench',
      label: 'Lift Heavy Barbell ($100 • +20 Max HP)',
      cost: 100,
      x: gx - 12,
      z: gz - 5.2,
      radius: 3.6,
      requiresVehicle: false,
      action(p) {
        p.maxHealth = Math.min(250, p.maxHealth + 20);
        p.health = p.maxHealth;
        WorldVenues.liftAnimTimer = 75;
        showToast(`Max HP is now ${p.maxHealth} (-$100)`, '#38bdf8');
      }
    });

    const rackGroup = new THREE.Group();
    rackGroup.position.set(gx - 12, 0, gz + 9);
    const rackStand = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.5, 1.2), steelMat);
    rackStand.position.y = 0.75;
    const bag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 4.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 })
    );
    bag.position.set(3.8, 3.2, 0);
    [-1.8, 0, 1.8].forEach((dx) => {
      const db = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 0.45), accentMat);
      db.position.set(dx, 1.65, 0);
      rackGroup.add(db);
    });
    rackGroup.add(rackStand, bag);
    scene.add(rackGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(rackGroup);

    const bagRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    bagRing.rotation.x = -Math.PI / 2;
    bagRing.position.set(gx - 10.2, 0.26, gz + 9);
    bagRing.raycast = () => {};
    scene.add(bagRing);

    registerSpot({
      id: 'gym_weights',
      label: 'Lift Dumbbells & Spar ($100 • +15% Speed)',
      cost: 100,
      x: gx - 10.2,
      z: gz + 9,
      radius: 3.6,
      requiresVehicle: false,
      action(p) {
        p.speed = Math.min(0.85, p.speed * 1.15);
        WorldVenues.liftAnimTimer = 65;
        showToast('Sprint speed boosted +15% (-$100)', '#10b981');
      }
    });

    const shakeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    shakeRing.rotation.x = -Math.PI / 2;
    shakeRing.position.set(gx - 16, 0.26, gz + 1.5);
    shakeRing.raycast = () => {};
    scene.add(shakeRing);

    registerSpot({
      id: 'gym_shake',
      label: 'Protein Shake ($60 • Full HP)',
      cost: 60,
      x: gx - 16,
      z: gz + 1.5,
      radius: 3.4,
      requiresVehicle: false,
      action(p) {
        p.health = p.maxHealth;
        showToast('Health restored (-$60)', '#facc15');
      }
    });

    createStaffMember(scene, gx - 21, gz + 1.5, Math.PI / 2, 0x0284c7, 0xfacc15, 'Gym Trainer');
  }

  function buildCasinoInteriorAndValet(scene) {
    const S = GTA7.State;
    const { x: cx, z: cz, w: cw } = CASINO_POS;
    const feltGreen = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.7 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });

    const rouletteGroup = new THREE.Group();
    rouletteGroup.position.set(cx - 24, 0, cz - 18);
    const rTable = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.3, 11), feltGreen);
    rTable.position.y = 0.65;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.45, 24), goldMat);
    wheel.position.set(0, 1.45, -3.2);
    rouletteGroup.add(rTable, wheel);
    scene.add(rouletteGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(rouletteGroup);
    createStaffMember(scene, cx - 28.5, cz - 18, Math.PI / 2, 0x0f172a, 0xfacc15, 'Roulette Croupier');

    const rPad = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
    );
    rPad.rotation.x = -Math.PI / 2;
    rPad.position.set(cx - 20.2, 0.26, cz - 18);
    rPad.raycast = () => {};
    scene.add(rPad);

    registerSpot({
      id: 'casino_roulette',
      label: 'Roulette Table ($500 Bet)',
      cost: 500,
      x: cx - 20.2,
      z: cz - 18,
      radius: 3.8,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.48) {
          p.money += 1000;
          showToast('RED hit! +$1,000', '#10b981');
        } else {
          showToast('BLACK wins (-$500)', '#ef4444');
        }
      }
    });

    const bjGroup = new THREE.Group();
    bjGroup.position.set(cx - 24, 0, cz + 14);
    const bjTable = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.8, 1.3, 20), feltGreen);
    bjTable.position.y = 0.65;
    const bjRail = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.25, 10, 24), velvetMat);
    bjRail.rotation.x = Math.PI / 2;
    bjRail.position.y = 1.32;
    bjGroup.add(bjTable, bjRail);
    scene.add(bjGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(bjGroup);
    createStaffMember(scene, cx - 29.5, cz + 14, Math.PI / 2, 0x0f172a, 0x38bdf8, 'VIP Blackjack Dealer');

    const bjPad = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    bjPad.rotation.x = -Math.PI / 2;
    bjPad.position.set(cx - 19.2, 0.26, cz + 14);
    bjPad.raycast = () => {};
    scene.add(bjPad);

    registerSpot({
      id: 'casino_blackjack',
      label: 'VIP Blackjack ($2,500 Bet)',
      cost: 2500,
      x: cx - 19.2,
      z: cz + 14,
      radius: 4.0,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.46) {
          p.money += 5250;
          showToast('BLACKJACK! +$5,250', '#10b981');
        } else {
          showToast('Dealer 21 (-$2,500)', '#ef4444');
        }
      }
    });

    const slotGroup = new THREE.Group();
    slotGroup.position.set(cx - 38, 0, cz - 2);
    for (let i = -2; i <= 2; i++) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 2.0), slotMat);
      cab.position.set(0, 2.1, i * 3.6);
      const topLight = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.5), goldMat);
      topLight.position.set(0, 4.35, i * 3.6);
      slotGroup.add(cab, topLight);
    }
    scene.add(slotGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(slotGroup);
    createStaffMember(scene, cx - 42, cz - 10, Math.PI / 2, 0xbe123c, 0xfacc15, 'Casino Floor Host');

    const slotPad = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    slotPad.rotation.x = -Math.PI / 2;
    slotPad.position.set(cx - 34.8, 0.26, cz - 2);
    slotPad.raycast = () => {};
    scene.add(slotPad);

    registerSpot({
      id: 'casino_slots',
      label: 'Mega Slots ($1,000 Spin)',
      cost: 1000,
      x: cx - 34.8,
      z: cz - 2,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        const roll = Math.random();
        if (roll < 0.04) {
          p.money += 15000;
          showToast('JACKPOT! +$15,000', '#10b981');
        } else if (roll < 0.2) {
          p.money += 1800;
          showToast('Line hit! +$1,800', '#10b981');
        } else {
          showToast('No match (-$1,000)', '#ef4444');
        }
      }
    });

    const pinBankGroup = new THREE.Group();
    pinBankGroup.position.set(cx - 8, 0, cz - 26);
    WorldVenues.pinSlotMeshes = [];

    for (let i = 0; i < 4; i++) {
      const slotNum = i + 1;
      const sx = (i - 1.5) * 4.4;

      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 4.8, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.5, roughness: 0.35 })
      );
      cab.position.set(sx, 2.4, 0);

      const { ctx, tex } = makePinCabinetFaceTexture();
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, 2.05),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      screen.position.set(sx, 2.75, 0.93);

      const lockHeader = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.65, 0.25),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      lockHeader.position.set(sx, 4.15, 0.95);

      const qrBeacon = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.3),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
      );
      qrBeacon.position.set(sx + 1.45, 2.2, 0.75);

      const matMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.08, 1.8),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 })
      );
      matMesh.position.set(sx, 0.08, 2.2);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.55, 24),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sx, 0.26, 2.4);
      ring.raycast = () => {};

      pinBankGroup.add(cab, screen, lockHeader, qrBeacon, matMesh, ring);
      WorldVenues.pinSlotMeshes.push({ slotNum, lockHeader, screen, matMesh, ctx, tex });

      registerSpot({
        id: `pin_slot_${slotNum}`,
        label: `PIN-Protected Slot #0${slotNum}`,
        cost: 0,
        x: cx - 8 + sx,
        z: cz - 23.6,
        radius: 4.5,
        requiresVehicle: false,
        action(p) {
          if (!hasPocketGear(p)) {
            showToast('Pick up mobile & wallet near the PIN slots first.', '#ef4444');
            return;
          }
          openPinSlotTerminal(slotNum);
        }
      });
    }

    scene.add(pinBankGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(pinBankGroup);
    syncPinCabinetVisuals();

    const pickupGroup = new THREE.Group();
    WorldVenues.pickupPos = { x: cx - 8, z: cz - 21.2 };
    pickupGroup.position.set(WorldVenues.pickupPos.x, 0, WorldVenues.pickupPos.z);

    const pedRing = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 1.8, 24),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide })
    );
    pedRing.rotation.x = -Math.PI / 2;
    pedRing.position.y = 0.22;
    pedRing.raycast = () => {};

    const phoneMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.15, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    phoneMesh.position.set(-0.55, 1.25, 0);

    const walletMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.72, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 })
    );
    walletMesh.position.set(0.55, 1.15, 0);

    pickupGroup.add(pedRing, phoneMesh, walletMesh);
    scene.add(pickupGroup);
    WorldVenues.pickupGroup = pickupGroup;

    registerSpot({
      id: 'casino_phone_wallet_pickup',
      label: 'Pick Up Mobile & Wallet (+$250)',
      cost: 0,
      x: WorldVenues.pickupPos.x,
      z: WorldVenues.pickupPos.z,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        collectCasinoPhoneAndWallet(p);
      }
    });

    const valetX = cx + cw / 2 + 12;
    const valetZ = cz;
    const valetLane = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.18, 34),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    valetLane.position.set(valetX, 0.09, valetZ);
    valetLane.raycast = () => {};
    scene.add(valetLane);

    [-10, 0, 10].forEach((oz) => {
      const bayStripe = new THREE.Mesh(new THREE.BoxGeometry(11, 0.22, 0.45), goldMat);
      bayStripe.position.set(valetX, 0.11, valetZ + oz);
      bayStripe.raycast = () => {};
      scene.add(bayStripe);
    });

    const valetRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    valetRing.rotation.x = -Math.PI / 2;
    valetRing.position.set(valetX, 0.25, valetZ);
    valetRing.raycast = () => {};
    scene.add(valetRing);
    createStaffMember(scene, valetX + 6.5, valetZ - 14, -Math.PI / 2, 0x991b1b, 0xfacc15, 'Royal Valet Attendant');

    registerSpot({
      id: 'casino_valet',
      label: 'Valet Park Vehicle ($25)',
      cost: 25,
      x: valetX,
      z: valetZ,
      radius: 9.5,
      requiresVehicle: true,
      action(p) {
        const v = p.inVehicle;
        if (!v) return;
        v.speed = 0;
        v.aiState = 'parked';
        v.x = valetX;
        v.z = valetZ;
        v.yaw = 0;
        if (v.mesh) {
          v.mesh.position.set(v.x, v.y || 0, v.z);
          v.mesh.rotation.y = v.yaw;
        }
        p.inVehicle = null;
        p.x = cx + cw / 2 + 3.5;
        p.z = cz;
        p.y = 0;
        p.mesh.visible = true;
        p.mesh.position.set(p.x, p.y, p.z);
        showToast('Valet parked your ride (-$25)', '#facc15');
      }
    });

    const diceGroup = new THREE.Group();
    diceGroup.position.set(cx + 35.5, 0, cz - 8);
    const diceTable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 5.2), feltGreen);
    diceTable.position.y = 0.58;
    const diceRail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 5.4), goldMat);
    diceRail.position.y = 1.18;
    diceGroup.add(diceTable, diceRail);
    scene.add(diceGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(diceGroup);

    const lowDicePad = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
    );
    lowDicePad.rotation.x = -Math.PI / 2;
    lowDicePad.position.set(cx + 38, 0.26, cz - 8);
    lowDicePad.raycast = () => {};
    scene.add(lowDicePad);

    registerSpot({
      id: 'casino_low_stakes',
      label: 'Entrance Dice ($50 Bet)',
      cost: 50,
      x: cx + 38,
      z: cz - 8,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.49) {
          p.money += 100;
          showToast('Won $100!', '#10b981');
        } else {
          showToast('Lost -$50', '#ef4444');
        }
      }
    });

    const lowSlotCab = new THREE.Group();
    lowSlotCab.position.set(cx + 41, 0, cz + 8);
    const lowCabBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 2.0), slotMat);
    lowCabBody.position.y = 2.1;
    const lowCabTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.5), goldMat);
    lowCabTop.position.y = 4.35;
    lowSlotCab.add(lowCabBody, lowCabTop);
    scene.add(lowSlotCab);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(lowSlotCab);

    const lowSlotPad = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
    );
    lowSlotPad.rotation.x = -Math.PI / 2;
    lowSlotPad.position.set(cx + 38, 0.26, cz + 8);
    lowSlotPad.raycast = () => {};
    scene.add(lowSlotPad);

    registerSpot({
      id: 'casino_low_slot',
      label: 'Quick-Hit Slot ($50 Spin)',
      cost: 50,
      x: cx + 38,
      z: cz + 8,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        const roll = Math.random();
        if (roll < 0.05) {
          p.money += 500;
          showToast('Lucky 7s! +$500', '#10b981');
        } else if (roll < 0.32) {
          p.money += 120;
          showToast('Line hit! +$120', '#10b981');
        } else {
          showToast('No match (-$50)', '#ef4444');
        }
      }
    });
  }

  function populateVenues() {
    const S = GTA7.State;
    if (!S || !S.scene || WorldVenues.initialized) return;
    WorldVenues.initialized = true;

    stripGymAndCasinoPopups();
    buildGymInteriorAndWeights(S.scene);
    buildCasinoInteriorAndValet(S.scene);
    ensurePinSlotsButton();
    ensurePocketPill();
    bindCanvasPickupTap();
    if (typeof GTA7.ensureRoyalMirageBasementModal === 'function') {
      GTA7.ensureRoyalMirageBasementModal();
    }
  }

  function findNearestVenueSpot() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.isFreefalling || p.activeModal) return null;

    for (const spot of WorldVenues.spots) {
      if (spot.id === 'casino_phone_wallet_pickup' && WorldVenues.pickupCollected) continue;
      if (spot.requiresVehicle) {
        if (p.inVehicle && Math.hypot(p.inVehicle.x - spot.x, p.inVehicle.z - spot.z) < spot.radius) return spot;
      } else if (!p.inVehicle) {
        if (Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius) return spot;
      }
    }
    return null;
  }

  function triggerVenueSpot(spot) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !spot) return false;

    if (p.money < spot.cost) {
      showToast(`Need $${spot.cost.toLocaleString()}`, '#ef4444');
      if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') GTA7.Audio.playUiChime(false);
      return true;
    }

    p.money -= spot.cost;
    spot.action(p);
    if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') GTA7.Audio.playUiChime(true);
    return true;
  }

  function updateVenueTick() {
    const S = GTA7.State;
    const p = S && S.player;
    stripGymAndCasinoPopups();
    syncCasinoHudButtons(p);
    bindCanvasPickupTap();

    if (p && !p.inVehicle && !WorldVenues.pickupCollected && WorldVenues.pickupGroup) {
      const distPickup = Math.hypot((p.x || 0) - WorldVenues.pickupPos.x, (p.z || 0) - WorldVenues.pickupPos.z);
      WorldVenues.pickupGroup.rotation.y += 0.02;
      if (distPickup < 2.6) collectCasinoPhoneAndWallet(p);
    }

    const sess = WorldVenues.pinSession;
    if (sess.activeSlot && sess.secondsLeft > 0 && !sess.matPaused) {
      sess.secondsLeft = Math.max(0, sess.secondsLeft - 1 / 60);
      if (sess.secondsLeft === 0) triggerThirtyMinLock();
    } else if (!sess.activeSlot && sess.reentryWindowSeconds > 0) {
      sess.reentryWindowSeconds = Math.max(0, sess.reentryWindowSeconds - 1 / 60);
      if (sess.reentryWindowSeconds === 0) {
        sess.pinExpiredFromSystem = true;
        sess.pinCode = null;
        sess.statusText = 'PIN EXPIRED — CHECK IN AT KIOSK OR DESK';
        syncPinCabinetVisuals();
      }
    }

    if (WorldVenues.toastTimer > 0) {
      WorldVenues.toastTimer--;
      if (WorldVenues.toastTimer === 0 && WorldVenues.toastEl) WorldVenues.toastEl.style.display = 'none';
    }

    if (WorldVenues.liftAnimTimer > 0) {
      WorldVenues.liftAnimTimer--;
      const rig = p && p.mesh && p.mesh.userData && p.mesh.userData.rig;
      if (rig) {
        const press = Math.abs(Math.sin(WorldVenues.liftAnimTimer * 0.25)) * 1.65;
        rig.leftArm.rotation.x = -2.2 - press * 0.35;
        rig.rightArm.rotation.x = -2.2 - press * 0.35;
      }
    }

    const banner = document.getElementById('prompt-banner');
    if (banner && p && !p.activeModal && !p.isFreefalling && !p.inVehicle && !isNearAnyVehicle(S, p)) {
      if (isNearRoyalMirageBasement(p)) {
        banner.textContent = hasPocketGear(p)
          ? 'Press [R]: PIN-Protected Slots™'
          : 'Press [R]: Pick Up Mobile & Wallet First';
        banner.classList.remove('hidden');
        return;
      }
      const near = findNearestVenueSpot();
      if (near) {
        banner.textContent = `Press [R]: ${near.label}`;
        banner.classList.remove('hidden');
      }
    }
  }

  GTA7.BASEMENT_SLOTS_URL = BASEMENT_SLOTS_URL;
  GTA7.PinSlots = {
    session: WorldVenues.pinSession,
    issueFreshPinSession,
    unlockSlotWithPinSession,
    settlePinSessionToPlayer,
    syncVisuals: syncPinCabinetVisuals
  };
  GTA7.openPinSlotOverlay = openPinSlotTerminal;
  GTA7.closePinSlotOverlay = closePinSlotTerminal;
  GTA7.openCasinoGearOverlay = openPocketDrawer;
  GTA7.closeCasinoGearOverlay = closePocketDrawer;
  GTA7.clearCasinoModals = clearCasinoModals;
  GTA7.collectCasinoPocketGear = function () {
    const p = GTA7.State && GTA7.State.player;
    if (p) collectCasinoPhoneAndWallet(p);
  };

  if (typeof GTA7.initWorld === 'function') {
    const origInit = GTA7.initWorld;
    GTA7.initWorld = function () {
      const res = origInit.apply(this, arguments);
      populateVenues();
      return res;
    };
  }

  if (typeof GTA7.handleInteract === 'function') {
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (p && p.activeModal === 'casino_pocket') {
        closePocketDrawer();
        return;
      }
      if (p && p.activeModal === 'pin_slot_quick') {
        closePinSlotTerminal();
        return;
      }
      if (
        p &&
        p.activeModal === 'royal_mirage_slots' &&
        typeof GTA7.closeRoyalMirageBasementSlots === 'function'
      ) {
        GTA7.closeRoyalMirageBasementSlots();
        return;
      }
      if (!p || p.activeModal || p.inVehicle || isNearAnyVehicle(S, p)) {
        return origInteract.apply(this, arguments);
      }
      if (isNearRoyalMirageBasement(p) && typeof GTA7.openRoyalMirageBasementSlots === 'function') {
        if (!hasPocketGear(p)) {
          collectCasinoPhoneAndWallet(p);
          return;
        }
        GTA7.openRoyalMirageBasementSlots();
        return;
      }
      stripGymAndCasinoPopups();
      const near = findNearestVenueSpot();
      if (near) {
        triggerVenueSpot(near);
        return;
      }
      return origInteract.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      if (!WorldVenues.initialized && GTA7.State && GTA7.State.scene) populateVenues();
      updateVenueTick();
      return res;
    };
  }
})();
