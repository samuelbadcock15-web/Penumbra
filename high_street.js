// =========================================================================
// ACT 1: QUANTUM HIGH STREET + SELF-EXCLUSION -> VANCE & ROCKET SPAWN
// =========================================================================
let scene, camera, renderer, clock, playerGroup, spotLight;
let buildableMeshes = [], venueColliders = [], checkInBarriers = [], turrets = [], keys = {};
let projectiles = [], cachedObstacleBounds = [];
let yaw = 0, lastFireTime = 0, isAimFiring = false;
let controlMode = "vehicle"; // 'vehicle' | 'soldier' | 'rocket' | 'space_flight'
let soldierGroup = null, soldierParts = null, soldierWalkPhase = 0;
let vehicleWheels = [], frontWheelSteerPivots = [];
let rocketVelocityY = 0;

const boatSpeed = 2.2, turnSpeed = 0.045;
const raycaster = new THREE.Raycaster(), pointerNDC = new THREE.Vector2(0, 0);

let sharedWastelanderTextures = null;
let receptionZonePos = new THREE.Vector3(52.0, 0, -155);
let mobileZonePos    = new THREE.Vector3(52.0, 0, -106);
let kioskZonePos     = new THREE.Vector3(52.0, 0, -56);

const MEGA_WIDTH = 72, MEGA_HEIGHT = 28, MEGA_DEPTH = 820, MEGA_CENTER_Z = 60, MEGA_X = 86;
const WALL_THICK = 2.5, ROOF_THICK = 1.4, ROOF_TOP_Y = MEGA_HEIGHT + ROOF_THICK;
const DOOR_OPENING_Z = -106, DOOR_HALF_WIDTH_Z = 64;

let hasCheckedIn = false, isSelfExcluded = false, hasSelfExcluded = false;
let dialogueActive = false, mobileCheckinActive = false, phoneActive = false;
let currentDialogueOptions = [], sneakBannerTimeout = null;

// Arcade Slots & Self-Exclusion State
let penumbraGroup = null, penumbraGroup2 = null, arcadeScreen = null, arcadeScreen2 = null;
let balance = 20, isUnlocked = false, readyToPlaySpin = false, isSpinning = false;
let reels = ["🍒", "🍋", "🔔"], spinResultMsg = "APPROACH TO SYNC";
let wasInPenumbraRange = false;

// Contractor Vance, Secret Photos & Corner Orbital Rocket
let contractorGroup = null, contractorDeskGroup = null;
let contractorPos = new THREE.Vector3(76, 0, -82);
let contractorPhotosPos = new THREE.Vector3(76, 0, -78);
let contractorSpawned = false, contractAccepted = false;

let orbitalRocketGroup = null, rocketSpawned = false;
const ROCKET_PAD_POS = new THREE.Vector3(-170, 0, -85);

function attachCameraToRig(parentGroup, posX, posY, posZ, pitchX = -0.12) {
  parentGroup.add(camera);
  camera.position.set(posX, posY, posZ);
  camera.rotation.order = "YXZ";
  camera.rotation.set(pitchX, 0, 0);
}

function isAnyOverlayOpen() {
  const photoOpen = document.getElementById("photo-dossier")?.style.display === "block";
  return dialogueActive || mobileCheckinActive || phoneActive || photoOpen;
}

function showEntryBanner(headline, subline, accentHex = "#00FFFF") {
  const banner = document.getElementById("snuck-banner");
  if (!banner) return;
  banner.style.borderColor = accentHex;
  banner.style.color = accentHex;
  banner.innerHTML = `${headline}<br><span style="font-size:0.78rem;color:#fff;">[${subline}]</span>`;
  banner.style.display = "block";
  clearTimeout(sneakBannerTimeout);
  sneakBannerTimeout = setTimeout(() => { banner.style.display = "none"; }, 3800);
}

function updateStatusHud() {
  const sHud = document.getElementById("quantum-status-hud");
  const cHud = document.getElementById("contract-hud");
  if (sHud) {
    sHud.innerText = isSelfExcluded ? "SELF-EXCLUDED" : (hasCheckedIn ? "CHECKED IN" : "UNCHECKED");
    sHud.style.color = isSelfExcluded ? "#FF4433" : (hasCheckedIn ? "#00FFFF" : "#20C20E");
  }
  if (cHud) {
    cHud.innerText = contractAccepted ? "USCSS PENUMBRA (800,000 CR)" : (contractorSpawned ? "OFFER WAITING IN ARCADE" : "NONE");
    cHud.style.color = contractAccepted ? "#FFDD00" : (contractorSpawned ? "#FFAA00" : "#668877");
  }
}

