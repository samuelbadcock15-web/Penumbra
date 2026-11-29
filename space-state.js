// =========================================================================
// EXTERIOR AIRLOCK PORTAL, ALIEN AFTERMATH, TARDIS HUB & SUB-WORLDS
// =========================================================================

var eastCrewmanGroup = typeof eastCrewmanGroup !== 'undefined' ? eastCrewmanGroup : null;
var eastCrewmanHead = typeof eastCrewmanHead !== 'undefined' ? eastCrewmanHead : null;
var eastCrewmanAlive = typeof eastCrewmanAlive !== 'undefined' ? eastCrewmanAlive : true;
var EAST_CREWMAN_LOCAL_POS = typeof EAST_CREWMAN_LOCAL_POS !== 'undefined'
    ? EAST_CREWMAN_LOCAL_POS
    : new THREE.Vector3(-12, 0.08, 34);

var hangarDoorOpen = typeof hangarDoorOpen !== 'undefined' ? hangarDoorOpen : false;
var hangarDoorProgress = typeof hangarDoorProgress !== 'undefined' ? hangarDoorProgress : 0;
var hangarLeftPanel = typeof hangarLeftPanel !== 'undefined' ? hangarLeftPanel : null;
var hangarRightPanel = typeof hangarRightPanel !== 'undefined' ? hangarRightPanel : null;
var hangarButtonMesh = typeof hangarButtonMesh !== 'undefined' ? hangarButtonMesh : null;
var hangarDoorColliderIndex = typeof hangarDoorColliderIndex !== 'undefined' ? hangarDoorColliderIndex : -1;
var HANGAR_DOOR_LOCAL_Z = typeof HANGAR_DOOR_LOCAL_Z !== 'undefined' ? HANGAR_DOOR_LOCAL_Z : -94;
var HANGAR_BUTTON_LOCAL_POS = typeof HANGAR_BUTTON_LOCAL_POS !== 'undefined'
    ? HANGAR_BUTTON_LOCAL_POS
    : new THREE.Vector3(24, 2.2, HANGAR_DOOR_LOCAL_Z + 6);

var hangarJetGroup = typeof hangarJetGroup !== 'undefined' ? hangarJetGroup : null;
var hangarJetLaunched = typeof hangarJetLaunched !== 'undefined' ? hangarJetLaunched : false;
var HANGAR_JET_LOCAL_POS = typeof HANGAR_JET_LOCAL_POS !== 'undefined'
    ? HANGAR_JET_LOCAL_POS
    : new THREE.Vector3(0, 0, -24);

var derelictShipGroup = typeof derelictShipGroup !== 'undefined' ? derelictShipGroup : null;
var derelictShipDetected = typeof derelictShipDetected !== 'undefined' ? derelictShipDetected : false;
var DERELICT_SHIP_POS = typeof DERELICT_SHIP_POS !== 'undefined'
    ? DERELICT_SHIP_POS
    : new THREE.Vector3(0, (typeof SPACE_DECK_Y !== 'undefined' ? SPACE_DECK_Y : 326) + 35, -720);

function safeRegisterSpaceInteriorBox(minX, maxX, minZ, maxZ, height = 26, baseY = 2000) {
    if (typeof registerSpaceInteriorBox === 'function') {
        registerSpaceInteriorBox(minX, maxX, minZ, maxZ, height, baseY);
        return;
    }
    if (typeof spaceInteriorColliders !== 'undefined' && Array.isArray(spaceInteriorColliders)) {
        spaceInteriorColliders.push({
            minX,
            maxX,
            minZ,
            maxZ,
            minY: baseY - 2,
            maxY: baseY + height
        });
    }
}

function safeRegisterSubWorldBox(worldId, minX, maxX, minZ, maxZ, height = 28, baseY = 2000) {
    if (typeof registerSubWorldBox === 'function') {
        return registerSubWorldBox(worldId, minX, maxX, minZ, maxZ, height, baseY);
    }
    if (typeof subWorldColliders !== 'undefined' && subWorldColliders[worldId]) {
        subWorldColliders[worldId].push({
            minX,
            maxX,
            minZ,
            maxZ,
            minY: baseY - 2,
            maxY: baseY + height
        });
        return subWorldColliders[worldId].length - 1;
    }
    return -1;
}

function getActiveSubWorldConfig() {
    if (typeof spaceStationState === 'undefined' || !spaceStationState.activeSubWorld) return null;
    if (typeof SPACE_SUB_WORLDS === 'undefined') return null;
    return SPACE_SUB_WORLDS[spaceStationState.activeSubWorld] || null;
}

function getSpaceGroundHeightAt(x, z, currentY = 0) {
    const floorY = typeof SPACE_INTERIOR_FLOOR_Y !== 'undefined' ? SPACE_INTERIOR_FLOOR_Y : 2000;
    const deckY = typeof SPACE_DECK_Y !== 'undefined' ? SPACE_DECK_Y : 326;
    const center = typeof SPACE_STATION_CENTER !== 'undefined' ? SPACE_STATION_CENTER : new THREE.Vector3(0, 340, 0);
    const interiorOrigin = typeof SPACE_INTERIOR_ORIGIN !== 'undefined' ? SPACE_INTERIOR_ORIGIN : new THREE.Vector3(0, 2000, -180);

    const activeWorld = getActiveSubWorldConfig();
    if (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive && activeWorld) {
        return activeWorld.floorY;
    }

    if (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive) {
        const distFromCenter = Math.hypot(x - interiorOrigin.x, z - interiorOrigin.z);
        if (distFromCenter <= 16 && currentY >= floorY + 2.5) {
            return floorY + 3.0;
        }
        return floorY;
    }

    const onMainDeck = Math.abs(x - center.x) <= 95 && Math.abs(z - center.z) <= 130;
    if (onMainDeck && currentY >= deckY - 12) {
        return deckY;
    }
    const onHubDeck = Math.abs(x - center.x) <= 34 && Math.abs(z - center.z) <= 34;
    if (onHubDeck && currentY >= deckY + 14) {
        return deckY + 16;
    }
    return deckY - 18;
}

