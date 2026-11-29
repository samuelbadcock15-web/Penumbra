// =========================================================================
// TEXTURES, WORLD GEOMETRY, CASINO STATIONS, VEHICLES, AIRCRAFT & SOLDIER
// =========================================================================
function createCashTexture(amount = 100) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#165b29";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#9ef0a8";
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 228);
    ctx.fillStyle = "#e6ffe8";
    ctx.font = 'bold 54px "Courier New"';
    ctx.textAlign = "center";
    ctx.fillText(`CASH £${amount}`, 256, 118);
    ctx.font = 'bold 26px "Courier New"';
    ctx.fillStyle = "#9ef0a8";
    ctx.fillText("PRESS R TO COLLECT", 256, 175);
    return new THREE.CanvasTexture(c);
}

function createVoucherTexture(amount) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1a1400";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#ffdd00";
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 228);
    ctx.fillStyle = "#ffdd00";
    ctx.font = 'bold 46px "Courier New"';
    ctx.textAlign = "center";
    ctx.fillText(`VOUCHER £${amount}`, 256, 115);
    ctx.font = 'bold 24px "Courier New"';
    ctx.fillStyle = "#00ffff";
    ctx.fillText("PRESS R TO COLLECT", 256, 175);
    return new THREE.CanvasTexture(c);
}

function renderSlotDisplay() {
    const screens = [arcadeScreen, arcadeScreen2].filter(Boolean);
    if (!screens.length) return;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#050508";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "#20C20E";
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 496, 492);
    ctx.fillStyle = "#20C20E";
    ctx.font = 'bold 36px "Courier New"';
    ctx.textAlign = "center";
    ctx.fillText("PENUMBRA SLOTS", 256, 56);
    ctx.font = 'bold 24px "Courier New"';
    ctx.fillText(`CREDITS: £${balance}`, 256, 96);
    if (isGuestMode) {
        ctx.fillStyle = "#00ffff";
        ctx.font = 'bold 18px "Courier New"';
        ctx.fillText(`GUEST LIMIT: ${guestLimit === Infinity ? "NONE" : "£" + guestLimit}`, 256, 124);
    }
    for (let a = 0; a < 3; a++) {
        const rx = 56 + 140 * a;
        ctx.fillStyle = "#0f1a0f";
        ctx.fillRect(rx, 140, 120, 160);
        ctx.strokeStyle = "#20C20E";
        ctx.lineWidth = 4;
        ctx.strokeRect(rx, 140, 120, 160);
        ctx.fillStyle = isSpinning ? "#00ffff" : "#ffffff";
        ctx.font = 'bold 48px "Segoe UI Emoji", "Courier New"';
        ctx.fillText(reels[a], rx + 60, 242);
    }
    ctx.fillStyle = "#112211";
    ctx.fillRect(40, 330, 432, 70);
    ctx.strokeStyle = "#20C20E";
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 330, 432, 70);
    ctx.fillStyle = "#20C20E";
    ctx.font = 'bold 20px "Courier New"';
    ctx.fillText(spinResultMsg, 256, 372);
    ctx.fillStyle = "#00ffff";
    ctx.font = 'bold 18px "Courier New"';
    ctx.fillText("COST PER SPIN: £2.00", 256, 445);
    ctx.fillStyle = "#ffdd00";
    ctx.font = '15px "Courier New"';
    ctx.fillText(isGuestMode ? "USE TERMINAL: LIMIT / SPIN / CASH OUT" : "CLICK SPIN BUTTON TO PLAY", 256, 480);

    const tex = new THREE.CanvasTexture(c);
    screens.forEach(scr => {
        scr.material.map = tex;
        scr.material.needsUpdate = true;
    });
}

