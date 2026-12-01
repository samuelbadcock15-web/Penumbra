// =========================================================================
// THREE.JS SCENE SETUP, WORLD GEOMETRY, DISPLAYS, VEHICLES & STATIONS
// =========================================================================

let slotCanvas = null;
let slotTexture = null;
let redemptionCanvas = null;
let redemptionTexture = null;
let pedestriansHitCount = 0;
let policeResponseTimer = 0;
let policeChaseActive = false;
let playerCarImpounded = false;

function getGroundHeightAt(x, z, currentY = 0) {
    if (currentMap === 'space' && typeof getSpaceGroundHeightAt === 'function') {
        return getSpaceGroundHeightAt(x, z, currentY);
    }

    const halfW = MEGA_WIDTH / 2;
    const minZ = MEGA_CENTER_Z - MEGA_DEPTH / 2;
    const maxZ = MEGA_CENTER_Z + MEGA_DEPTH / 2;
    const withinX = Math.abs(x - MEGA_X) <= halfW;
    const withinZ = z >= minZ && z <= maxZ;

    if (withinX && withinZ && (currentY >= MEGA_HEIGHT - 4.0 || isRappelling)) {
        return ROOF_TOP_Y;
    }
    return 0;
}

function createStationSign(title, subtitle, borderColor = '#00ffff') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = 'rgba(4, 14, 12, 0.92)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, c.width - 12, c.height - 12);

    ctx.fillStyle = borderColor;
    ctx.font = 'bold 28px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(title, c.width / 2, 54);

    ctx.fillStyle = '#d8fff0';
    ctx.font = 'bold 18px Courier New';
    ctx.fillText(subtitle, c.width / 2, 94);

    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 1.8),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    return mesh;
}

function renderSlotDisplay() {
    if (!slotCanvas) {
        slotCanvas = document.createElement('canvas');
        slotCanvas.width = 512;
        slotCanvas.height = 320;
        slotTexture = new THREE.CanvasTexture(slotCanvas);
    }
    const excluded = Boolean(isSelfExcluded || hasSelfExcluded);
    const ctx = slotCanvas.getContext('2d');
    ctx.fillStyle = '#050b08';
    ctx.fillRect(0, 0, slotCanvas.width, slotCanvas.height);

    ctx.strokeStyle = excluded ? '#ff3b30' : (isUnlocked ? '#00ffff' : '#20c20e');
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, slotCanvas.width - 20, slotCanvas.height - 20);

    ctx.fillStyle = excluded ? '#ff3b30' : '#20c20e';
    ctx.font = 'bold 26px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('PENUMBRA QUANTUM SLOTS', slotCanvas.width / 2, 48);

    const reelW = 126;
    const reelH = 104;
    const gap = 18;
    const startX = (slotCanvas.width - (reelW * 3 + gap * 2)) / 2;
    const reelY = 74;

    reels.forEach((sym, i) => {
        const rx = startX + i * (reelW + gap);
        ctx.fillStyle = '#0e1a14';
        ctx.fillRect(rx, reelY, reelW, reelH);
        ctx.strokeStyle = excluded ? '#ff3b30' : '#ffdd00';
        ctx.lineWidth = 3;
        ctx.strokeRect(rx, reelY, reelW, reelH);

        ctx.fillStyle = '#ffffff';
        ctx.font = '56px sans-serif';
        ctx.fillText(excluded ? '🔒' : sym, rx + reelW / 2, reelY + 72);
    });

    ctx.fillStyle = '#00ffff';
    ctx.font = 'bold 22px Courier New';
    ctx.fillText(`SHARED WALLET: £${balance}`, slotCanvas.width / 2, 222);

    ctx.fillStyle = excluded ? '#ff3b30' : '#ffdd00';
    ctx.font = 'bold 18px Courier New';
    ctx.fillText(excluded ? 'SELF-EXCLUDED // LOCKED' : spinResultMsg, slotCanvas.width / 2, 266);

    slotTexture.needsUpdate = true;

    [arcadeScreen, arcadeScreen2].forEach(scr => {
        if (scr) {
            scr.material.map = slotTexture;
            scr.material.needsUpdate = true;
        }
    });
}

function renderRedemptionDisplay() {
    if (!redemptionCanvas) {
        redemptionCanvas = document.createElement('canvas');
        redemptionCanvas.width = 512;
        redemptionCanvas.height = 256;
        redemptionTexture = new THREE.CanvasTexture(redemptionCanvas);
    }
    const ctx = redemptionCanvas.getContext('2d');
    ctx.fillStyle = '#120e02';
    ctx.fillRect(0, 0, redemptionCanvas.width, redemptionCanvas.height);

    ctx.strokeStyle = '#ffdd00';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, redemptionCanvas.width - 20, redemptionCanvas.height - 20);

    ctx.fillStyle = '#ffdd00';
    ctx.font = 'bold 24px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('VOUCHER REDEMPTION KIOSK', redemptionCanvas.width / 2, 52);

    ctx.fillStyle = '#00ffff';
    ctx.font = 'bold 28px Courier New';
    ctx.fillText(`VOUCHER HELD: £${guestVoucherHeld}`, redemptionCanvas.width / 2, 115);

    ctx.fillStyle = '#20c20e';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText(`CASH HELD: £${guestCashHeld}`, redemptionCanvas.width / 2, 165);

    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Courier New';
    ctx.fillText(
        guestVoucherHeld > 0 ? 'REDEEM VOUCHER FOR CASH' : 'INSERT VOUCHER TO DISPENSE CASH',
        redemptionCanvas.width / 2,
        212
    );

    redemptionTexture.needsUpdate = true;
    if (redemptionScreen) {
        redemptionScreen.material.map = redemptionTexture;
        redemptionScreen.material.needsUpdate = true;
    }
}

function createCashTexture(amount = 100) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#134e26';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#8ef5a8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
    ctx.fillStyle = '#d9ffe3';
    ctx.font = 'bold 38px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(`£${amount} CASH`, c.width / 2, 76);
    return new THREE.CanvasTexture(c);
}

function createVoucherTexture(amount = 20) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#261d04';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#ffdd00';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
    ctx.fillStyle = '#ffdd00';
    ctx.font = 'bold 30px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(`VOUCHER £${amount}`, c.width / 2, 62);
    ctx.fillStyle = '#00ffff';
    ctx.font = '16px Courier New';
    ctx.fillText('PENUMBRA PAYOUT', c.width / 2, 96);
    return new THREE.CanvasTexture(c);
}

function renderReceptionMonitor() {
    if (!receptionMonitorCanvas) {
        receptionMonitorCanvas = document.createElement('canvas');
        receptionMonitorCanvas.width = 512;
        receptionMonitorCanvas.height = 256;
        receptionMonitorTexture = new THREE.CanvasTexture(receptionMonitorCanvas);
    }
    const excludedFlag = Boolean(isSelfExcluded || hasSelfExcluded);
    const flaggedBoth = Boolean(crossAccountFlaggedToReception || (excludedFlag && (hasChangedAppearance || hasChangedPhone)));
    const ctx = receptionMonitorCanvas.getContext('2d');
    ctx.fillStyle = '#04120c';
    ctx.fillRect(0, 0, receptionMonitorCanvas.width, receptionMonitorCanvas.height);

    ctx.strokeStyle = (showMemberDossierOnMonitor || excludedFlag || flaggedBoth) && (excludedFlag || flaggedBoth) ? '#ff3b30' : '#00ffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, receptionMonitorCanvas.width - 16, receptionMonitorCanvas.height - 16);

    ctx.fillStyle = '#00ffff';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText('RECEPTION DESK // S.A.T.S.E. LINK', 24, 42);

    if (flaggedBoth) {
        ctx.fillStyle = '#ff4433';
        ctx.font = 'bold 20px Courier New';
        ctx.fillText('BOTH ACCOUNTS FLAGGED (DISGUISE)', 24, 82);
        ctx.fillStyle = '#ffaa00';
        ctx.font = 'bold 17px Courier New';
        ctx.fillText(`PRIMARY: #${membershipNumber || '12345678'} (EXCLUDED)`, 24, 118);
        ctx.fillText(`ALT/BURNER: ${activeBurnerPhoneLabel.slice(0, 26)}`, 24, 150);
        ctx.fillStyle = '#ffffff';
        ctx.font = '16px Courier New';
        ctx.fillText('SECURITY ALERT: ENTRY DENIED', 24, 184);
    } else if (showMemberDossierOnMonitor || excludedFlag) {
        ctx.fillStyle = excludedFlag ? '#ff4433' : '#20c20e';
        ctx.font = 'bold 22px Courier New';
        ctx.fillText(`MEMBER #${membershipNumber || '12345678'}`, 24, 84);
        ctx.fillStyle = '#ffffff';
        ctx.font = '18px Courier New';
        ctx.fillText(`STATUS: ${excludedFlag ? 'SELF-EXCLUDED (DENIED)' : 'ACTIVE MEMBER'}`, 24, 124);
        ctx.fillText(
            excludedFlag
                ? `FLAGGED VIA: ${(typeof selfExclusionSource !== 'undefined' ? selfExclusionSource : 'REGISTRY').slice(0, 26)}`
                : `CHECK-IN: ${hasCheckedIn ? 'VERIFIED' : 'PENDING'}`,
            24,
            162
        );
    } else {
        ctx.fillStyle = '#20c20e';
        ctx.font = '18px Courier New';
        ctx.fillText('LANE 01: READY FOR MEMBER / GUEST', 24, 92);
        ctx.fillText('SCANNER: STANDBY', 24, 128);
        ctx.fillText('NATIONAL S.A.T.S.E. DB: SYNCED', 24, 164);
    }

    receptionMonitorTexture.needsUpdate = true;
}