// --- PENUMBRA OS PHONE & ARCADE SLOTS ---
function showPenumbraScreen(id) {
  document.querySelectorAll("#ui-container .os-screen").forEach(s => s.classList.remove("active"));
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
}

function togglePhone(force = null) {
  phoneActive = force !== null ? force : !phoneActive;
  const ui = document.getElementById("ui-container");
  if (!ui) return;
  ui.classList.toggle("active-phone", phoneActive);
  if (phoneActive) {
    closeDialogue();
    ui.style.display = "flex";
    const lockEl = document.getElementById("phone-lockdown-overlay");
    if (lockEl) lockEl.style.display = (isSelfExcluded || hasSelfExcluded) ? "flex" : "none";
    if (!isSelfExcluded && !hasSelfExcluded) showPenumbraScreen("sc-os-start");
  } else {
    ui.style.display = "none";
  }
  refreshSpinButtonVisibility();
}

function memberSync() {
  if (isSelfExcluded) return;
  isUnlocked = true;
  const balEl = document.getElementById("ui-balance");
  if (balEl) balEl.innerText = balance;
  showPenumbraScreen("sc-dashboard");
  spinResultMsg = "PRESS SPIN (£2.00)";
  renderSlotDisplay();
}

function addFunds(amt) {
  balance += amt;
  const balEl = document.getElementById("ui-balance");
  if (balEl) balEl.innerText = balance;
  renderSlotDisplay();
}

function enterMachinePlayMode() {
  if (isSelfExcluded || balance <= 0) return;
  isUnlocked = true;
  readyToPlaySpin = true;
  togglePhone(false);
  refreshSpinButtonVisibility();
}

function submitSatseExclusion() {
  hasSelfExcluded = true;
  isSelfExcluded = true;
  hasCheckedIn = false;
  isUnlocked = false;
  readyToPlaySpin = false;
  spinResultMsg = "SELF-EXCLUDED // LOCKED";
  renderSlotDisplay();
  updateStatusHud();
  const lockEl = document.getElementById("phone-lockdown-overlay");
  if (lockEl) lockEl.style.display = "flex";
  refreshSpinButtonVisibility();

  // STORY TRIGGER: Spawn Nervous Contractor Vance inside the Arcade!
  spawnContractorInArcade();
}

function spawnContractorInArcade() {
  if (contractorSpawned) return;
  contractorSpawned = true;
  if (contractorGroup) contractorGroup.visible = true;
  if (contractorDeskGroup) contractorDeskGroup.visible = true;
  updateStatusHud();

  const threat = document.getElementById("threat-level");
  if (threat) threat.innerText = "OBJECTIVE: SPEAK TO THE NERVOUS CONTRACTOR WHO JUST APPEARED IN THE ARCADE [R]";
  showEntryBanner("SELF-EXCLUSION REGISTERED", "A NERVOUS CONTRACTOR IN THE ARCADE IS WAVING YOU OVER...", "#FFAA00");
}

// --- SECRET RECON PHOTOS & CONTRACTOR DIALOGUE ---
function openPhotoDossier() {
  const modal = document.getElementById("photo-dossier");
  const canvas = document.getElementById("photo-canvas");
  if (!modal || !canvas) return;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#040807";
  ctx.fillRect(0, 0, 520, 220);

  // Left Photo: Colossal Lost Dreadnought USCSS Penumbra
  ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 2; ctx.strokeRect(12, 12, 236, 196);
  ctx.fillStyle = "#020308"; ctx.fillRect(14, 14, 232, 192);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(18 + Math.random() * 224, 18 + Math.random() * 184, 1.5, 1.5);
  }
  ctx.fillStyle = "#1d2824"; ctx.fillRect(34, 88, 192, 42); ctx.fillRect(65, 72, 110, 18);
  ctx.fillStyle = "#ff3344"; ctx.fillRect(195, 96, 14, 8);
  ctx.fillStyle = "#00FFFF"; ctx.font = 'bold 12px "Courier New"';
  ctx.fillText("IMG_01: USCSS PENUMBRA", 22, 32);
  ctx.fillStyle = "#ffaa00"; ctx.fillText("CLASS: COLOSSAL ARK SHIP", 22, 198);

  // Right Photo: Crewman's Forearm with Player's Exact Tattoo
  ctx.strokeStyle = "#FFAA00"; ctx.strokeRect(272, 12, 236, 196);
  ctx.fillStyle = "#121614"; ctx.fillRect(274, 14, 232, 192);
  ctx.fillStyle = "#8c6d56"; ctx.fillRect(320, 55, 140, 115);
  ctx.strokeStyle = "#20C20E"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(340, 112); ctx.lineTo(375, 85); ctx.lineTo(405, 138); ctx.lineTo(440, 105);
  ctx.stroke();
  ctx.fillStyle = "#00FFFF"; ctx.beginPath(); ctx.arc(440, 105, 6, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 12px "Courier New"';
  ctx.fillText("IMG_02: CABIN SURVEILLANCE", 282, 32);
  ctx.fillStyle = "#ff3344"; ctx.fillText("TATTOO MATCH: 99.8% YOU", 282, 198);

  const cap = document.getElementById("photo-caption");
  if (cap) {
    cap.innerHTML =
      "<strong style='color:#00FFFF'>PHOTO 01:</strong> The missing <em>USCSS Penumbra</em> isn't a normal freighter—it's a city-sized ark dreadnought.<br>" +
      "<strong style='color:#FF3344'>PHOTO 02:</strong> A blurry photo taken inside the ship shows a crew member's wrist with <strong>YOUR EXACT QUANTUM-SERPENT TATTOO</strong>.";
  }
  modal.style.display = "block";
}

