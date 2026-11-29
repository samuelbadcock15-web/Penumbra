// =========================================================================
// SPACE STATION GAMEPLAY LOOP, AIRLOCK INTERACTION & COLLISIONS
// =========================================================================

function getSpaceInteractableAtPos(pos) {
    if (currentMap !== 'space') return null;

    // Exterior airlock portal when on foot outside the TARDIS interior
    if (!spaceInteriorActive && controlMode === 'soldier') {
        if (pos.distanceTo(SPACE_AIRLOCK_POS) < 7.5) {
            return {
                id: 'tardis_airlock_enter',
                label: '[R] ENTER TARDIS STATION INTERIOR',
                action: () => enterTardisInterior()
            };
        }
    }

    // Interior interactables registered in spaceStationState.interactables
    if (spaceInteriorActive && Array.isArray(spaceStationState.interactables)) {
        for (const item of spaceStationState.interactables) {
            if (!item || !item.pos) continue;
            const rad = item.radius || 6.0;
            if (pos.distanceTo(item.pos) <= rad) {
                return item;
            }
        }
    }

    return null;
}

function handleSpaceInteract() {
    if (currentMap !== 'space') return false;
    const pos = getActivePlayerPos();
    const target = getSpaceInteractableAtPos(pos);
    if (target && typeof target.action === 'function') {
        target.action();
        return true;
    }
    return false;
}

function resolveSpaceCollisions(prevPos, nextPos, radius = 1.6) {
    const res = nextPos.clone();
    const boundsList = spaceInteriorActive ? spaceInteriorColliders : spaceStationColliders;

    for (const b of boundsList) {
        if (spaceInteriorActive) {
            if (res.y > b.height) continue;
        } else {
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
    if (currentMap !== 'space') return;

    const nowSec = performance.now() * 0.001;
    if (spaceAirlockBeacon) {
        spaceAirlockBeacon.rotation.z = nowSec * 1.4;
    }
    if (spaceCoreMesh) {
        spaceCoreMesh.rotation.y = nowSec * 0.8;
    }

    const pos = getActivePlayerPos();
    const nextZone = getSpaceInteriorZoneAt(pos);
    if (nextZone !== spaceStationState.currentZone) {
        spaceStationState.currentZone = nextZone;
        if (typeof updateStatusHud === 'function') updateStatusHud();
    }

    // Future alien hook: stays dormant until spaceStationState.aliensEnabled is turned on
    if (spaceStationState.aliensEnabled && Array.isArray(spaceStationState.aliens)) {
        // Reserved for alien AI/spawning once station rooms & gameplay are complete
    }
}
