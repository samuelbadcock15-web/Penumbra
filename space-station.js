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

function buildBlackedOutSpaceCraft() {
    if (derelictShipGroup) return;

    derelictShipGroup = new THREE.Group();
    derelictShipGroup.position.copy(DERELICT_SHIP_POS);

    const voidHullMat = new THREE.MeshStandardMaterial({
        color: 0x050608,
        roughness: 0.85,
        metalness: 0.45
    });
    const darkRibMat = new THREE.MeshStandardMaterial({
        color: 0x0a0d12,
        roughness: 0.75,
        metalness: 0.6
    });
    const faintBeaconMat = new THREE.MeshBasicMaterial({
        color: 0x330808
    });

    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(240, 58, 420), voidHullMat);
    mainHull.position.set(0, 0, 0);
    derelictShipGroup.add(mainHull);

    const bowWedge = new THREE.Mesh(new THREE.ConeGeometry(135, 190, 4), voidHullMat);
    bowWedge.rotation.x = -Math.PI / 2;
    bowWedge.rotation.y = Math.PI / 4;
    bowWedge.scale.set(1, 0.42, 1);
    bowWedge.position.set(0, -2, -295);
    derelictShipGroup.add(bowWedge);

    [-1, 1].forEach(side => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(110, 14, 210), darkRibMat);
        wing.position.set(side * 165, -4, 30);
        wing.rotation.z = side * -0.14;
        derelictShipGroup.add(wing);

        const enginePod = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 140, 16), voidHullMat);
        enginePod.rotation.x = Math.PI / 2;
        enginePod.position.set(side * 195, 4, 155);
        derelictShipGroup.add(enginePod);
    });

    for (let z = -140; z <= 140; z += 70) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(252, 64, 10), darkRibMat);
        rib.position.set(0, 0, z);
        derelictShipGroup.add(rib);
    }

    const marker1 = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 2), faintBeaconMat);
    marker1.position.set(-118, 22, -160);
    derelictShipGroup.add(marker1);

    const marker2 = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 2), faintBeaconMat);
    marker2.position.set(118, 22, -160);
    derelictShipGroup.add(marker2);

    scene.add(derelictShipGroup);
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

function buildEastEngineeringCrewman(parentGroup, localX, localZ) {
    eastCrewmanGroup = new THREE.Group();
    eastCrewmanGroup.position.set(localX, 0.15, localZ);
    eastCrewmanGroup.rotation.y = 0.7;
    eastCrewmanGroup.rotation.x = Math.PI / 2 - 0.15;

    const suitMat = new THREE.MeshStandardMaterial({ color: 0x263845, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.45, 0.6), suitMat);
    torso.position.y = 1.2;
    eastCrewmanGroup.add(torso);

    eastCrewmanHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), skinMat);
    eastCrewmanHead.position.y = 2.3;
    eastCrewmanGroup.add(eastCrewmanHead);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.25, 0.4), suitMat);
    legL.position.set(-0.26, 0.15, 0);
    eastCrewmanGroup.add(legL);

    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.25, 0.4), suitMat);
    legR.position.set(0.26, 0.15, 0);
    eastCrewmanGroup.add(legR);

    addFloorBloodPool(parentGroup, localX, localZ, 3.0, 2.3);
    parentGroup.add(eastCrewmanGroup);
}

function checkEastCrewmanDialogue() {
    if (!eastCrewmanAlive) {
        setDialogueNode(
            'CREWMAN',
            'He is dead. One alien slipped aboard while the others were blown out into space.',
            [{ label: 'STEP BACK', action: closeDialogue }]
        );
        return;
    }

    setDialogueNode(
        'ENGINEERING CREWMAN',
        'one ship managed to escape but one one them got on board, we managed to flush the others into space....arghhh',
        [
            {
                label: 'CHECK PULSE...',
                action: () => {
                    eastCrewmanAlive = false;
                    if (eastCrewmanGroup) {
                        eastCrewmanGroup.rotation.x = Math.PI / 2;
                        eastCrewmanGroup.position.y = 0.12;
                    }
                    if (eastCrewmanHead) {
                        eastCrewmanHead.rotation.x = 0.4;
                    }
                    closeDialogue();
                    showEntryBanner(
                        'CREWMAN DIED',
                        'OPEN MAIN HANGAR DOOR AT BUTTON & LAUNCH STARFIGHTER',
                        '#ffaa00',
                        'rgba(28, 14, 0, 0.94)'
                    );
                }
            }
        ]
    );
}

