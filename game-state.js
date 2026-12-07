/* ==========================================================================
1. WEB AUDIO API SYNTHESIZER
   ========================================================================== */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function unlockAudio() {
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

function playTone(freq, type = 'sine', duration = 0.14, gainVal = 0.08) {
  try {
    unlockAudio();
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
  } catch (e) {}
}

function sfxSuccess() {
  playTone(587.33, 'triangle', 0.12);
  setTimeout(() => playTone(880, 'triangle', 0.2), 90);
}

function sfxBlocked() {
  playTone(180, 'sawtooth', 0.22, 0.1);
  setTimeout(() => playTone(135, 'sawtooth', 0.28, 0.1), 130);
}

function sfxClick() {
  playTone(520, 'sine', 0.06, 0.05);
}

function sfxShutter() {
  playTone(1100, 'triangle', 0.04, 0.09);
  setTimeout(() => playTone(720, 'sine', 0.06, 0.06), 35);
}

function sfxSms() {
  playTone(740, 'sine', 0.08, 0.06);
  setTimeout(() => playTone(987.77, 'sine', 0.11, 0.06), 75);
}

function sfxReelTick() {
  playTone(320 + Math.random() * 140, 'square', 0.035, 0.025);
}

function sfxWhirl() {
  playTone(260, 'sawtooth', 0.18, 0.05);
  setTimeout(() => playTone(340, 'triangle', 0.18, 0.05), 160);
  setTimeout(() => playTone(430, 'sine', 0.2, 0.05), 320);
}

/* ==========================================================================
2. SIMULATION STATE
   ========================================================================== */
const COFFEE_MENU = [
  { id: 'espresso', name: 'Double Espresso', icon: '☕', color: 0x3b1d0e },
  { id: 'latte', name: 'Caramel Latte', icon: '🥛', color: 0xd97706 },
  { id: 'cappuccino', name: 'Foam Cappuccino', icon: '☁️', color: 0xfef3c7 },
  { id: 'americano', name: 'Black Americano', icon: '🖤', color: 0x1c1917 },
  { id: 'mocha', name: 'Choc Mocha', icon: '🍫', color: 0x78350f },
  { id: 'hotchoc', name: 'Hot Chocolate', icon: '🍫', color: 0xf59e0b }
];

function nowTime() {
  return new Date().toTimeString().split(' ')[0];
}

const state = {
  mode: 'customer',
  cashWallet: 150,

  isRegisteredMember: false,
  accountTier: 'Anonymous Guest',
  monthlyLimit28d: 100,
  monthlyDeposited28d: 0,
  mobileAccountBalance: 0,

  isSelfExcluded: false,
  excludedVenues: { bookies: true, arcades: true, casinos: true, bingo: true },

  phoneType: 'Personal Smartphone',
  hasBurnerPhone: false,
  hairColor: 0x0f172a,
  hairName: 'Dark Natural',
  jacketColor: 0x0284c7,
  jacketName: 'Blue Jacket',
  hasSunglasses: false,
  hasLowCap: false,
  barberGreeted: false,

  // 3rd Check-In Option (Mobile Phone Top HUD Button -> IE -> ioii.io)
  phoneApp: 'home',
  iePage: 'favourites',
  webAccount: null,
  webLoggedIn: false,

  selfieStage: 'idle',
  selfieHeadAngle: 0,
  selfieFlashIntensity: 0,
  selfieCheckTimer: 0,
  selfieVerified: false,

  // Reception Desk RPG Dialogue & Desktop PC Webcam State
  rpgDialogueMode: 'main',
  rpgReplyText: '',
  pendingRegData: { name: '', dob: '', phone: '', address: '' },
  deskPcStage: 'idle',
  deskPcFlashIntensity: 0,
  deskPcCheckTimer: 0,
  deskPcDisplayTimer: 0,
  deskPcContext: 'guest',

  // Reception Staff NPC Coffee Delivery State
  staffTask: 'atDesk',
  staffTargetDrink: null,
  staffBrewTimer: 0,
  staffWalkPhase: 0,

  // Self-Service Camera Kiosk State (3 options: Log In as Member, Log In as Guest, Register First)
  kioskStage: 'home',
  kioskTierChoice: 'guest',
  kioskHeadAngle: 0,
  kioskFlashIntensity: 0,
  kioskCheckTimer: 0,

  checkedIn: false,
  checkInSource: null,
  issuedPin: null,
  doorsOpen: false,
  doorProgress: 0,

  slotUnlocked: false,
  currentSystemUnlocked: false,
  luckyStarUnlocked: false,
  unlockedByBuddy: false,
  relockSecondsRemaining: 0,
  enteredPin: '',
  slotCredits: 0,
  currentSystemCredits: 0,
  luckyStarCredits: 0,
  netSessionSpend: 0,

  coffeeStage: 'idle',
  selectedDrink: null,
  coffeeWhirlTimer: 0,

  selectedContactId: 'dave',
  contacts: [
    { id: 'dave', name: 'Dave', role: 'Mate', avatar: '🧔🏽', number: '07700 900412' },
    { id: 'sarah', name: 'Sarah', role: 'Sister', avatar: '👩🏻', number: '07700 900188' },
    { id: 'marcus', name: 'Marcus', role: 'Work Mate', avatar: '🧔🏾', number: '07700 900733' },
    { id: 'support', name: 'Safe-Play & GamCare', role: '24/7 Support', avatar: '🛡️', number: '0808 8020 133' }
  ],
  smsThreads: {
    dave: [],
    sarah: [],
    marcus: [],
    support: []
  },

  davePhase: 'idle',
  daveActionTimer: 0,
  daveSaidNoToAsk: false,
  daveAgreedToMeet: false,
  daveArrivalDelayTimer: 0,
  davePendingArrival: false,

  pocketHistory: [
    { time: nowTime(), label: 'Initialized High-Street Simulation', amount: 'READY', level: 'info' }
  ],

  pinVenueLegitRevenue: 420,
  pinVenueExcludedRevenue: 0,
  currentSystemExcludedRevenue: 1890,
  luckyStarExcludedRevenue: 1140,

  staffScore: 0,
  tasksDone: { wipe: false, hoover: false, coffee: false, jam: false },
  fakeIdHandled: false,
  buddyAlertTriggered: false,
  buddyPhotoEvaluated: false,
  buddyAlertCaught: false,

  auditLogs: [
    {
      time: nowTime(),
      tag: 'SYSTEM BOOT',
      msg: 'Shared Membership Registry active across Reception Desk, Camera Kiosk, and Mobile Phone (ioii.io).',
      level: 'green'
    }
  ],
  nearestTarget: 'phone',
  nearestSlotId: 2
};

function getMemberDisplayName() {
  if (state.webAccount && state.webAccount.name) {
    return state.webAccount.name.trim();
  }
  return 'Kalean Vex';
}

function getMemberSurname() {
  const parts = getMemberDisplayName().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : 'Vex';
}

function isInStoreWifiRange() {
  const px = player.position.x;
  const pz = player.position.z;
  return pz >= -29.5 && pz <= 9.2 && Math.abs(px) <= 16.5;
}

function isCabinetUnlocked(venueType) {
  if (venueType === 'pinVenue') return state.slotUnlocked;
  if (venueType === 'currentSystem') return state.currentSystemUnlocked;
  if (venueType === 'luckyStar') return state.luckyStarUnlocked;
  return false;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const box = document.getElementById('toastBox');
  box.textContent = msg;
  box.style.display = 'block';
  clearTimeout(box._t);
  box._t = setTimeout(() => { box.style.display = 'none'; }, 4200);
}

function logAudit(tag, msg, level = 'info') {
  state.auditLogs.unshift({ time: nowTime(), tag, msg, level });
}

function logPocket(label, amount, level = 'info') {
  state.pocketHistory.unshift({ time: nowTime(), label, amount, level });
}

function updateHud() {
  const badge = document.getElementById('hudPinBadge');
  const sub = document.getElementById('hudPlayerSummary');
  const modeTitle = document.getElementById('hudModeTitle');
  const primaryBtn = document.getElementById('hudPrimaryToolBtn');
  const portalBtn = document.getElementById('hudPortalBtn');

  if (state.mode === 'customer') {
    modeTitle.textContent = 'Customer Mode (ioii.io Wi-Fi)';
    const tierLabel = state.isSelfExcluded
      ? 'EXCLUDED'
      : (state.isRegisteredMember
        ? `${escapeHtml(getMemberDisplayName())} (£${state.monthlyDeposited28d}/£${state.monthlyLimit28d} 28d)`
        : 'Guest');
    sub.textContent = `Cash: £${state.cashWallet} | App: £${state.mobileAccountBalance} | ${tierLabel}`;
    primaryBtn.innerHTML = '📱 Mobile Phone';
    primaryBtn.className = 'hud-pill-btn cyan';
    primaryBtn.onclick = () => openModal('phone');
    portalBtn.style.display = 'inline-flex';

    if (state.slotUnlocked && state.unlockedByBuddy) {
      badge.className = 'pin-status-badge unlocked';
      badge.textContent = `⚠️ BUDDY PIN: ${state.issuedPin}`;
    } else if (state.checkedIn && state.issuedPin) {
      badge.className = 'pin-status-badge unlocked';
      badge.textContent = `🔓 PIN: ${state.issuedPin}`;
    } else {
      badge.className = 'pin-status-badge';
      badge.textContent = '🔒 NO PIN';
    }
  } else {
    modeTitle.textContent = 'Staff Shift Mode';
    const doneCount = Object.values(state.tasksDone).filter(Boolean).length;
    sub.textContent = `Shift Duties: ${doneCount}/4 | Compliance Score: ${state.staffScore} pts`;
    primaryBtn.innerHTML = '📟 Live Floor Tablet';
    primaryBtn.className = 'hud-pill-btn amber';
    primaryBtn.onclick = () => openModal('staffTablet');
    portalBtn.style.display = 'none';

    badge.className = state.buddyAlertTriggered && !state.buddyAlertCaught
      ? 'pin-status-badge'
      : 'pin-status-badge unlocked';
    badge.textContent = state.buddyAlertTriggered && !state.buddyAlertCaught
      ? '🚨 PHOTO MISMATCH!'
      : '🛡️ SHIFT ACTIVE';
  }

  if (typeof refreshAll3DSlotCabinets === 'function') refreshAll3DSlotCabinets();
  if (typeof drawKioskCheckInScreen === 'function') drawKioskCheckInScreen();
  if (typeof drawReceptionPcScreen === 'function') drawReceptionPcScreen();
  if (typeof drawHandsetPhoneScreen === 'function') drawHandsetPhoneScreen();
  if (typeof syncCoffeeMachineVisuals === 'function') syncCoffeeMachineVisuals();
}
