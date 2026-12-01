// =========================================================================
// INPUT HANDLING, MODE SWITCHING, MOVEMENT, SLOT SPIN & ANIMATION LOOP
// =========================================================================

const MAX_EARTH_FLIGHT_ALTITUDE = 135;
let lastCeilingWarningTime = 0;

const EARTH_WORLD_BOUNDS = {
    minX: -420,
    maxX: 420,
    minZ: -420,
    maxZ: 420
};

// Wanted level lock & escape timer state:
// Once wanted >= 1, stars stay active until the player stays outside escapeRadius
// continuously for requiredEscapeTime seconds.
const wantedSystem = {
    stars: 0,
    escapeTimer: 0,
    requiredEscapeTime: 12,
    escapeRadius: 135,
    lastCrimePos: null,
    pursuitActive: false
};

function getWantedStars() {
    if (typeof wantedLevel !== 'undefined' && typeof wantedLevel === 'number') {
        return Math.max(wantedSystem.stars, wantedLevel);
    }
    return wantedSystem.stars;
}

function syncWantedStarsToGlobals(stars) {
    wantedSystem.stars = stars;
    if (typeof wantedLevel !== 'undefined') {
        wantedLevel = stars;
    }
    if (typeof gameState !== 'undefined' && gameState) {
        gameState.wantedLevel = stars;
    }
}

function triggerWantedStar(minStars = 1, originPos = null) {
    const current = getWantedStars();
    const targetStars = Math.max(current, Math.min(5, Math.max(1, Math.floor(minStars))));
    syncWantedStarsToGlobals(targetStars);
    wantedSystem.escapeTimer = 0;
    wantedSystem.pursuitActive = true;

    if (originPos && typeof originPos.x === 'number' && typeof originPos.z === 'number') {
        wantedSystem.lastCrimePos = { x: originPos.x, z: originPos.z };
    } else {
        const pPos = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh)
            ? activeBoardedNpcCar.mesh.position
            : (typeof getActivePlayerPos === 'function' ? getActivePlayerPos() : null);
        if (pPos) {
            wantedSystem.lastCrimePos = { x: pPos.x, z: pPos.z };
        }
    }

    if (typeof onWantedLevelChanged === 'function') {
        onWantedLevelChanged(wantedSystem.stars);
    }
}

function getNearestPoliceDistance(playerPos) {
    if (!playerPos) return Infinity;
    let nearest = Infinity;

    const policeArrays = [
        typeof streetPoliceCars !== 'undefined' && Array.isArray(streetPoliceCars) ? streetPoliceCars : null,
        typeof policeCars !== 'undefined' && Array.isArray(policeCars) ? policeCars : null,
        typeof activePoliceUnits !== 'undefined' && Array.isArray(activePoliceUnits) ? activePoliceUnits : null
    ];

    for (const arr of policeArrays) {
        if (!arr) continue;
        for (const unit of arr) {
            const uPos = unit?.mesh?.position ?? unit?.position;
            if (!uPos || typeof uPos.x !== 'number' || typeof uPos.z !== 'number') continue;
            const d = Math.hypot(uPos.x - playerPos.x, uPos.z - playerPos.z);
            if (d < nearest) nearest = d;
        }
    }

    // If no police unit is within range yet, measure from the crime/pursuit origin
    if (!Number.isFinite(nearest) && wantedSystem.lastCrimePos) {
        nearest = Math.hypot(
            wantedSystem.lastCrimePos.x - playerPos.x,
            wantedSystem.lastCrimePos.z - playerPos.z
        );
    }

    return nearest;
}

function updateWantedLevel(dt, playerPos) {
    const stars = getWantedStars();
    if (stars <= 0) {
        wantedSystem.escapeTimer = 0;
        wantedSystem.pursuitActive = false;
        return;
    }

    // Keep pursuit active whenever wanted >= 1
    wantedSystem.pursuitActive = true;
    if (typeof dispatchPolicePursuit === 'function') {
        dispatchPolicePursuit(stars, playerPos);
    }

    const nearestPoliceDist = getNearestPoliceDistance(playerPos);
    const farEnoughToEscape = nearestPoliceDist >= wantedSystem.escapeRadius;

    if (farEnoughToEscape) {
        wantedSystem.escapeTimer += dt;
        if (wantedSystem.escapeTimer >= wantedSystem.requiredEscapeTime) {
            syncWantedStarsToGlobals(0);
            wantedSystem.escapeTimer = 0;
            wantedSystem.pursuitActive = false;
            if (typeof onWantedLevelChanged === 'function') {
                onWantedLevelChanged(0);
            }
        }
    } else {
        // Still inside pursuit zone: keep stars locked and reset escape countdown
        wantedSystem.escapeTimer = 0;
    }
}

function clampPositionToEarthBounds(pos, radius = 2.0, speedRef = null) {
    if (!pos) return false;
    let clamped = false;
    const minX = EARTH_WORLD_BOUNDS.minX + radius;
    const maxX = EARTH_WORLD_BOUNDS.maxX - radius;
    const minZ = EARTH_WORLD_BOUNDS.minZ + radius;
    const maxZ = EARTH_WORLD_BOUNDS.maxZ - radius;

    if (pos.x < minX) {
        pos.x = minX;
        clamped = true;
    } else if (pos.x > maxX) {
        pos.x = maxX;
        clamped = true;
    }

    if (pos.z < minZ) {
        pos.z = minZ;
        clamped = true;
    } else if (pos.z > maxZ) {
        pos.z = maxZ;
        clamped = true;
    }

    if (clamped && speedRef && typeof speedRef.value === 'number') {
        speedRef.value *= -0.2;
    }
    return clamped;
}

function separateEntityCircles(aPos, aRad, bPos, bRad, weightA = 0.5, weightB = 0.5) {
    if (!aPos || !bPos) return false;
    const dx = bPos.x - aPos.x;
    const dz = bPos.z - aPos.z;
    const dist = Math.hypot(dx, dz);
    const minDist = aRad + bRad;
    if (dist >= minDist) return false;

    const nx = dist > 0.0001 ? dx / dist : 1;
    const nz = dist > 0.0001 ? dz / dist : 0;
    const overlap = minDist - dist;

    aPos.x -= nx * overlap * weightA;
    aPos.z -= nz * overlap * weightA;
    bPos.x += nx * overlap * weightB;
    bPos.z += nz * overlap * weightB;
    return true;
}

function updateBoardedNpcCarPhysics(dt) {
    if (typeof activeBoardedNpcCar === 'undefined' || !activeBoardedNpcCar || !activeBoardedNpcCar.mesh) return;
    if (isAnyOverlayOpen()) return;

    const car = activeBoardedNpcCar;
    const pos = car.mesh.position;
    const radius = car.collisionRadius ?? car.radius ?? 2.3;

    if (!car._prevPhysicsPos) {
        car._prevPhysicsPos = pos.clone();
    }

    const candidate = pos.clone();
    const resolved = resolveHorizontalCollisions(car._prevPhysicsPos, candidate, radius);
    pos.x = resolved.x;
    pos.z = resolved.z;

    const hitObstacle =
        Math.abs(pos.x - candidate.x) > 0.001 ||
        Math.abs(pos.z - candidate.z) > 0.001;

    if (hitObstacle && typeof car.speed === 'number') {
        car.speed *= -0.25;
    }

    const speedBox = typeof car.speed === 'number' ? { value: car.speed } : null;
    clampPositionToEarthBounds(pos, radius, speedBox);
    if (speedBox) car.speed = speedBox.value;

    const floorY = getEffectiveFloorHeight(pos.x, pos.z, pos.y);
    if (typeof floorY === 'number' && Number.isFinite(floorY)) {
        const targetY = floorY + (car.groundOffset ?? 0);
        if (pos.y < targetY) {
            pos.y = targetY;
            car.vy = 0;
        } else {
            pos.y = THREE.MathUtils.lerp(pos.y, targetY, Math.min(1, dt * 18));
        }
    }

    car._prevPhysicsPos.copy(pos);
}

