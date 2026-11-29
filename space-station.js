// =========================================================================
// ORBITAL SPACE STATION DECK, TARDIS INTERIOR & WARP SUB-WORLDS BUILDER
// =========================================================================

function addSolidBox(parentGroup, colliderFn, x, y, z, w, h, d, material, baseY = SPACE_INTERIOR_FLOOR_Y, castShadow = true, receiveShadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parentGroup.add(mesh);

    if (typeof colliderFn === 'function') {
        colliderFn(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h, baseY);
    }
    return mesh;
}

function buildPerimeterRoom(group, colliderFn, cx, floorY, cz, halfSize, wallHeight, wallMat, floorMat) {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(halfSize * 2 + 4, 2, halfSize * 2 + 4), floorMat);
    floor.position.set(cx, floorY - 1, cz);
    floor.receiveShadow = true;
    group.add(floor);

    const t = 3.0;
    addSolidBox(group, colliderFn, cx, floorY + wallHeight / 2, cz - halfSize, halfSize * 2 + t, wallHeight, t, wallMat, floorY);
    addSolidBox(group, colliderFn, cx, floorY + wallHeight / 2, cz + halfSize, halfSize * 2 + t, wallHeight, t, wallMat, floorY);
    addSolidBox(group, colliderFn, cx - halfSize, floorY + wallHeight / 2, cz, t, wallHeight, halfSize * 2 + t, wallMat, floorY);
    addSolidBox(group, colliderFn, cx + halfSize, floorY + wallHeight / 2, cz, t, wallHeight, halfSize * 2 + t, wallMat, floorY);
}

function createWarpPadVisual(worldPos, colorHex, facingYaw = 0, floorY = SPACE_INTERIOR_FLOOR_Y) {
    const grp = new THREE.Group();
    grp.position.set(worldPos.x, floorY, worldPos.z);
    grp.rotation.y = facingYaw;

    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 4.6, 0.45, 24),
        new THREE.MeshStandardMaterial({ color: 0x101c24, metalness: 0.75, roughness: 0.3 })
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
            opacity: 0.34,
            side: THREE.DoubleSide
        })
    );
    vortex.position.y = 2.6;
    grp.add(vortex);

    const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.4, 4),
        new THREE.MeshBasicMaterial({ color: colorHex })
    );
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 5.5, 0);
    grp.add(arrow);

    scene.add(grp);
    tardisPortalBeacons.push(ring);
    return grp;
}

function ensureSpaceLighting() {
    if (!scene) return;
    const hasAmbient = scene.children.some(obj => obj.isAmbientLight);
    if (!hasAmbient) {
        scene.add(new THREE.AmbientLight(0x93c5fd, 1.1));
    }
    const hasDir = scene.children.some(obj => obj.isDirectionalLight);
    if (!hasDir) {
        const dir = new THREE.DirectionalLight(0xffffff, 1.4);
        dir.position.set(40, 120, 60);
        scene.add(dir);
    }
}

