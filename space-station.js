// =========================================================================
// EXTERIOR AIRLOCK PORTAL, TARDIS HUB & THREE SUB-WORLD BUILDERS
// =========================================================================

function getActiveSubWorldConfig() {
    if (!spaceStationState.activeSubWorld) return null;
    return SPACE_SUB_WORLDS[spaceStationState.activeSubWorld] || null;
}

function getSpaceGroundHeightAt(x, z, currentY = 0) {
    const activeWorld = getActiveSubWorldConfig();
    if (spaceInteriorActive && activeWorld) {
        return activeWorld.floorY;
    }

    if (spaceInteriorActive) {
        const distFromCenter = Math.hypot(x - SPACE_INTERIOR_ORIGIN.x, z - SPACE_INTERIOR_ORIGIN.z);
        if (distFromCenter <= 16 && currentY >= SPACE_INTERIOR_FLOOR_Y + 2.5) {
            return SPACE_INTERIOR_FLOOR_Y + 3.0;
        }
        return SPACE_INTERIOR_FLOOR_Y;
    }

    const onMainDeck = Math.abs(x - SPACE_STATION_CENTER.x) <= 95 && Math.abs(z - SPACE_STATION_CENTER.z) <= 130;
    if (onMainDeck && currentY >= SPACE_DECK_Y - 12) {
        return SPACE_DECK_Y;
    }
    const onHubDeck = Math.abs(x - SPACE_STATION_CENTER.x) <= 34 && Math.abs(z - SPACE_STATION_CENTER.z) <= 34;
    if (onHubDeck && currentY >= SPACE_DECK_Y + 14) {
        return SPACE_DECK_Y + 16;
    }
    return SPACE_DECK_Y - 18;
}

function buildSpaceAirlockPortal() {
    if (!spaceStationGroup || spaceAirlockBeacon) return;

    const localX = SPACE_AIRLOCK_POS.x - SPACE_STATION_CENTER.x;
    const localY = SPACE_AIRLOCK_POS.y - SPACE_STATION_CENTER.y;
    const localZ = SPACE_AIRLOCK_POS.z - SPACE_STATION_CENTER.z;

    const portalGroup = new THREE.Group();
    portalGroup.position.set(localX, localY, localZ);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2c38, metalness: 0.7, roughness: 0.35 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x10242c, emissive: 0x051820, roughness: 0.5 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 14), padMat);
    pad.position.y = 0.18;
    portalGroup.add(pad);

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.5, 2.2), frameMat);
    leftPillar.position.set(-5.2, 4.25, 0);
    portalGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.5, 2.2), frameMat);
    rightPillar.position.set(5.2, 4.25, 0);
    portalGroup.add(rightPillar);

    const topHeader = new THREE.Mesh(new THREE.BoxGeometry(12, 1.4, 2.2), frameMat);
    topHeader.position.set(0, 8.2, 0);
    portalGroup.add(topHeader);

    const energyField = new THREE.Mesh(
        new THREE.PlaneGeometry(8.8, 7.2),
        new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide
        })
    );
    energyField.position.set(0, 3.8, 0);
    portalGroup.add(energyField);

    const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.14, 10, 28), glowMat);
    beaconRing.position.set(0, 4.2, 1.3);
    portalGroup.add(beaconRing);

    const sign = createStationSign('TARDIS AIRLOCK // BAY-01', 'PRESS [R] ON FOOT TO ENTER INTERIOR', '#00ffff');
    sign.position.set(0, 10.6, 0);
    portalGroup.add(sign);

    spaceStationGroup.add(portalGroup);
    spaceAirlockBeacon = beaconRing;
}

function createWarpPadVisual(worldPos, colorHex, worldId = null) {
    const grp = new THREE.Group();
    grp.position.set(worldPos.x, SPACE_INTERIOR_FLOOR_Y, worldPos.z);

    const toCenterX = SPACE_INTERIOR_ORIGIN.x - worldPos.x;
    const toCenterZ = SPACE_INTERIOR_ORIGIN.z - worldPos.z;
    if (worldId === 'west_wing' || toCenterX > 1) {
        grp.rotation.y = Math.PI / 2;
    } else if (worldId === 'east_wing' || toCenterX < -1) {
        grp.rotation.y = -Math.PI / 2;
    } else if (toCenterZ < -1) {
        grp.rotation.y = Math.PI;
    } else {
        grp.rotation.y = 0;
    }

    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 4.6, 0.45, 24),
        new THREE.MeshStandardMaterial({ color: 0x101c24, metalness: 0.7, roughness: 0.35 })
    );
    base.position.y = 0.225;
    grp.add(base);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.18, 10, 28),
        new THREE.MeshBasicMaterial({ color: colorHex })
    );
    ring.position.y = 2.6;
    grp.add(ring);

    const vortex = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 24),
        new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide
        })
    );
    vortex.position.y = 2.6;
    grp.add(vortex);

    scene.add(grp);
    tardisPortalBeacons.push(ring);
}

