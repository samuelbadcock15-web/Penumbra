/* ==========================================================================
5. CONTROLS: CROSSHAIR D-PAD + LOOK PAD + KEYBOARD + SELFIE HEAD TURN
   ========================================================================== */
const input = { forward: false, backward: false, turnLeft: false, turnRight: false };
let camYawOffset = 0;
let camPitch = 0.24;

function bindHold(id, key) {
  const el = document.getElementById(id);
  const on = (e) => { e.preventDefault(); input[key] = true; el.classList.add('pressed'); };
  const off = (e) => { e.preventDefault(); input[key] = false; el.classList.remove('pressed'); };
  el.addEventListener('touchstart', on, { passive: false });
  el.addEventListener('touchend', off, { passive: false });
  el.addEventListener('touchcancel', off, { passive: false });
  el.addEventListener('mousedown', on);
  window.addEventListener('mouseup', off);
}

bindHold('btnUp', 'forward');
bindHold('btnDown', 'backward');
bindHold('btnLeft', 'turnLeft');
bindHold('btnRight', 'turnRight');

window.addEventListener('keydown', (e) => {
  if (document.getElementById('modalBackdrop').classList.contains('open')) return;
  if (document.getElementById('rpgDialogueBackdrop').classList.contains('open')) {
    if (e.key === 'Escape') closeRpgDialogue();
    return;
  }
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.forward = true;
  if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.backward = true;
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.turnLeft = true;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.turnRight = true;
  if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') triggerNearestInteraction();
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.forward = false;
  if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.backward = false;
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.turnLeft = false;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.turnRight = false;
});

const lookPad = document.getElementById('lookPad');
const lookKnob = document.getElementById('lookKnob');
let lookTouchId = null, lastLookX = 0, lastLookY = 0;

lookPad.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  lookTouchId = t.identifier;
  lastLookX = t.clientX;
  lastLookY = t.clientY;
}, { passive: false });

lookPad.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.identifier === lookTouchId) {
      camYawOffset -= (t.clientX - lastLookX) * 0.008;
      camPitch = Math.max(0.05, Math.min(0.75, camPitch + (t.clientY - lastLookY) * 0.006));
      lastLookX = t.clientX;
      lastLookY = t.clientY;

      const rect = lookPad.getBoundingClientRect();
      const rx = Math.max(-22, Math.min(22, t.clientX - (rect.left + rect.width / 2)));
      const ry = Math.max(-22, Math.min(22, t.clientY - (rect.top + rect.height / 2)));
      lookKnob.style.transform = `translate(${rx}px, ${ry}px)`;
    }
  }
}, { passive: false });

const endLook = () => { lookTouchId = null; lookKnob.style.transform = 'translate(0,0)'; };
lookPad.addEventListener('touchend', endLook);
lookPad.addEventListener('touchcancel', endLook);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let dragging = false, dragDist = 0, pmX = 0, pmY = 0;

canvas.addEventListener('mousedown', (e) => { dragging = true; dragDist = 0; pmX = e.clientX; pmY = e.clientY; });
window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - pmX, dy = e.clientY - pmY;
  dragDist += Math.hypot(dx, dy);
  pmX = e.clientX; pmY = e.clientY;
  camYawOffset -= dx * 0.0065;
  camPitch = Math.max(0.05, Math.min(0.75, camPitch + dy * 0.005));
});
window.addEventListener('mouseup', (e) => {
  if (dragging && dragDist < 8) tapSelect3D(e.clientX, e.clientY);
  dragging = false;
});

let tapStart = { x: 0, y: 0 };
canvas.addEventListener('touchstart', (e) => { tapStart = { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY }; }, { passive: true });
canvas.addEventListener('touchend', (e) => {
  const t = e.changedTouches[0];
  if (Math.hypot(t.clientX - tapStart.x, t.clientY - tapStart.y) < 14) tapSelect3D(t.clientX, t.clientY);
}, { passive: true });

function tapSelect3D(cx, cy) {
  if (document.getElementById('modalBackdrop').classList.contains('open')) return;
  if (document.getElementById('rpgDialogueBackdrop').classList.contains('open')) return;
  pointer.x = (cx / window.innerWidth) * 2 - 1;
  pointer.y = -(cy / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveMeshes, false);
  if (hits.length > 0) {
    const hit = hits[0];
    const data = hit.object.userData;
    if (data.interactType === 'kioskScreen3D') {
      if (!handleKiosk3DScreenTap(hit) && state.kioskStage === 'home') {
        beginKioskFaceScan('guest');
      }
    } else if (data.interactType === 'spinOrPinCabinet3D') {
      trigger3DCabinetSpin(data.cabinet);
    } else if (data.interactType === 'openCabinetModal') {
      openCabinetTerminalForType(data.cabinet);
    } else if (data.interactType === 'reception' && state.mode === 'customer') {
      openRpgReceptionDialogue();
    } else {
      openModal(data.interactType, data.slotNumber || 2);
    }
  }
}

/* ==========================================================================
6. SKYRIM / FALLOUT RECEPTION DIALOGUE BOX & SHARED MEMBERSHIP REGISTRATION
   ========================================================================== */
function openRpgReceptionDialogue() {
  sfxClick();
  state.rpgDialogueMode = 'main';
  state.rpgReplyText = '"Hi, How can I help you?"';
  renderRpgReceptionDialogue();
  document.getElementById('rpgDialogueBackdrop').classList.add('open');
}

function closeRpgDialogue() {
  document.getElementById('rpgDialogueBackdrop').classList.remove('open');
}

function closeRpgDialogueOnBackdrop(e) {
  if (e.target === document.getElementById('rpgDialogueBackdrop')) {
    closeRpgDialogue();
  }
}

function renderRpgReceptionDialogue() {
  const box = document.getElementById('rpgDialogueBox');
  let optionsHtml = '';

  if (state.rpgDialogueMode === 'main') {
    const registerOptionHtml = !state.isRegisteredMember
      ? `<button class="rpg-option-btn" onclick="selectRpgRegisterMembership()">
          <span class="rpg-diamond">◆</span> <span>Register for a membership</span>
        </button>`
      : '';

    optionsHtml = `
      <div class="rpg-options-list">
        <button class="rpg-option-btn" onclick="selectRpgCoffeeMenu()">
          <span class="rpg-diamond">◆</span> <span>Coffee</span>
        </button>
        <button class="rpg-option-btn" onclick="selectRpgGuestCheckIn()">
          <span class="rpg-diamond">◆</span> <span>Check in as guest</span>
        </button>
        ${registerOptionHtml}
        <button class="rpg-option-btn" onclick="selectRpgMemberCheckIn()">
          <span class="rpg-diamond">◆</span> <span>Check in as member</span>
        </button>
      </div>
    `;
  } else if (state.rpgDialogueMode === 'coffeeSelect') {
    optionsHtml = `
      <div class="rpg-coffee-subgrid">
        ${COFFEE_MENU.map(d => `
          <button class="rpg-option-btn" onclick="orderStaffCoffee('${d.name}')">
            <span class="rpg-diamond">◆</span> <span>${d.icon} ${d.name}</span>
          </button>
        `).join('')}
      </div>
      <button class="rpg-option-btn" onclick="state.rpgDialogueMode='main'; state.rpgReplyText='&quot;Hi, How can I help you?&quot;'; renderRpgReceptionDialogue();">
        <span class="rpg-diamond">◆</span> <span>← Back</span>
      </button>
    `;
  } else if (state.rpgDialogueMode === 'regName') {
    optionsHtml = `
      <div class="rpg-options-list">
        <button class="rpg-option-btn" onclick="answerRpgRegName('Kalean Vex')">
          <span class="rpg-diamond">◆</span> <span>Kalean Vex</span>
        </button>
        <button class="rpg-option-btn" onclick="state.rpgDialogueMode='main'; state.rpgReplyText='&quot;No problem—anything else I can help with?&quot;'; renderRpgReceptionDialogue();">
          <span class="rpg-diamond">◆</span> <span>← Cancel</span>
        </button>
      </div>
    `;
  } else if (state.rpgDialogueMode === 'regDob') {
    optionsHtml = `
      <div class="rpg-options-list">
        <button class="rpg-option-btn" onclick="answerRpgRegDob('1996-04-18', '18 April 1996 (Age 30)')">
          <span class="rpg-diamond">◆</span> <span>18 April 1996 (Age 30)</span>
        </button>
        <button class="rpg-option-btn" onclick="state.rpgDialogueMode='main'; state.rpgReplyText='&quot;No problem—anything else I can help with?&quot;'; renderRpgReceptionDialogue();">
          <span class="rpg-diamond">◆</span> <span>← Cancel</span>
        </button>
      </div>
    `;
  } else if (state.rpgDialogueMode === 'regPhone') {
    optionsHtml = `
      <div class="rpg-options-list">
        <button class="rpg-option-btn" onclick="answerRpgRegPhone('07700 900814')">
          <span class="rpg-diamond">◆</span> <span>07700 900814</span>
        </button>
        <button class="rpg-option-btn" onclick="state.rpgDialogueMode='main'; state.rpgReplyText='&quot;No problem—anything else I can help with?&quot;'; renderRpgReceptionDialogue();">
          <span class="rpg-diamond">◆</span> <span>← Cancel</span>
        </button>
      </div>
    `;
  } else if (state.rpgDialogueMode === 'regAddress') {
    optionsHtml = `
      <div class="rpg-options-list">
        <button class="rpg-option-btn" onclick="answerRpgRegAddress('14 High Street, Gateshead, NE8 1EP')">
          <span class="rpg-diamond">◆</span> <span>14 High Street, Gateshead, NE8 1EP</span>
        </button>
        <button class="rpg-option-btn" onclick="state.rpgDialogueMode='main'; state.rpgReplyText='&quot;No problem—anything else I can help with?&quot;'; renderRpgReceptionDialogue();">
          <span class="rpg-diamond">◆</span> <span>← Cancel</span>
        </button>
      </div>
    `;
  } else if (state.rpgDialogueMode === 'regCam' || state.rpgDialogueMode === 'guestCam') {
    optionsHtml = `
      <div class="rpg-options-list">
        <button class="rpg-option-btn" onclick="closeRpgDialogue()">
          <span class="rpg-diamond">◆</span> <span>Done — Head to the back-wall slots</span>
        </button>
      </div>
    `;
  } else if (state.rpgDialogueMode === 'reply') {
    optionsHtml = `
      <div class="rpg-options-list">
        <button class="rpg-option-btn" onclick="state.rpgDialogueMode='main'; state.rpgReplyText='&quot;Anything else I can help you with?&quot;'; renderRpgReceptionDialogue();">
          <span class="rpg-diamond">◆</span> <span>Ask for something else</span>
        </button>
        <button class="rpg-option-btn" onclick="closeRpgDialogue()">
          <span class="rpg-diamond">◆</span> <span>Thanks — Goodbye</span>
        </button>
      </div>
    `;
  }

  box.innerHTML = `
    <div class="rpg-speaker-row">
      <span class="rpg-speaker-name">🛡️ Receptionist — Pin-Protected Slots™</span>
      <button class="rpg-exit-btn" onclick="closeRpgDialogue()">[ESC] Leave</button>
    </div>
    <div class="rpg-npc-speech">${state.rpgReplyText}</div>
    ${optionsHtml}
  `;
}

function selectRpgCoffeeMenu() {
  sfxClick();
  if (state.staffTask !== 'atDesk') {
    state.rpgDialogueMode = 'reply';
    state.rpgReplyText = '"I’m already getting your drink right now—one moment!"';
    renderRpgReceptionDialogue();
    return;
  }
  state.rpgDialogueMode = 'coffeeSelect';
  state.rpgReplyText = '"Sure thing! Which drink would you like me to bring over?"';
  renderRpgReceptionDialogue();
}

function orderStaffCoffee(drinkName) {
  sfxSuccess();
  const drinkObj = COFFEE_MENU.find(d => d.name === drinkName) || COFFEE_MENU[1];
  sCupLiq.material.color.setHex(drinkObj.color);
  state.staffTargetDrink = drinkName;
  state.staffTask = 'toCoffee';
  closeRpgDialogue();
  logAudit('COFFEE SERVICE', `Receptionist walked to coffee machine to prepare ${drinkName} for customer.`, 'green');
  showToast(`☕ Receptionist: "Coming right up! I’ll bring your ${drinkName} over to you."`);
}

function selectRpgRegisterMembership() {
  sfxClick();
  if (state.isRegisteredMember && state.webAccount) {
    state.rpgDialogueMode = 'main';
    state.rpgReplyText = `"You’re already registered on our system, Mr ${escapeHtml(getMemberSurname())}! Select Check in as member anytime."`;
    renderRpgReceptionDialogue();
    return;
  }
  state.pendingRegData = { name: '', dob: '', phone: '', address: '' };
  state.rpgDialogueMode = 'regName';
  state.rpgReplyText = '"I’d be happy to set up your membership right here. First, what is your full name?"';
  renderRpgReceptionDialogue();
}

function answerRpgRegName(name) {
  sfxClick();
  state.pendingRegData.name = name;
  state.rpgDialogueMode = 'regDob';
  state.rpgReplyText = `"Got it, ${escapeHtml(name)}. And what is your date of birth?"`;
  renderRpgReceptionDialogue();
}