function buildSpaceAirlockPortal() {
    if (typeof spaceStationGroup === 'undefined' || !spaceStationGroup) return;
    if (typeof spaceAirlockBeacon !== 'undefined' && spaceAirlockBeacon) return;

    const airlockPos = typeof SPACE_AIRLOCK_POS !== 'undefined' ? SPACE_AIRLOCK_POS : new THREE.Vector3(0, 326, -45);
    const center = typeof SPACE_STATION_CENTER !== 'undefined' ? SPACE_STATION_CENTER : new THREE.Vector3(0, 340, 0);
    const deckY = typeof SPACE_DECK_Y !== 'undefined' ? SPACE_DECK_Y : 326;

    const localX = airlockPos.x - center.x;
    const localY = deckY - center.y;
    const localZ = airlockPos.z - center.z;

    const portalGroup = new THREE.Group();
    portalGroup.position.set(localX, localY, localZ);
    portalGroup.rotation.y = 0;

    const frameMat = new THREE.MeshBasicMaterial({ color: 0x2c4e66 });
    const trimMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
    const padMat = new THREE.MeshBasicMaterial({ color: 0x163847 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 16), padMat);
    pad.position.y = 0.22;
    portalGroup.add(pad);

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 10.5, 2.6), frameMat);
    leftPillar.position.set(-6.0, 5.25, 0);
    portalGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 10.5, 2.6), frameMat);
    rightPillar.position.set(6.0, 5.25, 0);
    portalGroup.add(rightPillar);

    const topHeader = new THREE.Mesh(new THREE.BoxGeometry(14, 1.8, 2.6), frameMat);
    topHeader.position.set(0, 10.0, 0);
    portalGroup.add(topHeader);

    const hazardBar = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.45, 2.8), trimMat);
    hazardBar.position.set(0, 8.8, 0);
    portalGroup.add(hazardBar);

    const energyField = new THREE.Mesh(
        new THREE.PlaneGeometry(10.2, 8.4),
        new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.34,
            side: THREE.DoubleSide
        })
    );
    energyField.position.set(0, 4.4, 0);
    portalGroup.add(energyField);

    const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.18, 10, 28), glowMat);
    beaconRing.position.set(0, 4.6, 1.5);
    portalGroup.add(beaconRing);

    if (typeof createStationSign === 'function') {
        const sign = createStationSign('SPACE STATION ENTRANCE', 'PRESS [R] TO ENTER TARDIS BAY', '#00ffff');
        sign.scale.set(1.35, 1.35, 1);
        sign.position.set(0, 12.6, 0.5);
        portalGroup.add(sign);
    }

    spaceStationGroup.add(portalGroup);
    if (typeof spaceAirlockBeacon !== 'undefined') {
        spaceAirlockBeacon = beaconRing;
    }
}

function buildBlackedOutSpaceCraft() {
    if (derelictShipGroup || typeof scene === 'undefined' || !scene) return;

    derelictShipGroup = new THREE.Group();
    derelictShipGroup.position.copy(DERELICT_SHIP_POS);

    const voidHullMat = new THREE.MeshBasicMaterial({ color: 0x06080c });
    const darkRibMat = new THREE.MeshBasicMaterial({ color: 0x111622 });
    const faintBeaconMat = new THREE.MeshBasicMaterial({ color: 0x551010 });

    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(240, 58, 420), voidHullMat);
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
    const floorY = typeof SPACE_INTERIOR_FLOOR_Y !== 'undefined' ? SPACE_INTERIOR_FLOOR_Y : 2000;
    const interiorOrigin = typeof SPACE_INTERIOR_ORIGIN !== 'undefined' ? SPACE_INTERIOR_ORIGIN : new THREE.Vector3(0, 2000, -180);

    const grp = new THREE.Group();
    grp.position.set(worldPos.x, floorY, worldPos.z);

    const target = centerTarget || new THREE.Vector3(interiorOrigin.x, floorY, interiorOrigin.z);
    grp.lookAt(target.x, floorY, target.z);

    const bulkheadMat = new THREE.MeshBasicMaterial({ color: 0x2a3d4f });
    const ribMat = new THREE.MeshBasicMaterial({ color: 0x435e78 });
    const scorchMat = new THREE.MeshBasicMaterial({ color: 0x101216 });
    const bloodMat = new THREE.MeshBasicMaterial({ color: 0x7a0810 });

    const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 9.5), bulkheadMat);
    deckPlate.position.y = 0.18;
    grp.add(deckPlate);

    [-4.3, 4.3].forEach(xOff => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(1.3, 8.2, 2.6), bulkheadMat);
        wall.position.set(xOff, 4.1, 0);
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
        new THREE.MeshBasicMaterial({ color: 0x56738c })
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
    if (typeof tardisPortalBeacons !== 'undefined' && Array.isArray(tardisPortalBeacons)) {
        tardisPortalBeacons.push(ring);
    }
}

function addFloorBloodPool(parentGroup, x, z, radiusX = 2.6, radiusZ = 1.9) {
    const bloodMat = new THREE.MeshBasicMaterial({ color: 0x77070e });
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 16), bloodMat);
    pool.scale.set(radiusX, 1, radiusZ);
    pool.position.set(x, 0.08, z);
    parentGroup.add(pool);
}