function renderRedemptionDisplay() {
    if (!redemptionScreen) return;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#120e00";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "#ffdd00";
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 492);
    ctx.fillStyle = "#ffdd00";
    ctx.font = 'bold 34px "Courier New"';
    ctx.textAlign = "center";
    ctx.fillText("CASH REDEMPTION", 256, 68);
    ctx.fillStyle = "#00ffff";
    ctx.font = 'bold 28px "Courier New"';
    ctx.fillText(`VOUCHER HELD: £${guestVoucherHeld}`, 256, 130);

    ctx.fillStyle = "#221a00";
    ctx.fillRect(46, 175, 420, 130);
    ctx.strokeStyle = "#ffdd00";
    ctx.lineWidth = 4;
    ctx.strokeRect(46, 175, 420, 130);

    ctx.fillStyle = "#ffffff";
    ctx.font = 'bold 24px "Courier New"';
    ctx.fillText("TICKET-IN -> CASH-OUT", 256, 225);
    ctx.fillStyle = "#20C20E";
    ctx.font = 'bold 22px "Courier New"';
    ctx.fillText(guestVoucherHeld > 0 ? `READY TO PAY £${guestVoucherHeld}` : "INSERT TICKET VOUCHER", 256, 275);

    ctx.fillStyle = "#ffdd00";
    ctx.font = 'bold 20px "Courier New"';
    ctx.fillText("APPROACH TO REDEEM", 256, 380);
    ctx.fillStyle = "#00ffff";
    ctx.font = '18px "Courier New"';
    ctx.fillText("PRESS 'R' TO COLLECT CASH", 256, 430);

    redemptionScreen.material.map = new THREE.CanvasTexture(c);
    redemptionScreen.material.needsUpdate = true;
}

function renderReceptionMonitor() {
    if (!receptionMonitorCanvas) {
        receptionMonitorCanvas = document.createElement('canvas');
        receptionMonitorCanvas.width = 512;
        receptionMonitorCanvas.height = 320;
    }
    const ctx = receptionMonitorCanvas.getContext('2d');
    const excludedNow = Boolean(isSelfExcluded || hasSelfExcluded);

    ctx.fillStyle = excludedNow ? '#140505' : '#040c09';
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = 'rgba(0, 255, 255, 0.03)';
    for (let y = 0; y < 320; y += 4) {
        ctx.fillRect(0, y, 512, 1);
    }

    ctx.strokeStyle = excludedNow ? '#FF3B30' : (showMemberDossierOnMonitor ? '#00FFFF' : '#20C20E');
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 304);

    ctx.fillStyle = excludedNow ? '#330808' : '#08241d';
    ctx.fillRect(12, 12, 488, 30);
    ctx.fillStyle = excludedNow ? '#FF3B30' : '#00FFFF';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('QUANTUM_RECEPTION_OS // MEMBER TERMINAL', 20, 32);

    if (!showMemberDossierOnMonitor && !excludedNow) {
        ctx.fillStyle = '#FFAA00';
        ctx.font = 'bold 13px "Courier New", monospace';
        ctx.textAlign = 'right';
        ctx.fillText('STANDBY', 490, 32);

        ctx.strokeStyle = 'rgba(32, 194, 14, 0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(44, 72, 424, 184);

        ctx.fillStyle = '#20C20E';
        ctx.font = 'bold 20px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NO ACTIVE MEMBER RECORD', 256, 134);

        ctx.fillStyle = '#88aa99';
        ctx.font = 'bold 14px "Courier New", monospace';
        ctx.fillText('AWAITING MEMBER NUMBER OR', 256, 174);
        ctx.fillText('NEW MEMBERSHIP REGISTRATION...', 256, 196);

        ctx.fillStyle = '#00FFFF';
        ctx.font = 'bold 12px "Courier New", monospace';
        ctx.fillText('SELF-EXCLUSION REGISTRY LINK: ONLINE', 256, 236);

        if (receptionMonitorTexture) receptionMonitorTexture.needsUpdate = true;
        return;
    }

    ctx.fillStyle = excludedNow ? '#FF3B30' : '#20C20E';
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(excludedNow ? 'SELF-EXCLUDED' : 'VERIFIED', 490, 32);

    const px = 358, py = 54, pw = 132, ph = 132;
    ctx.fillStyle = '#081410';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = excludedNow ? '#FF3B30' : '#20C20E';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph);

    ctx.strokeStyle = 'rgba(32, 194, 14, 0.18)';
    ctx.lineWidth = 1;
    for (let gx = px + 16; gx < px + pw; gx += 16) {
        ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx, py + ph); ctx.stroke();
    }
    for (let gy = py + 16; gy < py + ph; gy += 16) {
        ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke();
    }

    ctx.fillStyle = '#1b3d18';
    ctx.beginPath();
    ctx.ellipse(px + pw / 2, py + ph - 8, 44, 26, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#20C20E';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#00FFFF';
    ctx.fillRect(px + pw / 2 - 7, py + ph - 22, 14, 7);

    ctx.fillStyle = '#234a1f';
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + 58, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20C20E';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#00FFFF';
    ctx.fillRect(px + pw / 2 - 19, py + 50, 38, 11);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + pw / 2 - 13, py + 53, 10, 4);

    ctx.fillStyle = excludedNow ? '#FF3B30' : '#00FFFF';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(excludedNow ? 'FLAG: SELF-EXCLUDED' : 'CAM_01 // OPERATIVE', px + pw / 2, py + ph + 15);

    ctx.textAlign = 'left';
    const drawField = (label, value, yPos, valColor = '#f2fff9') => {
        ctx.fillStyle = '#20C20E';
        ctx.font = 'bold 12px "Courier New", monospace';
        ctx.fillText(label, 22, yPos);

        ctx.fillStyle = valColor;
        ctx.font = 'bold 15px "Courier New", monospace';
        ctx.fillText(value, 22, yPos + 18);
    };

    drawField('NAME', 'Kaelen "Vex" Vance', 66, '#00FFFF');
    drawField('ADDRESS', '404 Glitch Alley, Sector 7,', 114, '#e6f5ec');
    ctx.fillStyle = '#e6f5ec';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText('Neon Wasteland', 22, 150);

    drawField('TELEPHONE', '+44 191 496 0123', 176, '#f2fff9');
    drawField('EMAIL', 'k.vance@penumbra-recon.qnt', 224, '#20C20E');

    ctx.fillStyle = excludedNow ? '#2c0808' : '#0b1e16';
    ctx.fillRect(20, 264, 472, 34);
    ctx.strokeStyle = excludedNow ? '#FF3B30' : '#FFAA00';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 264, 472, 34);

    ctx.fillStyle = excludedNow ? '#FF3B30' : '#FFAA00';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(excludedNow ? 'STATUS: SELF-EXCLUDED' : 'PIN NUMBER:', 34, 286);

    ctx.fillStyle = excludedNow ? '#FF3B30' : '#00FFFF';
    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.fillText(excludedNow ? 'DENY ENTRY' : (membershipNumber || '12345678'), 235, 286);

    if (receptionMonitorTexture) receptionMonitorTexture.needsUpdate = true;
}

