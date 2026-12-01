// =========================================================================
// SHARED STATE, PENUMBRA OS, NATIONAL APP, SAFE HOUSE, CHECK-IN & BREACH LOGIC
// =========================================================================
let scene, camera, renderer, clock, playerGroup, hull, spotLight;
let buildableMeshes = [], venueColliders = [], checkInBarriers = [], heliRotors = [], turrets = [], keys = {};
let projectiles = [], explosionParticles = [], impactMarks = [], streetEntities = [];
let gameActive = true;
let yaw = 0;
let lastFireTime = 0;
let isAimFiring = false;

// Secret Mission & Orbital Space Station State
let currentMap = 'earth'; // 'earth' | 'space'
let secretMissionActive = false;
let secretMissionStage = 'none'; // 'none' | 'launch_to_orbit' | 'orbit_reached'
const SPACE_WARP_ALTITUDE = 160;
const SPACE_STATION_CENTER = new THREE.Vector3(0, 340, 0);
const SPACE_DECK_Y = 326;
let spaceStationGroup = null;
let spaceStationBuilt = false;
let spaceStationColliders = [];
let spaceStarfield = null;
let earthSkyColor = 0x05080b;
let earthFogDensity = 0.0022;

let receptionZonePos = new THREE.Vector3(52.0, 0, -155);
let mobileZonePos    = new THREE.Vector3(52.0, 0, -106);
let kioskZonePos     = new THREE.Vector3(52.0, 0, -56);

let leftSneakGapPos  = new THREE.Vector3(53.25, 0, -166.0);
let rightSneakGapPos = new THREE.Vector3(53.25, 0, -46.5);
const sneakHalfX = 3.25;
const sneakHalfZ = 4.5;

const MEGA_WIDTH = 72;
const MEGA_HEIGHT = 28;
const MEGA_DEPTH = 820;
const MEGA_CENTER_Z = 60;
const MEGA_X = 86;
const WALL_THICK = 2.5;
const ROOF_THICK = 1.4;
const ROOF_TOP_Y = MEGA_HEIGHT + ROOF_THICK;
const DOOR_OPENING_Z = -106;
const DOOR_HALF_WIDTH_Z = 64;

// Safe House / Changing Room positioned OUTSIDE the arcade building on the street/plaza side
const SAFEHOUSE_CENTER = new THREE.Vector3(24, 0, 428);
const SAFEHOUSE_FRONT_DOOR_POS = new THREE.Vector3(SAFEHOUSE_CENTER.x - 16, 0, SAFEHOUSE_CENTER.z);
const SAFEHOUSE_TERMINAL_POS = new THREE.Vector3(SAFEHOUSE_CENTER.x + 8, 0, SAFEHOUSE_CENTER.z + 4);

let safeHouseDoorPivot = null;
let safeHouseDoorMesh = null;
let safeHouseDoorOpen = false;
let safeHouseDoorTargetAngle = 0;
let safeHouseDoorCollider = null;

let safeHouseActive = false;
let hasChangedAppearance = false;
let hasChangedPhone = false;
let activeAppearanceLabel = 'STANDARD OPERATIVE';
let activeBurnerPhoneLabel = 'SIM-001 (07700-900111)';
let crossAccountStage = 0;
let crossAccountFlaggedToReception = false;
let duplicateAccountDetected = false;

let sneakCount = 0;
let flownInCount = 0;
let brokenInCount = 0;
let hasCheckedIn = false;
let sneakBannerTimeout = null;

let fireExitPivot = null;
let fireExitDoorMesh = null;
let fireExitLatchMesh = null;
let fireExitOpen = false;
let fireExitTargetAngle = 0;
let fireExitAutoCloseArmed = false;
let fireExitAutoCloseTimer = 0;
let fireExitOpenedFromSide = 0;
let fireExitJimmyTimer = 0;
let pendingFireExitPryDelay = 0;
const AUTO_CLOSE_DELAY_SEC = 4.0;
const AUTO_CLOSE_CLEAR_RADIUS = 7.5;
const fireExitWorldPos = new THREE.Vector3(MEGA_X + MEGA_WIDTH / 2, 0, DOOR_OPENING_Z);

let hasCrowbar = false;
let activeCrowbarHomeGroup = null;
let backCrowbarGroup = null;
let roofCrowbarGroup = null;
let heldCrowbarMesh = null;
let crowbarSwingTimer = 0;
let pendingRoofHatchPryDelay = 0;
const backCrowbarWorldPos = new THREE.Vector3(MEGA_X + MEGA_WIDTH / 2 + 2.4, 0, DOOR_OPENING_Z + 5.2);

// Roof Hatch & Roof Crowbar on the solid roof deck
const roofHatchWorldPos = new THREE.Vector3(MEGA_X, ROOF_TOP_Y, -240);
const roofCrowbarWorldPos = new THREE.Vector3(MEGA_X, ROOF_TOP_Y, -228);

let roofHatchPivot = null;
let roofHatchLidMesh = null;
let roofHatchOpen = false;
let roofHatchTargetAngle = 0;
let roofHatchAutoCloseArmed = false;
let roofHatchAutoCloseTimer = 0;
let ropeCutPending = false;
let ropeSeveredAndFalling = false;
let ropeFallVelY = 0;
let ropeFadeOpacity = 1.0;
let rappelRopeGroup = null;
let isRappelling = false;
let rappelTargetY = 0;

let dialogueActive = false;
let mobileCheckinActive = false;
let kioskTouchActive = false;
let nationalAppActive = false;
let scanInterval = null;
let kioskScanTimer = null;
let currentStation = 'reception';
let currentDialogueOptions = [];
let isSelfExcluded = false;
let isMember = false;
let membershipNumber = null;
let userType = '';
let selfExclusionSource = 'NONE';

let receptionMonitorCanvas = null;
let receptionistGroup = null;
let receptionistParts = null;
let receptionMonitorTexture = null;
let showMemberDossierOnMonitor = false;

let kioskScreenMesh = null;
let kioskScreenCanvas = null;
let kioskScreenTexture = null;
let kioskCameraLens = null;
let kioskCameraFlashLight = null;
let kioskScreenState = 'start';
let kioskUserType = '';
let kioskScanStep = 0;
let kioskHitRegions = [];

let controlMode = 'vehicle';
let soldierGroup = null;
let soldierParts = null;
let soldierWalkPhase = 0;
let rifleRecoilOffset = 0;

let singleJet = null;
let jetPitch = 0;
let jetRoll = 0;
let jetSpeed = 0;

let singleHeli = null;
let heliSpeed = 0;
let heliVerticalSpeed = 0;
let heliPitch = 0;
let heliRoll = 0;

let vehicleWheels = [];
let frontWheelSteerPivots = [];
let vehicleChassisGroup = null;
let whipAntenna = null;
let cachedObstacleBounds = [];

const boatSpeed = 2.2;
const turnSpeed = 0.045;
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(0, 0);

// =========================================================================
// PENUMBRA OS + NATIONAL GAMBLING APP + SLOTS + VOUCHER REDEMPTION KIOSK
// =========================================================================
let penumbraGroup = null;
let penumbraGroup2 = null;
let arcadeScreen = null;
let arcadeScreen2 = null;
let redemptionGroup = null;
let redemptionScreen = null;

let phoneActive = false;
let isScanning = false;
let scanBeam = null;
let currentUserEmail = null;
let balance = 333;
let isUnlocked = false;
let readyToPlaySpin = false;
let sessionLimit = Infinity;
let isLimitLocked = false;
let history = [];
const SLOT_SYMBOLS = ["🍒", "🍋", "🔔", "💎", "⭐", "7️⃣"];
let reels = ["🍒", "🍋", "🔔"];
let isSpinning = false;
let spinResultMsg = "APPROACH TO SYNC";

let satseVenues = [];
let satseHistory = [];
let satseTrack = [];
let satseExpiry = null;
let hasSelfExcluded = false;

let isGuestMode = false;
let initialFloorCashGiven = false;
let cashOnFloorMesh = null;
let cashOnFloorAvailable = false;
let cashOnFloorAmount = 0;
let guestCashHeld = 0;
let guestLimit = Infinity;
let guestSpent = 0;
let voucherMesh = null;
let voucherAvailableToCollect = false;
let guestVoucherValue = 0;
let guestVoucherHeld = 0;
let guestLimitLockedUntilCashOut = false;

let wasInPenumbraRange = false;
let inRedemptionRange = false;
const PENUMBRA_ENTER_DIST = 12;
const PENUMBRA_EXIT_DIST = 17;
const KIOSK_ENTER_DIST = 24;
const KIOSK_EXIT_DIST = 32;

let isMobileDevice = false;

function isExcludedEverywhere() {
    return Boolean(isSelfExcluded || hasSelfExcluded);
}

function detectMobilePlayer() {
    const coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const touchCapable = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    isMobileDevice = Boolean(coarsePointer || (touchCapable && mobileUA));
    return isMobileDevice;
}

function getActiveRigObject() {
    if (controlMode === 'soldier' && soldierGroup) return soldierGroup;
    if (controlMode === 'jet' && singleJet) return singleJet;
    if (controlMode === 'heli' && singleHeli) return singleHeli;
    return playerGroup;
}

function refreshSpinButtonVisibility() {
    const spinBtn = document.getElementById("spin-touch-btn");
    if (!spinBtn) return;

    const excluded = isExcludedEverywhere();
    const canShowSpin = Boolean(
        wasInPenumbraRange &&
        !phoneActive &&
        !nationalAppActive &&
        !safeHouseActive &&
        readyToPlaySpin &&
        !excluded &&
        balance > 0
    );

    spinBtn.style.display = canShowSpin ? "flex" : "none";
    updateMobileControlVisibility();
}

function updateMobileControlVisibility() {
    const pad = document.getElementById('touch-crosshair');
    const spinBtn = document.getElementById('spin-touch-btn');
    if (!pad) return;

    const showVertical = (controlMode === 'jet' || controlMode === 'heli');
    pad.classList.toggle('can-vertical', showVertical);

    const spinVisible = Boolean(
        spinBtn &&
        spinBtn.offsetParent !== null &&
        window.getComputedStyle(spinBtn).display !== 'none'
    );
    pad.classList.toggle('hide-movement', isMobileDevice && spinVisible);
}

function updateTorchAim(defaultAimPoint) {
    const rig = getActiveRigObject();
    if (!rig || !spotLight) return;

    if (isMobileDevice) {
        const origin = rig.position.clone().add(new THREE.Vector3(0, controlMode === 'soldier' ? 2.2 : 2.8, 0));
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.quaternion).normalize();
        const fixedTarget = origin.clone().addScaledVector(forward, 120);
        fixedTarget.y = Math.max(0.5, origin.y - 4);
        spotLight.position.copy(origin);
        spotLight.target.position.copy(fixedTarget);
        spotLight.target.updateMatrixWorld();
    } else {
        spotLight.position.copy(rig.position).add(new THREE.Vector3(0, controlMode === 'soldier' ? 2.2 : 3.2, 0));
        spotLight.target.position.copy(defaultAimPoint);
        spotLight.target.updateMatrixWorld();
    }
}

function getActivePlayerPos() {
    if (controlMode === 'soldier' && soldierGroup) return soldierGroup.position;
    if (controlMode === 'jet' && singleJet) return singleJet.position;
    if (controlMode === 'heli' && singleHeli) return singleHeli.position;
    return playerGroup ? playerGroup.position : new THREE.Vector3(16, 0, -106);
}

function getNearestPenumbraMachinePos(pos) {
    let best = null;
    let bestDist = Infinity;
    [penumbraGroup, penumbraGroup2].forEach(grp => {
        if (!grp) return;
        const d = pos.distanceTo(grp.position);
        if (d < bestDist) {
            bestDist = d;
            best = grp.position;
        }
    });
    return { pos: best, dist: bestDist };
}

function setGuestLimitControlsDisabled(disabled) {
    document.querySelectorAll(".gm-limit-ctrl").forEach(el => {
        el.disabled = disabled;
    });
}

function endGuestSessionOnLeave() {
    if (!isGuestMode) return;
    isGuestMode = false;
    guestLimit = Infinity;
    guestSpent = 0;
    guestLimitLockedUntilCashOut = false;
    const limInp = document.getElementById("gm-custom-limit");
    if (limInp) limInp.value = "";
    setGuestLimitControlsDisabled(false);
    const gmPanel = document.getElementById("guest-machine-panel");
    if (gmPanel) gmPanel.style.display = "none";
    if (isExcludedEverywhere()) {
        isUnlocked = false;
        spinResultMsg = "SELF-EXCLUDED // LOCKED";
    } else if (balance <= 0) {
        isUnlocked = false;
        spinResultMsg = "APPROACH TO SYNC";
    } else {
        spinResultMsg = "GUEST LEFT — LIMIT FORGOTTEN";
    }
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    updatePenumbraHud();
    updateMobileControlVisibility();
}

