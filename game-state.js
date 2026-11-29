// =========================================================================
// SHARED GAME STATE, DOM / HUD / DIALOGUE / EXCLUSION & MISSION FLOW
// =========================================================================

const MEGA_X = 86;
const MEGA_CENTER_Z = -106;
const MEGA_WIDTH = 72;
const MEGA_DEPTH = 148;
const MEGA_HEIGHT = 28;
const WALL_THICK = 2.0;
const ROOF_THICK = 1.6;
const ROOF_TOP_Y = MEGA_HEIGHT + ROOF_THICK;
const DOOR_OPENING_Z = -106;
const DOOR_HALF_WIDTH_Z = 5.5;

let scene = null;
let camera = null;
let renderer = null;
let clock = null;
let spotLight = null;

let playerGroup = null;
let vehicleChassisGroup = null;
let hull = null;
let whipAntenna = null;
let vehicleWheels = [];
let frontWheelSteerPivots = [];

let soldierGroup = null;
let soldierParts = null;
let soldierWalkPhase = 0;
let rifleRecoilOffset = 0;

let singleJet = null;
let jetSpeed = 0;
let jetPitch = 0;
let jetRoll = 0;

let singleHeli = null;
let heliRotors = [];
let heliSpeed = 0;
let heliPitch = 0;
let heliRoll = 0;
let heliVerticalSpeed = 0;

let controlMode = 'vehicle';
let yaw = 0;
const boatSpeed = 1.45;
const turnSpeed = 0.042;
const keys = {};

let projectiles = [];
let explosionParticles = [];
let lastFireTime = 0;
let isMobileDevice = false;

let venueColliders = [];
let buildableMeshes = [];
let cachedObstacleBounds = [];
let checkInBarriers = [];

let penumbraGroup = null;
let penumbraGroup2 = null;
let arcadeScreen = null;
let arcadeScreen2 = null;
let redemptionGroup = null;
let redemptionScreen = null;

let balance = 100;
let reels = ['🍒', '🍋', '🔔'];
let isSpinning = false;
let spinResultMsg = 'INSERT COIN OR SPIN (£10)';
let hasCheckedIn = false;
let isMember = false;
let membershipNumber = '';
let isSelfExcluded = false;
let hasSelfExcluded = false;
let isUnlocked = false;
let hasVisitedPenumbra = false;

let guestVoucherHeld = 0;
let guestCashHeld = 0;
let guestVoucherValue = 20;
let voucherAvailableToCollect = false;
let cashOnFloorAvailable = false;
let cashOnFloorAmount = 0;

let phoneActive = false;
let mobileCheckinActive = false;
let kioskTouchActive = false;
let kioskScreenState = 'start';
let kioskUserType = 'guest';
let kioskScanStep = 0;
let kioskHitRegions = [];
let kioskScreenCanvas = null;
let kioskScreenTexture = null;
let kioskScreenMesh = null;
let kioskCameraLens = null;
let kioskCameraFlashLight = null;

let receptionMonitorCanvas = null;
let receptionMonitorTexture = null;
let showMemberDossierOnMonitor = false;

let dialogueActive = false;
let currentDialogueOptions = [];
let bannerTimeoutId = null;

let hasCrowbar = false;
let heldCrowbarMesh = null;
let backCrowbarGroup = null;
let roofCrowbarGroup = null;
let backCrowbarWorldPos = new THREE.Vector3(124, 0, -98);
let roofCrowbarWorldPos = new THREE.Vector3(86, ROOF_TOP_Y, -90);
let crowbarSwingTimer = 0;

let fireExitOpen = false;
let fireExitPivot = null;
let fireExitDoorMesh = null;
let fireExitLatchMesh = null;
let fireExitTargetAngle = 0;
let pendingFireExitPryDelay = 0;

let roofHatchOpen = false;
let roofHatchPivot = null;
let roofHatchLidMesh = null;
let roofHatchTargetAngle = 0;
let pendingRoofHatchPryDelay = 0;
let roofHatchWorldPos = new THREE.Vector3(86, ROOF_TOP_Y, -106);