function createReceptionMonitorTexture() {
    renderReceptionMonitor();
    receptionMonitorTexture = new THREE.CanvasTexture(receptionMonitorCanvas);
    return receptionMonitorTexture;
}

function drawKioskButton(ctx, x, y, w, h, label, accent = '#20C20E', action = null) {
    ctx.fillStyle = '#07120c';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = accent;
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);

    if (action) {
        kioskHitRegions.push({ x, y, w, h, action });
    }
}

function renderKioskTouchScreen() {
    if (!kioskScreenCanvas || !kioskScreenTexture) return;
    const ctx = kioskScreenCanvas.getContext('2d');
    const W = kioskScreenCanvas.width;
    const H = kioskScreenCanvas.height;
    kioskHitRegions = [];

    ctx.fillStyle = kioskScreenState === 'denied' ? '#140404' : '#040807';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = kioskScreenState === 'denied' ? '#ff3b30' : (kioskTouchActive ? '#00FFFF' : '#20C20E');
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    ctx.fillStyle = kioskScreenState === 'denied' ? '#ff3b30' : '#00FFFF';
    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('KIOSK TOUCH TERMINAL', W / 2, 42);

    ctx.fillStyle = '#8aa899';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText(kioskTouchActive ? 'TOUCH SCREEN ACTIVE // TAP OPTION' : 'PRESS [R] OR TAP SCREEN TO ACTIVATE', W / 2, 66);

    if (!kioskTouchActive) {
        drawKioskButton(ctx, 44, 105, W - 88, 56, 'MEMBER ACCESS', '#20C20E', () => {
            toggleKioskTouch(true);
            kioskUserType = 'member';
            kioskScreenState = 'member-choice';
            renderKioskTouchScreen();
        });
        drawKioskButton(ctx, 44, 180, W - 88, 56, 'GUEST ACCESS', '#00FFFF', () => {
            toggleKioskTouch(true);
            kioskUserType = 'guest';
            kioskScreenState = 'camera';
            renderKioskTouchScreen();
        });
        kioskScreenTexture.needsUpdate = true;
        return;
    }

    if (kioskScreenState === 'start') {
        drawKioskButton(ctx, 44, 96, W - 88, 52, 'MEMBER ACCESS', '#20C20E', () => {
            kioskUserType = 'member';
            kioskScreenState = 'member-choice';
            renderKioskTouchScreen();
        });
        drawKioskButton(ctx, 44, 162, W - 88, 52, 'GUEST ACCESS', '#00FFFF', () => {
            kioskUserType = 'guest';
            kioskScreenState = 'camera';
            renderKioskTouchScreen();
        });
        drawKioskButton(ctx, 110, 232, W - 220, 38, 'CLOSE SCREEN', '#ff5544', () => {
            toggleKioskTouch(false);
        });
    } else if (kioskScreenState === 'member-choice') {
        drawKioskButton(ctx, 44, 96, W - 88, 50, 'LOG IN', '#20C20E', () => {
            kioskScreenState = 'login';
            renderKioskTouchScreen();
        });
        drawKioskButton(ctx, 44, 158, W - 88, 50, 'REGISTER NEW', '#00FFFF', () => {
            kioskScreenState = 'register';
            renderKioskTouchScreen();
        });
        drawKioskButton(ctx, 110, 222, W - 220, 42, 'BACK', '#88aa99', () => {
            kioskScreenState = 'start';
            renderKioskTouchScreen();
        });
    } else if (kioskScreenState === 'login') {
        ctx.fillStyle = '#d9e3d5';
        ctx.font = 'bold 16px "Courier New", monospace';
        ctx.fillText('USER: New Member   PASS: ********', W / 2, 104);
        drawKioskButton(ctx, 44, 128, W - 88, 54, 'LOG IN AS MEMBER', '#20C20E', () => {
            if (isSelfExcluded || hasSelfExcluded) {
                kioskScreenState = 'denied';
                renderKioskTouchScreen();
            } else {
                kioskScreenState = 'camera';
                renderKioskTouchScreen();
            }
        });
        drawKioskButton(ctx, 110, 202, W - 220, 44, 'BACK', '#88aa99', () => {
            kioskScreenState = 'member-choice';
            renderKioskTouchScreen();
        });
    } else if (kioskScreenState === 'register') {
        ctx.fillStyle = '#00FFFF';
        ctx.font = 'bold 16px "Courier New", monospace';
        ctx.fillText('CAMERA READY // ADD MUGSHOT TO DB', W / 2, 104);
        drawKioskButton(ctx, 32, 128, W - 64, 54, 'FLASH & ADD MUGSHOT', '#00FFFF', () => {
            triggerCameraFlashEffect();
            if (isSelfExcluded || hasSelfExcluded) {
                kioskScreenState = 'denied';
                renderKioskTouchScreen();
            } else {
                kioskScanStep = 0;
                kioskScreenState = 'scanning';
                renderKioskTouchScreen();
                startKioskScanSequence();
            }
        });
        drawKioskButton(ctx, 110, 202, W - 220, 44, 'BACK', '#88aa99', () => {
            kioskScreenState = 'member-choice';
            renderKioskTouchScreen();
        });
    } else if (kioskScreenState === 'camera') {
        ctx.strokeStyle = '#00FFFF';
        ctx.strokeRect(W / 2 - 42, 82, 84, 62);
        ctx.fillStyle = '#00FFFF';
        ctx.font = 'bold 14px "Courier New", monospace';
        ctx.fillText('KIOSK CAM ALIGNED', W / 2, 162);
        drawKioskButton(ctx, 44, 178, W - 88, 52, 'FLASH & EXECUTE SCAN', '#20C20E', () => {
            triggerCameraFlashEffect();
            kioskScanStep = 0;
            kioskScreenState = 'scanning';
            renderKioskTouchScreen();
            startKioskScanSequence();
        });
        drawKioskButton(ctx, 110, 238, W - 220, 34, 'BACK', '#88aa99', () => {
            kioskScreenState = 'start';
            renderKioskTouchScreen();
        });
    } else if (kioskScreenState === 'scanning') {
        ctx.fillStyle = '#00FFFF';
        ctx.font = 'bold 20px "Courier New", monospace';
        ctx.fillText('PROCESSING PHOTO SCAN...', W / 2, 122);
        ctx.fillStyle = '#20C20E';
        ctx.font = 'bold 16px "Courier New", monospace';
        ctx.fillText(`CHECKING REGISTRY_${100 + kioskScanStep * 137}... OK`, W / 2, 162);
    } else if (kioskScreenState === 'success') {
        ctx.fillStyle = '#20C20E';
        ctx.font = 'bold 22px "Courier New", monospace';
        ctx.fillText('MUGSHOT CLEAR. AUTHORIZED.', W / 2, 114);
        drawKioskButton(ctx, 56, 148, W - 112, 62, 'CHECK IN', '#00FFFF', () => {
            hasCheckedIn = true;
            isMember = (kioskUserType === 'member');
            if (isMember && !membershipNumber) membershipNumber = '12345678';
            setReceptionMemberRecordVisible(isMember);
            updateStatusHud();
            toggleKioskTouch(false);
        });
    } else if (kioskScreenState === 'denied') {
        const isMemberPath = (kioskUserType === 'member');
        ctx.fillStyle = '#ff3b30';
        ctx.font = 'bold 21px "Courier New", monospace';
        ctx.fillText(isMemberPath ? 'MEMBERSHIP EXCLUDED' : 'SELF-EXCLUDED CAUGHT!', W / 2, 112);
        ctx.fillStyle = '#ffaa00';
        ctx.font = 'bold 14px "Courier New", monospace';
        ctx.fillText(
            isMemberPath ? 'MEMBER ACCOUNT LOCKED // ENTRY DENIED' : 'SCAN MATCH // 5S RED ALARM ACTIVE',
            W / 2,
            142
        );
        drawKioskButton(ctx, 84, 174, W - 168, 54, 'CLOSE', '#ff3b30', () => {
            hasCheckedIn = false;
            updateStatusHud();
            toggleKioskTouch(false);
        });
    }

    kioskScreenTexture.needsUpdate = true;
}