function spawnCashOnFloor(amount = 100, x = null, z = null) {
    if (cashOnFloorMesh) {
        scene.remove(cashOnFloorMesh);
        cashOnFloorMesh = null;
    }
    const pPos = getActivePlayerPos();
    const targetX = x !== null ? x : pPos.x;
    const targetZ = z !== null ? z : pPos.z + 8;

    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(6.5, 0.35, 3.4),
        new THREE.MeshBasicMaterial({ map: createCashTexture(amount) })
    );
    mesh.position.set(targetX, 0.25, targetZ);
    scene.add(mesh);
    cashOnFloorMesh = mesh;
    cashOnFloorAvailable = true;
    cashOnFloorAmount = amount;
    updatePenumbraHud();
}

function spawnVoucherOnFloor(amount) {
    if (voucherMesh) {
        scene.remove(voucherMesh);
        voucherMesh = null;
    }
    const near = getNearestPenumbraMachinePos(getActivePlayerPos());
    const base = near.pos || new THREE.Vector3(86, 0, -55);

    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(6.5, 0.35, 3.4),
        new THREE.MeshBasicMaterial({ map: createVoucherTexture(amount) })
    );
    mesh.position.set(base.x - 8, 0.25, base.z);
    scene.add(mesh);
    voucherMesh = mesh;
    voucherAvailableToCollect = true;
    guestVoucherValue = amount;
    updatePenumbraHud();
}

function updatePenumbraHud() {
    const hud = document.getElementById("penumbra-hud");
    if (!hud) return;
    if (cashOnFloorAvailable) {
        hud.innerHTML = `CASH ON FLOOR: £${cashOnFloorAmount} — PRESS 'R' TO COLLECT`;
    } else if (voucherAvailableToCollect) {
        hud.innerHTML = `VOUCHER PRINTED (£${guestVoucherValue}) — PRESS 'R' TO COLLECT`;
    } else if (inRedemptionRange && guestVoucherHeld > 0) {
        hud.innerHTML = `AT VOUCHER REDEMPTION KIOSK — INSERT £${guestVoucherHeld} VOUCHER FOR CASH`;
    } else if (isGuestMode && balance === 0 && (guestCashHeld > 0 || guestVoucherHeld > 0)) {
        hud.innerHTML = "ENTER CASH OR VOUCHER IN MACHINE, OR WALK TO CASH KIOSK TO REDEEM";
    } else if (isGuestMode || guestCashHeld > 0 || guestVoucherHeld > 0 || balance > 0) {
        hud.innerHTML = `SHARED WALLET: £${balance} | CASH HELD: £${guestCashHeld} | VOUCHER HELD: £${guestVoucherHeld}`;
    } else {
        hud.innerHTML = "";
    }
}

// =========================================================================
// SAFE HOUSE / CHANGING ROOM (OUTSIDE ARCADE): FRONT DOOR, LOOK & PHONE
// =========================================================================
function setSafeHouseFrontDoorOpen(nextOpen) {
    safeHouseDoorOpen = Boolean(nextOpen);
    safeHouseDoorTargetAngle = safeHouseDoorOpen ? -Math.PI * 0.56 : 0;

    if (safeHouseDoorCollider) {
        const idx = cachedObstacleBounds.indexOf(safeHouseDoorCollider);
        if (safeHouseDoorOpen && idx !== -1) {
            cachedObstacleBounds.splice(idx, 1);
        } else if (!safeHouseDoorOpen && idx === -1) {
            cachedObstacleBounds.push(safeHouseDoorCollider);
        }
    }

    showEntryBanner(
        safeHouseDoorOpen ? 'SAFE HOUSE FRONT DOOR OPEN' : 'SAFE HOUSE FRONT DOOR CLOSED',
        safeHouseDoorOpen ? 'WALK INSIDE TO USE CHANGING & BURNER PHONE TERMINAL' : 'EXTERIOR SAFE HOUSE LOCKED',
        '#00FFFF',
        'rgba(0, 22, 34, 0.94)'
    );
}

function toggleSafeHouseFrontDoor() {
    setSafeHouseFrontDoorOpen(!safeHouseDoorOpen);
}

function updateSafeHouseUI() {
    const lookEl = document.getElementById('sh-look-label');
    const phoneEl = document.getElementById('sh-phone-label');
    const coverEl = document.getElementById('sh-cover-msg');

    if (lookEl) lookEl.innerText = activeAppearanceLabel;
    if (phoneEl) phoneEl.innerText = activeBurnerPhoneLabel;
    if (coverEl) {
        if (hasChangedAppearance && hasChangedPhone) {
            coverEl.innerText = 'NEW LOOK + BURNER PHONE READY — TRY KIOSK OR RECEPTION';
            coverEl.style.color = '#00ffff';
        } else if (hasChangedAppearance || hasChangedPhone) {
            coverEl.innerText = 'PARTIAL DISGUISE — SWAP BOTH LOOK & PHONE FOR FULL TEST';
            coverEl.style.color = '#ffaa00';
        } else {
            coverEl.innerText = 'ORIGINAL IDENTITY ACTIVE';
            coverEl.style.color = '#20c20e';
        }
    }
}

function toggleSafeHouse(forceState = null) {
    safeHouseActive = forceState !== null ? forceState : !safeHouseActive;
    const panel = document.getElementById('safehouse-panel');
    if (!panel) return;

    if (safeHouseActive) {
        closeDialogue();
        togglePhone(false);
        toggleMobileCheckin(false);
        toggleKioskTouch(false);
        if (nationalAppActive) toggleNationalApp(false);
        isAimFiring = false;
        const promptEl = document.getElementById('interact-prompt');
        if (promptEl) promptEl.style.display = 'none';
        updateSafeHouseUI();
        panel.style.display = 'flex';
    } else {
        panel.style.display = 'none';
    }
    refreshSpinButtonVisibility();
}

function setSafeHouseAppearance(presetKey, label, suitHex, skinHex) {
    hasChangedAppearance = true;
    activeAppearanceLabel = label;
    crossAccountStage = 0;

    if (soldierParts) {
        ['torso', 'leftLeg', 'rightLeg', 'leftArm', 'rightArm'].forEach(partName => {
            if (soldierParts[partName] && soldierParts[partName].material) {
                soldierParts[partName].material.color.setHex(suitHex);
            }
        });
        if (soldierParts.head && soldierParts.head.material) {
            soldierParts.head.material.color.setHex(skinHex);
        }
    }

    if (isExcludedEverywhere() && (hasChangedAppearance || hasChangedPhone)) {
        duplicateAccountDetected = true;
        setReceptionMemberRecordVisible(true);
    }

    updateSafeHouseUI();
    updateStatusHud();
    showEntryBanner(
        'APPEARANCE CHANGED!',
        `DISGUISE EQUIPPED: ${label}`,
        '#00FFFF',
        'rgba(0, 22, 34, 0.94)'
    );
}

function swapBurnerPhone(phoneLabel, burnerEmail) {
    hasChangedPhone = true;
    activeBurnerPhoneLabel = phoneLabel;
    crossAccountStage = 0;
    currentUserEmail = burnerEmail;

    const emailInp = document.getElementById('auth-email');
    const nameInp = document.getElementById('auth-name');
    const profEmail = document.getElementById('prof-email');
    const profName = document.getElementById('prof-name');

    if (emailInp) emailInp.value = burnerEmail;
    if (nameInp) nameInp.value = 'Alias_' + phoneLabel.split(' ')[0];
    if (profEmail) profEmail.innerText = burnerEmail;
    if (profName) profName.innerText = 'NAME: Alias_' + phoneLabel.split(' ')[0];

    if (isExcludedEverywhere() && (hasChangedAppearance || hasChangedPhone)) {
        duplicateAccountDetected = true;
        setReceptionMemberRecordVisible(true);
    }

    updateSafeHouseUI();
    updateStatusHud();
    showEntryBanner(
        'BURNER PHONE ACTIVATED!',
        `${phoneLabel} // NEW IMEI & SIM READY`,
        '#FFDD00',
        'rgba(24, 18, 0, 0.94)'
    );
}

function isDisguisedExclusionAttempt() {
    return isExcludedEverywhere() && (hasChangedAppearance || hasChangedPhone);
}

function confirmCrossAccountContinue() {
    crossAccountStage = 2;
    crossAccountFlaggedToReception = true;
    duplicateAccountDetected = true;
    secretMissionActive = true;
    if (secretMissionStage === 'none') {
        secretMissionStage = 'launch_to_orbit';
    }

    const linesEl = document.getElementById('scan-lines');
    if (linesEl) linesEl.innerHTML = '';
    showMobileScreen('sc-scanning');

    let step = 0;
    if (scanInterval) clearInterval(scanInterval);
    scanInterval = setInterval(() => {
        if (linesEl) {
            linesEl.innerHTML += `> DEEP BIOMETRIC & IMEI GRAPH_${Math.floor(999 * Math.random())}...<br>`;
            linesEl.scrollTop = linesEl.scrollHeight;
        }
        step++;
        if (step > 8) {
            clearInterval(scanInterval);
            scanInterval = null;

            const badge = document.getElementById('cross-acct-badge');
            const desc = document.getElementById('cross-acct-desc');
            const qEl = document.getElementById('cross-acct-question');
            const yesBtn = document.getElementById('cross-acct-yes-btn');

            if (badge) {
                badge.style.color = '#ff3b30';
                badge.innerText = '🚨 DUPLICATE ACCOUNT DETECTED';
            }
            if (desc) {
                desc.innerText = '2 ACCOUNTS FLAGGED ON RECEPTION MONITOR: PRIMARY (#12345678 EXCLUDED) + BURNER/ALIAS. GO TO RECEPTION!';
            }
            if (qEl) {
                qEl.style.color = '#ffaa00';
                qEl.innerText = 'DIRECTIVE: GO TO RECEPTION DESK';
            }
            if (yesBtn) {
                yesBtn.style.display = 'none';
            }

            showMobileScreen('sc-cross-account');
            triggerKioskFiveSecondAlarm();
            setReceptionMemberRecordVisible(true);
            updateStatusHud();
            if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();

            showEntryBanner(
                'DUPLICATE ACCOUNT DETECTED!',
                'GO TO RECEPTION — 2 ACCOUNTS FLAGGED ON RECEPTION SCREEN',
                '#FF3B30',
                'rgba(32, 4, 4, 0.96)'
            );
        }
    }, 110);
}

// =========================================================================
// UK NATIONAL GAMBLING APP & UNIFIED SELF-EXCLUSION ENGINE
// =========================================================================
function syncNationalAppUI() {
    const excluded = isExcludedEverywhere();
    const toggle = document.getElementById('nga-master-exclusion-toggle');
    const banner = document.getElementById('nga-exclusion-banner');
    const sourceEl = document.getElementById('nga-excl-source');
    const balSpan = document.getElementById('nga-bal-val');
    const authBtn = document.getElementById('nga-auth-pill');
    const topBtn = document.getElementById('btn-national-app');

    if (toggle) toggle.checked = excluded;
    if (balSpan) balSpan.innerText = balance;
    if (authBtn) {
        authBtn.innerText = excluded ? 'SELF-EXCLUDED' : 'Logged in';
        authBtn.style.background = excluded ? '#b71c1c' : '#162447';
    }
    if (topBtn) {
        topBtn.style.display = currentMap === 'earth' ? 'inline-block' : 'none';
        topBtn.style.borderColor = excluded ? '#ff3b30' : '#4fc3f7';
        topBtn.style.color = excluded ? '#ff3b30' : '#4fc3f7';
        topBtn.innerText = excluded
            ? `[ NATIONAL APP: EXCLUDED | £${balance} ]`
            : `[ NATIONAL APP (£${balance}) ]`;
    }
    if (banner) banner.style.display = excluded ? 'block' : 'none';
    if (sourceEl && excluded) {
        sourceEl.innerText = `SOURCE: ${selfExclusionSource} // ALL GAMBLING & LAND-BASED VENUES LOCKED`;
    }

    document.querySelectorAll('#national-app-overlay .nga-bet').forEach(btn => {
        btn.disabled = excluded || balance <= 0;
    });

    document.querySelectorAll('#national-app-overlay .nga-portal-btn').forEach(btn => {
        btn.disabled = excluded;
        if (excluded) {
            btn.innerText = '✓ SELF-EXCLUSION REGISTERED GLOBALLY';
        } else if (btn.dataset.defaultLabel) {
            btn.innerText = btn.dataset.defaultLabel;
        }
    });
}

