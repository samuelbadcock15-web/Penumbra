/* ==========================================================================
3. THREE.JS 3D HIGH STREET, RECEPTION PC CAMERA SCREEN, HELD PHONE SCREEN,
   KIOSK, SLOTS & COFFEE MACHINE
   ========================================================================== */
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070d1a);
scene.fog = new THREE.FogExp2(0x070d1a, 0.0095);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 190);

function makeBannerTexture(title, subtitle, bg = '#090d16', border = '#fbbf24', titleCol = '#fef08a', subCol = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

  ctx.fillStyle = titleCol;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 112);

  ctx.fillStyle = subCol;
  ctx.font = 'bold 26px monospace';
  ctx.fillText(subtitle, 512, 184);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeScreenTexture(l1, l2, accent = '#06b6d4') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#060c18';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 484, 484);

  ctx.fillStyle = accent;
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(l1, 256, 185);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(l2, 256, 270);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '24px sans-serif';
  ctx.fillText('TAP TO INTERACT', 256, 390);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/* ==========================================================================
   SHARED LIVE FACE MIRROR RENDERER
   ========================================================================== */
function renderLiveFaceMirror(ctx, w, h, opts) {
  const {
    headAngle = 0,
    stage = 'idle',
    flashIntensity = 0,
    headerTitle = 'LIVE CAMERA • FACE VALIDATION',
    subtitleText = '',
    footerText = '',
    pinValue = null,
    bannerHeadline = 'NO MATCH — YOUR 4-DIGIT PIN:'
  } = opts;

  const camGrad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 320);
  camGrad.addColorStop(0, '#132338');
  camGrad.addColorStop(1, '#040914');
  ctx.fillStyle = camGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
  for (let sy = 0; sy < h; sy += 8) {
    ctx.fillRect(0, sy, w, 2);
  }

  const headOffsetX = headAngle * 42;
  const cx = w / 2 + headOffsetX;
  const cy = 232;

  const jHex = '#' + state.jacketColor.toString(16).padStart(6, '0');
  ctx.fillStyle = jHex;
  ctx.beginPath();
  ctx.ellipse(w / 2 + headOffsetX * 0.35, 390, 128, 76, 0, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#e0a96d';
  ctx.fillRect(cx - 22, cy + 56, 44, 38);

  ctx.fillStyle = '#fdba74';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 66, 80, 0, 0, Math.PI * 2);
  ctx.fill();

  const hHex = '#' + state.hairColor.toString(16).padStart(6, '0');
  ctx.fillStyle = hHex;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 46, 70, 46, 0, Math.PI, 0);
  ctx.fill();

  const eyeShift = headAngle * 24;
  if (state.hasSunglasses) {
    ctx.fillStyle = '#050505';
    ctx.fillRect(cx - 50 + eyeShift, cy - 20, 100, 22);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 50 + eyeShift, cy - 20, 100, 22);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - 24 + eyeShift, cy - 10, 6.5, 0, Math.PI * 2);
    ctx.arc(cx + 24 + eyeShift, cy - 10, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx + eyeShift, cy - 2);
  ctx.lineTo(cx + eyeShift * 1.15, cy + 18);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx + eyeShift, cy + 32, 16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  if (state.hasLowCap) {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 52, 74, 40, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - 64 + eyeShift * 0.4, cy - 55, 128, 14);
  }

  const guideColor =
    stage === 'checking' ? '#f59e0b' :
    stage === 'resultPin' || stage === 'memberSaved' || stage === 'done' ? '#10b981' :
    stage === 'denied' ? '#ef4444' : '#38bdf8';

  ctx.strokeStyle = guideColor;
  ctx.lineWidth = 5;
  ctx.setLineDash([14, 9]);
  ctx.beginPath();
  ctx.ellipse(w / 2, 222, 104, 124, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(24, 16, w - 48, 74);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(48, 39, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(headerTitle, 66, 46);

  ctx.textAlign = 'center';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillStyle =
    stage === 'checking' ? '#fde68a' :
    stage === 'resultPin' || stage === 'memberSaved' || stage === 'done' ? '#6ee7b7' :
    stage === 'denied' ? '#fca5a5' : '#38bdf8';
  ctx.fillText(subtitleText, w / 2, 78);

  if ((stage === 'resultPin' || stage === 'memberSaved') && pinValue) {
    ctx.fillStyle = 'rgba(6, 78, 59, 0.96)';
    ctx.fillRect(32, 314, w - 64, 118);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 314, w - 64, 118);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(bannerHeadline, w / 2, 344);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px monospace';
    ctx.fillText(pinValue, w / 2, 392);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(footerText || 'TAKE THIS PIN TO A BACK-WALL SLOT MACHINE', w / 2, 418);
  } else if (stage === 'done') {
    ctx.fillStyle = 'rgba(6, 78, 59, 0.96)';
    ctx.fillRect(32, 340, w - 64, 82);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 340, w - 64, 82);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('✅ SELFIE VERIFIED & ATTACHED', w / 2, 389);
  } else if (stage === 'denied') {
    ctx.fillStyle = 'rgba(127, 29, 29, 0.96)';
    ctx.fillRect(32, 336, w - 64, 88);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 336, w - 64, 88);

    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText('ACCESS DENIED — SELF-EXCLUDED', w / 2, 388);
  } else if (footerText) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(36, 356, w - 72, 66);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(footerText, w / 2, 396);
  }

  if (flashIntensity > 0.02) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flashIntensity * 0.78})`;
    ctx.fillRect(0, 0, w, h);
  }
}

/* ==========================================================================
   RECEPTION DESKTOP PC MONITOR CANVAS
   ========================================================================== */
const recPcCanvas = document.createElement('canvas');
recPcCanvas.width = 512;
recPcCanvas.height = 512;
const recPcCtx = recPcCanvas.getContext('2d');
const recPcTexture = new THREE.CanvasTexture(recPcCanvas);
recPcTexture.needsUpdate = true;

function drawReceptionPcScreen() {
  const ctx = recPcCtx;
  if (state.deskPcStage !== 'idle') {
    const isMemberReg = state.deskPcContext === 'memberReg';
    let sub = isMemberReg ? 'CAPTURING MEMBER PHOTO...' : 'STAFF DESK WEBCAM CAPTURE';
    let foot = 'HOLD STILL — CHECKING DATABASE';
    let headline = isMemberReg ? 'MEMBER SAVED — YOUR 4-DIGIT PIN:' : 'NO MATCH — YOUR 4-DIGIT PIN:';

    if (state.deskPcStage === 'checking') {
      sub = 'CHECKING DATABASE...';
      foot = 'SCANNING SELF-EXCLUSION PORTAL...';
    } else if (state.deskPcStage === 'resultPin' || state.deskPcStage === 'memberSaved') {
      sub = isMemberReg ? `NO MATCH — ${getMemberDisplayName().toUpperCase()} REGISTERED` : 'NO MATCH — GUEST VERIFIED';
      foot = 'TAKE THIS PIN TO A BACK-WALL SLOT MACHINE';
    } else if (state.deskPcStage === 'denied') {
      sub = 'SELF-EXCLUDED MATCH — BLOCKED';
    }

    renderLiveFaceMirror(ctx, 512, 512, {
      headAngle: 0,
      stage: state.deskPcStage,
      flashIntensity: state.deskPcFlashIntensity,
      headerTitle: isMemberReg ? 'RECEPTION PC • MEMBER ENROLMENT' : 'RECEPTION PC • GUEST CAMERA',
      subtitleText: sub,
      footerText: foot,
      pinValue: state.issuedPin,
      bannerHeadline: headline
    });
    recPcTexture.needsUpdate = true;
    return;
  }

  ctx.fillStyle = '#050b16';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 492);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(20, 20, 472, 54);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('RECEPTION PC • REGISTRY & PIN CONSOLE', 32, 54);

  ctx.fillStyle = '#111c33';
  ctx.fillRect(26, 94, 220, 155);
  ctx.fillRect(264, 94, 222, 155);
  ctx.fillRect(26, 268, 460, 175);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 19px monospace';
  ctx.fillText('WI-FI PORTAL: ONLINE', 38, 130);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px monospace';
  ctx.fillText('ioii.io active', 38, 162);
  ctx.fillText('30m auto-relock ON', 38, 192);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 19px monospace';
  ctx.fillText('DESK WEBCAM READY', 276, 130);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px monospace';
  ctx.fillText('Guest & Member photo', 276, 162);
  ctx.fillText(state.isRegisteredMember ? `Member: ${getMemberDisplayName()}` : 'Member DB: Ready', 276, 192);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('LIVE RECEPTION TERMINAL', 38, 304);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px monospace';
  ctx.fillText('> Speak to staff at reception desk', 38, 340);
  ctx.fillText('> Guest Check-In uses desk webcam', 38, 372);
  ctx.fillText('> Register Membership saves to DB', 38, 404);

  recPcTexture.needsUpdate = true;
}

/* ==========================================================================
   HELD 3D SMARTPHONE SCREEN CANVAS
   ========================================================================== */
const handsetCanvas = document.createElement('canvas');
handsetCanvas.width = 384;
handsetCanvas.height = 640;
const handsetCtx = handsetCanvas.getContext('2d');
const handsetTexture = new THREE.CanvasTexture(handsetCanvas);
handsetTexture.needsUpdate = true;

function drawHandsetPhoneScreen() {
  const ctx = handsetCtx;
  const w = handsetCanvas.width;
  const h = handsetCanvas.height;

  if (state.selfieStage !== 'idle') {
    let sub = 'LOOK LEFT  (Press [A] or ◀ Turn)';
    let foot = 'STEP 1/2: TURN HEAD LEFT';
    if (state.selfieStage === 'lookRight') {
      sub = 'TURN RIGHT  (Press [D] or ▶ Turn)';
      foot = 'STEP 2/2: TURN HEAD RIGHT';
    } else if (state.selfieStage === 'checking') {
      sub = 'CHECKING DATABASE...';
      foot = 'VERIFYING SELFIE LIVENESS...';
    } else if (state.selfieStage === 'done') {
      sub = 'SELFIE VERIFIED';
      foot = 'PHOTO ATTACHED TO ioii.io';
    }

    ctx.save();
    ctx.fillStyle = '#040914';
    ctx.fillRect(0, 0, w, h);
    const scale = w / 512;
    const offsetY = (h - 512 * scale) / 2;
    ctx.translate(0, offsetY);
    ctx.scale(scale, scale);

    renderLiveFaceMirror(ctx, 512, 512, {
      headAngle: state.selfieHeadAngle,
      stage: state.selfieStage,
      flashIntensity: state.selfieFlashIntensity,
      headerTitle: 'SELFIE • FACE VALIDATION',
      subtitleText: sub,
      footerText: foot
    });
    ctx.restore();
    handsetTexture.needsUpdate = true;
    return;
  }

  ctx.fillStyle = '#060c18';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PENUMBRA OS', w / 2, h * 0.44);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('ioii.io', w / 2, h * 0.52);
  handsetTexture.needsUpdate = true;
}

// Lighting
scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95));
const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.85);
sunLight.position.set(18, 34, 24);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -45;
sunLight.shadow.camera.right = 45;
sunLight.shadow.camera.top = 45;
sunLight.shadow.camera.bottom = -45;
scene.add(sunLight);

const interiorWarm = new THREE.PointLight(0xfbbf24, 1.8, 28);
interiorWarm.position.set(0, 6.5, -8);
scene.add(interiorWarm);

const interiorCool = new THREE.PointLight(0x38bdf8, 1.8, 34);
interiorCool.position.set(0, 6.5, -22);
scene.add(interiorCool);

const southInteriorLightL = new THREE.PointLight(0xe2e8f0, 1.8, 34);
southInteriorLightL.position.set(-14, 6.2, 26);
scene.add(southInteriorLightL);

const southInteriorLightR = new THREE.PointLight(0xfef3c7, 1.8, 34);
southInteriorLightR.position.set(14, 6.2, 26);
scene.add(southInteriorLightR);

const interactiveMeshes = [];
function registerInteractable(mesh, userData) {
  mesh.userData = userData;
  interactiveMeshes.push(mesh);
}

/* ==========================================================================
   3D KIOSK SCREEN (3 OPTIONS: LOG IN AS MEMBER, LOG IN AS GUEST, REGISTER FIRST)
   ========================================================================== */
const KIOSK_Z = -11.5;
const kioskCanvas = document.createElement('canvas');
kioskCanvas.width = 512;
kioskCanvas.height = 512;
const kioskCtx = kioskCanvas.getContext('2d');
const kioskTexture = new THREE.CanvasTexture(kioskCanvas);
kioskTexture.needsUpdate = true;
let kioskScreenButtons = [];

const kioskFlashLight = new THREE.PointLight(0xffffff, 0, 16);
kioskFlashLight.position.set(-5.2, 3.05, KIOSK_Z + 0.65);
scene.add(kioskFlashLight);
const kioskFlashBulbs = [];

function triggerKioskCameraFlash() {
  state.kioskFlashIntensity = 1.0;
  kioskFlashLight.intensity = 10;
  kioskFlashBulbs.forEach(mat => {
    mat.color.setHex(0xffffff);
  });
  sfxShutter();
  drawKioskCheckInScreen();
}

function addKioskScreenButton(x, y, w, h, label, bg, fg, borderCol, action, fontSize = 22) {
  kioskCtx.fillStyle = bg;
  kioskCtx.fillRect(x, y, w, h);
  kioskCtx.strokeStyle = borderCol;
  kioskCtx.lineWidth = 4;
  kioskCtx.strokeRect(x, y, w, h);

  kioskCtx.fillStyle = fg;
  kioskCtx.font = `bold ${fontSize}px sans-serif`;
  kioskCtx.textAlign = 'center';
  kioskCtx.textBaseline = 'middle';
  kioskCtx.fillText(label, x + w / 2, y + h / 2 + 1);
  kioskCtx.textBaseline = 'alphabetic';

  kioskScreenButtons.push({ x, y, w, h, action });
}

function drawKioskCheckInScreen() {
  kioskScreenButtons = [];
  const w = 512, h = 512;

  if (state.kioskStage === 'needRegister') {
    kioskCtx.fillStyle = '#060c18';
    kioskCtx.fillRect(0, 0, w, h);
    kioskCtx.strokeStyle = '#f59e0b';
    kioskCtx.lineWidth = 12;
    kioskCtx.strokeRect(12, 12, w - 24, h - 24);

    kioskCtx.fillStyle = '#fbbf24';
    kioskCtx.font = 'bold 28px sans-serif';
    kioskCtx.textAlign = 'center';
    kioskCtx.fillText('REGISTER FIRST', w / 2, 82);

    kioskCtx.fillStyle = '#f8fafc';
    kioskCtx.font = 'bold 21px sans-serif';
    kioskCtx.fillText('No member account found yet.', w / 2, 148);

    kioskCtx.fillStyle = '#cbd5e1';
    kioskCtx.font = '19px sans-serif';
    kioskCtx.fillText('Please register first at Reception', w / 2, 198);
    kioskCtx.fillText('or on your Mobile Phone (ioii.io).', w / 2, 230);
    kioskCtx.fillStyle = '#6ee7b7';
    kioskCtx.fillText('Once registered, all 3 check-ins', w / 2, 282);
    kioskCtx.fillText('will remember your membership.', w / 2, 312);

    addKioskScreenButton(
      68, 346, 376, 56,
      'OPEN MOBILE PHONE (ioii.io)',
      '#0f2942',
      '#38bdf8',
      '#06b6d4',
      () => {
        state.kioskStage = 'home';
        drawKioskCheckInScreen();
        openModal('phone');
      },
      19
    );

    addKioskScreenButton(
      146, 422, 220, 48,
      'BACK TO KIOSK',
      '#1e293b',
      '#ffffff',
      '#f59e0b',
      () => {
        state.kioskStage = 'home';
        drawKioskCheckInScreen();
      },
      19
    );

    kioskTexture.needsUpdate = true;
    return;
  }

  if (state.kioskStage !== 'home') {
    let sub = 'LOOK LEFT  (Press [A] or ◀ Turn)';
    let foot = 'STEP 1/2: TURN HEAD LEFT';
    if (state.kioskStage === 'lookRight') {
      sub = 'TURN TO THE RIGHT  (Press [D] or ▶ Turn)';
      foot = 'STEP 2/2: TURN HEAD RIGHT';
    } else if (state.kioskStage === 'checking') {
      sub = 'CHECKING DATABASE...';
      foot = 'SCANNING SELF-EXCLUSION PORTAL...';
    } else if (state.kioskStage === 'resultPin') {
      sub = state.kioskTierChoice === 'member'
        ? `NO MATCH — ${getMemberDisplayName().toUpperCase()} VERIFIED`
        : 'NO MATCH — VERIFIED CLEAR';
      foot = 'TAKE THIS PIN TO A BACK-WALL SLOT MACHINE';
    } else if (state.kioskStage === 'denied') {
      sub = 'SELF-EXCLUDED MATCH — BLOCKED';
    }

    renderLiveFaceMirror(kioskCtx, w, h, {
      headAngle: state.kioskHeadAngle,
      stage: state.kioskStage,
      flashIntensity: state.kioskFlashIntensity,
      headerTitle: 'LIVE CAMERA • FACE VALIDATION',
      subtitleText: sub,
      footerText: foot,
      pinValue: state.issuedPin
    });

    if (state.kioskStage === 'denied') {
      addKioskScreenButton(146, 444, 220, 38, 'BACK', '#1e293b', '#ffffff', '#ef4444', () => {
        state.kioskStage = 'home';
        drawKioskCheckInScreen();
      });
    }

    kioskTexture.needsUpdate = true;
    return;
  }

  // 3 OPTIONS ON KIOSK HOME SCREEN
  kioskCtx.fillStyle = '#060c18';
  kioskCtx.fillRect(0, 0, w, h);
  kioskCtx.strokeStyle = '#06b6d4';
  kioskCtx.lineWidth = 12;
  kioskCtx.strokeRect(12, 12, w - 24, h - 24);

  kioskCtx.fillStyle = '#38bdf8';
  kioskCtx.font = 'bold 28px sans-serif';
  kioskCtx.textAlign = 'center';
  kioskCtx.fillText('SELF-SERVICE CHECK-IN', w / 2, 62);

  kioskCtx.fillStyle = state.isRegisteredMember ? '#6ee7b7' : '#94a3b8';
  kioskCtx.font = 'bold 17px monospace';
  kioskCtx.fillText(
    state.isRegisteredMember ? `MEMBER ON FILE: ${getMemberDisplayName().toUpperCase()}` : 'CHOOSE AN OPTION BELOW',
    w / 2,
    96
  );

  addKioskScreenButton(
    52, 122, 408, 92,
    'LOG IN AS MEMBER',
    '#0f2942',
    '#38bdf8',
    '#06b6d4',
    () => {
      if (!state.isRegisteredMember || !state.webAccount) {
        sfxBlocked();
        state.kioskStage = 'needRegister';
        drawKioskCheckInScreen();
        showToast('⚠️ Register first before logging in as a member!');
        return;
      }
      beginKioskFaceScan('member');
    },
    22
  );

  addKioskScreenButton(
    52, 232, 408, 92,
    'LOG IN AS GUEST',
    '#064e3b',
    '#6ee7b7',
    '#10b981',
    () => beginKioskFaceScan('guest'),
    22
  );

  addKioskScreenButton(
    52, 342, 408, 92,
    state.isRegisteredMember ? 'REGISTERED (MEMBER SAVED)' : 'REGISTER FIRST',
    '#451a03',
    '#fde68a',
    '#f59e0b',
    () => {
      sfxClick();
      if (state.isRegisteredMember && state.webAccount) {
        showToast(`✅ Already registered as ${state.webAccount.name} — remembered across all 3 check-ins!`);
        return;
      }
      state.kioskStage = 'needRegister';
      drawKioskCheckInScreen();
      showToast('📝 Register first at Reception or on your Mobile Phone (ioii.io).');
    },
    22
  );

  kioskTexture.needsUpdate = true;
}

function beginKioskFaceScan(tier) {
  state.kioskTierChoice = tier;
  state.kioskHeadAngle = 0;
  state.kioskStage = 'lookLeft';
  triggerKioskCameraFlash();
  showToast('📸 Kiosk Camera On: Look Left (press A or ◀ Turn)!');
}

function advanceKioskFaceCheck(dt) {
  if (state.kioskFlashIntensity > 0) {
    state.kioskFlashIntensity = Math.max(0, state.kioskFlashIntensity - dt * 3.2);
    kioskFlashLight.intensity = state.kioskFlashIntensity * 10;
    if (state.kioskFlashIntensity <= 0.05) {
      kioskFlashBulbs.forEach(mat => mat.color.setHex(0x38bdf8));
    }
    drawKioskCheckInScreen();
  }

  if (state.selfieStage !== 'idle') return;

  if (state.kioskStage === 'lookLeft') {
    if (input.turnLeft) {
      state.kioskHeadAngle = -1;
      state.kioskStage = 'lookRight';
      triggerKioskCameraFlash();
      showToast('📸 Left captured! Now Turn to the Right (press D or ▶ Turn)!');
    }
  } else if (state.kioskStage === 'lookRight') {
    if (input.turnRight) {
      state.kioskHeadAngle = 1;
      state.kioskStage = 'checking';
      state.kioskCheckTimer = 1.25;
      triggerKioskCameraFlash();
      showToast('🔍 Checking face against Self-Exclusion Registry...');
    }
  } else if (state.kioskStage === 'checking') {
    state.kioskHeadAngle = 0;
    state.kioskCheckTimer -= dt;
    drawKioskCheckInScreen();
    if (state.kioskCheckTimer <= 0) {
      finalizeKioskFaceValidation();
    }
  }
}

function finalizeKioskFaceValidation() {
  if (state.isSelfExcluded) {
    state.kioskStage = 'denied';
    sfxBlocked();
    triggerKioskCameraFlash();
    logAudit('KIOSK CAMERA MATCH', 'Live face scan matched Self-Excluded Portal record—entry denied.', 'red');
    logPocket('Kiosk Camera Match', 'EXCLUDED', 'red');
    showToast('🚫 SELF-EXCLUDED MATCH! Entry denied.');
    drawKioskCheckInScreen();
    return;
  }

  const pin = Math.floor(1000 + Math.random() * 9000).toString();
  state.checkedIn = true;
  state.checkInSource = state.kioskTierChoice === 'member'
    ? `Self-Service Camera Kiosk (Member: ${getMemberDisplayName()})`
    : 'Self-Service Camera Kiosk (Guest)';
  state.issuedPin = pin;
  state.doorsOpen = true;
  state.kioskStage = 'resultPin';
  sfxSuccess();
  triggerKioskCameraFlash();
  updateHud();
  logAudit(
    'NO MATCH — PIN ISSUED',
    `Kiosk face check returned NO MATCH. Issued 4-digit PIN ${pin} (${state.kioskTierChoice === 'member' ? `Member: ${getMemberDisplayName()}` : 'Guest'}).`,
    'green'
  );
  logPocket('Kiosk Face Check: No Match', `PIN ${pin}`, 'green');
  showToast(`✅ NO MATCH! Your 4-digit PIN is ${pin} — take it to a back-wall slot machine!`);
}

function handleKiosk3DScreenTap(hit) {
  if (!hit || !hit.uv) return false;
  const px = hit.uv.x * kioskCanvas.width;
  const py = (1 - hit.uv.y) * kioskCanvas.height;
  for (const btn of kioskScreenButtons) {
    if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
      btn.action();
      return true;
    }
  }
  return false;
}

/* ==========================================================================
   3D SLOT MACHINE FACTORY
   ========================================================================== */
const REEL_SYMBOLS = ['🍒', '🍋', '🔔', 'BAR', '7️⃣', '💎'];
const slotCabinets = [];

function drawSlotCabinetCanvas(cab) {
  const ctx = cab.ctx;
  const w = 512, h = 512;
  const unlocked = isCabinetUnlocked(cab.venueType);

  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = unlocked ? cab.accentHex : '#ef4444';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = unlocked ? cab.accentHex : '#dc2626';
  ctx.fillRect(22, 22, w - 44, 64);
  ctx.fillStyle = unlocked ? '#050811' : '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cab.headerTitle, w / 2, 63);

  const reelW = 136;
  const reelH = 228;
  const reelY = 112;
  const startX = 36;
  const gap = 16;

  for (let i = 0; i < 3; i++) {
    const rx = startX + i * (reelW + gap);
    const grad = ctx.createLinearGradient(0, reelY, 0, reelY + reelH);
    grad.addColorStop(0, unlocked ? '#cbd5e1' : '#1e293b');
    grad.addColorStop(0.5, unlocked ? '#ffffff' : '#0f172a');
    grad.addColorStop(1, unlocked ? '#94a3b8' : '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(rx, reelY, reelW, reelH);

    ctx.strokeStyle = unlocked ? '#1e293b' : '#475569';
    ctx.lineWidth = 5;
    ctx.strokeRect(rx, reelY, reelW, reelH);

    if (unlocked) {
      const symIdx = cab.reelIndices[i];
      const topSym = REEL_SYMBOLS[(symIdx + REEL_SYMBOLS.length - 1) % REEL_SYMBOLS.length];
      const midSym = REEL_SYMBOLS[symIdx];
      const botSym = REEL_SYMBOLS[(symIdx + 1) % REEL_SYMBOLS.length];

      ctx.save();
      ctx.beginPath();
      ctx.rect(rx + 2, reelY + 2, reelW - 4, reelH - 4);
      ctx.clip();

      const offY = cab.reelOffsets[i];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = 'bold 42px sans-serif';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillText(topSym, rx + reelW / 2, reelY + 42 + offY);
      ctx.fillText(botSym, rx + reelW / 2, reelY + reelH - 42 + offY);

      ctx.font = 'bold 64px sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(midSym, rx + reelW / 2, reelY + reelH / 2 + offY);
      ctx.restore();
    } else {
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔒', rx + reelW / 2, reelY + reelH / 2 - 14);
      ctx.font = 'bold 20px monospace';
      ctx.fillText('PIN', rx + reelW / 2, reelY + reelH / 2 + 42);
    }
  }

  if (unlocked) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(26, reelY + reelH / 2);
    ctx.lineTo(w - 26, reelY + reelH / 2);
    ctx.stroke();
  }

  let credit = 0;
  if (cab.venueType === 'pinVenue') credit = state.slotCredits;
  else if (cab.venueType === 'currentSystem') credit = state.currentSystemCredits;
  else credit = state.luckyStarCredits;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(26, 356, w - 52, 66);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  if (!unlocked) {
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 25px monospace';
    ctx.fillText('PIN LOCKED — SPIN BLOCKED', w / 2, 397);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(60, 434, w - 120, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('🔒 TAP SCREEN TO ENTER PIN', w / 2, 468);
  } else {
    let statusLine = `🔓 UNLOCKED • CREDIT: £${credit.toFixed(2)}`;
    if (cab.spinning) statusLine = '🎰 SPINNING REELS...';
    else if (cab.lastWin > 0) statusLine = `🎉 WINNER! +£${cab.lastWin.toFixed(2)}`;

    ctx.fillStyle = cab.lastWin > 0 ? '#6ee7b7' : '#f8fafc';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(statusLine, w / 2, 397);

    ctx.fillStyle = cab.spinning ? '#f59e0b' : '#10b981';
    ctx.fillRect(60, 434, w - 120, 52);
    ctx.fillStyle = '#03151c';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(cab.spinning ? 'SPINNING...' : (credit >= 2 ? '▶ TAP SPIN TO PLAY' : 'TAP FOR CASH / SPIN'), w / 2, 468);
  }

  cab.texture.needsUpdate = true;
}

function createSlotCabinet3D({ x, z, rotationY = 0, bodyHex, accentHex, headerTitle, venueType, slotNumber }) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = rotationY;

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.35, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.35, 1.3), bodyMat);
  body.position.y = 1.675;
  body.castShadow = true;
  grp.add(body);

  const beaconMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.28, 14), beaconMat);
  beacon.position.set(0, 3.49, 0);
  grp.add(beacon);

  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = 512;
  scrCanvas.height = 512;
  const ctx = scrCanvas.getContext('2d');
  const texture = new THREE.CanvasTexture(scrCanvas);
  texture.needsUpdate = true;

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.56),
    new THREE.MeshBasicMaterial({ map: texture })
  );
  screenMesh.position.set(0, 2.25, 0.665);
  grp.add(screenMesh);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.18, 0.46),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
  );
  deck.position.set(0, 1.24, 0.82);
  grp.add(deck);

  const spinBtnMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.75,
    roughness: 0.25
  });
  const spinBtnMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 18), spinBtnMat);
  spinBtnMesh.position.set(0.44, 1.36, 0.86);
  grp.add(spinBtnMesh);

  const menuBtnMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.09, 16),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55 })
  );
  menuBtnMesh.position.set(-0.44, 1.35, 0.86);
  grp.add(menuBtnMesh);

  scene.add(grp);

  const cab = {
    grp,
    screenMesh,
    spinBtnMesh,
    spinBtnMat,
    beaconMat,
    ctx,
    texture,
    accentHex,
    headerTitle,
    venueType,
    slotNumber,
    reelIndices: [0, 2, 4],
    reelOffsets: [0, 0, 0],
    spinning: false,
    spinElapsed: 0,
    spinDurations: [0.65, 0.95, 1.25],
    targetIndices: [0, 2, 4],
    pendingPayout: 0,
    lastWin: 0
  };

  drawSlotCabinetCanvas(cab);
  slotCabinets.push(cab);

  registerInteractable(screenMesh, { interactType: 'spinOrPinCabinet3D', cabinet: cab });
  registerInteractable(spinBtnMesh, { interactType: 'spinOrPinCabinet3D', cabinet: cab });
  registerInteractable(body, { interactType: 'openCabinetModal', cabinet: cab });
  registerInteractable(menuBtnMesh, { interactType: 'openCabinetModal', cabinet: cab });

  return cab;
}

function refreshAll3DSlotCabinets() {
  slotCabinets.forEach(cab => drawSlotCabinetCanvas(cab));
}

function openCabinetTerminalForType(cab) {
  if (state.mode === 'staff') {
    openModal('slot', cab.slotNumber);
  } else if (cab.venueType === 'pinVenue') {
    openModal('slot', cab.slotNumber);
  } else if (cab.venueType === 'currentSystem') {
    openModal('currentSystemSlot', cab.slotNumber);
  } else {
    openModal('luckyStarSlot', cab.slotNumber);
  }
}

function trigger3DCabinetSpin(cab) {
  if (state.mode === 'staff') {
    openModal('slot', cab.slotNumber);
    return;
  }

  if (!isCabinetUnlocked(cab.venueType)) {
    sfxBlocked();
    state.enteredPin = '';
    showToast(`🔒 PIN REQUIRED on ${cab.headerTitle} before you can spin!`);
    openCabinetTerminalForType(cab);
    return;
  }

  if (cab.spinning) return;

  let credit = 0;
  if (cab.venueType === 'pinVenue') credit = state.slotCredits;
  else if (cab.venueType === 'currentSystem') credit = state.currentSystemCredits;
  else credit = state.luckyStarCredits;

  if (credit < 2) {
    showToast('PIN is unlocked—add credit first to spin!');
    openCabinetTerminalForType(cab);
    return;
  }

  if (cab.venueType === 'pinVenue') {
    state.slotCredits -= 2;
    logPocket(`Slot #0${cab.slotNumber} 3D Spin`, '-£2.00', 'info');
  } else if (cab.venueType === 'currentSystem') {
    state.currentSystemCredits -= 2;
    logPocket(`Current System #0${cab.slotNumber} 3D Spin`, '-£2.00', 'info');
  } else {
    state.luckyStarCredits -= 2;
    logPocket(`Lucky Star #0${cab.slotNumber} 3D Spin`, '-£2.00', 'info');
  }

  const win = Math.random() < 0.32;
  if (win) {
    const symIdx = Math.floor(Math.random() * REEL_SYMBOLS.length);
    cab.targetIndices = [symIdx, symIdx, symIdx];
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
  cab.lastWin = 0;
  cab.spinBtnMesh.position.y = 1.32;
  cab.spinBtnMat.color.setHex(0xf59e0b);
  sfxClick();
  drawSlotCabinetCanvas(cab);
}