function buildPerimeterWalls(parentGroup, origin, halfSpan, wallHeight, wallThick, wallMat, registerBoxFn, skipEastDoor = false) {
    const ox = origin.x;
    const oz = origin.z;

    const addSeg = (lx, lz, w, d) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMat);
        mesh.position.set(lx, wallHeight / 2, lz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parentGroup.add(mesh);
        registerBoxFn(ox + lx - w / 2, ox + lx + w / 2, oz + lz - d / 2, oz + lz + d / 2, wallHeight);
    };

    addSeg(0, -halfSpan, halfSpan * 2 + wallThick, wallThick);
    addSeg(0, halfSpan, halfSpan * 2 + wallThick, wallThick);
    addSeg(-halfSpan, 0, wallThick, halfSpan * 2 + wallThick);

    if (!skipEastDoor) {
        addSeg(halfSpan, 0, wallThick, halfSpan * 2 + wallThick);
    } else {
        const doorHalfGap = 14;
        const sideLen = (halfSpan + wallThick / 2) - doorHalfGap;
        addSeg(halfSpan, -(doorHalfGap + sideLen / 2), wallThick, sideLen);
        addSeg(halfSpan, +(doorHalfGap + sideLen / 2), wallThick, sideLen);
    }

    return addSeg;
}

function renderEastWingTouchScreen() {
    if (!eastWingDoorState.touchCanvas) {
        eastWingDoorState.touchCanvas = document.createElement('canvas');
        eastWingDoorState.touchCanvas.width = 512;
        eastWingDoorState.touchCanvas.height = 384;
        eastWingDoorState.touchTexture = new THREE.CanvasTexture(eastWingDoorState.touchCanvas);
    }

    const canvas = eastWingDoorState.touchCanvas;
    const ctx = canvas.getContext('2d');
    eastWingDoorState.hitRegions = [];

    const isOpen = Boolean(eastWingDoorState.isOpen);
    const accent = isOpen ? '#20c20e' : '#ffaa00';

    ctx.fillStyle = '#061118';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#00ffff';
    ctx.font = 'bold 24px Courier New';
    ctx.fillText('EAST BULKHEAD TOUCH PANEL', canvas.width / 2, 52);

    ctx.fillStyle = accent;
    ctx.font = 'bold 22px Courier New';
    ctx.fillText(isOpen ? 'DOOR OPEN // JET READY' : 'DOOR SEALED // JET LOCKED', canvas.width / 2, 104);

    const openBtn = { x: 66, y: 142, w: 380, h: 72 };
    ctx.fillStyle = isOpen ? '#0c2914' : '#122430';
    ctx.fillRect(openBtn.x, openBtn.y, openBtn.w, openBtn.h);
    ctx.strokeStyle = '#20c20e';
    ctx.lineWidth = 3;
    ctx.strokeRect(openBtn.x, openBtn.y, openBtn.w, openBtn.h);
    ctx.fillStyle = '#20c20e';
    ctx.font = 'bold 24px Courier New';
    ctx.fillText('TAP / [R]: OPEN DOOR', canvas.width / 2, openBtn.y + 45);
    eastWingDoorState.hitRegions.push({
        ...openBtn,
        action: () => setEastWingBlastDoorOpen(true)
    });

    const closeBtn = { x: 66, y: 234, w: 380, h: 72 };
    ctx.fillStyle = !isOpen ? '#2b1b06' : '#122430';
    ctx.fillRect(closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h);
    ctx.strokeStyle = '#ffaa00';
    ctx.lineWidth = 3;
    ctx.strokeRect(closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h);
    ctx.fillStyle = '#ffaa00';
    ctx.font = 'bold 24px Courier New';
    ctx.fillText('TAP / [R]: CLOSE DOOR', canvas.width / 2, closeBtn.y + 45);
    eastWingDoorState.hitRegions.push({
        ...closeBtn,
        action: () => setEastWingBlastDoorOpen(false)
    });

    ctx.fillStyle = '#9bd8e8';
    ctx.font = '15px Courier New';
    ctx.fillText('TAP SCREEN, SHOOT PANEL OR PRESS [R]', canvas.width / 2, 344);

    eastWingDoorState.touchTexture.needsUpdate = true;
    if (eastWingDoorState.touchScreenMesh && eastWingDoorState.touchScreenMesh.material) {
        eastWingDoorState.touchScreenMesh.material.map = eastWingDoorState.touchTexture;
        eastWingDoorState.touchScreenMesh.material.needsUpdate = true;
    }
}

function handleEastWingTouchScreenClick(clientX, clientY) {
    if (!eastWingDoorState.touchScreenMesh || !renderer || !eastWingDoorState.touchCanvas) return false;
    if (!spaceInteriorActive || spaceStationState.activeSubWorld !== 'east_wing') return false;

    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const touchRay = new THREE.Raycaster();
    touchRay.setFromCamera(ndc, camera);
    const hits = touchRay.intersectObject(eastWingDoorState.touchScreenMesh, false);
    if (hits.length === 0) return false;

    const uv = hits[0].uv;
    if (!uv) return false;
    const px = uv.x * eastWingDoorState.touchCanvas.width;
    const py = (1 - uv.y) * eastWingDoorState.touchCanvas.height;

    for (const r of eastWingDoorState.hitRegions) {
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
            r.action();
            return true;
        }
    }

    toggleEastWingBlastDoor();
    return true;
}

