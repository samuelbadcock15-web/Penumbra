// =========================================================================
// INPUT HANDLING, MODE SWITCHING, MOVEMENT, SLOT SPIN & ANIMATION LOOP
// =========================================================================

const MAX_EARTH_FLIGHT_ALTITUDE = 135;
const IMPACT_MARK_LIFETIME_SEC = 6.0;
let lastCeilingWarningTime = 0;
let activeHijackedVehicle = null;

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
        labelEl.innerText = `Vessel: NPC_CAR #${activeBoardedNpcCar.id} [${sectorTag}]`;
        ctrlEl.innerHTML = '[W/S] DRIVE | [A/D] TURN | [G] DETONATE | [CLICK / TAP] FIRE | [R] EXIT CAR<br><span id="threat-level">MODE: CARJACKED STREET VEHICLE — YOUR CAR IS PARKED</span>';
    } else if (controlMode === 'hijacked_car') {
        const tag = activeHijackedVehicle ? activeHijackedVehicle.kind.toUpperCase() : 'HIJACKED_CAR';
        labelEl.innerText = `Vessel: ${tag} [${sectorTag}]`;
        ctrlEl.innerHTML = '[W] FORWARD | [S] REVERSE | [A/D] TURN | [G] DETONATE | [CLICK / TAP] FIRE | [R] EXIT VEHICLE<br><span id="threat-level">MODE: HIJACKED STREET VEHICLE — YOUR CAR IS PARKED</span>';
    } else if (controlMode === 'soldier') {
        labelEl.innerText = `Vessel: INFANTRY [${sectorTag}]`;
        ctrlEl.innerHTML = '[W/S] MOVE | [A/D] TURN | [G] DETONATE | [R] HIJACK / BOARD / EXIT | [CLICK] FIRE / RICOCHET<br><span id="threat-level">MODE: ON FOOT — SNEAK GAPS, CROWBAR BREACH & RAPPEL READY</span>';
    } else if (controlMode === 'jet') {
        labelEl.innerText = `Vessel: 𝙑𝙄𝙋𝙀𝙍-1 [${sectorTag}]`;
        const hint = currentMap === 'space'
            ? (typeof spaceInteriorActive !== 'undefined' && spaceInteriorActive
                ? 'MODE: EAST WING FIGHTER — FLY OUT OPEN DOOR OR PRESS [R] TO LAUNCH TO SPACE'
                : 'MODE: ORBITAL FIGHTER — LAND ON DECK TO EXIT OR DIVE BELOW ALT 270 FOR EARTH')
            : (hasSpaceFlightClearance()
                ? `MODE: FIGHTER JET — CLIMB ABOVE ALT ${SPACE_WARP_ALTITUDE} FOR SPACE STATION`
                : `MODE: FIGHTER JET — LIMIT REACHED AT ALT ${MAX_EARTH_FLIGHT_ALTITUDE}`);
        ctrlEl.innerHTML = `[W] FORWARD | [S] REVERSE | [A/D] BANK/TURN | [Q/E] CLIMB/DIVE | [R] EXIT AIRCRAFT<br><span id="threat-level">${hint}</span>`;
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
        ctrlEl.innerHTML = '[W] FORWARD | [S] REVERSE | [A/D] TURN | [G] DETONATE | [CLICK / TAP] FIRE | [R] INTERACT / EXIT CAR<br><span id="threat-level">MODE: CHECK-IN LANES, FIRE EXIT & ROOF HATCH READY</span>';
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
    const prevMode = controlMode;
    const prevRig = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh)
        ? activeBoardedNpcCar.mesh
        : (controlMode === 'hijacked_car' && activeHijackedVehicle
            ? activeHijackedVehicle.mesh
            : getActiveRigObject());
    const prevPos = prevRig ? prevRig.position.clone() : new THREE.Vector3(16, 0, -106);

    if ((prevMode === 'jet' || prevMode === 'heli') && nextMode === 'soldier') {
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

    if (playerGroup && !(typeof playerCarImpounded !== 'undefined' && playerCarImpounded)) {
        playerGroup.visible = true;
    }

    if (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar) {
        activeBoardedNpcCar.stolen = false;
        activeBoardedNpcCar = null;
    }

    if (prevMode === 'hijacked_car' && activeHijackedVehicle) {
        activeHijackedVehicle.hijacked = false;
        activeHijackedVehicle = null;
    }

    if (nextMode === 'soldier') {
        if (!soldierGroup) return;
        let spawnX = prevPos.x;
        let spawnZ = prevPos.z;
        if ((prevMode === 'vehicle' || prevMode === 'hijacked_car') && prevRig) {
            spawnX = prevRig.position.x - Math.cos(yaw) * 3.8;
            spawnZ = prevRig.position.z + Math.sin(yaw) * 3.8;
        }
        const landY = getEffectiveFloorHeight(spawnX, spawnZ, prevPos.y);
        soldierGroup.position.set(spawnX, landY, spawnZ);
        soldierGroup.rotation.y = yaw;
        soldierGroup.visible = true;
        controlMode = 'soldier';
        attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
    } else if (nextMode === 'jet') {
        if (!singleJet) return;
        if (soldierGroup) soldierGroup.visible = false;
        const startY = Math.max(getEffectiveFloorHeight(singleJet.position.x, singleJet.position.z, singleJet.position.y), singleJet.position.y);
        singleJet.position.set(singleJet.position.x, startY, singleJet.position.z);
        yaw = singleJet.rotation.y;
        jetSpeed = 0;
        controlMode = 'jet';
        attachCameraToRig(singleJet, 0, 6.5, 16.5, -0.18);
    } else if (nextMode === 'heli') {
        if (!singleHeli) return;
        if (soldierGroup) soldierGroup.visible = false;
        const startY = Math.max(getEffectiveFloorHeight(singleHeli.position.x, singleHeli.position.z, singleHeli.position.y), singleHeli.position.y);
        singleHeli.position.set(singleHeli.position.x, startY, singleHeli.position.z);
        yaw = singleHeli.rotation.y;
        heliSpeed = 0;
        heliVerticalSpeed = 0;
        controlMode = 'heli';
        attachCameraToRig(singleHeli, 0, 6.5, 16.0, -0.18);
    } else {
        if (!playerGroup || (typeof playerCarImpounded !== 'undefined' && playerCarImpounded)) return;
        if (soldierGroup) soldierGroup.visible = false;
        const groundY = getEffectiveFloorHeight(playerGroup.position.x, playerGroup.position.z, playerGroup.position.y);
        playerGroup.position.set(playerGroup.position.x, groundY, playerGroup.position.z);
        playerGroup.visible = true;
        yaw = playerGroup.rotation.y;
        controlMode = 'vehicle';
        attachCameraToRig(playerGroup, 0, 7.5, 13.5, -0.22);
    }

    updateVesselHudLabel();
    updateMobileControlVisibility();
}