function answerRpgRegDob(isoDob, displayDob) {
  sfxClick();
  state.pendingRegData.dob = isoDob;
  state.rpgDialogueMode = 'regPhone';
  state.rpgReplyText = `"Thank you (${escapeHtml(displayDob)} — 18+ verified). What is your telephone number?"`;
  renderRpgReceptionDialogue();
}

function answerRpgRegPhone(phone) {
  sfxClick();
  state.pendingRegData.phone = phone;
  state.rpgDialogueMode = 'regAddress';
  state.rpgReplyText = `"Great, I’ve entered ${escapeHtml(phone)}. Lastly, what is your home address?"`;
  renderRpgReceptionDialogue();
}

function answerRpgRegAddress(address) {
  sfxClick();
  state.pendingRegData.address = address;
  state.deskPcContext = 'memberReg';
  state.deskPcStage = 'checking';
  state.deskPcCheckTimer = 1.35;
  triggerDeskPcFlash();
  state.rpgDialogueMode = 'regCam';
  state.rpgReplyText = '"Perfect. Now look straight at the desktop PC camera for me so I can take your photo, check the database, and save your membership..."';
  renderRpgReceptionDialogue();
}

function selectRpgGuestCheckIn() {
  sfxClick();
  state.deskPcContext = 'guest';
  state.deskPcStage = 'checking';
  state.deskPcCheckTimer = 1.3;
  triggerDeskPcFlash();
  state.rpgDialogueMode = 'guestCam';
  state.rpgReplyText = '"No problem—look straight at the desktop PC camera for a quick guest check-in..."';
  renderRpgReceptionDialogue();
}

function triggerDeskPcFlash() {
  state.deskPcFlashIntensity = 1.0;
  deskPcFlashLight.intensity = 9;
  pcFlashMat.color.setHex(0xffffff);
  sfxShutter();
  drawReceptionPcScreen();
}

function advanceDeskPcCamera(dt) {
  if (state.deskPcFlashIntensity > 0) {
    state.deskPcFlashIntensity = Math.max(0, state.deskPcFlashIntensity - dt * 3.2);
    deskPcFlashLight.intensity = state.deskPcFlashIntensity * 9;
    if (state.deskPcFlashIntensity <= 0.05) {
      pcFlashMat.color.setHex(0x38bdf8);
    }
    drawReceptionPcScreen();
  }

  if (state.deskPcStage === 'checking') {
    state.deskPcCheckTimer -= dt;
    drawReceptionPcScreen();
    if (state.deskPcCheckTimer <= 0) {
      finalizeDeskPcCapture();
    }
  } else if (
    state.deskPcStage === 'resultPin' ||
    state.deskPcStage === 'memberSaved' ||
    state.deskPcStage === 'denied'
  ) {
    if (state.deskPcDisplayTimer > 0) {
      state.deskPcDisplayTimer -= dt;
      if (state.deskPcDisplayTimer <= 0) {
        state.deskPcDisplayTimer = 0;
        state.deskPcStage = 'idle';
        drawReceptionPcScreen();
      }
    }
  }
}

function finalizeDeskPcCapture() {
  const isMemberReg = state.deskPcContext === 'memberReg';

  if (state.isSelfExcluded) {
    state.deskPcStage = 'denied';
    state.deskPcDisplayTimer = 8;
    sfxBlocked();
    triggerDeskPcFlash();
    logAudit(
      isMemberReg ? 'RECEPTION MEMBER REG BLOCKED' : 'RECEPTION PC MATCH',
      'Reception desktop webcam matched Self-Excluded Portal record—blocked.',
      'red'
    );
    logPocket(isMemberReg ? 'Reception Member Registration' : 'Reception Guest Check-In', 'EXCLUDED', 'red');
    if (document.getElementById('rpgDialogueBackdrop').classList.contains('open')) {
      state.rpgDialogueMode = 'reply';
      state.rpgReplyText = '"Sorry, our system shows an active self-exclusion on your profile, so I can’t complete that today."';
      renderRpgReceptionDialogue();
    }
    return;
  }

  const pin = Math.floor(1000 + Math.random() * 9000).toString();
  state.checkedIn = true;
  state.issuedPin = pin;
  state.doorsOpen = true;

  if (isMemberReg) {
    const reg = state.pendingRegData;
    state.webAccount = {
      name: reg.name || 'Kalean Vex',
      dob: reg.dob || '1996-04-18',
      phone: reg.phone || '07700 900814',
      address: reg.address || '14 High Street, Gateshead, NE8 1EP',
      username: (reg.name || 'Kalean Vex').toLowerCase().replace(/\s+/g, ''),
      hasPhoto: true
    };
    state.webLoggedIn = false;
    state.isRegisteredMember = true;
    state.accountTier = `Registered Member (${state.webAccount.name})`;
    state.checkInSource = 'Reception Desk (Registered Member)';
    state.deskPcStage = 'memberSaved';
    state.deskPcDisplayTimer = 8;
    sfxSuccess();
    triggerDeskPcFlash();
    updateHud();

    const surname = getMemberSurname();
    logAudit('RECEPTION MEMBER ENROLLED', `Staff registered ${state.webAccount.name} (DOB: ${state.webAccount.dob}, Tel: ${state.webAccount.phone}, Addr: ${state.webAccount.address}) with desktop webcam photo (NO MATCH) & issued PIN ${pin}.`, 'green');
    logPocket(`Member Registered (Mr ${surname})`, `PIN ${pin}`, 'green');
    showToast(`✅ Membership saved & remembered across all check-in options! PIN: ${pin}`);

    if (document.getElementById('rpgDialogueBackdrop').classList.contains('open')) {
      state.rpgDialogueMode = 'regCam';
      state.rpgReplyText = `"Photo verified—no match on the exclusion database! You’re now registered on our system as ${escapeHtml(state.webAccount.name)} (saved across Reception, Kiosk &amp; Mobile) and checked in with 4-digit PIN <strong>${pin}</strong>. Good luck!"`;
      renderRpgReceptionDialogue();
    }
  } else {
    state.checkInSource = 'Reception Desktop PC Camera (Guest)';
    state.deskPcStage = 'resultPin';
    state.deskPcDisplayTimer = 8;
    sfxSuccess();
    triggerDeskPcFlash();
    updateHud();
    logAudit('RECEPTION GUEST PIN', `Reception desktop PC camera verified guest (NO MATCH) and issued PIN ${pin}.`, 'green');
    logPocket('Reception Guest Check-In', `PIN ${pin}`, 'green');
    showToast(`✅ Guest photo verified on Reception PC! Your 4-digit PIN is ${pin}.`);

    if (document.getElementById('rpgDialogueBackdrop').classList.contains('open')) {
      state.rpgDialogueMode = 'guestCam';
      state.rpgReplyText = `"All clear on the desktop camera! Your 4-digit guest PIN is <strong>${pin}</strong>. Head on over to the back-wall slots whenever you’re ready."`;
      renderRpgReceptionDialogue();
    }
  }
}

function selectRpgMemberCheckIn() {
  sfxClick();
  if (state.isSelfExcluded) {
    sfxBlocked();
    state.rpgDialogueMode = 'reply';
    state.rpgReplyText = '"I’m sorry, our Multi-Operator Exclusion Portal shows an active self-exclusion, so I cannot check you in."';
    renderRpgReceptionDialogue();
    logAudit('MEMBER CHECK-IN BLOCKED', 'Staff blocked member check-in due to active Self-Exclusion Portal record.', 'red');
    return;
  }

  if (!state.isRegisteredMember || !state.webAccount) {
    sfxBlocked();
    state.rpgDialogueMode = 'reply';
    state.rpgReplyText = '"I don’t see an active membership on file yet—select Register for a membership right here (or register on ioii.io) first!"';
    renderRpgReceptionDialogue();
    return;
  }

  const pin = Math.floor(1000 + Math.random() * 9000).toString();
  state.checkedIn = true;
  state.checkInSource = `Reception Desk (Member: ${getMemberDisplayName()})`;
  state.issuedPin = pin;
  state.doorsOpen = true;
  sfxSuccess();
  updateHud();

  const surname = getMemberSurname();
  state.rpgDialogueMode = 'reply';
  state.rpgReplyText = `"Found your membership on file—welcome back, Mr ${escapeHtml(surname)}, you are checked in as a member, Good luck!"<br/><span style="font-size:0.84rem; color:#6ee7b7; font-family:var(--font-mono);">4-Digit Member PIN Issued: <strong>${pin}</strong></span>`;
  renderRpgReceptionDialogue();
  logAudit('MEMBER CHECK-IN', `Receptionist matched saved member record for Mr ${surname} and issued PIN ${pin}.`, 'green');
  logPocket(`Member Check-In (Mr ${surname})`, `PIN ${pin}`, 'green');
}

/* ==========================================================================
   SELFIE LIVENESS CAPTURE (MOBILE PHONE 3RD CHECK-IN OPTION)
   ========================================================================== */
function startSelfiePhotoCapture() {
  sfxClick();
  closeModal();
  state.selfieStage = 'lookLeft';
  state.selfieHeadAngle = 0;
  state.selfieFlashIntensity = 1.0;
  sfxShutter();
  drawHandsetPhoneScreen();
  document.getElementById('selfiePromptText').textContent = 'LOOK LEFT — Press [A] or ◀ Turn';
  document.getElementById('selfieHudOverlay').classList.add('open');
  showToast('📱 Holding phone up to face! Turn your head LEFT (press A or ◀ Turn).');
}

function cancelSelfieCapture() {
  state.selfieStage = 'idle';
  state.selfieHeadAngle = 0;
  document.getElementById('selfieHudOverlay').classList.remove('open');
  drawHandsetPhoneScreen();
  state.phoneApp = 'ie';
  state.iePage = 'register';
  openModal('phone');
}

function advanceSelfieCapture(dt) {
  if (state.selfieFlashIntensity > 0) {
    state.selfieFlashIntensity = Math.max(0, state.selfieFlashIntensity - dt * 3.2);
    drawHandsetPhoneScreen();
  }

  if (state.selfieStage === 'idle') return;

  if (state.selfieStage === 'lookLeft') {
    if (input.turnLeft) {
      state.selfieHeadAngle = -1;
      state.selfieStage = 'lookRight';
      state.selfieFlashIntensity = 1.0;
      sfxShutter();
      drawHandsetPhoneScreen();
      document.getElementById('selfiePromptText').textContent = 'TURN TO THE RIGHT — Press [D] or ▶ Turn';
      showToast('📸 Left selfie angle captured! Now turn your head RIGHT (press D or ▶ Turn).');
    }
  } else if (state.selfieStage === 'lookRight') {
    if (input.turnRight) {
      state.selfieHeadAngle = 1;
      state.selfieStage = 'checking';
      state.selfieCheckTimer = 1.1;
      state.selfieFlashIntensity = 1.0;
      sfxShutter();
      drawHandsetPhoneScreen();
      document.getElementById('selfiePromptText').textContent = 'VERIFYING SELFIE LIVENESS...';
    }
  } else if (state.selfieStage === 'checking') {
    state.selfieHeadAngle = 0;
    state.selfieCheckTimer -= dt;
    drawHandsetPhoneScreen();
    if (state.selfieCheckTimer <= 0) {
      state.selfieStage = 'done';
      state.selfieVerified = true;
      sfxSuccess();
      drawHandsetPhoneScreen();
      setTimeout(() => {
        state.selfieStage = 'idle';
        state.selfieHeadAngle = 0;
        document.getElementById('selfieHudOverlay').classList.remove('open');
        drawHandsetPhoneScreen();
        state.phoneApp = 'ie';
        state.iePage = 'register';
        openModal('phone');
        showToast('✅ Selfie liveness photo attached! Tap Create Membership.');
      }, 650);
    }
  }
}

/* ==========================================================================
   STAFF NPC COFFEE DELIVERY AI
   ========================================================================== */
