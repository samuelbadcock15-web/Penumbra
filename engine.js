// =========================================================================
// CORE ENGINE: WASTELANDER, MARINE, ROCKET LAUNCH & DREADNOUGHT FLIGHT
// =========================================================================
let scene, camera, renderer, clock, playerGroup, spotLight;
let buildableMeshes = [], venueColliders = [], checkInBarriers = [], turrets = [], keys = {};
let projectiles = [], yaw = 0, lastFireTime = 0, isAimFiring = false;
let controlMode = "vehicle"; // 'vehicle' | 'soldier' | 'rocket' | 'space_flight'
let soldierGroup = null, soldierParts = null, soldierWalkPhase = 0;
let vehicleWheels = [], frontWheelSteerPivots = [], cachedObstacleBounds = [];
let rocketVelocityY = 0;

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(0, 0);

function attachCameraToRig(parent, x, y, z, pitch = -0.12) {
  parent.add(camera);
  camera.position.set(x, y, z);
  camera.rotation.order = "YXZ";
  camera.rotation.set(pitch, 0, 0);
}

function getNearestStation(pos) {
  if (pos.y > 8) return null;
  const list = [
    { id: "reception", pos: receptionZonePos, label: "[R] SPEAK TO RECEPTIONIST" },
    { id: "mobile",    pos: mobileZonePos,    label: "[R] QUICK CHECK-IN" },
    { id: "kiosk",     pos: kioskZonePos,     label: "[R] QUICK CHECK-IN" }
  ];
  for (const s of list) if (pos.distanceTo(s.pos) < 6.5) return s;
  return null;
}

function buildWastelanderVehicle(group) {
  const { hullTex, tireTex } = createWastelanderTextures();
  const armorMat = new THREE.MeshPhongMaterial({ map: hullTex, emissive: 0x0b3607, emissiveIntensity: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c211d, metalness: 0.8 });
  const tireMat = new THREE.MeshStandardMaterial({ map: tireTex, roughness: 0.9 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.05, 5.8), armorMat);
  hull.position.set(0, 1.5, 0.1);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.15, 2.2), armorMat);
  cab.position.set(0, 2.48, 0.15);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 0.15), new THREE.MeshBasicMaterial({ color: 0x00FFFF }));
  visor.position.set(0, 2.62, -0.96);
  group.add(hull, cab, visor);

  [[-2.05, -2.05, true], [2.05, -2.05, true], [-2.15, 1.95, false], [2.15, 1.95, false]].forEach(([x, z, front]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.95, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.85, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    pivot.add(tire);
    group.add(pivot);
    if (front) frontWheelSteerPivots.push(pivot);
    vehicleWheels.push(tire);
  });

  [[-1.95, 2.35, 0.15], [1.95, 2.35, 0.15]].forEach(([x, y, z]) => {
    const tBase = new THREE.Group();
    tBase.position.set(x, y, z);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -1.1;
    tBase.add(barrel);
    group.add(tBase);
    turrets.push(tBase);
  });
}

function createSoldier() {
  const { hullTex } = createWastelanderTextures();
  const group = new THREE.Group();
  const armorMat = new THREE.MeshPhongMaterial({ map: hullTex, emissive: 0x0b3607, emissiveIntensity: 0.4 });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x161a17 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x00FFFF });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.55), armorMat);
  torso.position.y = 1.65;
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.66), armorMat);
  helmet.position.y = 2.52;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.08), visorMat);
  visor.position.set(0, 2.54, -0.32);
  group.add(torso, helmet, visor);

  const leftLeg = new THREE.Group(); leftLeg.position.set(-0.26, 1.1, 0);
  const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.38), suitMat); lMesh.position.y = -0.55;
  leftLeg.add(lMesh);

  const rightLeg = new THREE.Group(); rightLeg.position.set(0.26, 1.1, 0);
  const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.38), suitMat); rMesh.position.y = -0.55;
  rightLeg.add(rMesh);

  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 1.4), new THREE.MeshStandardMaterial({ color: 0x222724 }));
  rifle.position.set(0.42, 1.88, -0.75);
  group.add(leftLeg, rightLeg, rifle);

  group.visible = false;
  scene.add(group);
  soldierParts = { leftLeg, rightLeg, rifle };
  return group;
}