function toggleNationalApp(forceState = null) {
    if (currentMap !== 'earth') {
        if (typeof showEntryBanner === 'function') {
            showEntryBanner(
                'NO UK CELL SIGNAL',
                'UK NATIONAL GAMBLING APP IS UNAVAILABLE IN DEEP SPACE',
                '#00FFFF',
                'rgba(0, 18, 34, 0.94)'
            );
        }
        return;
    }

    nationalAppActive = forceState !== null ? forceState : !nationalAppActive;
    const overlay = document.getElementById('national-app-overlay');
    if (!overlay) return;

    if (nationalAppActive) {
        closeDialogue();
        togglePhone(false);
        toggleMobileCheckin(false);
        toggleKioskTouch(false);
        if (safeHouseActive) toggleSafeHouse(false);
        isAimFiring = false;
        const promptEl = document.getElementById('interact-prompt');
        if (promptEl) promptEl.style.display = 'none';
        syncNationalAppUI();
        overlay.style.display = 'flex';
    } else {
        overlay.style.display = 'none';
    }
    refreshSpinButtonVisibility();
}

function openNgaTab(tabId, btnEl = null) {
    document.querySelectorAll('#national-app-overlay .nga-tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('#national-app-overlay .nga-sidebar button').forEach(btn => btn.classList.remove('active'));

    const target = document.getElementById('nga-tab-' + tabId);
    if (target) target.classList.add('active');
    if (btnEl) {
        btnEl.classList.add('active');
    } else {
        const fallbackBtn = document.querySelector(`#national-app-overlay .nga-sidebar button[onclick*="'${tabId}'"]`);
        if (fallbackBtn) fallbackBtn.classList.add('active');
    }
}

function placeNgaBet(stake, label) {
    if (isExcludedEverywhere()) {
        syncNationalAppUI();
        return;
    }
    if (balance < stake) {
        showEntryBanner(
            'INSUFFICIENT BALANCE',
            `SHARED WALLET HAS £${balance} — TOP UP ON HIGH STREET PHONE OR APP`,
            '#FFAA00',
            'rgba(28, 16, 0, 0.94)'
        );
        return;
    }

    balance -= stake;
    history.unshift({
        date: new Date().toLocaleTimeString(),
        amt: `-£${stake}`,
        loc: `NGA_${label.toUpperCase()}`
    });

    saveUserData();
    updatePenumbraStats();

    showEntryBanner(
        `BET PLACED: £${stake} ON ${label.toUpperCase()}`,
        `SHARED BALANCE UPDATED TO £${balance} ACROSS APP & HIGH STREET PHONE`,
        '#4fc3f7',
        'rgba(4, 18, 32, 0.94)'
    );
}

function triggerGlobalSelfExclusion(sourceLabel = 'UK NATIONAL GAMBLING APP') {
    selfExclusionSource = sourceLabel;
    hasSelfExcluded = true;
    isSelfExcluded = true;
    hasCheckedIn = false;
    isUnlocked = false;
    readyToPlaySpin = false;
    spinResultMsg = 'SELF-EXCLUDED // LOCKED';

    if (hasChangedAppearance || hasChangedPhone) {
        duplicateAccountDetected = true;
    }

    let refundNote = '';
    if (balance > 0) {
        const refunded = balance;
        balance = 0;
        guestCashHeld += refunded;
        history.unshift({
            date: new Date().toLocaleTimeString(),
            amt: `£${refunded}`,
            loc: 'SELF_EXCLUSION_REFUND'
        });
        refundNote = ` | £${refunded} RETURNED TO CASH HELD`;
    }

    const satseStatusEl = document.getElementById('satse-status');
    if (satseStatusEl) satseStatusEl.innerText = `Self-Excluded (${sourceLabel})`;
    logSatseHistory('Global Self-Exclusion', sourceLabel);

    const spinBtn = document.getElementById("spin-touch-btn");
    if (spinBtn) spinBtn.style.display = "none";

    const gmPanel = document.getElementById("guest-machine-panel");
    if (gmPanel) gmPanel.style.display = "none";

    setReceptionMemberRecordVisible(true);
    saveUserData();

    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
    updatePenumbraStats();
    refreshSpinButtonVisibility();
    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();

    showEntryBanner(
        'SELF-EXCLUSION ACTIVE // VENUES LOCKED',
        `FLAGGED VIA ${sourceLabel}${refundNote} — GO TO RECEPTION OR SAFE HOUSE`,
        '#FF4433',
        'rgba(28, 4, 4, 0.96)'
    );
}

function handleNationalAppToggle(isChecked) {
    if (isChecked) {
        triggerGlobalSelfExclusion('NATIONAL APP MASTER TOGGLE');
    } else if (isExcludedEverywhere()) {
        const toggle = document.getElementById('nga-master-exclusion-toggle');
        if (toggle) toggle.checked = true;
        showEntryBanner(
            'SELF-EXCLUSION LOCK ACTIVE',
            'MINIMUM EXCLUSION PERIOD ENFORCED // USE [REBOOT] TO RESET DEMO',
            '#FF4433',
            'rgba(28, 4, 4, 0.95)'
        );
    }
}

function updateGuestMachineUI(statusMsg = null) {
    const panel = document.getElementById("guest-machine-panel");
    if (!panel) return;
    if (isExcludedEverywhere() || !isGuestMode || !wasInPenumbraRange) {
        panel.style.display = "none";
        return;
    }
    panel.style.display = "flex";
    document.getElementById("gm-cash-held").innerText = guestCashHeld;
    document.getElementById("gm-voucher-held").innerText = guestVoucherHeld;
    document.getElementById("gm-voucher-btn-amt").innerText = guestVoucherHeld;
    const vBtn = document.getElementById("gm-insert-voucher-btn");
    if (vBtn) vBtn.disabled = guestVoucherHeld <= 0 || isSpinning;
    document.getElementById("gm-machine-credits").innerText = balance;
    document.getElementById("gm-limit-disp").innerText = guestLimit === Infinity ? "NONE" : "£" + guestLimit;
    document.getElementById("gm-spent-disp").innerText = guestSpent;
    setGuestLimitControlsDisabled(guestLimitLockedUntilCashOut);
    if (statusMsg !== null) {
        document.getElementById("gm-status-msg").innerText = statusMsg;
    }
}

function updateRedemptionUI(statusMsg = null) {
    const panel = document.getElementById("redemption-panel");
    if (!panel) return;
    if (!inRedemptionRange) {
        panel.style.display = "none";
        return;
    }
    panel.style.display = "flex";
    document.getElementById("rd-voucher-held").innerText = guestVoucherHeld;
    document.getElementById("rd-cash-held").innerText = guestCashHeld;
    document.getElementById("rd-voucher-btn-amt").innerText = guestVoucherHeld;
    const btn = document.getElementById("rd-redeem-btn");
    if (btn) btn.disabled = guestVoucherHeld <= 0 || cashOnFloorAvailable;
    if (statusMsg !== null) {
        document.getElementById("rd-status-msg").innerText = statusMsg;
        if (typeof renderRedemptionDisplay === 'function') renderRedemptionDisplay();
    }
}

function redeemVoucherAtKiosk() {
    if (!inRedemptionRange || !redemptionGroup) return;
    if (guestVoucherHeld <= 0) {
        updateRedemptionUI("NO VOUCHER HELD TO REDEEM");
        return;
    }
    if (cashOnFloorAvailable) {
        updateRedemptionUI("COLLECT CASH ON FLOOR FIRST ('R')");
        return;
    }
    const payout = guestVoucherHeld;
    guestVoucherHeld = 0;
    history.unshift({ date: new Date().toLocaleTimeString(), amt: `£${payout}`, loc: "KIOSK_VOUCHER_TO_CASH" });
    spawnCashOnFloor(payout, redemptionGroup.position.x - 8, redemptionGroup.position.z);
    updateRedemptionUI(`DISPENSED £${payout} CASH — PRESS 'R' TO COLLECT`);
    updateGuestMachineUI(`REDEEMED £${payout} VOUCHER — COLLECT CASH WITH 'R'`);
    updatePenumbraHud();
}

function insertGuestCash(amount) {
    if (isExcludedEverywhere() || !isGuestMode || !wasInPenumbraRange) return;
    if (guestCashHeld < amount) {
        updateGuestMachineUI(`NOT ENOUGH CASH HELD (HAVE £${guestCashHeld})`);
        return;
    }
    if (guestSpent + amount > guestLimit) {
        updateGuestMachineUI(`EXCEEDS GUEST LIMIT (£${guestLimit})`);
        return;
    }
    guestCashHeld -= amount;
    balance += amount;
    guestSpent += amount;
    isUnlocked = true;
    history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${amount}`, loc: "GUEST_CASH_IN" });
    spinResultMsg = guestLimitLockedUntilCashOut ? "LIMIT SET — SPIN (£2.00)" : "SET LIMIT & SPIN (£2.00)";
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    updateGuestMachineUI(`INSERTED £${amount} INTO MACHINE`);
    updateRedemptionUI();
    updatePenumbraStats();
}

function insertGuestVoucher() {
    if (isExcludedEverywhere() || !isGuestMode || !wasInPenumbraRange || isSpinning) return;
    if (guestVoucherHeld <= 0) {
        updateGuestMachineUI("NO VOUCHER HELD TO INSERT");
        return;
    }
    const amount = guestVoucherHeld;
    if (guestSpent + amount > guestLimit) {
        updateGuestMachineUI(`VOUCHER (£${amount}) EXCEEDS GUEST LIMIT (£${guestLimit})`);
        return;
    }
    guestVoucherHeld = 0;
    balance += amount;
    guestSpent += amount;
    isUnlocked = true;
    history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${amount}`, loc: "GUEST_VOUCHER_IN" });
    spinResultMsg = guestLimitLockedUntilCashOut ? "LIMIT SET — SPIN (£2.00)" : "SET LIMIT & SPIN (£2.00)";
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    updateGuestMachineUI(`INSERTED £${amount} VOUCHER INTO MACHINE`);
    updateRedemptionUI();
    updatePenumbraStats();
}

function setGuestMachineLimit(lim) {
    if (isExcludedEverywhere() || !isGuestMode || !wasInPenumbraRange || guestLimitLockedUntilCashOut) return;
    guestLimit = lim;
    guestLimitLockedUntilCashOut = true;
    setGuestLimitControlsDisabled(true);
    spinResultMsg = `LIMIT SET: £${lim} — SPIN (£2.00)`;
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    updateGuestMachineUI(`GUEST LIMIT SET TO £${lim} (LOCKED UNTIL CASH OUT)`);
}

function applyGuestCustomLimit() {
    if (isExcludedEverywhere() || !isGuestMode || !wasInPenumbraRange || guestLimitLockedUntilCashOut) return;
    const val = parseInt(document.getElementById("gm-custom-limit").value, 10);
    if (isNaN(val) || val <= 0) {
        updateGuestMachineUI("ENTER A VALID £ LIMIT");
        return;
    }
    setGuestMachineLimit(val);
}

function cashOutGuestVoucher() {
    if (!isGuestMode || !wasInPenumbraRange || isSpinning) return;
    if (balance <= 0) {
        updateGuestMachineUI("NO MACHINE CREDITS TO CASH OUT");
        return;
    }
    const payout = balance;
    balance = 0;
    isUnlocked = false;
    guestLimitLockedUntilCashOut = false;
    setGuestLimitControlsDisabled(false);
    history.unshift({ date: new Date().toLocaleTimeString(), amt: `£${payout}`, loc: "VOUCHER_OUT" });
    spinResultMsg = isExcludedEverywhere() ? "SELF-EXCLUDED // LOCKED" : `CASHED OUT £${payout} VOUCHER`;
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    spawnVoucherOnFloor(payout);
    readyToPlaySpin = false;
    refreshSpinButtonVisibility();
    updatePenumbraStats();
    updateGuestMachineUI(`VOUCHER £${payout} PRINTED — PRESS 'R' TO COLLECT`);
}

function saveUserData() {
    const emailKey = currentUserEmail || "member@penumbra.io";
    try {
        const profNameEl = document.getElementById("prof-name");
        const data = {
            balance,
            history,
            limit: sessionLimit,
            limitLocked: isLimitLocked,
            name: profNameEl ? profNameEl.innerText.replace("NAME: ", "") : "Member"
        };
        localStorage.setItem("penumbra_v7_" + emailKey, JSON.stringify(data));
    } catch (_) {}
}