let hasRappelGear = false;
let rappelRopeGroup = null;
let isRappelling = false;
let rappelTargetY = 0;
let ropeCutPending = false;
let ropeSeveredAndFalling = false;
let ropeFallVelY = 0;
let ropeFadeOpacity = 1.0;

let receptionZonePos = new THREE.Vector3(48, 0, -124);
let mobileZonePos = new THREE.Vector3(48, 0, -106);
let kioskZonePos = new THREE.Vector3(48, 0, -88);
let leftSneakGapPos = new THREE.Vector3(48, 0, -135);
let rightSneakGapPos = new THREE.Vector3(48, 0, -76);
let hasSneakedThrough = false;
let lastSneakTriggerTime = 0;
let lastAircraftFlyThroughTime = 0;
let hasBrokenIn = false;

// Mission stranger, alien photo, airport rocket & space station state
let missionManGroup = null;
let missionManSpawned = false;
let missionManPos = new THREE.Vector3(62, 0, -106);
let alienPhotoMesh = null;
let missionCreditsOffer = 800000;
let missionAccepted = false;
let missionLiedAboutFlying = false;

let rocketGroup = null;
let rocketPos = new THREE.Vector3(240, 0, -106);
let rocketSpeed = 0;
let rocketClimbSpeed = 0;
let spaceStationGroup = null;
let spaceStationPos = new THREE.Vector3(240, 145, -106);
let reachedSpaceStation = false;

const pointerNDC = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();

function detectMobilePlayer() {
    isMobileDevice = (
        ('ontouchstart' in window) ||
        (navigator.maxTouchPoints > 0) ||
        window.innerWidth <= 900
    );
}

function updateMobileControlVisibility() {
    const pad = document.getElementById('touch-crosshair');
    if (!pad) return;
    const anyOverlay = isAnyOverlayOpen();
    if (anyOverlay) {
        pad.style.display = 'none';
    } else if (pad.classList.contains('visible') || isMobileDevice) {
        pad.style.display = 'flex';
    } else {
        pad.style.display = 'none';
    }
}

function isAnyOverlayOpen() {
    return Boolean(phoneActive || mobileCheckinActive || kioskTouchActive || dialogueActive);
}

function getActiveRigObject() {
    if (controlMode === 'soldier' && soldierGroup) return soldierGroup;
    if (controlMode === 'jet' && singleJet) return singleJet;
    if (controlMode === 'heli' && singleHeli) return singleHeli;
    if (controlMode === 'rocket' && rocketGroup) return rocketGroup;
    return playerGroup;
}

function getActivePlayerPos() {
    const rig = getActiveRigObject();
    return rig ? rig.position.clone() : new THREE.Vector3(16, 0, -106);
}

function attachCameraToRig(rig, x, y, z, rotX) {
    if (!camera || !rig) return;
    rig.add(camera);
    camera.position.set(x, y, z);
    camera.rotation.set(rotX, 0, 0);
}

function updatePointerFromClientXY(clientX, clientY) {
    pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
}

function getAimPointFromPointer() {
    const rig = getActiveRigObject();
    const fallback = rig
        ? rig.position.clone().add(new THREE.Vector3(-Math.sin(yaw) * 40, 2, -Math.cos(yaw) * 40))
        : new THREE.Vector3(86, 2, -106);
    if (!camera || !scene) return fallback;

    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    for (const h of hits) {
        if (h.object && h.distance > 1.5 && h.distance < 400) {
            return h.point.clone();
        }
    }
    return raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 65);
}

function updateTorchAim(aimPoint) {
    if (!spotLight || !spotLight.target || !aimPoint) return;
    spotLight.target.position.copy(aimPoint);
    spotLight.target.updateMatrixWorld();
}