function addWallBloodStreaks(parentGroup, x, z, rotY = 0, count = 4) {
    const bloodMat = new THREE.MeshBasicMaterial({ color: 0x880810 });
    const streakGroup = new THREE.Group();
    streakGroup.position.set(x, 0, z);
    streakGroup.rotation.y = rotY;

    for (let i = 0; i < count; i++) {
        const h = 2.2 + ((i * 1.15) % 3.6);
        const w = 0.24 + (i % 2) * 0.14;
        const streak = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), bloodMat);
        streak.position.set((i - (count - 1) / 2) * 0.65, h / 2 + 0.3, 0.06);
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

    const suitMat = new THREE.MeshBasicMaterial({ color: 0x2e523d });
    const skinMat = new THREE.MeshBasicMaterial({ color: 0xe0a87e });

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
    const grp = new THREE.Group();
    grp.position.set(localX, 0.08, localZ);
    grp.rotation.y = -0.6;

    const suitMat = new THREE.MeshBasicMaterial({ color: 0x2e523d });
    const skinMat = new THREE.MeshBasicMaterial({ color: 0xe0a87e });
    const stumpMat = new THREE.MeshBasicMaterial({ color: 0x77070e });

    const lowerTorso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.55, 0.62), suitMat);
    lowerTorso.position.set(0, 0.35, 0);
    grp.add(lowerTorso);

    const stump = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.58), stumpMat);
    stump.position.set(0, 0.06, 0);
    grp.add(stump);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 0.62), suitMat);
    torso.position.set(0, 1.2, 0.08);
    torso.rotation.x = 0.25;
    grp.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), skinMat);
    head.position.set(0, 2.15, 0.22);
    grp.add(head);

    if (typeof woundedSoldierGroup !== 'undefined') woundedSoldierGroup = grp;
    if (typeof woundedSoldierTorso !== 'undefined') woundedSoldierTorso = torso;
    if (typeof woundedSoldierHead !== 'undefined') woundedSoldierHead = head;

    addFloorBloodPool(parentGroup, localX, localZ, 3.4, 2.6);
    parentGroup.add(grp);
}

function triggerWoundedSoldierDeath() {
    if (typeof woundedSoldierAlive !== 'undefined') {
        if (!woundedSoldierAlive) return;
        woundedSoldierAlive = false;
    }

    if (typeof woundedSoldierGroup !== 'undefined' && woundedSoldierGroup) {
        woundedSoldierGroup.rotation.x = Math.PI / 2 - 0.12;
        woundedSoldierGroup.position.y = 0.45;
    }
    if (typeof woundedSoldierHead !== 'undefined' && woundedSoldierHead) {
        woundedSoldierHead.rotation.x = 0.35;
    }
}

function checkWoundedSoldierDialogue() {
    const alive = typeof woundedSoldierAlive !== 'undefined' ? woundedSoldierAlive : true;
    if (!alive && typeof setDialogueNode === 'function') {
        setDialogueNode(
            'FALLEN SOLDIER',
            'He is motionless. His legs were torn away in the alien ambush.',
            [{ label: 'STEP BACK', action: closeDialogue }]
        );
        return;
    }

    if (typeof woundedSoldierTriggered !== 'undefined') woundedSoldierTriggered = true;
    if (typeof setDialogueNode === 'function') {
        setDialogueNode(
            'WOUNDED SOLDIER',
            'we were attacked by, by, a...argghhh',
            [
                {
                    label: 'HOLD ON — STAY WITH ME!',
                    action: () => {
                        triggerWoundedSoldierDeath();
                        if (typeof closeDialogue === 'function') closeDialogue();
                    }
                }
            ]
        );
    }
}

function buildEastEngineeringCrewman(parentGroup, localX, localZ) {
    eastCrewmanGroup = new THREE.Group();
    eastCrewmanGroup.position.set(localX, 0.15, localZ);
    eastCrewmanGroup.rotation.y = 0.7;
    eastCrewmanGroup.rotation.x = Math.PI / 2 - 0.15;

    const suitMat = new THREE.MeshBasicMaterial({ color: 0x456882 });
    const skinMat = new THREE.MeshBasicMaterial({ color: 0xe0a87e });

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
    if (!eastCrewmanAlive && typeof setDialogueNode === 'function') {
        setDialogueNode(
            'CREWMAN',
            'He is dead. One alien slipped aboard while the others were blown out into space.',
            [{ label: 'STEP BACK', action: closeDialogue }]
        );
        return;
    }

    if (typeof setDialogueNode === 'function') {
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
                        if (typeof closeDialogue === 'function') closeDialogue();
                        if (typeof showEntryBanner === 'function') {
                            showEntryBanner(
                                'CREWMAN DIED',
                                'OPEN MAIN HANGAR DOOR AT BUTTON & LAUNCH STARFIGHTER',
                                '#ffaa00',
                                'rgba(28, 14, 0, 0.94)'
                            );
                        }
                    }
                }
            ]
        );
    }
}

function buildStarWarsHangarCraft(parentGroup, x, z, rotY, colorHex, isBoardable = false) {
    const ship = new THREE.Group();
    ship.position.set(x, 0, z);
    ship.rotation.y = rotY;

    const hullMat = new THREE.MeshBasicMaterial({
        color: isBoardable ? 0xe8f1f5 : 0x8ea6b8
    });
    const trimMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const canopyMat = new THREE.MeshBasicMaterial({ color: 0x1a364a });

    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(2.8, 16, 6), hullMat);
    fuselage.rotation.x = -Math.PI / 2;
    fuselage.position.set(0, 2.4, 0);
    ship.add(fuselage);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 4.4), canopyMat);
    cockpit.position.set(0, 3.4, -0.6);
    ship.add(cockpit);

    [-1, 1].forEach(side => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.4, 5.0), hullMat);
        wing.position.set(side * 5.2, 2.4, 1.8);
        wing.rotation.z = side * 0.22;
        ship.add(wing);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.45, 1.1), trimMat);
        stripe.position.set(side * 5.2, 2.42, 1.8);
        stripe.rotation.z = side * 0.22;
        ship.add(stripe);

        const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 2.4, 12), trimMat);
        thruster.rotation.x = Math.PI / 2;
        thruster.position.set(side * 2.2, 2.4, 7.6);
        ship.add(thruster);
    });

    parentGroup.add(ship);
    return ship;
}