function loadUserData(email) {
    try {
        const raw = localStorage.getItem("penumbra_v7_" + email);
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
}

function showPenumbraScreen(id) {
    if (isExcludedEverywhere() && id !== "sc-satse") {
        const lockdownEl = document.getElementById("phone-lockdown-overlay");
        if (lockdownEl) lockdownEl.style.display = "flex";
        return;
    }
    document.querySelectorAll("#ui-container .os-screen").forEach(s => s.classList.remove("active"));
    const target = document.getElementById(id);
    if (target) target.classList.add("active");
    if (id === "sc-history") updateHistoryUI();
    if (id === "sc-deposit" || id === "sc-dashboard") updatePenumbraStats();
    if (id === "sc-guest-scan") {
        document.getElementById("laser-line").style.display = "none";
        document.getElementById("guest-status").style.color = "#00FFFF";
        document.getElementById("guest-status").innerText = "READY FOR OPTICAL MUGSHOT SCAN";
        document.getElementById("feed-border").style.borderColor = "#00FFFF";
        document.getElementById("run-scan-btn").style.display = "block";
        document.getElementById("run-scan-btn").innerText = "RUN DATABASE SCAN";
        document.getElementById("run-scan-btn").disabled = false;
        document.getElementById("guest-back-btn").style.display = "block";
    }
}

function enterMachinePlayMode() {
    if (isExcludedEverywhere()) {
        const lockdownEl = document.getElementById("phone-lockdown-overlay");
        if (lockdownEl) lockdownEl.style.display = "flex";
        return;
    }
    if (balance <= 0) {
        showPenumbraScreen("sc-deposit");
        return;
    }
    isUnlocked = true;
    readyToPlaySpin = true;
    togglePhone(false);
    refreshSpinButtonVisibility();
}

function togglePhone(forceState = null) {
    phoneActive = forceState !== null ? forceState : !phoneActive;
    const ui = document.getElementById("ui-container");
    if (!ui) return;
    ui.classList.toggle("active-phone", phoneActive);
    if (phoneActive) {
        closeDialogue();
        toggleMobileCheckin(false);
        toggleKioskTouch(false);
        if (nationalAppActive) toggleNationalApp(false);
        if (safeHouseActive) toggleSafeHouse(false);
        isAimFiring = false;
        updatePenumbraStats();
        ui.style.display = "flex";
        if (isExcludedEverywhere()) {
            document.getElementById("phone-lockdown-overlay").style.display = "flex";
        } else {
            document.getElementById("phone-lockdown-overlay").style.display = "none";
            showPenumbraScreen("sc-os-start");
        }
    } else {
        ui.style.display = "none";
    }
    refreshSpinButtonVisibility();
}

function triggerMachineScan() {
    if (isScanning) return;
    if (isExcludedEverywhere()) {
        document.getElementById("phone-lockdown-overlay").style.display = "flex";
        return;
    }
    isScanning = true;
    document.getElementById("run-scan-btn").disabled = true;
    document.getElementById("laser-line").style.display = "block";
    document.getElementById("guest-status").innerText = "CAPTURING MUGSHOT & QUERYING REGISTRY...";

    const beamGeo = new THREE.CylinderGeometry(0.4, 0.4, 1, 8);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.6 });
    scanBeam = new THREE.Mesh(beamGeo, beamMat);
    scene.add(scanBeam);

    setTimeout(() => {
        if (!isScanning) return;
        isScanning = false;
        if (scanBeam) {
            scene.remove(scanBeam);
            scanBeam = null;
        }
        document.getElementById("laser-line").style.display = "none";

        if (isExcludedEverywhere()) {
            document.getElementById("feed-border").style.borderColor = "#ff0000";
            document.getElementById("guest-status").style.color = "#ff0000";
            document.getElementById("guest-status").innerHTML = "<b>SELF-EXCLUSION MATCH!</b><br>TERMINAL LOCKED.";
            document.getElementById("alarm-overlay").style.display = "block";
            setTimeout(() => { document.getElementById("alarm-overlay").style.display = "none"; }, 2500);
            isUnlocked = false;
            spinResultMsg = "SELF-EXCLUDED // LOCKED";
            if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
            setTimeout(() => {
                document.getElementById("phone-lockdown-overlay").style.display = "flex";
            }, 900);
            return;
        }

        document.getElementById("feed-border").style.borderColor = "#20c20e";
        document.getElementById("guest-status").style.color = "#20c20e";
        document.getElementById("guest-status").innerHTML = "<b>GUEST SCAN CLEAR!</b><br>PUTTING PHONE AWAY...";

        isGuestMode = true;
        guestLimit = Infinity;
        guestSpent = 0;
        guestLimitLockedUntilCashOut = false;
        setGuestLimitControlsDisabled(false);
        if (balance > 0) {
            isUnlocked = true;
            spinResultMsg = "LIMIT FORGOTTEN — SPIN (£2.00)";
        } else {
            spinResultMsg = "ENTER MONEY INTO MACHINE";
        }
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();

        setTimeout(() => {
            togglePhone(false);
            if (!initialFloorCashGiven) {
                initialFloorCashGiven = true;
                const pPos = getActivePlayerPos();
                spawnCashOnFloor(100, pPos.x - 6, pPos.z);
                updateGuestMachineUI("COLLECT £100 CASH WITH 'R', THEN ENTER MONEY INTO MACHINE");
            } else {
                updateGuestMachineUI("NEW GUEST SESSION — PREVIOUS LIMIT FORGOTTEN");
            }
            updatePenumbraHud();
        }, 600);
    }, 1200);
}

function memberSync(openDash = true, isLogin = true) {
    if (isExcludedEverywhere()) {
        document.getElementById("alarm-overlay").style.display = "block";
        setTimeout(() => { document.getElementById("alarm-overlay").style.display = "none"; }, 2500);
        document.getElementById("phone-lockdown-overlay").style.display = "flex";
        isUnlocked = false;
        readyToPlaySpin = false;
        spinResultMsg = "SELF-EXCLUDED // LOCKED";
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
        return;
    }

    isGuestMode = false;
    guestLimitLockedUntilCashOut = false;
    setGuestLimitControlsDisabled(false);
    document.getElementById("guest-machine-panel").style.display = "none";

    const nameVal = document.getElementById("auth-name").value || "Members No.1";
    const emailVal = document.getElementById("auth-email").value || "member@penumbra.io";
    currentUserEmail = emailVal;

    const saved = loadUserData(emailVal);
    if (isLogin && saved) {
        if (typeof saved.balance === "number") {
            balance = saved.balance;
        }
        history = saved.history || [];
        sessionLimit = saved.limit || Infinity;
        isLimitLocked = saved.limitLocked || false;
        document.getElementById("prof-name").innerText = "NAME: " + saved.name;
    } else {
        history = [];
        sessionLimit = Infinity;
        isLimitLocked = false;
        document.getElementById("prof-name").innerText = "NAME: " + nameVal;
        saveUserData();
    }
    isUnlocked = true;
    document.getElementById("prof-email").innerText = emailVal;
    updatePenumbraStats();
    if (openDash) showPenumbraScreen("sc-dashboard");
    spinResultMsg = "PRESS SPIN TO PLAY (£2.00)";
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    updatePenumbraHud();
}

function hardResetOS() {
    saveUserData();
    balance = 333;
    isUnlocked = false;
    isScanning = false;
    isGuestMode = false;
    initialFloorCashGiven = false;
    guestCashHeld = 0;
    guestLimit = Infinity;
    guestSpent = 0;
    guestVoucherValue = 0;
    guestVoucherHeld = 0;
    guestLimitLockedUntilCashOut = false;
    setGuestLimitControlsDisabled(false);
    cashOnFloorAvailable = false;
    cashOnFloorAmount = 0;
    voucherAvailableToCollect = false;
    if (cashOnFloorMesh) { scene.remove(cashOnFloorMesh); cashOnFloorMesh = null; }
    if (voucherMesh) { scene.remove(voucherMesh); voucherMesh = null; }
    document.getElementById("guest-machine-panel").style.display = "none";
    document.getElementById("redemption-panel").style.display = "none";
    history = [];
    currentUserEmail = null;
    sessionLimit = Infinity;
    isLimitLocked = false;
    hasSelfExcluded = false;
    isSelfExcluded = false;
    selfExclusionSource = 'NONE';
    hasChangedAppearance = false;
    hasChangedPhone = false;
    activeAppearanceLabel = 'STANDARD OPERATIVE';
    activeBurnerPhoneLabel = 'SIM-001 (07700-900111)';
    crossAccountStage = 0;
    crossAccountFlaggedToReception = false;
    duplicateAccountDetected = false;
    safeHouseDoorOpen = false;
    safeHouseDoorTargetAngle = 0;
    secretMissionActive = false;
    secretMissionStage = 'none';
    if (scanBeam) { scene.remove(scanBeam); scanBeam = null; }
    document.getElementById("alarm-overlay").style.display = "none";
    document.getElementById("phone-lockdown-overlay").style.display = "none";
    showPenumbraScreen("sc-os-start");
    spinResultMsg = "APPROACH TO SYNC";
    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    if (typeof renderRedemptionDisplay === 'function') renderRedemptionDisplay();
    readyToPlaySpin = false;
    refreshSpinButtonVisibility();
    updatePenumbraStats();
    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
}

