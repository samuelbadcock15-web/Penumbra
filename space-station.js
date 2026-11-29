// =========================================================================
// EXTERIOR AIRLOCK PORTAL, ALIEN AFTERMATH, TARDIS HUB & SUB-WORLDS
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
    portalGroup.lookAt(0, localY, 0);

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

function createWarpPadVisual(worldPos, colorHex, centerTarget = null) {
    const grp = new THREE.Group();
    grp.position.set(worldPos.x, SPACE_INTERIOR_FLOOR_Y, worldPos.z);

    const target = centerTarget || new THREE.Vector3(
        SPACE_INTERIOR_ORIGIN.x,
        SPACE_INTERIOR_FLOOR_Y,
        SPACE_INTERIOR_ORIGIN.z
    );
    grp.lookAt(target.x, SPACE_INTERIOR_FLOOR_Y, target.z);

    const bulkheadMat = new THREE.MeshStandardMaterial({ color: 0x1d2a36, metalness: 0.75, roughness: 0.35 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x2b3c4d, metalness: 0.8, roughness: 0.3 });
    const scorchMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.95, metalness: 0.1 });
    const bloodMat = new THREE.MeshStandardMaterial({ color: 0x5c060c, roughness: 0.45, metalness: 0.1 });

    const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 9.5), bulkheadMat);
    deckPlate.position.y = 0.18;
    grp.add(deckPlate);

    [-4.3, 4.3].forEach(xOff => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(1.3, 8.2, 2.6), bulkheadMat);
        wall.position.set(xOff, 4.1, 0);
        wall.castShadow = true;
        grp.add(wall);

        for (let r = 1.6; r <= 6.8; r += 1.7) {
            const rib = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.35, 2.9), ribMat);
            rib.position.set(xOff, r, 0);
            grp.add(rib);
        }
    });

    const header = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.5, 2.8), bulkheadMat);
    header.position.set(0, 8.3, 0);
    grp.add(header);

    const conduit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 9.8, 10),
        new THREE.MeshStandardMaterial({ color: 0x3a4d5c, metalness: 0.75, roughness: 0.3 })
    );
    conduit.rotation.z = Math.PI / 2;
    conduit.position.set(0, 7.3, 1.45);
    grp.add(conduit);

    const scorch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.4, 0.12), scorchMat);
    scorch.position.set(3.5, 3.6, 1.32);
    scorch.rotation.z = -0.22;
    grp.add(scorch);

    const smear = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.8, 0.1), bloodMat);
    smear.position.set(-3.55, 3.8, 1.33);
    smear.rotation.z = 0.12;
    grp.add(smear);

    const gatePivot = new THREE.Group();
    gatePivot.position.set(0, 3.8, 0);
    grp.add(gatePivot);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.5, 0.18, 10, 28),
        new THREE.MeshBasicMaterial({ color: colorHex })
    );
    gatePivot.add(ring);

    const vortex = new THREE.Mesh(
        new THREE.CircleGeometry(2.25, 24),
        new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide
        })
    );
    gatePivot.add(vortex);

    scene.add(grp);
    tardisPortalBeacons.push(ring);
}

function addFloorBloodPool(parentGroup, x, z, radiusX = 2.6, radiusZ = 1.9) {
    const bloodMat = new THREE.MeshStandardMaterial({
        color: 0x59050a,
        roughness: 0.3,
        metalness: 0.15
    });
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 16), bloodMat);
    pool.scale.set(radiusX, 1, radiusZ);
    pool.position.set(x, 0.05, z);
    parentGroup.add(pool);
}

function addWallBloodStreaks(parentGroup, x, z, rotY = 0, count = 4) {
    const bloodMat = new THREE.MeshStandardMaterial({
        color: 0x66060c,
        roughness: 0.35,
        metalness: 0.1
    });
    const streakGroup = new THREE.Group();
    streakGroup.position.set(x, 0, z);
    streakGroup.rotation.y = rotY;

    for (let i = 0; i < count; i++) {
        const h = 2.2 + ((i * 1.15) % 3.6);
        const w = 0.24 + (i % 2) * 0.14;
        const streak = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), bloodMat);
        streak.position.set((i - (count - 1) / 2) * 0.65, h / 2 + 0.3, 0.05);
        streak.rotation.z = ((i % 3) - 1) * 0.14;
        streakGroup.add(streak);
    }

    parentGroup.add(streakGroup);
}

