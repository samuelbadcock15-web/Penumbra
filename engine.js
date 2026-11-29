// =========================================================================
// COMPLETE ENGINE: WASTELANDER, MARINE, JET, HELI, ROCKET & DREADNOUGHT
// =========================================================================
let scene, camera, renderer, clock, playerGroup, hull, spotLight;
let buildableMeshes = [], venueColliders = [], checkInBarriers = [], heliRotors = [], turrets = [], keys = {};
let projectiles = [], explosionParticles = [];
let gameActive = true, yaw = 0, lastFireTime = 0, isAimFiring = false;

let controlMode = "vehicle"; // 'vehicle' | 'soldier' | 'jet' | 'heli' | 'rocket' | 'space_flight'
let soldierGroup = null, soldierParts = null, soldierWalkPhase = 0, rifleRecoilOffset = 0;
let singleJet = null, jetPitch = 0, jetRoll = 0, jetSpeed = 0;
let singleHeli = null, heliSpeed = 0, heliVerticalSpeed = 0, heliPitch = 0, heliRoll = 0;
let vehicleWheels = [], frontWheelSteerPivots = [], vehicleChassisGroup = null, whipAntenna = null, driftSmokePuffs = [], driftSmokeTimer = 0;
let cachedObstacleBounds = [];
let rocketVelocityY = 0;

const boatSpeed = 2.2, turnSpeed = 0.045;
const raycaster = new THREE.Raycaster(), pointerNDC = new THREE.Vector2(0, 0);

function attachCameraToRig(parentGroup, posX, posY, posZ, pitchX = -0.12) {
  parentGroup.add(camera);
  camera.position.set(posX, posY, posZ);
  camera.rotation.order = "YXZ";
  camera.rotation.set(pitchX, 0, 0);
}

function getNearestStation(pos) {
  if (pos.y > 8) return null;
  const stations = [
    { id: "reception", pos: receptionZonePos, label: "[R] SPEAK TO RECEPTIONIST" },
    { id: "mobile",    pos: mobileZonePos,    label: "[R] MOBILE CHECK-IN" },
    { id: "kiosk",     pos: kioskZonePos,     label: "[R] USE KIOSK TOUCH SCREEN" }
  ];
  for (const s of stations) {
    if (pos.distanceTo(s.pos) < 6.5) return s;
  }
  return null;
}