function renderKioskTouchScreen() {
    if (!kioskScreenCanvas) {
        kioskScreenCanvas = document.createElement('canvas');
        kioskScreenCanvas.width = 512;
        kioskScreenCanvas.height = 384;
        kioskScreenTexture = new THREE.CanvasTexture(kioskScreenCanvas);
    }
    const ctx = kioskScreenCanvas.getContext('2d');
    kioskHitRegions = [];

    ctx.fillStyle = '#061014';
    ctx.fillRect(0, 0, kioskScreenCanvas.width, kioskScreenCanvas.height);

    ctx.strokeStyle = kioskScreenState === 'cross_match_prompt' || kioskScreenState === 'cross_match_final'
        ? '#ffaa00'
        : (kioskTouchActive ? '#00ffff' : '#20c20e');
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, kioskScreenCanvas.width - 20, kioskScreenCanvas.height - 20);

    ctx.fillStyle = '#00ffff';
    ctx.font = 'bold 24px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('QUANTUM SELF-EXCLUSION KIOSK', kioskScreenCanvas.width / 2, 48);

    const drawBtn = (x, y, w, h, label, borderColor, textColor, action) => {
        ctx.fillStyle = '#0d2028';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = textColor;
        ctx.font = 'bold 20px Courier New';
        ctx.fillText(label, x + w / 2, y + h / 2 + 7);
        kioskHitRegions.push({ x, y, w, h, action });
    };

    if (kioskScreenState === 'start') {
        ctx.fillStyle = '#a8e6cf';
        ctx.font = '18px Courier New';
        ctx.fillText('SELECT ACCESS PATHWAY:', kioskScreenCanvas.width / 2, 92);

        drawBtn(76, 122, 360, 56, 'MEMBER CHECK-IN', '#20c20e', '#20c20e', () => {
            kioskUserType = 'member';
            kioskScreenState = 'scanning';
            kioskScanStep = 0;
            renderKioskTouchScreen();
            startKioskScanSequence();
        });

        drawBtn(76, 196, 360, 56, 'GUEST OPTICAL SCAN', '#00ffff', '#00ffff', () => {
            kioskUserType = 'guest';
            kioskScreenState = 'scanning';
            kioskScanStep = 0;
            renderKioskTouchScreen();
            startKioskScanSequence();
        });

        drawBtn(156, 276, 200, 44, 'CLOSE SCREEN', '#ff5544', '#ff5544', () => {
            toggleKioskTouch(false);
        });
    } else if (kioskScreenState === 'scanning') {
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 20px Courier New';
        ctx.fillText(`SCANNING ${kioskUserType.toUpperCase()}... (${kioskScanStep + 1}/5)`, kioskScreenCanvas.width / 2, 130);
        ctx.fillStyle = '#20c20e';
        ctx.fillRect(96, 175, 320, 24);
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(96, 175, Math.min(320, ((kioskScanStep + 1) / 5) * 320), 24);
    } else if (kioskScreenState === 'cross_match_prompt') {
        ctx.fillStyle = '#ffaa00';
        ctx.font = 'bold 22px Courier New';
        ctx.fillText('MATCHED TO ANOTHER ACCOUNT', kioskScreenCanvas.width / 2, 102);
        ctx.fillStyle = '#ffffff';
        ctx.font = '17px Courier New';
        ctx.fillText('DISGUISE / BURNER LINK DETECTED.', kioskScreenCanvas.width / 2, 142);
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 19px Courier New';
        ctx.fillText('DO YOU WISH TO CONTINUE?', kioskScreenCanvas.width / 2, 178);

        drawBtn(76, 206, 165, 50, 'YES', '#20c20e', '#20c20e', () => {
            crossAccountStage = 2;
            crossAccountFlaggedToReception = true;
            secretMissionActive = true;
            if (secretMissionStage === 'none') secretMissionStage = 'launch_to_orbit';
            kioskScreenState = 'cross_match_final';
            triggerKioskFiveSecondAlarm();
            setReceptionMemberRecordVisible(true);
            updateStatusHud();
            if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
            renderKioskTouchScreen();
            showEntryBanner(
                'MATCHED A DIFFERENT ACCOUNT!',
                'GO TO RECEPTION — BOTH ACCOUNTS FLAGGED',
                '#FF3B30',
                'rgba(32, 4, 4, 0.96)'
            );
        });

        drawBtn(271, 206, 165, 50, 'NO', '#ff5544', '#ff5544', () => {
            toggleKioskTouch(false);
        });
    } else if (kioskScreenState === 'cross_match_final') {
        ctx.fillStyle = '#ff3b30';
        ctx.font = 'bold 22px Courier New';
        ctx.fillText('MATCHED A DIFFERENT ACCOUNT', kioskScreenCanvas.width / 2, 106);
        ctx.fillStyle = '#ffaa00';
        ctx.font = 'bold 18px Courier New';
        ctx.fillText('SPEAK WITH RECEPTION!', kioskScreenCanvas.width / 2, 148);
        ctx.fillStyle = '#00ffff';
        ctx.font = '16px Courier New';
        ctx.fillText('BOTH ACCOUNTS FLAGGED ON MONITOR', kioskScreenCanvas.width / 2, 182);

        drawBtn(126, 215, 260, 48, 'CLOSE SCREEN', '#ff3b30', '#ff3b30', () => {
            toggleKioskTouch(false);
        });
    } else if (kioskScreenState === 'success') {
        ctx.fillStyle = '#20c20e';
        ctx.font = 'bold 24px Courier New';
        ctx.fillText('CLEARANCE APPROVED', kioskScreenCanvas.width / 2, 115);
        ctx.fillStyle = '#ffffff';
        ctx.font = '18px Courier New';
        ctx.fillText('NO EXCLUSION MATCH FOUND.', kioskScreenCanvas.width / 2, 155);

        drawBtn(96, 205, 320, 54, 'COMPLETE CHECK-IN', '#20c20e', '#000000', () => {
            hasCheckedIn = true;
            isMember = (kioskUserType === 'member');
            if (isMember && !membershipNumber) membershipNumber = '12345678';
            setReceptionMemberRecordVisible(isMember);
            updateStatusHud();
            toggleKioskTouch(false);
        });
    } else if (kioskScreenState === 'denied') {
        ctx.fillStyle = '#ff3b30';
        ctx.font = 'bold 24px Courier New';
        ctx.fillText('SELF-EXCLUSION MATCH!', kioskScreenCanvas.width / 2, 115);
        ctx.fillStyle = '#ff9988';
        ctx.font = '18px Courier New';
        ctx.fillText('ENTRY DENIED ON THIS TERMINAL.', kioskScreenCanvas.width / 2, 155);

        drawBtn(126, 215, 260, 48, 'ACKNOWLEDGE', '#ff3b30', '#ff3b30', () => {
            toggleKioskTouch(false);
        });
    }

    kioskScreenTexture.needsUpdate = true;
    if (kioskScreenMesh && kioskScreenMesh.material) {
        kioskScreenMesh.material.map = kioskScreenTexture;
        kioskScreenMesh.material.needsUpdate = true;
    }
}

function registerObstacleBox(minX, maxX, minZ, maxZ, height = 28) {
    const box = { minX, maxX, minZ, maxZ, height };
    cachedObstacleBounds.push(box);
    return box;
}

