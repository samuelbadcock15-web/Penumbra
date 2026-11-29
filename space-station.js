// =========================================================================
// EXTERIOR AIRLOCK PORTAL & TARDIS POCKET INTERIOR BUILDER
// =========================================================================

function getSpaceGroundHeightAt(x, z, currentY = 0) {
    if (spaceInteriorActive) {
        // Elevated central core ring platform inside the TARDIS atrium
        const distFromCenter = Math.hypot(x - SPACE_INTERIOR_ORIGIN.x, z - SPACE_INTERIOR_ORIGIN.z);
        if (distFromCenter <= 16 && currentY >= SPACE_INTERIOR_FLOOR_Y + 2.5) {
            return SPACE_INTERIOR_FLOOR_Y + 3.0;
        }
        return SPACE_INTERIOR_FLOOR_Y;
    }

    // Exterior Alpha-9 decks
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
    const localY = (SPACE_AIRLOCK_POS.y - SPACE_STATION_CENTER.y);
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

function buildTardisPocketInterior() {
    if (spaceInteriorBuilt) return;
    spaceInteriorBuilt = true;
    spaceInteriorColliders = [];
    spaceStationState.interactables = [];

    spaceInteriorGroup = new THREE.Group();
    spaceInteriorGroup.position.copy(SPACE_INTERIOR_ORIGIN);

    const ox = SPACE_INTERIOR_ORIGIN.x;
    const oy = SPACE_INTERIOR_ORIGIN.y;
    const oz = SPACE_INTERIOR_ORIGIN.z;

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x131d26, roughness: 0.65, metalness: 0.35 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c2b38, roughness: 0.55, metalness: 0.45 });
    const accentCyan = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x003848, roughness: 0.3 });
    const accentAmber = new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0x382000, roughness: 0.35 });

    // Expansive TARDIS interior floor (220 x 220)
    const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(220, 3, 220), floorMat);
    interiorFloor.position.set(0, -1.5, 0);
    interiorFloor.receiveShadow = true;
    spaceInteriorGroup.add(interiorFloor);
    buildableMeshes.push(interiorFloor);

    // Subtle interior grid for spatial scale
    const innerGrid = new THREE.GridHelper(210, 42, 0x1e485c, 0x0e222c);
    innerGrid.position.y = 0.04;
    spaceInteriorGroup.add(innerGrid);

    // Outer perimeter walls (with doorway gaps into West, East, North Bridge, and South Foyer)
    const wallHeight = 26;
    const wallThick = 3;
    const halfSpan = 105;

    const addWallSegment = (lx, lz, w, d) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMat);
        mesh.position.set(lx, wallHeight / 2, lz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        spaceInteriorGroup.add(mesh);
        registerSpaceInteriorBox(ox + lx - w / 2, ox + lx + w / 2, oz + lz - d / 2, oz + lz + d / 2, wallHeight);
    };

    // North & South outer walls
    addWallSegment(0, -halfSpan, halfSpan * 2 + wallThick, wallThick);
    addWallSegment(0, halfSpan, halfSpan * 2 + wallThick, wallThick);
    // West & East outer walls
    addWallSegment(-halfSpan, 0, wallThick, halfSpan * 2 + wallThick);
    addWallSegment(halfSpan, 0, wallThick, halfSpan * 2 + wallThick);

    // Interior partition pillars & chambers creating distinct TARDIS zones
    // 1. Foyer divider walls (wide central passage)
    addWallSegment(-46, 36, 68, 3);
    addWallSegment(46, 36, 68, 3);

    // 2. Command Bridge bulkhead (North sector)
    addWallSegment(-48, -36, 64, 3);
    addWallSegment(48, -36, 64, 3);

    // 3. West & East Wing corner bulkheads
    addWallSegment(-38, -18, 3, 24);
    addWallSegment(-38, 18, 3, 24);
    addWallSegment(38, -18, 3, 24);
    addWallSegment(38, 18, 3, 24);

    // Central TARDIS Quantum Core Column (at interior origin)
    const corePedestal = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 3, 24), floorMat);
    corePedestal.position.y = 1.5;
    spaceInteriorGroup.add(corePedestal);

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

    // Zone signage inside TARDIS interior
    const foyerSign = createStationSign('AIRLOCK EXIT', 'PRESS [R] TO RETURN TO EXTERIOR DECK', '#00ffff');
    foyerSign.position.set(0, 6.5, 62);
    foyerSign.rotation.y = Math.PI;
    spaceInteriorGroup.add(foyerSign);

    const bridgeSign = createStationSign('COMMAND BRIDGE', 'ALPHA-9 TARDIS CORE SECTOR', '#ffaa00');
    bridgeSign.position.set(0, 7.5, -65);
    spaceInteriorGroup.add(bridgeSign);

    const westSign = createStationSign('WEST HABITATION WING', 'SECTOR WEST // EXPANSION BAY', '#20c20e');
    westSign.position.set(-72, 6.5, 0);
    westSign.rotation.y = Math.PI / 2;
    spaceInteriorGroup.add(westSign);

    const eastSign = createStationSign('EAST ENGINEERING WING', 'SECTOR EAST // EXPANSION BAY', '#20c20e');
    eastSign.position.set(72, 6.5, 0);
    eastSign.rotation.y = -Math.PI / 2;
    spaceInteriorGroup.add(eastSign);

    // Interior point light so rooms read clearly
    const coreLight = new THREE.PointLight(0x00ffff, 2.2, 140);
    coreLight.position.set(0, 16, 0);
    spaceInteriorGroup.add(coreLight);

    // Register TARDIS exit interactable
    spaceStationState.interactables.push({
        id: 'tardis_exit',
        pos: SPACE_INTERIOR_EXIT_POS.clone(),
        radius: 6.5,
        label: '[R] EXIT TARDIS INTERIOR TO ALPHA-9 DECK',
        action: () => exitTardisInterior()
    });

    scene.add(spaceInteriorGroup);
}