function update3DSlotCabinets(dt) {
  slotCabinets.forEach(cab => {
    if (!cab.spinning) return;
    cab.spinElapsed += dt;

    let anyStillSpinning = false;
    for (let i = 0; i < 3; i++) {
      if (cab.spinElapsed < cab.spinDurations[i]) {
        anyStillSpinning = true;
        cab.reelOffsets[i] += dt * 780;
        if (cab.reelOffsets[i] >= 75) {
          cab.reelOffsets[i] = 0;
          cab.reelIndices[i] = (cab.reelIndices[i] + 1) % REEL_SYMBOLS.length;
          if (i === 0 && Math.random() < 0.45) sfxReelTick();
        }
      } else {
        cab.reelIndices[i] = cab.targetIndices[i];
        cab.reelOffsets[i] = 0;
      }
    }

    if (!anyStillSpinning) {
      cab.spinning = false;
      cab.spinBtnMesh.position.y = 1.36;
      cab.spinBtnMat.color.setHex(0x10b981);

      if (cab.pendingPayout > 0) {
        cab.lastWin = cab.pendingPayout;
        state.netSessionSpend += cab.pendingPayout;
        if (cab.venueType === 'pinVenue') state.slotCredits += cab.pendingPayout;
        else if (cab.venueType === 'currentSystem') state.currentSystemCredits += cab.pendingPayout;
        else state.luckyStarCredits += cab.pendingPayout;
        sfxSuccess();
        logPocket(`${cab.headerTitle} Payout`, `+£${cab.pendingPayout.toFixed(2)}`, 'green');
        showToast(`🎉 3-OF-A-KIND! Won £${cab.pendingPayout.toFixed(2)} on the 3D reels!`);
      }
    }

    drawSlotCabinetCanvas(cab);
  });
}