function buildFallenSoldierBody(parentGroup, x, z, rotY = 0.5) {
    const bodyGrp = new THREE.Group();
    bodyGrp.position.set(x, 0.15, z);
    bodyGrp.rotation.y = rotY;
    bodyGrp.rotation.x = Math.PI / 2;

    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1b2d23, roughness: 0.75 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9926b, roughness: 0.65 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.45, 0.6), suitMat);
    torso.position.y = 1.2;
    bodyGrp.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), skinMat);
    head.position.y = 2.3;
    bodyGrp.add(head);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.25, 0.4), suitMat);
    legL.position.set(-0.26, 0.15, 0);
    bodyGrp.add(legL);

    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.25, 0.4), suitMat);
    legR.position.set(0.26, 0.15, 0);
    bodyGrp.add(legR);

    addFloorBloodPool(parentGroup, x, z, 2.8, 2.2);
    parentGroup.add(bodyGrp);
}

function buildWoundedLeglessSoldier(parentGroup, localX, localZ) {
    woundedSoldierGroup = new THREE.Group();
    woundedSoldierGroup.position.set(localX, 0.08, localZ);
    woundedSoldierGroup.rotation.y = -0.6;

    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1f3629, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 });
    const stumpMat = new THREE.MeshStandardMaterial({ color: 0x59050a, roughness: 0.35 });

    const lowerTorso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.55, 0.62), suitMat);
    lowerTorso.position.set(0, 0.35, 0);
    woundedSoldierGroup.add(lowerTorso);

    const stump = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.58), stumpMat);
    stump.position.set(0, 0.06, 0);
    woundedSoldierGroup.add(stump);

    woundedSoldierTorso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 0.62), suitMat);
    woundedSoldierTorso.position.set(0, 1.2, 0.08);
    woundedSoldierTorso.rotation.x = 0.25;
    woundedSoldierGroup.add(woundedSoldierTorso);

    woundedSoldierHead = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), skinMat);
    woundedSoldierHead.position.set(0, 2.15, 0.22);
    woundedSoldierGroup.add(woundedSoldierHead);

    addFloorBloodPool(parentGroup, localX, localZ, 3.4, 2.6);
    parentGroup.add(woundedSoldierGroup);
}

function triggerWoundedSoldierDeath() {
    if (!woundedSoldierAlive) return;
    woundedSoldierAlive = false;

    if (woundedSoldierGroup) {
        woundedSoldierGroup.rotation.x = Math.PI / 2 - 0.12;
        woundedSoldierGroup.position.y = 0.45;
    }
    if (woundedSoldierHead) {
        woundedSoldierHead.rotation.x = 0.35;
    }
}

function checkWoundedSoldierDialogue() {
    if (!woundedSoldierAlive) {
        setDialogueNode(
            'FALLEN SOLDIER',
            'He is motionless. His legs were torn away in the alien ambush.',
            [{ label: 'STEP BACK', action: closeDialogue }]
        );
        return;
    }

    woundedSoldierTriggered = true;
    setDialogueNode(
        'WOUNDED SOLDIER',
        'we were attacked by, by, a...argghhh',
        [
            {
                label: 'HOLD ON — STAY WITH ME!',
                action: () => {
                    triggerWoundedSoldierDeath();
                    closeDialogue();
                }
            }
        ]
    );
}

