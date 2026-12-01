// =========================================================================
// THREE.JS SCENE SETUP, WORLD GEOMETRY, DISPLAYS, VEHICLES & STATIONS
// =========================================================================

let slotCanvas = null;
let slotTexture = null;
let redemptionCanvas = null;
let redemptionTexture = null;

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
    const ctx = receptionMonitorCanvas.getContext('2d');
    ctx.fillStyle = '#04120c';
    ctx.fillRect(0, 0, receptionMonitorCanvas.width, receptionMonitorCanvas.height);

    ctx.strokeStyle = (showMemberDossierOnMonitor || excludedFlag) && excludedFlag ? '#ff3b30' : '#00ffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, receptionMonitorCanvas.width - 16, receptionMonitorCanvas.height - 16);

    ctx.fillStyle = '#00ffff';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText('RECEPTION DESK // S.A.T.S.E. LINK', 24, 42);

    if (showMemberDossierOnMonitor || excludedFlag) {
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
                'GO TO RECEPTION — SECRET SPACE MISSION UNLOCKED',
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
        ctx.fillText('GO TO RECEPTION DESK!', kioskScreenCanvas.width / 2, 148);
        ctx.fillStyle = '#00ffff';
        ctx.font = '16px Courier New';
        ctx.fillText('COVER CHANNEL & MISSION FLAGGED', kioskScreenCanvas.width / 2, 182);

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