// Ground: North Sidewalk, High Street Road, South Sidewalk
const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x263042, roughness: 0.8 });
const roadMat = new THREE.MeshStandardMaterial({ color: 0x111622, roughness: 0.65, metalness: 0.2 });

const northSidewalk = new THREE.Mesh(new THREE.PlaneGeometry(76, 8), sidewalkMat);
northSidewalk.rotation.x = -Math.PI / 2;
northSidewalk.position.set(0, 0, 4);
northSidewalk.receiveShadow = true;
scene.add(northSidewalk);

const highStreetRoad = new THREE.Mesh(new THREE.PlaneGeometry(76, 9), roadMat);
highStreetRoad.rotation.x = -Math.PI / 2;
highStreetRoad.position.set(0, -0.02, 12.5);
highStreetRoad.receiveShadow = true;
scene.add(highStreetRoad);

for (let rx = -32; rx <= 32; rx += 4) {
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.22), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  dash.rotation.x = -Math.PI / 2;
  dash.position.set(rx, 0.01, 12.5);
  scene.add(dash);
}

const southApron = new THREE.Mesh(new THREE.PlaneGeometry(76, 4.5), sidewalkMat);
southApron.rotation.x = -Math.PI / 2;
southApron.position.set(0, 0, 18.8);
southApron.receiveShadow = true;
scene.add(southApron);