function getAllDrivableOrPilotedVehicles() {
    const list = [];

    if (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh && activeBoardedNpcCar.mesh.visible !== false) {
        list.push({
            obj: activeBoardedNpcCar,
            mesh: activeBoardedNpcCar.mesh,
            radius: activeBoardedNpcCar.collisionRadius ?? activeBoardedNpcCar.radius ?? 2.3,
            height: activeBoardedNpcCar.height ?? 2.4,
            getSpeed: () => Math.abs(activeBoardedNpcCar.speed ?? 0),
            applyImpactDrag: (factor) => {
                if (typeof activeBoardedNpcCar.speed === 'number') {
                    activeBoardedNpcCar.speed *= factor;
                }
            }
        });
    }

    if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.visible !== false && controlMode === 'vehicle') {
        list.push({
            obj: playerGroup,
            mesh: playerGroup,
            radius: 2.3,
            height: 2.6,
            getSpeed: () => {
                let fwd = 0;
                if (typeof keys !== 'undefined') {
                    if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
                    if (keys['KeyS'] || keys['ArrowDown']) fwd -= 0.7;
                }
                const baseSpeed = typeof boatSpeed === 'number' ? boatSpeed : 1.2;
                return Math.abs(fwd * baseSpeed * 60);
            },
            applyImpactDrag: (factor) => {
                if (typeof boatSpeed === 'number') {
                    // Keep subtle momentum drag without breaking base tuning
                }
                if (playerGroup.userData && typeof playerGroup.userData.momentumSpeed === 'number') {
                    playerGroup.userData.momentumSpeed *= factor;
                }
            }
        });
    }

    if (typeof singleJet !== 'undefined' && singleJet && singleJet.visible !== false && controlMode === 'jet') {
        list.push({
            obj: singleJet,
            mesh: singleJet,
            radius: 4.5,
            height: 3.2,
            getSpeed: () => Math.abs((typeof jetSpeed === 'number' ? jetSpeed : 0) * 60),
            applyImpactDrag: (factor) => {
                if (typeof jetSpeed === 'number') jetSpeed *= factor;
            }
        });
    }

    if (typeof singleHeli !== 'undefined' && singleHeli && singleHeli.visible !== false && controlMode === 'heli') {
        list.push({
            obj: singleHeli,
            mesh: singleHeli,
            radius: 4.0,
            height: 3.5,
            getSpeed: () => {
                const horiz = Math.abs((typeof heliSpeed === 'number' ? heliSpeed : 0) * 60);
                const vert = Math.abs(typeof heliVerticalSpeed === 'number' ? heliVerticalSpeed : 0);
                return Math.hypot(horiz, vert);
            },
            applyImpactDrag: (factor) => {
                if (typeof heliSpeed === 'number') heliSpeed *= factor;
            }
        });
    }

    return list;
}

function handleVehiclePedestrianCollisions(dt) {
    if (typeof streetPeds === 'undefined' || !Array.isArray(streetPeds) || streetPeds.length === 0) return;

    const vehicles = getAllDrivableOrPilotedVehicles();
    if (vehicles.length === 0) return;

    const minHitSpeed = 3.5; // units/sec required to knock down/launch a pedestrian

    for (const ped of streetPeds) {
        if (!ped || !ped.mesh || ped.mesh.visible === false) continue;

        ped.hitCooldown = Math.max(0, (ped.hitCooldown ?? 0) - dt);
        const pedPos = ped.mesh.position;
        const pedRadius = ped.radius ?? ped.collisionRadius ?? 0.65;

        for (const v of vehicles) {
            const vPos = v.mesh.position;
            const verticalGap = Math.abs(vPos.y - pedPos.y);
            if (verticalGap > v.height + 1.5) continue;

            const dx = pedPos.x - vPos.x;
            const dz = pedPos.z - vPos.z;
            const dist = Math.hypot(dx, dz);
            const minDist = v.radius + pedRadius;

            if (dist < minDist) {
                // Push pedestrian outside the vehicle collision circle so they cannot clip inside
                const nx = dist > 0.0001 ? dx / dist : -Math.sin(v.mesh.rotation.y || 0);
                const nz = dist > 0.0001 ? dz / dist : -Math.cos(v.mesh.rotation.y || 0);
                const overlap = minDist - dist;
                pedPos.x += nx * overlap;
                pedPos.z += nz * overlap;

                // Keep pushed pedestrian out of obstacles
                if (typeof resolveHorizontalCollisions === 'function') {
                    const safePed = resolveHorizontalCollisions(pedPos, pedPos, pedRadius);
                    pedPos.x = safePed.x;
                    pedPos.z = safePed.z;
                }

                const speed = v.getSpeed();
                if (speed >= minHitSpeed && ped.hitCooldown <= 0) {
                    ped.hitCooldown = 0.45;
                    ped.isKnockedDown = true;
                    ped.knockdownTimer = 2.0;

                    // Blend outward normal with vehicle heading direction
                    const yawAngle = v.mesh.rotation.y || 0;
                    const fwdX = -Math.sin(yawAngle);
                    const fwdZ = -Math.cos(yawAngle);
                    const dirX = nx * 0.55 + fwdX * 0.45;
                    const dirZ = nz * 0.55 + fwdZ * 0.45;
                    const normLen = Math.hypot(dirX, dirZ) || 1;

                    const launchSpeed = Math.min(24, Math.max(7.5, speed * 0.45));
                    ped.vx = (dirX / normLen) * launchSpeed;
                    ped.vz = (dirZ / normLen) * launchSpeed;
                    ped.vy = Math.min(10.5, 3.2 + speed * 0.12);

                    if (ped.mesh.rotation) {
                        ped.mesh.rotation.x = -Math.PI * 0.42;
                    }

                    v.applyImpactDrag(0.9);

                    if (typeof onPedestrianHitByVehicle === 'function') {
                        onPedestrianHitByVehicle(ped, v.obj, speed);
                    }
                }
            }
        }
    }
}

function enforceStreetSolidCollisions(dt) {
    const npcCars = (typeof streetNpcCars !== 'undefined' && Array.isArray(streetNpcCars))
        ? streetNpcCars
        : [];
    const peds = (typeof streetPeds !== 'undefined' && Array.isArray(streetPeds))
        ? streetPeds
        : [];

    const allSolidCars = [];
    for (const c of npcCars) {
        if (c && c.mesh && c.mesh.visible !== false) allSolidCars.push(c);
    }
    if (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh && activeBoardedNpcCar.mesh.visible !== false) {
        if (!allSolidCars.includes(activeBoardedNpcCar)) {
            allSolidCars.push(activeBoardedNpcCar);
        }
    }

    // 1. Prevent NPC cars from ghosting through world obstacles, bounds, or terrain
    for (const car of npcCars) {
        if (!car || !car.mesh || car.mesh.visible === false) continue;
        if (typeof activeBoardedNpcCar !== 'undefined' && car === activeBoardedNpcCar) continue;

        const pos = car.mesh.position;
        const rad = car.collisionRadius ?? car.radius ?? 2.3;
        if (!car._prevSolidPos) car._prevSolidPos = pos.clone();

        const resolved = resolveHorizontalCollisions(car._prevSolidPos, pos, rad);
        const blocked =
            Math.abs(resolved.x - pos.x) > 0.001 ||
            Math.abs(resolved.z - pos.z) > 0.001;

        pos.x = resolved.x;
        pos.z = resolved.z;

        const speedBox = typeof car.speed === 'number' ? { value: car.speed } : null;
        const hitEdge = clampPositionToEarthBounds(pos, rad, speedBox);
        if (speedBox) car.speed = speedBox.value;

        if ((blocked || hitEdge) && typeof car.speed === 'number') {
            car.speed *= 0.25;
        }

        const floorY = getEffectiveFloorHeight(pos.x, pos.z, pos.y);
        if (typeof floorY === 'number' && Number.isFinite(floorY)) {
            pos.y = floorY + (car.groundOffset ?? 0);
        }

        car._prevSolidPos.copy(pos);
    }

    // 2. Prevent cars from ghosting through each other
    for (let i = 0; i < allSolidCars.length; i++) {
        const a = allSolidCars[i];
        const aRad = a.collisionRadius ?? a.radius ?? 2.3;
        const aIsBoarded = (typeof activeBoardedNpcCar !== 'undefined' && a === activeBoardedNpcCar);

        for (let j = i + 1; j < allSolidCars.length; j++) {
            const b = allSolidCars[j];
            const bRad = b.collisionRadius ?? b.radius ?? 2.3;
            const bIsBoarded = (typeof activeBoardedNpcCar !== 'undefined' && b === activeBoardedNpcCar);

            // If one car is currently driven by the player, push the NPC car more strongly
            const wA = aIsBoarded ? 0.15 : (bIsBoarded ? 0.85 : 0.5);
            const wB = 1 - wA;

            if (separateEntityCircles(a.mesh.position, aRad, b.mesh.position, bRad, wA, wB)) {
                if (!aIsBoarded && typeof a.speed === 'number') a.speed *= 0.6;
                if (!bIsBoarded && typeof b.speed === 'number') b.speed *= 0.6;
            }
        }
    }

    // 3. Knockdown physics, obstacle collision, car push-out, and ped-vs-ped separation
    for (let i = 0; i < peds.length; i++) {
        const ped = peds[i];
        if (!ped || !ped.mesh || ped.mesh.visible === false) continue;

        const pPos = ped.mesh.position;
        const pRad = ped.radius ?? ped.collisionRadius ?? 0.65;
        if (!ped._prevSolidPos) ped._prevSolidPos = pPos.clone();

        const floorY = getEffectiveFloorHeight(pPos.x, pPos.z, pPos.y);
        const groundY = (typeof floorY === 'number' && Number.isFinite(floorY))
            ? floorY + (ped.groundOffset ?? 0)
            : 0;

        if (ped.isKnockedDown) {
            ped.knockdownTimer = (ped.knockdownTimer ?? 1.5) - dt;
            ped.vy = (ped.vy ?? 0) - 24 * dt;
            pPos.x += (ped.vx ?? 0) * dt;
            pPos.y += (ped.vy ?? 0) * dt;
            pPos.z += (ped.vz ?? 0) * dt;

            const damping = Math.pow(0.22, dt);
            ped.vx = (ped.vx ?? 0) * damping;
            ped.vz = (ped.vz ?? 0) * damping;

            if (pPos.y <= groundY) {
                pPos.y = groundY;
                ped.vy = 0;
            }

            if (ped.knockdownTimer <= 0 && pPos.y <= groundY + 0.05) {
                ped.isKnockedDown = false;
                ped.vx = 0;
                ped.vz = 0;
                ped.vy = 0;
                if (ped.mesh.rotation) ped.mesh.rotation.x = 0;
            }
        } else {
            pPos.y = groundY;
        }

        // Keep pedestrians from ghosting through walls/props/bounds
        const resolvedPed = resolveHorizontalCollisions(ped._prevSolidPos, pPos, pRad);
        pPos.x = resolvedPed.x;
        pPos.z = resolvedPed.z;
        clampPositionToEarthBounds(pPos, pRad, null);

        // Keep standing/walking pedestrians out of cars
        if (!ped.isKnockedDown) {
            for (const car of allSolidCars) {
                const cRad = car.collisionRadius ?? car.radius ?? 2.3;
                separateEntityCircles(pPos, pRad, car.mesh.position, cRad, 1.0, 0.0);
            }
        }

        // Prevent pedestrians from stacking/ghosting through each other
        for (let j = i + 1; j < peds.length; j++) {
            const other = peds[j];
            if (!other || !other.mesh || other.mesh.visible === false) continue;
            const oRad = other.radius ?? other.collisionRadius ?? 0.65;
            separateEntityCircles(pPos, pRad, other.mesh.position, oRad, 0.5, 0.5);
        }

        ped._prevSolidPos.copy(pPos);
    }
}

