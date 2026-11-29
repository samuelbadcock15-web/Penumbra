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

    let best = null;
    let bestDist = Infinity;
    for (const item of spaceStationState.interactables) {
        if (!item || !item.pos) continue;
        if (item.id && item.id.startsWith('return_')) {
            const expectedWorld = item.id.replace('return_', '');
            if (spaceStationState.activeSubWorld !== expectedWorld) continue;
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

    const res = nextPos.clone();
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
            const dist = Math.sqrt(distSq) || 0.001;
            const push = radius - dist;
            res.x += (dx / dist) * push;
            res.z += (dz / dist) * push;
        }
    }

    return res;
}

function updateSpaceGame(dt) {
    const t = performance.now() * 0.002;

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

    if (currentMap === 'space' && typeof spaceStarfield !== 'undefined' && spaceStarfield && spaceStarfield.visible) {
        spaceStarfield.rotation.y += 0.012 * dt;
    }
}