// ==========================================================================
// NORTH VENUE: PIN-PROTECTED SLOTS™ (Z = 0 to -30)
// ==========================================================================
const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 33), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 }));
carpet.rotation.x = -Math.PI / 2;
carpet.position.set(0, 0.02, -6);
carpet.receiveShadow = true;
scene.add(carpet);

const venueFloor = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
venueFloor.rotation.x = -Math.PI / 2;
venueFloor.position.set(0, 0.01, -15);
venueFloor.receiveShadow = true;
scene.add(venueFloor);

const facadeMat = new THREE.MeshStandardMaterial({ color: 0x172033, roughness: 0.4, metalness: 0.3 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.8 });

const fWallL = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 0.8), facadeMat);
fWallL.position.set(-10, 4.5, 0);
fWallL.castShadow = true;
scene.add(fWallL);

const fWallR = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 0.8), facadeMat);
fWallR.position.set(10, 4.5, 0);
fWallR.castShadow = true;
scene.add(fWallR);

const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(34, 3.6, 1.1), facadeMat);
headerBeam.position.set(0, 7.2, 0);
scene.add(headerBeam);

const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 30), facadeMat);
wallL.position.set(-17, 4.5, -15);
scene.add(wallL);

const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 30), facadeMat);
wallR.position.set(17, 4.5, -15);
scene.add(wallR);