function tryBoardNearbyAircraftOrToggleSoldier() {
    const pos = getActivePlayerPos();
    if (controlMode === 'hijacked_car') {
        switchControlMode('soldier');
        return;
    }
    if (controlMode !== 'jet' && singleJet && pos.distanceTo(singleJet.position) < 16) {
        switchControlMode('jet');
        return;
    }
    if (controlMode !== 'heli' && singleHeli && pos.distanceTo(singleHeli.position) < 16) {
        switchControlMode('heli');
        return;
    }
    if (controlMode === 'soldier') {
        if (typeof getNearestHijackableVehicle === 'function') {
            const targetCar = getNearestHijackableVehicle(pos);
            if (targetCar && typeof hijackStreetVehicle === 'function') {
                hijackStreetVehicle(targetCar);
                return;
            }
        }
        const carAvailable = playerGroup && playerGroup.visible && !(typeof playerCarImpounded !== 'undefined' && playerCarImpounded);
        if (carAvailable && pos.distanceTo(playerGroup.position) < 12) {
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

    if (typeof handleStreetLifeInteract === 'function' && handleStreetLifeInteract()) {
        return;
    }

    tryBoardNearbyAircraftOrToggleSoldier();
}

function fireProjectile() {
    const now = performance.now();
    if (now - lastFireTime < 140) return;
    lastFireTime = now;

    const rig = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh)
        ? activeBoardedNpcCar.mesh
        : (controlMode === 'hijacked_car' && activeHijackedVehicle
            ? activeHijackedVehicle.mesh
            : getActiveRigObject());
    if (!rig || !scene) return;

    const aimTarget = getAimPointFromPointer();
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const muzzleOffset = controlMode === 'soldier'
        ? forward.clone().multiplyScalar(1.35).add(new THREE.Vector3(0, 2.1, 0))
        : forward.clone().multiplyScalar(3.6).add(new THREE.Vector3(0, 2.6, 0));

    const origin = rig.position.clone().add(muzzleOffset);
    const dir = aimTarget.clone().sub(origin);
    if (dir.lengthSq() < 0.001) {
        dir.copy(forward);
    } else {
        dir.normalize();
    }

    const bolt = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x00ffff })
    );
    bolt.position.copy(origin);
    scene.add(bolt);

    projectiles.push({
        mesh: bolt,
        vel: dir.multiplyScalar(4.8),
        life: 90,
        bouncesLeft: 3
    });

    if (typeof notifyPlayerFiredWeapon === 'function') {
        notifyPlayerFiredWeapon(aimTarget);
    }

    if (controlMode === 'soldier') {
        rifleRecoilOffset = 0.25;
    }
}