function addFunds(amt) {
    if (isExcludedEverywhere()) {
        document.getElementById("phone-lockdown-overlay").style.display = "flex";
        return;
    }
    if (balance + amt > sessionLimit) {
        document.getElementById("limit-warning").style.display = "block";
        setTimeout(() => { document.getElementById("limit-warning").style.display = "none"; }, 2000);
        return;
    }
    balance += amt;
    history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${amt}`, loc: "TOP_UP" });
    saveUserData();
    updatePenumbraStats();
    refreshSpinButtonVisibility();
}

function lockLimitUI() {
    isLimitLocked = true;
    document.querySelectorAll(".limit-ctrl").forEach(el => { el.disabled = true; });
    const btn = document.getElementById("dash-limit-btn");
    btn.innerText = "SET MONTHLY LIMIT (LOCKED FOR 28 DAYS)";
    btn.disabled = true;
}

function setPresetLimit(lim) {
    if (isExcludedEverywhere() || isLimitLocked) return;
    sessionLimit = lim;
    document.getElementById("limit-input").value = lim === Infinity ? "" : lim;
    if (lim !== Infinity) {
        lockLimitUI();
        history.unshift({ date: new Date().toLocaleTimeString(), amt: `£${lim} LIMIT`, loc: "MONTHLY_LIMIT_LOCKED" });
    }
    saveUserData();
    updatePenumbraStats();
    showPenumbraScreen("sc-dashboard");
}

function saveLimits() {
    if (isExcludedEverywhere() || isLimitLocked) return;
    const val = document.getElementById("limit-input").value;
    sessionLimit = val ? parseInt(val, 10) : Infinity;
    if (sessionLimit !== Infinity) {
        lockLimitUI();
        history.unshift({ date: new Date().toLocaleTimeString(), amt: `£${sessionLimit} LIMIT`, loc: "MONTHLY_LIMIT_LOCKED" });
    }
    saveUserData();
    updatePenumbraStats();
    showPenumbraScreen("sc-dashboard");
}

function updatePenumbraStats() {
    const balEl = document.getElementById("ui-balance");
    const topupEl = document.getElementById("ui-balance-topup");
    const limEl = document.getElementById("ui-limit-disp");

    if (balEl) balEl.innerText = balance;
    if (topupEl) topupEl.innerText = balance;
    if (limEl) limEl.innerText = sessionLimit === Infinity ? "NONE" : "£" + sessionLimit;

    if (!isExcludedEverywhere() && isUnlocked && !isSpinning && typeof renderSlotDisplay === 'function') renderSlotDisplay();
    if (isGuestMode) updateGuestMachineUI();
    if (inRedemptionRange) updateRedemptionUI();
    updatePenumbraHud();
    syncNationalAppUI();
}

function updateHistoryUI() {
    document.getElementById("history-list").innerHTML = history.length
        ? history.map(h => `<div class="history-row"><span>${h.date}</span><span>${h.amt}</span><span>${h.loc}</span></div>`).join("")
        : "";
}

function sendChat() {
    const inp = document.getElementById("chat-input");
    if (!inp.value) return;
    const box = document.getElementById("chat-box");
    const sender = document.getElementById("prof-name").innerText.split(": ")[1];
    const msg = inp.value;
    box.innerHTML += `<div class="chat-msg"><b>${sender}:</b> ${msg}</div>`;
    inp.value = "";
    box.scrollTop = box.scrollHeight;
    history.unshift({ date: new Date().toLocaleTimeString(), amt: "LIVE CHAT", loc: msg });
    saveUserData();
    setTimeout(() => {
        box.innerHTML += '<div class="chat-msg" style="color:#00FFFF"><b>FACILITY_COMMS:</b> Link active.</div>';
        box.scrollTop = box.scrollHeight;
    }, 800);
}

function switchSatseTab(tab) {
    const tabs = ["dash", "form", "venues", "notify", "history", "track", "support", "consent", "freedom"];
    tabs.forEach(t => {
        document.getElementById("satse-sec-" + t).classList.toggle("active", t === tab);
        document.getElementById("satse-t-" + t).classList.toggle("active", t === tab);
    });
}

function applySatseMobileExclusion(dur) {
    const cleanDur = dur || "Indefinite";
    satseExpiry = new Date();
    let years = 0;
    if (cleanDur.includes("6")) years = 0.5;
    else if (cleanDur.includes("1")) years = 1;
    else if (cleanDur.includes("5")) years = 5;
    else years = 100;
    satseExpiry.setFullYear(satseExpiry.getFullYear() + years);
    const expStr = satseExpiry.toLocaleDateString();

    const countdownEl = document.getElementById("satse-countdown");
    if (countdownEl) countdownEl.innerText = "Expires: " + expStr;

    const nameVal = (document.getElementById("satse-name")?.value || "").trim() || "Mobile User";
    satseTrack.push({ name: nameVal, status: "Excluded", duration: cleanDur, expiry: expStr });
    if (typeof renderSatseTrack === 'function') renderSatseTrack();

    hasSelfExcluded = true;
    isSelfExcluded = true;
    selfExclusionSource = `MOBILE S.A.T.S.E. (${cleanDur})`;
    hasCheckedIn = false;
    isUnlocked = false;
    readyToPlaySpin = false;
    spinResultMsg = "SELF-EXCLUDED // LOCKED";

    if (hasChangedAppearance || hasChangedPhone) {
        crossAccountStage = 1;
        crossAccountFlaggedToReception = true;
        duplicateAccountDetected = true;
    }

    if (typeof triggerGlobalSelfExclusion === 'function') {
        triggerGlobalSelfExclusion(selfExclusionSource);
    }

    const spinBtn = document.getElementById("spin-touch-btn");
    if (spinBtn) spinBtn.style.display = "none";

    const gmPanel = document.getElementById("guest-machine-panel");
    if (gmPanel) gmPanel.style.display = "none";

    const lockdownEl = document.getElementById("phone-lockdown-overlay");
    if (lockdownEl) lockdownEl.style.display = "flex";

    if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
    if (typeof renderReceptionMonitor === 'function') renderReceptionMonitor();
    if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
    if (typeof syncNationalAppUI === 'function') syncNationalAppUI();
    if (typeof updateStatusHud === 'function') updateStatusHud();

    const msgEl = document.getElementById("satse-submit-msg");
    if (msgEl) msgEl.innerText = "EXCLUSION ACTIVE — ALL GAMBLING & CHECK-INS LOCKED";
}

function submitSatseExclusion() {
    const dur = document.getElementById("satse-duration")?.value || "Indefinite";
    applySatseMobileExclusion(dur);
}

function exitSatsePortal() {
    if (isExcludedEverywhere()) {
        document.getElementById("phone-lockdown-overlay").style.display = "flex";
        document.getElementById("spin-touch-btn").style.display = "none";
        isUnlocked = false;
        readyToPlaySpin = false;
        spinResultMsg = "SELF-EXCLUDED // LOCKED";
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
        updateStatusHud();
    } else {
        showPenumbraScreen("sc-dashboard");
    }
}

function logSatseHistory(action, details) {
    satseHistory.unshift({ action, details, date: new Date().toLocaleTimeString() });
    const el = document.getElementById("satse-history-log");
    if (el) el.innerHTML = satseHistory.map(h => `<div><b>${h.action}:</b> ${h.details} (${h.date})</div>`).join("");
}

function renderSatseTrack() {
    const el = document.getElementById("satse-track-log");
    if (el) el.innerHTML = satseTrack.map(t => `<div>${t.name} | ${t.status} | ${t.duration} (Exp: ${t.expiry})</div>`).join("");
}

function addSatseVenue() {
    const vType = document.getElementById("satse-v-type").value;
    const vName = document.getElementById("satse-v-name").value.trim();
    if (!vName) return;
    satseVenues.push({ type: vType, name: vName });
    const sel = document.getElementById("satse-notify-sel");
    if (sel) sel.innerHTML = satseVenues.map((v, idx) => `<option value="${idx}">${v.type} - ${v.name}</option>`).join("");
    document.getElementById("satse-v-name").value = "";
    logSatseHistory("Venue Added", vType + " - " + vName);
}

function notifySatseVenue() {
    const idx = document.getElementById("satse-notify-sel").value;
    if (idx === "" || !satseVenues.length) return;
    const v = satseVenues[idx];
    document.getElementById("satse-notify-msg").innerText = "Alert recorded for " + v.name;
    logSatseHistory("Notified", v.name);
}

function openSatseChat() {
    document.getElementById("satse-chat-box").style.display = "block";
    logSatseHistory("Support Accessed", "Opened live chat demo");
}

function sendSatseChat() {
    const inp = document.getElementById("satse-chat-in");
    const msg = inp.value.trim();
    if (!msg) return;
    const msgs = document.getElementById("satse-chat-msgs");
    msgs.innerHTML += `<div style="color:#4fc3f7">You: ${msg}</div>`;
    inp.value = "";
    logSatseHistory("Support Message Sent", msg);
    setTimeout(() => {
        msgs.innerHTML += "<div>Support: Demo response received.</div>";
        msgs.scrollTop = msgs.scrollHeight;
        logSatseHistory("Support Message Received", "Demo response");
    }, 800);
}

function saveSatseConsent() {
    const val = document.querySelector('input[name="satse-ads"]:checked').value;
    document.getElementById("satse-consent-msg").innerText = "SAVED";
    logSatseHistory("Ads Consent Updated", val === "yes" ? "Consenting to ads" : "Opted out of ads");
}

function triggerSlotSpin() {
    if (isExcludedEverywhere()) {
        isUnlocked = false;
        readyToPlaySpin = false;
        spinResultMsg = "SELF-EXCLUDED // LOCKED";
        const spinBtn = document.getElementById("spin-touch-btn");
        if (spinBtn) spinBtn.style.display = "none";
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
        return;
    }
    if (isSpinning || !isUnlocked || balance < 2) return;
    isSpinning = true;
    balance -= 2;
    history.unshift({ date: new Date().toLocaleTimeString(), amt: "-£2.00", loc: "SLOT_SPIN" });
    updatePenumbraStats();
    let ticks = 0;
    const iv = setInterval(() => {
        reels = [
            SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
            SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
            SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)]
        ];
        spinResultMsg = "SPINNING...";
        if (typeof renderSlotDisplay === 'function') renderSlotDisplay();
        ticks++;
        if (ticks > 18) {
            clearInterval(iv);
            finishSpin();
        }
    }, 80);
}

function finishSpin() {
    const roll = Math.random();
    let win = 0;
    if (roll < 0.65) {
        let r1, r2, r3;
        do {
            r1 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
            r2 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
            r3 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
        } while (r1 === r2 && r2 === r3);
        reels = [r1, r2, r3];
        spinResultMsg = "NO MATCH! TRY AGAIN";
    } else if (roll < 0.85) {
        const sym = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
        reels = [sym, sym, sym];
        win = 2;
        balance += win;
        history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${win}`, loc: "SLOT_WIN" });
        spinResultMsg = "TRIPLE MATCH! WON +£2";
    } else if (roll < 0.95) {
        reels = ["⭐", "⭐", "⭐"];
        win = 3;
        balance += win;
        history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${win}`, loc: "SLOT_WIN" });
        spinResultMsg = "NICE HIT! WON +£3";
    } else {
        reels = ["7️⃣", "7️⃣", "7️⃣"];
        win = 5;
        balance += win;
        history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${win}`, loc: "SLOT_WIN" });
        spinResultMsg = "JACKPOT! WON +£5";
    }
    isSpinning = false;
    if (!isGuestMode) saveUserData();
    updatePenumbraStats();
}

function handleCollectKeyR() {
    if (cashOnFloorAvailable) {
        cashOnFloorAvailable = false;
        if (cashOnFloorMesh) {
            scene.remove(cashOnFloorMesh);
            cashOnFloorMesh = null;
        }
        const collectedCash = cashOnFloorAmount;
        cashOnFloorAmount = 0;
        guestCashHeld += collectedCash;
        history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${collectedCash}`, loc: "FLOOR_CASH_COLLECTED" });
        updateGuestMachineUI(`COLLECTED £${collectedCash} CASH!`);
        if (inRedemptionRange) {
            updateRedemptionUI(`COLLECTED £${collectedCash} CASH!`);
        }
        updatePenumbraHud();
        return true;
    }
    if (voucherAvailableToCollect) {
        voucherAvailableToCollect = false;
        if (voucherMesh) {
            scene.remove(voucherMesh);
            voucherMesh = null;
        }
        guestVoucherHeld += guestVoucherValue;
        const collectedAmt = guestVoucherValue;
        guestVoucherValue = 0;
        history.unshift({ date: new Date().toLocaleTimeString(), amt: `+£${collectedAmt}`, loc: "VOUCHER_COLLECTED" });
        updateGuestMachineUI(`COLLECTED £${collectedAmt} VOUCHER! INSERT IN MACHINE OR CASH KIOSK`);
        if (typeof renderRedemptionDisplay === 'function') renderRedemptionDisplay();
        if (inRedemptionRange) {
            updateRedemptionUI();
        }
        updatePenumbraHud();
        return true;
    }
    return false;
}

function updatePenumbraProximity(pos) {
    if (currentMap !== 'earth') return;
    const near = getNearestPenumbraMachinePos(pos);
    const spinBtn = document.getElementById("spin-touch-btn");

    if (near.pos && near.dist < PENUMBRA_ENTER_DIST) {
        if (!wasInPenumbraRange) {
            wasInPenumbraRange = true;
            if (!isGuestMode) {
                togglePhone(true);
            } else {
                updateGuestMachineUI();
            }
        }
        if (spinBtn) {
            if (!isExcludedEverywhere() && !phoneActive && !nationalAppActive && !safeHouseActive && !isGuestMode) {
                spinBtn.style.display = "flex";
            } else {
                spinBtn.style.display = "none";
            }
        }
        updateMobileControlVisibility();
    } else if (near.dist > PENUMBRA_EXIT_DIST && wasInPenumbraRange) {
        wasInPenumbraRange = false;
        readyToPlaySpin = false;
        isUnlocked = false;
        if (isGuestMode) {
            endGuestSessionOnLeave();
        } else {
            togglePhone(false);
        }
        refreshSpinButtonVisibility();
    }

    if (redemptionGroup) {
        const distKiosk = pos.distanceTo(redemptionGroup.position);
        if (distKiosk < KIOSK_ENTER_DIST) {
            if (!inRedemptionRange) {
                inRedemptionRange = true;
                updateRedemptionUI(guestVoucherHeld > 0 ? `READY TO REDEEM £${guestVoucherHeld} VOUCHER` : "INSERT VOUCHER TO DISPENSE CASH");
                updatePenumbraHud();
            }
        } else if (distKiosk > KIOSK_EXIT_DIST && inRedemptionRange) {
            inRedemptionRange = false;
            const rPanel = document.getElementById("redemption-panel");
            if (rPanel) rPanel.style.display = "none";
            updatePenumbraHud();
        }
    }
}

function isAnyOverlayOpen() {
    return dialogueActive || mobileCheckinActive || kioskTouchActive || phoneActive || nationalAppActive || safeHouseActive;
}

function dismissOverlayIfSafe() {
    const activeEl = document.activeElement;
    if (activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName)) {
        return false;
    }
    if (safeHouseActive) {
        toggleSafeHouse(false);
        return true;
    }
    if (nationalAppActive) {
        toggleNationalApp(false);
        return true;
    }
    if (dialogueActive) {
        closeDialogue();
        return true;
    }
    if (phoneActive) {
        togglePhone(false);
        return true;
    }
    if (mobileCheckinActive) {
        toggleMobileCheckin(false);
        return true;
    }
    if (kioskTouchActive) {
        toggleKioskTouch(false);
        return true;
    }
    return false;
}

function updateStatusHud() {
    const statusHud = document.getElementById('quantum-status-hud');
    const gearHud = document.getElementById('gear-status-hud');

    if (gearHud) {
        if (hasCrowbar) {
            gearHud.innerText = 'HEAVY CROWBAR EQUIPPED';
            gearHud.style.color = '#FFAA00';
        } else if (hasChangedAppearance || hasChangedPhone) {
            gearHud.innerText = `${activeAppearanceLabel} | ${activeBurnerPhoneLabel.split(' ')[0]}`;
            gearHud.style.color = '#00FFFF';
        } else {
            gearHud.innerText = 'NONE';
            gearHud.style.color = '#668877';
        }
    }

    if (!statusHud) return;

    if (secretMissionActive && secretMissionStage === 'launch_to_orbit') {
        statusHud.innerText = `SECRET MISSION: FLY VIPER-1 ABOVE ALT ${SPACE_WARP_ALTITUDE}`;
        statusHud.style.color = '#00FFFF';
    } else if (currentMap === 'space') {
        statusHud.innerText = 'SECTOR: ORBITAL SPACE STATION';
        statusHud.style.color = '#00FFFF';
    } else if (crossAccountFlaggedToReception || duplicateAccountDetected) {
        statusHud.innerText = 'DUPLICATE ACCOUNT FLAGGED: GO TO RECEPTION';
        statusHud.style.color = '#FFAA00';
    } else if (isExcludedEverywhere()) {
        statusHud.innerText = 'EXCLUDED // GO TO RECEPTION OR SAFE HOUSE';
        statusHud.style.color = '#FF4433';
    } else if (hasCheckedIn) {
        statusHud.innerText = isMember ? `CHECKED IN // MEMBER #${membershipNumber || '12345678'}` : 'CHECKED IN // GUEST';
        statusHud.style.color = '#00FFFF';
    } else if (brokenInCount > 0) {
        statusHud.innerText = `BROKEN IN (x${brokenInCount})`;
        statusHud.style.color = '#FFAA00';
    } else if (flownInCount > 0) {
        statusHud.innerText = `FLOWN IN (x${flownInCount})`;
        statusHud.style.color = '#00FFFF';
    } else if (sneakCount > 0) {
        statusHud.innerText = `SNUCK THROUGH (x${sneakCount})`;
        statusHud.style.color = '#FF00FF';
    } else {
        statusHud.innerText = 'UNCHECKED';
        statusHud.style.color = '#20C20E';
    }
}