function closePhotoDossier() {
  const modal = document.getElementById("photo-dossier");
  if (modal) modal.style.display = "none";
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
      { label: "WHAT ARE THOSE PHOTOS YOU'RE HIDING ON THE TABLE?", action: () => { closeDialogue(); openPhotoDossier(); } },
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
  if (threat) threat.innerText = "OBJECTIVE: HEAD TO THE CORNER LAUNCH PAD (-170, -85) & BOARD THE ROCKET [R]";
  showEntryBanner("CONTRACT ACCEPTED: 800,000 CREDITS", "ORBITAL LAUNCH ROCKET DEPLOYED IN THE CORNER OF THE MAP (-170, -85)", "#00FFFF");
}

function setDialogueNode(speaker, speech, options) {
  dialogueActive = true;
  currentDialogueOptions = options;
  document.getElementById("dialogue-speaker").innerText = speaker;
  document.getElementById("dialogue-speech").innerText = `"${speech}"`;
  const box = document.getElementById("dialogue-choices");
  box.innerHTML = "";
  options.forEach((opt, i) => {
    const btn = document.createElement("button");
    btn.className = "choice-btn";
    btn.innerText = `[${i + 1}] ${opt.label}`;
    btn.onclick = opt.action;
    box.appendChild(btn);
  });
  const leave = document.createElement("button");
  leave.className = "choice-btn dismiss";
  leave.innerText = "[R] STEP AWAY";
  leave.onclick = closeDialogue;
  box.appendChild(leave);
  document.getElementById("dialogue-hud").style.display = "block";
}

function closeDialogue() {
  dialogueActive = false;
  currentDialogueOptions = [];
  const hud = document.getElementById("dialogue-hud");
  if (hud) hud.style.display = "none";
}

function toggleMobileCheckin(force = null) {
  mobileCheckinActive = force !== null ? force : !mobileCheckinActive;
  const el = document.getElementById("mobile-checkin-container");
  if (el) el.style.display = mobileCheckinActive ? "flex" : "none";
}

function triggerGateLowering() {
  hasCheckedIn = true;
  updateStatusHud();
  toggleMobileCheckin(false);
}

function renderSlotDisplay() {
  const screens = [arcadeScreen, arcadeScreen2].filter(Boolean);
  if (!screens.length) return;
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#050508"; ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "#20C20E"; ctx.lineWidth = 12; ctx.strokeRect(8, 8, 496, 492);
  ctx.fillStyle = "#20C20E"; ctx.font = 'bold 36px "Courier New"'; ctx.textAlign = "center";
  ctx.fillText("PENUMBRA SLOTS", 256, 56);
  ctx.font = 'bold 24px "Courier New"';
  ctx.fillText(`CREDITS: £${balance}`, 256, 96);
  for (let a = 0; a < 3; a++) {
    const rx = 56 + 140 * a;
    ctx.fillStyle = "#0f1a0f"; ctx.fillRect(rx, 140, 120, 160);
    ctx.strokeStyle = "#20C20E"; ctx.lineWidth = 4; ctx.strokeRect(rx, 140, 120, 160);
    ctx.fillStyle = "#fff"; ctx.font = 'bold 48px "Courier New"';
    ctx.fillText(reels[a], rx + 60, 242);
  }
  ctx.fillStyle = "#20C20E"; ctx.font = 'bold 20px "Courier New"';
  ctx.fillText(spinResultMsg, 256, 372);
  const tex = new THREE.CanvasTexture(c);
  screens.forEach(s => { s.material.map = tex; s.material.needsUpdate = true; });
}

