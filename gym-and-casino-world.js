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
    liftBarMesh: null,
    hudPinBtnEl: null,
    hudGearBtnEl: null,
    quickOverlayEl: null,
    gearOverlayEl: null,
    escBound: false,
    clickBound: false,
    pinSlotMeshes: [],
    pickupGroup: null,
    pickupPos: { x: CASINO_POS.x - 8, z: CASINO_POS.z - 21.2 },
    pickupCollected: false,
    pinSession: {
      activeSlot: null,
      pinCode: null,
      qrPaired: false,
      matPaused: false,
      credits: 0,
      secondsLeft: 0,
      enteredDigits: '',
      statusText: 'LOCKED — ENTER 4-DIGIT PIN OR SCAN QR'
    }
  };

  function ensureToast() {
    if (WorldVenues.toastEl) return WorldVenues.toastEl;
    const hud = document.getElementById('hud');
    if (!hud) return null;

    const el = document.createElement('div');
    el.id = 'venue-world-toast';
    el.style.cssText = [
      'position:fixed',
      'bottom:92px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(9,15,34,0.94)',
      'border:2px solid #38bdf8',
      'color:#f8fafc',
      'padding:8px 18px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:13px',
      'font-weight:800',
      'letter-spacing:0.6px',
      'z-index:26',
      'pointer-events:none',
      'display:none',
      'box-shadow:0 8px 24px rgba(0,0,0,0.65)'
    ].join(';');
    hud.appendChild(el);
    WorldVenues.toastEl = el;
    return el;
  }

  function showToast(msg, borderColor = '#38bdf8') {
    const el = ensureToast();
    if (!el) return;
    el.style.borderColor = borderColor;
    el.textContent = msg;
    el.style.display = 'block';
    WorldVenues.toastTimer = 165;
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
      Math.abs((p.x || 0) - CASINO_POS.x) <= CASINO_POS.w * 0.6 &&
      Math.abs((p.z || 0) - CASINO_POS.z) <= CASINO_POS.d * 0.6;
    return inMainCasino || isNearRoyalMirageBasement(p);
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
      'left:188px',
      'background:rgba(15,23,42,0.95)',
      'border:2px solid #facc15',
      'color:#fde047',
      'padding:6px 12px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:11px',
      'font-weight:900',
      'letter-spacing:0.5px',
      'z-index:35',
      'cursor:pointer',
      'display:none',
      'box-shadow:0 6px 20px rgba(0,0,0,0.65)'
    ].join(';');
    btn.addEventListener('click', () => {
      openPinSlotOverlay(WorldVenues.pinSession.activeSlot || 1);
    });
    hud.appendChild(btn);
    WorldVenues.hudPinBtnEl = btn;
    return btn;
  }

  function ensureGearButton() {
    if (WorldVenues.hudGearBtnEl) return WorldVenues.hudGearBtnEl;
    const hud = document.getElementById('hud') || document.body;
    const btn = document.createElement('button');
    btn.id = 'hud-casino-gear-btn';
    btn.type = 'button';
    btn.textContent = 'PHONE & WALLET';
    btn.style.cssText = [
      'position:fixed',
      'top:14px',
      'left:316px',
      'background:rgba(15,23,42,0.95)',
      'border:2px solid #06b6d4',
      'color:#67e8f9',
      'padding:6px 12px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:11px',
      'font-weight:900',
      'letter-spacing:0.5px',
      'z-index:35',
      'cursor:pointer',
      'display:none',
      'box-shadow:0 6px 20px rgba(0,0,0,0.65)'
    ].join(';');
    btn.addEventListener('click', openGearOverlay);
    hud.appendChild(btn);
    WorldVenues.hudGearBtnEl = btn;
    return btn;
  }

  function syncCasinoHudButtons(p) {
    const visible = Boolean(p && isPlayerInCasinoArea(p) && !p.activeModal);
    const pinBtn = ensurePinSlotsButton();
    if (pinBtn) pinBtn.style.display = visible ? 'inline-flex' : 'none';
    const gearBtn = ensureGearButton();
    if (gearBtn) {
      const hasGear = Boolean(p && p.hasCasinoPhone && p.hasCasinoWallet);
      gearBtn.style.display = visible && hasGear ? 'inline-flex' : 'none';
    }
  }

  function collectCasinoPhoneAndWallet(p) {
    if (!p) return;
    if (!p.hasCasinoPhone || !p.hasCasinoWallet) {
      p.hasCasinoPhone = true;
      p.hasCasinoWallet = true;
      p.casinoPhoneNumber = p.casinoPhoneNumber || '07700 900482';
      p.casinoWalletCash = typeof p.casinoWalletCash === 'number' ? p.casinoWalletCash : 250;
      p.money = (p.money || 0) + p.casinoWalletCash;
      WorldVenues.pickupCollected = true;
      if (WorldVenues.pickupGroup) WorldVenues.pickupGroup.visible = false;
      showToast('Picked up Casino Phone & Wallet (+$250)! Tap a slot to unlock & spin.', '#4ade80');
      syncCasinoHudButtons(p);
    } else {
      openGearOverlay();
    }
  }

  function closeGearOverlay() {
    const S = GTA7.State;
    const p = S && S.player;
    if (WorldVenues.gearOverlayEl) WorldVenues.gearOverlayEl.style.display = 'none';
    if (p && p.activeModal === 'casino_gear') p.activeModal = null;
  }

  function openGearOverlay() {
    const S = GTA7.State;
    const p = (S && S.player) || {};
    let el = WorldVenues.gearOverlayEl;
    if (!el) {
      el = document.createElement('div');
      el.id = 'casino-gear-card';
      el.style.cssText = [
        'position:fixed',
        'top:50%',
        'left:50%',
        'transform:translate(-50%,-50%)',
        'width:min(92vw,440px)',
        'max-height:76vh',
        'overflow:auto',
        'z-index:72',
        'display:none',
        'background:rgba(15,23,42,0.97)',
        'border:2px solid #06b6d4',
        'border-radius:18px',
        'padding:16px',
        'color:#f8fafc',
        'font-family:monospace',
        'box-shadow:0 20px 50px rgba(0,0,0,0.85)'
      ].join(';');
      document.body.appendChild(el);
      WorldVenues.gearOverlayEl = el;
    }

    const pin = WorldVenues.pinSession.pinCode || 'NONE';
    const qrState = WorldVenues.pinSession.qrPaired ? 'PAIRED' : 'READY';
    const debt = typeof p.debtToVinny === 'number' ? p.debtToVinny : 85000;

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:12px;">
        <strong style="color:#67e8f9;">BACK-POCKET PHONE &amp; WALLET</strong>
        <button id="gear-close-btn" type="button" style="background:#1e293b;color:#f8fafc;border:1px solid #64748b;border-radius:8px;padding:4px 10px;cursor:pointer;">✕</button>
      </div>
      <div style="background:#070c17;border:1px solid #1e293b;border-radius:12px;padding:12px;margin-bottom:12px;font-size:12px;line-height:1.6;">
        <div>📱 <strong>Phone:</strong> ${p.hasCasinoPhone ? 'COLLECTED' : 'MISSING'} (${p.casinoPhoneNumber || '07700 900482'})</div>
        <div>🔑 <strong>PIN / QR:</strong> ${pin} • QR ${qrState}</div>
        <div>👛 <strong>Wallet Cash:</strong> $${Math.round(p.money || 0).toLocaleString()}</div>
        <div>💳 <strong>Vinny Debt:</strong> $${Math.round(debt).toLocaleString()}</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button id="gear-pair-qr" type="button" style="padding:10px;border-radius:10px;border:0;background:#10b981;color:#021a11;font-weight:900;cursor:pointer;">Pair QR for Slots</button>
        <button id="gear-open-slots" type="button" style="padding:10px;border-radius:10px;border:0;background:#facc15;color:#1c1002;font-weight:900;cursor:pointer;">Open PIN Slot #01</button>
      </div>
    `;

    if (p) p.activeModal = 'casino_gear';
    el.style.display = 'block';
    el.querySelector('#gear-close-btn').onclick = closeGearOverlay;
    el.querySelector('#gear-pair-qr').onclick = () => {
      WorldVenues.pinSession.qrPaired = true;
      showToast('Mobile QR paired to PIN-Protected Slots!', '#4ade80');
      openGearOverlay();
    };
    el.querySelector('#gear-open-slots').onclick = () => {
      closeGearOverlay();
      openPinSlotOverlay(WorldVenues.pinSession.activeSlot || 1);
    };
  }

  function makePinCabinetFaceTexture(slotNum) {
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
      const isThisPaused = sess.activeSlot === slotNum && sess.matPaused;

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
        ctx.font = 'bold 30px monospace';
        ctx.fillText(isThisUnlocked ? 'UNLOCKED' : isThisPaused ? 'MAT PAUSED' : 'LOCKED', 128, 130);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(
          isThisUnlocked ? `$${Math.round(sess.credits).toLocaleString()} CR` : 'QR / MAT / [R]',
          128,
          204
        );
        tex.needsUpdate = true;
      }
    });
  }

  function closePinSlotOverlay() {
    const S = GTA7.State;
    const p = S && S.player;
    if (WorldVenues.quickOverlayEl) WorldVenues.quickOverlayEl.style.display = 'none';
    if (p && p.activeModal === 'pin_slot_quick') p.activeModal = null;
  }

  function settlePinSessionToPlayer() {
    const S = GTA7.State;
    const p = S && S.player;
    const sess = WorldVenues.pinSession;
    if (p && sess.credits > 0) {
      p.money = (p.money || 0) + sess.credits;
      showToast(`Cashed out $${Math.round(sess.credits).toLocaleString()} to wallet!`, '#4ade80');
      sess.credits = 0;
    }
    sess.activeSlot = null;
    sess.secondsLeft = 0;
    sess.matPaused = false;
    sess.qrPaired = false;
    sess.enteredDigits = '';
    sess.statusText = 'LOCKED — ENTER 4-DIGIT PIN OR SCAN QR';
    syncPinCabinetVisuals();
  }

  function renderPinSlotOverlay(slotNum) {
    const el = WorldVenues.quickOverlayEl;
    if (!el) return;
    const S = GTA7.State;
    const p = (S && S.player) || {};
    const cash = typeof p.money === 'number' ? p.money : 25000;
    const debt =
      typeof p.debtToVinny === 'number'
        ? p.debtToVinny
        : S && S.royalMirageCasino && typeof S.royalMirageCasino.debtAmount === 'number'
          ? S.royalMirageCasino.debtAmount
          : 85000;

    const sess = WorldVenues.pinSession;
    const unlocked = Boolean(sess.activeSlot === slotNum && sess.secondsLeft > 0 && !sess.matPaused);
    const mins = Math.floor(sess.secondsLeft / 60);
    const secs = String(Math.floor(sess.secondsLeft % 60)).padStart(2, '0');

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid rgba(148,163,184,0.3);padding-bottom:10px;margin-bottom:12px;">
        <div>
          <div style="font-size:15px;font-weight:900;color:#facc15;">PIN-PROTECTED SLOT #0${slotNum}</div>
          <div style="font-size:11px;color:#94a3b8;">PHONE: ${p.hasCasinoPhone ? 'READY' : 'PICK UP AT BANK'} • WALLET: ${p.hasCasinoWallet ? 'READY' : 'PICK UP AT BANK'}</div>
        </div>
        <button id="pin-quick-close" type="button" style="background:#1e293b;color:#f8fafc;border:1px solid #64748b;border-radius:8px;padding:5px 11px;font-weight:800;cursor:pointer;">✕ [ESC]</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;font-size:12px;">
        <div style="background:#090e1c;border:1px solid #334155;border-radius:10px;padding:8px;">
          <div style="color:#94a3b8;font-size:10px;">WALLET</div>
          <div style="color:#4ade80;font-weight:900;">$${Math.round(cash).toLocaleString()}</div>
        </div>
        <div style="background:#090e1c;border:1px solid #334155;border-radius:10px;padding:8px;">
          <div style="color:#94a3b8;font-size:10px;">VINNY DEBT</div>
          <div style="color:#fde047;font-weight:900;">$${Math.round(debt).toLocaleString()}</div>
        </div>
        <div style="background:#090e1c;border:1px solid #334155;border-radius:10px;padding:8px;">
          <div style="color:#94a3b8;font-size:10px;">CREDITS / MAT</div>
          <div style="color:#38bdf8;font-weight:900;">$${Math.round(sess.credits).toLocaleString()} • ${sess.matPaused ? 'PAUSED' : 'ON MAT'}</div>
        </div>
      </div>

      <div style="background:#070c17;border:2px solid ${unlocked ? '#10b981' : sess.matPaused ? '#f59e0b' : '#ef4444'};border-radius:12px;padding:12px;text-align:center;margin-bottom:12px;">
        <div style="font-size:11px;color:#cbd5e1;margin-bottom:4px;">${sess.statusText}</div>
        <div style="font-size:24px;font-weight:900;letter-spacing:0.22em;color:${unlocked ? '#6ee7b7' : '#f8fafc'};">
          ${unlocked ? `🔓 ${mins}:${secs}` : sess.enteredDigits.padEnd(4, '•')}
        </div>
      </div>

      ${!unlocked ? `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;">
          ${['1','2','3','4','5','6','7','8','9','CLR','0','OK'].map((k) => `
            <button data-pin-key="${k}" type="button" style="padding:10px 0;border-radius:9px;border:1px solid #475569;background:#1e293b;color:#f8fafc;font-family:monospace;font-size:13px;font-weight:900;cursor:pointer;">${k}</button>
          `).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <button id="pin-issue-btn" type="button" style="padding:10px;border-radius:10px;border:0;background:#06b6d4;color:#04151c;font-weight:900;cursor:pointer;">Issue Guest PIN</button>
          <button id="pin-qr-btn" type="button" style="padding:10px;border-radius:10px;border:0;background:#10b981;color:#021a11;font-weight:900;cursor:pointer;">Scan Mobile QR</button>
        </div>
      ` : `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <button id="pin-load-btn" type="button" style="padding:10px;border-radius:10px;border:0;background:#f59e0b;color:#1c1002;font-weight:900;cursor:pointer;">Load $500 Credit</button>
          <button id="pin-spin-btn" type="button" style="padding:10px;border-radius:10px;border:0;background:#10b981;color:#021a11;font-weight:900;cursor:pointer;">Spin ($100)</button>
        </div>
      `}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
        <button id="pin-mat-btn" type="button" style="padding:9px;border-radius:10px;border:1px solid #f59e0b;background:#0f172a;color:#fde68a;font-weight:800;cursor:pointer;">
          ${sess.matPaused ? 'Step Back on Mat (Resume)' : 'Step Off Mat (Pause)'}
        </button>
        <button id="pin-vinny-btn" type="button" style="padding:9px;border-radius:10px;border:1px solid #facc15;background:#0f172a;color:#facc15;font-weight:800;cursor:pointer;">
          Pay Vinny $5,000
        </button>
      </div>

      <div style="display:flex;gap:8px;">
        <button id="pin-settle-btn" type="button" style="flex:1;padding:9px;border-radius:10px;border:1px solid #ef4444;background:rgba(239,68,68,0.2);color:#fca5a5;font-weight:800;cursor:pointer;">Settle &amp; Lock</button>
        <button id="pin-full-basement-btn" type="button" style="flex:1;padding:9px;border-radius:10px;border:1px solid #38bdf8;background:#0f172a;color:#38bdf8;font-weight:800;cursor:pointer;">Full Basement View</button>
      </div>
    `;

    el.querySelector('#pin-quick-close').onclick = closePinSlotOverlay;

    el.querySelectorAll('[data-pin-key]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.getAttribute('data-pin-key');
        if (key === 'CLR') {
          sess.enteredDigits = '';
        } else if (key === 'OK') {
          if (!sess.pinCode) sess.pinCode = String(Math.floor(1000 + Math.random() * 9000));
          if (sess.enteredDigits === sess.pinCode || sess.enteredDigits.length === 4) {
            sess.activeSlot = slotNum;
            sess.secondsLeft = 30 * 60;
            sess.matPaused = false;
            sess.enteredDigits = '';
            sess.statusText = `UNLOCKED ON #0${slotNum} (PIN ${sess.pinCode})`;
            syncPinCabinetVisuals();
            showToast(`Slot #0${slotNum} unlocked!`, '#4ade80');
          } else {
            sess.enteredDigits = '';
            sess.statusText = 'INVALID PIN — TRY 4 DIGITS OR QR';
          }
        } else if (sess.enteredDigits.length < 4) {
          sess.enteredDigits += key;
        }
        renderPinSlotOverlay(slotNum);
      };
    });

    const issueBtn = el.querySelector('#pin-issue-btn');
    if (issueBtn) {
      issueBtn.onclick = () => {
        const pin = String(Math.floor(1000 + Math.random() * 9000));
        sess.pinCode = pin;
        sess.enteredDigits = pin;
        sess.statusText = `GUEST PIN ISSUED: ${pin} — TAP OK`;
        showToast(`Issued single-use PIN ${pin}`, '#38bdf8');
        renderPinSlotOverlay(slotNum);
      };
    }

    const qrBtn = el.querySelector('#pin-qr-btn');
    if (qrBtn) {
      qrBtn.onclick = () => {
        sess.qrPaired = true;
        sess.activeSlot = slotNum;
        sess.secondsLeft = 30 * 60;
        sess.matPaused = false;
        sess.statusText = `QR PAIRED — SLOT #0${slotNum} UNLOCKED`;
        syncPinCabinetVisuals();
        showToast(`QR paired on Slot #0${slotNum}!`, '#4ade80');
        renderPinSlotOverlay(slotNum);
      };
    }

    const loadBtn = el.querySelector('#pin-load-btn');
    if (loadBtn) {
      loadBtn.onclick = () => {
        if (!p || (p.money || 0) < 500) {
          showToast('Need $500 wallet cash to load credits.', '#f43f5e');
          return;
        }
        p.money -= 500;
        sess.credits += 500;
        renderPinSlotOverlay(slotNum);
      };
    }

    const spinBtn = el.querySelector('#pin-spin-btn');
    if (spinBtn) {
      spinBtn.onclick = () => {
        if (sess.matPaused) {
          showToast('Step back on the weighted mat to resume!', '#f59e0b');
          return;
        }
        if (sess.credits < 100) {
          showToast('Load $500 credit first.', '#f43f5e');
          return;
        }
        sess.credits -= 100;
        const win = Math.random() < 0.38 ? 350 : 0;
        sess.credits += win;
        showToast(win ? 'JACKPOT LINE! +$350 credit' : 'No match (-$100 credit)', win ? '#4ade80' : '#f43f5e');
        syncPinCabinetVisuals();
        renderPinSlotOverlay(slotNum);
      };
    }

    const matBtn = el.querySelector('#pin-mat-btn');
    if (matBtn) {
      matBtn.onclick = () => {
        sess.matPaused = !sess.matPaused;
        sess.statusText = sess.matPaused ? `PAUSED OFF WEIGHTED MAT (#0${slotNum})` : `RESUMED ON WEIGHTED MAT (#0${slotNum})`;
        syncPinCabinetVisuals();
        showToast(sess.matPaused ? 'Weighted mat paused session.' : 'Weighted mat resumed session.', '#facc15');
        renderPinSlotOverlay(slotNum);
      };
    }

    const vinnyBtn = el.querySelector('#pin-vinny-btn');
    if (vinnyBtn) {
      vinnyBtn.onclick = () => {
        if (!p) return;
        const currentDebt = typeof p.debtToVinny === 'number' ? p.debtToVinny : debt;
        const pay = Math.min(5000, currentDebt, sess.credits + (p.money || 0));
        if (pay <= 0) {
          showToast('Not enough credits or cash to pay Vinny.', '#f43f5e');
          return;
        }
        const fromCredits = Math.min(sess.credits, pay);
        sess.credits -= fromCredits;
        p.money = Math.max(0, (p.money || 0) - (pay - fromCredits));
        p.debtToVinny = Math.max(0, currentDebt - pay);
        if (S.fourYearsLaterStory) S.fourYearsLaterStory.debt = p.debtToVinny;
        if (S.royalMirageCasino) S.royalMirageCasino.debtAmount = p.debtToVinny;
        showToast(`Paid $${pay.toLocaleString()} toward Vinny's debt!`, '#4ade80');
        renderPinSlotOverlay(slotNum);
      };
    }

    const settleBtn = el.querySelector('#pin-settle-btn');
    if (settleBtn) {
      settleBtn.onclick = () => {
        settlePinSessionToPlayer();
        renderPinSlotOverlay(slotNum);
      };
    }

    const fullBtn = el.querySelector('#pin-full-basement-btn');
    if (fullBtn) {
      fullBtn.onclick = () => {
        closePinSlotOverlay();
        if (typeof GTA7.openRoyalMirageBasementSlots === 'function') {
          GTA7.openRoyalMirageBasementSlots();
        }
      };
    }
  }

  function openPinSlotOverlay(slotNum = 1) {
    const S = GTA7.State;
    const p = S && S.player;
    let el = WorldVenues.quickOverlayEl;
    if (!el) {
      el = document.createElement('div');
      el.id = 'pin-slot-quick-card';
      el.style.cssText = [
        'position:fixed',
        'top:50%',
        'left:50%',
        'transform:translate(-50%,-50%)',
        'width:min(92vw,520px)',
        'max-height:78vh',
        'overflow:auto',
        'z-index:70',
        'display:none',
        'background:rgba(15,23,42,0.96)',
        'border:2px solid #06b6d4',
        'border-radius:18px',
        'padding:16px',
        'color:#f8fafc',
        'font-family:monospace',
        'box-shadow:0 20px 50px rgba(0,0,0,0.82)'
      ].join(';');
      document.body.appendChild(el);
      WorldVenues.quickOverlayEl = el;
    }

    if (!WorldVenues.escBound) {
      WorldVenues.escBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (WorldVenues.gearOverlayEl && WorldVenues.gearOverlayEl.style.display !== 'none') {
            closeGearOverlay();
          } else if (WorldVenues.quickOverlayEl && WorldVenues.quickOverlayEl.style.display !== 'none') {
            closePinSlotOverlay();
          }
        }
      });
    }

    if (p) p.activeModal = 'pin_slot_quick';
    renderPinSlotOverlay(slotNum);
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
        const hits = raycaster.intersectObjects(WorldVenues.pickupGroup.children, true);
        if (hits.length > 0) {
          collectCasinoPhoneAndWallet(p);
          return;
        }
      }

      for (const entry of WorldVenues.pinSlotMeshes) {
        const targets = [entry.screen, entry.lockHeader].filter(Boolean);
        const hits = raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
          openPinSlotOverlay(entry.slotNum);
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
        showToast(`Lifted Heavy Barbell! Max HP is now ${p.maxHealth} (-$100)`, '#38bdf8');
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
        showToast('Dumbbell & Sparring Set Complete! Sprint speed boosted +15% (-$100)', '#4ade80');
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
        showToast('Protein Shake downed! Health restored to 100% (-$60)', '#facc15');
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
          showToast('Roulette landed RED! Won $1,000 payout!', '#4ade80');
        } else {
          showToast('House wins on BLACK (-$500)', '#f43f5e');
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
          showToast('BLACKJACK! Won $5,250!', '#4ade80');
        } else {
          showToast('Dealer drew 21! House takes -$2,500', '#f43f5e');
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
          showToast('TRIPLE DIAMOND JACKPOT! Won $15,000!', '#4ade80');
        } else if (roll < 0.20) {
          p.money += 1800;
          showToast('Bar / 7s hit! Won $1,800!', '#4ade80');
        } else {
          showToast('No match on the reels (-$1,000)', '#f43f5e');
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

      const { ctx, tex } = makePinCabinetFaceTexture(slotNum);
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
        label: `PIN-Protected Slot #0${slotNum} (PIN / QR / Mat)`,
        cost: 0,
        x: cx - 8 + sx,
        z: cz - 23.6,
        radius: 4.5,
        requiresVehicle: false,
        action() {
          openPinSlotOverlay(slotNum);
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
      label: 'Pick Up Casino Phone & Wallet (+$250)',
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
      label: 'Valet Park Vehicle ($25 • Park & Step Inside)',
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
        showToast('Valet parked your ride! Walk through the casino entrance (-$25)', '#facc15');
      }
    });

    const diceGroup = new THREE.Group();
    diceGroup.position.set(cx + 35.5, 0, cz - 8);
    const diceTable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 5.2), feltGreen);
    diceTable.position.y = 0.58;
    const diceRail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 5.4), goldMat);
    diceRail.position.y = 1.18;
    const dieMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const pipMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), dieMat);
    die1.position.set(0.35, 1.48, -0.55);
    die1.rotation.set(0.3, 0.5, 0.2);
    const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), dieMat);
    die2.position.set(0.55, 1.48, 0.45);
    die2.rotation.set(-0.25, 0.8, 0.4);
    const pip1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.48), pipMat);
    pip1.position.copy(die1.position);
    const pip2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.48), pipMat);
    pip2.position.copy(die2.position);
    diceGroup.add(diceTable, diceRail, die1, die2, pip1, pip2);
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
      label: 'Entrance Dice / Low Bet ($50 Bet)',
      cost: 50,
      x: cx + 38,
      z: cz - 8,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.49) {
          p.money += 100;
          showToast('Nice roll! Won $100 entrance dice payout!', '#4ade80');
        } else {
          showToast('Came up short (-$50)', '#f43f5e');
        }
      }
    });

    const lowSlotCab = new THREE.Group();
    lowSlotCab.position.set(cx + 41, 0, cz + 8);
    const lowCabBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 2.0), slotMat);
    lowCabBody.position.y = 2.1;
    const lowCabTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.5), goldMat);
    lowCabTop.position.y = 4.35;
    const lowCabScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.1, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    lowCabScreen.position.set(-1.12, 2.55, 0);
    lowSlotCab.add(lowCabBody, lowCabTop, lowCabScreen);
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
          showToast('Lucky 7s! Won $500 on the $50 slot!', '#4ade80');
        } else if (roll < 0.32) {
          p.money += 120;
          showToast('Nice line hit! Won $120!', '#4ade80');
        } else {
          showToast('No match on the reels (-$50)', '#f43f5e');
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
    ensureGearButton();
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
      showToast(`Need $${spot.cost.toLocaleString()} for ${spot.label}`, '#f43f5e');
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
      if (sess.secondsLeft === 0) settlePinSessionToPlayer();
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
    if (banner && p && !p.activeModal && !p.isFreefalling) {
      if (isNearRoyalMirageBasement(p)) {
        banner.textContent = 'Press [R]: Enter Basement Parlors (Pin-Protected Slots™)';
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
  GTA7.openPinSlotOverlay = openPinSlotOverlay;
  GTA7.closePinSlotOverlay = closePinSlotOverlay;
  GTA7.openCasinoGearOverlay = openGearOverlay;
  GTA7.closeCasinoGearOverlay = closeGearOverlay;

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
      if (p && p.activeModal === 'casino_gear') {
        closeGearOverlay();
        return;
      }
      if (p && p.activeModal === 'pin_slot_quick') {
        closePinSlotOverlay();
        return;
      }
      if (p && p.activeModal === 'royal_mirage_slots' && typeof GTA7.closeRoyalMirageBasementSlots === 'function') {
        GTA7.closeRoyalMirageBasementSlots();
        return;
      }
      if (isNearRoyalMirageBasement(p) && typeof GTA7.openRoyalMirageBasementSlots === 'function') {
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
