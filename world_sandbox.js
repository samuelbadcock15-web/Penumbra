// =========================================================================
// COMPLETE QUANTUM HIGH STREET SANDBOX + SELF-EXCLUSION STORY TRIGGER
// =========================================================================
let scene, camera, renderer, clock, playerGroup, hull, spotLight;
let buildableMeshes = [], venueColliders = [], checkInBarriers = [], heliRotors = [], turrets = [], keys = {};
let projectiles = [], explosionParticles = [];
let gameActive = true, yaw = 0, lastFireTime = 0, isAimFiring = false, sharedWastelanderTextures = null;

let receptionZonePos = new THREE.Vector3(52.0, 0, -155);
let mobileZonePos    = new THREE.Vector3(52.0, 0, -106);
let kioskZonePos     = new THREE.Vector3(52.0, 0, -56);
let leftSneakGapPos  = new THREE.Vector3(53.25, 0, -166.0);
let rightSneakGapPos = new THREE.Vector3(53.25, 0, -46.5);
const sneakHalfX = 3.25, sneakHalfZ = 4.5;

const MEGA_WIDTH = 72, MEGA_HEIGHT = 28, MEGA_DEPTH = 820, MEGA_CENTER_Z = 60, MEGA_X = 86;
const WALL_THICK = 2.5, ROOF_THICK = 1.4, ROOF_TOP_Y = MEGA_HEIGHT + ROOF_THICK;
const DOOR_OPENING_Z = -106, DOOR_HALF_WIDTH_Z = 64;

let sneakCount = 0, flownInCount = 0, brokenInCount = 0, hasCheckedIn = false, sneakBannerTimeout = null;
let fireExitPivot = null, fireExitDoorMesh = null, fireExitLatchMesh = null, fireExitSignIn = null, fireExitSignOut = null;
let fireExitOpen = false, fireExitTargetAngle = 0, fireExitAutoCloseArmed = false, fireExitOpenedFromSide = 0, fireExitJimmyTimer = 0, pendingFireExitPryDelay = 0;
const fireExitWorldPos = new THREE.Vector3(MEGA_X + MEGA_WIDTH / 2, 0, DOOR_OPENING_Z);

let hasCrowbar = false, activeCrowbarHomeGroup = null, backCrowbarGroup = null, roofCrowbarGroup = null, heldCrowbarMesh = null, crowbarSwingTimer = 0, pendingRoofHatchPryDelay = 0;
const backCrowbarWorldPos = new THREE.Vector3(MEGA_X + MEGA_WIDTH / 2 + 2.4, 0, DOOR_OPENING_Z + 5.2);
const roofCrowbarWorldPos = new THREE.Vector3(MEGA_X, ROOF_TOP_Y, DOOR_OPENING_Z + 12);

let roofHatchPivot = null, roofHatchLidMesh = null, roofHatchOpen = false, roofHatchTargetAngle = 0, roofHatchAutoCloseArmed = false;
let ropeCutPending = false, ropeSeveredAndFalling = false, ropeFallVelY = 0, ropeFadeOpacity = 1.0, rappelRopeGroup = null, isRappelling = false, rappelTargetY = 0;
const roofHatchWorldPos = new THREE.Vector3(MEGA_X, ROOF_TOP_Y, DOOR_OPENING_Z);

let dialogueActive = false, mobileCheckinActive = false, kioskTouchActive = false, scanInterval = null, kioskScanTimer = null;
let currentStation = 'reception', currentDialogueOptions = [], isSelfExcluded = false, isMember = false, membershipNumber = null, userType = '';
let receptionMonitorCanvas = null, receptionMonitorTexture = null, showMemberDossierOnMonitor = false;
let kioskScreenMesh = null, kioskScreenCanvas = null, kioskScreenTexture = null, kioskCameraLens = null, kioskCameraFlashLight = null;
let kioskScreenState = 'start', kioskUserType = '', kioskScanStep = 0, kioskHitRegions = [];

