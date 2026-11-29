// =========================================================================
// SPACE STATION, TARDIS INTERIOR & SUB-WORLD INTERACTION & COLLISION LOOP
// =========================================================================

function getSpaceInteractableAtPos(pos) {
    if (!pos) return null;

    if (typeof spaceInteriorActive !== 'undefined' && !spaceInteriorActive) {
        const airlockPos = typeof SPACE_AIRLOCK_POS !== 'undefined'
            ? SPACE_AIRLOCK_POS
            : new THREE.Vector3(0, (typeof SPACE_DECK_Y !== 'undefined' ? SPACE_DECK_Y : 326), -45);
        const distAirlock = pos.distanceTo(airlockPos);
        if (distAirlock <= 60 && typeof enterTardisInterior === 'function') {
            return {
                id: 'tardis_airlock_enter',
                label: '[R] ENTER SPACE STATION / TARDIS BAY',
                action: () => enterTardisInterior()
            };
        }
        return null;
    }

    if (typeof spaceStationState === 'undefined' || !Array.isArray(spaceStationState.interactables)) {
        return null;
    }

    let best = null;
    let bestDist = Infinity;
    for (const item of spaceStationState.interactables) {
        if (!item || !item.pos) continue;
        if (item.id && item.id.startsWith('return_')) {
            const expectedWorld = item.id.replace('return_', '');
            if (spaceStationState.activeSubWorld !== expectedWorld) continue;
        } else if (spaceStationState.activeSubWorld) {
            if (
                spaceStationState.activeSubWorld === 'east_wing' &&
                (item.id === 'east_crewman_check' || item.id === 'hangar_door_button' || item.id === 'board_hangar_jet')
            ) {
                // Allowed in east_wing
            } else {
                continue;
            }
        }
        const d = pos.distanceTo(item.pos);
        if (d <= (item.radius || 6.5) && d < bestDist) {
            best = item;
            bestDist = d;
        }
    }
    return best;
}

function handleSpaceInteract() {
    if (typeof currentMap !== 'undefined' && currentMap === 'space') {
        if (typeof spaceInteriorActive === 'undefined' || !spaceInteriorActive) {
            if (typeof enterTardisInterior === 'function') {
                enterTardisInterior();
                return true;
            }
        }
    }

    const pos = typeof getActivePlayerPos === 'function' ? getActivePlayerPos() : null;
    if (!pos) return false;
    const item = getSpaceInteractableAtPos(pos);
    if (!item || typeof item.action !== 'function') return false;
    item.action();
    return true;
}

function pushPointOutOfBoxXZ(pt, b, radius) {
    const closestX = Math.max(b.minX, Math.min(pt.x, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(pt.z, b.maxZ));
    const dx = pt.x - closestX;
    const dz = pt.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq === 0 && pt.x >= b.minX && pt.x <= b.maxX && pt.z >= b.minZ && pt.z <= b.maxZ) {
        const penLeft = Math.abs(pt.x - b.minX);
        const penRight = Math.abs(b.maxX - pt.x);
        const penBack = Math.abs(pt.z - b.minZ);
        const penFront = Math.abs(b.maxZ - pt.z);
        const minPen = Math.min(penLeft, penRight, penBack, penFront);

        if (minPen === penLeft) {
            pt.x = b.minX - radius;
        } else if (minPen === penRight) {
            pt.x = b.maxX + radius;
        } else if (minPen === penBack) {
            pt.z = b.minZ - radius;
        } else {
            pt.z = b.maxZ + radius;
        }
        return;
    }

    if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const push = radius - dist;
        pt.x += (dx / dist) * push;
        pt.z += (dz / dist) * push;
    }
}

function resolveSpaceCollisions(prevPos, nextPos, radius = 1.6) {
    const doorLocalZ = typeof HANGAR_DOOR_LOCAL_Z !== 'undefined' ? HANGAR_DOOR_LOCAL_Z : -94;

    if (
        typeof hangarDoorOpen !== 'undefined' &&
        hangarDoorOpen &&
        typeof controlMode !== 'undefined' &&
        controlMode === 'jet' &&
        typeof SPACE_SUB_WORLDS !== 'undefined' &&
        SPACE_SUB_WORLDS.east_wing
    ) {
        const eastOrigin = SPACE_SUB_WORLDS.east_wing.origin;
        const inHangarCorridor =
            Math.abs(nextPos.x - eastOrigin.x) < 20 &&
            nextPos.z < eastOrigin.z + doorLocalZ + 6;
        if (inHangarCorridor) {
            return nextPos.clone();
        }
    }

    let boundsList = typeof spaceStationColliders !== 'undefined' ? spaceStationColliders : [];

    if (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive) {
        if (
            typeof spaceStationState !== 'undefined' &&
            spaceStationState.activeSubWorld &&
            typeof subWorldColliders !== 'undefined' &&
            subWorldColliders[spaceStationState.activeSubWorld]
        ) {
            boundsList = subWorldColliders[spaceStationState.activeSubWorld];
        } else if (typeof spaceInteriorColliders !== 'undefined') {
            boundsList = spaceInteriorColliders;
        }
    }

    const dist = prevPos.distanceTo(nextPos);
    const steps = Math.max(1, Math.ceil(dist / 0.5));
    const current = prevPos.clone();

    for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        current.x = THREE.MathUtils.lerp(prevPos.x, nextPos.x, t);
        current.z = THREE.MathUtils.lerp(prevPos.z, nextPos.z, t);
        current.y = THREE.MathUtils.lerp(prevPos.y, nextPos.y, t);

        for (let pass = 0; pass < 2; pass++) {
            for (const b of boundsList) {
                if (typeof b.minY === 'number' && typeof b.maxY === 'number') {
                    if (current.y < b.minY || current.y > b.maxY) continue;
                }
                pushPointOutOfBoxXZ(current, b, radius);
            }
        }
    }

    current.y = nextPos.y;
    return current;
}