function syncEastWingJetAvailability() {
    const canFly = Boolean(eastWingDoorState.isOpen);
    eastWingDoorState.jetUnlocked = canFly;

    if (eastWingDoorState.lockBeaconMesh && eastWingDoorState.lockBeaconMesh.material) {
        eastWingDoorState.lockBeaconMesh.material.color.setHex(canFly ? 0x20c20e : 0xff3b30);
    }

    if (!canFly && eastWingDoorState.jetActive && controlMode === 'jet' && soldierGroup) {
        eastWingDoorState.jetActive = false;
        soldierGroup.visible = true;
        controlMode = 'soldier';
        const cfg = SPACE_SUB_WORLDS.east_wing;
        soldierGroup.position.set(
            cfg.origin.x + eastWingDoorState.jetSpawnLocalPos.x - 10,
            cfg.floorY,
            cfg.origin.z + eastWingDoorState.jetSpawnLocalPos.z
        );
        if (typeof attachCameraToRig === 'function') {
            attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
        }
        if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
        if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    }
}

function boardEastWingJet() {
    const cfg = SPACE_SUB_WORLDS.east_wing;
    if (!cfg || !singleJet) return;

    if (!eastWingDoorState.jetUnlocked || !eastWingDoorState.isOpen) {
        if (typeof showEntryBanner === 'function') {
            showEntryBanner(
                'EAST JET BAY LOCKED',
                'OPEN THE EAST BLAST DOOR USING THE TOUCH PANEL FIRST',
                '#ff3b30',
                'rgba(28, 4, 4, 0.94)'
            );
        }
        return;
    }

    eastWingDoorState.jetActive = true;
    singleJet.position.set(
        cfg.origin.x + eastWingDoorState.jetSpawnLocalPos.x,
        cfg.floorY,
        cfg.origin.z + eastWingDoorState.jetSpawnLocalPos.z
    );
    yaw = -Math.PI / 2; // Nose faces +X toward the open East Blast Door
    singleJet.rotation.order = 'YXZ';
    singleJet.rotation.set(0, yaw, 0);
    jetSpeed = 0;
    jetPitch = 0;
    jetRoll = 0;

    if (typeof switchControlMode === 'function') {
        switchControlMode('jet');
    } else {
        if (soldierGroup) soldierGroup.visible = false;
        controlMode = 'jet';
        if (typeof attachCameraToRig === 'function') {
            attachCameraToRig(singleJet, 0, 6.5, 16.5, -0.18);
        }
        if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
        if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    }

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'VIPER-1 LAUNCH BAY READY',
            'FLY OUT THE OPEN EAST DOOR OR PRESS [R] TO EXIT TO SPACE',
            '#00ffff',
            'rgba(0, 20, 32, 0.95)'
        );
    }
}

function launchEastWingJetIntoSpace() {
    if (!eastWingDoorState.isOpen) {
        if (typeof showEntryBanner === 'function') {
            showEntryBanner(
                'EAST BLAST DOOR CLOSED',
                'OPEN THE DOOR WITH THE PANEL BEFORE LAUNCHING INTO SPACE',
                '#ffaa00',
                'rgba(28, 16, 0, 0.94)'
            );
        }
        return;
    }

    if (typeof buildSpaceStation === 'function') {
        buildSpaceStation();
    }

    currentMap = 'space';
    spaceInteriorActive = false;
    eastWingDoorState.jetActive = false;
    spaceStationState.activeSubWorld = null;
    spaceStationState.currentZone = 'EXTERIOR_DECK';

    scene.background = new THREE.Color(0x010308);
    scene.fog = new THREE.FogExp2(0x010308, 0.00045);
    if (typeof spaceStarfield !== 'undefined' && spaceStarfield) {
        spaceStarfield.visible = true;
    }

    if (singleJet) {
        if (soldierGroup) soldierGroup.visible = false;
        controlMode = 'jet';
        // Position outside the East Wing opening facing +X into space
        singleJet.position.set(
            SPACE_STATION_CENTER.x + 118,
            SPACE_DECK_Y + 6,
            SPACE_STATION_CENTER.z
        );
        yaw = -Math.PI / 2;
        singleJet.rotation.order = 'YXZ';
        singleJet.rotation.set(0, yaw, 0);
        jetSpeed = 1.8;
        jetPitch = 0;
        jetRoll = 0;
        if (typeof attachCameraToRig === 'function') {
            attachCameraToRig(singleJet, 0, 6.5, 16.5, -0.18);
        }
    }

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'LAUNCHED INTO DEEP SPACE',
            'EAST WING JET NOW IN ORBIT // FLY FREE OR DIVE BELOW ALT 270 FOR EARTH',
            '#00ffff',
            'rgba(0, 20, 32, 0.95)'
        );
    }
}