function buildWastelanderVehicle(group) {
  vehicleWheels = [];
  frontWheelSteerPivots = [];
  turrets = [];

  const { hullTex, tireTex } = createWastelanderTextures();
  const armorMat = new THREE.MeshPhongMaterial({ map: hullTex, emissive: 0x0b3607, emissiveIntensity: 0.35, shininess: 35 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1c211d, roughness: 0.55, metalness: 0.8 });
  const rustIronMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.75, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xb8c4ba, roughness: 0.2, metalness: 0.95 });
  const neonGreenMat = new THREE.MeshBasicMaterial({ color: 0x20C20E });
  const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x00FFFF });
  const amberLightMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
  const tireRubberMat = new THREE.MeshStandardMaterial({ map: tireTex, roughness: 0.9, metalness: 0.1 });

  vehicleChassisGroup = new THREE.Group();
  group.add(vehicleChassisGroup);

  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 6.2), darkSteelMat);
  bellyPan.position.set(0, 0.85, 0);
  vehicleChassisGroup.add(bellyPan);

  [-1.3, 1.3].forEach(rx => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 6.6), rustIronMat);
    rail.position.set(rx, 1.0, 0);
    vehicleChassisGroup.add(rail);
  });

  hull = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.05, 5.8), armorMat);
  hull.position.set(0, 1.5, 0.1);
  vehicleChassisGroup.add(hull);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.65, 2.3), armorMat);
  hood.position.set(0, 1.85, -1.75);
  hood.rotation.x = 0.06;
  vehicleChassisGroup.add(hood);

  const blowerBlock = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 1.25), chromeMat);
  blowerBlock.position.set(0, 2.32, -1.75);
  vehicleChassisGroup.add(blowerBlock);

  const ramBumper = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.65, 0.55), rustIronMat);
  ramBumper.position.set(0, 1.15, -3.25);
  vehicleChassisGroup.add(ramBumper);

  [-1.7, -0.85, 0, 0.85, 1.7].forEach((sx, idx) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 5), chromeMat);
    spike.rotation.x = -Math.PI / 2;
    spike.position.set(sx, 1.15 + (idx % 2 === 0 ? 0.12 : -0.12), -3.8);
    vehicleChassisGroup.add(spike);
  });

  [-1.55, -0.95, 0.95, 1.55].forEach(lx => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 10), amberLightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 1.55, -3.15);
    vehicleChassisGroup.add(lamp);
  });

  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.15, 2.2), armorMat);
  cab.position.set(0, 2.48, 0.15);
  const windshieldVisor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 0.15), cyanGlowMat);
  windshieldVisor.position.set(0, 2.62, -0.96);
  windshieldVisor.rotation.x = -0.2;
  vehicleChassisGroup.add(cab, windshieldVisor);

  whipAntenna = new THREE.Group();
  whipAntenna.position.set(-1.3, 3.05, 1.1);
  const whipRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 2.6, 6), chromeMat);
  whipRod.position.y = 1.3;
  const whipTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), neonGreenMat);
  whipTip.position.y = 2.6;
  whipAntenna.add(whipRod, whipTip);
  vehicleChassisGroup.add(whipAntenna);

  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.55, 16), tireRubberMat);
  spareTire.rotation.x = 0.45;
  spareTire.position.set(-0.65, 2.35, 2.1);
  const jerryCan = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.45), new THREE.MeshStandardMaterial({ color: 0x8a1c14, roughness: 0.5 }));
  jerryCan.position.set(0.85, 2.35, 2.25);
  vehicleChassisGroup.add(spareTire, jerryCan);

  [-1.35, 1.35].forEach(ex => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.1, 8), rustIronMat);
    stack.position.set(ex, 2.55, 1.35);
    stack.rotation.x = -0.15;
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.12), tailLightMat);
    tailLamp.position.set(ex * 0.9, 1.45, 3.02);
    vehicleChassisGroup.add(stack, tailLamp);
  });

  [
    { x: -2.05, z: -2.05, front: true,  radius: 0.92 },
    { x:  2.05, z: -2.05, front: true,  radius: 0.92 },
    { x: -2.15, z:  1.95, front: false, radius: 1.05 },
    { x:  2.15, z:  1.95, front: false, radius: 1.05 }
  ].forEach(wc => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, wc.radius, wc.z);
    group.add(steerPivot);
    if (wc.front) frontWheelSteerPivots.push(steerPivot);

    const wheelMesh = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wc.radius, wc.radius, 0.85, 18), tireRubberMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wc.radius * 0.52, wc.radius * 0.52, 0.88, 12), rustIronMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(wc.radius * 0.22, wc.radius * 0.22, 0.94, 8), neonGreenMat);
    hub.rotation.z = Math.PI / 2;
    wheelMesh.add(tire, rim, hub);
    steerPivot.add(wheelMesh);
    vehicleWheels.push({ mesh: wheelMesh, radius: wc.radius, isRear: !wc.front, xOffset: wc.x, zOffset: wc.z });
  });

  [[-1.95, 2.35, 0.15], [1.95, 2.35, 0.15]].forEach(p => {
    const tBase = new THREE.Group();
    tBase.position.set(p[0], p[1], p[2]);
    const barrelGroup = new THREE.Group();
    [-0.16, 0.16].forEach(bx => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 8), chromeMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0, -1.35);
      barrelGroup.add(barrel);
    });
    tBase.add(barrelGroup);
    vehicleChassisGroup.add(tBase);
    turrets.push({ base: tBase, barrel: barrelGroup });
  });
}

function createSoldier() {
  const { hullTex } = createWastelanderTextures();
  const group = new THREE.Group();
  const armorMat = new THREE.MeshPhongMaterial({ map: hullTex, emissive: 0x0b3607, emissiveIntensity: 0.4, shininess: 30 });
  const undersuitMat = new THREE.MeshStandardMaterial({ color: 0x161a17, roughness: 0.8 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x00FFFF });
  const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x222724, roughness: 0.35, metalness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.55), armorMat);
  torso.position.y = 1.65;
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.66), armorMat);
  helmet.position.y = 2.52;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.08), visorMat);
  visor.position.set(0, 2.54, -0.32);
  group.add(torso, helmet, visor);

  const leftLeg = new THREE.Group(); leftLeg.position.set(-0.26, 1.1, 0);
  const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.38), undersuitMat); lMesh.position.y = -0.55;
  leftLeg.add(lMesh);

  const rightLeg = new THREE.Group(); rightLeg.position.set(0.26, 1.1, 0);
  const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.38), undersuitMat); rMesh.position.y = -0.55;
  rightLeg.add(rMesh);
  group.add(leftLeg, rightLeg);

  const rifleGroup = new THREE.Group();
  rifleGroup.position.set(0.42, 1.88, -0.15);
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 1.35), gunMetalMat);
  receiver.position.z = -0.55;
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.03, -2.05);
  rifleGroup.add(receiver, muzzlePoint);
  group.add(rifleGroup);

  group.visible = false;
  scene.add(group);
  soldierParts = { leftLeg, rightLeg, rifleGroup, muzzlePoint };
  return group;
}