function buildOrbitalSpaceStation() {
    if (spaceStationBuilt && spaceStationGroup) return;
    spaceStationBuilt = true;
    spaceStationColliders = [];

    const grp = new THREE.Group();
    spaceStationGroup = grp;
    scene.add(grp);

    const cx = SPACE_STATION_CENTER ? SPACE_STATION_CENTER.x : 0;
    const fy = SPACE_DECK_Y;
    const cz = SPACE_STATION_CENTER ? SPACE_STATION_CENTER.z : 0;

    // Main station landing deck
    const deck = new THREE.Mesh(
        new THREE.BoxGeometry(160, 4, 160),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 })
    );
    deck.position.set(cx, fy - 2, cz);
    deck.receiveShadow = true;
    grp.add(deck);

    // Glowing deck border trim
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x20c20e });
    const nTrim = new THREE.Mesh(new THREE.BoxGeometry(160, 0.3, 1), trimMat);
    nTrim.position.set(cx, fy + 0.15, cz - 79.5);
    const sTrim = new THREE.Mesh(new THREE.BoxGeometry(160, 0.3, 1), trimMat);
    sTrim.position.set(cx, fy + 0.15, cz + 79.5);
    grp.add(nTrim, sTrim);

    // Airlock bulkhead & glowing door at SPACE_AIRLOCK_POS
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    const doorMat = new THREE.MeshStandardMaterial({
        color: 0x00ffff,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
        metalness: 0.4,
        roughness: 0.2
    });

    const ax = SPACE_AIRLOCK_POS.x;
    const az = SPACE_AIRLOCK_POS.z;

    // Left and right bulkhead walls around airlock door
    addSolidBox(grp, (minX, maxX, minZ, maxZ, h, bY) => {
        spaceStationColliders.push({ minX, maxX, minZ, maxZ, minY: bY - 6, maxY: bY + h + 6 });
    }, ax - 14, fy + 6, az - 3, 20, 12, 2.5, wallMat, fy);

    addSolidBox(grp, (minX, maxX, minZ, maxZ, h, bY) => {
        spaceStationColliders.push({ minX, maxX, minZ, maxZ, minY: bY - 6, maxY: bY + h + 6 });
    }, ax + 14, fy + 6, az - 3, 20, 12, 2.5, wallMat, fy);

    // Header above airlock door
    const header = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3, 2.5), wallMat);
    header.position.set(ax, fy + 10.5, az - 3);
    grp.add(header);

    // Visible TARDIS / Airlock door frame & glowing panel
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.8, 0.8), doorMat);
    doorPanel.position.set(ax, fy + 4.4, az - 3);
    grp.add(doorPanel);

    // Spinning airlock beacon above door
    spaceAirlockBeacon = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.22, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0x00ffff })
    );
    spaceAirlockBeacon.position.set(ax, fy + 13.5, az - 3);
    grp.add(spaceAirlockBeacon);

    // Starfield around station
    if (typeof spaceStarfield === 'undefined' || !spaceStarfield) {
        const starCount = 900;
        const positions = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 900;
            positions[i * 3 + 1] = fy + (Math.random() - 0.3) * 500;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 900;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        spaceStarfield = new THREE.Points(
            starGeo,
            new THREE.PointsMaterial({ color: 0xffffff, size: 1.4 })
        );
        scene.add(spaceStarfield);
    }
}

function buildTardisPocketInterior() {
    if (spaceInteriorBuilt) return;
    spaceInteriorBuilt = true;
    spaceInteriorColliders = [];
    spaceStationState.interactables = [];

    const grp = new THREE.Group();
    spaceInteriorGroup = grp;
    scene.add(grp);

    const ox = SPACE_INTERIOR_ORIGIN.x;
    const oy = SPACE_INTERIOR_FLOOR_Y;
    const oz = SPACE_INTERIOR_ORIGIN.z;
    const halfSize = 68;

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x121b28, metalness: 0.45, roughness: 0.55 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1d2d44, metalness: 0.5, roughness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.6, roughness: 0.3 });

    buildPerimeterRoom(grp, registerSpaceInteriorBox, ox, oy, oz, halfSize, 22, wallMat, floorMat);

    spaceCoreMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.4, 16, 16),
        new THREE.MeshStandardMaterial({
            color: 0x60a5fa,
            emissive: 0x1d4ed8,
            emissiveIntensity: 0.85,
            metalness: 0.3,
            roughness: 0.2
        })
    );
    spaceCoreMesh.position.set(ox, oy + 8, oz);
    grp.add(spaceCoreMesh);
    registerSpaceInteriorBox(ox - 2.6, ox + 2.6, oz - 2.6, oz + 2.6, 18, oy);

    const pillarOffsets = [
        [-34, -34],
        [34, -34],
        [-34, 34],
        [34, 34]
    ];
    pillarOffsets.forEach(([px, pz]) => {
        addSolidBox(grp, registerSpaceInteriorBox, ox + px, oy + 10, oz + pz, 4.5, 20, 4.5, trimMat, oy);
    });

    createWarpPadVisual(SPACE_INTERIOR_EXIT_POS, 0x38bdf8, 0, oy);
    spaceStationState.interactables.push({
        id: 'tardis_exit_airlock',
        pos: SPACE_INTERIOR_EXIT_POS.clone(),
        radius: 6.5,
        label: '[R] EXIT TO SPACE DECK',
        action: () => exitTardisInterior()
    });

    const portalFacings = {
        bridge: 0,
        west_wing: Math.PI / 2,
        east_wing: -Math.PI / 2
    };

    Object.values(SPACE_SUB_WORLDS).forEach(cfg => {
        createWarpPadVisual(cfg.portalPos, cfg.accentColor, portalFacings[cfg.id] || 0, oy);
        spaceStationState.interactables.push({
            id: `warp_${cfg.id}`,
            pos: cfg.portalPos.clone(),
            radius: cfg.portalRadius,
            label: cfg.portalLabel,
            action: () => enterSubWorld(cfg.id)
        });
    });
}