function setEastWingBlastDoorOpen(nextOpen) {
    eastWingDoorState.isOpen = Boolean(nextOpen);
    renderEastWingTouchScreen();

    if (eastWingDoorState.statusLightMesh && eastWingDoorState.statusLightMesh.material) {
        eastWingDoorState.statusLightMesh.material.color.setHex(
            eastWingDoorState.isOpen ? 0x20c20e : 0xffaa00
        );
    }

    const colliders = subWorldColliders.east_wing || [];
    const idx = eastWingDoorState.collider ? colliders.indexOf(eastWingDoorState.collider) : -1;
    if (eastWingDoorState.isOpen && idx !== -1) {
        colliders.splice(idx, 1);
    } else if (!eastWingDoorState.isOpen && eastWingDoorState.collider && idx === -1) {
        colliders.push(eastWingDoorState.collider);
    }

    syncEastWingJetAvailability();

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            eastWingDoorState.isOpen ? 'EAST BLAST DOOR OPEN // JET UNLOCKED' : 'EAST BLAST DOOR CLOSED // JET LOCKED',
            eastWingDoorState.isOpen ? 'WALK TO THE JET & PRESS [R] TO BOARD' : 'USE TOUCH PANEL TO OPEN DOOR & UNLOCK JET',
            eastWingDoorState.isOpen ? '#20c20e' : '#ffaa00',
            'rgba(4, 20, 16, 0.95)'
        );
    }
}

function toggleEastWingBlastDoor() {
    setEastWingBlastDoorOpen(!eastWingDoorState.isOpen);
}

function buildEastWingHangarJet(grp, cfg) {
    const jetGrp = new THREE.Group();
    jetGrp.position.set(
        eastWingDoorState.jetSpawnLocalPos.x,
        eastWingDoorState.jetSpawnLocalPos.y,
        eastWingDoorState.jetSpawnLocalPos.z
    );
    jetGrp.rotation.y = -Math.PI / 2; // Nose faces +X toward the East Blast Door

    const jetMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.65, roughness: 0.3 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x003344, roughness: 0.4 });

    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9.5, 8), jetMat);
    fuselage.rotation.x = -Math.PI / 2;
    fuselage.position.y = 1.6;
    fuselage.castShadow = true;
    jetGrp.add(fuselage);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 3.2), jetMat);
    wings.position.set(0, 1.6, 0.8);
    wings.castShadow = true;
    jetGrp.add(wings);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 1.4), accentMat);
    tail.position.set(0, 2.3, 3.8);
    jetGrp.add(tail);

    const lockBeacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 12, 12),
        new THREE.MeshBasicMaterial({ color: eastWingDoorState.isOpen ? 0x20c20e : 0xff3b30 })
    );
    lockBeacon.position.set(0, 4.2, 0);
    jetGrp.add(lockBeacon);
    eastWingDoorState.lockBeaconMesh = lockBeacon;

    grp.add(jetGrp);
    eastWingDoorState.jetGroup = jetGrp;

    const jx = cfg.origin.x + eastWingDoorState.jetSpawnLocalPos.x;
    const jz = cfg.origin.z + eastWingDoorState.jetSpawnLocalPos.z;
    registerSubWorldBox('east_wing', jx - 5.5, jx + 5.5, jz - 5.5, jz + 5.5, 10, cfg.floorY);

    spaceStationState.interactables.push({
        id: 'east_wing_jet_board',
        pos: new THREE.Vector3(jx - 7.5, cfg.floorY, jz),
        radius: 9.0,
        label: '[R] BOARD EAST WING JET',
        action: () => boardEastWingJet()
    });
}