function removeImpactMarkEntry(entry) {
    if (!entry) return;
    const mesh = entry.mesh || entry;
    if (mesh) {
        if (scene) scene.remove(mesh);
        if (mesh.geometry && typeof mesh.geometry.dispose === 'function') mesh.geometry.dispose();
        if (mesh.material && typeof mesh.material.dispose === 'function') mesh.material.dispose();
    }
}

function spawnImpactMark(pt, normal) {
    if (!scene) return;
    const markGeo = new THREE.CircleGeometry(0.55, 12);
    const markMat = new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9
    });
    const mark = new THREE.Mesh(markGeo, markMat);
    const n = normal && normal.lengthSq() > 0.0001 ? normal.clone().normalize() : new THREE.Vector3(0, 1, 0);
    mark.position.copy(pt).addScaledVector(n, 0.04);
    mark.lookAt(mark.position.clone().add(n));
    scene.add(mark);

    if (Array.isArray(impactMarks)) {
        impactMarks.push({
            mesh: mark,
            age: 0,
            maxAge: IMPACT_MARK_LIFETIME_SEC,
            initialOpacity: 0.9
        });
        if (impactMarks.length > 140) {
            const oldest = impactMarks.shift();
            removeImpactMarkEntry(oldest);
        }
    }
}

function updateImpactMarks(dt) {
    if (!Array.isArray(impactMarks) || impactMarks.length === 0) return;

    for (let i = impactMarks.length - 1; i >= 0; i--) {
        const entry = impactMarks[i];
        const mesh = entry && entry.mesh ? entry.mesh : entry;
        if (!mesh) {
            impactMarks.splice(i, 1);
            continue;
        }

        if (typeof entry.age === 'number' && typeof entry.maxAge === 'number') {
            entry.age += dt;
            const progress = Math.min(1, entry.age / entry.maxAge);
            const startOp = typeof entry.initialOpacity === 'number' ? entry.initialOpacity : 0.9;
            if (mesh.material) {
                mesh.material.transparent = true;
                mesh.material.opacity = startOp * (1 - progress);
            }
            if (entry.age >= entry.maxAge) {
                removeImpactMarkEntry(entry);
                impactMarks.splice(i, 1);
            }
        }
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

function getEarthCollisionBoxes() {
    const boxes = cachedObstacleBounds.slice();

    if (Array.isArray(venueColliders) && venueColliders.length > 0) {
        for (const obj of venueColliders) {
            if (!obj) continue;
            if (Array.isArray(streetEntities) && streetEntities.some(e => e && e.kind === 'pedestrian' && (e.mesh === obj || e.mesh.children.includes(obj)))) {
                continue;
            }
            if (activeHijackedVehicle && activeHijackedVehicle.mesh && (activeHijackedVehicle.mesh === obj || activeHijackedVehicle.mesh.children.includes(obj))) {
                continue;
            }
            obj.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(obj);
            if (!box.isEmpty()) {
                boxes.push({
                    minX: box.min.x - 0.2,
                    maxX: box.max.x + 0.2,
                    minZ: box.min.z - 0.2,
                    maxZ: box.max.z + 0.2,
                    minY: box.min.y - 1.5,
                    maxY: box.max.y + 1.0
                });
            }
        }
    }

    if (controlMode !== 'vehicle' && playerGroup && playerGroup.visible && !(typeof playerCarImpounded !== 'undefined' && playerCarImpounded)) {
        playerGroup.updateMatrixWorld(true);
        const carBox = new THREE.Box3().setFromObject(playerGroup);
        if (!carBox.isEmpty()) {
            boxes.push({
                minX: carBox.min.x - 0.2,
                maxX: carBox.max.x + 0.2,
                minZ: carBox.min.z - 0.2,
                maxZ: carBox.max.z + 0.2,
                minY: carBox.min.y - 1.0,
                maxY: carBox.max.y + 1.0
            });
        }
    }

    [
        { mesh: singleJet, isCurrent: controlMode === 'jet', pad: 1.2 },
        { mesh: singleHeli, isCurrent: controlMode === 'heli', pad: 1.2 }
    ].forEach(ac => {
        if (!ac.mesh || !ac.mesh.visible || ac.isCurrent) return;
        ac.mesh.updateMatrixWorld(true);
        const acBox = new THREE.Box3().setFromObject(ac.mesh);
        if (!acBox.isEmpty()) {
            boxes.push({
                minX: acBox.min.x - ac.pad,
                maxX: acBox.max.x + ac.pad,
                minZ: acBox.min.z - ac.pad,
                maxZ: acBox.max.z + ac.pad,
                minY: acBox.min.y - 3.0,
                maxY: acBox.max.y + 4.0
            });
        }
    });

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

    const effectiveRadius = (controlMode === 'soldier') ? Math.max(radius, 1.6) : Math.max(radius, 2.4);
    const boxes = getEarthCollisionBoxes();
    const start = prevPos ? prevPos.clone() : nextPos.clone();
    const totalDx = nextPos.x - start.x;
    const totalDz = nextPos.z - start.z;
    const totalDist = Math.hypot(totalDx, totalDz);

    const maxStep = 0.35;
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

function updateHijackedVehicleMovement(dt) {
    if (!activeHijackedVehicle || !activeHijackedVehicle.mesh || isAnyOverlayOpen()) return;
    const carMesh = activeHijackedVehicle.mesh;
    const prevX = carMesh.position.x;
    const prevPos = carMesh.position.clone();

    let turning = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) turning += 1;
    if (keys['KeyD'] || keys['ArrowRight']) turning -= 1;

    yaw += turning * (turnSpeed * 1.05) * (dt * 60);
    carMesh.rotation.y = yaw;

    let forwardInput = 0;
    if (keys['KeyW'] || keys['ArrowUp']) forwardInput += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forwardInput -= 0.75;

    const speed = forwardInput * (boatSpeed * 1.15) * (dt * 60);
    const moveX = -Math.sin(yaw) * speed;
    const moveZ = -Math.cos(yaw) * speed;

    const candidate = carMesh.position.clone();
    candidate.x += moveX;
    candidate.z += moveZ;

    const resolved = resolveHorizontalCollisions(prevPos, candidate, 2.5);
    carMesh.position.x = resolved.x;
    carMesh.position.z = resolved.z;
    carMesh.position.y = getEffectiveFloorHeight(resolved.x, resolved.z, carMesh.position.y);

    if (currentMap === 'earth') {
        if (checkOneWaySneakCrossing(prevX, carMesh.position, leftSneakGapPos)) {
            triggerSneakThrough('SOUTH');
        } else if (checkOneWaySneakCrossing(prevX, carMesh.position, rightSneakGapPos)) {
            triggerSneakThrough('NORTH');
        }
    }
}

function updateVehicleMovement(dt) {
    if (!playerGroup || isAnyOverlayOpen()) return;
    if (typeof playerCarImpounded !== 'undefined' && playerCarImpounded) return;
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

    const resolved = resolveHorizontalCollisions(prevPos, candidate, 2.4);
    playerGroup.position.x = resolved.x;
    playerGroup.position.z = resolved.z;
    playerGroup.position.y = getEffectiveFloorHeight(resolved.x, resolved.z, playerGroup.position.y);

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

    const resolved = resolveHorizontalCollisions(prevPos, candidate, 1.6);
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
        jetSpeed = Math.min(4.2, jetSpeed + 2.6 * dt);
    } else if (keys['KeyS'] || keys['ArrowDown']) {
        jetSpeed = Math.max(-3.2, jetSpeed - 2.6 * dt);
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

    if (singleJet.position.y <= floorY + 0.01 && climbInput <= 0 && !(keys['KeyW'] || keys['ArrowUp']) && !(keys['KeyS'] || keys['ArrowDown'])) {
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

    const playerPos = getActivePlayerPos();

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

function updateProjectilesAndParticles(dt) {
    if (!scene) return;
    const minSurfaceY = getEffectiveFloorHeight(0, 0, 0);
    const hitRay = new THREE.Raycaster();
    const firingRig = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh)
        ? activeBoardedNpcCar.mesh
        : (controlMode === 'hijacked_car' && activeHijackedVehicle
            ? activeHijackedVehicle.mesh
            : (typeof getActiveRigObject === 'function' ? getActiveRigObject() : null));

    const solidTargets = [];
    buildableMeshes.forEach(m => { if (m) solidTargets.push(m); });
    venueColliders.forEach(m => { if (m) solidTargets.push(m); });
    if (playerGroup && playerGroup.visible && playerGroup !== firingRig) solidTargets.push(playerGroup);
    if (soldierGroup && soldierGroup.visible && soldierGroup !== firingRig) solidTargets.push(soldierGroup);
    if (singleJet && singleJet !== firingRig) solidTargets.push(singleJet);
    if (singleHeli && singleHeli !== firingRig) solidTargets.push(singleHeli);

    for (let i = projectiles.length - 1; i >= 0; i--) {
        const b = projectiles[i];
        const startPt = b.mesh.position.clone();
        const stepVec = b.vel.clone().multiplyScalar(dt * 60);
        const stepLen = stepVec.length();

        let hitHandled = false;
        if (stepLen > 0.0001 && solidTargets.length > 0) {
            const dir = stepVec.clone().normalize();
            hitRay.set(startPt, dir);
            hitRay.near = 0.05;
            hitRay.far = stepLen + 0.35;
            const hits = hitRay.intersectObjects(solidTargets, true);
            if (hits.length > 0) {
                const hit = hits[0];
                const worldNormal = hit.face
                    ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
                    : dir.clone().negate();

                spawnImpactMark(hit.point, worldNormal);
                spawnExplosion(hit.point);

                if (!b.fromPolice && typeof checkStreetProjectileHits === 'function') {
                    checkStreetProjectileHits(hit.point);
                }

                if (
                    typeof eastWingDoorState !== 'undefined' &&
                    eastWingDoorState.touchScreenMesh &&
                    hit.object === eastWingDoorState.touchScreenMesh &&
                    typeof toggleEastWingBlastDoor === 'function'
                ) {
                    toggleEastWingBlastDoor();
                }

                if (typeof b.bouncesLeft === 'number' && b.bouncesLeft > 0) {
                    b.bouncesLeft--;
                    const speed = b.vel.length();
                    const reflectedDir = dir.clone().sub(worldNormal.clone().multiplyScalar(2 * dir.dot(worldNormal))).normalize();
                    b.vel.copy(reflectedDir.multiplyScalar(speed * 0.85));
                    b.mesh.position.copy(hit.point).addScaledVector(worldNormal, 0.25);
                    b.life = Math.max(10, b.life - 8);
                    hitHandled = true;
                } else {
                    scene.remove(b.mesh);
                    projectiles.splice(i, 1);
                    hitHandled = true;
                }
            }
        }

        if (hitHandled) continue;

        b.mesh.position.add(stepVec);
        if (!b.fromPolice && typeof checkStreetProjectileHits === 'function') {
            if (checkStreetProjectileHits(b.mesh.position)) {
                spawnExplosion(b.mesh.position);
                scene.remove(b.mesh);
                projectiles.splice(i, 1);
                continue;
            }
        }

        b.life--;

        if (b.life <= 0 || b.mesh.position.y <= minSurfaceY + 0.1) {
            if (b.mesh.position.y <= minSurfaceY + 0.25) {
                spawnImpactMark(new THREE.Vector3(b.mesh.position.x, minSurfaceY, b.mesh.position.z), new THREE.Vector3(0, 1, 0));
                spawnExplosion(b.mesh.position);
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

    const pos = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh)
        ? activeBoardedNpcCar.mesh.position
        : (controlMode === 'hijacked_car' && activeHijackedVehicle
            ? activeHijackedVehicle.mesh.position
            : getActivePlayerPos());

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

    if (typeof getStreetLifeInteractLabel === 'function') {
        const slLabel = getStreetLifeInteractLabel(pos);
        if (slLabel) {
            promptEl.innerText = slLabel;
            promptEl.style.display = 'block';
            return;
        }
    }

    if (controlMode === 'soldier' && typeof getNearestHijackableVehicle === 'function') {
        const nearCar = getNearestHijackableVehicle(pos);
        if (nearCar) {
            promptEl.innerText = '[R] HIJACK VEHICLE & PULL DRIVER OUT';
            promptEl.style.display = 'block';
            return;
        }
    }

    if (
        controlMode === 'soldier' &&
        playerGroup &&
        playerGroup.visible &&
        !(typeof playerCarImpounded !== 'undefined' && playerCarImpounded) &&
        pos.distanceTo(playerGroup.position) < 12
    ) {
        promptEl.innerText = '[R] ENTER WASTELANDER CAR';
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

    try {
        if (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar) {
            // Driven by updateStreetLife(dt)
        } else if (controlMode === 'hijacked_car') updateHijackedVehicleMovement(dt);
        else if (controlMode === 'soldier') updateSoldierMovement(dt);
        else if (controlMode === 'jet') updateFighterJet(dt);
        else if (controlMode === 'heli') updateHelicopter(dt);
        else updateVehicleMovement(dt);

        updateDoorsAndHatch(dt);
        updateProjectilesAndParticles(dt);
        updateImpactMarks(dt);

        if (typeof updateStreetLife === 'function') {
            updateStreetLife(dt);
        }

        if (typeof updateSpaceGame === 'function') {
            updateSpaceGame(dt);
        }

        if (typeof updateMothershipGame === 'function') {
            updateMothershipGame(dt);
        }

        const activePos = (typeof activeBoardedNpcCar !== 'undefined' && activeBoardedNpcCar && activeBoardedNpcCar.mesh)
            ? activeBoardedNpcCar.mesh.position
            : (controlMode === 'hijacked_car' && activeHijackedVehicle
                ? activeHijackedVehicle.mesh.position
                : getActivePlayerPos());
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
    } catch (err) {
        console.error('Frame update error:', err);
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
        } else if (e.code === 'KeyG' && !isAnyOverlayOpen()) {
            if (typeof triggerDetonationAtAimOrPlayer === 'function') {
                triggerDetonationAtAimOrPlayer();
            }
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