function buildSubWorld(worldId) {
    const cfg = SPACE_SUB_WORLDS[worldId];
    if (!cfg || subWorldBuilt[worldId]) return;
    subWorldBuilt[worldId] = true;
    subWorldColliders[worldId] = [];
    subWorldSpinners[worldId] = [];

    const grp = new THREE.Group();
    subWorldGroups[worldId] = grp;
    scene.add(grp);

    const cx = cfg.origin.x;
    const fy = cfg.floorY;
    const cz = cfg.origin.z;
    const halfSize = 68;
    const regFn = (minX, maxX, minZ, maxZ, h, bY) => registerSubWorldBox(worldId, minX, maxX, minZ, maxZ, h, bY);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.5, roughness: 0.5 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.5, roughness: 0.45 });
    const accentMat = new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.accentColor,
        emissiveIntensity: 0.35,
        metalness: 0.4,
        roughness: 0.35
    });

    buildPerimeterRoom(grp, regFn, cx, fy, cz, halfSize, 22, wallMat, floorMat);

    const spinner = new THREE.Mesh(
        new THREE.TorusGeometry(6.5, 0.45, 12, 32),
        accentMat
    );
    spinner.position.set(cx, fy + 7.5, cz);
    grp.add(spinner);
    subWorldSpinners[worldId].push({ mesh: spinner, axis: 'y', speed: 1.1 });

    addSolidBox(grp, regFn, cx, fy + 2.5, cz, 5, 5, 5, wallMat, fy);

    const blockOffsets = [
        [-24, -18],
        [24, -18],
        [-24, 18],
        [24, 18]
    ];
    blockOffsets.forEach(([bx, bz]) => {
        addSolidBox(grp, regFn, cx + bx, fy + 2.2, cz + bz, 7, 4.4, 4, accentMat, fy);
    });

    const returnPadPos = new THREE.Vector3(
        cx + cfg.spawnOffset.x,
        fy,
        cz + cfg.spawnOffset.z
    );
    createWarpPadVisual(returnPadPos, cfg.accentColor, 0, fy);
    spaceStationState.interactables.push({
        id: `return_${worldId}`,
        pos: returnPadPos.clone(),
        radius: 6.5,
        label: '[R] RETURN TO TARDIS CORE',
        action: () => returnFromSubWorld()
    });
}

function setPlayerPositionAndYaw(pos, yaw) {
    if (typeof soldierGroup !== 'undefined' && soldierGroup) {
        soldierGroup.position.copy(pos);
        if (typeof yaw === 'number') {
            soldierGroup.rotation.y = yaw;
        }
        soldierGroup.visible = true;
    }
    if (typeof camera !== 'undefined' && camera) {
        camera.position.set(pos.x, pos.y + 5.2, pos.z + 9.5);
        camera.lookAt(pos.x, pos.y + 2.0, pos.z - 4);
    }
}