function triggerSlotSpin() {
  if (isSpinning || !isUnlocked || balance < 2 || isSelfExcluded) return;
  isSpinning = true;
  balance -= 2;
  const balEl = document.getElementById("ui-balance");
  if (balEl) balEl.innerText = balance;
  let ticks = 0;
  const iv = setInterval(() => {
    const syms = ["🍒", "🍋", "🔔", "💎", "⭐", "7️⃣"];
    reels = [syms[Math.floor(Math.random() * 6)], syms[Math.floor(Math.random() * 6)], syms[Math.floor(Math.random() * 6)]];
    spinResultMsg = "SPINNING...";
    renderSlotDisplay();
    if (++ticks > 14) {
      clearInterval(iv);
      isSpinning = false;
      spinResultMsg = "TRY AGAIN OR SELF-EXCLUDE";
      renderSlotDisplay();
    }
  }, 80);
}

function updatePenumbraProximity(pos) {
  const machines = [penumbraGroup, penumbraGroup2].filter(Boolean);
  let minDist = Infinity;
  machines.forEach(m => { minDist = Math.min(minDist, pos.distanceTo(m.position)); });

  if (minDist < 12) {
    if (!wasInPenumbraRange) {
      wasInPenumbraRange = true;
      togglePhone(true);
    }
  } else if (minDist > 17 && wasInPenumbraRange) {
    wasInPenumbraRange = false;
    readyToPlaySpin = false;
    togglePhone(false);
  }
  refreshSpinButtonVisibility();
}

function refreshSpinButtonVisibility() {
  const btn = document.getElementById("spin-touch-btn");
  if (!btn) return;
  btn.style.display = (wasInPenumbraRange && !phoneActive && readyToPlaySpin && !isSelfExcluded && balance > 0) ? "flex" : "none";
}

function createWastelanderTextures() {
  if (sharedWastelanderTextures) return sharedWastelanderTextures;
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#162b14"; ctx.fillRect(0, 0, 512, 512);
  const camo = ["#23441e", "#2f5c27", "#0e1c0c", "#3d4538"];
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = camo[i % camo.length];
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 50, 20 + Math.random() * 40, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#d4a017"; ctx.fillRect(14, 346, 484, 32);
  ctx.fillStyle = "#20C20E"; ctx.font = 'bold 34px "Courier New"'; ctx.fillText("PENUMBRA-07", 28, 72);
  const hullTex = new THREE.CanvasTexture(c);

  const tc = document.createElement("canvas");
  tc.width = 256; tc.height = 256;
  const tCtx = tc.getContext("2d");
  tCtx.fillStyle = "#141514"; tCtx.fillRect(0, 0, 256, 256);
  const tireTex = new THREE.CanvasTexture(tc);
  sharedWastelanderTextures = { hullTex, tireTex };
  return sharedWastelanderTextures;
}

function createTarmacTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#181a1c"; ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "#0d0e10"; ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(80, 80);
  return tex;
}

function createVenueSignTexture(title, subtitle, accentHex) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#070b08"; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = accentHex; ctx.font = 'bold 34px "Courier New"'; ctx.textAlign = "center";
  ctx.fillText(title, 256, 56);
  ctx.fillStyle = "#d9e3d5"; ctx.font = 'bold 20px "Courier New"';
  ctx.fillText(subtitle, 256, 94);
  return new THREE.CanvasTexture(c);
}