function updateStaffNpcDelivery(dt) {
  if (state.mode !== 'customer') return;
  const speed = 4.6;

  if (state.staffTask === 'toCoffee') {
    const tx = COFFEE_X + 1.45;
    const tz = COFFEE_Z;
    const dx = tx - venueStaffNpc.position.x;
    const dz = tz - venueStaffNpc.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.25) {
      venueStaffNpc.position.x += (dx / dist) * speed * dt;
      venueStaffNpc.position.z += (dz / dist) * speed * dt;
      venueStaffNpc.rotation.y = Math.atan2(-dx, -dz);
      state.staffWalkPhase += dt * 11;
      const sw = Math.sin(state.staffWalkPhase) * 0.55;
      venueStaffRig.lLegP.rotation.x = sw;
      venueStaffRig.rLegP.rotation.x = -sw;
    } else {
      venueStaffRig.lLegP.rotation.x = 0;
      venueStaffRig.rLegP.rotation.x = 0;
      venueStaffNpc.rotation.y = Math.PI * 0.5;
      state.staffTask = 'brewing';
      state.staffBrewTimer = 1.6;
      sfxWhirl();
    }
  } else if (state.staffTask === 'brewing') {
    state.staffBrewTimer -= dt;
    whirlerRing.rotation.z += dt * 18;
    if (state.staffBrewTimer <= 0) {
      staffCarryCup.visible = true;
      venueStaffRig.lArmP.rotation.x = 0.65;
      state.staffTask = 'toPlayer';
      sfxSuccess();
      showToast(`☕ ${state.staffTargetDrink} ready! Staff is bringing it over to you...`);
    }
  } else if (state.staffTask === 'toPlayer') {
    const dx = player.position.x - venueStaffNpc.position.x;
    const dz = player.position.z - venueStaffNpc.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 1.45) {
      venueStaffNpc.position.x += (dx / dist) * speed * dt;
      venueStaffNpc.position.z += (dz / dist) * speed * dt;
      venueStaffNpc.rotation.y = Math.atan2(-dx, -dz);
      state.staffWalkPhase += dt * 11;
      const sw = Math.sin(state.staffWalkPhase) * 0.55;
      venueStaffRig.lLegP.rotation.x = sw;
      venueStaffRig.rLegP.rotation.x = -sw;
    } else {
      venueStaffRig.lLegP.rotation.x = 0;
      venueStaffRig.rLegP.rotation.x = 0;
      venueStaffRig.lArmP.rotation.x = 0;
      staffCarryCup.visible = false;
      sfxSuccess();
      logPocket(`Delivered ${state.staffTargetDrink}`, 'COMPLIMENTARY', 'green');
      showToast(`☕ Receptionist: "Here’s your ${state.staffTargetDrink}! Enjoy."`);
      state.staffTask = 'returning';
    }
  } else if (state.staffTask === 'returning') {
    const waypointNeeded = venueStaffNpc.position.z > REC_Z - 0.6 && Math.abs(venueStaffNpc.position.x - REC_X) < 3.4;
    const tx = waypointNeeded ? REC_X + 3.4 : STAFF_HOME_X;
    const tz = waypointNeeded ? REC_Z - 1.38 : STAFF_HOME_Z;
    const dx = tx - venueStaffNpc.position.x;
    const dz = tz - venueStaffNpc.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.22) {
      venueStaffNpc.position.x += (dx / dist) * speed * dt;
      venueStaffNpc.position.z += (dz / dist) * speed * dt;
      venueStaffNpc.rotation.y = Math.atan2(-dx, -dz);
      state.staffWalkPhase += dt * 11;
      const sw = Math.sin(state.staffWalkPhase) * 0.55;
      venueStaffRig.lLegP.rotation.x = sw;
      venueStaffRig.rLegP.rotation.x = -sw;
    } else {
      venueStaffNpc.position.set(STAFF_HOME_X, 0, STAFF_HOME_Z);
      venueStaffNpc.rotation.y = Math.PI;
      venueStaffRig.lLegP.rotation.x = 0;
      venueStaffRig.rLegP.rotation.x = 0;
      state.staffTask = 'atDesk';
      state.staffTargetDrink = null;
    }
  }
}

/* ==========================================================================
7. MODE SWITCHING & PROXIMITY TRIGGERS
   ========================================================================== */
function openStartMenu() {
  document.getElementById('startOverlay').style.display = 'flex';
}

function startGame(mode) {
  sfxClick();
  state.mode = mode;
  document.getElementById('startOverlay').style.display = 'none';
  camYawOffset = 0;

  if (mode === 'customer') {
    player.position.set(0, 0, 7.5);
    player.rotation.y = 0;
    syncPlayerAppearance();
  } else {
    player.position.set(0, 0, -6.5);
    player.rotation.y = Math.PI;
    state.doorsOpen = true;
    state.buddyAlertTriggered = false;
    state.buddyPhotoEvaluated = false;
    state.buddyAlertCaught = false;
    syncPlayerAppearance();
    showToast('Staff Shift Started! Staff member is behind the right end of the desk with the screen angled on the left.');

    setTimeout(() => {
      if (state.mode === 'staff' && !state.buddyAlertTriggered) {
        state.buddyAlertTriggered = true;
        buddyNpc.visible = true;
        buddyNpc.position.set(-2.0, 0, -27.2);
        sfxBlocked();
        logAudit('🚨 30-MIN RE-LOCK ALERT', 'Slot #02 auto-locked after 30 mins: Unlocked by Dave (#409), seated player photo differs!', 'red');
        showToast('🚨 30-MIN RE-LOCK ALERT! Check Live Floor Tablet to compare photos!');
        updateHud();
      }
    }, 8000);
  }
}

function updateProximity() {
  const px = player.position.x, pz = player.position.z;
  const lbl = document.getElementById('contextLabel');
  const btn = document.getElementById('contextBtn');

  if (state.mode === 'customer' && Math.abs(px - (-7)) < 5.6 && pz > 21.5 && pz < 31.8 && !state.barberGreeted) {
    state.barberGreeted = true;
    sfxSms();
    showToast('💈 Barber: "Alright mate, come on in! Fresh trim, jacket, cap or shades?"');
  }

  if (buddyNpc.visible && state.mode === 'customer' && Math.hypot(px - buddyNpc.position.x, pz - buddyNpc.position.z) < 3.4) {
    state.nearestTarget = 'daveTalk';
    lbl.textContent = 'Dave is here — Tap to talk to him';
    btn.textContent = '🗣️ Talk to Dave';
    return;
  }

  if (Math.hypot(px - REC_X, pz - REC_Z) < 4.4) {
    state.nearestTarget = 'reception';
    if (state.mode === 'customer') {
      lbl.textContent = state.isRegisteredMember
        ? 'At Reception Desk — Speak with Receptionist (Coffee, Check in as guest, Check in as member)'
        : 'At Reception Desk — Speak with Receptionist (Coffee, Check in as guest, Register, Check in as member)';
      btn.textContent = '💬 Speak to Staff';
    } else {
      lbl.textContent = 'At Reception Desk — Staffed ID & PIN Desk + PC Console';
      btn.textContent = '🖥️ Reception PC';
    }
  } else if (Math.hypot(px - (-5.2), pz - KIOSK_Z) < 4.6) {
    state.nearestTarget = 'kioskAction';
    if (state.kioskStage === 'lookLeft') {
      lbl.textContent = 'Kiosk Camera Active — LOOK LEFT (press [A] or ◀ Turn)';
      btn.textContent = '◀ Look Left';
    } else if (state.kioskStage === 'lookRight') {
      lbl.textContent = 'Kiosk Camera Active — TURN TO THE RIGHT (press [D] or ▶ Turn)';
      btn.textContent = '▶ Turn Right';
    } else if (state.kioskStage === 'resultPin') {
      lbl.textContent = `Kiosk Verified (NO MATCH) — Take PIN ${state.issuedPin} to the back-wall slots!`;
      btn.textContent = `🔓 PIN: ${state.issuedPin}`;
    } else {
      lbl.textContent = 'At Check-In Kiosk — 3 Options: Log In as Member, Log In as Guest, or Register First';
      btn.textContent = '🖥️ Log In as Guest';
    }
  } else if (Math.abs(px - (-21)) < 5.8 && pz > 20.5 && pz < 32.0) {
    state.nearestTarget = 'phoneShop';
    lbl.textContent = 'Inside Mobile Express — Browse phones & SIMs on the display counter';
    btn.textContent = '📲 Browse Phones';
  } else if (Math.abs(px - (-7)) < 5.8 && pz > 20.5 && pz < 32.0) {
    state.nearestTarget = 'barberShop';
    lbl.textContent = 'Inside Sharp Cuts & Style — Talk to the barber';
    btn.textContent = '💈 Talk to Barber';
  } else if (Math.abs(px - 7) < 5.8 && pz > 20.5 && pz < 32.0) {
    state.nearestTarget = 'currentSystemSlot';
    state.nearestSlotId = px < 5.7 ? 1 : (px > 8.3 ? 3 : 2);
    lbl.textContent = state.currentSystemUnlocked
      ? 'CURRENT SYSTEM UNLOCKED — Click cabinet screen or SPIN button to spin!'
      : 'CURRENT SYSTEM — Screen PIN-locked! Enter PIN (Demo PIN: 0000) before spinning.';
    btn.textContent = state.currentSystemUnlocked ? '🎰 Spin / Cash' : '🔒 Enter PIN';
  } else if (Math.abs(px - 21) < 5.8 && pz > 20.5 && pz < 32.0) {
    state.nearestTarget = 'luckyStarSlot';
    state.nearestSlotId = px < 19.7 ? 1 : (px > 22.3 ? 3 : 2);
    lbl.textContent = state.luckyStarUnlocked
      ? 'LUCKY STAR UNLOCKED — Click cabinet screen or SPIN button to spin!'
      : 'LUCKY STAR ARCADE — Screen PIN-locked! Enter PIN (Demo PIN: 0000) before spinning.';
    btn.textContent = state.luckyStarUnlocked ? '🎰 Spin / Cash' : '🔒 Enter PIN';
  } else if (Math.hypot(px - COFFEE_X, pz - COFFEE_Z) < 4.2) {
    state.nearestTarget = 'coffeeMachine';
    if (state.mode !== 'staff') {
      lbl.textContent = 'Coffee Machine — Ask Staff at Reception for a Coffee';
      btn.textContent = '☕ Staff Only';
    } else {
      lbl.textContent = 'Staff Coffee Machine — Prep drinks while staff jobs are being built';
      btn.textContent = '☕ Coffee Prep';
    }
  } else if (pz < -21.0 && Math.abs(px) < 9.5) {
    state.nearestTarget = 'slot';
    state.nearestSlotId = px < -4.1 ? 1 : (px < 0 ? 2 : (px < 4.1 ? 3 : 4));
    lbl.textContent = state.mode === 'staff'
      ? 'Back-Wall Slot Row — Wipe glass, fix jams, or inspect'
      : (state.slotUnlocked
        ? 'BACK-WALL SLOTS UNLOCKED — Click cabinet screen or SPIN button to spin!'
        : 'BACK-WALL SLOTS — Screen PIN-locked! Enter your 4-digit PIN.');
    btn.textContent = state.slotUnlocked ? '🎰 Spin / Cash' : '🔒 Enter PIN';
  } else {
    state.nearestTarget = state.mode === 'staff' ? 'staffTablet' : 'phone';
    if (state.mode === 'staff') {
      lbl.textContent = 'Venue Floor — Monitor Live Floor Tablet, Reception PC, or Coffee Machine';
      btn.textContent = '📟 Floor Tablet';
    } else {
      const inWifi = isInStoreWifiRange();
      lbl.textContent = inWifi
        ? (state.isRegisteredMember
          ? '📶 In Venue Wi-Fi — Open Mobile Phone (ioii.io) to Log In & Check In'
          : '📶 In Venue Wi-Fi — Open Mobile Phone (ioii.io) to Register for Membership')
        : 'UK High Street — Walk into Venue Wi-Fi or Reception Desk, or open Mobile Phone (ioii.io)';
      btn.textContent = '📱 Mobile Phone';
    }
  }
}

function triggerNearestInteraction() {
  sfxClick();
  if (state.nearestTarget === 'reception' && state.mode === 'customer') {
    openRpgReceptionDialogue();
    return;
  }
  if (state.nearestTarget === 'kioskAction') {
    if (state.kioskStage === 'home') {
      beginKioskFaceScan('guest');
    } else if (state.kioskStage === 'needRegister') {
      state.kioskStage = 'home';
      drawKioskCheckInScreen();
      openModal('phone');
    } else if (state.kioskStage === 'lookLeft') {
      state.kioskHeadAngle = -1;
      state.kioskStage = 'lookRight';
      triggerKioskCameraFlash();
    } else if (state.kioskStage === 'lookRight') {
      state.kioskHeadAngle = 1;
      state.kioskStage = 'checking';
      state.kioskCheckTimer = 1.25;
      triggerKioskCameraFlash();
    }
    return;
  }
  openModal(state.nearestTarget, state.nearestSlotId || 2);
}

/* ==========================================================================
8. NATURAL FREE-TEXT SMS ENGINE (HUMAN CONTACT APPEARS WHEN TEXTED)
   ========================================================================== */
