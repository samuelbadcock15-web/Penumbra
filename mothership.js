// =========================================================================
// MASSIVE BLACKED-OUT ALIEN MOTHERSHIP & INTERIOR BAY BUILDERS
// =========================================================================

function getMothershipGroundHeightAt(x, z, currentY = 0) {
    if (mothershipInteriorActive) {
        return MOTHERSHIP_INTERIOR_FLOOR_Y;
    }

    const dx = Math.abs(x - MOTHERSHIP_CENTER.x);
    const dz = Math.abs(z - MOTHERSHIP_CENTER.z);

    // Massive dorsal flight/landing deck across the stealth hull
    if (dx <= 260 && dz <= 360 && currentY >= MOTHERSHIP_DECK_Y - 25) {
        return MOTHERSHIP_DECK_Y;
    }
    return MOTHERSHIP_DECK_Y - 24;
}

function buildStealthMothership() {
    if (mothershipBuilt) return;
    mothershipBuilt = true;
    mothershipColliders = [];

    mothershipGroup = new THREE.Group();
    mothershipGroup.position.copy(MOTHERSHIP_CENTER);

    // Stealth blacked-out hull materials with green lighting accents
    const stealthHullMat = new THREE.MeshStandardMaterial({
        color: 0x06080c,
        roughness: 0.88,
        metalness: 0.25
    });
    const stealthRidgeMat = new THREE.MeshStandardMaterial({
        color: 0x0b0e14,
        roughness: 0.82,
        metalness: 0.35
    });
    const faintTrimMat = new THREE.MeshBasicMaterial({
        color: 0x1b2636
    });
    const greenLightMat = new THREE.MeshBasicMaterial({
        color: 0x00ff66
    });
    const airlockGlowMat = new THREE.MeshBasicMaterial({
        color: 0x00ffff
    });

    const deckLocalY = MOTHERSHIP_DECK_Y - MOTHERSHIP_CENTER.y;

    // Main massive stealth hull slab (520m wide x 28m thick x 720m long)
    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(520, 28, 720), stealthHullMat);
    mainHull.position.set(0, deckLocalY - 14, 0);
    mainHull.receiveShadow = true;
    mothershipGroup.add(mainHull);
    buildableMeshes.push(mainHull);

    // Swept dark outer wing/arm nacelles
    [-330, 330].forEach(wx => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(160, 16, 480), stealthRidgeMat);
        wing.position.set(wx, deckLocalY - 12, -40);
        mothershipGroup.add(wing);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(80, 10, 90), stealthHullMat);
        strut.position.set(wx * 0.72, deckLocalY - 10, -40);
        mothershipGroup.add(strut);

        const wingStrip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 460), greenLightMat);
        wingStrip.position.set(wx, deckLocalY - 3, -40);
        mothershipGroup.add(wingStrip);

        const worldWingX = MOTHERSHIP_CENTER.x + wx;
        const worldWingZ = MOTHERSHIP_CENTER.z - 40;
        registerMothershipExteriorBox(
            worldWingX - 82,
            worldWingX + 82,
            worldWingZ - 242,
            worldWingZ + 242,
            MOTHERSHIP_DECK_Y - 26,
            MOTHERSHIP_DECK_Y + 12
        );
    });

    // Massive dark dorsal spine & aft citadel towers
    const aftCitadel = new THREE.Mesh(new THREE.BoxGeometry(190, 88, 150), stealthRidgeMat);
    aftCitadel.position.set(0, deckLocalY + 44, -240);
    mothershipGroup.add(aftCitadel);

    const aftGreenLight = new THREE.Mesh(new THREE.SphereGeometry(4.5, 14, 14), greenLightMat);
    aftGreenLight.position.set(0, deckLocalY + 92, -240);
    mothershipGroup.add(aftGreenLight);

    const forwardTower = new THREE.Mesh(new THREE.BoxGeometry(96, 52, 84), stealthRidgeMat);
    forwardTower.position.set(0, deckLocalY + 26, 205);
    mothershipGroup.add(forwardTower);

    const fwdGreenLight = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 14), greenLightMat);
    fwdGreenLight.position.set(0, deckLocalY + 56, 205);
    mothershipGroup.add(fwdGreenLight);

    // Green strip lights along main hull edges
    [-258, 258].forEach(hx => {
        const hullStrip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 700), greenLightMat);
        hullStrip.position.set(hx, deckLocalY + 0.6, 0);
        mothershipGroup.add(hullStrip);
    });

    const greenPointLight = new THREE.PointLight(0x00ff66, 5.0, 420);
    greenPointLight.position.set(0, deckLocalY + 45, 0);
    mothershipGroup.add(greenPointLight);

    // Subtle dark hull seam lines so the silhouette reads faintly up close
    [-190, 0, 190].forEach(lx => {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 660), faintTrimMat);
        seam.position.set(lx, deckLocalY + 0.1, 0);
        mothershipGroup.add(seam);
    });

    // Register main hull & towers in exterior colliders (maxY just below deck surface so landed rigs aren't pushed sideways)
    registerMothershipExteriorBox(
        MOTHERSHIP_CENTER.x - 262,
        MOTHERSHIP_CENTER.x + 262,
        MOTHERSHIP_CENTER.z - 362,
        MOTHERSHIP_CENTER.z + 362,
        MOTHERSHIP_DECK_Y - 30,
        MOTHERSHIP_DECK_Y - 0.5
    );
    registerMothershipExteriorBox(
        MOTHERSHIP_CENTER.x - 96,
        MOTHERSHIP_CENTER.x + 96,
        MOTHERSHIP_CENTER.z - 316,
        MOTHERSHIP_CENTER.z - 164,
        MOTHERSHIP_DECK_Y,
        MOTHERSHIP_DECK_Y + 90
    );
    registerMothershipExteriorBox(
        MOTHERSHIP_CENTER.x - 49,
        MOTHERSHIP_CENTER.x + 49,
        MOTHERSHIP_CENTER.z + 162,
        MOTHERSHIP_CENTER.z + 248,
        MOTHERSHIP_DECK_Y,
        MOTHERSHIP_DECK_Y + 54
    );

    // Mothership Entry Airlock Portal on the dorsal deck
    const airlockLocalX = MOTHERSHIP_AIRLOCK_POS.x - MOTHERSHIP_CENTER.x;
    const airlockLocalY = MOTHERSHIP_AIRLOCK_POS.y - MOTHERSHIP_CENTER.y;
    const airlockLocalZ = MOTHERSHIP_AIRLOCK_POS.z - MOTHERSHIP_CENTER.z;

    const airlockGroup = new THREE.Group();
    airlockGroup.position.set(airlockLocalX, airlockLocalY, airlockLocalZ);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 18), stealthRidgeMat);
    pad.position.y = 0.2;
    airlockGroup.add(pad);

    const leftGate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 10.5, 3.0), stealthRidgeMat);
    leftGate.position.set(-6.5, 5.25, 0);
    airlockGroup.add(leftGate);

    const rightGate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 10.5, 3.0), stealthRidgeMat);
    rightGate.position.set(6.5, 5.25, 0);
    airlockGroup.add(rightGate);

    const topGate = new THREE.Mesh(new THREE.BoxGeometry(15, 1.8, 3.0), stealthRidgeMat);
    topGate.position.set(0, 10.2, 0);
    airlockGroup.add(topGate);

    const portalField = new THREE.Mesh(
        new THREE.PlaneGeometry(11.2, 8.8),
        new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide
        })
    );
    portalField.position.set(0, 4.6, 0);
    airlockGroup.add(portalField);

    const beacon = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.16, 10, 28), airlockGlowMat);
    beacon.position.set(0, 5.0, 1.6);
    airlockGroup.add(beacon);
    mothershipAirlockBeacon = beacon;

    // Obvious glowing docking ring & approach runway strip leading straight into the airlock
    const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(6.5, 0.35, 12, 36),
        airlockGlowMat
    );
    outerRing.position.set(0, 6.2, 2.2);
    airlockGroup.add(outerRing);

    const runwayStrip = new THREE.Mesh(
        new THREE.BoxGeometry(6.0, 0.35, 85),
        airlockGlowMat
    );
    runwayStrip.position.set(0, 0.25, 48);
    airlockGroup.add(runwayStrip);

    const approachLight = new THREE.PointLight(0x00ffff, 4.0, 90);
    approachLight.position.set(0, 14, 18);
    airlockGroup.add(approachLight);

    if (typeof createStationSign === 'function') {
        const sign = createStationSign('MOTHERSHIP // VOID-01', 'PRESS [R] TO BOARD MOTHERSHIP', '#00ffff');
        sign.position.set(0, 13.2, 0);
        airlockGroup.add(sign);
    }

    mothershipGroup.add(airlockGroup);
    scene.add(mothershipGroup);
}