function updateSpaceGame(dt) {
    const t = performance.now() * 0.002;
    const doorLocalZ = typeof HANGAR_DOOR_LOCAL_Z !== 'undefined' ? HANGAR_DOOR_LOCAL_Z : -94;

    if (typeof spaceAirlockBeacon !== 'undefined' && spaceAirlockBeacon) {
        spaceAirlockBeacon.rotation.z = t * 1.4;
    }

    if (typeof spaceCoreMesh !== 'undefined' && spaceCoreMesh) {
        spaceCoreMesh.rotation.y = t * 0.9;
        const pulse = 1 + Math.sin(t * 2.5) * 0.06;
        spaceCoreMesh.scale.set(pulse, 1, pulse);
    }

    if (typeof tardisPortalBeacons !== 'undefined') {
        for (let i = 0; i < tardisPortalBeacons.length; i++) {
            tardisPortalBeacons[i].rotation.z = t * (1.1 + i * 0.25);
        }
    }

    if (typeof hangarDoorOpen !== 'undefined' && typeof hangarDoorProgress !== 'undefined') {
        const targetProg = hangarDoorOpen ? 1 : 0;
        hangarDoorProgress = THREE.MathUtils.lerp(hangarDoorProgress, targetProg, dt * 2.2);

        if (typeof hangarLeftPanel !== 'undefined' && hangarLeftPanel) {
            hangarLeftPanel.position.x = -11 - hangarDoorProgress * 22;
        }
        if (typeof hangarRightPanel !== 'undefined' && hangarRightPanel) {
            hangarRightPanel.position.x = 11 + hangarDoorProgress * 22;
        }
    }

    if (
        typeof currentMap !== 'undefined' &&
        currentMap === 'space' &&
        typeof spaceInteriorActive !== 'undefined' &&
        spaceInteriorActive &&
        typeof spaceStationState !== 'undefined' &&
        spaceStationState.activeSubWorld === 'east_wing' &&
        typeof controlMode !== 'undefined' &&
        controlMode === 'jet' &&
        typeof singleJet !== 'undefined' &&
        singleJet &&
        typeof SPACE_SUB_WORLDS !== 'undefined' &&
        SPACE_SUB_WORLDS.east_wing
    ) {
        const eastOrigin = SPACE_SUB_WORLDS.east_wing.origin;
        if (singleJet.position.z < eastOrigin.z + doorLocalZ - 14) {
            spaceInteriorActive = false;
            spaceStationState.activeSubWorld = null;
            spaceStationState.currentZone = 'DEEP_SPACE_SECTOR';
            if (typeof scene !== 'undefined' && scene) {
                scene.background = new THREE.Color(0x010308);
                scene.fog = new THREE.FogExp2(0x010308, 0.00035);
            }
            if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
            if (typeof showEntryBanner === 'function') {
                showEntryBanner(
                    'EXITED HANGAR INTO DEEP SPACE',
                    'SEARCH FOR THE BLACKED-OUT DERELICT CRAFT',
                    '#ff3b30',
                    'rgba(24, 4, 8, 0.95)'
                );
            }
        }
    }

    if (
        typeof currentMap !== 'undefined' &&
        currentMap === 'space' &&
        typeof derelictShipGroup !== 'undefined' &&
        derelictShipGroup &&
        typeof DERELICT_SHIP_POS !== 'undefined' &&
        typeof derelictShipDetected !== 'undefined' &&
        !derelictShipDetected &&
        typeof getActivePlayerPos === 'function'
    ) {
        const pPos = getActivePlayerPos();
        if (pPos && pPos.distanceTo(DERELICT_SHIP_POS) < 420) {
            derelictShipDetected = true;
            if (typeof showEntryBanner === 'function') {
                showEntryBanner(
                    'MASSIVE BLACKED-OUT CRAFT DETECTED!',
                    'DERELICT HULL AHEAD // READY FOR NEXT CHAPTER',
                    '#ff3b30',
                    'rgba(28, 4, 8, 0.95)'
                );
            }
        }
    }

    if (typeof flickeringSpaceLights !== 'undefined') {
        for (let i = 0; i < flickeringSpaceLights.length; i++) {
            const fl = flickeringSpaceLights[i];
            if (!fl || !fl.light) continue;
            const wave = Math.sin(t * fl.speed + fl.phase) * Math.sin(t * (fl.speed * 0.47) + fl.phase * 1.7);
            const dip = wave < -0.55 ? 0.12 : (wave < -0.15 ? 0.45 : 1.0);
            fl.light.intensity = fl.baseIntensity * dip;
        }
    }

    if (typeof subWorldSpinners !== 'undefined') {
        Object.keys(subWorldSpinners).forEach(worldId => {
            const list = subWorldSpinners[worldId] || [];
            list.forEach(s => {
                if (!s.mesh) return;
                s.mesh.rotation[s.axis] += s.speed * dt;
            });
        });
    }

    if (
        typeof currentMap !== 'undefined' &&
        currentMap === 'space' &&
        typeof spaceStarfield !== 'undefined' &&
        spaceStarfield &&
        spaceStarfield.visible
    ) {
        spaceStarfield.rotation.y += 0.012 * dt;
    }
}