let controlMode = 'vehicle';
let soldierGroup = null, soldierParts = null, soldierWalkPhase = 0, rifleRecoilOffset = 0;
let singleJet = null, jetPitch = 0, jetRoll = 0, jetSpeed = 0;
let singleHeli = null, heliSpeed = 0, heliVerticalSpeed = 0, heliPitch = 0, heliRoll = 0;
let vehicleWheels = [], frontWheelSteerPivots = [], vehicleChassisGroup = null, whipAntenna = null, driftSmokePuffs = [], driftSmokeTimer = 0;
let cachedObstacleBounds = [];

const boatSpeed = 2.2, turnSpeed = 0.045;
const raycaster = new THREE.Raycaster(), pointerNDC = new THREE.Vector2(0, 0);

// PENUMBRA OS + SLOTS + VOUCHER REDEMPTION
let penumbraGroup = null, penumbraGroup2 = null, arcadeScreen = null, arcadeScreen2 = null, redemptionGroup = null, redemptionScreen = null;
let phoneActive = false, isScanning = false, scanBeam = null, currentUserEmail = null, balance = 0, isUnlocked = false, readyToPlaySpin = false;
let sessionLimit = Infinity, isLimitLocked = false, history = [];
const SLOT_SYMBOLS = ["🍒", "🍋", "🔔", "💎", "⭐", "7️⃣"];
let reels = ["🍒", "🍋", "🔔"], isSpinning = false, spinResultMsg = "APPROACH TO SYNC";
let satseVenues = [], satseHistory = [], satseTrack = [], satseExpiry = null, hasSelfExcluded = false;
let isGuestMode = false, initialFloorCashGiven = false, cashOnFloorMesh = null, cashOnFloorAvailable = false, cashOnFloorAmount = 0;
let guestCashHeld = 0, guestLimit = Infinity, guestSpent = 0, voucherMesh = null, voucherAvailableToCollect = false, guestVoucherValue = 0, guestVoucherHeld = 0, guestLimitLockedUntilCashOut = false;
let wasInPenumbraRange = false, inRedemptionRange = false;
const PENUMBRA_ENTER_DIST = 12, PENUMBRA_EXIT_DIST = 17, KIOSK_ENTER_DIST = 24, KIOSK_EXIT_DIST = 32;

// CONTRACTOR VANCE + SECRET TATTOO PHOTOS + CORNER ROCKET (SPAWNED ON SELF-EXCLUSION!)
let contractorGroup = null, contractorDeskGroup = null;
const contractorPos = new THREE.Vector3(76, 0, -82);
const contractorPhotosPos = new THREE.Vector3(76, 0, -78);
let contractorSpawned = false, contractAccepted = false;
let orbitalRocketGroup = null, rocketSpawned = false, rocketVelocityY = 0;
const ROCKET_PAD_POS = new THREE.Vector3(-170, 0, -85); // Corner of the open launch pad!

function spawnContractorInArcade() {
  if (contractorSpawned) return;
  contractorSpawned = true;
  if (contractorGroup) contractorGroup.visible = true;
  if (contractorDeskGroup) contractorDeskGroup.visible = true;
  updateStatusHud();
  const threat = document.getElementById("threat-level");
  if (threat) threat.innerText = "NEW EVENT: SPEAK TO THE NERVOUS CONTRACTOR WHO APPEARED IN THE ARCADE [R]";
  showEntryBanner("SELF-EXCLUSION REGISTERED", "A NERVOUS CONTRACTOR IN THE ARCADE IS WAVING YOU OVER...", "#FFAA00", "rgba(28, 14, 0, 0.94)");
}