function buildEastWingBlastDoor(grp, cfg, wallMat, accentMat) {
    const ox = cfg.origin.x;
    const oz = cfg.origin.z;
    const halfSpan = 96;

    renderEastWingTouchScreen();

    const header = new THREE.Mesh(new THREE.BoxGeometry(5, 8, 32), wallMat);
    header.position.set(halfSpan, 20, 0);
    grp.add(header);
    registerSubWorldBox('east_wing', ox + halfSpan - 2.5, ox + halfSpan + 2.5, oz - 16, oz + 16, 24, cfg.floorY);

    const doorGroup = new THREE.Group();
    doorGroup.position.set(halfSpan - 1.5, eastWingDoorState.currentY, 0);

    const doorSlab = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 16, 28),
        new THREE.MeshStandardMaterial({ color: 0x263848, metalness: 0.75, roughness: 0.35 })
    );
    doorSlab.castShadow = true;
    doorSlab.receiveShadow = true;
    doorGroup.add(doorSlab);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 27.6), accentMat);
    stripe.position.y = -5.5;
    doorGroup.add(stripe);

    const statusLight = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 1.4, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xffaa00 })
    );
    statusLight.position.set(0, 4.5, 0);
    doorGroup.add(statusLight);

    grp.add(doorGroup);
    eastWingDoorState.mesh = doorGroup;
    eastWingDoorState.statusLightMesh = statusLight;

    eastWingDoorState.collider = registerSubWorldBox(
        'east_wing',
        ox + halfSpan - 4.0,
        ox + halfSpan + 1.5,
        oz - 14.2,
        oz + 14.2,
        16,
        cfg.floorY
    );

    const panelX = halfSpan - 10;
    const panelZ = -18;
    const panelGroup = new THREE.Group();
    panelGroup.position.set(panelX, 0, panelZ);

    const pedestal = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 4.4, 3.6),
        new THREE.MeshStandardMaterial({ color: 0x16222c, metalness: 0.6, roughness: 0.4 })
    );
    pedestal.position.y = 2.2;
    pedestal.castShadow = true;
    panelGroup.add(pedestal);

    const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.4),
        new THREE.MeshBasicMaterial({ map: eastWingDoorState.touchTexture, side: THREE.DoubleSide })
    );
    screenMesh.position.set(-1.26, 3.35, 0);
    screenMesh.rotation.y = -Math.PI / 2;
    panelGroup.add(screenMesh);
    eastWingDoorState.touchScreenMesh = screenMesh;

    const panelSign = createStationSign('TOUCH SCREEN PANEL', 'TAP, SHOOT OR PRESS [R]', '#00ffff');
    panelSign.scale.set(0.75, 0.75, 1);
    panelSign.position.set(-1.3, 5.8, 0);
    panelSign.rotation.y = -Math.PI / 2;
    panelGroup.add(panelSign);

    grp.add(panelGroup);
    registerSubWorldBox('east_wing', ox + panelX - 1.5, ox + panelX + 1.5, oz + panelZ - 2.1, oz + panelZ + 2.1, 24, cfg.floorY);

    spaceStationState.interactables.push({
        id: 'east_door_panel',
        pos: new THREE.Vector3(ox + panelX - 4.5, cfg.floorY, oz + panelZ),
        radius: 8.5,
        label: '[R] TOGGLE EAST BLAST DOOR',
        action: () => toggleEastWingBlastDoor()
    });

    buildEastWingHangarJet(grp, cfg);
    syncEastWingJetAvailability();
}

function buildTardisPocketInterior() {
    if (spaceInteriorBuilt) return;
    spaceInteriorBuilt = true;
    spaceInteriorColliders = [];
    spaceStationState.interactables = [];

    spaceInteriorGroup = new THREE.Group();
    spaceInteriorGroup.position.copy(SPACE_INTERIOR_ORIGIN);

    const ox = SPACE_INTERIOR_ORIGIN.x;
    const oz = SPACE_INTERIOR_ORIGIN.z;

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x131d26, roughness: 0.65, metalness: 0.35 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c2b38, roughness: 0.55, metalness: 0.45 });
    const accentAmber = new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0x382000, roughness: 0.35 });

    const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(220, 3, 220), floorMat);
    interiorFloor.position.set(0, -1.5, 0);
    interiorFloor.receiveShadow = true;
    spaceInteriorGroup.add(interiorFloor);
    buildableMeshes.push(interiorFloor);

    const innerGrid = new THREE.GridHelper(210, 42, 0x1e485c, 0x0e222c);
    innerGrid.position.y = 0.04;
    spaceInteriorGroup.add(innerGrid);

    const wallHeight = 26;
    const wallThick = 4;
    const halfSpan = 105;

    const addWallSegment = buildPerimeterWalls(
        spaceInteriorGroup,
        SPACE_INTERIOR_ORIGIN,
        halfSpan,
        wallHeight,
        wallThick,
        wallMat,
        registerSpaceInteriorBox
    );

    addWallSegment(-46, 36, 68, wallThick);
    addWallSegment(46, 36, 68, wallThick);

    addWallSegment(-48, -36, 64, wallThick);
    addWallSegment(48, -36, 64, wallThick);

    addWallSegment(-38, -18, wallThick, 24);
    addWallSegment(-38, 18, wallThick, 24);
    addWallSegment(38, -18, wallThick, 24);
    addWallSegment(38, 18, wallThick, 24);

    const corePedestal = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 3, 24), floorMat);
    corePedestal.position.y = 1.5;
    spaceInteriorGroup.add(corePedestal);
    registerSpaceInteriorBox(ox - 11.5, ox + 11.5, oz - 11.5, oz + 11.5, wallHeight);

    spaceCoreMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.2, 22, 16),
        new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            emissive: 0x0088aa,
            transparent: true,
            opacity: 0.72,
            roughness: 0.2
        })
    );
    spaceCoreMesh.position.y = 12;
    spaceInteriorGroup.add(spaceCoreMesh);

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.35, 10, 32), accentAmber);
    coreRing.position.y = 11;
    coreRing.rotation.x = Math.PI / 2;
    spaceInteriorGroup.add(coreRing);

    const foyerSign = createStationSign('AIRLOCK EXIT', 'PRESS [R] TO RETURN TO EXTERIOR DECK', '#00ffff');
    foyerSign.position.set(0, 6.5, 62);
    foyerSign.rotation.y = Math.PI;
    spaceInteriorGroup.add(foyerSign);

    const bridgeSign = createStationSign('COMMAND BRIDGE', 'WARP PORTAL // NORTH SECTOR', '#ffaa00');
    bridgeSign.position.set(0, 7.5, -62);
    spaceInteriorGroup.add(bridgeSign);

    const westSign = createStationSign('WEST HABITATION WING', 'WARP PORTAL // WEST SECTOR', '#20c20e');
    westSign.position.set(-72, 6.5, 0);
    westSign.rotation.y = Math.PI / 2;
    spaceInteriorGroup.add(westSign);

    const eastSign = createStationSign('EAST ENGINEERING WING', 'WARP PORTAL // EAST SECTOR', '#00ffff');
    eastSign.position.set(72, 6.5, 0);
    eastSign.rotation.y = -Math.PI / 2;
    spaceInteriorGroup.add(eastSign);

    const coreLight = new THREE.PointLight(0x00ffff, 2.2, 140);
    coreLight.position.set(0, 16, 0);
    spaceInteriorGroup.add(coreLight);

    spaceStationState.interactables.push({
        id: 'tardis_exit',
        pos: SPACE_INTERIOR_EXIT_POS.clone(),
        radius: 6.5,
        label: '[R] EXIT TARDIS INTERIOR TO ALPHA-9 DECK',
        action: () => exitTardisInterior()
    });

    Object.values(SPACE_SUB_WORLDS).forEach(cfg => {
        createWarpPadVisual(cfg.portalPos, cfg.accentColor, cfg.id);
        spaceStationState.interactables.push({
            id: `warp_${cfg.id}`,
            pos: cfg.portalPos.clone(),
            radius: cfg.portalRadius,
            label: cfg.portalLabel,
            action: () => enterSubWorld(cfg.id)
        });
    });

    scene.add(spaceInteriorGroup);
}