function createHighStreetWorld() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(5000, 5000),
    new THREE.MeshStandardMaterial({ map: createTarmacTexture(), roughness: 0.85 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  buildableMeshes.push(ground);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(52, 860), new THREE.MeshStandardMaterial({ color: 0x0f1214 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.04, 50);
  scene.add(road);

  const dashMat = new THREE.MeshBasicMaterial({ color: 0x20C20E });
  for (let z = -360; z <= 460; z += 34) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 14), dashMat);
    dash.rotation.x = -Math.PI / 2; dash.position.set(0, 0.08, z);
    scene.add(dash);
  }

  const megaComplex = new THREE.Group();
  megaComplex.position.set(MEGA_X, 0, MEGA_CENTER_Z);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x141c18, roughness: 0.72, metalness: 0.45 });

  const localDoorZ = DOOR_OPENING_Z - MEGA_CENTER_Z;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, MEGA_HEIGHT, MEGA_DEPTH), wallMat);
  backWall.position.set(MEGA_WIDTH / 2 - WALL_THICK / 2, MEGA_HEIGHT / 2, 0);
  const farWall = new THREE.Mesh(new THREE.BoxGeometry(MEGA_WIDTH, MEGA_HEIGHT, WALL_THICK), wallMat);
  farWall.position.set(0, MEGA_HEIGHT / 2, MEGA_DEPTH / 2 - WALL_THICK / 2);
  const nearWall = new THREE.Mesh(new THREE.BoxGeometry(MEGA_WIDTH, MEGA_HEIGHT, WALL_THICK), wallMat);
  nearWall.position.set(0, MEGA_HEIGHT / 2, -MEGA_DEPTH / 2 + WALL_THICK / 2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(MEGA_WIDTH + 1.5, ROOF_THICK, MEGA_DEPTH + 1.5), wallMat);
  roof.position.set(0, MEGA_HEIGHT + ROOF_THICK / 2, 0);

  const frontWallA = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, MEGA_HEIGHT, 180), wallMat);
  frontWallA.position.set(-MEGA_WIDTH / 2 + WALL_THICK / 2, MEGA_HEIGHT / 2, localDoorZ - DOOR_HALF_WIDTH_Z - 90);
  const frontWallB = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, MEGA_HEIGHT, 440), wallMat);
  frontWallB.position.set(-MEGA_WIDTH / 2 + WALL_THICK / 2, MEGA_HEIGHT / 2, localDoorZ + DOOR_HALF_WIDTH_Z + 220);

  megaComplex.add(backWall, farWall, nearWall, roof, frontWallA, frontWallB);

  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0x881108 });
  [-155, -106, -56].forEach(bz => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6.5, 26), barrierMat);
    b.position.set(58, 3.25, bz);
    scene.add(b);
    checkInBarriers.push(b);
  });

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 5.2, 42),
    new THREE.MeshBasicMaterial({ map: createVenueSignTexture("PENUMBRA ARCADE", "CHECK IN & PLAY SLOTS", "#00FFFF") })
  );
  sign.position.set(-MEGA_WIDTH / 2 - 0.5, 22, localDoorZ);
  megaComplex.add(sign);

  scene.add(megaComplex);
  venueColliders.push(backWall, farWall, nearWall, roof, frontWallA, frontWallB);
  buildableMeshes.push(roof);

  [[-65, 1], [-48, 2]].forEach(([wz, idx]) => {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 16.5, 6.8), new THREE.MeshStandardMaterial({ color: 0x0a1c0c }));
    body.position.y = 8.25;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 7.6), new THREE.MeshBasicMaterial());
    scr.position.set(0, 9.2, 3.45);
    grp.add(body, scr);
    grp.position.set(86, 0.08, wz);
    grp.rotation.y = -Math.PI / 2;
    scene.add(grp);
    if (idx === 1) { penumbraGroup = grp; arcadeScreen = scr; }
    else { penumbraGroup2 = grp; arcadeScreen2 = scr; }
  });
  renderSlotDisplay();

  contractorDeskGroup = new THREE.Group();
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.4, 6.5), new THREE.MeshStandardMaterial({ color: 0x1b2622 }));
  desk.position.set(78, 0.7, -80);
  const folder = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.6), new THREE.MeshBasicMaterial({ color: 0xFFAA00 }));
  folder.position.set(77.5, 1.46, -78);
  contractorDeskGroup.add(desk, folder);
  contractorDeskGroup.visible = false;
  scene.add(contractorDeskGroup);

  contractorGroup = new THREE.Group();
  contractorGroup.position.set(80.2, 0, -82);
  const vTorso = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 0.8), new THREE.MeshStandardMaterial({ color: 0x2a3b30 }));
  vTorso.position.y = 2.1;
  const vHead = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0xd4b499 }));
  vHead.position.y = 3.5;
  contractorGroup.add(vTorso, vHead);
  contractorGroup.visible = false;
  scene.add(contractorGroup);

  const pad = new THREE.Mesh(new THREE.PlaneGeometry(130, 160), new THREE.MeshStandardMaterial({ color: 0x131618 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(-170, 0.03, -40);
  scene.add(pad);

  orbitalRocketGroup = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 44, 16), new THREE.MeshStandardMaterial({ color: 0xd8e2dc, metalness: 0.7 }));
  core.position.y = 26;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(4.2, 12, 16), new THREE.MeshStandardMaterial({ color: 0x181e1c }));
  nose.position.y = 54;
  orbitalRocketGroup.add(core, nose);
  [[-5.2, 0], [5.2, 0], [0, -5.2], [0, 5.2]].forEach(([bx, bz]) => {
    const booster = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 28, 12), new THREE.MeshStandardMaterial({ color: 0x181e1c }));
    booster.position.set(bx, 18, bz);
    orbitalRocketGroup.add(booster);
  });
  orbitalRocketGroup.position.copy(ROCKET_PAD_POS);
  orbitalRocketGroup.visible = false;
  scene.add(orbitalRocketGroup);
}