function getEffectiveFloorHeight(x, z, fallbackY = 0) {
    if (currentMap === 'space') {
        if (typeof mothershipInteriorActive !== 'undefined' && mothershipInteriorActive) {
            return typeof MOTHERSHIP_INTERIOR_FLOOR_Y !== 'undefined' ? MOTHERSHIP_INTERIOR_FLOOR_Y : 3200;
        }
        if (typeof isNearMothershipExterior === 'function' && isNearMothershipExterior() && typeof getMothershipGroundHeightAt === 'function') {
            return getMothershipGroundHeightAt(x, z, fallbackY);
        }
        if (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive) {
            if (
                typeof spaceStationState !== 'undefined' &&
                spaceStationState.activeSubWorld &&
                typeof SPACE_SUB_WORLDS !== 'undefined' &&
                SPACE_SUB_WORLDS[spaceStationState.activeSubWorld]
            ) {
                return SPACE_SUB_WORLDS[spaceStationState.activeSubWorld].floorY;
            }
            return typeof SPACE_INTERIOR_FLOOR_Y !== 'undefined' ? SPACE_INTERIOR_FLOOR_Y : 2000;
        }
        return typeof SPACE_DECK_Y !== 'undefined' ? SPACE_DECK_Y : 0;
    }

    if (typeof getGroundHeightAt === 'function') {
        return getGroundHeightAt(x, z, fallbackY);
    }
    return fallbackY;
}

function hasSpaceFlightClearance() {
    const excluded = Boolean(
        (typeof isSelfExcluded !== 'undefined' && isSelfExcluded) ||
        (typeof hasSelfExcluded !== 'undefined' && hasSelfExcluded)
    );
    const hasMission = Boolean(typeof secretMissionActive !== 'undefined' && secretMissionActive);
    return excluded && hasMission;
}

function warnFlightCeilingIfNeeded() {
    const now = performance.now();
    if (now - lastCeilingWarningTime < 2600) return;
    lastCeilingWarningTime = now;

    if (typeof showEntryBanner === 'function') {
        showEntryBanner('LIMIT REACHED', 'ALTITUDE LIMIT REACHED', '#ffaa00', 'rgba(28, 16, 0, 0.94)');
    }
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
    }
}

function toggleTouchPad() {
    const pad = document.getElementById('touch-crosshair');
    if (!pad) return;
    pad.classList.toggle('visible');
    updateMobileControlVisibility();
}

function updateVesselHudLabel() {
    const labelEl = document.getElementById('vessel-label');
    const ctrlEl = document.getElementById('controls-hud');
    if (!labelEl || !ctrlEl) return;

    const sectorTag = currentMap === 'space'
        ? (typeof mothershipInteriorActive !== 'undefined' && mothershipInteriorActive
            ? `MOTHERSHIP//${mothershipState.zone}`
            : (typeof isNearMothershipExterior === 'function' && isNearMothershipExterior()
                ? 'STEALTH_MOTHERSHIP_HULL'
                : (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive
                    ? `TARDIS_INTERIOR//${spaceStationState.currentZone}`
                    : 'ORBITAL_SPACE_STATION')))
        : 'QUANTUM_HIGH_STREET';

    if (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar) {
        labelEl.innerText = `Vessel: HIJACKED CAR #${activeBoardedNpcCar.id} [${sectorTag}]`;
        ctrlEl.innerHTML = '[W] FORWARD | [S] REVERSE | [A/D] TURN | [CLICK / TAP] FIRE | [R] EXIT CAR ON FOOT<br><span id="threat-level">MODE: STOLEN STREET VEHICLE — HIGH HEAT PROFILE</span>';
    } else if (controlMode === 'soldier') {
        labelEl.innerText = `Vessel: INFANTRY [${sectorTag}]`;
        ctrlEl.innerHTML = '[W/S] MOVE | [A/D] TURN | [R] INTERACT / BOARD / TAKE CAR | [CLICK] FIRE / USE ITEM<br><span id="threat-level">MODE: ON FOOT — SNEAK GAPS, CROWBAR BREACH & RAPPEL READY</span>';
    } else if (controlMode === 'jet') {
        labelEl.innerText = `Vessel: 𝙑𝙄𝙋𝙀𝙍-1 [${sectorTag}]`;
        const hint = currentMap === 'space'
            ? (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive
                ? 'MODE: EAST WING FIGHTER — FLY OUT OPEN DOOR OR PRESS [R] TO LAUNCH TO SPACE'
                : 'MODE: ORBITAL FIGHTER — LAND ON DECK TO EXIT OR DIVE BELOW ALT 270 FOR EARTH')
            : (hasSpaceFlightClearance()
                ? `MODE: FIGHTER JET — CLIMB ABOVE ALT ${SPACE_WARP_ALTITUDE} FOR SPACE STATION`
                : `MODE: FIGHTER JET — LIMIT REACHED AT ALT ${MAX_EARTH_FLIGHT_ALTITUDE}`);
        ctrlEl.innerHTML = `[W/S] THRUST | [A/D] BANK/TURN | [Q/E] CLIMB/DIVE | [R] EXIT AIRCRAFT<br><span id="threat-level">${hint}</span>`;
    } else if (controlMode === 'heli') {
        labelEl.innerText = `Vessel: 𝘾𝙃𝙊𝙋𝙋𝙀𝙍-1 [${sectorTag}]`;
        const hint = currentMap === 'space'
            ? 'MODE: HELICOPTER — LAND ON DECK TO EXIT OR ENTER AIRLOCK'
            : (hasSpaceFlightClearance()
                ? 'MODE: HELICOPTER — HIGH-ALTITUDE & ROOF LANDING CLEARANCE ACTIVE'
                : `MODE: HELICOPTER — LIMIT REACHED AT ALT ${MAX_EARTH_FLIGHT_ALTITUDE}`);
        ctrlEl.innerHTML = `[W/S] PITCH/MOVE | [A/D] YAW TURN | [Q/E] ALTITUDE | [R] EXIT AIRCRAFT<br><span id="threat-level">${hint}</span>`;
    } else {
        labelEl.innerText = `Vessel: 𝙋𝙀𝙉𝙐𝙈𝘽𝙍𝘼 [${sectorTag}]`;
        ctrlEl.innerHTML = '[W] FORWARD | [S] REVERSE | [A/D] TURN | [CLICK / TAP] FIRE AT POINT | [R] INTERACT / BOARD NEARBY<br><span id="threat-level">MODE: CHECK-IN LANES, FIRE EXIT & ROOF HATCH READY</span>';
    }
    updateStatusHud();
}