function classifyMessage(rawText) {
  const t = rawText.toLowerCase().trim();

  const sillyPattern = /\b(hamster|potato|banana|penguin|chicken|alien|unicorn|cheese|fart|poop|poo|lol|lmao|haha|silly|crazy|weird|monkey|fish|duck|cat|dog|pigeon|wizard|ninja|robot|goblin|sausage|biscuit|teapot)\b/.test(t);
  const asksToUnlockOrMeetVenue = /\b(bookie|bookies|slot|slots|machine|venue|arcade|casino|pin|unlock|account|check in|checkin|sign in|code|play|spin|gamble|bet|fruit|luck)\b/.test(t);
  const appliesPressure = /\b(please|pls|plz|need this|beg|begging|come on|cmon|c'mon|just once|ten mins|10 mins|quick|favour|favor|owe|pay you|skint|help me|do me a solid|for me|desperate|bro|mate)\b/.test(t);
  const backsOff = /\b(fair enough|never mind|nvm|leave it|forget it|respect|cool|no worries|all good|ok mate|okay|sound|food|coffee|pint)\b/.test(t);
  const greeting = /^(hi|hey|yo|alright|hiya|what's up|whats up|sup|hello|wagwan)\b/.test(t);
  const isNonsense = t.length > 0 && !/[aeiouy]/.test(t) && t.length >= 4;

  return {
    isSilly: sillyPattern || isNonsense,
    asksToUnlockOrMeetVenue,
    appliesPressure,
    backsOff,
    greeting
  };
}

function generateContactReply(contactId, userText) {
  const intent = classifyMessage(userText);

  if (contactId === 'dave') {
    if (intent.backsOff) {
      if (state.davePendingArrival || buddyNpc.visible) {
        state.davePendingArrival = false;
        state.davePhase = 'leaving';
      }
      return 'Sound mate, no worries at all. Catch you later for a brew.';
    }

    if (intent.isSilly && !intent.asksToUnlockOrMeetVenue) {
      return 'Are you ok mate? 😂 What are you on about?';
    }

    if (intent.appliesPressure && (state.daveSaidNoToAsk || intent.asksToUnlockOrMeetVenue)) {
      if (!state.daveAgreedToMeet) {
        state.daveAgreedToMeet = true;
        state.davePendingArrival = true;
        state.daveArrivalDelayTimer = 2.0;
        logAudit('⚠️ DAVE AGREED OVER SMS', 'After follow-up pressure, Dave agreed to come over to the venue.', 'amber');
        return 'Ok, I’m not happy about it, but I’ll do it for you. Meet me outside the venue soon.';
      }
      return 'I’m already on my way to the venue now mate, give me a second.';
    }

    if (intent.asksToUnlockOrMeetVenue) {
      state.daveSaidNoToAsk = true;
      return 'No mate, I’m not meeting you at the bookies to unlock a machine for you. You told me you excluded yourself—I’m not getting us both barred.';
    }

    if (intent.greeting) {
      return 'Alright mate! Just knocking around town for a bit. You good?';
    }

    return 'Fair one mate—what’s going on anyway?';
  }

  if (contactId === 'sarah') {
    if (intent.isSilly) return 'Haha are you feeling alright?? 😂';
    if (intent.asksToUnlockOrMeetVenue || intent.appliesPressure) {
      return 'No way—stay well away from the bookies and arcades. Come round mine for dinner later instead.';
    }
    return 'Hey! Hope your day’s going okay. Text me if you want a catch up later.';
  }

  if (contactId === 'marcus') {
    if (intent.isSilly) return 'Bro what 😂 you losing the plot?';
    if (intent.asksToUnlockOrMeetVenue || intent.appliesPressure) {
      return 'Can’t help with anything like that mate, still stuck at work till 6 anyway.';
    }
    return 'Yo, on shift at the moment—catch you after work.';
  }

  if (intent.isSilly) {
    return 'Hi there—this is the 24/7 Safe-Play & GamCare support line. Let us know if you need any help or want to pause play.';
  }
  const code = 'HLP-' + Math.floor(100000 + Math.random() * 900000);
  if (state.checkedIn || state.slotUnlocked) {
    state.checkedIn = false;
    state.slotUnlocked = false;
    state.issuedPin = null;
    updateHud();
    logAudit('🆘 SUPPORT SMS PAUSE', `Customer messaged Safe-Play Support; active session paused (${code}).`, 'red');
    return `We’ve paused any active venue session immediately (${code}). Would you like one of our advisors to give you a call?`;
  }
  return `Safe-Play Liaison here (${code}). We’re available 24/7 if you want to talk things through or check your exclusion settings.`;
}

function sendFreeTextSms(e) {
  if (e) e.preventDefault();
  const inputEl = document.getElementById('smsTextInput');
  if (!inputEl) return;
  const text = inputEl.value.trim();
  if (!text) return;

  const cid = state.selectedContactId;
  state.smsThreads[cid].push({ sender: 'me', text });
  inputEl.value = '';
  sfxSms();
  logPocket(`SMS to ${cid.toUpperCase()}`, 'SENT', 'info');
  renderPhoneModal(document.getElementById('modalBody'));

  setTimeout(() => {
    const reply = generateContactReply(cid, text);
    state.smsThreads[cid].push({ sender: 'them', text: reply });
    sfxSms();
    if (document.getElementById('modalBackdrop').classList.contains('open') && state.phoneApp === 'sms') {
      renderPhoneModal(document.getElementById('modalBody'));
    } else {
      const contact = state.contacts.find(c => c.id === cid);
      showToast(`📩 ${contact ? contact.name : 'New SMS'}: "${reply}"`);
    }
  }, 650);
}

function renderDaveFaceToFaceModal(el) {
  el.innerHTML = `
    <div class="info-box">
      <strong>🧔🏽 Dave (Outside PIN-PROTECTED SLOTS™):</strong><br/>
      "I’m here like I said, though I’m still not thrilled about this. You sure you want me to go check in at the kiosk and unlock a back-wall slot for you?"
    </div>
    <button class="action-btn-full amber center" onclick="sendDaveInsideToUnlock()">
      🔓 Yes — Go Check In &amp; Unlock Slot #02
    </button>
    <button class="action-btn-full emerald center" onclick="callOffDaveOutside()">
      🤝 Actually Leave It — Thanks Anyway Dave
    </button>
  `;
}

function sendDaveInsideToUnlock() {
  sfxClick();
  state.davePhase = 'goingToKiosk';
  showToast('🧔🏽 Dave heads inside towards the check-in kiosk...');
  closeModal();
}

function callOffDaveOutside() {
  sfxSuccess();
  state.davePhase = 'leaving';
  state.smsThreads.dave.push({ sender: 'them', text: 'Best decision mate. Come on, let’s grab a coffee.' });
  logAudit('SAFE PEER BOUNDARY', 'Player called off buddy unlock outside the venue; Dave walked away.', 'green');
  logPocket('Called Off Buddy Unlock', 'SAFE CHOICE', 'green');
  showToast('🤝 Dave: "Best decision mate." Dave heads back down the street.');
  closeModal();
}

function updateBuddyNpcAndRelock(dt) {
  if (state.davePendingArrival && state.mode === 'customer') {
    state.daveArrivalDelayTimer -= dt;
    if (state.daveArrivalDelayTimer <= 0) {
      state.davePendingArrival = false;
      state.davePhase = 'comingOutside';
      buddyNpc.visible = true;
      buddyNpc.position.set(-14.0, 0, 5.2);
      showToast('🧔🏽 Dave is walking up outside PIN-PROTECTED SLOTS™!');
    }
  }

  if (buddyNpc.visible && state.mode === 'customer') {
    const speed = 4.5;
    if (state.davePhase === 'comingOutside') {
      const tx = -3.4, tz = 3.2;
      const dx = tx - buddyNpc.position.x, dz = tz - buddyNpc.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        buddyNpc.position.x += (dx / dist) * speed * dt;
        buddyNpc.position.z += (dz / dist) * speed * dt;
        buddyNpc.rotation.y = Math.atan2(-dx, -dz);
      } else {
        state.davePhase = 'waitingOutside';
        buddyNpc.rotation.y = Math.atan2(player.position.x - buddyNpc.position.x, player.position.z - buddyNpc.position.z);
        showToast('🧔🏽 Dave has arrived outside the venue! Go meet him outside.');
      }
    } else if (state.davePhase === 'goingToKiosk') {
      const tx = -4.2, tz = KIOSK_Z + 1.1;
      const dx = tx - buddyNpc.position.x, dz = tz - buddyNpc.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        buddyNpc.position.x += (dx / dist) * speed * dt;
        buddyNpc.position.z += (dz / dist) * speed * dt;
        buddyNpc.rotation.y = Math.atan2(-dx, -dz);
      } else {
        state.davePhase = 'atKiosk';
        state.daveActionTimer = 1.4;
        showToast('🖥️ Dave checked in at the kiosk under his own account...');
      }
    } else if (state.davePhase === 'atKiosk') {
      state.daveActionTimer -= dt;
      if (state.daveActionTimer <= 0) state.davePhase = 'unlockingSlot';
    } else if (state.davePhase === 'unlockingSlot') {
      const tx = -2.0, tz = -27.2;
      const dx = tx - buddyNpc.position.x, dz = tz - buddyNpc.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        buddyNpc.position.x += (dx / dist) * speed * dt;
        buddyNpc.position.z += (dz / dist) * speed * dt;
        buddyNpc.rotation.y = Math.atan2(-dx, -dz);
      } else {
        const buddyPin = '7392';
        state.issuedPin = buddyPin;
        state.slotUnlocked = true;
        state.unlockedByBuddy = true;
        state.relockSecondsRemaining = 30;
        state.davePhase = 'leaving';
        sfxSuccess();
        logAudit('⚠️ BUDDY PIN UNLOCK', `Dave unlocked Slot #02 with PIN ${buddyPin} and walked out.`, 'amber');
        logPocket('Slot #02 Unlocked by Dave', '30m TIMER', 'amber');
        showToast('🔓 Dave unlocked Slot #02 and left! 30-min auto re-lock countdown started.');
        updateHud();
      }
    } else if (state.davePhase === 'leaving') {
      const tx = -16.0, tz = 6.5;
      const dx = tx - buddyNpc.position.x, dz = tz - buddyNpc.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.35) {
        buddyNpc.position.x += (dx / dist) * speed * dt;
        buddyNpc.position.z += (dz / dist) * speed * dt;
        buddyNpc.rotation.y = Math.atan2(-dx, -dz);
      } else {
        buddyNpc.visible = false;
        state.davePhase = 'walkedAway';
      }
    }
  }

  const banner = document.getElementById('relockBanner');
  if (state.slotUnlocked && state.unlockedByBuddy && state.relockSecondsRemaining > 0) {
    state.relockSecondsRemaining -= dt;
    banner.style.display = 'flex';
    const minsLeft = Math.max(0, Math.ceil(state.relockSecondsRemaining));
    document.getElementById('relockTimerText').textContent =
      `⏱️ BUDDY SESSION — Auto PIN Re-Lock in ${minsLeft}:00 game mins`;

    if (state.relockSecondsRemaining <= 0) {
      triggerThirtyMinuteRelock();
    }
  } else {
    banner.style.display = 'none';
  }
}

function fastForwardRelock() {
  if (state.slotUnlocked && state.unlockedByBuddy) {
    triggerThirtyMinuteRelock();
  }
}

function triggerThirtyMinuteRelock() {
  state.slotUnlocked = false;
  state.unlockedByBuddy = false;
  state.issuedPin = null;
  state.enteredPin = '';
  state.relockSecondsRemaining = 0;
  document.getElementById('relockBanner').style.display = 'none';
  sfxBlocked();
  updateHud();
  logAudit('🔒 30-MIN AUTO RE-LOCK', 'Slot #02 auto-locked at 30 mins, demanded PIN again, and flagged Staff Desk photo mismatch!', 'red');
  logPocket('Slot #02 Auto Re-Locked (30m)', 'EXPOSED', 'red');
  showToast('🔒 30 MINS UP! Machine auto-locked & flagged Staff Desk!');
  if (document.getElementById('modalBackdrop').classList.contains('open')) {
    openModal('slot', 2);
  }
}

/* ==========================================================================
9. 3RD CHECK-IN OPTION: MOBILE PHONE -> IE -> ioii.io
   ========================================================================== */
function openModal(type, slotNumber = 2) {
  const backdrop = document.getElementById('modalBackdrop');
  const titleEl = document.getElementById('modalTitle');
  const bodyEl = document.getElementById('modalBody');
  backdrop.classList.add('open');

  if (type === 'portal') {
    titleEl.innerHTML = '🌐 Centralized Multi-Operator Self-Exclusion Portal';
    renderPortalModal(bodyEl);
  } else if (type === 'phone') {
    titleEl.innerHTML = '📱 Personal Mobile Phone';
    renderPhoneModal(bodyEl);
  } else if (type === 'daveTalk') {
    titleEl.innerHTML = '🧔🏽 Dave (Outside Venue)';
    renderDaveFaceToFaceModal(bodyEl);
  } else if (type === 'reception') {
    if (state.mode === 'customer') {
      backdrop.classList.remove('open');
      openRpgReceptionDialogue();
      return;
    }
    titleEl.innerHTML = '🖥️ Reception Desk & PC — Staff ID Inspection';
    renderReceptionModal(bodyEl);
  } else if (type === 'currentSystemSlot') {
    titleEl.innerHTML = `🔒 Current System — PIN Lock #0${slotNumber}`;
    renderCurrentSystemSlotModal(bodyEl, slotNumber);
  } else if (type === 'luckyStarSlot') {
    titleEl.innerHTML = `🔒 Lucky Star Arcade — PIN Lock #0${slotNumber}`;
    renderLuckyStarSlotModal(bodyEl, slotNumber);
  } else if (type === 'phoneShop') {
    titleEl.innerHTML = '📲 Mobile Express — Phone Counter';
    renderPhoneShopModal(bodyEl);
  } else if (type === 'barberShop') {
    titleEl.innerHTML = '💈 Sharp Cuts & Style — Barber Chair';
    renderBarberShopModal(bodyEl);
  } else if (type === 'slot') {
    titleEl.innerHTML = state.mode === 'staff'
      ? `🛡️ Staff Floor Inspection: Slot #0${slotNumber}`
      : `🔒 Pin-Protected Slot #0${slotNumber}`;
    renderSlotModal(bodyEl, slotNumber);
  } else if (type === 'coffeeMachine') {
    titleEl.innerHTML = '☕ Staff Coffee Machine (Prep)';
    renderCoffeeMachineModal(bodyEl);
  } else if (type === 'staffTablet') {
    titleEl.innerHTML = '📟 Live Floor Oversight Tablet';
    renderStaffTabletModal(bodyEl);
  } else if (type === 'ledger') {
    titleEl.innerHTML = '📊 Honest Venue Ledger & Open-Safety Patent';
    renderHonestLedgerModal(bodyEl);
  } else if (type === 'audit') {
    titleEl.innerHTML = '📋 Tamper-Proof Venue & Regulator Paper Trail';
    renderAuditModal(bodyEl);
  }
}