function handleUnifiedRAction() {
  if (dialogueActive) { closeDialogue(); return; }
  if (mobileCheckinActive) { toggleMobileCheckin(false); return; }
  if (document.getElementById("photo-dossier")?.style.display === "block") { closePhotoDossier(); return; }
  if (phoneActive) { togglePhone(false); return; }

  const activePos = controlMode === "soldier" ? soldierGroup.position : playerGroup.position;

  // 1. Contractor Vance & Secret Recon Photos inside the Arcade
  if (contractorSpawned && activePos.distanceTo(contractorPos) < 7.5) {
    startContractorDialogue();
    return;
  }
  if (contractorSpawned && activePos.distanceTo(contractorPhotosPos) < 6.5) {
    openPhotoDossier();
    return;
  }

  // 2. Board Orbital Rocket on the Corner Pad (-170, 40)
  if (rocketSpawned && activePos.distanceTo(ROCKET_PAD_POS) < 26 && controlMode !== "rocket") {
    soldierGroup.visible = false;
    attachCameraToRig(orbitalRocketGroup, 0, 28, 56, -0.15);
    controlMode = "rocket";
    document.getElementById("vessel-label").innerText = "Vessel: 𝙊𝙍𝘽𝙄𝙏𝘼𝙇_𝙍𝙊𝘾𝙆𝙀𝙏 [IGNITION_READY]";
    document.getElementById("threat-level").innerText =
      "OBJECTIVE: HOLD [W] TO IGNITE MAIN THRUSTERS & LAUNCH INTO SPACE!";
    showEntryBanner("ORBITAL ROCKET BOARDED", "HOLD [W] TO LAUNCH INTO DEEP SPACE", "#00FFFF");
    return;
  }

  // 3. Check-In Lanes & Penumbra Slot Terminals
  const station = getNearestStation(activePos);
  if (station) {
    toggleMobileCheckin(true);
    return;
  }
  if (wasInPenumbraRange) {
    togglePhone(true);
    return;
  }

  // 4. Exit / Enter Wastelander Interceptor
  if (controlMode === "vehicle") {
    soldierGroup.position.set(playerGroup.position.x - 4.2, 0, playerGroup.position.z);
    soldierGroup.rotation.set(0, yaw, 0);
    soldierGroup.visible = true;
    attachCameraToRig(soldierGroup, 0, 2.55, 3.4, -0.1);
    controlMode = "soldier";
    document.getElementById("vessel-label").innerText = "Operative: 𝙆𝘼𝙀𝙇𝙀𝙉_𝙑𝙀𝙓 [ON_FOOT]";
  } else if (controlMode === "soldier" && !window.PENUMBRA_SHIP.active && soldierGroup.position.distanceTo(playerGroup.position) < 12) {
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

function init() {
  clock = new THREE.Clock();
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x090b0a, 0.0012);

  camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.1, 5000);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById("container").appendChild(renderer.domElement);

  createHighStreetWorld();
  cachedObstacleBounds = venueColliders.map(m => new THREE.Box3().setFromObject(m));

  playerGroup = new THREE.Group();
  buildWastelanderVehicle(playerGroup);
  playerGroup.position.set(0, 0, -145);
  scene.add(playerGroup);
  attachCameraToRig(playerGroup, 0, 4.4, 8.2, -0.14);

  soldierGroup = createSoldier();
  updateStatusHud();

  const spinBtn = document.getElementById("spin-touch-btn");
  spinBtn.addEventListener("mousedown", e => { e.stopPropagation(); triggerSlotSpin(); });
  spinBtn.addEventListener("touchstart", e => { e.stopPropagation(); triggerSlotSpin(); }, { passive: true });

  spotLight = new THREE.SpotLight(0x20C20E, 55, 450, Math.PI / 7.5, 0.2, 1.5);
  scene.add(spotLight, spotLight.target, new THREE.AmbientLight(0x3a403c));

  document.querySelectorAll(".pad-btn[data-key]").forEach(btn => {
    const code = btn.getAttribute("data-key");
    btn.addEventListener("touchstart", e => { e.preventDefault(); keys[code] = true; btn.classList.add("active"); }, { passive: false });
    btn.addEventListener("touchend", e => { e.preventDefault(); keys[code] = false; btn.classList.remove("active"); }, { passive: false });
  });
  document.getElementById("pad-act").addEventListener("touchstart", e => { e.preventDefault(); handleUnifiedRAction(); }, { passive: false });
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) toggleTouchPad();

  window.addEventListener("mousemove", e => {
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  });
  window.addEventListener("mousedown", e => {
    if (e.button === 0 && !e.target.closest("button") && !isAnyOverlayOpen()) isAimFiring = true;
  });
  window.addEventListener("mouseup", () => { isAimFiring = false; });
  window.addEventListener("keydown", e => {
    keys[e.code] = true;
    if (dialogueActive && !e.repeat) {
      if (e.code === "Digit1" && currentDialogueOptions[0]) currentDialogueOptions[0].action();
      if (e.code === "Digit2" && currentDialogueOptions[1]) currentDialogueOptions[1].action();
    }
    if (e.code === "KeyR" && !e.repeat) handleUnifiedRAction();
  });
  window.addEventListener("keyup", e => { keys[e.code] = false; });
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  animate();
}