function parkAircraftOnGround(aircraft, fallbackX, fallbackZ) {
    if (!aircraft) return;
    const refY = typeof aircraft.position?.y === 'number' ? aircraft.position.y : MOTHERSHIP_DECK_Y;
    const targetY = getEffectiveFloorHeight(fallbackX, fallbackZ, refY);
    aircraft.position.set(fallbackX, targetY, fallbackZ);
    aircraft.rotation.order = 'YXZ';
    aircraft.rotation.set(0, yaw, 0);
    if (aircraft === singleJet) {
        jetSpeed = 0;
        jetPitch = 0;
        jetRoll = 0;
    } else if (aircraft === singleHeli) {
        heliSpeed = 0;
        heliVerticalSpeed = 0;
        heliPitch = 0;
        heliRoll = 0;
    }
}

function isLandedInSpaceForExit(pos) {
    if (!pos) return false;

    if (typeof isOnMothershipDorsalDeck === 'function' && isOnMothershipDorsalDeck(pos)) {
        const dy = pos.y - MOTHERSHIP_DECK_Y;
        const onSurface = dy >= -1.5 && dy <= 2.2;
        if (!onSurface) return false;
        if (controlMode === 'jet') return Math.abs(typeof jetSpeed !== 'undefined' ? jetSpeed : 0) <= 0.65;
        if (controlMode === 'heli') {
            return Math.abs(typeof heliSpeed !== 'undefined' ? heliSpeed : 0) <= 0.65 &&
                Math.abs(typeof heliVerticalSpeed !== 'undefined' ? heliVerticalSpeed : 0) <= 2.5;
        }
        return true;
    }

    const onStationDeck =
        Math.abs(pos.x - SPACE_STATION_CENTER.x) <= 95 &&
        Math.abs(pos.z - SPACE_STATION_CENTER.z) <= 130;
    if (onStationDeck) {
        const dy = pos.y - SPACE_DECK_Y;
        const onSurface = dy >= -1.5 && dy <= 2.2;
        if (!onSurface) return false;
        if (controlMode === 'jet') return Math.abs(typeof jetSpeed !== 'undefined' ? jetSpeed : 0) <= 0.65;
        if (controlMode === 'heli') {
            return Math.abs(typeof heliSpeed !== 'undefined' ? heliSpeed : 0) <= 0.65 &&
                Math.abs(typeof heliVerticalSpeed !== 'undefined' ? heliVerticalSpeed : 0) <= 2.5;
        }
        return true;
    }

    return false;
}

function switchControlMode(nextMode) {
    if (controlMode === nextMode) return;
    if (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && nextMode === 'soldier') {
        if (typeof exitNpcCarToSoldier === 'function') {
            exitNpcCarToSoldier();
        }
        return;
    }

    const prevRig = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh
        : getActiveRigObject();
    const prevPos = prevRig ? prevRig.position.clone() : new THREE.Vector3(16, 0, -106);

    if ((controlMode === 'jet' || controlMode === 'heli') && nextMode === 'soldier') {
        if (currentMap === 'space') {
            if (!isLandedInSpaceForExit(prevPos)) {
                if (typeof showEntryBanner === 'function') {
                    showEntryBanner(
                        'CANNOT EXIT IN FLIGHT',
                        'LAND ON THE STATION OR MOTHERSHIP DECK FIRST BEFORE PRESSING [R]',
                        '#ffaa00',
                        'rgba(28, 16, 0, 0.94)'
                    );
                }
                return;
            }
        } else {
            const floorAtPos = getEffectiveFloorHeight(prevPos.x, prevPos.z, prevPos.y);
            if (prevPos.y - floorAtPos > 6) {
                if (typeof showEntryBanner === 'function') {
                    showEntryBanner(
                        'LIMIT REACHED',
                        'ALTITUDE LIMIT REACHED',
                        '#ffaa00',
                        'rgba(28, 16, 0, 0.94)'
                    );
                }
                return;
            }
        }
        parkAircraftOnGround(prevRig, prevPos.x, prevPos.z);
    }

    if (nextMode === 'soldier') {
        if (!soldierGroup) return;
        const landY = getEffectiveFloorHeight(prevPos.x, prevPos.z, prevPos.y);
        soldierGroup.position.set(prevPos.x, landY, prevPos.z);
        soldierGroup.rotation.y = yaw;
        soldierGroup.visible = true;
        controlMode = 'soldier';
        attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
    } else if (nextMode === 'jet') {
        if (!singleJet) return;
        if (soldierGroup) soldierGroup.visible = false;
        const startY = Math.max(getEffectiveFloorHeight(singleJet.position.x, singleJet.position.z, singleJet.position.y), singleJet.position.y);
        singleJet.position.set(singleJet.position.x, startY, singleJet.position.z);
        singleJet.rotation.y = yaw;
        jetSpeed = 0;
        controlMode = 'jet';
        attachCameraToRig(singleJet, 0, 6.5, 16.5, -0.18);
    } else if (nextMode === 'heli') {
        if (!singleHeli) return;
        if (soldierGroup) soldierGroup.visible = false;
        const startY = Math.max(getEffectiveFloorHeight(singleHeli.position.x, singleHeli.position.z, singleHeli.position.y), singleHeli.position.y);
        singleHeli.position.set(singleHeli.position.x, startY, singleHeli.position.z);
        singleHeli.rotation.y = yaw;
        heliSpeed = 0;
        heliVerticalSpeed = 0;
        controlMode = 'heli';
        attachCameraToRig(singleHeli, 0, 6.5, 16.0, -0.18);
    } else {
        if (!playerGroup) return;
        if (soldierGroup) soldierGroup.visible = false;
        playerGroup.visible = true;
        const groundY = getEffectiveFloorHeight(playerGroup.position.x, playerGroup.position.z, playerGroup.position.y);
        playerGroup.position.set(playerGroup.position.x, groundY, playerGroup.position.z);
        playerGroup.rotation.y = yaw;
        controlMode = 'vehicle';
        attachCameraToRig(playerGroup, 0, 7.5, 13.5, -0.22);
    }

    updateVesselHudLabel();
    updateMobileControlVisibility();
}

function tryBoardNearbyAircraftOrToggleSoldier() {
    const pos = getActivePlayerPos();
    if (controlMode !== 'jet' && singleJet && pos.distanceTo(singleJet.position) < 16) {
        switchControlMode('jet');
        return;
    }
    if (controlMode !== 'heli' && singleHeli && pos.distanceTo(singleHeli.position) < 16) {
        switchControlMode('heli');
        return;
    }
    if (controlMode === 'soldier') {
        if (playerGroup && pos.distanceTo(playerGroup.position) < 12) {
            switchControlMode('vehicle');
        }
    } else {
        switchControlMode('soldier');
    }
}

function handleInteractAction() {
    if (isAnyOverlayOpen()) {
        dismissOverlayIfSafe();
        return;
    }

    if (handleCollectKeyR()) return;

    if (currentMap === 'space' && typeof handleMothershipInteract === 'function') {
        if (handleMothershipInteract()) return;
    }

    if (currentMap === 'space' && typeof handleSpaceInteract === 'function') {
        if (handleSpaceInteract()) return;
    }

    if (typeof handleStreetLifeInteract === 'function' && handleStreetLifeInteract()) {
        return;
    }

    const pos = getActivePlayerPos();
    const ctxItem = getNearestContextualInteractable(pos);
    if (ctxItem) {
        ctxItem.action();
        return;
    }

    const station = getNearestStation(pos);
    if (station) {
        openStationInteraction(station.id);
        return;
    }

    tryBoardNearbyAircraftOrToggleSoldier();
}