const wallB = new THREE.Mesh(new THREE.BoxGeometry(34, 9, 0.8), facadeMat);
wallB.position.set(0, 4.5, -30);
scene.add(wallB);

const ceiling = new THREE.Mesh(new THREE.BoxGeometry(34, 0.6, 30), new THREE.MeshStandardMaterial({ color: 0x0b1120 }));
ceiling.position.set(0, 9.2, -15);
scene.add(ceiling);

const mainSign = new THREE.Mesh(
  new THREE.BoxGeometry(19.5, 2.5, 0.3),
  new THREE.MeshBasicMaterial({
    map: makeBannerTexture('PIN-PROTECTED SLOTS™', 'STORE WI-FI (ioii.io) • CAMERA KIOSK • PIN SLOTS', '#090d16', '#10b981', '#6ee7b7', '#38bdf8')
  })
);
mainSign.position.set(0, 7.3, 0.65);
scene.add(mainSign);

[-3.2, 3.2].forEach(x => {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.6, 16), goldMat);
  p.position.set(x, 2.8, 0.35);
  scene.add(p);
});

const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32, roughness: 0.1 });
const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(2.9, 5.2, 0.12), glassMat);
doorLeft.position.set(-1.45, 2.6, 0);
scene.add(doorLeft);

const doorRight = new THREE.Mesh(new THREE.BoxGeometry(2.9, 5.2, 0.12), glassMat);
doorRight.position.set(1.45, 2.6, 0);
scene.add(doorRight);