function checkCollision(pos, isSoldier) {
  if (window.PENUMBRA_SHIP.active) return false;
  const halfW = isSoldier ? 0.65 : 1.75;
  const box = new THREE.Box3(
    new THREE.Vector3(pos.x - halfW, 0.2, pos.z - halfW),
    new THREE.Vector3(pos.x + halfW, 3.0, pos.z + halfW)
  );
  for (const w of cachedObstacleBounds) if (box.intersectsBox(w)) return true;
  if (!hasCheckedIn || isSelfExcluded) {
    for (const b of checkInBarriers) {
      if (b.position.y > -4 && box.intersectsBox(new THREE.Box3().setFromObject(b))) return true;
    }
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

  let turn = 0;
  if (!isAnyOverlayOpen()) {
    if (keys["KeyA"]) turn += 1;
    if (keys["KeyD"]) turn -= 1;
  }

  const promptEl = document.getElementById("interact-prompt");

  if (controlMode === "vehicle") {
    const fwd = !isAnyOverlayOpen() ? (keys["KeyW"] ? 1 : 0) - (keys["KeyS"] ? 1 : 0) : 0;
    if (turn !== 0) yaw += turn * 0.045 * (fwd < 0 ? -1 : 1);
    playerGroup.rotation.y = yaw;
    if (fwd !== 0) {
      const dir = new THREE.Vector3(0, 0, -fwd).multiplyScalar(2.2).applyQuaternion(playerGroup.quaternion);
      if (!checkCollision({ x: playerGroup.position.x + dir.x, z: playerGroup.position.z }, false)) playerGroup.position.x += dir.x;
      if (!checkCollision({ x: playerGroup.position.x, z: playerGroup.position.z + dir.z }, false)) playerGroup.position.z += dir.z;
      vehicleWheels.forEach(w => { w.rotation.x -= fwd * 0.22; });
    }
    frontWheelSteerPivots.forEach(p => { p.rotation.y = turn * 0.4; });
    turrets.forEach(t => t.lookAt(aimPt));
    updatePenumbraProximity(playerGroup.position);

    spotLight.position.copy(playerGroup.position).add(new THREE.Vector3(0, 3.2, 0));
    spotLight.target.position.copy(aimPt);
    spotLight.target.updateMatrixWorld();

    const st = getNearestStation(playerGroup.position);
    if (rocketSpawned && playerGroup.position.distanceTo(ROCKET_PAD_POS) < 26) {
      promptEl.innerText = "[R] BOARD ORBITAL ROCKET"; promptEl.style.display = "block";
    } else if (st && !isAnyOverlayOpen()) {
      promptEl.innerText = st.label; promptEl.style.display = "block";
    } else {
      promptEl.style.display = "none";
    }
  } else if (controlMode === "soldier") {
    if (turn !== 0) yaw += turn * 0.05;
    soldierGroup.rotation.y = yaw;
    const fwd = !isAnyOverlayOpen() ? (keys["KeyW"] ? 1 : 0) - (keys["KeyS"] ? 1 : 0) : 0;
    if (fwd !== 0) {
      const dir = new THREE.Vector3(0, 0, -fwd).multiplyScalar(0.65).applyQuaternion(soldierGroup.quaternion);
      if (!checkCollision({ x: soldierGroup.position.x + dir.x, z: soldierGroup.position.z }, true)) soldierGroup.position.x += dir.x;
      if (!checkCollision({ x: soldierGroup.position.x, z: soldierGroup.position.z + dir.z }, true)) soldierGroup.position.z += dir.z;
      soldierWalkPhase += 0.22;
      soldierParts.leftLeg.rotation.x = Math.sin(soldierWalkPhase) * 0.65;
      soldierParts.rightLeg.rotation.x = -Math.sin(soldierWalkPhase) * 0.65;
    }
    if (!window.PENUMBRA_SHIP.active) updatePenumbraProximity(soldierGroup.position);
    spotLight.position.copy(soldierGroup.position).add(new THREE.Vector3(0, 2.2, 0));
    spotLight.target.position.copy(aimPt);
    spotLight.target.updateMatrixWorld();

    const st = getNearestStation(soldierGroup.position);
    if (contractorSpawned && soldierGroup.position.distanceTo(contractorPos) < 7.5 && !isAnyOverlayOpen()) {
      promptEl.innerText = "[R] SPEAK TO CONTRACTOR VANCE"; promptEl.style.display = "block";
    } else if (contractorSpawned && soldierGroup.position.distanceTo(contractorPhotosPos) < 6.5 && !isAnyOverlayOpen()) {
      promptEl.innerText = "[R] INSPECT SECRET RECON PHOTOS"; promptEl.style.display = "block";
    } else if (rocketSpawned && soldierGroup.position.distanceTo(ROCKET_PAD_POS) < 24) {
      promptEl.innerText = "[R] BOARD ORBITAL ROCKET"; promptEl.style.display = "block";
    } else if (st && !isAnyOverlayOpen()) {
      promptEl.innerText = st.label; promptEl.style.display = "block";
    } else {
      promptEl.style.display = "none";
    }
  } else if (controlMode === "rocket") {
    promptEl.style.display = "none";
    if (!window.PENUMBRA_SHIP.active) {
      if (keys["KeyW"]) {
        rocketVelocityY = Math.min(3.4, rocketVelocityY + 0.045);
        orbitalRocketGroup.position.y += rocketVelocityY;
        orbitalRocketGroup.position.x = -170 + (Math.random() - 0.5) * 0.25; // Liftoff rumble
      }
      if (orbitalRocketGroup.position.y > 260) {
        window.PENUMBRA_SHIP.enterOrbit();
        controlMode = "space_flight";
        yaw = 0;
      }
    }
  } else if (controlMode === "space_flight") {
    // Flying Orbital Shuttle in Deep Space toward the Colossal USCSS Penumbra
    if (turn !== 0) yaw += turn * 0.025;
    orbitalRocketGroup.rotation.set(-Math.PI / 2, yaw, 0);
    if (keys["KeyW"]) orbitalRocketGroup.position.add(new THREE.Vector3(0, 0, -2.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    if (keys["KeyS"]) orbitalRocketGroup.position.add(new THREE.Vector3(0, 0, 1.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));

    // Check Docking Bay Entry on the USCSS Penumbra
    if (orbitalRocketGroup.position.distanceTo(new THREE.Vector3(0, 22, -785)) < 45) {
      window.PENUMBRA_SHIP.dockInsideHangar();
    }
  }

  renderer.render(scene, camera);
}

init();