function toggleHangarDoorButton() {
    if (hangarDoorOpen) {
        if (typeof showEntryBanner === 'function') {
            showEntryBanner(
                'HANGAR DOOR ALREADY OPEN',
                'BOARD THE HANGAR JET & FLY OUT INTO SPACE',
                '#00ffff',
                'rgba(0, 20, 32, 0.95)'
            );
        }
        return;
    }

    hangarDoorOpen = true;
    if (hangarButtonMesh && hangarButtonMesh.material) {
        hangarButtonMesh.material.color.setHex(0x20c20e);
    }

    if (
        hangarDoorColliderIndex >= 0 &&
        typeof subWorldColliders !== 'undefined' &&
        subWorldColliders.east_wing &&
        subWorldColliders.east_wing[hangarDoorColliderIndex]
    ) {
        const floorY = typeof SPACE_INTERIOR_FLOOR_Y !== 'undefined' ? SPACE_INTERIOR_FLOOR_Y : 2000;
        subWorldColliders.east_wing[hangarDoorColliderIndex].maxY = floorY - 1;
    }

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'MAIN HANGAR DOOR OPENING!',
            'BOARD HANGAR JET & FLY OUT INTO SPACE',
            '#00ffff',
            'rgba(0, 20, 32, 0.95)'
        );
    }
}

function boardHangarSpaceJet() {
    const cfg = typeof SPACE_SUB_WORLDS !== 'undefined' ? SPACE_SUB_WORLDS.east_wing : null;
    if (!cfg) return;

    if (!hangarDoorOpen) {
        if (typeof showEntryBanner === 'function') {
            showEntryBanner(
                'HANGAR DOOR SEALED',
                'PRESS [R] AT THE HANGAR DOOR BUTTON FIRST TO OPEN BAY DOORS',
                '#ffaa00',
                'rgba(28, 16, 0, 0.94)'
            );
        }
        return;
    }

    const jetWorldX = cfg.origin.x + HANGAR_JET_LOCAL_POS.x;
    const jetWorldY = cfg.floorY + 2.0;
    const jetWorldZ = cfg.origin.z + HANGAR_JET_LOCAL_POS.z;

    if (typeof soldierGroup !== 'undefined' && soldierGroup) soldierGroup.visible = false;

    if (typeof singleJet !== 'undefined' && singleJet) {
        singleJet.position.set(jetWorldX, jetWorldY, jetWorldZ);
        if (typeof yaw !== 'undefined') yaw = 0;
        if (typeof jetSpeed !== 'undefined') jetSpeed = 1.6;
        if (typeof jetPitch !== 'undefined') jetPitch = 0;
        if (typeof jetRoll !== 'undefined') jetRoll = 0;
        singleJet.rotation.order = 'YXZ';
        singleJet.rotation.set(0, 0, 0);
        if (typeof controlMode !== 'undefined') controlMode = 'jet';
        if (typeof attachCameraToRig === 'function') {
            attachCameraToRig(singleJet, 0, 6.5, 16.5, -0.18);
        }
    }

    hangarJetLaunched = true;
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'HANGAR JET ENGAGED!',
            'FLY FORWARD [W] THROUGH THE HANGAR DOOR INTO SPACE',
            '#00ffff',
            'rgba(0, 20, 32, 0.95)'
        );
    }
}