function buildMothershipInterior() {
    if (mothershipInteriorBuilt) return;
    mothershipInteriorBuilt = true;
    mothershipInteriorColliders = [];

    mothershipInteriorGroup = new THREE.Group();
    mothershipInteriorGroup.position.copy(MOTHERSHIP_INTERIOR_ORIGIN);

    const ox = MOTHERSHIP_INTERIOR_ORIGIN.x;
    const oz = MOTHERSHIP_INTERIOR_ORIGIN.z;

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.75, metalness: 0.45 });
    const bulkheadMat = new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.65, metalness: 0.5 });
    const coreGlowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
    const alienPylonMat = new THREE.MeshStandardMaterial({
        color: 0x0e1824,
        emissive: 0x061622,
        roughness: 0.4,
        metalness: 0.6
    });

    // Huge interior hall (260m x 260m)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(260, 4, 260), deckMat);
    floor.position.set(0, -2, 0);
    floor.receiveShadow = true;
    mothershipInteriorGroup.add(floor);
    buildableMeshes.push(floor);

    const grid = new THREE.GridHelper(250, 50, 0x183446, 0x0a151e);
    grid.position.y = 0.05;
    mothershipInteriorGroup.add(grid);

    const halfSpan = 126;
    const wallH = 38;
    const wallT = 5;

    const addInteriorWall = (lx, lz, w, d) => {
        const wMesh = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), bulkheadMat);
        wMesh.position.set(lx, wallH / 2, lz);
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;
        mothershipInteriorGroup.add(wMesh);
        registerMothershipInteriorBox(
            ox + lx - w / 2,
            ox + lx + w / 2,
            oz + lz - d / 2,
            oz + lz + d / 2,
            wallH
        );
    };

    addInteriorWall(0, -halfSpan, halfSpan * 2 + wallT, wallT);
    addInteriorWall(0, halfSpan, halfSpan * 2 + wallT, wallT);
    addInteriorWall(-halfSpan, 0, wallT, halfSpan * 2 + wallT);
    addInteriorWall(halfSpan, 0, wallT, halfSpan * 2 + wallT);

    // Interior divider pillars creating lanes toward the central alien core
    [-56, 56].forEach(px => {
        [-25, 45].forEach(pz => {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(16, 26, 16), alienPylonMat);
            pillar.position.set(px, 13, pz);
            pillar.castShadow = true;
            mothershipInteriorGroup.add(pillar);
            registerMothershipInteriorBox(
                ox + px - 8,
                ox + px + 8,
                oz + pz - 8,
                oz + pz + 8,
                wallH
            );
        });
    });

    // Central Mothership Reactor / Warp Core at (0, floorY, -55)
    const coreBase = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 4, 24), bulkheadMat);
    coreBase.position.set(0, 2, -55);
    mothershipInteriorGroup.add(coreBase);
    registerMothershipInteriorBox(ox - 14.5, ox + 14.5, oz - 55 - 14.5, oz - 55 + 14.5, wallH);

    const coreColumn = new THREE.Mesh(
        new THREE.CylinderGeometry(4.5, 4.5, 30, 18),
        new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            emissive: 0x007799,
            transparent: true,
            opacity: 0.7,
            roughness: 0.2
        })
    );
    coreColumn.position.set(0, 17, -55);
    mothershipInteriorGroup.add(coreColumn);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(10, 0.45, 12, 36), coreGlowMat);
    ring.position.set(0, 16, -55);
    ring.rotation.x = Math.PI / 2;
    mothershipInteriorGroup.add(ring);
    mothershipCoreRing = ring;

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 14), coreGlowMat);
    beacon.position.set(0, 8, -55);
    mothershipInteriorGroup.add(beacon);
    mothershipCoreBeacon = beacon;

    if (typeof createStationSign === 'function') {
        const exitSign = createStationSign('MOTHERSHIP AIRLOCK', 'PRESS [R] TO EXIT TO VOID HULL', '#00ffff');
        exitSign.position.set(0, 9, 121);
        exitSign.rotation.y = Math.PI;
        mothershipInteriorGroup.add(exitSign);

        const coreSign = createStationSign('MOTHERSHIP CORE', 'PRESS [R] TO PULSE REACTOR MATRIX', '#00ffff');
        coreSign.scale.set(1.3, 1.3, 1);
        coreSign.position.set(0, 12, -72);
        mothershipInteriorGroup.add(coreSign);
    }

    const coreLight = new THREE.PointLight(0x00ffff, 2.5, 180);
    coreLight.position.set(0, 20, -55);
    mothershipInteriorGroup.add(coreLight);

    mothershipState.interactables = [
        {
            id: 'mothership_exit',
            pos: MOTHERSHIP_INTERIOR_EXIT_POS.clone(),
            radius: 8.0,
            label: '[R] EXIT MOTHERSHIP TO EXTERIOR HULL',
            action: () => exitMothershipInterior()
        },
        {
            id: 'mothership_core',
            pos: new THREE.Vector3(MOTHERSHIP_REACTOR_CORE_POS.x, MOTHERSHIP_INTERIOR_FLOOR_Y, MOTHERSHIP_REACTOR_CORE_POS.z + 16),
            radius: 9.0,
            label: '[R] PULSE MOTHERSHIP REACTOR CORE',
            action: () => pulseMothershipCore()
        }
    ];

    scene.add(mothershipInteriorGroup);
}