function createParkedJet(x, z, rotY) {
  const jet = new THREE.Group();
  const fuselageMat = new THREE.MeshStandardMaterial({ color: 0x2c3630, roughness: 0.35, metalness: 0.75 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x163814, roughness: 0.5, metalness: 0.5 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x007788, emissiveIntensity: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 13), fuselageMat); body.position.set(0, 2.4, 0);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.5, 4), trimMat); nose.rotation.set(-Math.PI / 2, Math.PI / 4, 0); nose.position.set(0, 2.4, -9.2);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 4.2), canopyMat); canopy.position.set(0, 3.6, -2.5);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 5.2), trimMat); wing.position.set(0, 2.3, 1.2);
  jet.add(body, nose, canopy, wing);
  jet.position.set(x, 0, z);
  jet.rotation.y = rotY;
  scene.add(jet);
  singleJet = jet;
}

function createParkedHelicopter(x, z, rotY) {
  const heli = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x183d14, roughness: 0.55, metalness: 0.45 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x111412, roughness: 0.4, metalness: 0.8 });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 7.5), bodyMat); cabin.position.set(0, 2.6, -0.5);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 8.5), bodyMat); boom.position.set(0, 3.0, 7.2);
  const mainRotor = new THREE.Group(); mainRotor.position.set(0, 5.0, 0);
  mainRotor.add(new THREE.Mesh(new THREE.BoxGeometry(19, 0.12, 0.55), rotorMat), new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 19), rotorMat));
  const tailRotor = new THREE.Group(); tailRotor.position.set(0.45, 4.4, 11.2);
  tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 0.3), rotorMat));
  heli.add(cabin, boom, mainRotor, tailRotor);
  heliRotors.push({ main: mainRotor, tail: tailRotor, owner: heli });
  heli.position.set(x, 0, z);
  heli.rotation.y = rotY;
  scene.add(heli);
  singleHeli = heli;
}

function getAimPointFromPointer() {
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(buildableMeshes.concat(venueColliders), true);
  if (hits.length > 0) return hits[0].point;
  const pt = new THREE.Vector3();
  raycaster.ray.at(260, pt);
  return pt;
}

function fireCurrentWeapon() {
  if (!gameActive || isAnyOverlayOpen()) return;
  const now = Date.now();
  const aimPoint = getAimPointFromPointer();
  if (controlMode === "vehicle") {
    if (now - lastFireTime < 160) return;
    lastFireTime = now;
    turrets.forEach(t => {
      const origin = new THREE.Vector3();
      t.barrel.getWorldPosition(origin);
      const dir = aimPoint.clone().sub(origin).normalize();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.1), new THREE.MeshBasicMaterial({ color: 0x00FFFF }));
      b.position.copy(origin); b.lookAt(origin.clone().add(dir));
      b.userData = { velocity: dir.multiplyScalar(5.5), life: 110 };
      scene.add(b); projectiles.push(b);
    });
  } else if (controlMode === "soldier") {
    if (now - lastFireTime < 110) return;
    lastFireTime = now;
    rifleRecoilOffset = 0.26;
    const origin = new THREE.Vector3();
    soldierParts.muzzlePoint.getWorldPosition(origin);
    const dir = aimPoint.clone().sub(origin).normalize();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.1), new THREE.MeshBasicMaterial({ color: 0x20C20E }));
    b.position.copy(origin); b.lookAt(origin.clone().add(dir));
    b.userData = { velocity: dir.multiplyScalar(6.4), life: 105 };
    scene.add(b); projectiles.push(b);
  }
}