function buildAlienStasisPod(parentGroup, x, y, z, podIndex = 0) {
    const podGrp = new THREE.Group();
    podGrp.position.set(x, y, z);

    const capMat = new THREE.MeshBasicMaterial({ color: 0x253745 });
    const fluidMat = new THREE.MeshBasicMaterial({
        color: 0xa6ff26,
        transparent: true,
        opacity: 0.38,
        depthWrite: false
    });
    const alienMat = new THREE.MeshBasicMaterial({ color: 0x16211c });
    const alienAccentMat = new THREE.MeshBasicMaterial({ color: 0x3b522c });

    const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.9, 1.1, 20), capMat);
    bottomCap.position.y = -4.95;
    podGrp.add(bottomCap);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.7, 1.1, 20), capMat);
    topCap.position.y = 4.95;
    podGrp.add(topCap);

    const tankGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 8.8, 24), fluidMat);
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
    if (typeof spaceInteriorBuilt !== 'undefined' && spaceInteriorBuilt) return;
    if (typeof spaceInteriorBuilt !== 'undefined') spaceInteriorBuilt = true;
    if (typeof spaceInteriorColliders !== 'undefined') spaceInteriorColliders = [];
    if (typeof spaceStationState !== 'undefined') spaceStationState.interactables = [];
    if (typeof flickeringSpaceLights !== 'undefined') flickeringSpaceLights = [];

    const floorY = typeof SPACE_INTERIOR_FLOOR_Y !== 'undefined' ? SPACE_INTERIOR_FLOOR_Y : 2000;
    const interiorOrigin = typeof SPACE_INTERIOR_ORIGIN !== 'undefined' ? SPACE_INTERIOR_ORIGIN : new THREE.Vector3(0, 2000, -180);
    const exitPos = typeof SPACE_INTERIOR_EXIT_POS !== 'undefined' ? SPACE_INTERIOR_EXIT_POS : new THREE.Vector3(0, 2000, -128);
    const woundedPos = typeof WOUNDED_SOLDIER_POS !== 'undefined' ? WOUNDED_SOLDIER_POS : new THREE.Vector3(18, 2000, -156);

    const grp = new THREE.Group();
    grp.position.copy(interiorOrigin);
    if (typeof spaceInteriorGroup !== 'undefined') spaceInteriorGroup = grp;

    const ox = interiorOrigin.x;
    const oz = interiorOrigin.z;

    const floorMat = new THREE.MeshBasicMaterial({ color: 0x1b2a38 });
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x2b4054 });
    const accentAmber = new THREE.MeshBasicMaterial({ color: 0xffaa00 });

    const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(220, 3, 220), floorMat);
    interiorFloor.position.set(0, -1.5, 0);
    grp.add(interiorFloor);
    if (typeof buildableMeshes !== 'undefined') buildableMeshes.push(interiorFloor);

    const innerGrid = new THREE.GridHelper(210, 42, 0x00ffff, 0x264457);
    innerGrid.position.y = 0.05;
    grp.add(innerGrid);

    const wallHeight = 26;
    const wallThick = 4;
    const halfSpan = 105;

    const addWallSegment = buildPerimeterWalls(
        grp,
        interiorOrigin,
        halfSpan,
        wallHeight,
        wallThick,
        wallMat,
        (minX, maxX, minZ, maxZ, h) => safeRegisterSpaceInteriorBox(minX, maxX, minZ, maxZ, h, floorY)
    );

    addWallSegment(-46, 36, 68, wallThick);
    addWallSegment(46, 36, 68, wallThick);

    addWallSegment(-48, -36, 64, wallThick);
    addWallSegment(48, -36, 64, wallThick);

    addWallSegment(-38, -18, wallThick, 24);
    addWallSegment(-38, 18, wallThick, 24);
    addWallSegment(38, -18, wallThick, 24);
    addWallSegment(38, 18, wallThick, 24);

    addWallBloodStreaks(grp, -42, 33.9, 0, 5);
    addWallBloodStreaks(grp, 44, -33.9, 0, 4);
    addWallBloodStreaks(grp, -35.9, 0, Math.PI / 2, 5);
    addWallBloodStreaks(grp, 35.9, -4, -Math.PI / 2, 4);

    buildFallenSoldierBody(grp, -24, 24, 0.8);
    buildFallenSoldierBody(grp, 28, -22, -1.1);
    buildFallenSoldierBody(grp, -54, -12, 2.1);

    buildWoundedLeglessSoldier(grp, 18, 24);
    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.interactables.push({
            id: 'wounded_soldier_check',
            pos: woundedPos.clone(),
            radius: 6.5,
            label: '[R] CHECK ON WOUNDED SOLDIER',
            action: () => checkWoundedSoldierDialogue()
        });
    }

    const corePedestal = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 3, 24), floorMat);
    corePedestal.position.y = 1.5;
    grp.add(corePedestal);
    safeRegisterSpaceInteriorBox(ox - 12.2, ox + 12.2, oz - 12.2, oz + 12.2, wallHeight, floorY);

    const coreMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.2, 22, 16),
        new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.72
        })
    );
    coreMesh.position.y = 12;
    grp.add(coreMesh);
    if (typeof spaceCoreMesh !== 'undefined') spaceCoreMesh = coreMesh;

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.35, 10, 32), accentAmber);
    coreRing.position.y = 11;
    coreRing.rotation.x = Math.PI / 2;
    grp.add(coreRing);

    if (typeof createStationSign === 'function') {
        const foyerSign = createStationSign('AIRLOCK EXIT', 'PRESS [R] TO RETURN TO EXTERIOR DECK', '#00ffff');
        foyerSign.position.set(0, 6.5, 62);
        foyerSign.rotation.y = Math.PI;
        grp.add(foyerSign);

        const bridgeSign = createStationSign('COMMAND BRIDGE', 'WARP HATCH // NORTH SECTOR', '#ffaa00');
        bridgeSign.position.set(0, 9.8, -52);
        grp.add(bridgeSign);

        const westSign = createStationSign('WEST HABITATION WING', 'WARP HATCH // WEST SECTOR', '#20c20e');
        westSign.position.set(-58, 9.8, 0);
        westSign.rotation.y = Math.PI / 2;
        grp.add(westSign);

        const eastSign = createStationSign('EAST ENGINEERING WING', 'WARP HATCH // EAST SECTOR', '#00ffff');
        eastSign.position.set(58, 9.8, 0);
        eastSign.rotation.y = -Math.PI / 2;
        grp.add(eastSign);
    }

    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.interactables.push({
            id: 'tardis_exit',
            pos: exitPos.clone(),
            radius: 6.5,
            label: '[R] EXIT TARDIS INTERIOR TO ALPHA-9 DECK',
            action: () => exitTardisInterior()
        });
    }

    if (typeof SPACE_SUB_WORLDS !== 'undefined') {
        Object.values(SPACE_SUB_WORLDS).forEach(cfg => {
            createWarpPadVisual(cfg.portalPos, cfg.accentColor, interiorOrigin);
            if (typeof spaceStationState !== 'undefined') {
                spaceStationState.interactables.push({
                    id: `warp_${cfg.id}`,
                    pos: cfg.portalPos.clone(),
                    radius: cfg.portalRadius,
                    label: cfg.portalLabel,
                    action: () => enterSubWorld(cfg.id)
                });
            }
        });
    }

    scene.add(grp);
}

function getSubWorldBannerPlacement(worldId) {
    if (worldId === 'west_wing') {
        return { x: -48, y: 8.5, z: 0, rotY: Math.PI / 2 };
    }
    if (worldId === 'east_wing') {
        return { x: 0, y: 24.5, z: HANGAR_DOOR_LOCAL_Z + 3.0, rotY: 0 };
    }
    return { x: 0, y: 8.5, z: -48, rotY: 0 };
}