function pulseMothershipCore() {
    mothershipState.coreStabilized = !mothershipState.coreStabilized;
    if (mothershipCoreBeacon && mothershipCoreBeacon.material) {
        mothershipCoreBeacon.material.color.setHex(mothershipState.coreStabilized ? 0x20c20e : 0x00ffff);
    }
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            mothershipState.coreStabilized ? 'MOTHERSHIP CORE OVERCHARGED' : 'MOTHERSHIP CORE CYCLING',
            'STEALTH DRIVE HARMONICS SHIFTED',
            mothershipState.coreStabilized ? '#20c20e' : '#00ffff',
            'rgba(2, 16, 24, 0.95)'
        );
    }
}

function enterMothershipInterior() {
    buildStealthMothership();
    buildMothershipInterior();

    if (controlMode === 'jet' || controlMode === 'heli' || controlMode === 'vehicle') {
        const rig = getActiveRigObject();
        if (rig && typeof parkAircraftOnGround === 'function') {
            parkAircraftOnGround(rig, MOTHERSHIP_AIRLOCK_POS.x - 22, MOTHERSHIP_AIRLOCK_POS.z + 18);
        }
        if (soldierGroup) {
            soldierGroup.visible = true;
            controlMode = 'soldier';
            if (typeof attachCameraToRig === 'function') {
                attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
            }
        }
    }

    if (!soldierGroup) return;

    currentMap = 'space';
    if (typeof spaceInteriorActive !== 'undefined') spaceInteriorActive = false;
    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.activeSubWorld = null;
        spaceStationState.currentZone = 'MOTHERSHIP_BAY';
    }

    mothershipInteriorActive = true;
    mothershipState.zone = 'MOTHERSHIP_BAY';

    scene.background = new THREE.Color(0x010205);
    scene.fog = new THREE.FogExp2(0x010205, 0.0008);
    if (typeof spaceStarfield !== 'undefined' && spaceStarfield) {
        spaceStarfield.visible = true;
    }

    soldierGroup.position.set(
        MOTHERSHIP_INTERIOR_ORIGIN.x,
        MOTHERSHIP_INTERIOR_FLOOR_Y,
        MOTHERSHIP_INTERIOR_ORIGIN.z + 104
    );
    yaw = 0;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, yaw, 0);

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'BOARDED STEALTH MOTHERSHIP',
            'WALK FORWARD TO THE REACTOR CORE OR PRESS [R] AT THE AIRLOCK TO EXIT',
            '#00ffff',
            'rgba(2, 16, 24, 0.95)'
        );
    }
}