function updateStatusHud() {
    const statusEl = document.getElementById('status-hud');
    if (!statusEl) return;

    const excludedFlag = Boolean(isSelfExcluded || hasSelfExcluded);
    const statusText = excludedFlag
        ? '<span style="color:#ff3b30;font-weight:bold;">SELF-EXCLUDED</span>'
        : (hasCheckedIn
            ? `<span style="color:#20c20e;font-weight:bold;">CHECKED IN (${isMember ? 'MEMBER' : 'GUEST'})</span>`
            : '<span style="color:#ffaa00;">UNCHECKED</span>');

    const missionText = missionAccepted
        ? ` | MISSION: ${missionCreditsOffer.toLocaleString()} CR${reachedSpaceStation ? ' (STATION REACHED)' : ''}`
        : '';

    statusEl.innerHTML =
        `CREDITS: £${balance} | STATUS: ${statusText}` +
        (guestVoucherHeld > 0 ? ` | VOUCHER: £${guestVoucherHeld}` : '') +
        (guestCashHeld > 0 ? ` | CASH: £${guestCashHeld}` : '') +
        (hasCrowbar ? ' | [CROWBAR]' : '') +
        (hasRappelGear ? ' | [RAPPEL]' : '') +
        missionText;
}

function updatePenumbraHud() {
    const penEl = document.getElementById('penumbra-hud');
    if (!penEl) return;
    penEl.innerText =
        `PENUMBRA SLOTS: £${balance} | ` +
        ((isSelfExcluded || hasSelfExcluded) ? 'LOCKED (SELF-EXCLUDED)' : (isUnlocked ? 'UNLOCKED' : 'CHECK-IN REQUIRED'));
}

function showEntryBanner(title, subtitle = '', borderColor = '#00FFFF', bgColor = 'rgba(0, 20, 30, 0.94)') {
    const banner = document.getElementById('entry-banner');
    const titleEl = document.getElementById('entry-banner-title');
    const subEl = document.getElementById('entry-banner-sub');
    if (!banner || !titleEl) return;

    titleEl.innerText = title;
    if (subEl) {
        subEl.innerText = subtitle;
        subEl.style.display = subtitle ? 'block' : 'none';
    }
    banner.style.borderColor = borderColor;
    banner.style.background = bgColor;
    banner.style.display = 'block';

    if (bannerTimeoutId) clearTimeout(bannerTimeoutId);
    bannerTimeoutId = setTimeout(() => {
        banner.style.display = 'none';
    }, 3400);
}

function setDialogueNode(speaker, text, options = []) {
    dialogueActive = true;
    currentDialogueOptions = options;
    updateMobileControlVisibility();

    const box = document.getElementById('dialogue-box');
    const spEl = document.getElementById('dialogue-speaker');
    const txEl = document.getElementById('dialogue-text');
    const optsEl = document.getElementById('dialogue-options');
    if (!box || !txEl || !optsEl) return;

    if (spEl) spEl.innerText = speaker || 'SYSTEM';
    txEl.innerText = text || '';
    optsEl.innerHTML = '';

    options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'dialogue-opt-btn';
        btn.innerHTML = `[${idx + 1}] ${opt.label}`;
        btn.onclick = (e) => {
            e.stopPropagation();
            opt.action();
        };
        optsEl.appendChild(btn);
    });

    box.style.display = 'block';
}

function closeDialogue() {
    dialogueActive = false;
    currentDialogueOptions = [];
    const box = document.getElementById('dialogue-box');
    if (box) box.style.display = 'none';
    updateMobileControlVisibility();
}

function setReceptionMemberRecordVisible(visible) {
    showMemberDossierOnMonitor = Boolean(visible);
    if (typeof renderReceptionMonitor === 'function') {
        renderReceptionMonitor();
    }
}

function togglePhone(forceState) {
    phoneActive = typeof forceState === 'boolean' ? forceState : !phoneActive;
    const ui = document.getElementById('ui-container');
    if (ui) ui.style.display = phoneActive ? 'flex' : 'none';
    updateMobileControlVisibility();
}