function buildSubWorld(worldId) {
    if (typeof subWorldBuilt !== 'undefined' && subWorldBuilt[worldId]) return;
    const cfg = typeof SPACE_SUB_WORLDS !== 'undefined' ? SPACE_SUB_WORLDS[worldId] : null;
    if (!cfg || typeof scene === 'undefined' || !scene) return;

    if (typeof subWorldBuilt !== 'undefined') subWorldBuilt[worldId] = true;
    if (typeof subWorldColliders !== 'undefined') subWorldColliders[worldId] = [];
    if (typeof subWorldSpinners !== 'undefined') subWorldSpinners[worldId] = [];

    const grp = new THREE.Group();
    grp.position.copy(cfg.origin);

    const ox = cfg.origin.x;
    const oz = cfg.origin.z;

    const isEastHangar = (worldId === 'east_wing');
    const floorMat = new THREE.MeshBasicMaterial({ color: isEastHangar ? 0x35495c : 0x182533 });
    const wallMat = new THREE.MeshBasicMaterial({ color: isEastHangar ? 0x48627a : 0x263a4d });
    const accentMat = new THREE.MeshBasicMaterial({ color: cfg.accentColor });

    const floorDepth = isEastHangar ? 240 : 200;
    const floorZCenter = isEastHangar ? -20 : 0;

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(200, 3, floorDepth), floorMat);
    floorMesh.position.set(0, -1.5, floorZCenter);
    grp.add(floorMesh);
    if (typeof buildableMeshes !== 'undefined') buildableMeshes.push(floorMesh);

    const grid = new THREE.GridHelper(190, 38, cfg.accentColor, isEastHangar ? 0x5c7d99 : 0x223d4f);
    grid.position.set(0, 0.06, floorZCenter);
    grp.add(grid);

    if (isEastHangar) {
        const wHeight = 28;
        const wThick = 4;
        const halfW = 96;

        [-14, 14].forEach(rx => {
            const runway = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 175), accentMat);
            runway.position.set(rx, 0.12, -10);
            grp.add(runway);
        });

        const addSeg = (lx, lz, w, d) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, wHeight, d), wallMat);
            mesh.position.set(lx, wHeight / 2, lz);
            grp.add(mesh);
            safeRegisterSubWorldBox(worldId, ox + lx - w / 2, ox + lx + w / 2, oz + lz - d / 2, oz + lz + d / 2, wHeight, cfg.floorY);
        };

        addSeg(0, 96, halfW * 2 + wThick, wThick);
        addSeg(-halfW, 0, wThick, 196);
        addSeg(halfW, 0, wThick, 196);

        for (let rz = -70; rz <= 70; rz += 28) {
            [-halfW + 2.4, halfW - 2.4].forEach(rx => {
                const rib = new THREE.Mesh(new THREE.BoxGeometry(2.0, wHeight, 3.2), accentMat);
                rib.position.set(rx, wHeight / 2, rz);
                grp.add(rib);
            });
        }

        [50, 15, -20, -60].forEach(lz => {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(44, 0.9, 2.5), accentMat);
            bar.position.set(0, 26.5, lz);
            grp.add(bar);
        });

        const doorHalfOpenW = 22;
        const doorOpenH = 22;
        const sideWallW = halfW - doorHalfOpenW;
        addSeg(-doorHalfOpenW - sideWallW / 2, HANGAR_DOOR_LOCAL_Z, sideWallW, wThick);
        addSeg(doorHalfOpenW + sideWallW / 2, HANGAR_DOOR_LOCAL_Z, sideWallW, wThick);

        const headerHeight = wHeight - doorOpenH;
        const headerMesh = new THREE.Mesh(new THREE.BoxGeometry(doorHalfOpenW * 2, headerHeight, wThick), wallMat);
        headerMesh.position.set(0, doorOpenH + headerHeight / 2, HANGAR_DOOR_LOCAL_Z);
        grp.add(headerMesh);
        safeRegisterSubWorldBox(
            worldId,
            ox - doorHalfOpenW,
            ox + doorHalfOpenW,
            oz + HANGAR_DOOR_LOCAL_Z - wThick / 2,
            oz + HANGAR_DOOR_LOCAL_Z + wThick / 2,
            wHeight,
            cfg.floorY + doorOpenH
        );

        const doorPanelMat = new THREE.MeshBasicMaterial({ color: 0x62809c });
        hangarLeftPanel = new THREE.Mesh(new THREE.BoxGeometry(doorHalfOpenW, doorOpenH, 2.2), doorPanelMat);
        hangarLeftPanel.position.set(-doorHalfOpenW / 2, doorOpenH / 2, HANGAR_DOOR_LOCAL_Z);
        grp.add(hangarLeftPanel);

        hangarRightPanel = new THREE.Mesh(new THREE.BoxGeometry(doorHalfOpenW, doorOpenH, 2.2), doorPanelMat);
        hangarRightPanel.position.set(doorHalfOpenW / 2, doorOpenH / 2, HANGAR_DOOR_LOCAL_Z);
        grp.add(hangarRightPanel);

        hangarDoorColliderIndex = safeRegisterSubWorldBox(
            worldId,
            ox - doorHalfOpenW,
            ox + doorHalfOpenW,
            oz + HANGAR_DOOR_LOCAL_Z - 2.5,
            oz + HANGAR_DOOR_LOCAL_Z + 2.5,
            doorOpenH,
            cfg.floorY
        );

        const btnPedestal = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 2.6), doorPanelMat);
        btnPedestal.position.set(HANGAR_BUTTON_LOCAL_POS.x, 1.6, HANGAR_BUTTON_LOCAL_POS.z);
        grp.add(btnPedestal);
        safeRegisterSubWorldBox(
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
            new THREE.MeshBasicMaterial({ color: 0xff3b30 })
        );
        hangarButtonMesh.position.set(HANGAR_BUTTON_LOCAL_POS.x, 3.5, HANGAR_BUTTON_LOCAL_POS.z + 1.1);
        grp.add(hangarButtonMesh);

        if (typeof createStationSign === 'function') {
            const btnSign = createStationSign('HANGAR BAY DOOR', 'PRESS [R] AT BUTTON TO OPEN', '#ffaa00');
            btnSign.scale.set(0.75, 0.75, 1);
            btnSign.position.set(HANGAR_BUTTON_LOCAL_POS.x, 5.6, HANGAR_BUTTON_LOCAL_POS.z);
            grp.add(btnSign);
        }

        buildStarWarsHangarCraft(grp, -30, 8, 0.25, 0xff6633, false);
        buildStarWarsHangarCraft(grp, 30, 8, -0.25, 0x00ffff, false);
        hangarJetGroup = buildStarWarsHangarCraft(grp, HANGAR_JET_LOCAL_POS.x, HANGAR_JET_LOCAL_POS.z, 0, 0x20c20e, true);

        if (typeof createStationSign === 'function') {
            const jetSign = createStationSign('STARFIGHTER // BAY-02', 'PRESS [R] TO BOARD SPACE JET', '#20c20e');
            jetSign.scale.set(0.95, 0.95, 1);
            jetSign.position.set(HANGAR_JET_LOCAL_POS.x, 7.6, HANGAR_JET_LOCAL_POS.z + 4);
            grp.add(jetSign);
        }

        buildWallBloodStreaks(grp, -24, 24, Math.PI / 2, 5);
        buildEastEngineeringCrewman(grp, EAST_CREWMAN_LOCAL_POS.x, EAST_CREWMAN_LOCAL_POS.z);

        if (typeof spaceStationState !== 'undefined') {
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
        }
    } else {
        const addSeg = buildPerimeterWalls(
            grp,
            cfg.origin,
            96,
            24,
            4,
            wallMat,
            (minX, maxX, minZ, maxZ, h) => safeRegisterSubWorldBox(worldId, minX, maxX, minZ, maxZ, h, cfg.floorY)
        );

        if (worldId === 'bridge') {
            addSeg(-38, -22, 34, 3);
            addSeg(38, -22, 34, 3);

            const holoRing = new THREE.Mesh(new THREE.TorusGeometry(12, 0.45, 12, 36), accentMat);
            holoRing.position.set(0, 12, -28);
            grp.add(holoRing);
            if (typeof subWorldSpinners !== 'undefined') {
                subWorldSpinners[worldId].push({ mesh: holoRing, axis: 'y', speed: 0.9 });
            }

            const consoleDesk = new THREE.Mesh(new THREE.BoxGeometry(16, 3.5, 5), wallMat);
            consoleDesk.position.set(0, 1.75, -18);
            grp.add(consoleDesk);
            safeRegisterSubWorldBox(worldId, ox - 8, ox + 8, oz - 20.5, oz - 15.5, 24, cfg.floorY);

            addWallBloodStreaks(grp, -20, -20.4, 0, 4);
            buildFallenSoldierBody(grp, -14, -12, 1.2);
        } else if (worldId === 'west_wing') {
            [-32, 0, 32].forEach((zOff, idx) => {
                buildAlienStasisPod(grp, -28, 5.5, zOff, idx);
                safeRegisterSubWorldBox(worldId, ox - 32.5, ox - 23.5, oz + zOff - 4.5, oz + zOff + 4.5, 24, cfg.floorY);
            });
            addSeg(18, 22, 4, 36);
            addSeg(18, -22, 4, 36);

            addWallBloodStreaks(grp, -23.4, 0, -Math.PI / 2, 5);
            buildFallenSoldierBody(grp, -18, 6, 0.4);
            buildFallenSoldierBody(grp, -16, -18, -0.9);
        }
    }

    if (typeof createStationSign === 'function') {
        const bannerPlacement = getSubWorldBannerPlacement(worldId);
        const banner = createStationSign(cfg.name, cfg.subtitle, `#${cfg.accentColor.toString(16).padStart(6, '0')}`);
        banner.scale.set(1.5, 1.5, 1);
        banner.position.set(bannerPlacement.x, bannerPlacement.y, bannerPlacement.z);
        banner.rotation.y = bannerPlacement.rotY;
        grp.add(banner);
    }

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

    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.interactables.push({
            id: `return_${worldId}`,
            pos: returnWorldPos,
            radius: 6.5,
            label: `[R] RETURN TO TARDIS HUB FROM ${cfg.name}`,
            action: () => exitSubWorld(worldId)
        });
    }

    scene.add(grp);
    if (typeof subWorldGroups !== 'undefined') subWorldGroups[worldId] = grp;
}