function showEntryBanner(headline, subline, accentHex = '#FF00FF', bgRgba = 'rgba(20, 0, 28, 0.94)') {
    const banner = document.getElementById('snuck-banner');
    if (!banner) return;
    banner.style.borderColor = accentHex;
    banner.style.color = accentHex;
    banner.style.background = bgRgba;
    banner.style.textShadow = `0 0 16px ${accentHex}`;
    banner.style.boxShadow = `0 0 30px ${accentHex}66`;
    banner.innerHTML = `${headline}<br><span style="font-size:0.78rem;color:#fff;">[${subline}]</span>`;
    banner.style.display = 'block';

    if (sneakBannerTimeout) clearTimeout(sneakBannerTimeout);
    sneakBannerTimeout = setTimeout(() => {
        if (banner) banner.style.display = 'none';
    }, 3600);
}

function setReceptionMemberRecordVisible(visible) {
    showMemberDossierOnMonitor = Boolean(visible);
    if (typeof renderReceptionMonitor === 'function') renderReceptionMonitor();
}

let kioskAlarmTimeout = null;

function triggerCameraFlashEffect() {
    const isAlert = isExcludedEverywhere();
    const flashEl = document.getElementById('flash');
    if (flashEl) {
        flashEl.style.background = isAlert ? '#ff1e1e' : '#ffffff';
        flashEl.style.opacity = isAlert ? '0.65' : '0.95';
        setTimeout(() => {
            flashEl.style.opacity = '0';
            flashEl.style.background = '#ffffff';
        }, 160);
    }
    if (kioskCameraFlashLight) {
        kioskCameraFlashLight.color.setHex(isAlert ? 0xFF1E1E : 0xFFFFFF);
        kioskCameraFlashLight.intensity = 22;
        setTimeout(() => {
            if (kioskCameraFlashLight) {
                kioskCameraFlashLight.intensity = 0;
                kioskCameraFlashLight.color.setHex(0xFFFFFF);
            }
        }, 200);
    }
    if (kioskCameraLens && kioskCameraLens.material) {
        kioskCameraLens.material.color.setHex(isAlert ? 0xFF1E1E : 0x00FFFF);
        setTimeout(() => {
            if (kioskCameraLens && kioskCameraLens.material) {
                kioskCameraLens.material.color.setHex(0x00FFFF);
            }
        }, 240);
    }
}

function triggerKioskFiveSecondAlarm() {
    const alarmEl = document.getElementById('alarm-overlay');
    if (alarmEl) {
        alarmEl.style.display = 'block';
    }
    triggerCameraFlashEffect();
    if (kioskAlarmTimeout) clearTimeout(kioskAlarmTimeout);
    kioskAlarmTimeout = setTimeout(() => {
        if (alarmEl) alarmEl.style.display = 'none';
        kioskAlarmTimeout = null;
    }, 5000);
}

function startKioskScanSequence() {
    if (kioskScanTimer) clearInterval(kioskScanTimer);
    kioskScanTimer = setInterval(() => {
        kioskScanStep++;
        if (kioskScanStep < 5) {
            if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
        } else {
            clearInterval(kioskScanTimer);
            kioskScanTimer = null;
            if (isExcludedEverywhere()) {
                kioskScreenState = 'rescan_prompt';
                if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
            } else {
                kioskScreenState = 'success';
                if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
            }
        }
    }, 220);
}

function startKioskRescanSequence() {
    if (kioskScanTimer) clearInterval(kioskScanTimer);
    kioskScanStep = 0;
    kioskScreenState = 'rescanning';
    if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();

    kioskScanTimer = setInterval(() => {
        kioskScanStep++;
        if (kioskScanStep < 5) {
            if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
        } else {
            clearInterval(kioskScanTimer);
            kioskScanTimer = null;
            crossAccountStage = 2;
            crossAccountFlaggedToReception = true;
            duplicateAccountDetected = true;
            secretMissionActive = true;
            if (secretMissionStage === 'none') secretMissionStage = 'launch_to_orbit';

            kioskScreenState = 'duplicate_account_final';
            triggerKioskFiveSecondAlarm();
            setReceptionMemberRecordVisible(true);
            updateStatusHud();
            if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
            if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();

            showEntryBanner(
                'DUPLICATE ACCOUNT DETECTED!',
                'GO TO RECEPTION — 2 ACCOUNTS FLAGGED ON RECEPTION SCREEN',
                '#FF3B30',
                'rgba(32, 4, 4, 0.96)'
            );
        }
    }, 200);
}

function toggleKioskTouch(forceState = null) {
    kioskTouchActive = forceState !== null ? forceState : !kioskTouchActive;
    if (kioskTouchActive) {
        closeDialogue();
        toggleMobileCheckin(false);
        togglePhone(false);
        if (nationalAppActive) toggleNationalApp(false);
        if (safeHouseActive) toggleSafeHouse(false);
        isAimFiring = false;
        kioskScreenState = 'start';
        const promptEl = document.getElementById('interact-prompt');
        if (promptEl) promptEl.style.display = 'none';
    } else if (kioskScanTimer) {
        clearInterval(kioskScanTimer);
        kioskScanTimer = null;
    }
    if (typeof renderKioskTouchScreen === 'function') renderKioskTouchScreen();
}

function handleKioskScreenClick(clientX, clientY) {
    if (!kioskScreenMesh || !renderer || !kioskScreenCanvas) return false;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const touchRay = new THREE.Raycaster();
    touchRay.setFromCamera(ndc, camera);
    const hits = touchRay.intersectObject(kioskScreenMesh, false);
    if (hits.length === 0) return false;

    const uv = hits[0].uv;
    if (!uv) return false;
    const px = uv.x * kioskScreenCanvas.width;
    const py = (1 - uv.y) * kioskScreenCanvas.height;

    for (const r of kioskHitRegions) {
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
            r.action();
            return true;
        }
    }
    if (!kioskTouchActive) {
        toggleKioskTouch(true);
        return true;
    }
    return false;
}

function showMobileScreen(screenId) {
    document.querySelectorAll('#mobile-checkin-container .os-screen').forEach(s => s.classList.remove('active'));
    const el = document.getElementById(screenId);
    if (el) el.classList.add('active');
}

function resetMobileCheckinScreens() {
    if (scanInterval) {
        clearInterval(scanInterval);
        scanInterval = null;
    }
    document.getElementById('reg-laser-line').style.display = 'none';
    document.getElementById('reg-feed-border').style.borderColor = '#00FFFF';
    document.getElementById('reg-scan-status').style.color = '#00FFFF';
    document.getElementById('reg-scan-status').innerText = 'READY FOR CAPTURE';
    document.getElementById('upload-btn').style.display = 'block';
    document.getElementById('upload-btn').innerText = 'CAPTURE & ADD MUGSHOT TO DATABASE';
    document.getElementById('reg-final-btn').style.display = 'none';
    document.getElementById('ui-success-msg').innerText = 'Mugshot clear. Authorized.';

    const badge = document.getElementById('cross-acct-badge');
    const desc = document.getElementById('cross-acct-desc');
    const qEl = document.getElementById('cross-acct-question');
    const yesBtn = document.getElementById('cross-acct-yes-btn');
    if (badge) {
        badge.style.color = '#ffaa00';
        badge.innerText = '⚠ SELF-EXCLUDED // DUPLICATE LINK';
    }
    if (desc) {
        desc.innerText = 'Biometric & new phone telemetry cross-matches your excluded primary account (#12345678).';
    }
    if (qEl) {
        qEl.style.color = '#00ffff';
        qEl.innerText = 'Rescan & verify identity?';
    }
    if (yesBtn) {
        yesBtn.style.display = 'block';
    }

    showMobileScreen('sc-start');
}

function toggleMobileCheckin(forceState = null) {
    mobileCheckinActive = forceState !== null ? forceState : !mobileCheckinActive;
    const container = document.getElementById('mobile-checkin-container');
    if (!container) return;
    const lockdown = document.getElementById('checkin-lockdown-overlay');
    if (mobileCheckinActive) {
        closeDialogue();
        toggleKioskTouch(false);
        togglePhone(false);
        if (nationalAppActive) toggleNationalApp(false);
        if (safeHouseActive) toggleSafeHouse(false);
        isAimFiring = false;
        resetMobileCheckinScreens();

        const excluded = isExcludedEverywhere();
        const disguisedAttempt = isDisguisedExclusionAttempt();

        container.style.borderColor = disguisedAttempt ? '#ffaa00' : (excluded ? '#ff3b30' : 'var(--alien-green)');
        container.style.display = 'flex';
        const promptEl = document.getElementById('interact-prompt');
        if (promptEl) promptEl.style.display = 'none';

        if (disguisedAttempt) {
            if (lockdown) lockdown.style.display = 'none';
            showMobileScreen('sc-start');
        } else if (excluded) {
            container.querySelectorAll('.os-screen').forEach(s => s.classList.remove('active'));
            if (lockdown) lockdown.style.display = 'flex';
        } else if (lockdown) {
            lockdown.style.display = 'none';
        }
    } else {
        if (scanInterval) {
            clearInterval(scanInterval);
            scanInterval = null;
        }
        if (lockdown) lockdown.style.display = 'none';
        container.style.borderColor = 'var(--alien-green)';
        container.style.display = 'none';
    }
}

function goToMemberPath() {
    userType = 'member';
    showMobileScreen('sc-member-choice');
}

function startGuestFlow() {
    userType = 'guest';
    startVerification();
}

function startVerification() {
    showMobileScreen('sc-camera');
}

function uploadSelfie() {
    const btn = document.getElementById('upload-btn');
    btn.innerText = 'ADDING MUGSHOT TO DATABASE...';
    document.getElementById('reg-laser-line').style.display = 'block';
    document.getElementById('reg-scan-status').innerText = 'STORING NEW USER MUGSHOT IN VENUE DATABASE...';
    setTimeout(() => {
        document.getElementById('reg-laser-line').style.display = 'none';
        if (isDisguisedExclusionAttempt()) {
            crossAccountStage = 1;
            duplicateAccountDetected = true;
            setReceptionMemberRecordVisible(true);
            showMobileScreen('sc-cross-account');
            return;
        }
        document.getElementById('reg-feed-border').style.borderColor = '#0f0';
        document.getElementById('reg-scan-status').style.color = '#0f0';
        document.getElementById('reg-scan-status').innerText = 'MUGSHOT SUCCESSFULLY ADDED. ACCESS GRANTED.';
        btn.style.display = 'none';
        document.getElementById('reg-final-btn').style.display = 'block';
    }, 1500);
}

function finishRegistration() {
    document.getElementById('ui-success-msg').innerText = 'Mugshot verified. Welcome to the Plaza.';
    showMobileScreen('sc-success');
}

function takePhoto() {
    const flashEl = document.getElementById('flash');
    if (flashEl) {
        flashEl.style.opacity = '1';
        setTimeout(() => { flashEl.style.opacity = '0'; }, 100);
    }
    showMobileScreen('sc-scanning');
    processScan();
}