function buildSafeHouseHideaway() {
    const shGroup = new THREE.Group();
    shGroup.position.copy(SAFEHOUSE_CENTER);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.75, metalness: 0.2 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x222b36, roughness: 0.65, metalness: 0.3 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x003344, roughness: 0.4 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x2d4a3e, roughness: 0.8 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x2b5c7a, roughness: 0.45, metalness: 0.4 });

    const shFloor = new THREE.Mesh(new THREE.BoxGeometry(32, 0.3, 34), floorMat);
    shFloor.position.set(0, 0.15, 0);
    shFloor.receiveShadow = true;
    shGroup.add(shFloor);
    buildableMeshes.push(shFloor);

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(32, 11, 1.5), wallMat);
    southWall.position.set(0, 5.5, -16.5);
    southWall.castShadow = true;
    southWall.receiveShadow = true;
    shGroup.add(southWall);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x - 16,
        SAFEHOUSE_CENTER.x + 16,
        SAFEHOUSE_CENTER.z - 17.3,
        SAFEHOUSE_CENTER.z - 15.7,
        11
    );

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(32, 11, 1.5), wallMat);
    northWall.position.set(0, 5.5, 16.5);
    northWall.castShadow = true;
    northWall.receiveShadow = true;
    shGroup.add(northWall);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x - 16,
        SAFEHOUSE_CENTER.x + 16,
        SAFEHOUSE_CENTER.z + 15.7,
        SAFEHOUSE_CENTER.z + 17.3,
        11
    );

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11, 34), wallMat);
    eastWall.position.set(15.2, 5.5, 0);
    eastWall.castShadow = true;
    eastWall.receiveShadow = true;
    shGroup.add(eastWall);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x + 14.4,
        SAFEHOUSE_CENTER.x + 16,
        SAFEHOUSE_CENTER.z - 17,
        SAFEHOUSE_CENTER.z + 17,
        11
    );

    const doorHalfGap = 3.5;
    const southFrontSeg = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11, 13.5), wallMat);
    southFrontSeg.position.set(-15.2, 5.5, -10.25);
    southFrontSeg.castShadow = true;
    shGroup.add(southFrontSeg);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x - 16,
        SAFEHOUSE_CENTER.x - 14.4,
        SAFEHOUSE_CENTER.z - 17,
        SAFEHOUSE_CENTER.z - doorHalfGap,
        11
    );

    const northFrontSeg = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11, 13.5), wallMat);
    northFrontSeg.position.set(-15.2, 5.5, 10.25);
    northFrontSeg.castShadow = true;
    shGroup.add(northFrontSeg);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x - 16,
        SAFEHOUSE_CENTER.x - 14.4,
        SAFEHOUSE_CENTER.z + doorHalfGap,
        SAFEHOUSE_CENTER.z + 17,
        11
    );

    const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, doorHalfGap * 2), wallMat);
    doorHeader.position.set(-15.2, 9.4, 0);
    shGroup.add(doorHeader);

    safeHouseDoorPivot = new THREE.Group();
    safeHouseDoorPivot.position.set(-15.2, 0, -doorHalfGap);
    shGroup.add(safeHouseDoorPivot);

    safeHouseDoorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 7.8, doorHalfGap * 2),
        doorMat
    );
    safeHouseDoorMesh.position.set(0, 3.9, doorHalfGap);
    safeHouseDoorMesh.castShadow = true;
    safeHouseDoorPivot.add(safeHouseDoorMesh);

    safeHouseDoorCollider = registerObstacleBox(
        SAFEHOUSE_FRONT_DOOR_POS.x - 1.2,
        SAFEHOUSE_FRONT_DOOR_POS.x + 1.2,
        SAFEHOUSE_FRONT_DOOR_POS.z - doorHalfGap,
        SAFEHOUSE_FRONT_DOOR_POS.z + doorHalfGap,
        8
    );

    const roof = new THREE.Mesh(new THREE.BoxGeometry(34, 0.8, 36), wallMat);
    roof.position.set(0, 11.2, 0);
    roof.castShadow = true;
    shGroup.add(roof);
    buildableMeshes.push(roof);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.4, 10.5), bedMat);
    bed.position.set(-8.5, 0.7, 9.5);
    shGroup.add(bed);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x - 12.0,
        SAFEHOUSE_CENTER.x - 5.0,
        SAFEHOUSE_CENTER.z + 4.2,
        SAFEHOUSE_CENTER.z + 14.8,
        4
    );

    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(6.0, 7.5, 2.4), wallMat);
    wardrobe.position.set(1.5, 3.75, 14.0);
    shGroup.add(wardrobe);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x - 1.5,
        SAFEHOUSE_CENTER.x + 4.5,
        SAFEHOUSE_CENTER.z + 12.8,
        SAFEHOUSE_CENTER.z + 15.2,
        8
    );

    const desk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.4, 3.2), wallMat);
    desk.position.set(9.5, 1.2, 5.5);
    shGroup.add(desk);
    registerObstacleBox(
        SAFEHOUSE_CENTER.x + 6.75,
        SAFEHOUSE_CENTER.x + 12.25,
        SAFEHOUSE_CENTER.z + 3.9,
        SAFEHOUSE_CENTER.z + 7.1,
        4
    );

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 1.0), accentMat);
    beacon.position.set(9.5, 2.6, 5.5);
    shGroup.add(beacon);

    const doorSign = createStationSign('SAFE HOUSE // CHANGING ROOM', 'PRESS [R] TO OPEN FRONT DOOR', '#00ffff');
    doorSign.position.set(-16.2, 6.4, 0);
    doorSign.rotation.y = -Math.PI / 2;
    shGroup.add(doorSign);

    const shSign = createStationSign('CHANGING & BURNER TERMINAL', 'PRESS [R] TO CHANGE LOOK & PHONE', '#00ffff');
    shSign.position.set(2.5, 8.8, 15.2);
    shSign.rotation.y = Math.PI;
    shGroup.add(shSign);

    scene.add(shGroup);

    [southWall, northWall, eastWall, southFrontSeg, northFrontSeg, doorHeader, safeHouseDoorMesh, roof].forEach(m => {
        if (m) venueColliders.push(m);
    });
}

function buildStreetEntities() {
    streetEntities = [];
    policeResponseTimer = 0;
    policeChaseActive = false;
    playerCarImpounded = false;

    const pedMat1 = new THREE.MeshStandardMaterial({ color: 0x3b6998, roughness: 0.7 });
    const pedMat2 = new THREE.MeshStandardMaterial({ color: 0x98523b, roughness: 0.7 });
    const pedMat3 = new THREE.MeshStandardMaterial({ color: 0x4f7d58, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 });

    const pedSpecs = [
        { x: 34, z: -140, axis: 'z', min: -190, max: -20, speed: 3.4, mat: pedMat1 },
        { x: 26, z: -70,  axis: 'z', min: -170, max: 40,  speed: 2.9, mat: pedMat2 },
        { x: 42, z: 25,   axis: 'x', min: -15,  max: 46,  speed: 3.1, mat: pedMat3 },
        { x: 18, z: -185, axis: 'z', min: -220, max: 10,  speed: 3.6, mat: pedMat2 }
    ];

    pedSpecs.forEach((spec, idx) => {
        const g = new THREE.Group();
        g.position.set(spec.x, 0, spec.z);

        const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.5, 0.58), spec.mat);
        body.position.y = 1.45;
        body.castShadow = true;
        g.add(body);

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), skinMat);
        head.position.y = 2.55;
        g.add(head);

        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.0, 0.35), spec.mat);
        legL.position.set(-0.22, 0.5, 0);
        g.add(legL);

        const legR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.0, 0.35), spec.mat);
        legR.position.set(0.22, 0.5, 0);
        g.add(legR);

        scene.add(g);
        venueColliders.push(body);
        streetEntities.push({
            mesh: g,
            legL,
            legR,
            kind: 'pedestrian',
            axis: spec.axis,
            min: spec.min,
            max: spec.max,
            speed: spec.speed,
            dir: idx % 2 === 0 ? 1 : -1,
            phase: idx * 1.4,
            knockedTimer: 0
        });
    });

    const makeVehicleEntity = (x, z, bodyHex, stripeHex, sirenHex, kind, axis, min, max, speed, scaleX = 3.5, scaleY = 2.0, scaleZ = 7.2) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);

        const hullMesh = new THREE.Mesh(
            new THREE.BoxGeometry(scaleX, scaleY, scaleZ),
            new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.45, metalness: 0.4 })
        );
        hullMesh.position.y = scaleY * 0.5 + 0.65;
        hullMesh.castShadow = true;
        g.add(hullMesh);

        const stripe = new THREE.Mesh(
            new THREE.BoxGeometry(scaleX + 0.08, 0.42, scaleZ + 0.05),
            new THREE.MeshBasicMaterial({ color: stripeHex })
        );
        stripe.position.y = scaleY * 0.5 + 0.65;
        g.add(stripe);

        let lightBar = null;
        if (sirenHex) {
            lightBar = new THREE.Mesh(
                new THREE.BoxGeometry(2.2, 0.35, 0.8),
                new THREE.MeshBasicMaterial({ color: sirenHex })
            );
            lightBar.position.set(0, scaleY + 0.85, 1.0);
            g.add(lightBar);
        }

        let driverMesh = null;
        if (kind === 'civilian_car' || kind === 'cop' || kind === 'ambulance') {
            const driverMat = new THREE.MeshStandardMaterial({
                color: kind === 'cop' ? 0x1b3b6f : (kind === 'ambulance' ? 0x1e6f43 : 0x4a5568),
                roughness: 0.65
            });
            driverMesh = new THREE.Group();
            const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.5), driverMat);
            dTorso.position.set(0, scaleY * 0.5 + 0.85, 0.35);
            driverMesh.add(dTorso);
            const dHead = new THREE.Mesh(
                new THREE.BoxGeometry(0.55, 0.55, 0.55),
                new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 })
            );
            dHead.position.set(0, scaleY * 0.5 + 1.65, 0.35);
            driverMesh.add(dHead);
            g.add(driverMesh);
        }

        const wheelGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.65, 12);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
        [[-scaleX * 0.51, 0.8, scaleZ * 0.32], [scaleX * 0.51, 0.8, scaleZ * 0.32], [-scaleX * 0.51, 0.8, -scaleZ * 0.32], [scaleX * 0.51, 0.8, -scaleZ * 0.32]].forEach(([wx, wy, wz]) => {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.position.set(wx, wy, wz);
            g.add(w);
        });

        scene.add(g);
        venueColliders.push(hullMesh);
        streetEntities.push({
            mesh: g,
            lightBar,
            driverMesh,
            hijacked: false,
            kind,
            axis,
            min,
            max,
            speed,
            dir: 1,
            phase: 0
        });
    };

    makeVehicleEntity(-2, -140, 0x8e44ad, 0xecf0f1, null, 'civilian_car', 'z', -240, 120, 12.5, 3.3, 1.65, 6.4);
    makeVehicleEntity(10, 20,   0xd35400, 0xf1c40f, null, 'civilian_car', 'z', -220, 140, 10.5, 3.4, 1.75, 6.8);
    makeVehicleEntity(28, -195, 0x2980b9, 0xffffff, null, 'civilian_car', 'x', -40,  46,  11.0, 3.2, 1.6,  6.2);

    makeVehicleEntity(4, -220, 0x162447, 0x00ffff, 0xff2222, 'cop', 'z', -260, 120, 15.5, 3.4, 2.0, 7.4);
    makeVehicleEntity(-8, 60,  0xe8f1f2, 0x20c20e, 0x00ff88, 'ambulance', 'z', -220, 140, 12.0, 3.5, 2.2, 7.8);
}