function createWastelanderTextures() {
    if (sharedWastelanderTextures) {
        return sharedWastelanderTextures;
    }

    const hullCanvas = document.createElement('canvas');
    hullCanvas.width = 512;
    hullCanvas.height = 512;
    const ctx = hullCanvas.getContext('2d');

    ctx.fillStyle = '#162b14';
    ctx.fillRect(0, 0, 512, 512);

    const camoPalette = ['#23441e', '#2f5c27', '#0e1c0c', '#3d4538', '#4a3520'];
    for (let i = 0; i < 65; i++) {
        ctx.fillStyle = camoPalette[i % camoPalette.length];
        ctx.beginPath();
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const rx = 24 + Math.random() * 62;
        const ry = 16 + Math.random() * 44;
        const rot = Math.random() * Math.PI;
        ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
    }

    for (let i = 0; i < 4500; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(140,180,120,0.08)';
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    ctx.strokeStyle = '#0a1209';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 492);
    ctx.beginPath();
    ctx.moveTo(10, 170); ctx.lineTo(502, 170);
    ctx.moveTo(10, 340); ctx.lineTo(502, 340);
    ctx.moveTo(256, 10); ctx.lineTo(256, 502);
    ctx.stroke();

    ctx.fillStyle = '#7b8a78';
    for (let x = 24; x <= 488; x += 42) {
        [20, 160, 180, 330, 350, 492].forEach(y => {
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(14, 346, 484, 36);
    ctx.clip();
    ctx.fillStyle = '#d4a017';
    ctx.fillRect(14, 346, 484, 36);
    ctx.fillStyle = '#111111';
    for (let sx = -40; sx < 540; sx += 3