function buildSubWorld(worldId) {
    if (subWorldBuilt[worldId]) return;
    const cfg = SPACE_SUB_WORLDS[worldId];
    if (!cfg) return;

    subWorldBuilt[worldId] = true;
    subWorldColliders[worldId] = [];
    subWorldSpinners[worldId] = [];

    const grp = new THREE.Group();
    grp.position.copy(cfg.origin);

    const ox = cfg.origin.x;
    const oz = cfg.origin.z;

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x101a24, roughness: 0.6, metalness: 0.4 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c2b3a, roughness: 0.5, metalness: 0.5 });
    const accentMat = new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.accentColor,
        emissiveIntensity: 0.25,
        roughness: 0.35
    });

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(200, 3, 200), floorMat);
    floorMesh.position.set(0, -1.5, 0);
    floorMesh.receiveShadow = true;
    grp.add(floorMesh);
    buildableMeshes.push(floorMesh);

    const grid = new THREE.GridHelper(190, 38, cfg.accentColor, 0x10222e);
    grid.position.y = 0.04;
    grp.add(grid);

    const addSeg = buildPerimeterWalls(
        grp,
        cfg.origin,
        96,
        24,
        4,
        wallMat,
        (minX, maxX, minZ, maxZ, h) => registerSubWorldBox(worldId, minX, maxX, minZ, maxZ, h, cfg.floorY),
        worldId === 'east_wing'
    );

    if (worldId === 'bridge') {
        addSeg(-38, -22, 34, 3);
        addSeg(38, -22, 34, 3);

        const holoRing = new THREE.Mesh(new THREE.TorusGeometry(12, 0.45, 12, 36), accentMat);
        holoRing.position.set(0, 12, -28);
        grp.add(holoRing);
        subWorldSpinners[worldId].push({ mesh: holoRing, axis: 'y', speed: 0.9 });

        const consoleDesk = new THREE.Mesh(new THREE.BoxGeometry(16, 3.5, 5), wallMat);
        consoleDesk.position.set(0, 1.75, -18);
        grp.add(consoleDesk);
        registerSubWorldBox(worldId, ox - 8, ox + 8, oz - 20.5, oz - 15.5, 24, cfg.floorY);
    } else if (worldId === 'west_wing') {
        const podGlassMat = new THREE.MeshStandardMaterial({
            color: cfg.accentColor,
            emissive: cfg.accentColor,
            emissiveIntensity: 0.22,
            transparent: true,
            opacity: 0.34,
            roughness: 0.2
        });
        const alienSkinMat = new THREE.MeshStandardMaterial({
            color: 0x66ff99,
            emissive: 0x124d24,
            roughness: 0.45
        });
        const alienEyeMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
        const podCapMat = new THREE.MeshStandardMaterial({
            color: 0x15241c,
            metalness: 0.6,
            roughness: 0.4
        });

        [-32, 0, 32].forEach((zOff, idx) => {
            const podX = -28;
            const pod = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 11, 16), podGlassMat);
            pod.position.set(podX, 5.5, zOff);
            grp.add(pod);

            const topCap = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.7, 0.7, 16), podCapMat);
            topCap.position.set(podX, 11.1, zOff);
            grp.add(topCap);

            const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.7, 0.7, 16), podCapMat);
            bottomCap.position.set(podX, 0.35, zOff);
            grp.add(bottomCap);

            const alienRig = new THREE.Group();
            alienRig.position.set(podX, 1.2, zOff);
            alienRig.rotation.y = Math.PI / 2;

            const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.7, 0.7), alienSkinMat);
            torso.position.y = 2.4;
            alienRig.add(torso);

            const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), alienSkinMat);
            head.scale.set(1.15, 0.95, 1.0);
            head.position.y = 3.95;
            alienRig.add(head);

            const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), alienEyeMat);
            leftEye.position.set(-0.34, 4.0, 0.78);
            leftEye.rotation.z = -0.18;
            alienRig.add(leftEye);

            const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), alienEyeMat);
            rightEye.position.set(0.34, 4.0, 0.78);
            rightEye.rotation.z = 0.18;
            alienRig.add(rightEye);

            const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.28), alienSkinMat);
            leftArm.position.set(-0.78, 2.35, 0.15);
            leftArm.rotation.x = -0.25;
            alienRig.add(leftArm);

            const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.28), alienSkinMat);
            rightArm.position.set(0.78, 2.35, 0.15);
            rightArm.rotation.x = -0.25;
            alienRig.add(rightArm);

            const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.4, 0.38), alienSkinMat);
            leftLeg.position.set(-0.3, 0.75, 0);
            alienRig.add(leftLeg);

            const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.4, 0.38), alienSkinMat);
            rightLeg.position.set(0.3, 0.75, 0);
            alienRig.add(rightLeg);

            grp.add(alienRig);
            westWingAliens.push({
                rig: alienRig,
                head,
                baseY: 1.2,
                phase: idx * 1.7
            });

            registerSubWorldBox(worldId, ox + podX - 4.5, ox + podX + 4.5, oz + zOff - 4.5, oz + zOff + 4.5, 24, cfg.floorY);
        });

        addSeg(18, 22, 4, 36);
        addSeg(18, -22, 4, 36);
    } else if (worldId === 'east_wing') {
        [-26, 26].forEach(xOff => {
            const turbine = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.9, 12, 32), accentMat);
            turbine.position.set(xOff, 10, -10);
            grp.add(turbine);
            subWorldSpinners[worldId].push({ mesh: turbine, axis: 'z', speed: xOff < 0 ? 1.5 : -1.5 });

            const pillar = new THREE.Mesh(new THREE.BoxGeometry(7, 16, 7), wallMat);
            pillar.position.set(xOff, 8, -10);
            grp.add(pillar);
            registerSubWorldBox(worldId, ox + xOff - 3.5, ox + xOff + 3.5, oz - 13.5, oz - 6.5, 24, cfg.floorY);
        });

        buildEastWingBlastDoor(grp, cfg, wallMat, accentMat);
    }

    const banner = createStationSign(cfg.name, cfg.subtitle, `#${cfg.accentColor.toString(16).padStart(6, '0')}`);
    banner.scale.set(1.5, 1.5, 1);
    banner.position.set(0, 8.5, -52);
    grp.add(banner);
    grp.userData.banner = banner;

    const light = new THREE.PointLight(cfg.accentColor, 2.0, 140);
    light.position.set(0, 18, 0);
    grp.add(light);

    const returnLocalPos = cfg.spawnOffset.clone().add(new THREE.Vector3(0, 0, 10));
    const returnWorldPos = cfg.origin.clone().add(returnLocalPos);

    const returnPad = new THREE.Mesh(
        new THREE.CylinderGeometry(3.6, 4.0, 0.4, 24),
        accentMat
    );
    returnPad.position.set(returnLocalPos.x, 0.2, returnLocalPos.z);
    grp.add(returnPad);

    spaceStationState.interactables.push({
        id: `return_${worldId}`,
        pos: returnWorldPos,
        radius: 6.5,
        label: `[R] RETURN TO TARDIS HUB FROM ${cfg.name}`,
        action: () => exitSubWorld(worldId)
    });

    scene.add(grp);
    subWorldGroups[worldId] = grp;
}