function enterTardisInterior() {
    if (currentMap !== 'space' || controlMode !== 'soldier') {
        showEntryBanner(
            'ON-FOOT AIRLOCK REQUIRED',
            'PRESS [R] TO EXIT AIRCRAFT & WALK INTO THE TARDIS AIRLOCK',
            '#ffaa00',
            'rgba(28, 16, 0, 0.94)'
        );
        return;
    }

    buildTardisPocketInterior();
    spaceInteriorActive = true;
    spaceStationState.currentZone = 'TARDIS_FOYER';

    soldierGroup.position.set(
        SPACE_INTERIOR_ORIGIN.x,
        SPACE_INTERIOR_FLOOR_Y,
        SPACE_INTERIOR_ORIGIN.z + 44
    );
    yaw = 0; // Face -Z toward the central core & bridge
    soldierGroup.rotation.order = 'YXZ';
    soldierGroup.rotation.set(0, yaw, 0);

    updateStatusHud();
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    showEntryBanner(
        'ENTERED TARDIS STATION INTERIOR',
        'LARGER ON THE INSIDE // EXPLORE CORE, WINGS & COMMAND BRIDGE',
        '#00ffff',
        'rgba(0, 20, 32, 0.95)'
    );
}

function exitTardisInterior() {
    if (!spaceInteriorActive || controlMode !== 'soldier') return;
    spaceInteriorActive = false;
    spaceStationState.currentZone = 'EXTERIOR_DECK';

    soldierGroup.position.set(
        SPACE_AIRLOCK_POS.x,
        SPACE_DECK_Y,
        SPACE_AIRLOCK_POS.z + 7.5
    );
    yaw = Math.PI; // Face toward the airlock & main deck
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

// Ensure exterior airlock is added whenever buildSpaceStation runs
const _baseBuildSpaceStation = buildSpaceStation;
buildSpaceStation = function () {
    _baseBuildSpaceStation();
    buildSpaceAirlockPortal();
};