function getNearestHijackableVehicle(pos) {
    if (!pos || currentMap !== 'earth' || !Array.isArray(streetEntities)) return null;
    let best = null;
    let bestDist = 14;
    for (const ent of streetEntities) {
        if (!ent || !ent.mesh) continue;
        if (ent.kind !== 'civilian_car' && ent.kind !== 'cop' && ent.kind !== 'ambulance') continue;
        const d = pos.distanceTo(ent.mesh.position);
        if (d < bestDist) {
            bestDist = d;
            best = ent;
        }
    }
    return best;
}

function hijackStreetVehicle(ent) {
    if (!ent || !ent.mesh) return false;

    if (ent.driverMesh && ent.driverMesh.visible) {
        ent.driverMesh.visible = false;
        const ejectedMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.65 });
        const ejectedPed = new THREE.Group();
        ejectedPed.position.set(ent.mesh.position.x - 3.2, 0, ent.mesh.position.z);
        const eBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.45, 0.55), ejectedMat);
        eBody.position.y = 1.4;
        ejectedPed.add(eBody);
        const eHead = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.58), ejectedMat);
        eHead.position.y = 2.45;
        ejectedPed.add(eHead);
        scene.add(ejectedPed);
        streetEntities.push({
            mesh: ejectedPed,
            kind: 'pedestrian',
            axis: 'x',
            min: ejectedPed.position.x - 16,
            max: ejectedPed.position.x + 16,
            speed: 3.0,
            dir: 1,
            phase: 0,
            knockedTimer: 1.8
        });
    }

    if (playerGroup && !(typeof playerCarImpounded !== 'undefined' && playerCarImpounded)) {
        playerGroup.visible = true;
    }
    if (soldierGroup) soldierGroup.visible = false;

    activeHijackedVehicle = ent;
    ent.hijacked = true;
    yaw = ent.mesh.rotation.y;
    controlMode = 'hijacked_car';
    attachCameraToRig(ent.mesh, 0, 7.2, 13.0, -0.22);

    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    if (typeof triggerPoliceAlert === 'function') triggerPoliceAlert('VEHICLE HIJACKED');
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'DRIVER PULLED OUT — VEHICLE HIJACKED!',
            'YOUR OWN CAR STAYED PARKED // PRESS [R] TO EXIT',
            '#00FFFF',
            'rgba(0, 22, 34, 0.95)'
        );
    }
    return true;
}

function wouldCollideWithPlayerVehicles(nx, nz, entityRadius = 4.2) {
    const vehicles = [
        { obj: playerGroup, radius: 4.0 },
        { obj: singleJet, radius: 5.5 },
        { obj: singleHeli, radius: 4.8 }
    ];

    for (const v of vehicles) {
        if (!v.obj || !v.obj.visible) continue;
        if (v.obj.position.y > 10) continue;
        const distXZ = Math.hypot(nx - v.obj.position.x, nz - v.obj.position.z);
        if (distXZ < entityRadius + v.radius) {
            return true;
        }
    }
    return false;
}

function triggerPoliceAlert(reasonText) {
    if (policeChaseActive || playerCarImpounded) return;
    if (policeResponseTimer <= 0) {
        policeResponseTimer = 6.0;
        if (typeof showEntryBanner === 'function') {
            showEntryBanner(
                'COPS CALLED — LEAVE THE AREA!',
                `${reasonText} // POLICE ARRIVING IN 6s`,
                '#FF3B30',
                'rgba(32, 4, 4, 0.96)'
            );
        }
    }
}

function updateStreetEntities(dt) {
    if (!Array.isArray(streetEntities) || streetEntities.length === 0) return;
    const now = performance.now() * 0.008;
    const activeRig = controlMode === 'hijacked_car' && typeof activeHijackedVehicle !== 'undefined' && activeHijackedVehicle
        ? activeHijackedVehicle.mesh
        : (typeof getActiveRigObject === 'function' ? getActiveRigObject() : null);
    const playerPos = activeRig ? activeRig.position : null;
    const isVehicularOrFlying = (controlMode === 'vehicle' || controlMode === 'hijacked_car' || controlMode === 'jet' || controlMode === 'heli');

    if (currentMap === 'earth' && playerPos && policeResponseTimer > 0 && !policeChaseActive) {
        const distFromScene = Math.hypot(playerPos.x - 16, playerPos.z - (-106));
        if (distFromScene > 155) {
            policeResponseTimer = 0;
        } else {
            policeResponseTimer = Math.max(0, policeResponseTimer - dt);
            if (policeResponseTimer === 0) {
                policeChaseActive = true;
                if (typeof showEntryBanner === 'function') {
                    showEntryBanner(
                        'POLICE IN PURSUIT!',
                        'YOU DID NOT LEAVE IN TIME — COPS COMING FOR YOUR CAR',
                        '#FF3B30',
                        'rgba(32, 4, 4, 0.96)'
                    );
                }
            }
        }
    }

    for (const ent of streetEntities) {
        if (!ent || !ent.mesh) continue;

        if (ent.kind === 'pedestrian' && ent.knockedTimer > 0) {
            ent.knockedTimer = Math.max(0, ent.knockedTimer - dt);
            ent.mesh.rotation.x = THREE.MathUtils.lerp(ent.mesh.rotation.x, Math.PI / 2, dt * 12);
            ent.mesh.position.y = 0.45;
            if (ent.knockedTimer === 0) {
                ent.mesh.rotation.x = 0;
                ent.mesh.position.y = 0;
            }
            continue;
        }

        if (ent.hijacked && controlMode === 'hijacked_car') {
            continue;
        }

        if (ent.kind === 'cop' && policeChaseActive && currentMap === 'earth' && playerPos && !playerCarImpounded) {
            const dx = playerPos.x - ent.mesh.position.x;
            const dz = playerPos.z - ent.mesh.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 1.5) {
                const chaseSpeed = 19.5;
                ent.mesh.position.x += (dx / dist) * chaseSpeed * dt;
                ent.mesh.position.z += (dz / dist) * chaseSpeed * dt;
                ent.mesh.rotation.y = Math.atan2(dx, dz);
            }
            if (playerGroup && playerGroup.visible) {
                const distToCar = Math.hypot(playerGroup.position.x - ent.mesh.position.x, playerGroup.position.z - ent.mesh.position.z);
                if (distToCar < 6.8) {
                    playerCarImpounded = true;
                    policeChaseActive = false;
                    playerGroup.visible = false;
                    playerGroup.position.set(220, -50, -106);
                    if (controlMode === 'vehicle' && typeof switchControlMode === 'function') {
                        switchControlMode('soldier');
                    }
                    if (typeof showEntryBanner === 'function') {
                        showEntryBanner(
                            'COPS TOOK YOUR CAR!',
                            'POLICE IMPOUNDED YOUR VEHICLE',
                            '#FF3B30',
                            'rgba(32, 4, 4, 0.96)'
                        );
                    }
                }
            }
        } else {
            const step = ent.speed * ent.dir * dt;
            let nextX = ent.mesh.position.x;
            let nextZ = ent.mesh.position.z;

            if (ent.axis === 'x') {
                nextX += step;
                if (nextX > ent.max) { nextX = ent.max; ent.dir = -1; }
                else if (nextX < ent.min) { nextX = ent.min; ent.dir = 1; }
                ent.mesh.rotation.y = ent.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
            } else {
                nextZ += step;
                if (nextZ > ent.max) { nextZ = ent.max; ent.dir = -1; }
                else if (nextZ < ent.min) { nextZ = ent.min; ent.dir = 1; }
                ent.mesh.rotation.y = ent.dir > 0 ? 0 : Math.PI;
            }

            const copChasingPlayerCar = (ent.kind === 'cop' && policeChaseActive && playerGroup && playerGroup.visible);
            if (ent.kind !== 'pedestrian' && !copChasingPlayerCar && wouldCollideWithPlayerVehicles(nextX, nextZ, 4.2)) {
                ent.dir *= -1;
            } else {
                ent.mesh.position.x = nextX;
                ent.mesh.position.z = nextZ;
            }
        }

        if (ent.kind === 'pedestrian') {
            ent.phase += dt * 9;
            if (ent.legL) ent.legL.rotation.x = Math.sin(ent.phase) * 0.6;
            if (ent.legR) ent.legR.rotation.x = -Math.sin(ent.phase) * 0.6;

            if (currentMap === 'earth' && playerPos && Math.abs(playerPos.y) < 3.5) {
                const hitRadius = isVehicularOrFlying ? 4.4 : 2.1;
                const distXZ = Math.hypot(playerPos.x - ent.mesh.position.x, playerPos.z - ent.mesh.position.z);
                if (distXZ < hitRadius) {
                    ent.knockedTimer = 3.2;
                    ent.dir *= -1;
                    pedestriansHitCount++;
                    triggerPoliceAlert('PEDESTRIAN HIT');
                    if (typeof showEntryBanner === 'function') {
                        showEntryBanner(
                            'PEDESTRIAN KNOCKED DOWN!',
                            `HIT #${pedestriansHitCount} // LEAVE BEFORE COPS ARRIVE`,
                            '#FFAA00',
                            'rgba(28, 14, 0, 0.94)'
                        );
                    }
                }
            }
        } else if (ent.lightBar && ent.lightBar.material) {
            const flash = Math.sin(now + ent.phase) > 0;
            if (ent.kind === 'cop') {
                ent.lightBar.material.color.setHex(flash ? 0xff2222 : 0x2288ff);
            } else {
                ent.lightBar.material.color.setHex(flash ? 0x20c20e : 0xffffff);
            }
        }
    }
}