function enterSubWorld(worldId) {
    const cfg = typeof SPACE_SUB_WORLDS !== 'undefined' ? SPACE_SUB_WORLDS[worldId] : null;
    if (!cfg || typeof soldierGroup === 'undefined' || !soldierGroup) return;

    buildSubWorld(worldId);
    if (typeof spaceInteriorActive !== 'undefined') spaceInteriorActive = true;
    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.activeSubWorld = worldId;
        spaceStationState.currentZone = worldId.toUpperCase();
    }

    if (typeof scene !== 'undefined' && scene) {
        scene.background = new THREE.Color(cfg.skyColor);
        scene.fog = new THREE.FogExp2(cfg.skyColor, worldId === 'east_wing' ? 0.0001 : 0.002);
    }

    if (worldId === 'east_wing') {
        soldierGroup.position.set(cfg.origin.x, cfg.floorY, cfg.origin.z + 60);
    } else {
        soldierGroup.position.set(
            cfg.origin.x + cfg.spawnOffset.x,
            cfg.floorY,
            cfg.origin.z + cfg.spawnOffset.z
        );
    }
    if (typeof yaw !== 'undefined') yaw = 0;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, 0, 0);

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(cfg.name, cfg.subtitle, `#${cfg.accentColor.toString(16).padStart(6, '0')}`, 'rgba(5, 16, 26, 0.95)');
    }
}