function openSatsePortalInPhone() {
    togglePhone(true);
    const screen = document.getElementById('phone-screen');
    if (screen) {
        screen.innerHTML = `
            <div style="padding:12px;color:#e0f7fa;font-family:'Courier New',monospace;font-size:12px;">
                <div style="color:#00ffff;font-weight:bold;margin-bottom:8px;">NATIONAL SELF-EXCLUSION PORTAL</div>
                <p style="margin:0 0 10px 0;line-height:1.4;">Register a national self-exclusion to lock gambling access across participating venues.</p>
                <button id="confirm-satse-btn" style="width:100%;padding:10px;background:#ff3b30;color:#fff;border:none;font-weight:bold;cursor:pointer;border-radius:4px;">
                    CONFIRM EXCLUSION
                </button>
                <button id="close-satse-btn" style="width:100%;margin-top:8px;padding:8px;background:#1a2a33;color:#a8dadc;border:1px solid #335;cursor:pointer;border-radius:4px;">
                    CANCEL
                </button>
            </div>
        `;
        const confirmBtn = document.getElementById('confirm-satse-btn');
        const closeBtn = document.getElementById('close-satse-btn');
        if (confirmBtn) confirmBtn.onclick = () => submitSatseExclusion();
        if (closeBtn) closeBtn.onclick = () => togglePhone(false);
    }
}

function submitSatseExclusion() {
    isSelfExcluded = true;
    hasSelfExcluded = true;
    isUnlocked = false;
    spinResultMsg = 'SELF-EXCLUDED — ACCESS DENIED';
    setReceptionMemberRecordVisible(true);
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    updateStatusHud();
    updatePenumbraHud();
    showEntryBanner(
        'SELF-EXCLUSION REGISTERED',
        'NATIONAL REGISTRY UPDATED // ACCESS LOCKED',
        '#FF3B30',
        'rgba(35, 6, 6, 0.95)'
    );

    setTimeout(() => {
        triggerMissionManAfterExclusion();
    }, 350);
}

function spawnAlienPhotoDrop() {
    if (!scene || !missionManGroup) return;
    if (alienPhotoMesh) {
        scene.remove(alienPhotoMesh);
        alienPhotoMesh = null;
    }

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#07140d';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#20c20e';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 120);

    ctx.fillStyle = '#39ff14';
    ctx.beginPath();
    ctx.ellipse(64, 62, 26, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(53, 56, 7, 11, -0.35, 0, Math.PI * 2);
    ctx.ellipse(75, 56, 7, 11, 0.35, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    alienPhotoMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.08, 1.1),
        new THREE.MeshBasicMaterial({ map: tex })
    );
    alienPhotoMesh.position.set(
        missionManGroup.position.x - 1.4,
        0.15,
        missionManGroup.position.z + 1.2
    );
    scene.add(alienPhotoMesh);

    setTimeout(() => {
        if (alienPhotoMesh && scene) {
            scene.remove(alienPhotoMesh);
            alienPhotoMesh = null;
        }
    }, 1400);
}

function triggerMissionManAfterExclusion() {
    const pPos = getActivePlayerPos();
    missionManPos.set(pPos.x + 6, Math.max(0, pPos.y), pPos.z - 2);

    if (!missionManGroup && typeof buildMissionManAndRocket === 'function') {
        buildMissionManAndRocket();
    } else if (missionManGroup) {
        missionManGroup.position.copy(missionManPos);
        missionManGroup.visible = true;
    }
    missionManSpawned = true;

    phoneActive = false;
    const phoneUi = document.getElementById('ui-container');
    if (phoneUi) phoneUi.style.display = 'none';
    const lockOverlay = document.getElementById('phone-lockdown-overlay');
    if (lockOverlay) lockOverlay.style.display = 'none';
    const spinBtn = document.getElementById('spin-touch-btn');
    if (spinBtn) spinBtn.style.display = 'none';
    toggleMobileCheckin(false);
    toggleKioskTouch(false);

    startMissionManIntro();
}