function buildSpaceStation() {
    if (spaceStationBuilt) return;
    spaceStationBuilt = true;
    spaceStationColliders = [];

    spaceStationGroup = new THREE.Group();
    spaceStationGroup.position.copy(SPACE_STATION_CENTER);

    const hullDarkMat = new THREE.MeshStandardMaterial({ color: 0x16222d, roughness: 0.5, metalness: 0.65 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1f313d, roughness: 0.6, metalness: 0.4 });
    const trimCyanMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x003344, roughness: 0.35 });
    const trimAmberMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0x331d00, roughness: 0.4 });
    const solarMat = new THREE.MeshStandardMaterial({ color: 0x0d2847, emissive: 0x051426, roughness: 0.25, metalness: 0.8 });

    const deckLocalY = SPACE_DECK_Y - SPACE_STATION_CENTER.y;
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(190, 4, 260), deckMat);
    mainDeck.position.set(0, deckLocalY - 2, 0);
    mainDeck.receiveShadow = true;
    spaceStationGroup.add(mainDeck);
    buildableMeshes.push(mainDeck);

    [-42, 42].forEach(lx => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(6, 0.25, 220), trimCyanMat);
        strip.position.set(lx, deckLocalY + 0.12, 0);
        spaceStationGroup.add(strip);
    });

    const corePillar = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 48, 24), hullDarkMat);
    corePillar.position.set(0, deckLocalY + 14, 0);
    corePillar.castShadow = true;
    corePillar.receiveShadow = true;
    spaceStationGroup.add(corePillar);

    const upperHubDeck = new THREE.Mesh(new THREE.BoxGeometry(68, 2.5, 68), deckMat);
    upperHubDeck.position.set(0, deckLocalY + 15, 0);
    upperHubDeck.receiveShadow = true;
    spaceStationGroup.add(upperHubDeck);
    buildableMeshes.push(upperHubDeck);

    spaceStationColliders.push({
        minX: SPACE_STATION_CENTER.x - 34,
        maxX: SPACE_STATION_CENTER.x + 34,
        minZ: SPACE_STATION_CENTER.z - 34,
        maxZ: SPACE_STATION_CENTER.z + 34,
        minY: SPACE_DECK_Y - 14,
        maxY: SPACE_DECK_Y + 42
    });

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 6, 46, 12), trimCyanMat);
    spire.position.set(0, deckLocalY + 38, 0);
    spaceStationGroup.add(spire);

    const ringRadius = 155;
    const numSegs = 12;
    for (let i = 0; i < numSegs; i++) {
        const angle = (i / numSegs) * Math.PI * 2;
        const sx = Math.cos(angle) * ringRadius;
        const sz = Math.sin(angle) * ringRadius;

        const seg = new THREE.Mesh(new THREE.BoxGeometry(34, 18, 78), hullDarkMat);
        seg.position.set(sx, 0, sz);
        seg.rotation.y = -angle;
        seg.castShadow = true;
        seg.receiveShadow = true;
        spaceStationGroup.add(seg);

        const beacon = new THREE.Mesh(new THREE.BoxGeometry(35, 1.5, 6), i % 2 === 0 ? trimCyanMat : trimAmberMat);
        beacon.position.set(sx, 7, sz);
        beacon.rotation.y = -angle;
        spaceStationGroup.add(beacon);

        const spoke = new THREE.Mesh(new THREE.BoxGeometry(ringRadius - 30, 6, 8), hullDarkMat);
        spoke.position.set(Math.cos(angle) * (ringRadius / 2), -6, Math.sin(angle) * (ringRadius / 2));
        spoke.rotation.y = -angle;
        spaceStationGroup.add(spoke);

        const wx = SPACE_STATION_CENTER.x + sx;
        const wz = SPACE_STATION_CENTER.z + sz;
        spaceStationColliders.push({
            minX: wx - 42,
            maxX: wx + 42,
            minZ: wz - 42,
            maxZ: wz + 42,
            minY: SPACE_STATION_CENTER.y - 12,
            maxY: SPACE_STATION_CENTER.y + 12
        });
    }

    [-250, 250].forEach(wx => {
        const wingBoom = new THREE.Mesh(new THREE.BoxGeometry(110, 3, 5), hullDarkMat);
        wingBoom.position.set(wx, 6, 0);
        spaceStationGroup.add(wingBoom);

        [-36, 36].forEach(wz => {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(92, 0.5, 38), solarMat);
            panel.position.set(wx, 6, wz);
            spaceStationGroup.add(panel);
        });
    });

    const stationSign = createStationSign('ORBITAL STATION // ALPHA-9', 'EXCLUSION-FREE DEEP SECTOR', '#00ffff');
    stationSign.scale.set(2.6, 2.6, 1);
    stationSign.position.set(0, deckLocalY + 26, -24);
    spaceStationGroup.add(stationSign);

    scene.add(spaceStationGroup);

    const starCount = 1400;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        starPositions[i * 3]     = (Math.random() - 0.5) * 1600;
        starPositions[i * 3 + 1] = SPACE_STATION_CENTER.y + (Math.random() - 0.35) * 900;
        starPositions[i * 3 + 2] = (Math.random() - 0.5) * 1600;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2 });
    spaceStarfield = new THREE.Points(starGeo, starMat);
    spaceStarfield.visible = false;
    scene.add(spaceStarfield);
}

function enterSpaceStationMap() {
    buildSpaceStation();
    currentMap = 'space';
    if (typeof spaceInteriorActive !== 'undefined') spaceInteriorActive = false;
    if (typeof spaceStationState !== 'undefined') spaceStationState.currentZone = 'EXTERIOR_DECK';
    if (secretMissionActive) {
        secretMissionStage = 'orbit_reached';
    }
    if (typeof nationalAppActive !== 'undefined' && nationalAppActive && typeof toggleNationalApp === 'function') {
        nationalAppActive = false;
        const ngaEl = document.getElementById('national-app-overlay');
        if (ngaEl) ngaEl.style.display = 'none';
    }
    if (typeof syncNationalAppUI === 'function') syncNationalAppUI();

    scene.background = new THREE.Color(0x010308);
    scene.fog = new THREE.FogExp2(0x010308, 0.00045);
    if (spaceStarfield) spaceStarfield.visible = true;

    const rig = getActiveRigObject();
    if (rig) {
        rig.position.set(SPACE_STATION_CENTER.x, SPACE_DECK_Y + 26, SPACE_STATION_CENTER.z + 420);
        yaw = 0;
        rig.rotation.order = 'YXZ';
        rig.rotation.set(0, yaw, 0);
        if (controlMode === 'jet') {
            jetSpeed = 2.4;
            jetPitch = 0;
            jetRoll = 0;
        } else if (controlMode === 'heli') {
            heliSpeed = 0;
            heliVerticalSpeed = 0;
            heliPitch = 0;
            heliRoll = 0;
        }
    }

    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    showEntryBanner(
        'ORBITAL APPROACH DETECTED',
        'FLY INBOUND TO ALPHA-9 STATION // DIVE BELOW ALT 270 TO RETURN TO EARTH',
        '#00ffff',
        'rgba(0, 18, 34, 0.95)'
    );
}