function buildAlienStasisPod(parentGroup, x, y, z, podIndex = 0) {
    const podGrp = new THREE.Group();
    podGrp.position.set(x, y, z);

    const capMat = new THREE.MeshStandardMaterial({
        color: 0x1b2832,
        metalness: 0.75,
        roughness: 0.35
    });
    const fluidMat = new THREE.MeshStandardMaterial({
        color: 0x9eff24,
        emissive: 0x3b6608,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.36,
        roughness: 0.15,
        metalness: 0.05,
        depthWrite: false
    });
    const alienMat = new THREE.MeshStandardMaterial({
        color: 0x141a18,
        roughness: 0.5,
        metalness: 0.25
    });
    const alienAccentMat = new THREE.MeshStandardMaterial({
        color: 0x2d3b22,
        emissive: 0x142408,
        roughness: 0.45
    });

    const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.9, 1.1, 20), capMat);
    bottomCap.position.y = -4.95;
    bottomCap.castShadow = true;
    podGrp.add(bottomCap);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.7, 1.1, 20), capMat);
    topCap.position.y = 4.95;
    topCap.castShadow = true;
    podGrp.add(topCap);

    const tankGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 8.8, 24, 1, false), fluidMat);
    tankGlass.position.y = 0;
    podGrp.add(tankGlass);

    const specimenGrp = new THREE.Group();
    specimenGrp.position.y = Math.sin(podIndex * 1.7) * 0.35;
    specimenGrp.rotation.y = podIndex * 0.9;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.42, 3.1, 10), alienMat);
    torso.position.y = 0.2;
    specimenGrp.add(torso);

    const elongatedHead = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.2, 10), alienMat);
    elongatedHead.position.set(0, 2.55, 0.25);
    elongatedHead.rotation.x = 0.28;
    specimenGrp.add(elongatedHead);

    [-0.45, 0.05, 0.55].forEach(ry => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.09, 6, 14), alienAccentMat);
        rib.position.y = ry;
        rib.rotation.x = Math.PI / 2;
        specimenGrp.add(rib);
    });

    [-1, 1].forEach(side => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 1.9, 8), alienMat);
        arm.position.set(side * 0.95, 0.55, 0.25);
        arm.rotation.z = side * -0.55;
        arm.rotation.x = -0.35;
        specimenGrp.add(arm);

        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.11, 2.1, 8), alienMat);
        leg.position.set(side * 0.65, -1.65, 0.15);
        leg.rotation.z = side * 0.25;
        specimenGrp.add(leg);
    });

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.6, 8), alienAccentMat);
    tail.position.set(0, -1.5, -0.75);
    tail.rotation.x = -2.45;
    specimenGrp.add(tail);

    podGrp.add(specimenGrp);
    parentGroup.add(podGrp);
}

function buildPerimeterWalls(parentGroup, origin, halfSpan, wallHeight, wallThick, wallMat, registerBoxFn) {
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
    addSeg(halfSpan, 0, wallThick, halfSpan * 2 + wallThick);
    return addSeg;
}

function buildTardisPocketInterior() {
    if (spaceInteriorBuilt) return;
    spaceInteriorBuilt = true;
    spaceInteriorColliders = [];
    spaceStationState.interactables = [];
    flickeringSpaceLights = [];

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

    addWallBloodStreaks(spaceInteriorGroup, -42, 33.9, 0, 5);
    addWallBloodStreaks(spaceInteriorGroup, 44, -33.9, 0, 4);
    addWallBloodStreaks(spaceInteriorGroup, -35.9, 0, Math.PI / 2, 5);
    addWallBloodStreaks(spaceInteriorGroup, 35.9, -4, -Math.PI / 2, 4);

    buildFallenSoldierBody(spaceInteriorGroup, -24, 24, 0.8);
    buildFallenSoldierBody(spaceInteriorGroup, 28, -22, -1.1);
    buildFallenSoldierBody(spaceInteriorGroup, -54, -12, 2.1);

    buildWoundedLeglessSoldier(spaceInteriorGroup, 18, 24);
    spaceStationState.interactables.push({
        id: 'wounded_soldier_check',
        pos: WOUNDED_SOLDIER_POS.clone(),
        radius: 6.5,
        label: '[R] CHECK ON WOUNDED SOLDIER',
        action: () => checkWoundedSoldierDialogue()
    });

    const corePedestal = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 3, 24), floorMat);
    corePedestal.position.y = 1.5;
    spaceInteriorGroup.add(corePedestal);
    registerSpaceInteriorBox(ox - 12.2, ox + 12.2, oz - 12.2, oz + 12.2, wallHeight);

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

    const bridgeSign = createStationSign('COMMAND BRIDGE', 'WARP HATCH // NORTH SECTOR', '#ffaa00');
    bridgeSign.position.set(0, 9.8, -52);
    spaceInteriorGroup.add(bridgeSign);

    const westSign = createStationSign('WEST HABITATION WING', 'WARP HATCH // WEST SECTOR', '#20c20e');
    westSign.position.set(-58, 9.8, 0);
    westSign.rotation.y = Math.PI / 2;
    spaceInteriorGroup.add(westSign);

    const eastSign = createStationSign('EAST ENGINEERING WING', 'WARP HATCH // EAST SECTOR', '#00ffff');
    eastSign.position.set(58, 9.8, 0);
    eastSign.rotation.y = -Math.PI / 2;
    spaceInteriorGroup.add(eastSign);

    const flickerSpecs = [
        { x: -32, y: 15, z: -48, color: 0xff3b30, baseIntensity: 2.6, speed: 17.5 },
        { x: 34, y: 15, z: -46, color: 0x00ffff, baseIntensity: 2.2, speed: 23.0 },
        { x: -24, y: 14, z: 24, color: 0xff2222, baseIntensity: 2.4, speed: 13.5 }
    ];
    flickerSpecs.forEach((spec, idx) => {
        const ptLight = new THREE.PointLight(spec.color, spec.baseIntensity, 85);
        ptLight.position.set(spec.x, spec.y, spec.z);
        spaceInteriorGroup.add(ptLight);
        flickeringSpaceLights.push({
            light: ptLight,
            baseIntensity: spec.baseIntensity,
            speed: spec.speed,
            phase: idx * 2.1
        });
    });

    const coreLight = new THREE.PointLight(0x00ffff, 2.0, 140);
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
        createWarpPadVisual(cfg.portalPos, cfg.accentColor, SPACE_INTERIOR_ORIGIN);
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