const REC_X = 5.4;
const REC_Z = -9.2;
const STAFF_HOME_X = REC_X + 1.55;
const STAFF_HOME_Z = REC_Z - 1.38;

const recDesk = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.25, 1.65), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
recDesk.position.set(REC_X, 0.625, REC_Z);
recDesk.castShadow = true;
scene.add(recDesk);

const recTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.85), goldMat);
recTop.position.set(REC_X, 1.3, REC_Z);
scene.add(recTop);

const pcGroup = new THREE.Group();
pcGroup.position.set(REC_X - 1.48, 1.37, REC_Z + 0.08);
pcGroup.rotation.y = Math.PI - 0.52;

const pcStandBase = new THREE.Mesh(
  new THREE.BoxGeometry(0.52, 0.05, 0.36),
  new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 })
);
pcStandBase.position.set(0, 0.025, -0.14);
pcGroup.add(pcStandBase);

const pcStandNeck = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 0.56, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 })
);
pcStandNeck.position.set(0, 0.3, -0.18);
pcGroup.add(pcStandNeck);

const pcBezel = new THREE.Mesh(
  new THREE.BoxGeometry(1.76, 1.16, 0.12),
  new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 })
);
pcBezel.position.set(0, 0.9, -0.09);
pcGroup.add(pcBezel);

drawReceptionPcScreen();
const pcScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(1.64, 1.04),
  new THREE.MeshBasicMaterial({ map: recPcTexture })
);
pcScreen.position.set(0, 0.9, -0.025);
pcGroup.add(pcScreen);

const pcWebcam = new THREE.Mesh(
  new THREE.BoxGeometry(0.32, 0.1, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x0f172a })
);
pcWebcam.position.set(0, 1.52, -0.08);
pcGroup.add(pcWebcam);

const pcFlashMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
const pcFlashBulb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.04), pcFlashMat);
pcFlashBulb.position.set(0.08, 1.52, -0.02);
pcGroup.add(pcFlashBulb);

scene.add(pcGroup);

const deskPcFlashLight = new THREE.PointLight(0xffffff, 0, 12);
deskPcFlashLight.position.set(REC_X - 1.48, 2.85, REC_Z + 0.3);
scene.add(deskPcFlashLight);

const recHit = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.2, 3.4), new THREE.MeshBasicMaterial({ visible: false }));
recHit.position.set(REC_X, 1.6, REC_Z - 0.3);
registerInteractable(recHit, { interactType: 'reception' });
scene.add(recHit);

drawKioskCheckInScreen();
[-6.2, -4.2].forEach(kx => {
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.95, 0.85), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  stand.position.set(kx, 1.475, KIOSK_Z);
  stand.castShadow = true;
  scene.add(stand);

  const scr = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.56),
    new THREE.MeshBasicMaterial({ map: kioskTexture })
  );
  scr.position.set(kx, 2.02, KIOSK_Z + 0.435);
  scene.add(scr);
  registerInteractable(scr, { interactType: 'kioskScreen3D' });

  const camBar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.2, 0.28), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  camBar.position.set(kx, 3.05, KIOSK_Z + 0.36);
  scene.add(camBar);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), new THREE.MeshBasicMaterial({ color: 0x020617 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(kx - 0.2, 3.05, KIOSK_Z + 0.51);
  scene.add(lens);

  const flashBulbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const flashBulb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.06), flashBulbMat);
  flashBulb.position.set(kx + 0.18, 3.05, KIOSK_Z + 0.51);
  scene.add(flashBulb);
  kioskFlashBulbs.push(flashBulbMat);
});

const kioskSign = new THREE.Mesh(
  new THREE.BoxGeometry(4.2, 1.0, 0.18),
  new THREE.MeshBasicMaterial({ map: makeScreenTexture('SELF-SERVICE KIOSKS', '3 OPTIONS • TAP SCREEN', '#06b6d4') })
);
kioskSign.position.set(-5.2, 4.15, KIOSK_Z);
scene.add(kioskSign);

[
  { x: -6.2, z: -28.8, id: 1 },
  { x: -2.0, z: -28.8, id: 2 },
  { x: 2.0, z: -28.8, id: 3 },
  { x: 6.2, z: -28.8, id: 4 }
].forEach(s => {
  createSlotCabinet3D({
    x: s.x,
    z: s.z,
    rotationY: 0,
    bodyHex: 0x1e1b4b,
    accentHex: s.id === 2 ? '#f59e0b' : '#10b981',
    headerTitle: `PIN-PROTECTED #0${s.id}`,
    venueType: 'pinVenue',
    slotNumber: s.id
  });
});

// ==========================================================================
// STAFF-ONLY 3D COFFEE DRINK MACHINE
// ==========================================================================
const COFFEE_X = -11.5;
const COFFEE_Z = -18.0;

const coffeeMachineGroup = new THREE.Group();
coffeeMachineGroup.position.set(COFFEE_X, 0, COFFEE_Z);
coffeeMachineGroup.rotation.y = Math.PI / 2;

const cmBase = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 1.05, 1.3),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 })
);
cmBase.position.y = 0.525;
cmBase.castShadow = true;
coffeeMachineGroup.add(cmBase);