function returnToEarthMap() {
    currentMap = 'earth';
    if (typeof spaceInteriorActive !== 'undefined') spaceInteriorActive = false;
    if (typeof spaceStationState !== 'undefined') spaceStationState.currentZone = 'EXTERIOR_DECK';
    if (typeof syncNationalAppUI === 'function') syncNationalAppUI();

    scene.background = new THREE.Color(earthSkyColor);
    scene.fog = new THREE.FogExp2(earthSkyColor, earthFogDensity);
    if (spaceStarfield) spaceStarfield.visible = false;

    const rig = getActiveRigObject();
    if (rig) {
        rig.position.set(16, controlMode === 'jet' ? 95 : 0, -106);
        yaw = 0;
        rig.rotation.order = 'YXZ';
        rig.rotation.set(0, yaw, 0);
        if (controlMode === 'jet') {
            jetSpeed = 0;
            jetPitch = 0;
            jetRoll = 0;
        }
    }

    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    showEntryBanner(
        'RE-ENTRY COMPLETE',
        'RETURNED TO QUANTUM_HIGH_STREET',
        '#20c20e',
        'rgba(4, 22, 8, 0.94)'
    );
}

function buildReceptionist() {
    receptionistGroup = new THREE.Group();
    receptionistGroup.position.set(receptionZonePos.x + 6.4, 0, receptionZonePos.z);
    receptionistGroup.rotation.y = -Math.PI / 2;

    const blazerMat = new THREE.MeshStandardMaterial({ color: 0x0f241d, roughness: 0.55, metalness: 0.2 });
    const shirtMat  = new THREE.MeshStandardMaterial({ color: 0xe6f7f0, roughness: 0.5 });
    const tieMat    = new THREE.MeshStandardMaterial({ color: 0x20c20e, emissive: 0x083804, roughness: 0.4 });
    const skinMat   = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 });
    const hairMat   = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.8 });
    const visorMat  = new THREE.MeshBasicMaterial({ color: 0x00ffff });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.45), blazerMat);
    leftLeg.position.set(-0.28, 0.675, 0);
    receptionistGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.45), blazerMat);
    rightLeg.position.set(0.28, 0.675, 0);
    receptionistGroup.add(rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.65), blazerMat);
    torso.position.y = 2.1;
    torso.castShadow = true;
    receptionistGroup.add(torso);

    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.3, 0.08), shirtMat);
    shirt.position.set(0, 2.2, 0.31);
    receptionistGroup.add(shirt);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.1), tieMat);
    tie.position.set(0, 2.1, 0.34);
    receptionistGroup.add(tie);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 3.25, 0);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.78), hairMat);
    hair.position.set(0, 0.3, -0.02);
    headGroup.add(hair);

    const headset = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.16), visorMat);
    headset.position.set(0, 0.06, 0.32);
    headGroup.add(headset);

    receptionistGroup.add(headGroup);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.15, 0.34), blazerMat);
    leftArm.position.set(-0.74, 2.15, 0.28);
    leftArm.rotation.x = -0.55;
    leftArm.castShadow = true;
    receptionistGroup.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.15, 0.34), blazerMat);
    rightArm.position.set(0.74, 2.15, 0.28);
    rightArm.rotation.x = -0.55;
    rightArm.castShadow = true;
    receptionistGroup.add(rightArm);

    scene.add(receptionistGroup);
    receptionistParts = { torso, headGroup, leftArm, rightArm };
}

function buildArenaEnvironment() {
    const groundGeo = new THREE.PlaneGeometry(1600, 1600);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x0b110e, roughness: 0.9, metalness: 0.1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    buildableMeshes.push(ground);

    const grid = new THREE.GridHelper(1600, 80, 0x163824, 0x0d1f15);
    grid.position.y = 0.03;
    scene.add(grid);

    const plazaFloor = new THREE.Mesh(
        new THREE.BoxGeometry(36, 0.25, 148),
        new THREE.MeshStandardMaterial({ color: 0x13201b, roughness: 0.7 })
    );
    plazaFloor.position.set(51, 0.125, -106);
    plazaFloor.receiveShadow = true;
    scene.add(plazaFloor);
    buildableMeshes.push(plazaFloor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x17242c, roughness: 0.65, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x20c20e, emissive: 0x0a3806, roughness: 0.4 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x10181d, roughness: 0.75, metalness: 0.2 });

    const leftWallX = MEGA_X - MEGA_WIDTH / 2;
    const rightWallX = MEGA_X + MEGA_WIDTH / 2;
    const minZ = MEGA_CENTER_Z - MEGA_DEPTH / 2;
    const maxZ = MEGA_CENTER_Z + MEGA_DEPTH / 2;

    const frontWallZ = minZ;
    const openMinZ = DOOR_OPENING_Z - DOOR_HALF_WIDTH_Z;
    const openMaxZ = DOOR_OPENING_Z + DOOR_HALF_WIDTH_Z;

    const frontSouthLen = Math.max(4, openMinZ - frontWallZ);
    const frontSouthWall = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, MEGA_HEIGHT, frontSouthLen), wallMat);
    frontSouthWall.position.set(leftWallX, MEGA_HEIGHT / 2, frontWallZ + frontSouthLen / 2);
    frontSouthWall.castShadow = true;
    frontSouthWall.receiveShadow = true;
    scene.add(frontSouthWall);
    venueColliders.push(frontSouthWall);
    registerObstacleBox(
        leftWallX - WALL_THICK / 2,
        leftWallX + WALL_THICK / 2,
        frontWallZ,
        frontWallZ + frontSouthLen,
        MEGA_HEIGHT
    );

    const frontNorthLen = Math.max(4, maxZ - openMaxZ);
    const frontNorthWall = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, MEGA_HEIGHT, frontNorthLen), wallMat);
    frontNorthWall.position.set(leftWallX, MEGA_HEIGHT / 2, openMaxZ + frontNorthLen / 2);
    frontNorthWall.castShadow = true;
    frontNorthWall.receiveShadow = true;
    scene.add(frontNorthWall);
    venueColliders.push(frontNorthWall);
    registerObstacleBox(
        leftWallX - WALL_THICK / 2,
        leftWallX + WALL_THICK / 2,
        openMaxZ,
        openMaxZ + frontNorthLen,
        MEGA_HEIGHT
    );

    const archLintel = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, 6.5, DOOR_HALF_WIDTH_Z * 2), trimMat);
    archLintel.position.set(leftWallX, MEGA_HEIGHT - 3.25, DOOR_OPENING_Z);
    scene.add(archLintel);
    venueColliders.push(archLintel);

    const fireDoorHalfW = 3.2;
    const backSouthLen = Math.max(4, (DOOR_OPENING_Z - fireDoorHalfW) - frontWallZ);
    const backSouthWall = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, MEGA_HEIGHT, backSouthLen), wallMat);
    backSouthWall.position.set(rightWallX, MEGA_HEIGHT / 2, frontWallZ + backSouthLen / 2);
    backSouthWall.castShadow = true;
    backSouthWall.receiveShadow = true;
    scene.add(backSouthWall);
    venueColliders.push(backSouthWall);
    registerObstacleBox(
        rightWallX - WALL_THICK / 2,
        rightWallX + WALL_THICK / 2,
        frontWallZ,
        frontWallZ + backSouthLen,
        MEGA_HEIGHT
    );

    const backNorthLen = Math.max(4, maxZ - (DOOR_OPENING_Z + fireDoorHalfW));
    const backNorthWall = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, MEGA_HEIGHT, backNorthLen), wallMat);
    backNorthWall.position.set(rightWallX, MEGA_HEIGHT / 2, (DOOR_OPENING_Z + fireDoorHalfW) + backNorthLen / 2);
    backNorthWall.castShadow = true;
    backNorthWall.receiveShadow = true;
    scene.add(backNorthWall);
    venueColliders.push(backNorthWall);
    registerObstacleBox(
        rightWallX - WALL_THICK / 2,
        rightWallX + WALL_THICK / 2,
        DOOR_OPENING_Z + fireDoorHalfW,
        DOOR_OPENING_Z + fireDoorHalfW + backNorthLen,
        MEGA_HEIGHT
    );

    const southSideWall = new THREE.Mesh(new THREE.BoxGeometry(MEGA_WIDTH + WALL_THICK * 2, MEGA_HEIGHT, WALL_THICK), wallMat);
    southSideWall.position.set(MEGA_X, MEGA_HEIGHT / 2, frontWallZ);
    southSideWall.castShadow = true;
    southSideWall.receiveShadow = true;
    scene.add(southSideWall);
    venueColliders.push(southSideWall);
    registerObstacleBox(
        leftWallX - WALL_THICK,
        rightWallX + WALL_THICK,
        frontWallZ - WALL_THICK / 2,
        frontWallZ + WALL_THICK / 2,
        MEGA_HEIGHT
    );

    const northSideWall = new THREE.Mesh(new THREE.BoxGeometry(MEGA_WIDTH + WALL_THICK * 2, MEGA_HEIGHT, WALL_THICK), wallMat);
    northSideWall.position.set(MEGA_X, MEGA_HEIGHT / 2, maxZ);
    northSideWall.castShadow = true;
    northSideWall.receiveShadow = true;
    scene.add(northSideWall);
    venueColliders.push(northSideWall);
    registerObstacleBox(
        leftWallX - WALL_THICK,
        rightWallX + WALL_THICK,
        maxZ - WALL_THICK / 2,
        maxZ + WALL_THICK / 2,
        MEGA_HEIGHT
    );

    const mainRoof = new THREE.Mesh(
        new THREE.BoxGeometry(MEGA_WIDTH, ROOF_THICK, MEGA_DEPTH),
        roofMat
    );
    mainRoof.position.set(MEGA_X, MEGA_HEIGHT + ROOF_THICK / 2, MEGA_CENTER_Z);
    mainRoof.castShadow = true;
    mainRoof.receiveShadow = true;
    scene.add(mainRoof);
    buildableMeshes.push(mainRoof);

    buildSafeHouseHideaway();
    buildStreetEntities();

    fireExitPivot = new THREE.Group();
    fireExitPivot.position.set(rightWallX, 0, DOOR_OPENING_Z - fireDoorHalfW);
    scene.add(fireExitPivot);

    fireExitDoorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 7.2, fireDoorHalfW * 2),
        new THREE.MeshStandardMaterial({ color: 0xaa2211, roughness: 0.5, metalness: 0.4 })
    );
    fireExitDoorMesh.position.set(0, 3.6, fireDoorHalfW);
    fireExitDoorMesh.castShadow = true;
    fireExitPivot.add(fireExitDoorMesh);
    venueColliders.push(fireExitDoorMesh);
    venueColliders.push(fireExitPivot);

    fireExitLatchMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.35, fireDoorHalfW * 1.4),
        new THREE.MeshStandardMaterial({ color: 0xffdd00, emissive: 0x443300, roughness: 0.3 })
    );
    fireExitLatchMesh.position.set(-0.45, 3.4, fireDoorHalfW);
    fireExitPivot.add(fireExitLatchMesh);

    const hatchHalfZ = 6.0;
    const hatchHalfX = 3.0;
    const hatchZ = roofHatchWorldPos.z;
    const hatchX = roofHatchWorldPos.x;

    roofHatchPivot = new THREE.Group();
    roofHatchPivot.position.set(hatchX - hatchHalfX, ROOF_TOP_Y, hatchZ);
    scene.add(roofHatchPivot);

    roofHatchLidMesh = new THREE.Mesh(
        new THREE.BoxGeometry(hatchHalfX * 2, 0.45, hatchHalfZ * 2),
        new THREE.MeshStandardMaterial({ color: 0xffaa00, roughness: 0.45, metalness: 0.5 })
    );
    roofHatchLidMesh.position.set(hatchHalfX, 0.225, 0);
    roofHatchLidMesh.castShadow = true;
    roofHatchPivot.add(roofHatchLidMesh);

    rappelRopeGroup = new THREE.Group();
    rappelRopeGroup.position.set(hatchX, 0, hatchZ);
    rappelRopeGroup.visible = false;
    const ropeHeight = ROOF_TOP_Y + 0.4;
    const ropeMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, ropeHeight, 8),
        new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            emissive: 0x003344,
            roughness: 0.6,
            transparent: true,
            opacity: 1.0
        })
    );
    ropeMesh.position.y = ropeHeight / 2;
    rappelRopeGroup.add(ropeMesh);
    scene.add(rappelRopeGroup);

    const makeCrowbar = (posVec) => {
        const grp = new THREE.Group();
        grp.position.copy(posVec);
        const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.11, 2.4, 8),
            new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.7, roughness: 0.3 })
        );
        shaft.rotation.z = Math.PI / 2;
        shaft.position.set(0, 0.2, 0);
        grp.add(shaft);

        const claw = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.22, 0.25),
            new THREE.MeshStandardMaterial({ color: 0xff4422, metalness: 0.7, roughness: 0.3 })
        );
        claw.position.set(1.25, 0.25, 0.1);
        claw.rotation.y = 0.4;
        grp.add(claw);

        scene.add(grp);
        return grp;
    };

    backCrowbarGroup = makeCrowbar(backCrowbarWorldPos);
    roofCrowbarGroup = makeCrowbar(roofCrowbarWorldPos);

    heldCrowbarMesh = new THREE.Group();
    const hShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.7, roughness: 0.3 })
    );
    hShaft.rotation.x = Math.PI / 2;
    hShaft.position.set(0, 0, 0.7);
    heldCrowbarMesh.add(hShaft);
    heldCrowbarMesh.visible = false;
}