function startMissionManIntro() {
    setDialogueNode(
        'STRANGER',
        'Been playing long?',
        [
            { label: "I'M FINE", action: missionManPitch },
            { label: 'YOU KNOW HOW IT GOES', action: missionManPitch },
            { label: 'NOT GREAT ACTUALLY', action: missionManPitch }
        ]
    );
}

function missionManPitch() {
    spawnAlienPhotoDrop();
    setDialogueNode(
        'STRANGER',
        "I have a mission for you worth 800,000 credits. *A picture of an alien slips from his pocket—he quickly picks it up and hides it.* There is some lost company property. I was scheduled to be the pilot, but I ermm... can't make it. They won't notice another pilot as long as you can fly.",
        [
            { label: 'YES', action: () => missionManFlyResponse(false) },
            { label: '<span style="color:#ff3b30">NO (LIE)</span>', action: () => missionManFlyResponse(true) }
        ]
    );
}

function missionManFlyResponse(lied) {
    missionLiedAboutFlying = lied;
    missionAccepted = true;
    updateStatusHud();
    const openingLine = lied
        ? "I'm sure I've seen you flying..."
        : 'Ok. Deal.';

    setDialogueNode(
        'STRANGER',
        `${openingLine} You need to travel over to the rocket at the airport. Head over there, get in the rocket, and fly it up to the space station.`,
        [
            {
                label: 'HEAD TO THE AIRPORT ROCKET',
                action: () => {
                    closeDialogue();
                    showEntryBanner(
                        'MISSION ACTIVE // 800,000 CR',
                        'TRAVEL TO THE ROCKET AT THE AIRPORT & FLY TO THE SPACE STATION',
                        '#00FFFF',
                        'rgba(0, 20, 30, 0.94)'
                    );
                }
            }
        ]
    );
}

function toggleMobileCheckin(forceState) {
    mobileCheckinActive = typeof forceState === 'boolean' ? forceState : !mobileCheckinActive;
    const modal = document.getElementById('mobile-checkin-modal');
    if (modal) modal.style.display = mobileCheckinActive ? 'flex' : 'none';
    updateMobileControlVisibility();
}

function toggleKioskTouch(forceState) {
    kioskTouchActive = typeof forceState === 'boolean' ? forceState : !kioskTouchActive;
    if (kioskTouchActive) {
        kioskScreenState = 'start';
        kioskScanStep = 0;
    }
    if (typeof renderKioskTouchScreen === 'function') {
        renderKioskTouchScreen();
    }
    updateMobileControlVisibility();
}

function startKioskScanSequence() {
    if (kioskScanStep >= 5) {
        kioskScreenState = (isSelfExcluded || hasSelfExcluded) ? 'denied' : 'success';
        if (kioskCameraFlashLight) {
            kioskCameraFlashLight.intensity = 4.0;
            setTimeout(() => { if (kioskCameraFlashLight) kioskCameraFlashLight.intensity = 0; }, 140);
        }
        if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
        return;
    }
    setTimeout(() => {
        if (!kioskTouchActive || kioskScreenState !== 'scanning') return;
        kioskScanStep++;
        if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
        startKioskScanSequence();
    }, 350);
}

function handleKioskScreenClick(clientX, clientY) {
    if (!kioskScreenMesh || !camera || isAnyOverlayOpen()) return false;
    updatePointerFromClientXY(clientX, clientY);
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObject(kioskScreenMesh, false);
    if (!hits.length || !hits[0].uv) return false;

    const canvasX = hits[0].uv.x * 512;
    const canvasY = (1 - hits[0].uv.y) * 384;

    if (!kioskTouchActive) {
        toggleKioskTouch(true);
        return true;
    }

    for (const r of kioskHitRegions) {
        if (canvasX >= r.x && canvasX <= r.x + r.w && canvasY >= r.y && canvasY <= r.y + r.h) {
            r.action();
            return true;
        }
    }
    return true;
}