function buildWastelanderVehicle(group) {
  vehicleWheels = [];
  frontWheelSteerPivots = [];
  turrets = [];
  const { hullTex, tireTex } = createWastelanderTextures();
  const armorMat = new THREE.MeshPhongMaterial({ map: hullTex, emissive: 0x0b3607, emissiveIntensity: 0.35 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.05, 5.8), armorMat);
  hull.position.set(0, 1.5, 0.1);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.15, 2.2), armorMat);
  cab.position.set(0, 2.48, 0.15);
  group.add(hull, cab);

  [[-2.05, -2.05, true], [2.05, -2.05, true], [-2.15, 1.95, false], [2.15, 1.95, false]].forEach(([x, z, front]) => {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.95, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.85, 16), new THREE.MeshStandardMaterial({ map: tireTex, roughness: 0.9 }));
    tire.rotation.z = Math.PI / 2;
    pivot.add(tire); group.add(pivot);
    if (front) frontWheelSteerPivots.push(pivot);
    vehicleWheels.push(tire);
  });
}

function createSoldier() {
  const { hullTex } = createWastelanderTextures();
  const group = new THREE.Group();
  const armorMat = new THREE.MeshPhongMaterial({ map: hullTex, emissive: 0x0b3607, emissiveIntensity: 0.4 });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x161a17 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.55), armorMat); torso.position.y = 1.65;
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.66), armorMat); helmet.position.y = 2.52;
  group.add(torso, helmet);

  const leftLeg = new THREE.Group(); leftLeg.position.set(-0.26, 1.1, 0);
  const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.38), suitMat); lMesh.position.y = -0.55;
  leftLeg.add(lMesh);
  const rightLeg = new THREE.Group(); rightLeg.position.set(0.26, 1.1, 0);
  const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.38), suitMat); rMesh.position.y = -0.55;
  rightLeg.add(rMesh);
  group.add(leftLeg, rightLeg);
  group.visible = false;
  scene.add(group);
  soldierParts = { leftLeg, rightLeg };
  return group;
}