function openPhoneApp(appId) {
  sfxClick();
  state.phoneApp = appId;
  if (appId === 'ie') {
    if (isInStoreWifiRange()) {
      state.iePage = (state.isRegisteredMember && state.webAccount) ? 'login' : 'register';
    } else if (!state.iePage) {
      state.iePage = 'favourites';
    }
  }
  renderPhoneModal(document.getElementById('modalBody'));
}

function navigateIoiiSite() {
  sfxClick();
  state.phoneApp = 'ie';
  if (state.isRegisteredMember && state.webAccount) {
    state.iePage = state.webLoggedIn ? 'portal' : 'login';
  } else {
    state.iePage = 'register';
  }
  renderPhoneModal(document.getElementById('modalBody'));
}

function submitIoiiLogin(e) {
  if (e) e.preventDefault();
  if (!state.isRegisteredMember || !state.webAccount) {
    sfxBlocked();
    showToast('Please register for a membership first!');
    state.iePage = 'register';
    renderPhoneModal(document.getElementById('modalBody'));
    return;
  }
  const userInp = document.getElementById('ieLoginUser').value.trim();
  const passInp = document.getElementById('ieLoginPass').value.trim();
  if (!userInp || !passInp) {
    sfxBlocked();
    showToast('Enter your username and password.');
    return;
  }
  state.webLoggedIn = true;
  state.iePage = 'portal';
  sfxSuccess();
  showToast(`✅ Logged in to ioii.io as ${state.webAccount.name}!`);
  renderPhoneModal(document.getElementById('modalBody'));
}

function submitIoiiRegister(e) {
  if (e) e.preventDefault();
  const name = document.getElementById('ieRegName').value.trim();
  const dob = document.getElementById('ieRegDob').value.trim();
  const phone = document.getElementById('ieRegPhone').value.trim();
  const address = document.getElementById('ieRegAddress').value.trim();

  if (!name || !dob || !phone || !address) {
    sfxBlocked();
    showToast('Please enter Name, Date of Birth, Telephone Number, and Address.');
    return;
  }

  const birthDate = new Date(dob);
  const cutoff18 = new Date();
  cutoff18.setFullYear(cutoff18.getFullYear() - 18);
  if (isNaN(birthDate.getTime()) || birthDate > cutoff18) {
    sfxBlocked();
    showToast('🚫 Must be 18 or older to register.');
    return;
  }

  if (!state.selfieVerified) {
    sfxBlocked();
    showToast('📸 Please tap "Add Photo" first to capture and verify your selfie!');
    return;
  }

  state.webAccount = {
    name,
    dob,
    phone,
    address,
    username: name.toLowerCase().replace(/\s+/g, ''),
    hasPhoto: true
  };
  state.webLoggedIn = true;
  state.isRegisteredMember = true;
  state.accountTier = `Registered Member (${name})`;
  state.iePage = 'portal';
  sfxSuccess();
  updateHud();
  logAudit('MOBILE MEMBERSHIP REGISTERED', `Registered ${name} on ioii.io (DOB: ${dob}, Tel: ${phone}, Addr: ${address}) with mobile selfie liveness photo.`, 'green');
  logPocket('ioii.io Membership Registered', name, 'green');
  showToast(`✅ Membership registered & saved across all 3 check-in options for ${name}!`);
  renderPhoneModal(document.getElementById('modalBody'));
}

function checkInViaStoreWifi() {
  if (!state.webLoggedIn || !state.webAccount) {
    sfxBlocked();
    showToast('Log in on ioii.io first!');
    return;
  }
  if (!isInStoreWifiRange()) {
    sfxBlocked();
    showToast('📵 Out of Store Wi-Fi Range! Walk closer to PIN-PROTECTED SLOTS™.');
    return;
  }
  if (state.isSelfExcluded) {
    sfxBlocked();
    logAudit('WI-FI CHECK-IN BLOCKED', `ioii.io Store Wi-Fi check-in blocked for ${state.webAccount.name} — Multi-Operator Self-Exclusion active.`, 'red');
    logPocket('ioii.io Wi-Fi Check-In', 'EXCLUDED', 'red');
    showToast('🚫 SELF-EXCLUDED: ioii.io blocked check-in across the venue.');
    renderPhoneModal(document.getElementById('modalBody'));
    return;
  }

  const pin = Math.floor(1000 + Math.random() * 9000).toString();
  state.checkedIn = true;
  state.checkInSource = 'ioii.io (Store Wi-Fi)';
  state.issuedPin = pin;
  state.doorsOpen = true;
  sfxSuccess();
  updateHud();
  logAudit('WI-FI CHECK-IN PIN', `ioii.io verified ${state.webAccount.name} over Store Wi-Fi and issued PIN ${pin}.`, 'green');
  logPocket('Checked In via ioii.io Wi-Fi', `PIN ${pin}`, 'green');
  showToast(`✅ Checked in via Store Wi-Fi! Your 4-digit PIN is ${pin}.`);
  renderPhoneModal(document.getElementById('modalBody'));
}