function handleSceneObjectClick(clientX, clientY) {
    if (!camera || !scene || isAnyOverlayOpen()) return false;
    updatePointerFromClientXY(clientX, clientY);
    raycaster.setFromCamera(pointerNDC, camera);

    const targets = [penumbraGroup, penumbraGroup2, redemptionGroup].filter(Boolean);
    if (!targets.length) return false;

    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return false;

    const pPos = getActivePlayerPos();
    if (pPos.distanceTo(hits[0].point) < 28) {
        triggerSlotSpin();
        return true;
    }
    return false;
}

function triggerSlotSpin() {
    if (isSpinning) return;
    if (isSelfExcluded || hasSelfExcluded) {
        spinResultMsg = 'SELF-EXCLUDED — CANNOT PLAY';
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
        updatePenumbraHud();
        return;
    }
    if (!hasCheckedIn && !isUnlocked) {
        spinResultMsg = 'COMPLETE CHECK-IN FIRST';
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
        updatePenumbraHud();
        return;
    }
    if (balance < 10) {
        spinResultMsg = 'INSUFFICIENT CREDITS (£10)';
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
        return;
    }

    isSpinning = true;
    balance -= 10;
    spinResultMsg = 'SPINNING...';
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    updateStatusHud();
    updatePenumbraHud();

    const syms = ['🍒', '🍋', '🔔', '💎', '7️⃣'];
    let ticks = 0;
    const iv = setInterval(() => {
        ticks++;
        reels = [
            syms[Math.floor(Math.random() * syms.length)],
            syms[Math.floor(Math.random() * syms.length)],
            syms[Math.floor(Math.random() * syms.length)]
        ];
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();

        if (ticks >= 8) {
            clearInterval(iv);
            isSpinning = false;
            if (reels[0] === reels[1] && reels[1] === reels[2]) {
                balance += 60;
                guestVoucherHeld += 20;
                spinResultMsg = 'JACKPOT! +£60 & £20 VOUCHER';
            } else if (reels[0] === reels[1] || reels[1] === reels[2]) {
                balance += 20;
                spinResultMsg = 'PAIR WIN! +£20 CREDITS';
            } else {
                spinResultMsg = 'NO WIN — SPIN AGAIN (£10)';
            }
            if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
            updateStatusHud();
            updatePenumbraHud();
        }
    }, 90);
}

function getNearestStation(pos) {
    const stations = [
        { id: 'reception', pos: receptionZonePos, radius: 9, label: '[R] RECEPTION DESK CHECK-IN' },
        { id: 'mobile', pos: mobileZonePos, radius: 9, label: '[R] MOBILE CHECK-IN PYLON' },
        { id: 'kiosk', pos: kioskZonePos, radius: 9, label: '[R] SELF-EXCLUSION KIOSK' }
    ];
    for (const s of stations) {
        if (pos.distanceTo(s.pos) <= s.radius) return s;
    }
    return null;
}

function openStationInteraction(stationId) {
    if (stationId === 'kiosk') {
        toggleKioskTouch(true);
        return;
    }
    if (stationId === 'mobile') {
        setDialogueNode(
            'MOBILE CHECK-IN',
            'Use your device to verify entry or open the National Self-Exclusion Portal.',
            [
                {
                    label: 'OPEN NATIONAL SELF-EXCLUSION PORTAL',
                    action: () => {
                        closeDialogue();
                        openSatsePortalInPhone();
                    }
                },
                {
                    label: 'COMPLETE GUEST CHECK-IN',
                    action: () => {
                        hasCheckedIn = true;
                        isUnlocked = true;
                        updateStatusHud();
                        updatePenumbraHud();
                        closeDialogue();
                    }
                },
                { label: 'CLOSE', action: () => closeDialogue() }
            ]
        );
        return;
    }

    setDialogueNode(
        'RECEPTION DESK',
        'Welcome to Penumbra High Street. Register as a member, check in as a guest, or open the Self-Exclusion Portal.',
        [
            {
                label: 'MEMBER CHECK-IN (#12345678)',
                action: () => {
                    hasCheckedIn = true;
                    isMember = true;
                    membershipNumber = '12345678';
                    isUnlocked = !(isSelfExcluded || hasSelfExcluded);
                    setReceptionMemberRecordVisible(true);
                    updateStatusHud();
                    updatePenumbraHud();
                    closeDialogue();
                }
            },
            {
                label: 'OPEN NATIONAL SELF-EXCLUSION PORTAL',
                action: () => {
                    closeDialogue();
                    openSatsePortalInPhone();
                }
            },
            { label: 'CLOSE', action: () => closeDialogue() }
        ]
    );
}