function enterSubWorld(worldId) {
    const cfg = SPACE_SUB_WORLDS[worldId];
    if (!cfg || !soldierGroup) return;

    buildSubWorld(worldId);
    if (subWorldGroups[worldId] && subWorldGroups[worldId].userData.banner) {
        subWorldGroups[worldId].userData.banner.visible = false;
    }

    eastWingDoorState.jetActive = false;
    spaceInteriorActive = true;
    spaceStationState.activeSubWorld = worldId;
    spaceStationState.currentZone = worldId.toUpperCase();

    scene.background = new THREE.Color(cfg.skyColor);
    scene.fog = new THREE.FogExp2(cfg.skyColor, 0.002);

    soldierGroup.position.set(
        cfg.origin.x + cfg.spawnOffset.x,
        cfg.floorY,
        cfg.origin.z + cfg.spawnOffset.z
    );
    yaw = 0;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, yaw, 0);

    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    showEntryBanner(cfg.name, cfg.subtitle, `#${cfg.accentColor.toString(16).padStart(6, '0')}`, 'rgba(5, 16, 26, 0.95)');
}

function exitSubWorld(worldId) {
    const cfg = SPACE_SUB_WORLDS[worldId] || SPACE_SUB_WORLDS.bridge;
    if (!soldierGroup) return;

    eastWingDoorState.jetActive = false;
    spaceStationState.activeSubWorld = null;
    spaceInteriorActive = true;
    spaceStationState.currentZone = 'TARDIS_FOYER';

    scene.background = new THREE.Color(0x010308);
    scene.fog = new THREE.FogExp2(0x010308, 0.00045);

    soldierGroup.position.set(cfg.returnPos.x, SPACE_INTERIOR_FLOOR_Y, cfg.returnPos.z);
    yaw = cfg.returnYaw;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, yaw, 0);

    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    showEntryBanner('RETURNED TO TARDIS HUB', 'THREE BANNER WARP PORTALS READY', '#00ffff', 'rgba(0, 20, 32, 0.95)');
}