function fireProjectile() {
    const now = performance.now();
    if (now - lastFireTime < 140) return;
    lastFireTime = now;

    const rig = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh
        : getActiveRigObject();
    if (!rig || !scene) return;

    const aimTarget = getAimPointFromPointer();
    const origin = rig.position.clone().add(new THREE.Vector3(0, controlMode === 'soldier' ? 2.1 : 2.6, 0));
    const dir = aimTarget.sub(origin).normalize();

    const bolt = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x00ffff })
    );
    bolt.position.copy(origin);
    scene.add(bolt);

    projectiles.push({
        mesh: bolt,
        vel: dir.multiplyScalar(4.8),
        life: 90
    });

    if (controlMode === 'soldier') {
        rifleRecoilOffset = 0.25;
    }
}

function spawnExplosion(pt) {
    if (!scene) return;
    for (let i = 0; i < 12; i++) {
        const p = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.45, 0.45),
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffaa00 : 0x00ffff })
        );
        p.position.copy(pt);
        scene.add(p);
        explosionParticles.push({
            mesh: p,
            vel: new THREE.Vector3(
                (Math.random() - 0.5) * 1.4,
                Math.random() * 1.1 + 0.2,
                (Math.random() - 0.5) * 1.4
            ),
            life: 28
        });
    }
}

let earthVenueBoxes = null;
const _rigBoxHelper = new THREE.Box3();

function getEarthCollisionBoxes() {
    const boxes = cachedObstacleBounds.slice();

    if (!earthVenueBoxes && Array.isArray(venueColliders) && venueColliders.length > 0) {
        earthVenueBoxes = [];
        for (const obj of venueColliders) {
            if (!obj) continue;
            obj.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(obj);
            if (!box.isEmpty()) {
                earthVenueBoxes.push({
                    minX: box.min.x,
                    maxX: box.max.x,
                    minZ: box.min.z,
                    maxZ: box.max.z,
                    minY: box.min.y - 1.5,
                    maxY: box.max.y + 1.0
                });
            }
        }
    }

    if (earthVenueBoxes) {
        for (const vb of earthVenueBoxes) boxes.push(vb);
    }

    const activeRig = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh
        : (typeof getActiveRigObject === 'function' ? getActiveRigObject() : null);
    const activePos = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh.position
        : (typeof getActivePlayerPos === 'function' ? getActivePlayerPos() : null);

    const otherRigs = [
        { rig: typeof playerGroup !== 'undefined' ? playerGroup : null, boardDist: 12, allowSoldier: true },
        { rig: typeof singleJet !== 'undefined' ? singleJet : null, boardDist: 16, allowSoldier: true },
        { rig: typeof singleHeli !== 'undefined' ? singleHeli : null, boardDist: 16, allowSoldier: true }
    ];

    if (typeof streetNpcCars !== 'undefined' && Array.isArray(streetNpcCars)) {
        for (const npcCar of streetNpcCars) {
            if (npcCar && npcCar.mesh) {
                otherRigs.push({ rig: npcCar.mesh, boardDist: 9.5, allowSoldier: true });
            }
        }
    }

    for (const entry of otherRigs) {
        const r = entry.rig;
        if (!r || r === activeRig || r.visible === false) continue;
        if (controlMode === 'soldier' && entry.allowSoldier && activePos && activePos.distanceTo(r.position) < entry.boardDist) {
            continue;
        }
        r.updateMatrixWorld(true);
        _rigBoxHelper.setFromObject(r);
        if (!_rigBoxHelper.isEmpty()) {
            boxes.push({
                minX: _rigBoxHelper.min.x,
                maxX: _rigBoxHelper.max.x,
                minZ: _rigBoxHelper.min.z,
                maxZ: _rigBoxHelper.max.z,
                minY: _rigBoxHelper.min.y - 1.5,
                maxY: _rigBoxHelper.max.y + 1.0
            });
        }
    }

    if (
        typeof fireExitOpen !== 'undefined' &&
        !fireExitOpen &&
        typeof MEGA_X !== 'undefined' &&
        typeof MEGA_WIDTH !== 'undefined' &&
        typeof DOOR_OPENING_Z !== 'undefined'
    ) {
        const doorX = MEGA_X + MEGA_WIDTH / 2;
        const halfW = 3.2;
        boxes.push({
            minX: doorX - 1.6,
            maxX: doorX + 1.6,
            minZ: DOOR_OPENING_Z - halfW,
            maxZ: DOOR_OPENING_Z + halfW,
            minY: -1.5,
            maxY: 7.5
        });
    }

    return boxes;
}

function pushOutOfBox(res, b, radius) {
    const closestX = Math.max(b.minX, Math.min(res.x, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(res.z, b.maxZ));
    const dx = res.x - closestX;
    const dz = res.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq >= radius * radius) return;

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

function resolveSingleStepEarthCollisions(stepPos, radius, boxes) {
    const res = stepPos.clone();
    for (let pass = 0; pass < 2; pass++) {
        for (const b of boxes) {
            if (typeof b.minY === 'number' && typeof b.maxY === 'number') {
                if (res.y < b.minY || res.y > b.maxY) continue;
            } else if (typeof b.height === 'number' && res.y > b.height + 1.0) {
                continue;
            }
            pushOutOfBox(res, b, radius);
        }
    }
    return res;
}

function resolveHorizontalCollisions(prevPos, nextPos, radius = 1.6) {
    if (currentMap === 'space' && typeof resolveSpaceCollisions === 'function') {
        return resolveSpaceCollisions(prevPos, nextPos, radius);
    }

    const effectiveRadius = (controlMode === 'soldier') ? Math.max(radius, 1.45) : radius;
    const boxes = getEarthCollisionBoxes();
    const start = prevPos ? prevPos.clone() : nextPos.clone();
    const totalDx = nextPos.x - start.x;
    const totalDz = nextPos.z - start.z;
    const totalDist = Math.hypot(totalDx, totalDz);

    const maxStep = 0.4;
    const steps = Math.max(1, Math.ceil(totalDist / maxStep));
    let curr = start.clone();
    curr.y = nextPos.y;

    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        curr.x = start.x + totalDx * t;
        curr.z = start.z + totalDz * t;
        curr = resolveSingleStepEarthCollisions(curr, effectiveRadius, boxes);
    }

    return curr;
}

function clampAltitudeAgainstArcadeRoof(x, z, currY, nextY) {
    if (currentMap !== 'earth') return nextY;
    const halfW = MEGA_WIDTH / 2;
    const minZ = MEGA_CENTER_Z - MEGA_DEPTH / 2;
    const maxZ = MEGA_CENTER_Z + MEGA_DEPTH / 2;
    const insideBuildingXZ =
        Math.abs(x - MEGA_X) <= halfW &&
        z >= minZ &&
        z <= maxZ &&
        Math.abs(z - DOOR_OPENING_Z) > DOOR_HALF_WIDTH_Z;

    if (insideBuildingXZ && currY < MEGA_HEIGHT && nextY > MEGA_HEIGHT - 1.5) {
        return MEGA_HEIGHT - 1.5;
    }
    return nextY;
}

function updateVehicleMovement(dt) {
    if (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar) return;
    if (!playerGroup || isAnyOverlayOpen()) return;
    const prevX = playerGroup.position.x;
    const prevPos = playerGroup.position.clone();

    let turning = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) turning += 1;
    if (keys['KeyD'] || keys['ArrowRight']) turning -= 1;

    yaw += turning * turnSpeed * (dt * 60);
    playerGroup.rotation.y = yaw;

    let forwardInput = 0;
    if (keys['KeyW'] || keys['ArrowUp']) forwardInput += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forwardInput -= 0.7;

    const speed = forwardInput * boatSpeed * (dt * 60);
    const moveX = -Math.sin(yaw) * speed;
    const moveZ = -Math.cos(yaw) * speed;

    const candidate = playerGroup.position.clone();
    candidate.x += moveX;
    candidate.z += moveZ;

    const resolved = resolveHorizontalCollisions(prevPos, candidate, 2.2);
    playerGroup.position.x = resolved.x;
    playerGroup.position.z = resolved.z;
    clampPositionToEarthBounds(playerGroup.position, 2.2, null);
    playerGroup.position.y = getEffectiveFloorHeight(playerGroup.position.x, playerGroup.position.z, playerGroup.position.y);

    vehicleWheels.forEach(w => { w.rotation.x -= speed * 0.55; });
    frontWheelSteerPivots.forEach(p => { p.rotation.y = turning * 0.35; });

    if (currentMap === 'earth') {
        if (checkOneWaySneakCrossing(prevX, playerGroup.position, leftSneakGapPos)) {
            triggerSneakThrough('SOUTH');
        } else if (checkOneWaySneakCrossing(prevX, playerGroup.position, rightSneakGapPos)) {
            triggerSneakThrough('NORTH');
        }
    }
}