function enterSpaceStationMap() {
    currentMap = 'space';
    ensureSpaceLighting();
    buildOrbitalSpaceStation();

    spaceInteriorActive = false;
    spaceStationState.currentZone = 'EXTERIOR_DECK';
    spaceStationState.activeSubWorld = null;

    if (spaceStationGroup) spaceStationGroup.visible = true;
    if (typeof spaceStarfield !== 'undefined' && spaceStarfield) spaceStarfield.visible = true;

    const spawnPos = SPACE_AIRLOCK_POS.clone().add(new THREE.Vector3(0, 0, 8));
    setPlayerPositionAndYaw(spawnPos, 0);

    if (typeof updateVesselHudLabel === 'function') {
        updateVesselHudLabel();
    }
}

function returnToEarthMap() {
    currentMap = 'earth';
    spaceInteriorActive = false;
    spaceStationState.currentZone = 'EXTERIOR_DECK';
    spaceStationState.activeSubWorld = null;

    if (spaceStationGroup) spaceStationGroup.visible = false;
    if (typeof spaceStarfield !== 'undefined' && spaceStarfield) spaceStarfield.visible = false;

    const earthPos = new THREE.Vector3(16, 0, -106);
    setPlayerPositionAndYaw(earthPos, 0);

    if (typeof updateVesselHudLabel === 'function') {
        updateVesselHudLabel();
    }
}

function enterTardisInterior() {
    ensureSpaceLighting();
    buildTardisPocketInterior();
    spaceInteriorActive = true;
    spaceStationState.currentZone = 'TARDIS_INTERIOR';
    spaceStationState.activeSubWorld = null;
    if (spaceStationGroup) {
        spaceStationGroup.visible = false;
    }
    setPlayerPositionAndYaw(SPACE_INTERIOR_EXIT_POS.clone().add(new THREE.Vector3(0, 0, -6)), 0);
    if (typeof updateVesselHudLabel === 'function') {
        updateVesselHudLabel();
    }
}

function exitTardisInterior() {
    ensureSpaceLighting();
    buildOrbitalSpaceStation();
    spaceInteriorActive = false;
    spaceStationState.currentZone = 'EXTERIOR_DECK';
    spaceStationState.activeSubWorld = null;
    if (spaceStationGroup) {
        spaceStationGroup.visible = true;
    }
    setPlayerPositionAndYaw(SPACE_AIRLOCK_POS.clone().add(new THREE.Vector3(0, 0, 6)), 0);
    if (typeof updateVesselHudLabel === 'function') {
        updateVesselHudLabel();
    }
}

function enterSubWorld(worldId) {
    const cfg = SPACE_SUB_WORLDS[worldId];
    if (!cfg) return;
    ensureSpaceLighting();
    buildTardisPocketInterior();
    buildSubWorld(worldId);

    spaceInteriorActive = true;
    spaceStationState.currentZone = worldId.toUpperCase();
    spaceStationState.activeSubWorld = worldId;

    const targetPos = new THREE.Vector3(
        cfg.origin.x + cfg.spawnOffset.x,
        cfg.floorY,
        cfg.origin.z + cfg.spawnOffset.z
    );
    setPlayerPositionAndYaw(targetPos, cfg.returnYaw);
    if (typeof updateVesselHudLabel === 'function') {
        updateVesselHudLabel();
    }
}

function returnFromSubWorld() {
    const activeId = spaceStationState.activeSubWorld;
    const cfg = activeId ? SPACE_SUB_WORLDS[activeId] : null;

    spaceInteriorActive = true;
    spaceStationState.currentZone = 'TARDIS_INTERIOR';
    spaceStationState.activeSubWorld = null;

    if (cfg && cfg.returnPos) {
        setPlayerPositionAndYaw(cfg.returnPos.clone(), cfg.returnYaw);
    } else {
        setPlayerPositionAndYaw(SPACE_INTERIOR_EXIT_POS.clone().add(new THREE.Vector3(0, 0, -6)), 0);
    }
    if (typeof updateVesselHudLabel === 'function') {
        updateVesselHudLabel();
    }
}