function buildStarWarsHangarCraft(parentGroup, x, z, rotY, colorHex, isBoardable = false) {
    const ship = new THREE.Group();
    ship.position.set(x, 0, z);
    ship.rotation.y = rotY;

    const hullMat = new THREE.MeshStandardMaterial({
        color: isBoardable ? 0xe4ecef : 0x8ea0ad,
        metalness: 0.55,
        roughness: 0.3
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.4,
        roughness: 0.35
    });
    const canopyMat = new THREE.MeshStandardMaterial({
        color: 0x102533,
        metalness: 0.85,
        roughness: 0.15
    });

    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(2.6, 15, 6), hullMat);
    fuselage.rotation.x = -Math.PI / 2;
    fuselage.position.set(0, 2.2, 0);
    fuselage.castShadow = true;
    ship.add(fuselage);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.3, 4.2), canopyMat);
    cockpit.position.set(0, 3.2, -0.6);
    ship.add(cockpit);

    [-1, 1].forEach(side => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.35, 4.8), hullMat);
        wing.position.set(side * 4.8, 2.2, 1.8);
        wing.rotation.z = side * 0.22;
        wing.castShadow = true;
        ship.add(wing);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.4, 1.0), trimMat);
        stripe.position.set(side * 4.8, 2.22, 1.8);
        stripe.rotation.z = side * 0.22;
        ship.add(stripe);

        const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 2.2, 12), trimMat);
        thruster.rotation.x = Math.PI / 2;
        thruster.position.set(side * 2.1, 2.2, 7.2);
        ship.add(thruster);
    });

    [
        [-2.2, 0.7, -3.5],
        [2.2, 0.7, -3.5],
        [0, 0.7, 4.2]
    ].forEach(([lx, ly, lz]) => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.4, 8), trimMat);
        strut.position.set(lx, ly, lz);
        ship.add(strut);
    });

    parentGroup.add(ship);
    return ship;
}

function toggleHangarDoorButton() {
    if (hangarDoorOpen) {
        showEntryBanner(
            'HANGAR DOOR ALREADY OPEN',
            'BOARD THE HANGAR JET & FLY OUT INTO SPACE',
            '#00ffff',
            'rgba(0, 20, 32, 0.95)'
        );
        return;
    }

    hangarDoorOpen = true;
    if (hangarButtonMesh && hangarButtonMesh.material) {
        hangarButtonMesh.material.color.setHex(0x20c20e);
        hangarButtonMesh.material.emissive.setHex(0x0a4406);
    }

    if (
        hangarDoorColliderIndex >= 0 &&
        subWorldColliders.east_wing &&
        subWorldColliders.east_wing[hangarDoorColliderIndex]
    ) {
        subWorldColliders.east_wing[hangarDoorColliderIndex].maxY = SPACE_INTERIOR_FLOOR_Y - 1;
    }

    showEntryBanner(
        'MAIN HANGAR DOOR OPENING!',
        'BOARD HANGAR JET & FLY OUT INTO SPACE',
        '#00ffff',
        'rgba(0, 20, 32, 0.95)'
    );
}