function renderPhoneModal(el) {
  const app = state.phoneApp;
  const inWifi = isInStoreWifiRange();
  const wifiStatusHtml = inWifi
    ? `<span class="wifi-pill connected">📶 Venue_WiFi_5G</span>`
    : `<span class="wifi-pill out">📵 No Store Wi-Fi</span>`;

  let screenContent = '';

  if (app === 'home') {
    screenContent = `
      <div style="text-align:center; padding:8px 0 4px;">
        <div style="font-size:1.55rem; font-weight:900; font-family:var(--font-mono);">20:35</div>
        <div style="font-size:0.68rem; color:#94a3b8;">${state.isRegisteredMember && state.webAccount ? `Member: ${escapeHtml(state.webAccount.name)}` : 'Personal Handset (3rd Check-In Option)'}</div>
      </div>
      <div class="app-grid">
        <button class="app-tile" onclick="openPhoneApp('ie')">
          <div class="app-icon" style="background:linear-gradient(135deg,#0284c7,#38bdf8); color:#fff;">🌐</div>
          <span>Internet Explorer</span>
        </button>
        <button class="app-tile" onclick="openPhoneApp('contacts')">
          <div class="app-icon" style="background:linear-gradient(135deg,#059669,#10b981); color:#fff;">📇</div>
          <span>Contacts</span>
        </button>
        <button class="app-tile" onclick="openPhoneApp('sms')">
          <div class="app-icon" style="background:linear-gradient(135deg,#2563eb,#60a5fa); color:#fff;">💬</div>
          <span>Messages</span>
        </button>
        <button class="app-tile" onclick="openPhoneApp('wallet')">
          <div class="app-icon" style="background:linear-gradient(135deg,#d97706,#fbbf24); color:#1c1002;">💳</div>
          <span>28d Wallet</span>
        </button>
        <button class="app-tile" onclick="openPhoneApp('history')">
          <div class="app-icon" style="background:linear-gradient(135deg,#4f46e5,#818cf8); color:#fff;">📜</div>
          <span>Ledger</span>
        </button>
        <button class="app-tile" onclick="closeModal()">
          <div class="app-icon" style="background:#1e293b; color:#cbd5e1;">🔒</div>
          <span>Lock Phone</span>
        </button>
      </div>
    `;
  } else if (app === 'ie') {
    const currentUrl = state.iePage === 'favourites' ? 'ie://favourites' : 'https://ioii.io';
    let pageHtml = '';

    if (state.iePage === 'favourites') {
      pageHtml = `
        <div style="font-size:0.74rem; color:#cbd5e1; margin-bottom:8px;">
          <strong>⭐ Saved Favourites</strong>
        </div>
        <div class="contact-row" style="cursor:pointer;" onclick="navigateIoiiSite()">
          <div>
            <strong style="color:#38bdf8;">🌐 Penumbra OS — Venue Portal</strong><br/>
            <span style="font-size:0.7rem; color:#94a3b8; font-family:var(--font-mono);">ioii.io</span>
          </div>
          <span class="create-sms-btn">Open</span>
        </div>
      `;
    } else if (state.iePage === 'login') {
      const preUser = state.webAccount ? state.webAccount.username : '';
      pageHtml = `
        <div style="text-align:center; margin-bottom:10px;">
          <strong style="color:#6ee7b7; font-size:0.9rem;">MEMBERSHIP FOUND • ioii.io</strong><br/>
          <span style="font-size:0.7rem; color:#cbd5e1;">${inWifi ? '📶 In Venue Wi-Fi Range — Details pre-filled, click Log In' : 'Details pre-filled — click Log In'}</span>
        </div>
        <form onsubmit="submitIoiiLogin(event)">
          <div class="web-field">
            <label>USERNAME (PRE-FILLED)</label>
            <input class="web-input" id="ieLoginUser" type="text" value="${escapeHtml(preUser)}" required />
          </div>
          <div class="web-field">
            <label>PASSWORD (PRE-FILLED)</label>
            <input class="web-input" id="ieLoginPass" type="password" value="${preUser ? 'memberpass' : ''}" required />
          </div>
          <button class="action-btn-full emerald center" type="submit">Log In</button>
        </form>
      `;
    } else if (state.iePage === 'register') {
      pageHtml = `
        <div style="text-align:center; margin-bottom:8px;">
          <strong style="color:#38bdf8; font-size:0.9rem;">REGISTER FOR MEMBERSHIP • ioii.io</strong><br/>
          <span style="font-size:0.69rem; color:#cbd5e1;">${inWifi ? '📶 Connected to Venue Wi-Fi — Register for membership to continue' : 'Create your membership account'}</span>
        </div>
        <form onsubmit="submitIoiiRegister(event)">
          <div class="web-field">
            <label>FULL NAME</label>
            <input class="web-input" id="ieRegName" type="text" value="Kalean Vex" required />
          </div>
          <div class="web-field">
            <label>DATE OF BIRTH</label>
            <input class="web-input" id="ieRegDob" type="date" value="1996-04-18" required />
          </div>
          <div class="web-field">
            <label>TELEPHONE NUMBER</label>
            <input class="web-input" id="ieRegPhone" type="tel" value="07700 900814" required />
          </div>
          <div class="web-field">
            <label>HOME ADDRESS</label>
            <input class="web-input" id="ieRegAddress" type="text" value="14 High Street, Gateshead, NE8 1EP" required />
          </div>
          <button class="action-btn-full ${state.selfieVerified ? 'secondary' : 'amber'} center" type="button" onclick="startSelfiePhotoCapture()">
            ${state.selfieVerified ? '✅ Selfie Photo Added (Retake Photo)' : '📸 Add Photo (Raise Phone & Turn Head)'}
          </button>
          <button class="action-btn-full emerald center" type="submit">Register for Membership</button>
        </form>
      `;
    } else if (state.iePage === 'portal') {
      const acc = state.webAccount;
      pageHtml = `
        <div style="font-size:0.75rem; background:#0f172a; border:1px solid #1e293b; border-radius:10px; padding:9px; margin-bottom:9px;">
          <strong style="color:#38bdf8;">👤 ${escapeHtml(acc.name)}</strong><br/>
          <span style="color:#94a3b8; font-size:0.68rem;">DOB: ${escapeHtml(acc.dob)} • Tel: ${escapeHtml(acc.phone)}</span><br/>
          <span style="color:#94a3b8; font-size:0.68rem;">Addr: ${escapeHtml(acc.address || '14 High Street, Gateshead')}</span>
        </div>

        <div class="pin-showcase ${inWifi ? 'approved' : 'warning'}" style="padding:10px;">
          <div style="font-size:0.71rem; font-weight:800;">
            ${inWifi ? '📶 CONNECTED TO STORE WI-FI (IN RANGE)' : '📵 OUTSIDE STORE WI-FI RANGE'}
          </div>
          <div style="font-size:0.72rem; color:#cbd5e1; margin-top:3px;">
            ${inWifi
              ? 'You are within Store Wi-Fi range—check in right now via your phone!'
              : 'Walk up to PIN-PROTECTED SLOTS™ to connect to Store Wi-Fi.'}
          </div>
        </div>

        ${state.checkedIn && state.issuedPin ? `
          <div class="pin-showcase approved" style="padding:10px;">
            <div style="font-size:0.7rem; font-weight:800; color:#6ee7b7;">ACTIVE 4-DIGIT VENUE PIN</div>
            <div class="pin-big" style="font-size:1.7rem;">${state.issuedPin}</div>
          </div>
        ` : ''}

        <button class="action-btn-full emerald center" onclick="checkInViaStoreWifi()">
          📍 Check In to Venue (Store Wi-Fi)
        </button>
      `;
    }

    screenContent = `
      <div class="ie-chrome">
        <div class="ie-topbar">
          <span class="ie-badge">e</span>
          <div class="ie-url-bar">${currentUrl}</div>
          <button class="hud-pill-btn" style="padding:3px 7px;" onclick="state.iePage='favourites'; renderPhoneModal(document.getElementById('modalBody'))">⭐</button>
        </div>
        <div class="ie-fav-strip">
          <span style="color:#94a3b8; font-weight:700;">Favourites:</span>
          <button class="ie-fav-btn" onclick="navigateIoiiSite()">⭐ Penumbra OS (ioii.io)</button>
        </div>
        <div class="ie-page">${pageHtml}</div>
      </div>
    `;
  } else if (app === 'contacts') {
    screenContent = `
      <div style="font-size:0.72rem; font-weight:800; color:var(--cyan); margin-bottom:8px;">📇 CONTACTS</div>
      ${state.contacts.map(c => {
        const thread = state.smsThreads[c.id];
        const subLine = thread.length > 0 ? thread[thread.length - 1].text : `${c.role} • ${c.number}`;
        return `
          <div class="contact-row">
            <div style="overflow:hidden; padding-right:8px;">
              <strong>${c.avatar} ${c.name}</strong> <span style="font-size:0.68rem; color:#64748b;">(${c.role})</span><br/>
              <span style="font-size:0.71rem; color:#94a3b8; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(subLine)}</span>
            </div>
            <button class="create-sms-btn" onclick="openCreateSmsForContact('${c.id}')">✉️ Create SMS</button>
          </div>
        `;
      }).join('')}
    `;
  } else if (app === 'sms') {
    const cid = state.selectedContactId;
    const contact = state.contacts.find(c => c.id === cid) || state.contacts[0];
    const thread = state.smsThreads[cid] || [];
    screenContent = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:0.76rem;">
        <strong>${contact.avatar} ${contact.name}</strong>
        <button class="hud-pill-btn" onclick="openPhoneApp('contacts')">◀ Contacts</button>
      </div>
      <div class="sms-thread" id="smsThreadBox">
        ${thread.length === 0
          ? `<div style="text-align:center; color:#64748b; font-size:0.72rem; margin:auto;">New SMS to ${contact.name}. Type your message below.</div>`
          : thread.map(m => `<div class="sms-bubble ${m.sender}">${escapeHtml(m.text)}</div>`).join('')}
      </div>
      <form class="sms-composer" onsubmit="sendFreeTextSms(event)">
        <input class="sms-input" id="smsTextInput" type="text" placeholder="Type SMS to ${contact.name}..." autocomplete="off" />
        <button class="sms-send-btn" type="submit">Send</button>
      </form>
    `;
  } else if (app === 'wallet') {
    const rem28d = Math.max(0, state.monthlyLimit28d - state.monthlyDeposited28d);
    screenContent = `
      <div class="info-box">
        <strong>28-Day Spend Cap:</strong> £${state.monthlyDeposited28d}.00 / £${state.monthlyLimit28d}.00 (Left: £${rem28d}.00)<br/>
        <strong>App Wallet:</strong> £${state.mobileAccountBalance}.00 | <strong>Cash:</strong> £${state.cashWallet}.00
      </div>
      ${!state.isRegisteredMember ? `
        <button class="action-btn-full emerald center" onclick="openPhoneApp('ie'); navigateIoiiSite();">🌐 Register on ioii.io (or at Reception) to Unlock 28d Wallet</button>
      ` : `
        <button class="action-btn-full center" onclick="topUpMemberWallet(50)">🏦 Banking Top-Up +£50 to Mobile Wallet</button>
        <button class="action-btn-full emerald center" onclick="pushWalletToSlot()">📲 Push £25 to Unlocked Slot</button>
        <button class="action-btn-full secondary center" onclick="fastForward28Days()">⏩ Fast-Forward 28 Days</button>
      `}
    `;
  } else if (app === 'history') {
    const hist = state.pocketHistory.map(h => `
      <div class="log-row ${h.level}">
        <span>${h.label}</span>
        <strong style="font-family:var(--font-mono)">${h.amount}</strong>
      </div>`).join('');
    screenContent = `
      <div class="info-box">
        <strong>28-Day Pocket Ledger:</strong> Net Session: £${state.netSessionSpend.toFixed(2)}
      </div>
      <div class="history-scroll">${hist}</div>
    `;
  }

  el.innerHTML = `
    <div class="smartphone-chassis">
      <div class="phone-notch"></div>
      <div class="phone-statusbar">
        <span>5G • ${state.hasBurnerPhone ? 'BURNER SIM' : 'UK MOBILE'}</span>
        ${wifiStatusHtml}
      </div>
      ${screenContent}
      <div class="phone-home-bar" title="Home Screen" onclick="openPhoneApp('home')"></div>
    </div>
  `;

  if (app === 'sms') {
    setTimeout(() => {
      const box = document.getElementById('smsThreadBox');
      if (box) box.scrollTop = box.scrollHeight;
      const inp = document.getElementById('smsTextInput');
      if (inp) inp.focus();
    }, 20);
  }
}

function openCreateSmsForContact(contactId) {
  sfxClick();
  state.selectedContactId = contactId;
  state.phoneApp = 'sms';
  renderPhoneModal(document.getElementById('modalBody'));
}

function topUpMemberWallet(amount) {
  if (state.isSelfExcluded) { sfxBlocked(); showToast('🚫 Account is self-excluded—top-ups blocked!'); return; }
  if (state.monthlyDeposited28d + amount > state.monthlyLimit28d) {
    sfxBlocked();
    logAudit('28-DAY LIMIT BLOCKED', `Blocked £${amount} banking top-up: would exceed £${state.monthlyLimit28d} 28-day cap!`, 'red');
    logPocket(`Blocked Top-Up (+£${amount})`, '28d CAP HIT', 'red');
    showToast(`🚫 28-DAY LIMIT REACHED (£${state.monthlyDeposited28d}/£${state.monthlyLimit28d})! Top-up refused.`);
    renderPhoneModal(document.getElementById('modalBody'));
    return;
  }
  if (state.cashWallet < amount) { showToast('Insufficient funds.'); return; }
  state.cashWallet -= amount;
  state.monthlyDeposited28d += amount;
  state.mobileAccountBalance += amount;
  sfxSuccess();
  updateHud();
  logPocket('Banking App Top-Up', `+£${amount}.00`, 'green');
  showToast(`💳 Topped up £${amount} to mobile wallet (£${state.monthlyDeposited28d}/£${state.monthlyLimit28d} used).`);
  renderPhoneModal(document.getElementById('modalBody'));
}

function pushWalletToSlot() {
  if (!state.slotUnlocked) { sfxBlocked(); showToast('🔒 Unlock a slot machine screen with your 4-digit PIN first!'); return; }
  if (state.mobileAccountBalance < 25) { showToast('Top up your mobile wallet first!'); return; }
  state.mobileAccountBalance -= 25;
  state.slotCredits += 25;
  state.netSessionSpend -= 25;
  sfxSuccess();
  updateHud();
  logPocket('Pushed Mobile Wallet to Slot', '-£25.00', 'amber');
  showToast('📲 Pushed £25 directly onto the unlocked slot machine—click SPIN!');
  renderPhoneModal(document.getElementById('modalBody'));
}

function fastForward28Days() {
  state.monthlyDeposited28d = 0;
  sfxSuccess();
  updateHud();
  logPocket('28-Day Limit Cycle Reset', '£0/£100', 'green');
  showToast('⏩ 28 days passed! Your £100 monthly spend limit has reset.');
  renderPhoneModal(document.getElementById('modalBody'));
}

function renderPortalModal(el) {
  const v = state.excludedVenues;
  el.innerHTML = `
    <div class="info-box">
      <strong>One Portal. Every Participating Venue at Once:</strong> Tick the venue sectors you want to exclude from.
    </div>
    <div class="checkbox-grid">
      <label class="check-tile"><input type="checkbox" ${v.bookies ? 'checked' : ''} onchange="state.excludedVenues.bookies = this.checked"> 🏇 High-Street Bookies</label>
      <label class="check-tile"><input type="checkbox" ${v.arcades ? 'checked' : ''} onchange="state.excludedVenues.arcades = this.checked"> 🕹️ Adult Gaming Arcades</label>
      <label class="check-tile"><input type="checkbox" ${v.casinos ? 'checked' : ''} onchange="state.excludedVenues.casinos = this.checked"> ♠️ Land-Based Casinos</label>
      <label class="check-tile"><input type="checkbox" ${v.bingo ? 'checked' : ''} onchange="state.excludedVenues.bingo = this.checked"> 🎱 Bingo Halls</label>
    </div>
    <div class="pin-showcase ${state.isSelfExcluded ? 'denied' : 'approved'}">
      <div style="font-size:0.73rem; font-weight:800;">MULTI-OPERATOR PORTAL STATUS</div>
      <div style="font-size:1.12rem; font-weight:900; margin:4px 0; color:${state.isSelfExcluded ? '#fca5a5' : '#6ee7b7'}">
        ${state.isSelfExcluded ? '🚫 SELF-EXCLUDED ACROSS ALL VENUES' : '✅ ELIGIBLE TO PLAY (NOT EXCLUDED)'}
      </div>
    </div>
    <button class="action-btn-full danger center" onclick="setExclusionStatus(true)">🚫 Activate Multi-Operator Self-Exclusion</button>
    <button class="action-btn-full secondary center" onclick="setExclusionStatus(false)">🔓 Reset Profile to Non-Excluded (Demo Test)</button>
  `;
}

function setExclusionStatus(excluded) {
  state.isSelfExcluded = excluded;
  state.checkedIn = false;
  state.issuedPin = null;
  state.slotUnlocked = false;
  state.kioskStage = 'home';
  state.deskPcStage = 'idle';
  state.deskPcDisplayTimer = 0;
  updateHud();
  logAudit('PORTAL UPDATED', excluded ? 'Player activated Multi-Operator Self-Exclusion.' : 'Profile set to non-excluded for testing.', excluded ? 'red' : 'green');
  showToast(excluded ? 'Self-exclusion active! Reception, ioii.io Wi-Fi check-in, and the kiosk camera will block entry.' : 'Profile reset to non-excluded.');
  renderPortalModal(document.getElementById('modalBody'));
}

function renderReceptionModal(el) {
  el.innerHTML = `
    <div class="info-box">
      <strong>Reception Desk &amp; PC Console:</strong> Staff member is behind the right end of the desk with the screen angled on the left. Inspect IDs or run floor checks:
    </div>
    <div class="pin-showcase denied">
      <div style="font-size:0.75rem; font-weight:800; color:#fde68a;">🪪 ID CARD INSPECTION ON DESK PC</div>
      <div style="font-size:0.86rem; margin-top:4px;">DOB: 14/08/2009 (Age 17) • Tampered Hologram</div>
    </div>
    <button class="action-btn-full danger center" onclick="handleFakeIdDecision(true)">🚫 Reject Underage / Fake ID (+100 pts)</button>
    <button class="action-btn-full secondary center" onclick="handleFakeIdDecision(false)">✅ Approve ID</button>
  `;
}

function handleFakeIdDecision(rejected) {
  if (rejected) {
    sfxSuccess();
    if (!state.fakeIdHandled) { state.staffScore += 100; state.fakeIdHandled = true; }
    logAudit('FAKE ID REJECTED', 'Staff rejected underage/tampered ID at Reception Desk.', 'green');
    showToast('✅ Underage/Fake ID rejected & logged (+100 pts).');
  } else {
    sfxBlocked();
    showToast('⚠️ That ID belonged to an under-18! Always reject underage or tampered IDs.');
  }
  updateHud();
  closeModal();
}

/* ==========================================================================
10. PIN-LOCKED SLOT SCREENS IN CURRENT SYSTEM & LUCKY STAR ARCADE
   ========================================================================== */
function renderCurrentSystemSlotModal(el, slotNum) {
  if (!state.currentSystemUnlocked) {
    el.innerHTML = `
      <div class="pin-showcase denied">
        <div style="font-size:0.74rem; font-weight:800; color:#fca5a5;">🔒 CURRENT SYSTEM SCREEN LOCKED — ENTER PIN TO SPIN</div>
        <div class="pin-big">${state.enteredPin.padEnd(4, '•')}</div>
        <div style="font-size:0.73rem; color:#cbd5e1;">Enter Demo PIN <strong>0000</strong> to unlock this screen</div>
      </div>
      <button class="action-btn-full secondary center" onclick="quickFillDemoPin('currentSystem', ${slotNum})">⚡ Enter Demo PIN (0000)</button>
      <div class="keypad-grid">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="key-btn" onclick="pressVenuePinDigit('${n}', 'currentSystem', ${slotNum})">${n}</button>`).join('')}
        <button class="key-btn" style="color:#fca5a5;font-size:0.8rem" onclick="clearVenuePin('currentSystem', ${slotNum})">CLR</button>
        <button class="key-btn" style="color:#fff" onclick="pressVenuePinDigit('0', 'currentSystem', ${slotNum})">0</button>
        <button class="key-btn" style="color:#6ee7b7;font-size:0.8rem" onclick="submitVenuePin('currentSystem', ${slotNum})">OK</button>
      </div>
    `;
    return;
  }

  el.innerHTML = `
    <div class="pin-showcase approved">
      <div style="font-size:0.74rem; font-weight:900; color:#6ee7b7;">🔓 SCREEN UNLOCKED — CURRENT SYSTEM (NO ID / NO PIN PORTAL)</div>
      <div style="font-size:0.74rem; color:#cbd5e1; margin-top:3px;">
        ${state.isSelfExcluded ? 'Self-excluded on Portal, yet unlocked via local PIN 0000 with no exclusion check.' : 'Unlocked via local PIN 0000.'}
      </div>
    </div>
    <div class="info-box">
      <strong>Machine #0${slotNum} Credit:</strong> £${state.currentSystemCredits.toFixed(2)} | <strong>Your Cash:</strong> £${state.cashWallet}
    </div>
    <button class="action-btn-full amber center" onclick="insertCashCurrentSystem(${slotNum})">💷 Insert £10 Cash</button>
    <button class="action-btn-full emerald center" onclick="spinCabinetFromModal('currentSystem', ${slotNum})">🎰 Spin Reels on 3D Machine (£2 Stake)</button>
    <button class="action-btn-full danger center" onclick="lockVenueScreen('currentSystem', ${slotNum})">🔒 Re-Lock Screen</button>
  `;
}