function handleUnifiedRAction() {
  if (dialogueActive) { closeDialogue(); return; }
  if (mobileCheckinActive) { toggleMobileCheckin(false); return; }
  if (document.getElementById("photo-dossier")?.style.display === "block") { closePhotoDossier(); return; }
  if (phoneActive) { togglePhone(false); return; }

  const activePos = controlMode === "soldier" ? soldierGroup.position : playerGroup.position;

  // 1. Contractor Vance & Secret Recon Photos inside the Arcade (after Self-Exclusion!)
  if (contractorSpawned && activePos.distanceTo(contractorPos) < 8.0) {
    startContractorDialogue();
    return;
  }
  if (contractorSpawned && activePos.distanceTo(contractorPhotosPos) < 6.5) {
    openPhotoDossier();
    return;
  }

  // 2. Board Orbital Rocket in Corner Pad (-170, 40)
  if (rocketSpawned && activePos.distanceTo(ROCKET_PAD_POS) < 28 && controlMode !== "rocket") {
    soldierGroup.visible = false;
    attachCameraToRig(orbitalRocketGroup, 0, 28, 56, -0.15);
    controlMode = "rocket";
    document.getElementById("vessel-label").innerText = "Vessel: 𝙊𝙍𝘽𝙄𝙏𝘼𝙇_𝙍𝙊𝘾𝙆𝙀𝙏 [PAD_ALPHA]";
    document.getElementById("threat-level").innerText = "OBJECTIVE: HOLD [W] TO LAUNCH INTO DEEP SPACE!";
    showEntryBanner("ORBITAL ROCKET BOARDED", "HOLD [W] TO IGNITE BOOSTERS AND ASCEND TO SPACE", "#00FFFF");
    return;
  }

  // 3. Check-in stations & Penumbra Slots
  if (controlMode === "vehicle" || controlMode === "soldier") {
    const st = getNearestStation(activePos);
    if (st) { toggleMobileCheckin(true); return; }
  }
  if (wasInPenumbraRange) { togglePhone(true); return; }

  // 4. Vehicle <-> Soldier <-> Jet / Helicopter transitions
  if (controlMode === "vehicle") {
    soldierGroup.position.set(playerGroup.position.x - 4.2, 0, playerGroup.position.z);
    soldierGroup.rotation.set(0, yaw, 0);
    soldierGroup.visible = true;
    attachCameraToRig(soldierGroup, 0, 2.55, 3.4, -0.1);
    controlMode = "soldier";
    document.getElementById("vessel-label").innerText = "Operative: 𝙋𝙀𝙉𝙐𝙈𝘽𝙍𝘼_𝙍𝙀𝘾𝙊𝙉 [INFANTRY]";
  } else if (controlMode === "soldier" && !window.PENUMBRA_SHIP.active) {
    const distJet = singleJet ? soldierGroup.position.distanceTo(singleJet.position) : 999;
    const distHeli = singleHeli ? soldierGroup.position.distanceTo(singleHeli.position) : 999;
    const distCar = soldierGroup.position.distanceTo(playerGroup.position);
    const minD = Math.min(distJet, distHeli, distCar);
    if (minD > 14) return;

    soldierGroup.visible = false;
    if (distJet === minD) {
      yaw = singleJet.rotation.y; attachCameraToRig(singleJet, 0, 4.8, 13.5, -0.08); controlMode = "jet";
      document.getElementById("vessel-label").innerText = "Aircraft: VIPER-1 [ROCKET_INTERCEPTOR]";
    } else if (distHeli === minD) {
      yaw = singleHeli.rotation.y; attachCameraToRig(singleHeli, 0, 5.5, 14.5, -0.1); controlMode = "heli";
      document.getElementById("vessel-label").innerText = "Aircraft: CHOPPER-1 [GUNSHIP_TRANSPORT]";
    } else {
      attachCameraToRig(playerGroup, 0, 4.4, 8.2, -0.14); controlMode = "vehicle";
      document.getElementById("vessel-label").innerText = "Vessel: 𝙋𝙀𝙉𝙐𝙈𝘽𝙍𝘼 [QUANTUM_HIGH_STREET]";
    }
  } else if (controlMode === "jet" && singleJet && singleJet.position.y <= 4) {
    singleJet.position.y = 0; soldierGroup.position.set(singleJet.position.x - 5.5, 0, singleJet.position.z);
    soldierGroup.visible = true; attachCameraToRig(soldierGroup, 0, 2.55, 3.4, -0.1); controlMode = "soldier";
  } else if (controlMode === "heli" && singleHeli && singleHeli.position.y <= 3.5) {
    singleHeli.position.y = 0; soldierGroup.position.set(singleHeli.position.x - 5.5, 0, singleHeli.position.z);
    soldierGroup.visible = true; attachCameraToRig(soldierGroup, 0, 2.55, 3.4, -0.1); controlMode = "soldier";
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
  createParkedJet(-170, -5, 0);
  createParkedHelicopter(-170, 85, 0);

  cachedObstacleBounds = venueColliders.map(m => { m.updateWorldMatrix(true, false); return new THREE.Box3().setFromObject(m); });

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

  window.addEventListener("mousemove", e => { pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1; pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1; });
  window.addEventListener("mousedown", e => { if (e.button === 0 && !e.target.closest("button") && !isAnyOverlayOpen()) isAimFiring = true; });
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
  window.addEventListener("resize", () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  animate();
}

function checkCollision(pos, isSoldier = false) {
  if (window.PENUMBRA_SHIP.active) return false;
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

  if (isAimFiring && !isAnyOverlayOpen()) fireCurrentWeapon();
  const aimPt = getAimPointFromPointer();

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.position.add(p.userData.velocity);
    if (--p.userData.life <= 0) { scene.remove(p); projectiles.splice(i, 1); }
  }

  heliRotors.forEach(r => {
    const active = controlMode === "heli" && singleHeli === r.owner;
    r.main.rotation.y += active ? 0.32 : 0.03;
    r.tail.rotation.x += active ? 0.45 : 0.09;
  });

  let turnInput = !isAnyOverlayOpen() ? (keys["KeyA"] ? 1 : 0) - (keys["KeyD"] ? 1 : 0) : 0;
  const promptEl = document.getElementById("interact-prompt");

  if (controlMode === "vehicle") {
    const fwd = !isAnyOverlayOpen() ? (keys["KeyW"] ? 1 : 0) - (keys["KeyS"] ? 1 : 0) : 0;
    if (turnInput !== 0) yaw += turnInput * turnSpeed * (fwd < 0 ? -1 : 1);
    playerGroup.rotation.y = yaw;
    if (fwd !== 0) {
      const dir = new THREE.Vector3(0, 0, -fwd).multiplyScalar(boatSpeed).applyQuaternion(playerGroup.quaternion);
      if (!checkCollision({ x: playerGroup.position.x + dir.x, z: playerGroup.position.z }, false)) playerGroup.position.x += dir.x;
      if (!checkCollision({ x: playerGroup.position.x, z: playerGroup.position.z + dir.z }, false)) playerGroup.position.z += dir.z;
      vehicleWheels.forEach(w => { w.mesh.rotation.x -= fwd * 0.22; });
    }
    frontWheelSteerPivots.forEach(p => { p.rotation.y = turnInput * 0.42; });
    turrets.forEach(t => t.base.lookAt(aimPt));
    updatePenumbraProximity(playerGroup.position);

    spotLight.position.copy(playerGroup.position).add(new THREE.Vector3(0, 3.2, 0));
    spotLight.target.position.copy(aimPt);
    spotLight.target.updateMatrixWorld();

    const st = getNearestStation(playerGroup.position);
    if (rocketSpawned && playerGroup.position.distanceTo(ROCKET_PAD_POS) < 28) {
      promptEl.innerText = "[R] BOARD ORBITAL ROCKET"; promptEl.style.display = "block";
    } else if (st && !isAnyOverlayOpen()) {
      promptEl.innerText = st.label; promptEl.style.display = "block";
    } else {
      promptEl.style.display = "none";
    }
  } else if (controlMode === "soldier") {
    if (turnInput !== 0) yaw += turnInput * turnSpeed * 1.15;
    soldierGroup.rotation.y = yaw;
    const sprint = (keys["ShiftLeft"] || keys["ShiftRight"]) ? 1.65 : 1.0;
    const fwd = !isAnyOverlayOpen() ? (keys["KeyW"] ? 1 : 0) - (keys["KeyS"] ? 1 : 0) : 0;
    if (fwd !== 0) {
      const dir = new THREE.Vector3(0, 0, -fwd).multiplyScalar(0.65 * sprint).applyQuaternion(soldierGroup.quaternion);
      if (!checkCollision({ x: soldierGroup.position.x + dir.x, z: soldierGroup.position.z }, true)) soldierGroup.position.x += dir.x;
      if (!checkCollision({ x: soldierGroup.position.x, z: soldierGroup.position.z + dir.z }, true)) soldierGroup.position.z += dir.z;
      soldierWalkPhase += 0.22 * sprint;
      soldierParts.leftLeg.rotation.x = Math.sin(soldierWalkPhase) * 0.65;
      soldierParts.rightLeg.rotation.x = -Math.sin(soldierWalkPhase) * 0.65;
    }
    if (!window.PENUMBRA_SHIP.active) updatePenumbraProximity(soldierGroup.position);
    spotLight.position.copy(soldierGroup.position).add(new THREE.Vector3(0, 2.2, 0));
    spotLight.target.position.copy(aimPt);
    spotLight.target.updateMatrixWorld();

    const st = getNearestStation(soldierGroup.position);
    if (contractorSpawned && soldierGroup.position.distanceTo(contractorPos) < 8.0 && !isAnyOverlayOpen()) {
      promptEl.innerText = "[R] SPEAK TO CONTRACTOR VANCE"; promptEl.style.display = "block";
    } else if (contractorSpawned && soldierGroup.position.distanceTo(contractorPhotosPos) < 6.5 && !isAnyOverlayOpen()) {
      promptEl.innerText = "[R] INSPECT SECRET RECON PHOTOS"; promptEl.style.display = "block";
    } else if (rocketSpawned && soldierGroup.position.distanceTo(ROCKET_PAD_POS) < 26) {
      promptEl.innerText = "[R] BOARD ORBITAL ROCKET"; promptEl.style.display = "block";
    } else if (st && !isAnyOverlayOpen()) {
      promptEl.innerText = st.label; promptEl.style.display = "block";
    } else if (!window.PENUMBRA_SHIP.active && soldierGroup.position.distanceTo(playerGroup.position) < 12) {
      promptEl.innerText = "[R] ENTER WASTELANDER"; promptEl.style.display = "block";
    } else {
      promptEl.style.display = "none";
    }
  } else if (controlMode === "jet" && singleJet) {
    if (keys["KeyW"]) jetSpeed = Math.min(5.4, jetSpeed + 0.045);
    else if (keys["KeyS"]) jetSpeed = Math.max(-1.4, jetSpeed - 0.065);
    else jetSpeed = THREE.MathUtils.lerp(jetSpeed, 0, 0.012);
    if (turnInput !== 0) yaw += turnInput * 0.038;
    const vSpd = keys["KeyQ"] ? 0.45 : (keys["KeyE"] && singleJet.position.y > 0 ? -0.45 : (jetSpeed >= 2.35 ? 0.22 : 0));
    singleJet.rotation.set(0, yaw, turnInput * 0.45);
    const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    singleJet.position.x += fwd.x * jetSpeed; singleJet.position.z += fwd.z * jetSpeed;
    singleJet.position.y = Math.max(0, Math.min(420, singleJet.position.y + vSpd));
  } else if (controlMode === "heli" && singleHeli) {
    const vSpd = keys["KeyQ"] ? 0.55 : (keys["KeyE"] ? -0.55 : 0);
    const fwdIn = (keys["KeyW"] ? 1 : 0) - (keys["KeyS"] ? 1 : 0);
    heliSpeed = THREE.MathUtils.lerp(heliSpeed, fwdIn * 3.2, 0.08);
    if (turnInput !== 0) yaw += turnInput * 0.04;
    singleHeli.rotation.set(-fwdIn * 0.18, yaw, turnInput * 0.26);
    const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    singleHeli.position.x += fwd.x * heliSpeed; singleHeli.position.z += fwd.z * heliSpeed;
    singleHeli.position.y = Math.max(0, Math.min(350, singleHeli.position.y + vSpd));
  } else if (controlMode === "rocket") {
    promptEl.style.display = "none";
    if (!window.PENUMBRA_SHIP.active) {
      if (keys["KeyW"]) {
        rocketVelocityY = Math.min(3.4, rocketVelocityY + 0.045);
        orbitalRocketGroup.position.y += rocketVelocityY;
        orbitalRocketGroup.position.x = ROCKET_PAD_POS.x + (Math.random() - 0.5) * 0.25;
      }
      if (orbitalRocketGroup.position.y > 260) {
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
    if (orbitalRocketGroup.position.distanceTo(new THREE.Vector3(0, 22, -785)) < 45) {
      window.PENUMBRA_SHIP.dockInsideHangar();
    }
  }

  renderer.render(scene, camera);
}

init();