function boardHangarSpaceJet() {
    const cfg = SPACE_SUB_WORLDS.east_wing;
    if (!cfg) return;

    if (!hangarDoorOpen) {
        showEntryBanner(
            'HANGAR DOOR SEALED',
            'PRESS [R] AT THE HANGAR DOOR BUTTON FIRST TO OPEN BAY DOORS',
            '#ffaa00',
            'rgba(28, 16, 0, 0.94)'
        );
        return;
    }

    const jetWorldX = cfg.origin.x + HANGAR_JET_LOCAL_POS.x;
    const jetWorldY = cfg.floorY + 2.0;
    const jetWorldZ = cfg.origin.z + HANGAR_JET_LOCAL_POS.z;

    if (soldierGroup) soldierGroup.visible = false;

    if (singleJet) {
        singleJet.position.set(jetWorldX, jetWorldY, jetWorldZ);
        yaw = 0;
        jetSpeed = 1.6;
        jetPitch = 0;
        jetRoll = 0;
        singleJet.rotation.order = 'YXZ';
        singleJet.rotation.set(0, yaw, 0);
        controlMode = 'jet';
        if (typeof attachCameraToRig === 'function') {
            attachCameraToRig(singleJet, 0, 6.5, 16.5, -0.18);
        }
    }

    hangarJetLaunched = true;
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();

    showEntryBanner(
        'HANGAR JET ENGAGED!',
        'FLY FORWARD [W] THROUGH THE HANGAR DOOR INTO SPACE',
        '#00ffff',
        'rgba(0, 20, 32, 0.95)'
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
        return { x: 0, y: 17.5, z: HANGAR_DOOR_LOCAL_Z + 1.5, rotY: 0 };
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

    const isEastHangar = (worldId === 'east_wing');
    const floorMat = new THREE.MeshStandardMaterial({
        color: isEastHangar ? 0x26323d : 0x101a24,
        roughness: isEastHangar ? 0.45 : 0.6,
        metalness: isEastHangar ? 0.5 : 0.4
    });
    const wallMat = new THREE.MeshStandardMaterial({
        color: isEastHangar ? 0x344656 : 0x1c2b3a,
        roughness: 0.45,
        metalness: 0.5
    });
    const accentMat = new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.accentColor,
        emissiveIntensity: 0.35,
        roughness: 0.35
    });

    const floorDepth = isEastHangar ? 240 : 200;
    const floorZCenter = isEastHangar ? -20 : 0;

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(200, 3, floorDepth), floorMat);
    floorMesh.position.set(0, -1.5, floorZCenter);
    floorMesh.receiveShadow = true;
    grp.add(floorMesh);
    buildableMeshes.push(floorMesh);

    const grid = new THREE.GridHelper(190, 38, cfg.accentColor, isEastHangar ? 0x1e3848 : 0x10222e);
    grid.position.set(0, 0.04, floorZCenter);
    grp.add(grid);

    if (isEastHangar) {
        const wHeight = 28;
        const wThick = 4;
        const halfW = 96;

        // Bright Star Wars hangar bay overhead lighting & bounce light
        const bayHemi = new THREE.HemisphereLight(0xdff4ff, 0x2b3c4a, 1.45);
        bayHemi.position.set(0, 26, -20);
        grp.add(bayHemi);

        [50, 0, -50, -88].forEach(lz => {
            const bayLight = new THREE.PointLight(0xeefaff, 3.2, 130);
            bayLight.position.set(0, 24, lz);
            grp.add(bayLight);

            // Overhead light bar fixture
            const bar = new THREE.Mesh(
                new THREE.BoxGeometry(36, 0.5, 2.2),
                new THREE.MeshBasicMaterial({ color: 0xdffaff })
            );
            bar.position.set(0, 26.8, lz);
            grp.add(bar);
        });

        // Glowing Star Wars hangar runway strips
        [-14, 14].forEach(rx => {
            const runway = new THREE.Mesh(
                new THREE.BoxGeometry(1.1, 0.12, 175),
                new THREE.MeshBasicMaterial({ color: 0x00ffff })
            );
            runway.position.set(rx, 0.08, -10);
            grp.add(runway);
        });

        const addSeg = (lx, lz, w, d) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, wHeight, d), wallMat);
            mesh.position.set(lx, wHeight / 2, lz);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            grp.add(mesh);
            registerSubWorldBox(worldId, ox + lx - w / 2, ox + lx + w / 2, oz + lz - d / 2, oz + lz + d / 2, wHeight, cfg.floorY);
        };

        addSeg(0, 96, halfW * 2 + wThick, wThick);
        addSeg(-halfW, 0, wThick, 196);
        addSeg(halfW, 0, wThick, 196);

        // Hangar wall vertical support ribs for Star Wars bay look
        for (let rz = -70; rz <= 70; rz += 28) {
            [-halfW + 2.4, halfW - 2.4].forEach(rx => {
                const rib = new THREE.Mesh(new THREE.BoxGeometry(1.6, wHeight, 3.2), accentMat);
                rib.position.set(rx, wHeight / 2, rz);
                grp.add(rib);
            });
        }

        const doorHalfOpenW = 22;
        const doorOpenH = 22;
        const sideWallW = halfW - doorHalfOpenW;
        addSeg(-doorHalfOpenW - sideWallW / 2, HANGAR_DOOR_LOCAL_Z, sideWallW, wThick);
        addSeg(doorHalfOpenW + sideWallW / 2, HANGAR_DOOR_LOCAL_Z, sideWallW, wThick);

        const headerHeight = wHeight - doorOpenH;
        const headerMesh = new THREE.Mesh(new THREE.BoxGeometry(doorHalfOpenW * 2, headerHeight, wThick), wallMat);
        headerMesh.position.set(0, doorOpenH + headerHeight / 2, HANGAR_DOOR_LOCAL_Z);
        grp.add(headerMesh);
        registerSubWorldBox(
            worldId,
            ox - doorHalfOpenW,
            ox + doorHalfOpenW,
            oz + HANGAR_DOOR_LOCAL_Z - wThick / 2,
            oz + HANGAR_DOOR_LOCAL_Z + wThick / 2,
            wHeight,
            cfg.floorY + doorOpenH
        );

        const doorPanelMat = new THREE.MeshStandardMaterial({
            color: 0x3b4f61,
            metalness: 0.7,
            roughness: 0.32
        });
        hangarLeftPanel = new THREE.Mesh(new THREE.BoxGeometry(doorHalfOpenW, doorOpenH, 2.2), doorPanelMat);
        hangarLeftPanel.position.set(-doorHalfOpenW / 2, doorOpenH / 2, HANGAR_DOOR_LOCAL_Z);
        grp.add(hangarLeftPanel);

        hangarRightPanel = new THREE.Mesh(new THREE.BoxGeometry(doorHalfOpenW, doorOpenH, 2.2), doorPanelMat);
        hangarRightPanel.position.set(doorHalfOpenW / 2, doorOpenH / 2, HANGAR_DOOR_LOCAL_Z);
        grp.add(hangarRightPanel);

        hangarDoorColliderIndex = registerSubWorldBox(
            worldId,
            ox - doorHalfOpenW,
            ox + doorHalfOpenW,
            oz + HANGAR_DOOR_LOCAL_Z - 2.5,
            oz + HANGAR_DOOR_LOCAL_Z + 2.5,
            doorOpenH,
            cfg.floorY
        );

        const btnPedestal = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 2.6), wallMat);
        btnPedestal.position.set(HANGAR_BUTTON_LOCAL_POS.x, 1.6, HANGAR_BUTTON_LOCAL_POS.z);
        grp.add(btnPedestal);
        registerSubWorldBox(
            worldId,
            ox + HANGAR_BUTTON_LOCAL_POS.x - 1.5,
            ox + HANGAR_BUTTON_LOCAL_POS.x + 1.5,
            oz + HANGAR_BUTTON_LOCAL_POS.z - 1.5,
            oz + HANGAR_BUTTON_LOCAL_POS.z + 1.5,
            wHeight,
            cfg.floorY
        );

        hangarButtonMesh = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.8, 0.7),
            new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0x881010, roughness: 0.3 })
        );
        hangarButtonMesh.position.set(HANGAR_BUTTON_LOCAL_POS.x, 3.5, HANGAR_BUTTON_LOCAL_POS.z + 1.1);
        grp.add(hangarButtonMesh);

        const btnSign = createStationSign('HANGAR BAY DOOR', 'PRESS [R] AT BUTTON TO OPEN', '#ffaa00');
        btnSign.scale.set(0.65, 0.65, 1);
        btnSign.position.set(HANGAR_BUTTON_LOCAL_POS.x, 5.4, HANGAR_BUTTON_LOCAL_POS.z);
        grp.add(btnSign);

        buildStarWarsHangarCraft(grp, -34, -22, 0.25, 0xff5522, false);
        buildStarWarsHangarCraft(grp, 34, -26, -0.25, 0x00ffff, false);
        hangarJetGroup = buildStarWarsHangarCraft(grp, HANGAR_JET_LOCAL_POS.x, HANGAR_JET_LOCAL_POS.z, 0, 0x20c20e, true);

        const jetSign = createStationSign('STARFIGHTER // BAY-02', 'PRESS [R] TO BOARD SPACE JET', '#20c20e');
        jetSign.scale.set(0.85, 0.85, 1);
        jetSign.position.set(HANGAR_JET_LOCAL_POS.x, 7.2, HANGAR_JET_LOCAL_POS.z + 4);
        grp.add(jetSign);

        buildWallBloodStreaks(grp, -24, 16, Math.PI / 2, 5);
        buildEastEngineeringCrewman(grp, EAST_CREWMAN_LOCAL_POS.x, EAST_CREWMAN_LOCAL_POS.z);

        spaceStationState.interactables.push({
            id: 'east_crewman_check',
            pos: new THREE.Vector3(
                ox + EAST_CREWMAN_LOCAL_POS.x,
                cfg.floorY,
                oz + EAST_CREWMAN_LOCAL_POS.z
            ),
            radius: 6.5,
            label: '[R] CHECK ENGINEERING CREWMAN',
            action: () => checkEastCrewmanDialogue()
        });

        spaceStationState.interactables.push({
            id: 'hangar_door_button',
            pos: new THREE.Vector3(
                ox + HANGAR_BUTTON_LOCAL_POS.x,
                cfg.floorY,
                oz + HANGAR_BUTTON_LOCAL_POS.z + 1.5
            ),
            radius: 6.5,
            label: '[R] PRESS HANGAR DOOR BUTTON',
            action: () => toggleHangarDoorButton()
        });

        spaceStationState.interactables.push({
            id: 'board_hangar_jet',
            pos: new THREE.Vector3(
                ox + HANGAR_JET_LOCAL_POS.x,
                cfg.floorY,
                oz + HANGAR_JET_LOCAL_POS.z + 5
            ),
            radius: 8.5,
            label: '[R] BOARD HANGAR SPACE JET',
            action: () => boardHangarSpaceJet()
        });
    } else {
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
        }

        const light = new THREE.PointLight(cfg.accentColor, 2.4, 150);
        light.position.set(0, 18, 0);
        grp.add(light);
    }

    const bannerPlacement = getSubWorldBannerPlacement(worldId);
    const banner = createStationSign(cfg.name, cfg.subtitle, `#${cfg.accentColor.toString(16).padStart(6, '0')}`);
    banner.scale.set(1.5, 1.5, 1);
    banner.position.set(bannerPlacement.x, bannerPlacement.y, bannerPlacement.z);
    banner.rotation.y = bannerPlacement.rotY;
    grp.add(banner);

    const returnLocalPos = isEastHangar
        ? new THREE.Vector3(0, 0, 74)
        : cfg.spawnOffset.clone().add(new THREE.Vector3(0, 0, 10));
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
    scene.fog = new THREE.FogExp2(cfg.skyColor, worldId === 'east_wing' ? 0.0006 : 0.002);

    if (worldId === 'east_wing') {
        soldierGroup.position.set(cfg.origin.x, cfg.floorY, cfg.origin.z + 60);
    } else {
        soldierGroup.position.set(
            cfg.origin.x + cfg.spawnOffset.x,
            cfg.floorY,
            cfg.origin.z + cfg.spawnOffset.z
        );
    }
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
    buildBlackedOutSpaceCraft();
};