function getNearestContextualInteractable(pos) {
    if (missionManSpawned && missionManGroup && missionManGroup.visible && pos.distanceTo(missionManGroup.position) < 8) {
        return {
            label: '[R] SPEAK TO STRANGER',
            action: () => startMissionManIntro()
        };
    }

    if (backCrowbarGroup && backCrowbarGroup.visible && pos.distanceTo(backCrowbarGroup.position) < 7.5) {
        return {
            label: '[R] PICK UP CROWBAR',
            action: () => {
                hasCrowbar = true;
                backCrowbarGroup.visible = false;
                if (heldCrowbarMesh) heldCrowbarMesh.visible = true;
                updateStatusHud();
            }
        };
    }

    if (roofCrowbarGroup && roofCrowbarGroup.visible && pos.distanceTo(roofCrowbarGroup.position) < 7.5) {
        return {
            label: '[R] PICK UP ROOF CROWBAR',
            action: () => {
                hasCrowbar = true;
                roofCrowbarGroup.visible = false;
                if (heldCrowbarMesh) heldCrowbarMesh.visible = true;
                updateStatusHud();
            }
        };
    }

    const fireExitPos = new THREE.Vector3(MEGA_X + MEGA_WIDTH / 2, 0, DOOR_OPENING_Z);
    if (!fireExitOpen && pos.distanceTo(fireExitPos) < 9.5) {
        return {
            label: hasCrowbar ? '[R] PRY FIRE EXIT WITH CROWBAR' : '[R] INSPECT LOCKED FIRE EXIT',
            action: () => {
                if (hasCrowbar) {
                    crowbarSwingTimer = 0.65;
                    pendingFireExitPryDelay = 0.35;
                } else {
                    showEntryBanner('FIRE EXIT LOCKED', 'FIND A CROWBAR TO PRY IT OPEN', '#FFAA00');
                }
            }
        };
    }

    if (!roofHatchOpen && pos.distanceTo(roofHatchWorldPos) < 9.5) {
        return {
            label: hasCrowbar ? '[R] PRY ROOF HATCH WITH CROWBAR' : '[R] INSPECT ROOF HATCH',
            action: () => {
                if (hasCrowbar) {
                    crowbarSwingTimer = 0.65;
                    pendingRoofHatchPryDelay = 0.35;
                } else {
                    showEntryBanner('ROOF HATCH SEALED', 'FIND A CROWBAR TO PRY IT OPEN', '#FFAA00');
                }
            }
        };
    }

    if (roofHatchOpen && pos.distanceTo(roofHatchWorldPos) < 10 && pos.y >= MEGA_HEIGHT - 2) {
        return {
            label: '[R] RAPPEL DOWN THROUGH ROOF HATCH',
            action: () => {
                hasRappelGear = true;
                if (rappelRopeGroup) rappelRopeGroup.visible = true;
                isRappelling = true;
                rappelTargetY = 0;
                ropeCutPending = true;
                updateStatusHud();
            }
        };
    }

    return null;
}

function handleCollectKeyR() {
    if (cashOnFloorAvailable) {
        cashOnFloorAvailable = false;
        guestCashHeld += cashOnFloorAmount;
        balance += cashOnFloorAmount;
        cashOnFloorAmount = 0;
        updateStatusHud();
        updatePenumbraHud();
        return true;
    }
    if (voucherAvailableToCollect) {
        voucherAvailableToCollect = false;
        guestVoucherHeld += guestVoucherValue;
        updateStatusHud();
        return true;
    }
    return false;
}

function completeFireExitPry() {
    fireExitOpen = true;
    fireExitTargetAngle = -Math.PI / 2.2;
    triggerBrokenIn('FIRE EXIT BREACHED');
}