function openPhotoDossier() {
  const modal = document.getElementById("photo-dossier");
  const canvas = document.getElementById("photo-canvas");
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#040807"; ctx.fillRect(0, 0, 520, 220);

  // Photo 1: Colossal Lost Dreadnought USCSS Penumbra
  ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 2; ctx.strokeRect(12, 12, 236, 196);
  ctx.fillStyle = "#020308"; ctx.fillRect(14, 14, 232, 192);
  for (let i = 0; i < 40; i++) { ctx.fillStyle = "#fff"; ctx.fillRect(18 + Math.random() * 224, 18 + Math.random() * 184, 1.5, 1.5); }
  ctx.fillStyle = "#1d2824"; ctx.fillRect(34, 88, 192, 42); ctx.fillRect(65, 72, 110, 18);
  ctx.fillStyle = "#ff3344"; ctx.fillRect(195, 96, 14, 8);
  ctx.fillStyle = "#00FFFF"; ctx.font = 'bold 12px "Courier New"'; ctx.fillText("IMG_01: USCSS PENUMBRA", 22, 32);
  ctx.fillStyle = "#ffaa00"; ctx.fillText("CLASS: COLOSSAL ARK SHIP", 22, 198);

  // Photo 2: Crewman Forearm with Identical Quantum-Serpent Tattoo
  ctx.strokeStyle = "#FFAA00"; ctx.strokeRect(272, 12, 236, 196);
  ctx.fillStyle = "#121614"; ctx.fillRect(274, 14, 232, 192);
  ctx.fillStyle = "#8c6d56"; ctx.fillRect(320, 55, 140, 115);
  ctx.strokeStyle = "#20C20E"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(340, 112); ctx.lineTo(375, 85); ctx.lineTo(405, 138); ctx.lineTo(440, 105); ctx.stroke();
  ctx.fillStyle = "#00FFFF"; ctx.beginPath(); ctx.arc(440, 105, 6, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 12px "Courier New"'; ctx.fillText("IMG_02: CABIN SURVEILLANCE", 282, 32);
  ctx.fillStyle = "#ff3344"; ctx.fillText("TATTOO MATCH: 99.8% YOU", 282, 198);

  document.getElementById("photo-caption").innerHTML =
    "<strong style='color:#00FFFF'>PHOTO 01:</strong> The missing <em>USCSS Penumbra</em> isn't a normal freighter—it's a city-sized ark dreadnought.<br>" +
    "<strong style='color:#FF3344'>PHOTO 02:</strong> A blurry photo from inside the ship shows a crewman's wrist with <strong>YOUR EXACT QUANTUM-SERPENT TATTOO</strong>.";
  modal.style.display = "block";
}

function closePhotoDossier() {
  document.getElementById("photo-dossier").style.display = "none";
  if (!contractAccepted) {
    setDialogueNode(
      "VANCE (SWEATING)",
      "You saw the tattoo, didn't you?! That ship shouldn't exist—and neither should someone with your mark aboard it. Take my 800,000-credit contract, wear my helmet so they don't check your ID, and go find out the truth.",
      [{ label: "ACCEPT 800,000 CR CONTRACT & UNLOCK ROCKET", action: acceptContractorMission }]
    );
  }
}

function startContractorDialogue() {
  setDialogueNode(
    "VANCE (NERVOUS CONTRACTOR)",
    "Saw you just self-excluded. Rough luck—means you're strapped for cash. I've got an 800,000-credit salvage contract to locate the lost dreadnought USCSS Penumbra. It's routine contract work; wear my helmet and they won't even notice you took my place.",
    [
      { label: "WHAT ARE THOSE PHOTOS ON YOUR TABLE?", action: () => { closeDialogue(); openPhotoDossier(); } },
      { label: "ACCEPT THE 800,000 CREDIT CONTRACT", action: acceptContractorMission }
    ]
  );
}

function acceptContractorMission() {
  contractAccepted = true;
  closeDialogue();
  updateStatusHud();
  if (orbitalRocketGroup) orbitalRocketGroup.visible = true;
  rocketSpawned = true;
  const threat = document.getElementById("threat-level");
  if (threat) threat.innerText = "OBJECTIVE: BOARD THE ORBITAL ROCKET IN THE CORNER PAD (-170, -85) [R]";
  showEntryBanner("CONTRACT ACCEPTED: 800,000 CREDITS", "ORBITAL LAUNCH ROCKET DEPLOYED IN THE CORNER PAD (-170, -85)", "#00FFFF", "rgba(0, 18, 28, 0.94)");
}
