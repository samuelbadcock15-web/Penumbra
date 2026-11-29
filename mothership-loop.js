// =========================================================================
// MOTHERSHIP INTERACTION, SUB-STEPPED COLLISION & ANIMATION LOOP
// =========================================================================

function isNearMothershipExterior() {
    if (typeof currentMap === 'undefined' || currentMap !== 'space') return false;
    if (mothershipInteriorActive) return false;
    if (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive) return false;
    if (typeof MOTHERSHIP_CENTER === 'undefined') return false;

    const pos = getActivePlayerPos();
    if (!pos) return false;
    return pos.distanceTo(MOTHERSHIP_CENTER) <= 620;
}

function getMothershipInteractableAtPos(pos) {
    if (!pos || typeof currentMap === 'undefined' || currentMap !== 'space') return null;

    if (mothershipInteriorActive) {
        let best = null;
        let bestDist = Infinity;
        for (const item of mothershipState.interactables) {
            if (!item || !item.pos) continue;
            const d = pos.distanceTo(item.pos);
            if (d <= (item.radius || 8.0) && d < bestDist) {
                best = item;
                bestDist = d;
            }
        }
        return best;
    }

    if (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive) {
        return null;
    }

    buildStealthMothership();
    const distAirlock = pos.distanceTo(MOTHERSHIP_AIRLOCK_POS);
    const onDorsalDeck =
        Math.abs(pos.x - MOTHERSHIP_CENTER.x) <= 265 &&
        Math.abs(pos.z - MOTHERSHIP_CENTER.z) <= 365 &&
        Math.abs(pos.y - MOTHERSHIP_DECK_Y) <= 45;

    if (distAirlock <= 45.0 || onDorsalDeck) {
        return {
            id: 'mothership_airlock_enter',
            label: '[R] ENTER MOTHERSHIP AIRLOCK',
            action: () => enterMothershipInterior()
        };
    }

    return null;
}

function handleMothershipInteract() {
    const pos = getActivePlayerPos();
    const item = getMothershipInteractableAtPos(pos);
    if (!item || typeof item.action !== 'function') return false;
    item.action();
    return true;
}

function resolveSingleStepMothershipCollisions(stepPos, radius = 1.4) {
    const res = stepPos.clone();
    const boundsList = mothershipInteriorActive
        ? mothershipInteriorColliders
        : mothershipColliders;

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

function resolveMothershipCollisions(prevPos, nextPos, radius = 1.4) {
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
        curr = resolveSingleStepMothershipCollisions(curr, radius);
    }

    return curr;
}

function updateMothershipGame(dt) {
    const t = performance.now() * 0.002;

    if (mothershipAirlockBeacon) {
        mothershipAirlockBeacon.rotation.z = t * 1.2;
    }

    if (mothershipCoreRing) {
        mothershipCoreRing.rotation.z = t * 1.6;
    }

    if (mothershipCoreBeacon) {
        const s = 1 + Math.sin(t * 3.0) * 0.12;
        mothershipCoreBeacon.scale.set(s, s, s);
    }
}
