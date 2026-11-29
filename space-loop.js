// =========================================================================
// SPACE STATION, TARDIS INTERIOR & SUB-WORLD INTERACTION & COLLISION LOOP
// =========================================================================

function getSpaceInteractableAtPos(pos) {
    if (!pos || typeof spaceStationState === 'undefined' || !Array.isArray(spaceStationState.interactables)) {
        return null;
    }

    if (!spaceInteriorActive) {
        const distAirlock = pos.distanceTo(SPACE_AIRLOCK_POS);
        if (distAirlock <= 9.5) {
            return {
                id: 'tardis_airlock_enter',
                label: '[R] ENTER TARDIS STATION INTERIOR',
                action: () => enterTardisInterior()
            };
        }
        return null;
    }

    if (
        spaceStationState.activeSubWorld === 'east_wing' &&
        typeof eastWingDoorState !== 'undefined' &&
        eastWingDoorState.jetActive &&
        controlMode === 'jet'
    ) {
        return {
            id: 'east_wing_jet_launch',
            label: eastWingDoorState.isOpen
                ? '[R] LAUNCH INTO SPACE'
                : '[LOCKED] OPEN EAST DOOR TO LAUNCH',
            action: () => {
                if (typeof launchEastWingJetIntoSpace === 'function') {
                    launchEastWingJetIntoSpace();
                }
            }
        };
    }

    let best = null;
    let bestDist = Infinity;
    for (const item of spaceStationState.interactables) {
        if (!item || !item.pos) continue;
        if (item.id && item.id.startsWith('return_')) {
            const expectedWorld = item.id.replace('return_', '');
            if (spaceStationState.activeSubWorld !== expectedWorld) continue;
        } else if (item.id === 'east_door_panel' && typeof eastWingDoorState !== 'undefined') {
            if (spaceStationState.activeSubWorld !== 'east_wing') continue;
            const cfg = typeof SPACE_SUB_WORLDS !== 'undefined' ? SPACE_SUB_WORLDS.east_wing : null;
            const nearPanel = pos.distanceTo(item.pos) <= (item.radius || 8.5);
            const nearDoor = cfg &&
                Math.abs(pos.x - (cfg.origin.x + 92)) <= 12 &&
                Math.abs(pos.z - cfg.origin.z) <= 16;

            if (nearPanel || nearDoor) {
                const d = Math.min(
                    pos.distanceTo(item.pos),
                    cfg ? Math.hypot(pos.x - (cfg.origin.x + 92), pos.z - cfg.origin.z) : 999
                );
                if (d < bestDist) {
                    best = {
                        ...item,
                        label: eastWingDoorState.isOpen
                            ? '[R / TAP SCREEN] CLOSE EAST BLAST DOOR'
                            : '[R / TAP SCREEN] OPEN EAST BLAST DOOR'
                    };
                    bestDist = d;
                }
            }
            continue;
        } else if (item.id === 'east_wing_jet_board' && typeof eastWingDoorState !== 'undefined') {
            if (spaceStationState.activeSubWorld !== 'east_wing' || controlMode === 'jet') continue;
            const d = pos.distanceTo(item.pos);
            if (d <= (item.radius || 9.0) && d < bestDist) {
                best = {
                    ...item,
                    label: eastWingDoorState.isOpen
                        ? '[R] BOARD EAST WING JET'
                        : '[LOCKED] OPEN EAST DOOR TO UNLOCK JET'
                };
                bestDist = d;
            }
            continue;
        } else if (spaceStationState.activeSubWorld) {
            continue;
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
    const pos = getActivePlayerPos();
    const item = getSpaceInteractableAtPos(pos);
    if (!item || typeof item.action !== 'function') return false;
    item.action();
    return true;
}

function resolveSingleStepCollisions(stepPos, radius = 1.4) {
    const res = stepPos.clone();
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

    for (let pass = 0; pass < 2; pass++) {
        for (const b of boundsList) {
            if (typeof b.minY === 'number' && typeof b.maxY === 'number') {
                if (res.y < b.minY || res.y > b.maxY) continue;
            }

            const closestX = Math.max(b.minX, Math.min(res.x, b.maxX));
            const closestZ = Math.max(b.minZ, Math.min(res.z, b.maxZ));
            const dx = res.x - closestX;
            const dz = res.z - closestZ;
            const distSq = dx * dx + dz * dz;

            if (distSq < radius * radius) {
                if (distSq > 0.000001) {
                    const dist = Math.sqrt(distSq);
                    const push = radius - dist;
                    res.x += (dx / dist) * push;
                    res.z += (dz / dist) * push;
                } else {
                    const penLeft = Math.abs(res.x - b.minX);
                    const penRight = Math.abs(b.maxX - res.x);
                    const penBack = Math.abs(res.z - b.minZ);
                    const penFront = Math.abs(b.maxZ - res.z);
                    const minPen = Math.min(penLeft, penRight, penBack, penFront);

                    if (minPen === penLeft) res.x = b.minX - radius;
                    else if (minPen === penRight) res.x = b.maxX + radius;
                    else if (minPen === penBack) res.z = b.minZ - radius;
                    else res.z = b.maxZ + radius;
                }
            }
        }
    }

    return res;
}

function resolveSpaceCollisions(prevPos, nextPos, radius = 1.4) {
    if (
        typeof mothershipInteriorActive !== 'undefined' &&
        mothershipInteriorActive &&
        typeof resolveMothershipCollisions === 'function'
    ) {
        return resolveMothershipCollisions(prevPos, nextPos, radius);
    }

    if (
        typeof isNearMothershipExterior === 'function' &&
        isNearMothershipExterior() &&
        typeof resolveMothershipCollisions === 'function'
    ) {
        return resolveMothershipCollisions(prevPos, nextPos, radius);
    }

    const start = prevPos ? prevPos.clone() : nextPos.clone();
    const totalDx = nextPos.x - start.x;
    const totalDz = nextPos.z - start.z;
    const totalDist = Math.hypot(totalDx, totalDz);

    const maxStep = 0.45;
    const steps = Math.max(1, Math.ceil(totalDist / maxStep));
    let curr = start.clone();
    curr.y = nextPos.y;

    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        curr.x = start.x + totalDx * t;
        curr.z = start.z + totalDz * t;
        curr = resolveSingleStepCollisions(curr, radius);
    }

    return curr;
}

function updateSpaceGame(dt) {
    const t = performance.now() * 0.002;

    if (typeof eastWingDoorState !== 'undefined' && eastWingDoorState.mesh) {
        const targetY = eastWingDoorState.isOpen ? eastWingDoorState.openY : eastWingDoorState.closedY;
        eastWingDoorState.currentY = THREE.MathUtils.lerp(
            eastWingDoorState.currentY,
            targetY,
            Math.min(1, dt * 4.5)
        );
        eastWingDoorState.mesh.position.y = eastWingDoorState.currentY;
    }

    if (
        typeof eastWingDoorState !== 'undefined' &&
        eastWingDoorState.jetGroup &&
        typeof spaceInteriorActive !== 'undefined' &&
        spaceInteriorActive &&
        typeof spaceStationState !== 'undefined' &&
        spaceStationState.activeSubWorld === 'east_wing'
    ) {
        eastWingDoorState.jetGroup.visible = !(eastWingDoorState.jetActive && controlMode === 'jet');
        if (eastWingDoorState.lockBeaconMesh) {
            eastWingDoorState.lockBeaconMesh.position.y = 4.2 + Math.sin(t * 2.2) * 0.2;
        }
    }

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

    if (typeof subWorldSpinners !== 'undefined') {
        Object.keys(subWorldSpinners).forEach(worldId => {
            const list = subWorldSpinners[worldId] || [];
            list.forEach(s => {
                if (!s.mesh) return;
                s.mesh.rotation[s.axis] += s.speed * dt;
            });
        });
    }

    if (typeof westWingAliens !== 'undefined') {
        for (let i = 0; i < westWingAliens.length; i++) {
            const a = westWingAliens[i];
            if (!a || !a.rig) continue;
            a.rig.position.y = a.baseY + Math.sin(t * 1.4 + a.phase) * 0.22;
            if (a.head) {
                a.head.rotation.y = Math.sin(t * 0.9 + a.phase) * 0.25;
            }
        }
    }

    if (currentMap === 'space' && typeof spaceStarfield !== 'undefined' && spaceStarfield && spaceStarfield.visible) {
        spaceStarfield.rotation.y += 0.012 * dt;
    }
}