function updateSoldierMovement(dt) {
    if (!soldierGroup || isAnyOverlayOpen()) return;
    const prevX = soldierGroup.position.x;
    const prevPos = soldierGroup.position.clone();

    if (isRappelling) {
        const climbSpeed = 12 * dt;
        if (soldierGroup.position.y > rappelTargetY + 0.15) {
            soldierGroup.position.y = Math.max(rappelTargetY, soldierGroup.position.y - climbSpeed);
        } else if (soldierGroup.position.y < rappelTargetY - 0.15) {
            soldierGroup.position.y = Math.min(rappelTargetY, soldierGroup.position.y + climbSpeed);
        } else {
            isRappelling = false;
            if (ropeCutPending && rappelTargetY === 0) {
                roofHatchOpen = false;
                roofHatchTargetAngle = 0;
                beginRopeCutAndDrop();
                triggerBrokenIn('RAPPEL ENTRY INTO CASINO');
            }
        }
        return;
    }

    let turning = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) turning += 1;
    if (keys['KeyD'] || keys['ArrowRight']) turning -= 1;

    yaw += turning * (turnSpeed * 1.1) * (dt * 60);
    soldierGroup.rotation.y = yaw;

    let moveInput = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveInput += 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveInput -= 0.75;

    const walkSpeed = moveInput * 1.15 * (dt * 60);
    const candidate = soldierGroup.position.clone();
    candidate.x -= Math.sin(yaw) * walkSpeed;
    candidate.z -= Math.cos(yaw) * walkSpeed;

    const resolved = resolveHorizontalCollisions(prevPos, candidate, 1.45);
    soldierGroup.position.x = resolved.x;
    soldierGroup.position.z = resolved.z;

    const groundY = getEffectiveFloorHeight(resolved.x, resolved.z, soldierGroup.position.y);
    soldierGroup.position.y = groundY;

    if (Math.abs(moveInput) > 0.01) {
        soldierWalkPhase += dt * 10;
        if (soldierParts) {
            soldierParts.leftLeg.rotation.x = Math.sin(soldierWalkPhase) * 0.65;
            soldierParts.rightLeg.rotation.x = -Math.sin(soldierWalkPhase) * 0.65;
            soldierParts.leftArm.rotation.x = -0.5 - Math.sin(soldierWalkPhase) * 0.45;
            soldierParts.rightArm.rotation.x = -0.5 + Math.sin(soldierWalkPhase) * 0.45;
        }
    } else if (soldierParts) {
        soldierParts.leftLeg.rotation.x = 0;
        soldierParts.rightLeg.rotation.x = 0;
        soldierParts.leftArm.rotation.x = -0.5;
        soldierParts.rightArm.rotation.x = -0.5;
    }

    if (rifleRecoilOffset > 0 && soldierParts) {
        rifleRecoilOffset = Math.max(0, rifleRecoilOffset - dt * 1.8);
        soldierParts.rifle.position.z = -0.55 + rifleRecoilOffset;
    }

    if (currentMap === 'earth') {
        if (checkOneWaySneakCrossing(prevX, soldierGroup.position, leftSneakGapPos)) {
            triggerSneakThrough('SOUTH');
        } else if (checkOneWaySneakCrossing(prevX, soldierGroup.position, rightSneakGapPos)) {
            triggerSneakThrough('NORTH');
        }
    }
}

function updateFighterJet(dt) {
    if (!singleJet || isAnyOverlayOpen()) return;
    const prevX = singleJet.position.x;
    const prevPos = singleJet.position.clone();

    let turnInput = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) turnInput += 1;
    if (keys['KeyD'] || keys['ArrowRight']) turnInput -= 1;

    yaw += turnInput * 0.032 * (dt * 60);
    jetRoll = THREE.MathUtils.lerp(jetRoll, turnInput * 0.55, dt * 6);

    if (keys['KeyW'] || keys['ArrowUp']) {
        jetSpeed = Math.min(4.2, jetSpeed + 2.5 * dt);
    } else if (keys['KeyS'] || keys['ArrowDown']) {
        jetSpeed = Math.max(0, jetSpeed - 2.8 * dt);
    } else {
        jetSpeed = THREE.MathUtils.lerp(jetSpeed, 0, dt * 3.5);
        if (Math.abs(jetSpeed) < 0.01) jetSpeed = 0;
    }

    let climbInput = 0;
    if (keys['KeyQ']) climbInput += 1;
    if (keys['KeyE']) climbInput -= 1;

    const unlockedHighFlight = (currentMap === 'space') || hasSpaceFlightClearance();
    if (!unlockedHighFlight && climbInput > 0 && singleJet.position.y >= MAX_EARTH_FLIGHT_ALTITUDE) {
        climbInput = 0;
        warnFlightCeilingIfNeeded();
    }

    jetPitch = THREE.MathUtils.lerp(jetPitch, climbInput * 0.35, dt * 6);

    const candidate = singleJet.position.clone();
    candidate.x -= Math.sin(yaw) * jetSpeed * (dt * 60);
    candidate.z -= Math.cos(yaw) * jetSpeed * (dt * 60);

    const floorY = getEffectiveFloorHeight(candidate.x, candidate.z, singleJet.position.y);
    let nextY = Math.max(floorY, singleJet.position.y + climbInput * 16 * dt);
    nextY = clampAltitudeAgainstArcadeRoof(candidate.x, candidate.z, singleJet.position.y, nextY);
    if (!unlockedHighFlight && nextY > MAX_EARTH_FLIGHT_ALTITUDE) {
        nextY = Math.max(floorY, MAX_EARTH_FLIGHT_ALTITUDE);
        warnFlightCeilingIfNeeded();
    }
    candidate.y = nextY;

    const resolved = resolveHorizontalCollisions(prevPos, candidate, 5.2);
    singleJet.position.copy(resolved);

    if (singleJet.position.y <= floorY + 0.01 && climbInput <= 0 && !(keys['KeyW'] || keys['ArrowUp'])) {
        jetSpeed = THREE.MathUtils.lerp(jetSpeed, 0, dt * 6);
        if (Math.abs(jetSpeed) < 0.01) jetSpeed = 0;
    }

    singleJet.rotation.order = 'YXZ';
    singleJet.rotation.y = yaw;
    singleJet.rotation.x = jetPitch;
    singleJet.rotation.z = jetRoll;

    if (currentMap === 'earth') {
        checkAircraftFlyThrough(prevX, singleJet.position, 'VIPER-1 JET');
        if (hasSpaceFlightClearance() && singleJet.position.y >= SPACE_WARP_ALTITUDE && typeof enterSpaceStationMap === 'function') {
            enterSpaceStationMap();
            return;
        }
    } else if (currentMap === 'space') {
        if (singleJet.position.y < 270 && typeof returnToEarthMap === 'function') {
            returnToEarthMap();
            return;
        }
    }
}

function updateHelicopter(dt) {
    if (!singleHeli || isAnyOverlayOpen()) return;
    const prevX = singleHeli.position.x;
    const prevPos = singleHeli.position.clone();

    heliRotors.forEach((r, idx) => {
        if (idx === 0) r.rotation.y += 28 * dt;
        else r.rotation.x += 34 * dt;
    });

    let turnInput = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) turnInput += 1;
    if (keys['KeyD'] || keys['ArrowRight']) turnInput -= 1;

    yaw += turnInput * 0.035 * (dt * 60);

    let moveInput = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveInput += 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveInput -= 1;

    heliSpeed = THREE.MathUtils.lerp(heliSpeed, moveInput * 1.9, dt * 4);
    heliPitch = THREE.MathUtils.lerp(heliPitch, -moveInput * 0.22, dt * 5);
    heliRoll = THREE.MathUtils.lerp(heliRoll, turnInput * 0.25, dt * 5);

    let vertInput = 0;
    if (keys['KeyQ']) vertInput += 1;
    if (keys['KeyE']) vertInput -= 1;

    const unlockedHighFlight = (currentMap === 'space') || hasSpaceFlightClearance();
    if (!unlockedHighFlight && vertInput > 0 && singleHeli.position.y >= MAX_EARTH_FLIGHT_ALTITUDE) {
        vertInput = 0;
        warnFlightCeilingIfNeeded();
    }

    heliVerticalSpeed = THREE.MathUtils.lerp(heliVerticalSpeed, vertInput * 14, dt * 5);

    const candidate = singleHeli.position.clone();
    candidate.x -= Math.sin(yaw) * heliSpeed * (dt * 60);
    candidate.z -= Math.cos(yaw) * heliSpeed * (dt * 60);

    const floorY = getEffectiveFloorHeight(candidate.x, candidate.z, singleHeli.position.y);
    let nextY = Math.max(floorY, singleHeli.position.y + heliVerticalSpeed * dt);
    nextY = clampAltitudeAgainstArcadeRoof(candidate.x, candidate.z, singleHeli.position.y, nextY);
    if (!unlockedHighFlight && nextY > MAX_EARTH_FLIGHT_ALTITUDE) {
        nextY = Math.max(floorY, MAX_EARTH_FLIGHT_ALTITUDE);
        warnFlightCeilingIfNeeded();
    }
    candidate.y = nextY;

    const resolved = resolveHorizontalCollisions(prevPos, candidate, 4.5);
    singleHeli.position.copy(resolved);

    singleHeli.rotation.order = 'YXZ';
    singleHeli.rotation.y = yaw;
    singleHeli.rotation.x = heliPitch;
    singleHeli.rotation.z = heliRoll;

    checkAircraftFlyThrough(prevX, singleHeli.position, 'CHOPPER-1');
}