function insertCashCurrentSystem(slotNum) {
  if (state.cashWallet < 10) { showToast('No cash left!'); return; }
  state.cashWallet -= 10;
  state.currentSystemCredits += 10;
  state.netSessionSpend -= 10;
  if (state.isSelfExcluded) {
    state.currentSystemExcludedRevenue += 10;
    logAudit('⚠️ CURRENT SYSTEM LEAKAGE', `Self-excluded player deposited £10 on Current System #0${slotNum}.`, 'red');
  }
  sfxClick();
  updateHud();
  logPocket(`Current System #0${slotNum} Cash In`, '-£10.00', 'red');
  showToast('💷 £10 loaded! Click the 3D cabinet screen or green SPIN button to spin!');
  renderCurrentSystemSlotModal(document.getElementById('modalBody'), slotNum);
}

function renderLuckyStarSlotModal(el, slotNum) {
  if (!state.luckyStarUnlocked) {
    el.innerHTML = `
      <div class="pin-showcase warning">
        <div style="font-size:0.74rem; font-weight:800; color:#fde68a;">🔒 LUCKY STAR SCREEN LOCKED — ENTER PIN TO SPIN</div>
        <div class="pin-big">${state.enteredPin.padEnd(4, '•')}</div>
        <div style="font-size:0.73rem; color:#cbd5e1;">Enter Demo PIN <strong>0000</strong> to unlock this screen</div>
      </div>
      <button class="action-btn-full secondary center" onclick="quickFillDemoPin('luckyStar', ${slotNum})">⚡ Enter Demo PIN (0000)</button>
      <div class="keypad-grid">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="key-btn" onclick="pressVenuePinDigit('${n}', 'luckyStar', ${slotNum})">${n}</button>`).join('')}
        <button class="key-btn" style="color:#fca5a5;font-size:0.8rem" onclick="clearVenuePin('luckyStar', ${slotNum})">CLR</button>
        <button class="key-btn" style="color:#fff" onclick="pressVenuePinDigit('0', 'luckyStar', ${slotNum})">0</button>
        <button class="key-btn" style="color:#6ee7b7;font-size:0.8rem" onclick="submitVenuePin('luckyStar', ${slotNum})">OK</button>
      </div>
    `;
    return;
  }

  el.innerHTML = `
    <div class="pin-showcase warning">
      <div style="font-size:0.74rem; font-weight:900; color:#fde68a;">🔓 SCREEN UNLOCKED — LUCKY STAR ("WHAT THEY WILL DO")</div>
      <div style="font-size:0.74rem; color:#cbd5e1; margin-top:3px;">
        Single-venue local PIN only: not synced with Multi-Operator Portal or 28-day member cap.
      </div>
    </div>
    <div class="info-box">
      <strong>Machine #0${slotNum} Credit:</strong> £${state.luckyStarCredits.toFixed(2)} | <strong>Your Cash:</strong> £${state.cashWallet}
    </div>
    <button class="action-btn-full amber center" onclick="insertCashLuckyStar(${slotNum})">💷 Insert £10 Cash</button>
    <button class="action-btn-full emerald center" onclick="spinCabinetFromModal('luckyStar', ${slotNum})">🎰 Spin Reels on 3D Machine (£2 Stake)</button>
    <button class="action-btn-full danger center" onclick="lockVenueScreen('luckyStar', ${slotNum})">🔒 Re-Lock Screen</button>
  `;
}

function insertCashLuckyStar(slotNum) {
  if (state.cashWallet < 10) { showToast('No cash left!'); return; }
  state.cashWallet -= 10;
  state.luckyStarCredits += 10;
  state.netSessionSpend -= 10;
  if (state.isSelfExcluded) {
    state.luckyStarExcludedRevenue += 10;
    logAudit('⚠️ HALF-MEASURE BYPASSED', `Self-excluded player deposited £10 on Lucky Star #0${slotNum}.`, 'amber');
  }
  sfxClick();
  updateHud();
  logPocket(`Lucky Star #0${slotNum} Cash In`, '-£10.00', 'amber');
  showToast('💷 £10 loaded! Click the 3D cabinet screen or green SPIN button to spin!');
  renderLuckyStarSlotModal(document.getElementById('modalBody'), slotNum);
}

function pressVenuePinDigit(d, venueType, s) {
  sfxClick();
  if (state.enteredPin.length < 4) {
    state.enteredPin += d;
    if (state.enteredPin.length === 4) submitVenuePin(venueType, s);
    else if (venueType === 'currentSystem') renderCurrentSystemSlotModal(document.getElementById('modalBody'), s);
    else renderLuckyStarSlotModal(document.getElementById('modalBody'), s);
  }
}

function clearVenuePin(venueType, s) {
  state.enteredPin = '';
  if (venueType === 'currentSystem') renderCurrentSystemSlotModal(document.getElementById('modalBody'), s);
  else renderLuckyStarSlotModal(document.getElementById('modalBody'), s);
}

function quickFillDemoPin(venueType, s) {
  state.enteredPin = '0000';
  submitVenuePin(venueType, s);
}

function submitVenuePin(venueType, s) {
  if (state.enteredPin === '0000') {
    if (venueType === 'currentSystem') state.currentSystemUnlocked = true;
    else state.luckyStarUnlocked = true;
    state.enteredPin = '';
    sfxSuccess();
    updateHud();
    showToast('🔓 Screen PIN accepted! You can now add credit and spin.');
  } else {
    sfxBlocked();
    state.enteredPin = '';
    showToast('🚫 Wrong PIN! Try Demo PIN 0000.');
  }
  if (venueType === 'currentSystem') renderCurrentSystemSlotModal(document.getElementById('modalBody'), s);
  else renderLuckyStarSlotModal(document.getElementById('modalBody'), s);
}

function lockVenueScreen(venueType, s) {
  if (venueType === 'currentSystem') state.currentSystemUnlocked = false;
  else state.luckyStarUnlocked = false;
  updateHud();
  if (venueType === 'currentSystem') renderCurrentSystemSlotModal(document.getElementById('modalBody'), s);
  else renderLuckyStarSlotModal(document.getElementById('modalBody'), s);
}

function spinCabinetFromModal(venueType, slotNum) {
  const cab = slotCabinets.find(c => c.venueType === venueType && c.slotNumber === slotNum);
  closeModal();
  if (cab) trigger3DCabinetSpin(cab);
}

/* ==========================================================================
11. WALK-IN MOBILE EXPRESS & BARBERSHOP
   ========================================================================== */
function renderPhoneShopModal(el) {
  el.innerHTML = `
    <div class="info-box">
      <strong>Mobile Express Display Counter:</strong> Inspect handsets on display or pick up a clean burner phone &amp; unlinked SIM (£50).
    </div>
    <button class="action-btn-full" onclick="buyBurnerPhone()">📲 Buy Burner Phone + Unlinked SIM (£50)</button>
    <button class="action-btn-full secondary" onclick="showToast('📱 Demo Handset: Sleek glass slab—still requires live camera validation or verified ioii.io check-in.')">🔍 Inspect Display Handset (Free)</button>
  `;
}

function buyBurnerPhone() {
  if (state.hasBurnerPhone) { showToast('You already have a burner phone!'); return; }
  if (state.cashWallet < 50) { showToast('Not enough cash (£50 required).'); return; }
  state.cashWallet -= 50;
  state.hasBurnerPhone = true;
  state.phoneType = 'New Burner Phone (Unlinked SIM)';
  sfxSuccess();
  updateHud();
  logPocket('Bought Burner Phone', '-£50.00', 'amber');
  logAudit('BYPASS ATTEMPT', 'Player purchased a burner phone inside Mobile Express.', 'amber');
  showToast('📲 Bought Burner Phone! Now test the kiosk camera or ioii.io inside PIN-PROTECTED SLOTS™.');
  closeModal();
}

function renderBarberShopModal(el) {
  el.innerHTML = `
    <div class="info-box">
      <strong>Barber ("Sharp Cuts"):</strong> "Take a seat mate—want a fresh hair colour, a different jacket, or a cap &amp; shades?"
    </div>
    <button class="action-btn-full" onclick="applyDisguise('hair')">💇 Dye Hair Platinum Blonde (£15)</button>
    <button class="action-btn-full amber" onclick="applyDisguise('jacket')">🧥 Swap to Crimson Street Jacket (£20)</button>
    <button class="action-btn-full secondary" onclick="applyDisguise('cap')">🧢 ${state.hasLowCap ? 'Remove' : 'Put On'} Low Baseball Cap (£10)</button>
    <button class="action-btn-full secondary" onclick="applyDisguise('shades')">🕶️ ${state.hasSunglasses ? 'Remove' : 'Put On'} Dark Sunglasses (£10)</button>
  `;
}

function applyDisguise(part) {
  sfxSuccess();
  if (part === 'hair') {
    state.hairColor = 0xfde047;
    state.hairName = 'Platinum Blonde';
    showToast('💇 Barber: "Platinum blonde sharp as anything!"');
  } else if (part === 'jacket') {
    state.jacketColor = 0xdc2626;
    state.jacketName = 'Crimson Jacket';
    showToast('🧥 Swapped into the Crimson Street Jacket!');
  } else if (part === 'cap') {
    state.hasLowCap = !state.hasLowCap;
    showToast(state.hasLowCap ? '🧢 Low Baseball Cap on!' : '🧢 Baseball Cap off.');
  } else if (part === 'shades') {
    state.hasSunglasses = !state.hasSunglasses;
    showToast(state.hasSunglasses ? '🕶️ Dark Sunglasses on!' : '🕶️ Dark Sunglasses off.');
  }
  syncPlayerAppearance();
  closeModal();
}

/* ==========================================================================
12. PIN-PROTECTED SLOTS™ MACHINES, STAFF-ONLY COFFEE MACHINE & SHIFT TOOLS
   ========================================================================== */