function handleUnifiedRAction() {
  if (dialogueActive) { closeDialogue(); return; }
  if (mobileCheckinActive) { toggleMobileCheckin(false); return; }
  if (document.getElementById("photo-dossier")?.style.display === "block") { closePhotoDossier(); return; }
  if (phoneActive) { togglePhone(false); return; }

  const activePos = controlMode === "soldier" ? soldierGroup.position : playerGroup.position;

  if (contractorSpawned && activePos.distanceTo(contractorPos) < 8.0) { startContractorDialogue(); return; }
  if (contractorSpawned && activePos.distanceTo(contractorPhotosPos) < 6.5) { openPhotoDossier(); return; }

  if (rocketSpawned && activePos.distanceTo(ROCKET_PAD_POS) < 28 && controlMode !== "rocket") {
    soldierGroup.visible = false;
    attachCameraToRig(orbitalRocketGroup, 0, 28, 56, -0.15);
    controlMode = "rocket";
    document.getElementById("vessel-label").innerText = "Vessel: 𝙊𝙍𝘽𝙄𝙏𝘼𝙇_𝙍𝙊𝘾𝙆𝙀𝙏 [PAD_ALPHA]";
    const threat = document.getElementById("threat-level");
    if (threat) threat.innerText = "OBJECTIVE: HOLD [W] TO LAUNCH INTO DEEP SPACE!";
    showEntryBanner("ORBITAL ROCKET BOARDED", "HOLD [W] TO IGNITE BOOSTERS AND ASCEND TO SPACE", "#00FFFF");
    return;
  }

  if (controlMode === "vehicle" || controlMode === "soldier") {
    for (const pos of [receptionZonePos, mobileZonePos, kioskZonePos]) {
      if (activePos.distanceTo(pos) < 6.5 && activePos.y < 8) { toggleMobileCheckin(true); return; }
    }
  }
  if (wasInPenumbraRange) { togglePhone(true); return; }

  if (controlMode === "vehicle") {
    soldierGroup.position.set(playerGroup.position.x - 4.2, 0, playerGroup.position.z);
    soldierGroup.rotation.set(0, yaw, 0);
    soldierGroup.visible = true;
    attachCameraToRig(soldierGroup, 0, 2.55, 3.4, -0.1);
    controlMode = "soldier";
    document.getElementById("vessel-label").innerText = "Operative: 𝙋𝙀𝙉𝙐𝙈𝘽𝙍𝘼_𝙍𝙀𝘾𝙊𝙉 [INFANTRY]";
  } else if (controlMode === "soldier" && !window.PENUMBRA_SHIP?.active && soldierGroup.position.distanceTo(playerGroup.position) < 12) {
    soldierGroup.visible = false;
    attachCameraToRig(playerGroup, 0, 4.4, 8.2, -0.14);
    controlMode = "vehicle";
    document.getElementById("vessel-label").innerText = "Vessel: 𝙋𝙀𝙉𝙐𝙈𝘽𝙍𝘼 [QUANTUM_HIGH_STREET]";
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  else document.exitFullscreen().catch(() => {});
}
function toggleTouchPad() {
  document.getElementById("touch-crosshair").classList.toggle("visible");
}

function checkCollision(pos, isSoldier = false) {
  if (window.PENUMBRA_SHIP?.active) return false;
  const halfW = isSoldier ? 0.65 : 1.75;
  const box = new THREE.Box3(new THREE.Vector3(pos.x - halfW, 0.2, pos.z - halfW), new THREE.Vector3(pos.x + halfW, 3.0, pos.z + halfW));
  for (const w of cachedObstacleBounds) if (box.intersectsBox(w)) return true;
  if (!hasCheckedIn || isSelfExcluded) {
    for (const b of checkInBarriers) if (b.position.y > -4 && box.intersectsBox(new THREE.Box3().setFromObject(b))) return true;
  }
  return false;
}

function animate() {
  requestAnimationFrame(animate);

  checkInBarriers.forEach(b => {
    const targetY = (hasCheckedIn && !isSelfExcluded) ? -7.5 : 3.25;
    b.position.y = THREE.MathUtils.lerp(b.position.y, targetY, 0.08);
  });

  raycaster.setFromCamera(pointerNDC, camera);
  const aimPt = new THREE.Vector3();
  raycaster.ray.at(240, aimPt);

  const turnInput = !isAnyOverlayOpen() ? ((keys["KeyA"] ? 1 : 0) - (keys["KeyD"] ? 1 : 0)) : 0;
  const promptEl = document.getElementById("interact-prompt");

  if (controlMode === "vehicle") {
    const fwd = !isAnyOverlayOpen() ? ((keys["KeyW"] ? 1 : 0) - (keys["KeyS"] ? 1 : 0)) : 0;
    if (turnInput !== 0) yaw += turnInput * turnSpeed * (fwd < 0 ? -1 : 1);
    playerGroup.rotation.y = yaw;
    if (fwd !== 0) {
      const dir = new THREE.Vector3(0, 0, -fwd).multiplyScalar(boatSpeed).applyQuaternion(playerGroup.quaternion);
      if (!checkCollision({ x: playerGroup.position.x + dir.x, z: playerGroup.position.z }, false)) playerGroup.position.x += dir.x;
      if (!checkCollision({ x: playerGroup.position.x, z: playerGroup.position.z + dir.z }, false)) playerGroup.position.z += dir.z;
      vehicleWheels.forEach(w => { w.rotation.x -= fwd * 0.22; });
    }
    frontWheelSteerPivots.forEach(p => { p.rotation.y = turnInput * 0.42; });
    updatePenumbraProximity(playerGroup.position);

    spotLight.position.copy(playerGroup.position).add(new THREE.Vector3(0, 3.2, 0));
    spotLight.target.position.copy(aimPt);
    spotLight.target.updateMatrixWorld();

    if (rocketSpawned && playerGroup.position.distanceTo(ROCKET_PAD_POS) < 28) {
      promptEl.innerText = "[R] BOARD ORBITAL ROCKET"; promptEl.style.display = "block";
    } else {
      promptEl.style.display = "none";
    }
  } else if (controlMode === "soldier") {
    if (turnInput !== 0) yaw += turnInput * turnSpeed * 1.15;
    soldierGroup.rotation.y = yaw;
    const sprint = (keys["ShiftLeft"] || keys["ShiftRight"]) ? 1.65 : 1.0;
    const fwd = !isAnyOverlayOpen() ? ((keys["KeyW"] ? 1 : 0) - (keys["KeyS"] ? 1 : 0)) : 0;
    if (fwd !== 0) {
      const dir = new THREE.Vector3(0, 0, -fwd).multiplyScalar(0.65 * sprint).applyQuaternion(soldierGroup.quaternion);
      if (!checkCollision({ x: soldierGroup.position.x + dir.x, z: soldierGroup.position.z }, true)) soldierGroup.position.x += dir.x;
      if (!checkCollision({ x: soldierGroup.position.x, z: soldierGroup.position.z + dir.z }, true)) soldierGroup.position.z += dir.z;
      soldierWalkPhase += 0.22 * sprint;
      soldierParts.leftLeg.rotation.x = Math.sin(soldierWalkPhase) * 0.65;
      soldierParts.rightLeg.rotation.x = -Math.sin(soldierWalkPhase) * 0.65;
    }
    if (!window.PENUMBRA_SHIP?.active) updatePenumbraProximity(soldierGroup.position);
    spotLight.position.copy(soldierGroup.position).add(new THREE.Vector3(0, 2.2, 0));
    spotLight.target.position.copy(aimPt);
    spotLight.target.updateMatrixWorld();

    if (contractorSpawned && soldierGroup.position.distanceTo(contractorPos) < 8.0 && !isAnyOverlayOpen()) {
      promptEl.innerText = "[R] SPEAK TO CONTRACTOR VANCE"; promptEl.style.display = "block";
    } else if (contractorSpawned && soldierGroup.position.distanceTo(contractorPhotosPos) < 6.5 && !isAnyOverlayOpen()) {
      promptEl.innerText = "[R] INSPECT SECRET RECON PHOTOS"; promptEl.style.display = "block";
    } else if (rocketSpawned && soldierGroup.position.distanceTo(ROCKET_PAD_POS) < 26) {
      promptEl.innerText = "[R] BOARD ORBITAL ROCKET"; promptEl.style.display = "block";
    } else if (!window.PENUMBRA_SHIP?.active && soldierGroup.position.distanceTo(playerGroup.position) < 12) {
      promptEl.innerText = "[R] ENTER WASTELANDER"; promptEl.style.display = "block";
    } else {
      promptEl.style.display = "none";
    }
  } else if (controlMode === "rocket") {
    promptEl.style.display = "none";
    if (!window.PENUMBRA_SHIP?.active) {
      if (keys["KeyW"]) {
        rocketVelocityY = Math.min(3.4, rocketVelocityY + 0.045);
        orbitalRocketGroup.position.y += rocketVelocityY;
        orbitalRocketGroup.position.x = ROCKET_PAD_POS.x + (Math.random() - 0.5) * 0.25;
      }
      if (orbitalRocketGroup.position.y > 260 && window.PENUMBRA_SHIP) {
        window.PENUMBRA_SHIP.enterOrbit();
        controlMode = "space_flight";
        yaw = 0;
      }
    }
  } else if (controlMode === "space_flight") {
    if (turnInput !== 0) yaw += turnInput * 0.025;
    orbitalRocketGroup.rotation.set(-Math.PI / 2, yaw, 0);
    if (keys["KeyW"]) orbitalRocketGroup.position.add(new THREE.Vector3(0, 0, -2.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    if (keys["KeyS"]) orbitalRocketGroup.position.add(new THREE.Vector3(0, 0, 1.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    if (orbitalRocketGroup.position.distanceTo(new THREE.Vector3(0, 22, -785)) < 45 && window.PENUMBRA_SHIP) {
      window.PENUMBRA_SHIP.dockInsideHangar();
    }
  }

  renderer.render(scene, camera);
}

function init() {
  clock = new THREE.Clock();
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x090b0a, 0.0012);

  camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.1, 5000);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById("container").appendChild(renderer.domElement);

  createHighStreetWorld();
  cachedObstacleBounds = venueColliders.map(m => { m.updateWorldMatrix(true, false); return new THREE.Box3().setFromObject(m); });

  playerGroup = new THREE.Group();
  buildWastelanderVehicle(playerGroup);
  playerGroup.position.set(0, 0, -145);
  scene.add(playerGroup);
  attachCameraToRig(playerGroup, 0, 4.4, 8.2, -0.14);

  soldierGroup = createSoldier();
  updateStatusHud();

  const spinBtn = document.getElementById("spin-touch-btn");
  if (spinBtn) {
    spinBtn.addEventListener("mousedown", e => { e.stopPropagation(); triggerSlotSpin(); });
    spinBtn.addEventListener("touchstart", e => { e.stopPropagation(); triggerSlotSpin(); }, { passive: true });
  }

  spotLight = new THREE.SpotLight(0x20C20E, 55, 450, Math.PI / 7.5, 0.2, 1.5);
  scene.add(spotLight, spotLight.target, new THREE.AmbientLight(0x3a403c));

  document.querySelectorAll(".pad-btn[data-key]").forEach(btn => {
    const code = btn.getAttribute("data-key");
    btn.addEventListener("touchstart", e => { e.preventDefault(); keys[code] = true; btn.classList.add("active"); }, { passive: false });
    btn.addEventListener("touchend", e => { e.preventDefault(); keys[code] = false; btn.classList.remove("active"); }, { passive: false });
  });
  const actBtn = document.getElementById("pad-act");
  if (actBtn) actBtn.addEventListener("touchstart", e => { e.preventDefault(); handleUnifiedRAction(); }, { passive: false });

  window.addEventListener("mousemove", e => { pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1; pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1; });
  window.addEventListener("keydown", e => {
    keys[e.code] = true;
    if (dialogueActive && !e.repeat) {
      if (e.code === "Digit1" && currentDialogueOptions[0]) currentDialogueOptions[0].action();
      if (e.code === "Digit2" && currentDialogueOptions[1]) currentDialogueOptions[1].action();
    }
    if (e.code === "KeyR" && !e.repeat) handleUnifiedRAction();
  });
  window.addEventListener("keyup", e => { keys[e.code] = false; });
  window.addEventListener("resize", () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  animate();
}

init();
