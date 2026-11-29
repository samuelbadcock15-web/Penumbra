// =========================================================================
// TARDIS POCKET INTERIOR & WARP SUB-WORLDS BUILDER + TRANSITIONS
// =========================================================================

function addSolidBox(parentGroup, colliderFn, x, y, z, w, h, d, material, castShadow = true, receiveShadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parentGroup.add(mesh);

    if (typeof colliderFn === 'function') {
        colliderFn(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h, SPACE_INTERIOR_FLOOR_Y);
    }
    return mesh;
}

function buildPerimeterRoom(group, colliderFn, cx, floorY, cz, halfSize, wallHeight, wallMat, floorMat) {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(halfSize * 2 + 4, 2, halfSize * 2 + 4), floorMat);
    floor.position.set(cx, floorY - 1, cz);
    floor.receiveShadow = true;
    group.add(floor);

    const t = 3.0;
    // North wall (z = cz - halfSize)
    addSolidBox(group, colliderFn, cx, floorY + wallHeight / 2, cz - halfSize, halfSize * 2 + t, wallHeight, t, wallMat);
    // South wall (z = cz + halfSize)
    addSolidBox(group, colliderFn, cx, floorY + wallHeight / 2, cz + halfSize, halfSize * 2 + t, wallHeight, t, wallMat);
    // West wall (x = cx - halfSize)
    addSolidBox(group, colliderFn, cx - halfSize, floorY + wallHeight / 2, cz, t, wallHeight, halfSize * 2 + t, wallMat);
    // East wall (x = cx + halfSize)
    addSolidBox(group, colliderFn, cx + halfSize, floorY + wallHeight / 2, cz, t, wallHeight, halfSize * 2 + t, wallMat);
}

function createWarpPadVisual(worldPos, colorHex, facingYaw = 0) {
    const grp = new THREE.Group();
    grp.position.set(worldPos.x, SPACE_INTERIOR_FLOOR_Y, worldPos.z);
    // Rotate so the portal face/arrow points inward toward the center of the room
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

    // Central TARDIS time-rotor column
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

    // 4 Corner structural pillars
    const pillarOffsets = [
        [-34, -34],
        [34, -34],
        [-34, 34],
        [34, 34]
    ];
    pillarOffsets.forEach(([px, pz]) => {
        addSolidBox(grp, registerSpaceInteriorBox, ox + px, oy + 10, oz + pz, 4.5, 20, 4.5, trimMat);
    });

    // Exit pad back to exterior airlock
    createWarpPadVisual(SPACE_INTERIOR_EXIT_POS, 0x38bdf8, 0);
    spaceStationState.interactables.push({
        id: 'tardis_exit_airlock',
        pos: SPACE_INTERIOR_EXIT_POS.clone(),
        radius: 6.5,
        label: '[R] EXIT TO SPACE DECK',
        action: () => exitTardisInterior()
    });

    // Sub-world portals:
    // North (bridge) faces +Z into room (0)
    // West (west_wing) faces +X into room (+Math.PI / 2)
    // East (east_wing) faces -X into room (-Math.PI / 2)
    const portalFacings = {
        bridge: 0,
        west_wing: Math.PI / 2,
        east_wing: -Math.PI / 2
    };

    Object.values(SPACE_SUB_WORLDS).forEach(cfg => {
        createWarpPadVisual(cfg.portalPos, cfg.accentColor, portalFacings[cfg.id] || 0);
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

    // Center feature & spinning beacon per sub-world
    const spinner = new THREE.Mesh(
        new THREE.TorusGeometry(6.5, 0.45, 12, 32),
        accentMat
    );
    spinner.position.set(cx, fy + 7.5, cz);
    grp.add(spinner);
    subWorldSpinners[worldId].push({ mesh: spinner, axis: 'y', speed: 1.1 });

    addSolidBox(grp, regFn, cx, fy + 2.5, cz, 5, 5, 5, wallMat);

    // Symmetrical tactical consoles / barriers
    const blockOffsets = [
        [-24, -18],
        [24, -18],
        [-24, 18],
        [24, 18]
    ];
    blockOffsets.forEach(([bx, bz]) => {
        addSolidBox(grp, regFn, cx + bx, fy + 2.2, cz + bz, 7, 4.4, 4, accentMat);
    });

    // Return pad back to main TARDIS interior
    const returnPadPos = new THREE.Vector3(
        cx + cfg.spawnOffset.x,
        fy,
        cz + cfg.spawnOffset.z
    );
    createWarpPadVisual(returnPadPos, cfg.accentColor, 0);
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
    }
    if (typeof camera !== 'undefined' && camera && typeof soldierGroup !== 'undefined' && soldierGroup) {
        camera.position.set(pos.x, pos.y + 4.5, pos.z + 8);
    }
}

function enterTardisInterior() {
    buildTardisPocketInterior();
    spaceInteriorActive = true;
    spaceStationState.currentZone = 'TARDIS_INTERIOR';
    spaceStationState.activeSubWorld = null;
    if (typeof spaceStationGroup !== 'undefined' && spaceStationGroup) {
        spaceStationGroup.visible = false;
    }
    setPlayerPositionAndYaw(SPACE_INTERIOR_EXIT_POS.clone().add(new THREE.Vector3(0, 0, -6)), 0);
}

function exitTardisInterior() {
    spaceInteriorActive = false;
    spaceStationState.currentZone = 'EXTERIOR_DECK';
    spaceStationState.activeSubWorld = null;
    if (typeof spaceStationGroup !== 'undefined' && spaceStationGroup) {
        spaceStationGroup.visible = true;
    }
    setPlayerPositionAndYaw(SPACE_AIRLOCK_POS.clone().add(new THREE.Vector3(0, 0, 6)), 0);
}

function enterSubWorld(worldId) {
    const cfg = SPACE_SUB_WORLDS[worldId];
    if (!cfg) return;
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
}