function exitMothershipInterior() {
    if (!mothershipInteriorActive) return;

    mothershipInteriorActive = false;
    mothershipState.zone = 'EXTERIOR_HULL';
    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.currentZone = 'MOTHERSHIP_HULL';
    }

    scene.background = new THREE.Color(0x010308);
    scene.fog = new THREE.FogExp2(0x010308, 0.00045);

    const rig = getActiveRigObject();
    if (rig) {
        rig.position.set(
            MOTHERSHIP_AIRLOCK_POS.x,
            MOTHERSHIP_DECK_Y + (controlMode === 'jet' || controlMode === 'heli' ? 6 : 0),
            MOTHERSHIP_AIRLOCK_POS.z + 11
        );
        yaw = Math.PI;
        rig.rotation.order = 'YXZ';
        rig.rotation.set(0, yaw, 0);
    }

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'EXITED TO MOTHERSHIP HULL',
            'STEALTH DORSAL DECK // FLY OFF INTO SPACE OR PRESS [R] AT AIRLOCK',
            '#00ffff',
            'rgba(2, 16, 24, 0.95)'
        );
    }
}

const _prevBuildSpaceStationForMothership = typeof buildSpaceStation === 'function' ? buildSpaceStation : null;
if (_prevBuildSpaceStationForMothership) {
    buildSpaceStation = function () {
        _prevBuildSpaceStationForMothership();
        buildStealthMothership();
    };
}