function updateDoorsAndHatch(dt) {
    if (pendingFireExitPryDelay > 0) {
        pendingFireExitPryDelay = Math.max(0, pendingFireExitPryDelay - dt);
        if (pendingFireExitPryDelay === 0) completeFireExitPry();
    }
    if (pendingRoofHatchPryDelay > 0) {
        pendingRoofHatchPryDelay = Math.max(0, pendingRoofHatchPryDelay - dt);
        if (pendingRoofHatchPryDelay === 0) completeRoofHatchPry();
    }

    if (crowbarSwingTimer > 0 && heldCrowbarMesh) {
        crowbarSwingTimer = Math.max(0, crowbarSwingTimer - dt);
        heldCrowbarMesh.rotation.x = Math.sin((1 - crowbarSwingTimer / 0.65) * Math.PI) * 1.1;
        if (crowbarSwingTimer === 0) heldCrowbarMesh.rotation.x = 0;
    }

    const playerPos = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh.position
        : getActivePlayerPos();

    if (fireExitOpen && fireExitAutoCloseArmed) {
        const distDoor = Math.hypot(playerPos.x - fireExitWorldPos.x, playerPos.z - fireExitWorldPos.z);
        if (distDoor > AUTO_CLOSE_CLEAR_RADIUS) {
            fireExitAutoCloseTimer = Math.max(0, fireExitAutoCloseTimer - dt);
            if (fireExitAutoCloseTimer === 0) {
                fireExitOpen = false;
                fireExitTargetAngle = 0;
                fireExitAutoCloseArmed = false;
            }
        } else {
            fireExitAutoCloseTimer = AUTO_CLOSE_DELAY_SEC;
        }
    }

    if (roofHatchOpen && roofHatchAutoCloseArmed && !isRappelling && !ropeCutPending) {
        const distHatch = Math.hypot(playerPos.x - roofHatchWorldPos.x, playerPos.z - roofHatchWorldPos.z);
        if (distHatch > AUTO_CLOSE_CLEAR_RADIUS) {
            roofHatchAutoCloseTimer = Math.max(0, roofHatchAutoCloseTimer - dt);
            if (roofHatchAutoCloseTimer === 0) {
                roofHatchOpen = false;
                roofHatchTargetAngle = 0;
                roofHatchAutoCloseArmed = false;
            }
        } else {
            roofHatchAutoCloseTimer = AUTO_CLOSE_DELAY_SEC;
        }
    }

    if (fireExitPivot) {
        fireExitPivot.rotation.y = THREE.MathUtils.lerp(fireExitPivot.rotation.y, fireExitTargetAngle, dt * 5);
    }
    if (roofHatchPivot) {
        roofHatchPivot.rotation.z = THREE.MathUtils.lerp(roofHatchPivot.rotation.z, roofHatchTargetAngle, dt * 5);
    }
    if (typeof safeHouseDoorPivot !== 'undefined' && safeHouseDoorPivot && typeof safeHouseDoorTargetAngle !== 'undefined') {
        safeHouseDoorPivot.rotation.y = THREE.MathUtils.lerp(safeHouseDoorPivot.rotation.y, safeHouseDoorTargetAngle, dt * 5);
    }

    if (ropeSeveredAndFalling && rappelRopeGroup) {
        ropeFallVelY -= 18 * dt;
        rappelRopeGroup.position.y += ropeFallVelY * dt;
        ropeFadeOpacity = Math.max(0, ropeFadeOpacity - dt * 0.75);
        rappelRopeGroup.children.forEach(ch => {
            if (ch.material) {
                ch.material.opacity = ropeFadeOpacity;
            }
        });
        if (ropeFadeOpacity <= 0.02) {
            rappelRopeGroup.visible = false;
            resetRappelRopeMesh();
        }
    }
}

function getProjectileSolidTargets() {
    const targets = [];
    if (Array.isArray(buildableMeshes)) targets.push(...buildableMeshes);
    if (Array.isArray(venueColliders)) targets.push(...venueColliders);

    const activeRig = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh
        : (typeof getActiveRigObject === 'function' ? getActiveRigObject() : null);
    const rigs = [
        typeof singleJet !== 'undefined' ? singleJet : null,
        typeof singleHeli !== 'undefined' ? singleHeli : null,
        typeof playerGroup !== 'undefined' ? playerGroup : null,
        typeof vehicleChassisGroup !== 'undefined' ? vehicleChassisGroup : null
    ];

    if (typeof streetNpcCars !== 'undefined' && Array.isArray(streetNpcCars)) {
        for (const npcCar of streetNpcCars) {
            if (npcCar && npcCar.mesh) rigs.push(npcCar.mesh);
        }
    }
    if (typeof streetPoliceCars !== 'undefined' && Array.isArray(streetPoliceCars)) {
        for (const cop of streetPoliceCars) {
            if (cop && cop.mesh) rigs.push(cop.mesh);
        }
    }
    if (typeof streetAmbulances !== 'undefined' && Array.isArray(streetAmbulances)) {
        for (const amb of streetAmbulances) {
            if (amb && amb.mesh) rigs.push(amb.mesh);
        }
    }

    for (const rig of rigs) {
        if (!rig || rig === activeRig || rig.visible === false) continue;
        targets.push(rig);
    }

    if (typeof safeHouseGroup !== 'undefined' && safeHouseGroup) {
        targets.push(safeHouseGroup);
    }
    if (typeof safeHouseMeshes !== 'undefined' && Array.isArray(safeHouseMeshes)) {
        targets.push(...safeHouseMeshes);
    }
    if (typeof safeHouseDoorOpen === 'undefined' || !safeHouseDoorOpen) {
        if (typeof safeHouseDoorMesh !== 'undefined' && safeHouseDoorMesh) {
            targets.push(safeHouseDoorMesh);
        }
        if (typeof safeHouseDoorPivot !== 'undefined' && safeHouseDoorPivot) {
            targets.push(safeHouseDoorPivot);
        }
    }

    if (typeof fireExitOpen === 'undefined' || !fireExitOpen) {
        if (typeof fireExitDoorMesh !== 'undefined' && fireExitDoorMesh) {
            targets.push(fireExitDoorMesh);
        }
        if (typeof fireExitLatchMesh !== 'undefined' && fireExitLatchMesh) {
            targets.push(fireExitLatchMesh);
        }
    }

    return targets;
}