function buildCheckInStations() {
    renderReceptionMonitor();
    renderKioskTouchScreen();

    const desk = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 2.2, 7.5),
        new THREE.MeshStandardMaterial({ color: 0x1c2f28, roughness: 0.5 })
    );
    desk.position.set(receptionZonePos.x + 2.5, 1.1, receptionZonePos.z);
    desk.castShadow = true;
    scene.add(desk);
    venueColliders.push(desk);

    const pcScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.3),
        new THREE.MeshBasicMaterial({ map: receptionMonitorTexture, side: THREE.DoubleSide })
    );
    pcScreen.position.set(receptionZonePos.x + 2.5, 2.9, receptionZonePos.z);
    pcScreen.rotation.y = -Math.PI / 2;
    scene.add(pcScreen);

    const recSign = createStationSign('RECEPTION DESK', 'MEMBER / GUEST CHECK-IN', '#20c20e');
    recSign.position.set(receptionZonePos.x + 2.5, 6.2, receptionZonePos.z);
    recSign.rotation.y = -Math.PI / 2;
    scene.add(recSign);

    buildReceptionist();

    const mobilePylon = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 4.2, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x142622, roughness: 0.4, metalness: 0.3 })
    );
    mobilePylon.position.set(mobileZonePos.x + 1.8, 2.1, mobileZonePos.z);
    scene.add(mobilePylon);
    venueColliders.push(mobilePylon);

    const mobSign = createStationSign('MOBILE CHECK-IN', 'ID & MUGSHOT PYLON', '#00ffff');
    mobSign.position.set(mobileZonePos.x + 1.8, 6.2, mobileZonePos.z);
    mobSign.rotation.y = -Math.PI / 2;
    scene.add(mobSign);

    const kioskBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 4.8, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x101d24, roughness: 0.4, metalness: 0.4 })
    );
    kioskBody.position.set(kioskZonePos.x + 2.2, 2.4, kioskZonePos.z);
    kioskBody.castShadow = true;
    scene.add(kioskBody);
    venueColliders.push(kioskBody);

    kioskScreenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 2.1),
        new THREE.MeshBasicMaterial({ map: kioskScreenTexture })
    );
    kioskScreenMesh.position.set(kioskZonePos.x + 1.05, 3.3, kioskZonePos.z);
    kioskScreenMesh.rotation.y = -Math.PI / 2;
    scene.add(kioskScreenMesh);

    kioskCameraLens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.2, 12),
        new THREE.MeshBasicMaterial({ color: 0x00ffff })
    );
    kioskCameraLens.rotation.z = Math.PI / 2;
    kioskCameraLens.position.set(kioskZonePos.x + 1.05, 4.55, kioskZonePos.z);
    scene.add(kioskCameraLens);

    kioskCameraFlashLight = new THREE.PointLight(0xffffff, 0, 18);
    kioskCameraFlashLight.position.set(kioskZonePos.x + 0.5, 4.7, kioskZonePos.z);
    scene.add(kioskCameraFlashLight);

    const kioskSign = createStationSign('EXCLUSION KIOSK', 'BIOMETRIC SCAN TERMINAL', '#00ffff');
    kioskSign.position.set(kioskZonePos.x + 2.2, 6.8, kioskZonePos.z);
    kioskSign.rotation.y = -Math.PI / 2;
    scene.add(kioskSign);

    const barrierMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0x221100, roughness: 0.5 });
    [-130, -81].forEach(zPos => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.4, 0.6), barrierMat);
        bar.position.set(52.5, 0.7, zPos);
        scene.add(bar);
        checkInBarriers.push(bar);
        venueColliders.push(bar);
    });
}