const cmBody = new THREE.Mesh(
  new THREE.BoxGeometry(1.18, 1.15, 0.95),
  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.65 })
);
cmBody.position.set(0, 1.62, 0);
cmBody.castShadow = true;
coffeeMachineGroup.add(cmBody);

const dispenseRecess = new THREE.Mesh(
  new THREE.BoxGeometry(0.86, 0.44, 0.55),
  new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3 })
);
dispenseRecess.position.set(0, 1.32, 0.24);
coffeeMachineGroup.add(dispenseRecess);

const whirlerRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.19, 0.04, 10, 24),
  new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.7 })
);
whirlerRing.rotation.x = Math.PI / 2;
whirlerRing.position.set(0, 1.48, 0.32);
coffeeMachineGroup.add(whirlerRing);

const cmStatusLed = new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 12, 12),
  new THREE.MeshBasicMaterial({ color: 0x10b981 })
);
cmStatusLed.position.set(0.42, 2.04, 0.49);
coffeeMachineGroup.add(cmStatusLed);

const cupGrp = new THREE.Group();
const cupWall = new THREE.Mesh(
  new THREE.CylinderGeometry(0.14, 0.1, 0.28, 16),
  new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
);
cupWall.position.y = 0.14;
const cupLiquid = new THREE.Mesh(
  new THREE.CylinderGeometry(0.125, 0.125, 0.04, 16),
  new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.2 })
);
cupLiquid.position.y = 0.265;
cupGrp.add(cupWall, cupLiquid);
cupGrp.position.set(0, 1.12, 0.34);
cupGrp.visible = false;
coffeeMachineGroup.add(cupGrp);

scene.add(coffeeMachineGroup);

const coffeeMachineHit = new THREE.Mesh(
  new THREE.BoxGeometry(1.75, 2.4, 1.55),
  new THREE.MeshBasicMaterial({ visible: false })
);
coffeeMachineHit.position.set(COFFEE_X, 1.2, COFFEE_Z);
registerInteractable(coffeeMachineHit, { interactType: 'coffeeMachine' });
scene.add(coffeeMachineHit);

function syncCoffeeMachineVisuals() {
  const drinkObj = COFFEE_MENU.find(d => d.name === state.selectedDrink || d.name === state.staffTargetDrink) || COFFEE_MENU[1];
  cupLiquid.material.color.setHex(drinkObj.color);
  cupGrp.visible = state.coffeeStage === 'readyAtMachine';
  cmStatusLed.material.color.setHex((state.coffeeStage === 'whirling' || state.staffTask === 'brewing') ? 0xf59e0b : 0x10b981);
}

function updateCoffeeMachine(dt) {
  if (state.coffeeStage === 'whirling') {
    state.coffeeWhirlTimer -= dt;
    whirlerRing.rotation.z += dt * 18;
    if (state.coffeeWhirlTimer <= 0) {
      state.coffeeStage = 'readyAtMachine';
      sfxSuccess();
      syncCoffeeMachineVisuals();
      showToast(`☕ ${state.selectedDrink} popped out at the coffee machine!`);
      if (document.getElementById('modalBackdrop').classList.contains('open') && document.getElementById('modalTitle').textContent.includes('Coffee Machine')) {
        renderCoffeeMachineModal(document.getElementById('modalBody'));
      }
    }
  }
}

// ==========================================================================
// SOUTH SIDE WALK-IN BUILDINGS
// ==========================================================================
function buildWalkInVenue(centerX, width, depth, wallHex, floorHex, bannerTitle, bannerSub, accentHex) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ color: floorHex, roughness: 0.45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(centerX, 0.01, 26.5);
  floor.receiveShadow = true;
  scene.add(floor);

  const grp = new THREE.Group();
  grp.position.set(centerX, 0, 26.5);

  const wMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.45 });
  const doorGap = 3.4;
  const sideW = (width - doorGap) / 2;

  const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideW, 6.6, 0.6), wMat);
  frontL.position.set(-(doorGap / 2 + sideW / 2), 3.3, -depth / 2);
  frontL.castShadow = true;
  grp.add(frontL);

  const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideW, 6.6, 0.6), wMat);
  frontR.position.set((doorGap / 2 + sideW / 2), 3.3, -depth / 2);
  frontR.castShadow = true;
  grp.add(frontR);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorGap, 1.8, 0.6), wMat);
  lintel.position.set(0, 5.7, -depth / 2);
  grp.add(lintel);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.6, depth), wMat);
  leftWall.position.set(-width / 2, 3.3, 0);
  grp.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.6, depth), wMat);
  rightWall.position.set(width / 2, 3.3, 0);
  grp.add(rightWall);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, 6.6, 0.6), wMat);
  backWall.position.set(0, 3.3, depth / 2);
  grp.add(backWall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.4, depth + 0.4), new THREE.MeshStandardMaterial({ color: 0x090e1a }));
  roof.position.set(0, 6.7, 0);
  grp.add(roof);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.8, 1.4, 0.25),
    new THREE.MeshBasicMaterial({
      map: makeBannerTexture(bannerTitle, bannerSub, '#090d16', accentHex, '#ffffff', accentHex)
    })
  );
  sign.rotation.y = Math.PI;
  sign.position.set(0, 5.65, -depth / 2 - 0.42);
  grp.add(sign);

  scene.add(grp);
  return grp;
}

buildWalkInVenue(-21, 12.6, 12, 0x0c4a6e, 0x0f172a, 'MOBILE EXPRESS', 'WALK IN • BROWSE PHONES & SIMS', '#38bdf8');

const phoneCounter = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.1, 1.5), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
phoneCounter.position.set(-21, 0.55, 28.5);
scene.add(phoneCounter);

const phoneCounterTop = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.12, 1.7), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.4 }));
phoneCounterTop.position.set(-21, 1.15, 28.5);
scene.add(phoneCounterTop);

[-23.0, -21.0, -19.0].forEach((px, idx) => {
  const handset = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.06, 0.85),
    new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xf59e0b : 0x38bdf8 })
  );
  handset.position.set(px, 1.24, 28.5);
  handset.rotation.y = 0.2 * (idx - 1);
  scene.add(handset);
});

const phoneBrowseHit = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.6, 2.4), new THREE.MeshBasicMaterial({ visible: false }));
phoneBrowseHit.position.set(-21, 1.3, 28.5);
registerInteractable(phoneBrowseHit, { interactType: 'phoneShop' });
scene.add(phoneBrowseHit);

buildWalkInVenue(-7, 12.6, 12, 0x3b0764, 0x1e1b4b, 'SHARP CUTS & STYLE', 'WALK IN • BARBER & STYLING', '#c084fc');

const barberChairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.75, 16), new THREE.MeshStandardMaterial({ color: 0x334155 }));
barberChairBase.position.set(-7, 0.375, 28.2);
scene.add(barberChairBase);

const barberChairSeat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.4 }));
barberChairSeat.position.set(-7, 1.1, 28.2);
scene.add(barberChairSeat);

const barberMirror = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 2.2, 0.14),
  new THREE.MeshBasicMaterial({ map: makeScreenTexture('SHARP CUTS', 'CHAIR & STYLING', '#e879f9') })
);
barberMirror.rotation.y = Math.PI;
barberMirror.position.set(-7, 2.2, 31.9);
scene.add(barberMirror);