function processScan() {
    const linesEl = document.getElementById('scan-lines');
    linesEl.innerHTML = '';
    let count = 0;
    if (scanInterval) clearInterval(scanInterval);
    scanInterval = setInterval(() => {
        linesEl.innerHTML += `> CHECKING MUGSHOT REGISTRY_${Math.floor(999 * Math.random())}... OK<br>`;
        linesEl.scrollTop = linesEl.scrollHeight;
        count++;
        if (count > 10) {
            clearInterval(scanInterval);
            scanInterval = null;
            if (isDisguisedExclusionAttempt()) {
                crossAccountStage = 1;
                duplicateAccountDetected = true;
                setReceptionMemberRecordVisible(true);
                showMobileScreen('sc-cross-account');
                return;
            }
            if (isExcludedEverywhere()) {
                toggleMobileCheckin(true);
                return;
            }
            document.getElementById('ui-success-msg').innerText = 'Mugshot clear. Authorized.';
            showMobileScreen('sc-success');
        }
    }, 100);
}

function triggerGateLowering() {
    if (isExcludedEverywhere()) {
        toggleMobileCheckin(true);
        return;
    }
    hasCheckedIn = true;
    isMember = (userType === 'member');
    if (isMember && !membershipNumber) membershipNumber = '12345678';
    setReceptionMemberRecordVisible(isMember);
    updateStatusHud();
    toggleMobileCheckin(false);
}

function setDialogueNode(speaker, speech, options) {
    dialogueActive = true;
    isAimFiring = false;
    currentDialogueOptions = options;

    document.getElementById('dialogue-speaker').innerText = speaker;
    document.getElementById('dialogue-speech').innerText = `"${speech}"`;

    const choicesEl = document.getElementById('dialogue-choices');
    choicesEl.innerHTML = '';

    options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.innerText = `[${idx + 1}] ${opt.label}`;
        btn.onclick = opt.action;
        choicesEl.appendChild(btn);
    });

    const leaveBtn = document.createElement('button');
    leaveBtn.className = 'choice-btn dismiss';
    leaveBtn.innerText = '[R] STEP AWAY';
    leaveBtn.onclick = closeDialogue;
    choicesEl.appendChild(leaveBtn);

    document.getElementById('dialogue-hud').style.display = 'block';
    const promptEl = document.getElementById('interact-prompt');
    if (promptEl) promptEl.style.display = 'none';
}

function closeDialogue() {
    dialogueActive = false;
    currentDialogueOptions = [];
    const hud = document.getElementById('dialogue-hud');
    if (hud) hud.style.display = 'none';
}

function acceptSecretSpaceMission() {
    secretMissionActive = true;
    secretMissionStage = 'launch_to_orbit';
    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    showEntryBanner(
        'SECRET MISSION ACCEPTED!',
        `BOARD VIPER-1 JET & CLIMB ABOVE ALTITUDE ${SPACE_WARP_ALTITUDE} INTO SPACE`,
        '#00FFFF',
        'rgba(0, 22, 34, 0.95)'
    );
    setDialogueNode(
        'RECEPTIONIST [COVERT LINK]',
        `Quietly—security is already tracing your account flag. Head out to the VIPER-1 jet, hit [W] + [Q] to climb past altitude ${SPACE_WARP_ALTITUDE}, and break orbit to the deep-space station.`,
        [
            { label: 'COPY THAT — MOVING TO JET', action: closeDialogue }
        ]
    );
}

function receptionCaughtSelfExcluded(reasonText) {
    hasCheckedIn = false;
    crossAccountFlaggedToReception = true;
    setReceptionMemberRecordVisible(true);
    updateStatusHud();

    const isDup = Boolean(duplicateAccountDetected || hasChangedAppearance || hasChangedPhone);
    const dupNote = isDup
        ? ` My screen shows 2 ACCOUNTS linked to you: Primary (#${membershipNumber || '12345678'} — EXCLUDED) and your new disguise/burner (${activeBurnerPhoneLabel}).`
        : '';

    setDialogueNode(
        'RECEPTIONIST',
        `${reasonText}${dupNote} Hold on... my terminal just opened an off-the-record orbital extraction channel. Since you're already flagged, do you want the secret mission?`,
        [
            { label: 'ACCEPT SECRET SPACE MISSION (VIPER-1)', action: acceptSecretSpaceMission },
            { label: 'NO THANKS (STEP AWAY)', action: closeDialogue }
        ]
    );
}

function startReceptionDialogue() {
    const excluded = isExcludedEverywhere();
    const isDup = Boolean(duplicateAccountDetected || isDisguisedExclusionAttempt());

    if (isDup) {
        duplicateAccountDetected = true;
        receptionCaughtSelfExcluded('Caught you! The system flagged you for a DUPLICATE ACCOUNT—your new look and phone still match your self-excluded profile.');
        return;
    }

    if (excluded || crossAccountFlaggedToReception) {
        receptionCaughtSelfExcluded(`Hold right there—my monitor shows you are actively SELF-EXCLUDED (via ${selfExclusionSource}). Entry is denied.`);
        return;
    }

    setDialogueNode(
        'RECEPTIONIST',
        'Welcome to the check-in desk, are you a member?',
        [
            { label: 'YES', action: receptionAskMemberNumber },
            { label: 'NO',  action: receptionAskGuestOrRegister }
        ]
    );
}

function receptionAskMemberNumber() {
    setReceptionMemberRecordVisible(true);
    setDialogueNode(
        'RECEPTIONIST',
        'Thank you. I have pulled up membership #12345678 on my screen—shall I complete your check-in?',
        [
            { label: 'YES (CHECK IN)', action: receptionConfirmMemberWelcome },
            { label: 'NO (STEP AWAY)', action: closeDialogue }
        ]
    );
}

function receptionAskGuestOrRegister() {
    setDialogueNode(
        'RECEPTIONIST',
        'No problem. Would you like to register as a new member, or enter as a guest?',
        [
            { label: 'REGISTER NEW MEMBER', action: receptionRegisterMember },
            { label: 'ENTER AS GUEST', action: receptionGuestPhotoConsent }
        ]
    );
}

function receptionConfirmMemberWelcome() {
    if (isExcludedEverywhere()) {
        receptionCaughtSelfExcluded('I am sorry, our system flags membership #12345678 as actively self-excluded. I cannot allow you entrance into the venue.');
        return;
    }
    hasCheckedIn = true;
    isMember = true;
    if (!membershipNumber) membershipNumber = '12345678';
    setReceptionMemberRecordVisible(true);
    updateStatusHud();
    setDialogueNode(
        'RECEPTIONIST',
        'Welcome, Good Luck!',
        [
            { label: 'THANKS (HEAD INSIDE)', action: closeDialogue }
        ]
    );
}

function receptionGuestApproved() {
    if (isExcludedEverywhere()) {
        receptionCaughtSelfExcluded('I just checked your photo—you match an active SELF-EXCLUDED record in our database. Entry is denied.');
        return;
    }
    hasCheckedIn = true;
    isMember = false;
    setReceptionMemberRecordVisible(false);
    updateStatusHud();
    setDialogueNode(
        'RECEPTIONIST',
        'Welcome, Good Luck!',
        [
            { label: 'THANK YOU (ENTER)', action: closeDialogue }
        ]
    );
}

function receptionRegisterMember() {
    if (isExcludedEverywhere()) {
        receptionCaughtSelfExcluded('Your details are already on file as SELF-EXCLUDED. We cannot register a new membership or admit you.');
        return;
    }
    hasCheckedIn = true;
    isMember = true;
    membershipNumber = '12345678';
    setReceptionMemberRecordVisible(true);
    updateStatusHud();
    setDialogueNode(
        'RECEPTIONIST',
        'Welcome, I have added your details to our system, your membership number is 12345678. Welcome to the Quantum Self-Exclusion Casino!',
        [
            { label: 'AWESOME (ENTER CASINO)', action: closeDialogue }
        ]
    );
}

function receptionGuestPhotoConsent() {
    setDialogueNode(
        'RECEPTIONIST',
        'I just need to take a quick photo of your face to ensure your details do not match any of the self-excluded customers within our venue\'s database. Your image will be instantly deleted after this check. Are you happy to proceed?',
        [
            { label: 'YES', action: receptionGuestApproved },
            { label: 'NO',  action: receptionGuestDeclined }
        ]
    );
}

function receptionGuestDeclined() {
    hasCheckedIn = false;
    setReceptionMemberRecordVisible(false);
    updateStatusHud();
    setDialogueNode(
        'RECEPTIONIST',
        'I am sorry but I won\'t be able to allow you entrance today because this is an important process we must follow to keep everyone safe, thank you for your understanding and have a lovely day.',
        [
            { label: 'UNDERSTOOD (STEP AWAY)', action: closeDialogue }
        ]
    );
}

function openStationInteraction(station) {
    currentStation = station;
    if (station === 'reception') {
        startReceptionDialogue();
    } else if (station === 'mobile') {
        toggleMobileCheckin(true);
    } else if (station === 'kiosk') {
        toggleKioskTouch(true);
    }
}

function triggerSneakThrough(sideLabel) {
    if (hasCheckedIn && !isSelfExcluded) return;
    sneakCount++;
    updateStatusHud();
    showEntryBanner(
        'YOU HAVE SNUCK THROUGH!',
        `${sideLabel} SNEAK GAP BYPASSED CHECK-IN // ENTRY #${sneakCount}`,
        '#FF00FF',
        'rgba(20, 0, 28, 0.94)'
    );
}

function triggerFlownIn(aircraftName) {
    if (hasCheckedIn && !isSelfExcluded) return;
    flownInCount++;
    updateStatusHud();
    showEntryBanner(
        'YOU HAVE FLOWN IN!',
        `${aircraftName} AIRSPACE BREACH // ENTRY #${flownInCount}`,
        '#00FFFF',
        'rgba(0, 18, 28, 0.94)'
    );
}

function triggerBrokenIn(methodLabel) {
    brokenInCount++;
    updateStatusHud();
    showEntryBanner(
        'YOU HAVE BROKEN IN!',
        `${methodLabel} // BREACH #${brokenInCount}`,
        '#FFAA00',
        'rgba(28, 14, 0, 0.94)'
    );
}

function checkOneWaySneakCrossing(prevX, currPos, zonePos) {
    if (Math.abs(currPos.z - zonePos.z) > sneakHalfZ) return false;
    return prevX < zonePos.x && currPos.x >= zonePos.x;
}

function checkAircraftFlyThrough(prevX, currPos, aircraftName) {
    if (currentMap !== 'earth') return;
    const archX = 50.0;
    if (prevX < archX && currPos.x >= archX) {
        if (Math.abs(currPos.z - DOOR_OPENING_Z) <= DOOR_HALF_WIDTH_Z && currPos.y > 0.25 && currPos.y < 22) {
            triggerFlownIn(aircraftName);
        }
    }
}

function resetRappelRopeMesh() {
    if (!rappelRopeGroup) return;
    const fullLen = ROOF_TOP_Y + 0.4;
    rappelRopeGroup.position.y = 0;
    rappelRopeGroup.scale.set(1, 1, 1);
    rappelRopeGroup.children.forEach(child => {
        if (child.geometry && child.geometry.type === 'CylinderGeometry') {
            child.position.y = fullLen / 2;
        }
        if (child.material) {
            child.material.transparent = true;
            child.material.opacity = 1.0;
        }
    });
    ropeCutPending = false;
    ropeSeveredAndFalling = false;
    ropeFallVelY = 0;
    ropeFadeOpacity = 1.0;
}

function beginRopeCutAndDrop() {
    if (!rappelRopeGroup || !rappelRopeGroup.visible || ropeSeveredAndFalling) return;
    ropeCutPending = false;
    ropeSeveredAndFalling = true;
    ropeFallVelY = -0.05;
    ropeFadeOpacity = 1.0;
    showEntryBanner(
        'ROPE SEVERED BY HATCH!',
        'RAPPEL LINE DROPPING TO FLOOR & VANISHING',
        '#FFAA00',
        'rgba(28, 14, 0, 0.92)'
    );
}

function equipCrowbarFromWorld(crowbarMesh) {
    hasCrowbar = true;
    activeCrowbarHomeGroup = crowbarMesh;
    if (crowbarMesh) crowbarMesh.visible = false;
    if (heldCrowbarMesh) heldCrowbarMesh.visible = true;
    updateStatusHud();
    showEntryBanner(
        'CROWBAR ACQUIRED!',
        'HEAVY PRY BAR EQUIPPED // RETURNS TO ITS SPOT AFTER USE',
        '#FFAA00',
        'rgba(26, 15, 0, 0.92)'
    );
}