function buildPenumbraMachinesAndKiosk() {
    renderSlotDisplay();
    renderRedemptionDisplay();

    const makeSlotCabinet = (x, y, z) => {
        const grp = new THREE.Group();
        grp.position.set(x, y, z);

        const cab = new THREE.Mesh(
            new THREE.BoxGeometry(4.2, 7.5, 3.8),
            new THREE.MeshStandardMaterial({ color: 0x121820, roughness: 0.4, metalness: 0.5 })
        );
        cab.position.y = 3.75;
        cab.castShadow = true;
        grp.add(cab);

        const scr = new THREE.Mesh(
            new THREE.PlaneGeometry(3.4, 2.3),
            new THREE.MeshBasicMaterial({ map: slotTexture })
        );
        scr.position.set(-2.12, 4.8, 0);
        scr.rotation.y = -Math.PI / 2;
        grp.add(scr);

        scene.add(grp);
        venueColliders.push(cab);
        registerObstacleBox(x - 2.4, x + 2.4, z - 2.2, z + 2.2, 8.0);
        return { grp, scr };
    };

    const s1 = makeSlotCabinet(98, 0, -55);
    penumbraGroup = s1.grp;
    arcadeScreen = s1.scr;

    const slotSign1 = createStationSign('PENUMBRA SLOTS', 'SYNC & SPIN TERMINAL', '#20c20e');
    slotSign1.position.set(98, 9.2, -55);
    slotSign1.rotation.y = -Math.PI / 2;
    scene.add(slotSign1);

    const s2 = makeSlotCabinet(98, 0, -15);
    penumbraGroup2 = s2.grp;
    arcadeScreen2 = s2.scr;

    const slotSign2 = createStationSign('PENUMBRA SLOTS', 'SYNC & SPIN TERMINAL', '#20c20e');
    slotSign2.position.set(98, 9.2, -15);
    slotSign2.rotation.y = -Math.PI / 2;
    scene.add(slotSign2);

    redemptionGroup = new THREE.Group();
    redemptionGroup.position.set(98, 0, 35);

    const rBody = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 7.2, 4.0),
        new THREE.MeshStandardMaterial({ color: 0x1c1606, roughness: 0.4, metalness: 0.5 })
    );
    rBody.position.y = 3.6;
    rBody.castShadow = true;
    redemptionGroup.add(rBody);

    redemptionScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(3.5, 2.2),
        new THREE.MeshBasicMaterial({ map: redemptionTexture })
    );
    redemptionScreen.position.set(-2.22, 4.6, 0);
    redemptionScreen.rotation.y = -Math.PI / 2;
    redemptionGroup.add(redemptionScreen);

    scene.add(redemptionGroup);
    venueColliders.push(rBody);
    registerObstacleBox(98 - 2.5, 98 + 2.5, 35 - 2.3, 35 + 2.3, 8.0);

    const redempSign = createStationSign('REDEMPTION KIOSK', 'VOUCHER TO CASH', '#ffdd00');
    redempSign.position.set(98, 9.2, 35);
    redempSign.rotation.y = -Math.PI / 2;
    scene.add(redempSign);
}

function buildWastelanderVehicle() {
    playerGroup = new THREE.Group();
    playerGroup.position.set(16, 0, -106);

    vehicleChassisGroup = new THREE.Group();
    playerGroup.add(vehicleChassisGroup);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a3b2c, roughness: 0.6, metalness: 0.4 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x18221b, roughness: 0.7, metalness: 0.3 });

    hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 7.2), bodyMat);
    hull.position.y = 1.45;
    hull.castShadow = true;
    vehicleChassisGroup.add(hull);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.2, 3.2), armorMat);
    cabin.position.set(0, 2.55, -0.4);
    cabin.castShadow = true;
    vehicleChassisGroup.add(cabin);

    whipAntenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.05, 4.5, 6),
        new THREE.MeshBasicMaterial({ color: 0x20c20e })
    );
    whipAntenna.position.set(-1.5, 4.2, -2.8);
    vehicleChassisGroup.add(whipAntenna);

    vehicleWheels = [];
    frontWheelSteerPivots = [];
    const wheelGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.75, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0d0f0e, roughness: 0.85 });

    const wheelCoords = [
        { x: -2.05, y: 0.95, z: 2.3, front: true },
        { x: 2.05,  y: 0.95, z: 2.3, front: true },
        { x: -2.05, y: 0.95, z: -2.3, front: false },
        { x: 2.05,  y: 0.95, z: -2.3, front: false }
    ];

    wheelCoords.forEach(wc => {
        const spinWheel = new THREE.Mesh(wheelGeo, wheelMat);
        spinWheel.castShadow = true;
        if (wc.front) {
            const steerPivot = new THREE.Group();
            steerPivot.position.set(wc.x, wc.y, wc.z);
            steerPivot.add(spinWheel);
            vehicleChassisGroup.add(steerPivot);
            frontWheelSteerPivots.push(steerPivot);
        } else {
            spinWheel.position.set(wc.x, wc.y, wc.z);
            vehicleChassisGroup.add(spinWheel);
        }
        vehicleWheels.push(spinWheel);
    });

    scene.add(playerGroup);
}

function buildSoldierRig() {
    soldierGroup = new THREE.Group();
    soldierGroup.position.copy(playerGroup.position);
    soldierGroup.visible = false;

    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1f3629, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x222629, metalness: 0.7, roughness: 0.35 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.65), suitMat);
    torso.position.y = 2.05;
    torso.castShadow = true;
    soldierGroup.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), skinMat);
    head.position.y = 3.2;
    head.castShadow = true;
    soldierGroup.add(head);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.3, 0.45), suitMat);
    leftLeg.position.set(-0.28, 0.65, 0);
    soldierGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.3, 0.45), suitMat);
    rightLeg.position.set(0.28, 0.65, 0);
    soldierGroup.add(rightLeg);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), suitMat);
    leftArm.position.set(-0.72, 2.15, 0.25);
    leftArm.rotation.x = -0.5;
    soldierGroup.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), suitMat);
    rightArm.position.set(0.72, 2.15, 0.25);
    rightArm.rotation.x = -0.5;
    soldierGroup.add(rightArm);

    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 1.7), gunMat);
    rifle.position.set(0.35, 2.1, -0.55);
    soldierGroup.add(rifle);

    if (heldCrowbarMesh) {
        heldCrowbarMesh.position.set(0.75, 2.0, -0.2);
        soldierGroup.add(heldCrowbarMesh);
    }

    soldierParts = { torso, head, leftLeg, rightLeg, leftArm, rightArm, rifle };
    scene.add(soldierGroup);
}

function buildFighterJet() {
    singleJet = new THREE.Group();
    singleJet.position.set(-14, 0, -106);

    const jetMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.65, roughness: 0.3 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x003344, roughness: 0.4 });

    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9.5, 8), jetMat);
    fuselage.rotation.x = -Math.PI / 2;
    fuselage.position.y = 1.6;
    fuselage.castShadow = true;
    singleJet.add(fuselage);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 3.2), jetMat);
    wings.position.set(0, 1.6, 0.8);
    wings.castShadow = true;
    singleJet.add(wings);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 1.4), accentMat);
    tail.position.set(0, 2.3, 3.8);
    singleJet.add(tail);

    scene.add(singleJet);
}

function buildHelicopter() {
    singleHeli = new THREE.Group();
    singleHeli.position.set(-34, 0, -106);

    const heliMat = new THREE.MeshStandardMaterial({ color: 0x233d2b, metalness: 0.45, roughness: 0.5 });
    const rotorMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });

    const pod = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 5.4), heliMat);
    pod.position.y = 1.8;
    pod.castShadow = true;
    singleHeli.add(pod);

    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 6.2), heliMat);
    tailBoom.position.set(0, 2.2, 5.2);
    singleHeli.add(tailBoom);

    const mainRotor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 0.55), rotorMat);
    mainRotor.position.set(0, 3.4, 0);
    singleHeli.add(mainRotor);
    heliRotors.push(mainRotor);

    const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.4), rotorMat);
    tailRotor.position.set(0.45, 2.4, 8.0);
    singleHeli.add(tailRotor);
    heliRotors.push(tailRotor);

    scene.add(singleHeli);
}

function initScene() {
    const container = document.getElementById('container');
    if (!container || typeof THREE === 'undefined') return;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(earthSkyColor);
    scene.fog = new THREE.FogExp2(earthSkyColor, earthFogDensity);

    camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.2, 1800);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    clock = new THREE.Clock();

    const ambientLight = new THREE.AmbientLight(0x88aa99, 0.9);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xdfffe8, 1.3);
    dirLight.position.set(60, 120, -40);
    dirLight.castShadow = true;
    scene.add(dirLight);

    spotLight = new THREE.SpotLight(0xeeffff, 3.2, 220, Math.PI / 5, 0.45, 1.2);
    spotLight.position.set(16, 4, -106);
    spotLight.target.position.set(86, 2, -106);
    scene.add(spotLight);
    scene.add(spotLight.target);

    buildArenaEnvironment();
    buildCheckInStations();
    buildPenumbraMachinesAndKiosk();
    buildWastelanderVehicle();
    buildSoldierRig();
    buildFighterJet();
    buildHelicopter();

    attachCameraToRig(playerGroup, 0, 7.5, 13.5, -0.22);
    updateStatusHud();
    updatePenumbraHud();
}