function exitSubWorld(worldId) {
    const subWorlds = typeof SPACE_SUB_WORLDS !== 'undefined' ? SPACE_SUB_WORLDS : null;
    const cfg = subWorlds ? (subWorlds[worldId] || subWorlds.bridge) : null;
    if (!cfg || typeof soldierGroup === 'undefined' || !soldierGroup) return;

    const floorY = typeof SPACE_INTERIOR_FLOOR_Y !== 'undefined' ? SPACE_INTERIOR_FLOOR_Y : 2000;

    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.activeSubWorld = null;
        spaceStationState.currentZone = 'TARDIS_FOYER';
    }
    if (typeof spaceInteriorActive !== 'undefined') spaceInteriorActive = true;

    if (typeof scene !== 'undefined' && scene) {
        scene.background = new THREE.Color(0x010308);
        scene.fog = new THREE.FogExp2(0x010308, 0.00045);
    }

    soldierGroup.position.set(cfg.returnPos.x, floorY, cfg.returnPos.z);
    if (typeof yaw !== 'undefined') yaw = cfg.returnYaw;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, cfg.returnYaw, 0);

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner('RETURNED TO TARDIS HUB', 'THREE SPACECRAFT WARP HATCHES READY', '#00ffff', 'rgba(0, 20, 32, 0.95)');
    }
}

function enterTardisInterior() {
    if (typeof currentMap !== 'undefined' && currentMap !== 'space') return;

    const airlockPos = typeof SPACE_AIRLOCK_POS !== 'undefined' ? SPACE_AIRLOCK_POS : new THREE.Vector3(0, 326, -45);
    const floorY = typeof SPACE_INTERIOR_FLOOR_Y !== 'undefined' ? SPACE_INTERIOR_FLOOR_Y : 2000;
    const interiorOrigin = typeof SPACE_INTERIOR_ORIGIN !== 'undefined' ? SPACE_INTERIOR_ORIGIN : new THREE.Vector3(0, 2000, -180);

    if (typeof controlMode !== 'undefined' && (controlMode === 'jet' || controlMode === 'heli')) {
        const aircraft = controlMode === 'jet' ? singleJet : singleHeli;
        if (aircraft && typeof parkAircraftOnGround === 'function') {
            parkAircraftOnGround(aircraft, airlockPos.x - 18, airlockPos.z + 14);
        }
        if (typeof soldierGroup !== 'undefined' && soldierGroup) {
            soldierGroup.visible = true;
            controlMode = 'soldier';
            if (typeof attachCameraToRig === 'function') {
                attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
            }
        }
    }

    if (typeof controlMode === 'undefined' || controlMode !== 'soldier' || typeof soldierGroup === 'undefined' || !soldierGroup) {
        if (typeof showEntryBanner === 'function') {
            showEntryBanner(
                'ON-FOOT AIRLOCK REQUIRED',
                'EXIT VEHICLE & WALK INTO THE TARDIS AIRLOCK TO ENTER',
                '#ffaa00',
                'rgba(28, 16, 0, 0.94)'
            );
        }
        return;
    }

    buildTardisPocketInterior();
    if (typeof spaceInteriorActive !== 'undefined') spaceInteriorActive = true;
    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.activeSubWorld = null;
        spaceStationState.currentZone = 'TARDIS_FOYER';
    }

    soldierGroup.position.set(
        interiorOrigin.x,
        floorY,
        interiorOrigin.z + 44
    );
    if (typeof yaw !== 'undefined') yaw = 0;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, 0, 0);

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof updateMobileControlVisibility === 'function') updateMobileControlVisibility();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'BREACH DETECTED — ALIEN AFTERMATH',
            'CHECK WOUNDED SOLDIER [R] // THREE SPACECRAFT HATCHES AHEAD',
            '#ff3b30',
            'rgba(28, 4, 8, 0.95)'
        );
    }
}

function exitTardisInterior() {
    if (typeof spaceInteriorActive !== 'undefined' && !spaceInteriorActive) return;
    if (typeof controlMode !== 'undefined' && controlMode !== 'soldier') return;
    if (typeof soldierGroup === 'undefined' || !soldierGroup) return;

    const airlockPos = typeof SPACE_AIRLOCK_POS !== 'undefined' ? SPACE_AIRLOCK_POS : new THREE.Vector3(0, 326, -45);
    const deckY = typeof SPACE_DECK_Y !== 'undefined' ? SPACE_DECK_Y : 326;

    if (typeof spaceInteriorActive !== 'undefined') spaceInteriorActive = false;
    if (typeof spaceStationState !== 'undefined') {
        spaceStationState.activeSubWorld = null;
        spaceStationState.currentZone = 'EXTERIOR_DECK';
    }

    soldierGroup.position.set(
        airlockPos.x,
        deckY,
        airlockPos.z + 7.5
    );
    if (typeof yaw !== 'undefined') yaw = Math.PI;
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, Math.PI, 0);

    if (typeof updateStatusHud === 'function') updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'EXITED TO ALPHA-9 DECK',
            'RETURNED TO EXTERIOR STATION PLATFORM',
            '#20c20e',
            'rgba(4, 22, 8, 0.94)'
        );
    }
}

const _baseBuildSpaceStation = typeof buildSpaceStation === 'function' ? buildSpaceStation : function () {};
buildSpaceStation = function () {
    _baseBuildSpaceStation();
    buildSpaceAirlockPortal();
    buildBlackedOutSpaceCraft();
};