const barberGroup = new THREE.Group();
const bTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.32, 1.12, 14), new THREE.MeshStandardMaterial({ color: 0x111827 }));
bTorso.position.y = 1.65;
const bApron = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.85, 0.38), new THREE.MeshStandardMaterial({ color: 0xa855f7 }));
bApron.position.set(0, 1.55, 0);
const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), new THREE.MeshStandardMaterial({ color: 0xfdba74 }));
bHead.position.y = 2.42;
barberGroup.add(bTorso, bApron, bHead);
barberGroup.position.set(-5.65, 0, 28.4);
barberGroup.rotation.y = Math.PI;
scene.add(barberGroup);

const barberHit = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.0, 3.5), new THREE.MeshBasicMaterial({ visible: false }));
barberHit.position.set(-6.4, 1.5, 28.6);
registerInteractable(barberHit, { interactType: 'barberShop' });
scene.add(barberHit);

buildWalkInVenue(
  7, 12.6, 12, 0x7f1d1d, 0x1c0a0a,
  'CURRENT SYSTEM', 'NO ID NEEDED • PIN LOCKED SCREEN', '#ef4444'
);

[4.4, 7.0, 9.6].forEach((cx, idx) => {
  createSlotCabinet3D({
    x: cx,
    z: 29.4,
    rotationY: Math.PI,
    bodyHex: 0x450a0a,
    accentHex: '#ef4444',
    headerTitle: `CURRENT SYS #0${idx + 1}`,
    venueType: 'currentSystem',
    slotNumber: idx + 1
  });
});

buildWalkInVenue(
  21, 12.6, 12, 0x78350f, 0x1c1409,
  'LUCKY STAR ARCADE', 'WHAT THEY WILL DO • PIN LOCKED SCREEN', '#f59e0b'
);

[18.4, 21.0, 23.6].forEach((ax, idx) => {
  createSlotCabinet3D({
    x: ax,
    z: 29.4,
    rotationY: Math.PI,
    bodyHex: 0x422006,
    accentHex: '#f59e0b',
    headerTitle: `LUCKY STAR #0${idx + 1}`,
    venueType: 'luckyStar',
    slotNumber: idx + 1
  });
});

/* ==========================================================================
4. ARTICULATED CHARACTERS (NO RANDOM PUBLIC NPCs — CONTACTS ONLY WHEN CALLED)
   ========================================================================== */
function createCharacterMesh(jacketHex, hairHex, hasSelfiePhone = false) {
  const grp = new THREE.Group();
  const jMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.45 });
  const pMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const sMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.5 });
  const hMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.6 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.36), jMat);
  torso.position.y = 1.38;
  torso.castShadow = true;
  grp.add(torso);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.86, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 18), sMat);
  head.position.y = 0.26;
  headPivot.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.275, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hMat);
  hair.position.set(0, 0.30, 0.03);
  headPivot.add(hair);

  const capGroup = new THREE.Group();
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x111827 })
  );
  capDome.position.set(0, 0.34, 0);
  const capBrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.04, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x111827 })
  );
  capBrim.position.set(0, 0.32, -0.26);
  capGroup.add(capDome, capBrim);
  capGroup.visible = false;
  headPivot.add(capGroup);

  const glasses = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.1, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x050505 })
  );
  glasses.position.set(0, 0.26, -0.23);
  glasses.visible = false;
  headPivot.add(glasses);

  grp.add(headPivot);

  const lLegP = new THREE.Group();
  lLegP.position.set(-0.18, 0.92, 0);
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.26), pMat);
  lLeg.position.y = -0.42;
  lLegP.add(lLeg);
  grp.add(lLegP);

  const rLegP = new THREE.Group();
  rLegP.position.set(0.18, 0.92, 0);
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.26), pMat);
  rLeg.position.y = -0.42;
  rLegP.add(rLeg);
  grp.add(rLegP);

  const lArmP = new THREE.Group();
  lArmP.position.set(-0.46, 1.78, 0);
  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.76, 0.2), jMat);
  lArm.position.y = -0.35;
  lArmP.add(lArm);
  grp.add(lArmP);

  const rArmP = new THREE.Group();
  rArmP.position.set(0.46, 1.78, 0);
  rArmP.rotation.x = 0.55;
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.2), jMat);
  rArm.position.y = -0.32;
  rArmP.add(rArm);

  const phoneHolder = new THREE.Group();
  phoneHolder.position.set(0, -0.68, -0.1);
  phoneHolder.rotation.x = -0.5;

  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.34, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.5 })
  );
  const phoneScreenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.165, 0.305),
    new THREE.MeshBasicMaterial({
      map: hasSelfiePhone ? handsetTexture : null,
      color: hasSelfiePhone ? 0xffffff : 0x38bdf8,
      side: THREE.DoubleSide
    })
  );
  phoneScreenMesh.position.set(0, 0, 0.017);
  phoneHolder.add(phoneBody, phoneScreenMesh);
  rArmP.add(phoneHolder);
  grp.add(rArmP);

  return { grp, torso, headPivot, hair, capGroup, glasses, lLegP, rLegP, lArmP, rArmP, phoneHolder, jMat, hMat };
}

const playerRig = createCharacterMesh(state.jacketColor, state.hairColor, true);
const player = playerRig.grp;
player.position.set(0, 0, 7.5);
scene.add(player);

const venueStaffRig = createCharacterMesh(0x334155, 0x3b1d0e, false);
const venueStaffNpc = venueStaffRig.grp;
venueStaffNpc.position.set(STAFF_HOME_X, 0, STAFF_HOME_Z);
venueStaffNpc.rotation.y = Math.PI;

const staffCarryCup = new THREE.Group();
const sCupWall = new THREE.Mesh(
  new THREE.CylinderGeometry(0.13, 0.095, 0.26, 14),
  new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
);
sCupWall.position.y = 0.13;
const sCupLiq = new THREE.Mesh(
  new THREE.CylinderGeometry(0.115, 0.115, 0.04, 14),
  new THREE.MeshStandardMaterial({ color: 0xd97706 })
);
sCupLiq.position.y = 0.245;
staffCarryCup.add(sCupWall, sCupLiq);
staffCarryCup.position.set(-0.46, 1.15, -0.32);
staffCarryCup.visible = false;
venueStaffNpc.add(staffCarryCup);

const staffNpcHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.8, 1.5), new THREE.MeshBasicMaterial({ visible: false }));
staffNpcHit.position.set(0, 1.4, 0);
registerInteractable(staffNpcHit, { interactType: 'reception' });
venueStaffNpc.add(staffNpcHit);
scene.add(venueStaffNpc);

// Human Contact (Dave) — only appears when called via SMS
const buddyRig = createCharacterMesh(0x10b981, 0x78350f, false);
const buddyNpc = buddyRig.grp;
buddyNpc.visible = false;
const buddyHit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.8, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
buddyHit.position.set(0, 1.4, 0);
registerInteractable(buddyHit, { interactType: 'daveTalk' });
buddyNpc.add(buddyHit);
scene.add(buddyNpc);

function syncPlayerAppearance() {
  playerRig.jMat.color.setHex(state.mode === 'staff' ? 0xf59e0b : state.jacketColor);
  playerRig.hMat.color.setHex(state.hairColor);
  playerRig.glasses.visible = state.mode === 'customer' && state.hasSunglasses;
  playerRig.capGroup.visible = state.mode === 'customer' && state.hasLowCap;
  updateHud();
}