function completeRoofHatchPry() {
    roofHatchOpen = true;
    roofHatchTargetAngle = Math.PI / 2.1;
    hasRappelGear = true;
    if (rappelRopeGroup) rappelRopeGroup.visible = true;
    updateStatusHud();
    showEntryBanner('ROOF HATCH OPEN', 'RAPPEL LINE DEPLOYED', '#00FFFF');
}

function beginRopeCutAndDrop() {
    ropeCutPending = false;
    ropeSeveredAndFalling = true;
    ropeFallVelY = -2.5;
    ropeFadeOpacity = 1.0;
}

function resetRappelRopeMesh() {
    ropeSeveredAndFalling = false;
    ropeFallVelY = 0;
    ropeFadeOpacity = 1.0;
    if (rappelRopeGroup) {
        rappelRopeGroup.position.set(roofHatchWorldPos.x, 0, roofHatchWorldPos.z);
        rappelRopeGroup.children.forEach(ch => {
            if (ch.material) ch.material.opacity = 1.0;
        });
    }
}

function checkOneWaySneakCrossing(prevX, nextPos, gapPos) {
    if (Math.abs(nextPos.z - gapPos.z) > 7.5) return false;
    const crossedLeftToRight = prevX < gapPos.x - 1.5 && nextPos.x >= gapPos.x - 1.5;
    const crossedRightToLeft = prevX > gapPos.x + 1.5 && nextPos.x <= gapPos.x + 1.5;
    return crossedLeftToRight || crossedRightToLeft;
}

function triggerSneakThrough(laneSide) {
    const now = performance.now();
    if (now - lastSneakTriggerTime < 2500) return;
    lastSneakTriggerTime = now;
    hasSneakedThrough = true;
    isUnlocked = !(isSelfExcluded || hasSelfExcluded);
    updatePenumbraHud();
    showEntryBanner(
        `SNEAKED PAST ${laneSide} CHECK-IN`,
        isUnlocked ? 'FLOOR ACCESS UNLOCKED' : 'SELF-EXCLUSION ACTIVE',
        '#20C20E',
        'rgba(8, 28, 14, 0.94)'
    );
}

function checkAircraftFlyThrough(prevX, nextPos, craftName) {
    const now = performance.now();
    if (now - lastAircraftFlyThroughTime < 3000) return;
    const archX = MEGA_X - MEGA_WIDTH / 2;
    const nearArch = Math.abs(nextPos.z - DOOR_OPENING_Z) < 12 && nextPos.y < MEGA_HEIGHT + 4;
    const crossed = (prevX < archX && nextPos.x >= archX) || (prevX > archX && nextPos.x <= archX);
    if (nearArch && crossed) {
        lastAircraftFlyThroughTime = now;
        isUnlocked = !(isSelfExcluded || hasSelfExcluded);
        updatePenumbraHud();
        showEntryBanner(
            `${craftName} FLY-THROUGH`,
            'AIR ARCH CLEARED',
            '#00FFFF',
            'rgba(0, 24, 34, 0.94)'
        );
    }
}

function triggerBrokenIn(sourceLabel) {
    if (hasBrokenIn) return;
    hasBrokenIn = true;
    isUnlocked = !(isSelfExcluded || hasSelfExcluded);
    updatePenumbraHud();
    showEntryBanner(
        'ENTRY BREACHED',
        sourceLabel,
        '#FFAA00',
        'rgba(32, 18, 2, 0.94)'
    );
}

function updatePenumbraProximity(activePos) {
    const nearSlot =
        (penumbraGroup && activePos.distanceTo(penumbraGroup.position) < 12) ||
        (penumbraGroup2 && activePos.distanceTo(penumbraGroup2.position) < 12);
    const spinBtn = document.getElementById('spin-touch-btn');
    if (spinBtn) {
        spinBtn.style.display = nearSlot && !isAnyOverlayOpen() ? 'block' : 'none';
    }
}