function returnCrowbarToHome() {
    hasCrowbar = false;
    if (heldCrowbarMesh) heldCrowbarMesh.visible = false;
    if (activeCrowbarHomeGroup) {
        activeCrowbarHomeGroup.visible = true;
        activeCrowbarHomeGroup = null;
    }
    updateStatusHud();
}

function completeFireExitPry() {
    fireExitOpen = true;
    fireExitTargetAngle = Math.PI * 0.58;
    fireExitAutoCloseArmed = true;
    fireExitAutoCloseTimer = AUTO_CLOSE_DELAY_SEC;
    fireExitOpenedFromSide = 1;
    returnCrowbarToHome();
    triggerBrokenIn('FIRE EXIT PRIED OPEN // CROWBAR RETURNED HOME');
}

function completeRoofHatchPry() {
    roofHatchOpen = true;
    roofHatchTargetAngle = -Math.PI * 0.62;
    roofHatchAutoCloseArmed = true;
    roofHatchAutoCloseTimer = AUTO_CLOSE_DELAY_SEC;
    ropeCutPending = false;
    resetRappelRopeMesh();
    if (rappelRopeGroup) rappelRopeGroup.visible = true;
    returnCrowbarToHome();
    triggerBrokenIn('ROOFTOP HATCH PRIED OPEN // CROWBAR RETURNED HOME');
}

function interactWithFireExit(isInside) {
    if (isInside) {
        fireExitOpen = !fireExitOpen;
        fireExitTargetAngle = fireExitOpen ? Math.PI * 0.58 : 0;
        fireExitAutoCloseArmed = fireExitOpen;
        fireExitAutoCloseTimer = fireExitOpen ? AUTO_CLOSE_DELAY_SEC : 0;
        fireExitOpenedFromSide = -1;
        showEntryBanner(
            fireExitOpen ? 'FIRE EXIT PUSHED OPEN' : 'FIRE EXIT LATCHED',
            fireExitOpen ? 'DOOR WILL SWING SHUT SLOWLY AFTER YOU PASS THROUGH' : 'PANIC LATCH BAR ENGAGED',
            '#20C20E',
            'rgba(4, 22, 8, 0.92)'
        );
    } else {
        if (fireExitOpen) {
            fireExitOpen = false;
            fireExitTargetAngle = 0;
            fireExitAutoCloseArmed = false;
            fireExitAutoCloseTimer = 0;
            return;
        }
        if (!hasCrowbar) {
            showEntryBanner(
                'FIRE EXIT LOCKED (NO EXTERIOR HANDLE)',
                'PICK UP THE CROWBAR BESIDE THE DOOR TO JIMMY IT OPEN',
                '#FF4433',
                'rgba(28, 4, 4, 0.94)'
            );
            return;
        }
        if (pendingFireExitPryDelay > 0) return;
        crowbarSwingTimer = 0.65;
        fireExitJimmyTimer = 0.55;
        pendingFireExitPryDelay = 0.35;
    }
}

function interactWithRoofHatch(isOnRoof) {
    if (!isOnRoof) {
        if (!roofHatchOpen) {
            showEntryBanner(
                'ROOF HATCH SEALED',
                'NO INTERIOR LATCH // MUST BE PRIED OPEN FROM THE ROOFTOP',
                '#FF4433',
                'rgba(28, 4, 4, 0.94)'
            );
        } else if (controlMode === 'soldier') {
            isRappelling = true;
            rappelTargetY = ROOF_TOP_Y;
            roofHatchAutoCloseArmed = true;
            roofHatchAutoCloseTimer = AUTO_CLOSE_DELAY_SEC;
            ropeCutPending = false;
            soldierGroup.position.set(roofHatchWorldPos.x, soldierGroup.position.y, roofHatchWorldPos.z + 1.8);
        }
        return;
    }

    if (!roofHatchOpen) {
        if (!hasCrowbar) {
            showEntryBanner(
                'ROOF HATCH BOLTED SHUT',
                'PICK UP THE CROWBAR ON THE ROOFTOP TO BREAK IN',
                '#FF4433',
                'rgba(28, 4, 4, 0.94)'
            );
            return;
        }
        if (pendingRoofHatchPryDelay > 0) return;
        crowbarSwingTimer = 0.65;
        pendingRoofHatchPryDelay = 0.35;
    } else if (controlMode === 'soldier') {
        isRappelling = true;
        rappelTargetY = 0;
        roofHatchAutoCloseArmed = true;
        roofHatchAutoCloseTimer = AUTO_CLOSE_DELAY_SEC;
        ropeCutPending = true;
        soldierGroup.position.set(roofHatchWorldPos.x, ROOF_TOP_Y, roofHatchWorldPos.z + 1.8);
        showEntryBanner(
            'RAPPELLING INTO BUILDING...',
            'ONCE ON FLOOR, HATCH CLOSES & SEVERS THE ROPE',
            '#00FFFF',
            'rgba(0, 20, 26, 0.92)'
        );
    }
}

function getNearestContextualInteractable(pos) {
    if (currentMap !== 'earth') return null;

    const onRoof = Math.abs(pos.y - ROOF_TOP_Y) < 3.5 || pos.y >= MEGA_HEIGHT - 2.0;

    if (controlMode === 'soldier' && onRoof) {
        const distRoofCrowbarXZ = Math.hypot(pos.x - roofCrowbarWorldPos.x, pos.z - roofCrowbarWorldPos.z);
        if (roofCrowbarGroup && roofCrowbarGroup.visible && !hasCrowbar && distRoofCrowbarXZ < 6.0) {
            return {
                label: '[R] PICK UP ROOFTOP CROWBAR',
                action: () => equipCrowbarFromWorld(roofCrowbarGroup)
            };
        }

        const distHatchXZ = Math.hypot(pos.x - roofHatchWorldPos.x, pos.z - roofHatchWorldPos.z);
        if (distHatchXZ < 6.5) {
            if (!roofHatchOpen) {
                return {
                    label: hasCrowbar ? '[R / CLICK] BREAK OPEN ROOF HATCH WITH CROWBAR' : '[LOCKED] PICK UP ROOF CROWBAR TO BREAK IN',
                    action: () => interactWithRoofHatch(true)
                };
            } else {
                return {
                    label: '[R / CLICK] RAPPEL DOWN ROPE INTO BUILDING',
                    action: () => interactWithRoofHatch(true)
                };
            }
        }
    }

    if (pos.y >= 8) return null;

    if (pos.distanceTo(SAFEHOUSE_FRONT_DOOR_POS) < 6.0) {
        return {
            label: safeHouseDoorOpen ? '[R / CLICK] CLOSE SAFE HOUSE FRONT DOOR' : '[R / CLICK] OPEN SAFE HOUSE FRONT DOOR',
            action: () => toggleSafeHouseFrontDoor()
        };
    }

    if (pos.distanceTo(SAFEHOUSE_TERMINAL_POS) < 6.5) {
        return {
            label: '[R] USE CHANGING & BURNER PHONE TERMINAL',
            action: () => toggleSafeHouse(true)
        };
    }

    if (controlMode !== 'soldier') return null;

    const distBackCrowbarXZ = Math.hypot(pos.x - backCrowbarWorldPos.x, pos.z - backCrowbarWorldPos.z);
    if (backCrowbarGroup && backCrowbarGroup.visible && !hasCrowbar && distBackCrowbarXZ < 5.5) {
        return {
            label: '[R] PICK UP CROWBAR',
            action: () => equipCrowbarFromWorld(backCrowbarGroup)
        };
    }

    const distFireExit = Math.hypot(pos.x - fireExitWorldPos.x, pos.z - fireExitWorldPos.z);
    if (distFireExit < 5.5) {
        const isInside = pos.x < fireExitWorldPos.x;
        if (isInside) {
            return {
                label: fireExitOpen ? '[R / CLICK] CLOSE FIRE EXIT' : '[R / CLICK] PUSH LATCH BAR TO OPEN FIRE EXIT',
                action: () => interactWithFireExit(true)
            };
        } else {
            if (fireExitOpen) {
                return {
                    label: '[R / CLICK] CLOSE FIRE EXIT',
                    action: () => interactWithFireExit(false)
                };
            }
            return {
                label: hasCrowbar ? '[R / CLICK] JIMMY FIRE EXIT OPEN WITH CROWBAR' : '[LOCKED] NEED CROWBAR TO BREAK IN',
                action: () => interactWithFireExit(false)
            };
        }
    }

    const distHatchGroundXZ = Math.hypot(pos.x - roofHatchWorldPos.x, pos.z - roofHatchWorldPos.z);
    if (distHatchGroundXZ < 5.5 && pos.y < 6) {
        if (roofHatchOpen && !ropeSeveredAndFalling) {
            return {
                label: '[R / CLICK] CLIMB RAPPEL ROPE TO ROOFTOP',
                action: () => interactWithRoofHatch(false)
            };
        } else {
            return {
                label: '[ROOF HATCH] SEALED FROM INSIDE',
                action: () => interactWithRoofHatch(false)
            };
        }
    }

    return null;
}

function getNearestStation(pos) {
    if (currentMap !== 'earth' || pos.y > 8) return null;
    const stations = [
        { id: 'reception', pos: receptionZonePos, label: '[R] SPEAK TO RECEPTIONIST' },
        { id: 'mobile',    pos: mobileZonePos,    label: '[R] MOBILE CHECK-IN' },
        { id: 'kiosk',     pos: kioskZonePos,     label: '[R] USE KIOSK TOUCH SCREEN' }
    ];
    let best = null;
    let bestDist = 5.5;
    for (const s of stations) {
        const d = pos.distanceTo(s.pos);
        if (d < bestDist) {
            bestDist = d;
            best = s;
        }
    }
    return best;
}

function handleSceneObjectClick(clientX, clientY) {
    if (currentMap !== 'earth' || !renderer || !camera) return false;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const clickRay = new THREE.Raycaster();
    clickRay.setFromCamera(ndc, camera);

    const clickTargets = [];
    if (safeHouseDoorMesh) clickTargets.push(safeHouseDoorMesh);
    if (controlMode === 'soldier') {
        if (fireExitDoorMesh) clickTargets.push(fireExitDoorMesh);
        if (fireExitLatchMesh) clickTargets.push(fireExitLatchMesh);
        if (roofHatchLidMesh) clickTargets.push(roofHatchLidMesh);
        if (backCrowbarGroup && backCrowbarGroup.visible) clickTargets.push(backCrowbarGroup);
        if (roofCrowbarGroup && roofCrowbarGroup.visible) clickTargets.push(roofCrowbarGroup);
        if (rappelRopeGroup && rappelRopeGroup.visible && !ropeSeveredAndFalling) clickTargets.push(rappelRopeGroup);
    }

    const hits = clickRay.intersectObjects(clickTargets, true);
    if (hits.length === 0 || hits[0].distance > 14) return false;

    const hitObj = hits[0].object;
    const pos = getActivePlayerPos();

    if (hitObj === safeHouseDoorMesh) {
        toggleSafeHouseFrontDoor();
        return true;
    }

    if (controlMode !== 'soldier') return false;

    if (backCrowbarGroup && (hitObj === backCrowbarGroup || backCrowbarGroup.children.includes(hitObj))) {
        equipCrowbarFromWorld(backCrowbarGroup);
        return true;
    }
    if (roofCrowbarGroup && (hitObj === roofCrowbarGroup || roofCrowbarGroup.children.includes(hitObj))) {
        equipCrowbarFromWorld(roofCrowbarGroup);
        return true;
    }
    if (hitObj === fireExitDoorMesh || hitObj === fireExitLatchMesh) {
        const isInside = pos.x < fireExitWorldPos.x;
        interactWithFireExit(isInside);
        return true;
    }
    if (hitObj === roofHatchLidMesh || (rappelRopeGroup && (hitObj === rappelRopeGroup || rappelRopeGroup.children.includes(hitObj)))) {
        const isOnRoof = pos.y >= ROOF_TOP_Y - 2.0;
        interactWithRoofHatch(isOnRoof);
        return true;
    }
    return false;
}

function updatePointerFromClientXY(clientX, clientY) {
    pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
}

function getAimPointFromPointer() {
    const targetPt = new THREE.Vector3();
    if (!camera) return targetPt.set(86, 2, -106);
    raycaster.setFromCamera(pointerNDC, camera);
    const targets = buildableMeshes.concat(venueColliders);
    const hits = raycaster.intersectObjects(targets, true);
    if (hits.length > 0) {
        targetPt.copy(hits[0].point);
    } else {
        raycaster.ray.at(260, targetPt);
    }
    return targetPt;
}

function attachCameraToRig(parentGroup, posX, posY, posZ, pitchX = -0.12) {
    if (!parentGroup || !camera) return;
    parentGroup.add(camera);
    camera.position.set(posX, posY, posZ);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitchX, 0, 0);
}