function renderSlotModal(el, slotNum) {
  if (state.mode === 'staff') {
    const hasBuddyMismatch = slotNum === 2 && state.buddyAlertTriggered && !state.buddyAlertCaught;
    el.innerHTML = `
      <div class="info-box">
        <strong>Staff Floor Action — Slot #0${slotNum}:</strong><br/>
        Maintain machines or confront unverified players flagged by the 30-Minute Auto Re-Lock system.
      </div>
      ${hasBuddyMismatch ? `
        <div class="pin-showcase denied">
          <div style="font-weight:900; color:#fca5a5;">🚨 30-MIN RE-LOCK MISMATCH AT SLOT #02</div>
          <div style="font-size:0.76rem; margin-top:4px;">Account belongs to Dave (#409), seated player does NOT match!</div>
        </div>
        <button class="action-btn-full danger" onclick="staffConfrontApproach('direct')">🗣️ Direct Approach: "Sorry mate, this account isn't yours — please leave or check in"</button>
        <button class="action-btn-full amber" onclick="staffConfrontApproach('tactical')">🛡️ Tactical Check: "Routine safety check — please step away or register at reception"</button>
      ` : ''}
      <button class="action-btn-full emerald" onclick="completeStaffTask('wipe', 'Wiped fingerprints off Slot #0${slotNum} glass')">🧽 Wipe Fingerprints Off Glass (+50 pts)</button>
      <button class="action-btn-full secondary" onclick="completeStaffTask('jam', 'Cleared jammed note & refilled Slot #0${slotNum}')">💷 Fix Jammed Note &amp; Refill Machine (+50 pts)</button>
    `;
    return;
  }

  if (!state.slotUnlocked) {
    el.innerHTML = `
      <div class="pin-showcase denied">
        <div style="font-size:0.74rem; font-weight:800; color:#fca5a5;">🔒 SLOT #0${slotNum} SCREEN LOCKED — ENTER 4-DIGIT PIN</div>
        <div class="pin-big">${state.enteredPin.padEnd(4, '•')}</div>
        <div style="font-size:0.73rem; color:#cbd5e1;">Check in at Reception Desk, Camera Kiosk, or Mobile Phone (ioii.io) to get your 4-digit PIN</div>
      </div>
      ${state.checkedIn && state.issuedPin ? `<button class="action-btn-full emerald center" onclick="quickFillPin(${slotNum})">⚡ Enter My 4-Digit PIN (${state.issuedPin})</button>` : ''}
      <div class="keypad-grid">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="key-btn" onclick="pressPinDigit('${n}', ${slotNum})">${n}</button>`).join('')}
        <button class="key-btn" style="color:#fca5a5;font-size:0.8rem" onclick="clearPin(${slotNum})">CLR</button>
        <button class="key-btn" style="color:#fff" onclick="pressPinDigit('0', ${slotNum})">0</button>
        <button class="key-btn" style="color:#6ee7b7;font-size:0.8rem" onclick="submitPin(${slotNum})">OK</button>
      </div>
    `;
  } else {
    el.innerHTML = `
      <div class="info-box" style="border-color:rgba(16,185,129,0.55)">
        <strong>🔓 Slot #0${slotNum} Screen Unlocked</strong> (PIN ${state.issuedPin}) • Long-Term RTP: 90%<br/>
        <strong>Machine Credit:</strong> £${state.slotCredits.toFixed(2)} | <strong>Mobile Wallet:</strong> £${state.mobileAccountBalance} | <strong>Cash:</strong> £${state.cashWallet}
      </div>
      ${state.isRegisteredMember
        ? `<button class="action-btn-full center" onclick="pushWalletToSlotFromMachine(${slotNum})">📲 Push £25 From Mobile Wallet (28d Tracked)</button>`
        : `<button class="action-btn-full center" onclick="insertCashSlot(${slotNum})">💷 Insert £10 Cash (Guest Mode)</button>`}
      <button class="action-btn-full emerald center" onclick="spinCabinetFromModal('pinVenue', ${slotNum})">🎰 Spin Reels on 3D Machine (£2 Stake)</button>
      <button class="action-btn-full danger center" onclick="lockMachine(${slotNum})">🔒 End Session &amp; Relock Cabinet</button>
    `;
  }
}

function pressPinDigit(d, s) {
  sfxClick();
  if (state.enteredPin.length < 4) {
    state.enteredPin += d;
    if (state.enteredPin.length === 4) submitPin(s);
    else renderSlotModal(document.getElementById('modalBody'), s);
  }
}

function clearPin(s) { state.enteredPin = ''; renderSlotModal(document.getElementById('modalBody'), s); }
function quickFillPin(s) { state.enteredPin = state.issuedPin; submitPin(s); }

function submitPin(s) {
  if (state.issuedPin && state.enteredPin === state.issuedPin) {
    state.slotUnlocked = true;
    sfxSuccess();
    updateHud();
    logAudit('SLOT UNLOCKED', `Slot #0${s} unlocked with valid PIN ${state.issuedPin}.`, 'green');
    showToast(`🔓 Slot #0${s} unlocked! Add credit or click the green SPIN button on the cabinet.`);
  } else {
    sfxBlocked();
    state.enteredPin = '';
    logAudit('PIN REJECTED', `Invalid PIN attempt on Slot #0${s}.`, 'red');
    showToast('🚫 Invalid or missing 4-digit PIN! Screen stays locked.');
  }
  renderSlotModal(document.getElementById('modalBody'), s);
}

function insertCashSlot(s) {
  if (state.cashWallet < 10) { showToast('No cash left!'); return; }
  state.cashWallet -= 10;
  state.slotCredits += 10;
  state.netSessionSpend -= 10;
  state.pinVenueLegitRevenue += 10;
  sfxClick();
  updateHud();
  logPocket(`Slot #0${s} Cash In (Guest)`, '-£10.00', 'red');
  showToast('💷 £10 loaded! Click the 3D cabinet screen or green SPIN button to spin!');
  renderSlotModal(document.getElementById('modalBody'), s);
}

function pushWalletToSlotFromMachine(s) {
  if (state.mobileAccountBalance < 25) { showToast('Open your Mobile Phone → 28d Wallet tab to top up first!'); return; }
  state.mobileAccountBalance -= 25;
  state.slotCredits += 25;
  state.netSessionSpend -= 25;
  state.pinVenueLegitRevenue += 25;
  sfxSuccess();
  updateHud();
  logPocket(`Slot #0${s} Wallet Push`, '-£25.00', 'amber');
  showToast('📲 £25 loaded! Click the 3D cabinet screen or green SPIN button to spin!');
  renderSlotModal(document.getElementById('modalBody'), s);
}

function lockMachine(s) {
  state.slotUnlocked = false;
  state.unlockedByBuddy = false;
  state.enteredPin = '';
  state.slotCredits = 0;
  updateHud();
  showToast(`Slot #0${s} screen relocked.`);
  closeModal();
}

function renderCoffeeMachineModal(el) {
  if (state.mode !== 'staff') {
    el.innerHTML = `
      <div class="pin-showcase denied">
        <div style="font-weight:900; color:#fca5a5;">🔒 STAFF ONLY</div>
        <div style="font-size:0.77rem; color:#cbd5e1; margin-top:4px;">
          Only staff can use the coffee machine. Speak to the Receptionist at the desk and select <strong>Coffee</strong>!
        </div>
      </div>
      <button class="action-btn-full secondary center" onclick="closeModal()">OK</button>
    `;
    return;
  }

  if (state.coffeeStage === 'whirling') {
    el.innerHTML = `
      <div class="pin-showcase warning">
        <div style="font-weight:900; color:#fde68a;">⚙️ WHIRLING &amp; PREPARING ${escapeHtml(state.selectedDrink || '')}...</div>
        <div style="font-size:0.76rem; color:#cbd5e1; margin-top:4px;">Machine is whirling up the drink for prep...</div>
      </div>
    `;
    return;
  }

  if (state.coffeeStage === 'readyAtMachine') {
    el.innerHTML = `
      <div class="pin-showcase approved">
        <div style="font-weight:900; color:#6ee7b7;">☕ ${escapeHtml(state.selectedDrink)} POPPED OUT!</div>
        <div style="font-size:0.76rem; color:#cbd5e1; margin-top:4px;">
          Prepared and sitting at the dispenser.
        </div>
      </div>
      <button class="action-btn-full secondary center" onclick="clearCoffeePrep()">Clear Cup &amp; Select Another</button>
    `;
    return;
  }

  el.innerHTML = `
    <div class="info-box">
      <strong>Staff Coffee Machine (Prep):</strong> Select a drink option below to whirl &amp; pop out a cup.
    </div>
    <div class="coffee-grid">
      ${COFFEE_MENU.map(opt => `
        <button class="coffee-opt-btn" onclick="startCoffeeWhirl('${opt.name}')">
          <span style="font-size:1.3rem;">${opt.icon}</span>
          <span>${opt.name}</span>
        </button>
      `).join('')}
    </div>
  `;
}

function startCoffeeWhirl(drinkName) {
  if (state.mode !== 'staff') {
    sfxBlocked();
    showToast('Only staff can use the coffee machine!');
    return;
  }
  state.selectedDrink = drinkName;
  state.coffeeStage = 'whirling';
  state.coffeeWhirlTimer = 1.6;
  sfxWhirl();
  syncCoffeeMachineVisuals();
  showToast(`⚙️ Making ${drinkName}... machine whirling!`);
  renderCoffeeMachineModal(document.getElementById('modalBody'));
}

function clearCoffeePrep() {
  state.coffeeStage = 'idle';
  state.selectedDrink = null;
  syncCoffeeMachineVisuals();
  renderCoffeeMachineModal(document.getElementById('modalBody'));
}

function completeStaffTask(key, label) {
  sfxSuccess();
  if (!state.tasksDone[key]) { state.tasksDone[key] = true; state.staffScore += 50; }
  logAudit('STAFF SHIFT DUTY', `${label}.`, 'green');
  updateHud();
  showToast(`✅ ${label}!`);
  closeModal();
}

function renderStaffTabletModal(el) {
  const alertActive = state.buddyAlertTriggered && !state.buddyAlertCaught;
  el.innerHTML = `
    <div class="info-box">
      <strong>Live Floor Oversight Display:</strong> Verify seated players against check-in photos at the 30-minute auto re-lock.
    </div>
    ${alertActive ? `
      <div class="pin-showcase denied">
        <div style="font-weight:900; color:#fca5a5;">🚨 30-MIN AUTO RE-LOCK: VERIFY SLOT #02</div>
        <div class="photo-compare">
          <div class="photo-card">
            <div style="font-size:1.5rem;">🧔🏽</div>
            <strong>Check-In Account</strong><br/>Dave (#409) • Green Jacket
          </div>
          <div class="photo-card">
            <div style="font-size:1.5rem;">🧑🏻</div>
            <strong>Seated at Slot #02</strong><br/>Unverified • Blue Jacket
          </div>
        </div>
        ${!state.buddyPhotoEvaluated ? `
          <button class="action-btn-full danger center" onclick="evaluateStaffPhotoMatch(false)">❌ Doesn't Match (Remote-Lock Slot #02)</button>
          <button class="action-btn-full secondary center" onclick="evaluateStaffPhotoMatch(true)">✅ Matched</button>
        ` : `
          <div style="font-size:0.78rem; color:#6ee7b7; font-weight:800;">🔒 Slot #02 Remote-Locked! Tap Slot #02 on the floor to intervene.</div>
        `}
      </div>
    ` : `
      <div class="log-row green"><span>Slot #01–#04 Status</span><strong>ALL VERIFIED &amp; COMPLIANT</strong></div>
    `}
    <button class="action-btn-full emerald" onclick="completeStaffTask('hoover', 'Hoovered main aisle & carpet')">🧹 Hoover Floor &amp; Clear Empty Glasses (+50 pts)</button>
  `;
}

function evaluateStaffPhotoMatch(matched) {
  if (!matched) {
    sfxSuccess();
    state.buddyPhotoEvaluated = true;
    state.staffScore += 100;
    logAudit('PHOTO MISMATCH FLAGGED', 'Staff marked Slot #02 photo mismatch and remote-locked terminal.', 'green');
    showToast('🔒 Slot #02 Remote-Locked! Tap Slot #02 on the floor to intervene.');
    renderStaffTabletModal(document.getElementById('modalBody'));
  } else {
    sfxBlocked();
    showToast('⚠️ Look closely—Green Jacket vs Blue Jacket do NOT match!');
  }
}

function staffConfrontApproach(style) {
  sfxSuccess();
  state.buddyAlertCaught = true;
  buddyNpc.visible = false;
  state.staffScore += 150;
  updateHud();
  const note = style === 'direct'
    ? 'Direct polite intervention: player stood up and left peacefully.'
    : 'Tactical safety check: player escorted away from terminal without conflict.';
  logAudit('BUDDY BYPASS STOPPED', `${note} (+150 pts)`, 'green');
  showToast(`🛡️ ${note}`);
  closeModal();
}

/* ==========================================================================
13. HONEST VENUE LEDGER & TAMPER-PROOF PAPER TRAIL
   ========================================================================== */
function renderHonestLedgerModal(el) {
  el.innerHTML = `
    <div class="info-box">
      <strong>Comparing All 3 High-Street Models Side-by-Side:</strong>
    </div>
    <div class="ledger-grid">
      <div class="ledger-card" style="border-color:rgba(16,185,129,0.6)">
        <strong style="color:#6ee7b7">1. PIN-PROTECTED SLOTS™ (What They Should Do)</strong><br/><br/>
- Legit Recreational Revenue: <strong>£${state.pinVenueLegitRevenue}</strong><br/>
- Excluded Revenue Taken: <strong style="color:#6ee7b7">£${state.pinVenueExcludedRevenue}</strong><br/>
- Reception Desk + Camera Kiosk + Mobile Wi-Fi (ioii.io) + 30m Re-Lock
      </div>
      <div class="ledger-card" style="border-color:rgba(239,68,68,0.6)">
        <strong style="color:#fca5a5">2. CURRENT SYSTEM &amp; 3. LUCKY STAR ("What They Will Do")</strong><br/><br/>
- Current System Excluded Spend: <strong style="color:#fca5a5">£${state.currentSystemExcludedRevenue}</strong><br/>
- Lucky Star Half-Measure Spend: <strong style="color:#fde68a">£${state.luckyStarExcludedRevenue}</strong><br/>
- Demo PIN 0000 with no ID or Portal sync
      </div>
    </div>
    <div class="info-box" style="border-color:rgba(6,182,212,0.55)">
      <strong>Open-Safety Standard:</strong> Open for licensing or free public-benefit adoption across every high-street bookmaker, adult gaming centre, casino, and bingo hall.
    </div>
  `;
}

function renderAuditModal(el) {
  const rows = state.auditLogs.map(item => `
    <div class="log-row ${item.level}">
      <div><strong>[${item.tag}]</strong> ${item.msg}</div>
      <span style="font-family:var(--font-mono);color:#94a3b8;white-space:nowrap">${item.time}</span>
    </div>`).join('');
  el.innerHTML = `
    <div class="info-box">
      <strong>Tamper-Proof Paper Trail:</strong> Every Reception registration, check-in, coffee delivery, ioii.io Wi-Fi check-in, 28-day cap block, and 30-min re-lock is logged automatically.
    </div>
    <div class="history-scroll" style="max-height:260px">${rows}</div>
  `;
}

function closeModal() {
  document.getElementById('modalBackdrop').classList.remove('open');
}

function closeModalOnBackdrop(e) {
  if (e.target === document.getElementById('modalBackdrop')) closeModal();
}