function getSubWorldBannerPlacement(worldId) {
    if (worldId === 'west_wing') {
        return { x: -48, y: 8.5, z: 0, rotY: Math.PI / 2 };
    }
    if (worldId === 'east_wing') {
        return { x: 48, y: 8.5, z: 0, rotY: -Math.PI / 2 };
    }
    return { x: 0, y: 8.5, z: -48, rotY: 0 };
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
        (minX, maxX, minZ, maxZ, h) => registerSubWorldBox(worldId, minX, maxX, minZ, maxZ, h, cfg.floorY)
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

        addWallBloodStreaks(grp, -20, -20.4, 0, 4);
        buildFallenSoldierBody(grp, -14, -12, 1.2);
    } else if (worldId === 'west_wing') {
        [-32, 0, 32].forEach((zOff, idx) => {
            buildAlienStasisPod(grp, -28, 5.5, zOff, idx);
            registerSubWorldBox(worldId, ox - 32.5, ox - 23.5, oz + zOff - 4.5, oz + zOff + 4.5, 24, cfg.floorY);
        });
        addSeg(18, 22, 4, 36);
        addSeg(18, -22, 4, 36);

        addWallBloodStreaks(grp, -23.4, 0, -Math.PI / 2, 5);
        buildFallenSoldierBody(grp, -18, 6, 0.4);
        buildFallenSoldierBody(grp, -16, -18, -0.9);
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

        addWallBloodStreaks(grp, 0, -10, 0, 4);
        buildFallenSoldierBody(grp, 10, -4, 2.4);
    }

    const bannerPlacement = getSubWorldBannerPlacement(worldId);
    const banner = createStationSign(cfg.name, cfg.subtitle, `#${cfg.accentColor.toString(16).padStart(6, '0')}`);
    banner.scale.set(1.5, 1.5, 1);
    banner.position.set(bannerPlacement.x, bannerPlacement.y, bannerPlacement.z);
    banner.rotation.y = bannerPlacement.rotY;
    grp.add(banner);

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
    showEntryBanner('RETURNED TO TARDIS HUB', 'THREE SPACECRAFT WARP HATCHES READY', '#00ffff', 'rgba(0, 20, 32, 0.95)');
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
        'BREACH DETECTED — ALIEN AFTERMATH',
        'CHECK WOUNDED SOLDIER [R] // THREE SPACECRAFT HATCHES AHEAD',
        '#ff3b30',
        'rgba(28, 4, 8, 0.95)'
    );
}

function exitTardisInterior() {
    if (!spaceInteriorActive || controlMode !== 'soldier') return;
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

const _baseBuildSpaceStation = buildSpaceStation;
buildSpaceStation = function () {
    _baseBuildSpaceStation();
    buildSpaceAirlockPortal();
};
