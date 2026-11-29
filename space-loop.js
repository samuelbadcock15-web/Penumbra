// =========================================================================
// SPACE STATION, TARDIS INTERIOR & SUB-WORLD INTERACTION & COLLISION LOOP
// =========================================================================

function getSpaceInteractableAtPos(pos) {
    if (!pos || typeof spaceStationState === 'undefined' || !Array.isArray(spaceStationState.interactables)) {
        return null;
    }

    if (!spaceInteriorActive) {
        const distAirlock = pos.distanceTo(SPACE_AIRLOCK_POS);
        if (distAirlock <= 11.5) {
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
    const pos = typeof getActivePlayerPos === 'function'
        ? getActivePlayerPos()
        : (typeof soldierGroup !== 'undefined' && soldierGroup ? soldierGroup.position : null);
    const item = getSpaceInteractableAtPos(pos);
    if (!item || typeof item.action !== 'function') return false;
    item.action();
    return true;
}

function resolveSpaceCollisions(prevPos, nextPos, radius = 1.35) {
    const res = nextPos.clone();
    let boundsList = typeof spaceStationColliders !== 'undefined' ? spaceStationColliders : [];

    if (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive) {
        if (
            typeof spaceStationState !== 'undefined' &&
            spaceStationState.activeSubWorld &&
            typeof subWorldColliders !== 'undefined' &&
            Array.isArray(subWorldColliders[spaceStationState.activeSubWorld])
        ) {
            boundsList = subWorldColliders[spaceStationState.activeSubWorld];
        } else if (typeof spaceInteriorColliders !== 'undefined') {
            boundsList = spaceInteriorColliders;
        }
    }

    for (let pass = 0; pass < 2; pass++) {
        for (const b of boundsList) {
            if (!b) continue;
            if (typeof b.minY === 'number' && typeof b.maxY === 'number') {
                if (res.y < b.minY - 4 || res.y > b.maxY + 4) continue;
            }

            const closestX = Math.max(b.minX, Math.min(res.x, b.maxX));
            const closestZ = Math.max(b.minZ, Math.min(res.z, b.maxZ));
            const dx = res.x - closestX;
            const dz = res.z - closestZ;
            const distSq = dx * dx + dz * dz;

            if (distSq < radius * radius) {
                const dist = Math.sqrt(distSq);
                if (dist > 0.0001) {
                    const push = radius - dist;
                    res.x += (dx / dist) * push;
                    res.z += (dz / dist) * push;
                } else {
                    res.x = prevPos.x;
                    res.z = prevPos.z;
                }
            }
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

    if (typeof currentMap !== 'undefined' && currentMap === 'space' && typeof spaceStarfield !== 'undefined' && spaceStarfield && spaceStarfield.visible) {
        spaceStarfield.rotation.y += 0.012 * dt;
    }
}