function enterTardisInterior() {
    if (currentMap !== 'space') return;

    if (controlMode === 'jet' || controlMode === 'heli') {
        const aircraft = controlMode === 'jet' ? singleJet : singleHeli;
        if (aircraft && typeof parkAircraftOnGround === 'function') {
            parkAircraftOnGround(aircraft, SPACE_AIRLOCK_POS.x - 18, SPACE_AIRLOCK_POS.z + 14);
        }
        if (soldierGroup) {
            soldierGroup.visible = true;
            controlMode = 'soldier';
            if (typeof attachCameraToRig === 'function') {
                attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
            }
        }
    }

    if (controlMode !== 'soldier' || !soldierGroup) {
        showEntryBanner(
            'ON-FOOT AIRLOCK REQUIRED',
            'EXIT VEHICLE & WALK INTO THE TARDIS AIRLOCK TO ENTER',
            '#ffaa00',
            'rgba(28, 16, 0, 0.94)'
        );
        return;
    }

    buildTardisPocketInterior();
    eastWingDoorState.jetActive = false;
    spaceInteriorActive = true;
    spaceStationState.activeSubWorld = null;
    spaceStationState.currentZone = 'TARDIS_FOYER';

    soldierGroup.position.set(
        SPACE_INTERIOR_ORIGIN.x,
        SPACE_INTERIOR_FLOOR_Y,
        SPACE_INTERIOR_ORIGIN.z + 44
    );
    yaw = 0;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, yaw, 0);

    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    showEntryBanner(
        'ENTERED TARDIS STATION INTERIOR',
        'LARGER ON THE INSIDE // THREE BANNER WARP WORLDS AHEAD',
        '#00ffff',
        'rgba(0, 20, 32, 0.95)'
    );
}

function exitTardisInterior() {
    if (!spaceInteriorActive || controlMode !== 'soldier') return;
    eastWingDoorState.jetActive = false;
    spaceInteriorActive = false;
    spaceStationState.activeSubWorld = null;
    spaceStationState.currentZone = 'EXTERIOR_DECK';

    soldierGroup.position.set(
        SPACE_AIRLOCK_POS.x,
        SPACE_DECK_Y,
        SPACE_AIRLOCK_POS.z + 7.5
    );
    yaw = Math.PI;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, yaw, 0);

    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    showEntryBanner(
        'EXITED TO ALPHA-9 DECK',
        'RETURNED TO EXTERIOR STATION PLATFORM',
        '#20c20e',
        'rgba(4, 22, 8, 0.94)'
    );
}

function teleportToThreePortalsTest() {
    if (typeof buildSpaceStation === 'function') {
        buildSpaceStation();
    }
    buildTardisPocketInterior();

    currentMap = 'space';
    if (typeof spaceStarfield !== 'undefined' && spaceStarfield) {
        spaceStarfield.visible = true;
    }

    if (typeof switchControlMode === 'function' && controlMode !== 'soldier' && soldierGroup) {
        switchControlMode('soldier');
    } else if (soldierGroup) {
        soldierGroup.visible = true;
        controlMode = 'soldier';
        if (typeof attachCameraToRig === 'function') {
            attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
        }
    }

    eastWingDoorState.jetActive = false;
    spaceInteriorActive = true;
    spaceStationState.activeSubWorld = null;
    spaceStationState.currentZone = 'TARDIS_FOYER';

    scene.background = new THREE.Color(0x010308);
    scene.fog = new THREE.FogExp2(0x010308, 0.00045);

    if (soldierGroup) {
        soldierGroup.position.set(
            SPACE_INTERIOR_ORIGIN.x,
            SPACE_INTERIOR_FLOOR_Y,
            SPACE_INTERIOR_ORIGIN.z + 22
        );
        yaw = 0;
        soldierGroup.rotation.order = 'YXZ';
        soldierGroup.rotation.set(0, yaw, 0);
    }

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'TEST TELEPORT: TARDIS HUB',
            'WALK TO ANY OF THE 3 PORTALS (N / W / E) & PRESS [R]',
            '#00ffff',
            'rgba(0, 20, 32, 0.95)'
        );
    }
}

const _baseBuildSpaceStation = buildSpaceStation;
buildSpaceStation = function () {
    _baseBuildSpaceStation();
    buildSpaceAirlockPortal();
};