function updateProjectilesAndParticles(dt) {
    if (!scene) return;

    const stepRay = new THREE.Raycaster();
    const solidTargets = getProjectileSolidTargets();

    for (let i = projectiles.length - 1; i >= 0; i--) {
        const b = projectiles[i];
        const prevPos = b.mesh.position.clone();
        const stepVec = b.vel.clone().multiplyScalar(dt * 60);
        const stepDist = stepVec.length();

        let hitPoint = null;
        let hitEastPanel = false;

        if (
            typeof eastWingDoorState !== 'undefined' &&
            eastWingDoorState.touchScreenMesh &&
            typeof spaceInteriorActive !== 'undefined' &&
            spaceInteriorActive &&
            typeof spaceStationState !== 'undefined' &&
            spaceStationState.activeSubWorld === 'east_wing'
        ) {
            const panelPos = new THREE.Vector3();
            eastWingDoorState.touchScreenMesh.getWorldPosition(panelPos);
            if (prevPos.distanceTo(panelPos) <= 3.6) {
                hitEastPanel = true;
                hitPoint = panelPos;
                if (typeof toggleEastWingBlastDoor === 'function') {
                    toggleEastWingBlastDoor();
                }
            }
        }

        const nextPos = prevPos.clone().add(stepVec);
        if (!hitPoint && typeof checkStreetProjectileHits === 'function' && checkStreetProjectileHits(nextPos)) {
            hitPoint = nextPos.clone();
        }

        if (!hitPoint && stepDist > 0.0001 && solidTargets.length > 0) {
            stepRay.set(prevPos, stepVec.clone().normalize());
            stepRay.far = stepDist + 0.35;
            const hits = stepRay.intersectObjects(solidTargets, true);
            if (hits.length > 0) {
                hitPoint = hits[0].point;
            }
        }

        b.mesh.position.copy(nextPos);
        b.life--;

        const minSurfaceY = getEffectiveFloorHeight(b.mesh.position.x, b.mesh.position.z, 0);
        if (!hitPoint && b.mesh.position.y <= minSurfaceY + 0.1) {
            hitPoint = b.mesh.position.clone();
            hitPoint.y = minSurfaceY + 0.1;
        }

        if (hitPoint || hitEastPanel || b.life <= 0) {
            if (hitPoint && typeof spawnExplosion === 'function') {
                spawnExplosion(hitPoint);
            }
            scene.remove(b.mesh);
            projectiles.splice(i, 1);
        }
    }

    for (let i = explosionParticles.length - 1; i >= 0; i--) {
        const p = explosionParticles[i];
        p.vel.y -= 0.05 * (dt * 60);
        p.mesh.position.addScaledVector(p.vel, dt * 60);
        p.life--;
        if (p.life <= 0) {
            scene.remove(p.mesh);
            explosionParticles.splice(i, 1);
        }
    }
}

function updateStationPrompts() {
    const promptEl = document.getElementById('interact-prompt');
    if (!promptEl) return;

    if (isAnyOverlayOpen()) {
        promptEl.style.display = 'none';
        return;
    }

    const pos = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh.position
        : getActivePlayerPos();

    if (cashOnFloorAvailable) {
        promptEl.innerText = `[R] COLLECT £${cashOnFloorAmount} CASH`;
        promptEl.style.display = 'block';
        return;
    }
    if (voucherAvailableToCollect) {
        promptEl.innerText = `[R] COLLECT £${guestVoucherValue} VOUCHER`;
        promptEl.style.display = 'block';
        return;
    }

    if (typeof getStreetLifeInteractLabel === 'function') {
        const stLbl = getStreetLifeInteractLabel(pos);
        if (stLbl) {
            promptEl.innerText = stLbl;
            promptEl.style.display = 'block';
            return;
        }
    }

    if (currentMap === 'space' && typeof getMothershipInteractableAtPos === 'function') {
        const msItem = getMothershipInteractableAtPos(pos);
        if (msItem) {
            promptEl.innerText = msItem.label;
            promptEl.style.display = 'block';
            return;
        }
    }

    if (currentMap === 'space' && typeof getSpaceInteractableAtPos === 'function') {
        const spaceItem = getSpaceInteractableAtPos(pos);
        if (spaceItem) {
            promptEl.innerText = spaceItem.label;
            promptEl.style.display = 'block';
            return;
        }
    }

    const ctxItem = getNearestContextualInteractable(pos);
    if (ctxItem) {
        promptEl.innerText = ctxItem.label;
        promptEl.style.display = 'block';
        return;
    }

    const st = getNearestStation(pos);
    if (st) {
        promptEl.innerText = st.label;
        promptEl.style.display = 'block';
        return;
    }

    if (controlMode !== 'jet' && singleJet && pos.distanceTo(singleJet.position) < 16) {
        promptEl.innerText = '[R] BOARD VIPER-1 JET';
        promptEl.style.display = 'block';
        return;
    }

    if (controlMode !== 'heli' && singleHeli && pos.distanceTo(singleHeli.position) < 16) {
        promptEl.innerText = '[R] BOARD CHOPPER-1';
        promptEl.style.display = 'block';
        return;
    }

    promptEl.style.display = 'none';
}

function animate() {
    requestAnimationFrame(animate);
    if (!clock || !renderer || !scene || !camera) return;
    const dt = Math.min(clock.getDelta(), 0.05);

    if (controlMode === 'soldier') updateSoldierMovement(dt);
    else if (controlMode === 'jet') updateFighterJet(dt);
    else if (controlMode === 'heli') updateHelicopter(dt);
    else updateVehicleMovement(dt);

    updateBoardedNpcCarPhysics(dt);
    updateDoorsAndHatch(dt);
    updateProjectilesAndParticles(dt);

    if (typeof updateStreetLife === 'function') {
        updateStreetLife(dt);
    }

    enforceStreetSolidCollisions(dt);
    handleVehiclePedestrianCollisions(dt);

    if (typeof updateSpaceGame === 'function') {
        updateSpaceGame(dt);
    }

    if (typeof updateMothershipGame === 'function') {
        updateMothershipGame(dt);
    }

    const activePos = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar)
        ? activeBoardedNpcCar.mesh.position
        : getActivePlayerPos();

    updateWantedLevel(dt, activePos);
    updatePenumbraProximity(activePos);
    updateStationPrompts();

    const defaultAim = getAimPointFromPointer();
    updateTorchAim(defaultAim);

    if (receptionistGroup && receptionistParts) {
        const t = performance.now() * 0.0025;
        receptionistParts.torso.position.y = 2.1 + Math.sin(t) * 0.03;
        receptionistParts.headGroup.position.y = 3.25 + Math.sin(t) * 0.035;
        receptionistParts.headGroup.rotation.y = Math.sin(t * 0.6) * 0.18;
        receptionistParts.headGroup.rotation.x = dialogueActive ? Math.sin(t * 2.5) * 0.08 : 0;
    }

    renderer.render(scene, camera);
}

function bindEvents() {
    window.addEventListener('resize', () => {
        if (!camera || !renderer) return;
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
            if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
            e.preventDefault();
        }
        keys[e.code] = true;

        if (e.code === 'KeyR') {
            handleInteractAction();
        } else if (e.code === 'Escape') {
            if (typeof safeHouseActive !== 'undefined' && safeHouseActive) toggleSafeHouse(false);
            else if (typeof nationalAppActive !== 'undefined' && nationalAppActive) toggleNationalApp(false);
            else if (phoneActive) togglePhone(false);
            else if (mobileCheckinActive) toggleMobileCheckin(false);
            else if (kioskTouchActive) toggleKioskTouch(false);
            else if (dialogueActive) closeDialogue();
        } else if (dialogueActive && currentDialogueOptions.length > 0) {
            const numIdx = parseInt(e.key, 10) - 1;
            if (numIdx >= 0 && numIdx < currentDialogueOptions.length) {
                currentDialogueOptions[numIdx].action();
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    if (renderer && renderer.domElement) {
        renderer.domElement.addEventListener('pointermove', (e) => {
            updatePointerFromClientXY(e.clientX, e.clientY);
        });

        renderer.domElement.addEventListener('pointerdown', (e) => {
            updatePointerFromClientXY(e.clientX, e.clientY);
            if (handleKioskScreenClick(e.clientX, e.clientY)) return;
            if (typeof handleEastWingTouchScreenClick === 'function' && handleEastWingTouchScreenClick(e.clientX, e.clientY)) return;
            if (handleSceneObjectClick(e.clientX, e.clientY)) return;
            if (!isAnyOverlayOpen()) {
                fireProjectile();
            }
        });
    }

    document.querySelectorAll('.pad-btn[data-key]').forEach(btn => {
        const code = btn.getAttribute('data-key');
        const press = (ev) => {
            ev.preventDefault();
            keys[code] = true;
            btn.classList.add('active');
        };
        const release = (ev) => {
            ev.preventDefault();
            keys[code] = false;
            btn.classList.remove('active');
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointerleave', release);
        btn.addEventListener('pointercancel', release);
    });

    const actBtn = document.getElementById('pad-act');
    if (actBtn) {
        actBtn.addEventListener('pointerdown', (ev) => {
            ev.preventDefault();
            handleInteractAction();
        });
    }

    const spinBtn = document.getElementById('spin-touch-btn');
    if (spinBtn) {
        spinBtn.addEventListener('pointerdown', (ev) => {
            ev.preventDefault();
            if (typeof triggerSlotSpin === 'function') {
                triggerSlotSpin();
            }
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    detectMobilePlayer();
    if (isMobileDevice) {
        const pad = document.getElementById('touch-crosshair');
        if (pad) pad.classList.add('visible');
    }
    initScene();
    bindEvents();
    updateMobileControlVisibility();
    if (typeof syncNationalAppUI === 'function') syncNationalAppUI();
    animate();
});
