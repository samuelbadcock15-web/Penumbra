// =========================================================================
// MAIN LOOP, MOVEMENT, COLLISIONS, FLIGHT, SPACE STATION & INPUT HANDLERS
// =========================================================================
function updateVesselHudLabel() {
    const vesselEl = document.getElementById('vessel-mode-hud');
    if (!vesselEl) return;
    if (currentMap === 'space') {
        vesselEl.innerText = 'VIPER-1 // ORBITAL STATION';
    } else if (secretMissionActive && secretMissionStage === 'launch_to_orbit') {
        vesselEl.innerText = `MISSION: CLIMB > ${SPACE_WARP_ALTITUDE} IN VIPER-1`;
    } else if (controlMode === 'soldier') {
        vesselEl.innerText = 'SOLDIER (ON FOOT)';
    } else if (controlMode === 'jet') {
        vesselEl.innerText = 'VIPER-1 JET';
    } else if (controlMode === 'heli') {
        vesselEl.innerText = 'APACHE HELI';
    } else {
        vesselEl.innerText = 'PATROL CRUISER';
    }
}

function enterSpaceStationMap() {
    if (currentMap === 'space') return;
    currentMap = 'space';
    secretMissionStage = 'orbit_reached';

    if (typeof buildSpaceStationWorld === 'function') {
        buildSpaceStationWorld();
    }

    scene.background = new THREE.Color(0x010206);
    if (scene.fog) {
        scene.fog.color.setHex(0x010206);
        scene.fog.density = 0.00035;
    }
    if (spaceStarfield) spaceStarfield.visible = true;

    // Hide Earth-only overworld HUDs/panels in deep space
    const nBtn = document.getElementById('btn-national-app');
    if (nBtn) nBtn.style.display = 'none';
    if (nationalAppActive) toggleNationalApp(false);
    if (safeHouseActive) toggleSafeHouse(false);
    const gmPanel = document.getElementById('guest-machine-panel');
    if (gmPanel) gmPanel.style.display = 'none';
    const rPanel = document.getElementById('redemption-panel');
    if (rPanel) rPanel.style.display = 'none';

    // Park jet cleanly on the orbital station landing pad
    if (singleJet) {
        jetSpeed = 0;
        jetPitch = 0;
        jetRoll = 0;
        singleJet.position.set(SPACE_STATION_CENTER.x, SPACE_DECK_Y + 1.4, SPACE_STATION_CENTER.z + 24);
        singleJet.rotation.set(0, Math.PI, 0);
        singleJet.visible = true;
    }
    controlMode = 'jet';
    attachCameraToRig(singleJet, 0, 7.5, 22, -0.14);

    updateStatusHud();
    updateVesselHudLabel();
    showEntryBanner(
        'WELCOME TO ORBITAL SPACE STATION!',
        'DEEP SPACE DOCKING COMPLETE // PRESS [F] TO WALK ON STATION DECK',
        '#00FFFF',
        'rgba(0, 18, 34, 0.95)'
    );
}

function returnToEarthFromSpace() {
    if (currentMap !== 'space') return;
    currentMap = 'earth';

    scene.background = new THREE.Color(earthSkyColor);
    if (scene.fog) {
        scene.fog.color.setHex(earthSkyColor);
        scene.fog.density = earthFogDensity;
    }
    if (spaceStarfield) spaceStarfield.visible = false;

    if (singleJet) {
        jetSpeed = 0;
        jetPitch = 0;
        jetRoll = 0;
        singleJet.position.set(-14, 0.2, -106);
        singleJet.rotation.set(0, 0, 0);
        singleJet.visible = true;
    }

    if (controlMode === 'soldier' && soldierGroup) {
        soldierGroup.position.set(-14, 0, -98);
        soldierGroup.rotation.set(0, 0, 0);
        attachCameraToRig(soldierGroup, 0, 5.2, 11, -0.14);
    } else {
        controlMode = 'jet';
        attachCameraToRig(singleJet, 0, 8.5, 24, -0.15);
    }

    updateStatusHud();
    updateVesselHudLabel();
    syncNationalAppUI();
    showEntryBanner(
        'RE-ENTRY COMPLETE — BACK ON EARTH',
        'RETURNED TO AIRFIELD & HIGH STREET SECTOR',
        '#20C20E',
        'rgba(4, 22, 10, 0.95)'
    );
}

function getActiveCollisionBoxes() {
    if (currentMap === 'space') {
        return Array.isArray(spaceStationColliders) ? spaceStationColliders : [];
    }
    return typeof getEarthCollisionBoxes === 'function' ? getEarthCollisionBoxes() : [];
}

function resolveHorizontalCollision(pos, radius, minY = 0, maxY = 6) {
    const boxes = getActiveCollisionBoxes();
    if (!boxes || boxes.length === 0) return false;

    let collided = false;
    for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (maxY < b.minY || minY > b.maxY) continue;

        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
            collided = true;
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
                const overlap = radius - dist;
                pos.x += (dx / dist) * overlap;
                pos.z += (dz / dist) * overlap;
            } else {
                const penLeft = Math.abs(pos.x - b.minX);
                const penRight = Math.abs(b.maxX - pos.x);
                const penTop = Math.abs(pos.z - b.minZ);
                const penBot = Math.abs(b.maxZ - pos.z);
                const minPen = Math.min(penLeft, penRight, penTop, penBot);
                if (minPen === penLeft) pos.x = b.minX - radius;
                else if (minPen === penRight) pos.x = b.maxX + radius;
                else if (minPen === penTop) pos.z = b.minZ - radius;
                else pos.z = b.maxZ + radius;
            }
        }
    }
    return collided;
}

function getFloorHeightAt(x, z, currentY = 0) {
    if (currentMap === 'space') {
        if (Math.abs(x - SPACE_STATION_CENTER.x) <= 95 && Math.abs(z - SPACE_STATION_CENTER.z) <= 95) {
            return SPACE_DECK_Y;
        }
        return -999;
    }

    let floorY = 0;
    if (
        typeof MEGA_X !== 'undefined' &&
        typeof MEGA_WIDTH !== 'undefined' &&
        typeof MEGA_CENTER_Z !== 'undefined' &&
        typeof MEGA_DEPTH !== 'undefined' &&
        typeof ROOF_TOP_Y !== 'undefined'
    ) {
        const halfW = MEGA_WIDTH / 2 + 1.5;
        const halfD = MEGA_DEPTH / 2 + 1.5;
        const insideRoofXZ =
            Math.abs(x - MEGA_X) <= halfW &&
            Math.abs(z - MEGA_CENTER_Z) <= halfD;
        if (insideRoofXZ && currentY >= ROOF_TOP_Y - 4.5) {
            floorY = Math.max(floorY, ROOF_TOP_Y);
        }
    }
    return floorY;
}

function fireWeapon() {
    if (isAnyOverlayOpen()) return;
    const now = performance.now();
    if (now - lastFireTime < 150) return;
    lastFireTime = now;

    const rig = getActiveRigObject();
    if (!rig) return;

    const aimPt = getAimPointFromPointer();
    updateTorchAim(aimPt);

    const origin = rig.position.clone();
    if (controlMode === 'soldier') {
        origin.y += 1.65;
        rifleRecoilOffset = 0.22;
    } else if (controlMode === 'jet') {
        origin.y += 1.2;
    } else if (controlMode === 'heli') {
        origin.y += 1.1;
    } else {
        origin.y += 1.8;
    }

    const dir = aimPt.clone().sub(origin);
    if (dir.lengthSq() < 0.0001) {
        dir.set(0, 0, -1).applyQuaternion(rig.quaternion);
    }
    dir.normalize();

    const projGeo = new THREE.SphereGeometry(0.45, 8, 8);
    const projMat = new THREE.MeshBasicMaterial({
        color: currentMap === 'space' ? 0x00ffff : 0xffee55
    });
    const proj = new THREE.Mesh(projGeo, projMat);
    proj.position.copy(origin).addScaledVector(dir, 2.2);
    proj.userData = {
        vel: dir.multiplyScalar(currentMap === 'space' ? 6.5 : 4.8),
        life: 90
    };
    scene.add(proj);
    projectiles.push(proj);
}

function switchControlMode() {
    if (isAnyOverlayOpen()) return;

    if (currentMap === 'space') {
        if (controlMode === 'jet' && soldierGroup && singleJet) {
            controlMode = 'soldier';
            soldierGroup.position.set(singleJet.position.x - 4.5, SPACE_DECK_Y, singleJet.position.z);
            soldierGroup.rotation.copy(singleJet.rotation);
            attachCameraToRig(soldierGroup, 0, 5.2, 11, -0.14);
        } else if (singleJet) {
            controlMode = 'jet';
            singleJet.position.set(SPACE_STATION_CENTER.x, SPACE_DECK_Y + 1.4, SPACE_STATION_CENTER.z + 24);
            singleJet.rotation.set(0, Math.PI, 0);
            jetSpeed = 0;
            jetPitch = 0;
            jetRoll = 0;
            attachCameraToRig(singleJet, 0, 7.5, 22, -0.14);
        }
        updateVesselHudLabel();
        refreshSpinButtonVisibility();
        return;
    }

    const activeRig = getActiveRigObject();
    const basePos = activeRig ? activeRig.position.clone() : new THREE.Vector3(16, 0, -106);

    if (controlMode === 'soldier') {
        const dJet = singleJet ? basePos.distanceTo(singleJet.position) : Infinity;
        const dHeli = singleHeli ? basePos.distanceTo(singleHeli.position) : Infinity;
        const dCar = playerGroup ? basePos.distanceTo(playerGroup.position) : Infinity;

        if (dJet < 18 && singleJet) {
            controlMode = 'jet';
            jetSpeed = 0;
            jetPitch = 0;
            jetRoll = 0;
            attachCameraToRig(singleJet, 0, 8.5, 24, -0.15);
        } else if (dHeli < 18 && singleHeli) {
            controlMode = 'heli';
            heliSpeed = 0;
            heliVerticalSpeed = 0;
            heliPitch = 0;
            heliRoll = 0;
            attachCameraToRig(singleHeli, 0, 7.5, 22, -0.14);
        } else if (dCar < 18 && playerGroup) {
            controlMode = 'vehicle';
            attachCameraToRig(playerGroup, 0, 8, 18, -0.15);
        } else if (playerGroup) {
            controlMode = 'vehicle';
            playerGroup.position.set(basePos.x, Math.max(0, basePos.y), basePos.z);
            attachCameraToRig(playerGroup, 0, 8, 18, -0.15);
        }
    } else if (soldierGroup) {
        controlMode = 'soldier';
        const exitY = Math.max(0, basePos.y);
        soldierGroup.position.set(basePos.x + 3.5, exitY, basePos.z + 3.5);
        soldierGroup.rotation.set(0, activeRig ? activeRig.rotation.y : 0, 0);
        attachCameraToRig(soldierGroup, 0, 5.2, 11, -0.14);
    }

    updateVesselHudLabel();
    refreshSpinButtonVisibility();
}

function updateSoldier(dt) {
    if (!soldierGroup) return;

    if (crowbarSwingTimer > 0) {
        crowbarSwingTimer = Math.max(0, crowbarSwingTimer - dt);
        if (heldCrowbarMesh) {
            heldCrowbarMesh.rotation.x = -0.5 - Math.sin((1 - crowbarSwingTimer / 0.65) * Math.PI) * 1.4;
        }
    } else if (heldCrowbarMesh) {
        heldCrowbarMesh.rotation.x = -0.35;
    }

    if (pendingFireExitPryDelay > 0) {
        pendingFireExitPryDelay = Math.max(0, pendingFireExitPryDelay - dt);
        if (pendingFireExitPryDelay === 0 && typeof completeFireExitPry === 'function') {
            completeFireExitPry();
        }
    }
    if (pendingRoofHatchPryDelay > 0) {
        pendingRoofHatchPryDelay = Math.max(0, pendingRoofHatchPryDelay - dt);
        if (pendingRoofHatchPryDelay === 0 && typeof completeRoofHatchPry === 'function') {
            completeRoofHatchPry();
        }
    }

    if (isRappelling) {
        const climbSpeed = 14.0 * dt;
        if (soldierGroup.position.y > rappelTargetY) {
            soldierGroup.position.y = Math.max(rappelTargetY, soldierGroup.position.y - climbSpeed);
            if (soldierGroup.position.y <= rappelTargetY + 0.05) {
                soldierGroup.position.y = rappelTargetY;
                isRappelling = false;
                if (ropeCutPending && typeof beginRopeCutAndDrop === 'function') {
                    beginRopeCutAndDrop();
                }
            }
        } else if (soldierGroup.position.y < rappelTargetY) {
            soldierGroup.position.y = Math.min(rappelTargetY, soldierGroup.position.y + climbSpeed);
            if (soldierGroup.position.y >= rappelTargetY - 0.05) {
                soldierGroup.position.y = rappelTargetY;
                isRappelling = false;
            }
        } else {
            isRappelling = false;
        }
        return;
    }

    if (isAnyOverlayOpen()) return;

    const prevX = soldierGroup.position.x;
    const moveSpeed = (keys['ShiftLeft'] || keys['ShiftRight'] ? 22 : 13) * dt;
    const rotSpeed = 2.4 * dt;

    if (keys['KeyA'] || keys['ArrowLeft']) soldierGroup.rotation.y += rotSpeed;
    if (keys['KeyD'] || keys['ArrowRight']) soldierGroup.rotation.y -= rotSpeed;

    let moving = false;
    const forward = new THREE.Vector3(-Math.sin(soldierGroup.rotation.y), 0, -Math.cos(soldierGroup.rotation.y));
    const right = new THREE.Vector3(Math.cos(soldierGroup.rotation.y), 0, -Math.sin(soldierGroup.rotation.y));

    if (keys['KeyW'] || keys['ArrowUp']) {
        soldierGroup.position.addScaledVector(forward, moveSpeed);
        moving = true;
    }
    if (keys['KeyS'] || keys['ArrowDown']) {
        soldierGroup.position.addScaledVector(forward, -moveSpeed * 0.75);
        moving = true;
    }
    if (keys['KeyQ']) {
        soldierGroup.position.addScaledVector(right, -moveSpeed * 0.85);
        moving = true;
    }
    if (keys['KeyE']) {
        soldierGroup.position.addScaledVector(right, moveSpeed * 0.85);
        moving = true;
    }

    const floorY = getFloorHeightAt(soldierGroup.position.x, soldierGroup.position.z, soldierGroup.position.y);
    if (currentMap === 'space' && floorY < -100) {
        soldierGroup.position.set(SPACE_STATION_CENTER.x, SPACE_DECK_Y, SPACE_STATION_CENTER.z + 12);
    } else if (floorY >= 0) {
        soldierGroup.position.y = floorY;
    }

    resolveHorizontalCollision(soldierGroup.position, 1.35, soldierGroup.position.y, soldierGroup.position.y + 4.5);

    if (currentMap === 'earth' && soldierGroup.position.y < 4) {
        if (checkOneWaySneakCrossing(prevX, soldierGroup.position, leftSneakGapPos)) {
            triggerSneakThrough('NORTH');
        } else if (checkOneWaySneakCrossing(prevX, soldierGroup.position, rightSneakGapPos)) {
            triggerSneakThrough('SOUTH');
        }
    }

    if (moving) {
        soldierWalkPhase += dt * 11;
    } else {
        soldierWalkPhase = 0;
    }

    if (soldierParts) {
        const swing = moving ? Math.sin(soldierWalkPhase) * 0.65 : 0;
        if (soldierParts.leftLeg) soldierParts.leftLeg.rotation.x = swing;
        if (soldierParts.rightLeg) soldierParts.rightLeg.rotation.x = -swing;
        if (soldierParts.leftArm) soldierParts.leftArm.rotation.x = -swing * 0.7;
        if (soldierParts.rightArm) {
            rifleRecoilOffset = Math.max(0, rifleRecoilOffset - dt * 1.4);
            soldierParts.rightArm.rotation.x = -0.45 - rifleRecoilOffset;
        }
    }
}

function updateVehicle(dt) {
    if (!playerGroup || currentMap !== 'earth') return;
    if (isAnyOverlayOpen()) return;

    const prevX = playerGroup.position.x;
    const driveSpeed = (keys['ShiftLeft'] || keys['ShiftRight'] ? 36 : 22) * dt;
    const steerSpeed = 2.1 * dt;

    let steerInput = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) {
        playerGroup.rotation.y += steerSpeed;
        steerInput = 1;
    }
    if (keys['KeyD'] || keys['ArrowRight']) {
        playerGroup.rotation.y -= steerSpeed;
        steerInput = -1;
    }

    const forward = new THREE.Vector3(-Math.sin(playerGroup.rotation.y), 0, -Math.cos(playerGroup.rotation.y));
    let movedDist = 0;

    if (keys['KeyW'] || keys['ArrowUp']) {
        playerGroup.position.addScaledVector(forward, driveSpeed);
        movedDist = driveSpeed;
    }
    if (keys['KeyS'] || keys['ArrowDown']) {
        playerGroup.position.addScaledVector(forward, -driveSpeed * 0.7);
        movedDist = -driveSpeed * 0.7;
    }

    playerGroup.position.y = 0;
    resolveHorizontalCollision(playerGroup.position, 2.4, 0, 5.5);

    if (playerGroup.position.y < 4) {
        if (checkOneWaySneakCrossing(prevX, playerGroup.position, leftSneakGapPos)) {
            triggerSneakThrough('NORTH');
        } else if (checkOneWaySneakCrossing(prevX, playerGroup.position, rightSneakGapPos)) {
            triggerSneakThrough('SOUTH');
        }
    }

    if (Array.isArray(vehicleWheels) && movedDist !== 0) {
        for (const w of vehicleWheels) {
            if (w) w.rotation.x -= movedDist * 0.45;
        }
    }
    if (Array.isArray(frontWheelSteerPivots)) {
        for (const p of frontWheelSteerPivots) {
            if (p) p.rotation.y = steerInput * 0.35;
        }
    }
}

function updateJet(dt) {
    if (!singleJet) return;

    if (currentMap === 'space') {
        if (controlMode !== 'jet' || isAnyOverlayOpen()) return;
        const turnRate = 1.6 * dt;
        if (keys['KeyA'] || keys['ArrowLeft']) singleJet.rotation.y += turnRate;
        if (keys['KeyD'] || keys['ArrowRight']) singleJet.rotation.y -= turnRate;
        if (keys['KeyW'] || keys['ArrowUp']) {
            singleJet.translateZ(-24 * dt);
        }
        if (keys['KeyS'] || keys['ArrowDown']) {
            singleJet.translateZ(16 * dt);
        }
        if (keys['KeyQ']) singleJet.position.y += 14 * dt;
        if (keys['KeyE']) singleJet.position.y = Math.max(SPACE_DECK_Y + 1.2, singleJet.position.y - 14 * dt);
        return;
    }

    if (controlMode !== 'jet' || isAnyOverlayOpen()) return;

    const prevX = singleJet.position.x;
    const accel = 36 * dt;
    const maxSpeed = 72;

    if (keys['KeyW'] || keys['ArrowUp']) {
        jetSpeed = Math.min(maxSpeed, jetSpeed + accel);
    } else if (keys['KeyS'] || keys['ArrowDown']) {
        jetSpeed = Math.max(-12, jetSpeed - accel * 0.8);
    } else {
        jetSpeed *= Math.pow(0.45, dt);
        if (Math.abs(jetSpeed) < 0.1) jetSpeed = 0;
    }

    const yawRate = 1.8 * dt;
    if (keys['KeyA'] || keys['ArrowLeft']) {
        singleJet.rotation.y += yawRate;
        jetRoll = THREE.MathUtils.lerp(jetRoll, 0.45, 6 * dt);
    } else if (keys['KeyD'] || keys['ArrowRight']) {
        singleJet.rotation.y -= yawRate;
        jetRoll = THREE.MathUtils.lerp(jetRoll, -0.45, 6 * dt);
    } else {
        jetRoll = THREE.MathUtils.lerp(jetRoll, 0, 6 * dt);
    }

    const climbRate = 26 * dt;
    if (keys['KeyQ']) {
        singleJet.position.y += climbRate;
        jetPitch = THREE.MathUtils.lerp(jetPitch, 0.28, 6 * dt);
    } else if (keys['KeyE']) {
        singleJet.position.y = Math.max(0.2, singleJet.position.y - climbRate);
        jetPitch = THREE.MathUtils.lerp(jetPitch, -0.24, 6 * dt);
    } else {
        jetPitch = THREE.MathUtils.lerp(jetPitch, 0, 6 * dt);
    }

    const forward = new THREE.Vector3(-Math.sin(singleJet.rotation.y), 0, -Math.cos(singleJet.rotation.y));
    singleJet.position.addScaledVector(forward, jetSpeed * dt);
    singleJet.rotation.x = jetPitch;
    singleJet.rotation.z = jetRoll;

    if (singleJet.position.y <= 3.5) {
        singleJet.position.y = Math.max(0.2, singleJet.position.y);
        resolveHorizontalCollision(singleJet.position, 3.5, 0, 4.5);
    }

    checkAircraftFlyThrough(prevX, singleJet.position, 'VIPER-1 JET');

    if (secretMissionActive && secretMissionStage === 'launch_to_orbit' && singleJet.position.y >= SPACE_WARP_ALTITUDE) {
        enterSpaceStationMap();
    }
}

function updateHeli(dt) {
    if (!singleHeli || currentMap !== 'earth') return;

    if (Array.isArray(heliRotors)) {
        const rotorSpin = (controlMode === 'heli' ? 28 : 10) * dt;
        for (const r of heliRotors) {
            if (r) r.rotation.y += rotorSpin;
        }
    }

    if (controlMode !== 'heli' || isAnyOverlayOpen()) return;

    const prevX = singleHeli.position.x;
    const moveSpeed = (keys['ShiftLeft'] || keys['ShiftRight'] ? 42 : 28) * dt;
    const yawRate = 1.9 * dt;

    if (keys['KeyA'] || keys['ArrowLeft']) singleHeli.rotation.y += yawRate;
    if (keys['KeyD'] || keys['ArrowRight']) singleHeli.rotation.y -= yawRate;

    const forward = new THREE.Vector3(-Math.sin(singleHeli.rotation.y), 0, -Math.cos(singleHeli.rotation.y));
    const right = new THREE.Vector3(Math.cos(singleHeli.rotation.y), 0, -Math.sin(singleHeli.rotation.y));

    if (keys['KeyW'] || keys['ArrowUp']) singleHeli.position.addScaledVector(forward, moveSpeed);
    if (keys['KeyS'] || keys['ArrowDown']) singleHeli.position.addScaledVector(forward, -moveSpeed * 0.75);
    if (keys['KeyE']) singleHeli.position.addScaledVector(right, moveSpeed * 0.7);

    if (keys['KeyQ']) {
        singleHeli.position.y = Math.min(260, singleHeli.position.y + 18 * dt);
    } else if (keys['Space']) {
        singleHeli.position.y = Math.max(0.2, singleHeli.position.y - 16 * dt);
    } else {
        singleHeli.position.y = Math.max(0.2, singleHeli.position.y);
    }

    if (singleHeli.position.y <= 3.5) {
        resolveHorizontalCollision(singleHeli.position, 3.5, 0, 4.5);
    }

    checkAircraftFlyThrough(prevX, singleHeli.position, 'APACHE HELI');
}

function updateDoorsAndProps(dt) {
    if (safeHouseDoorPivot) {
        safeHouseDoorPivot.rotation.y = THREE.MathUtils.lerp(
            safeHouseDoorPivot.rotation.y,
            safeHouseDoorTargetAngle,
            8 * dt
        );
    }

    if (fireExitPivot) {
        fireExitPivot.rotation.y = THREE.MathUtils.lerp(
            fireExitPivot.rotation.y,
            fireExitTargetAngle,
            7 * dt
        );
    }

    if (fireExitAutoCloseArmed && fireExitOpen) {
        const pos = getActivePlayerPos();
        const dist = Math.hypot(pos.x - fireExitWorldPos.x, pos.z - fireExitWorldPos.z);
        if (dist > AUTO_CLOSE_CLEAR_RADIUS) {
            fireExitAutoCloseTimer -= dt;
            if (fireExitAutoCloseTimer <= 0) {
                fireExitOpen = false;
                fireExitTargetAngle = 0;
                fireExitAutoCloseArmed = false;
            }
        }
    }

    if (roofHatchPivot) {
        roofHatchPivot.rotation.z = THREE.MathUtils.lerp(
            roofHatchPivot.rotation.z,
            roofHatchTargetAngle,
            7 * dt
        );
    }

    if (roofHatchAutoCloseArmed && roofHatchOpen && !isRappelling) {
        const pos = getActivePlayerPos();
        const distXZ = Math.hypot(pos.x - roofHatchWorldPos.x, pos.z - roofHatchWorldPos.z);
        if (distXZ > AUTO_CLOSE_CLEAR_RADIUS) {
            roofHatchAutoCloseTimer -= dt;
            if (roofHatchAutoCloseTimer <= 0) {
                roofHatchOpen = false;
                roofHatchTargetAngle = 0;
                roofHatchAutoCloseArmed = false;
                if (ropeCutPending && typeof beginRopeCutAndDrop === 'function') {
                    beginRopeCutAndDrop();
                }
            }
        }
    }

    if (ropeSeveredAndFalling && rappelRopeGroup && rappelRopeGroup.visible) {
        ropeFallVelY -= 18.0 * dt;
        rappelRopeGroup.position.y += ropeFallVelY * dt;
        ropeFadeOpacity = Math.max(0, ropeFadeOpacity - 0.55 * dt);
        rappelRopeGroup.children.forEach(child => {
            if (child.material) {
                child.material.transparent = true;
                child.material.opacity = ropeFadeOpacity;
            }
        });
        if (ropeFadeOpacity <= 0.02 || rappelRopeGroup.position.y < -ROOF_TOP_Y - 12) {
            rappelRopeGroup.visible = false;
            ropeSeveredAndFalling = false;
            ropeFadeOpacity = 1.0;
        }
    }
}

function updateProjectilesAndParticles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.position.addScaledVector(p.userData.vel, dt * 60);
        p.userData.life--;
        if (p.userData.life <= 0) {
            scene.remove(p);
            if (p.geometry) p.geometry.dispose();
            if (p.material) p.material.dispose();
            projectiles.splice(i, 1);
        }
    }

    for (let i = explosionParticles.length - 1; i >= 0; i--) {
        const pt = explosionParticles[i];
        pt.position.addScaledVector(pt.userData.vel, dt * 60);
        pt.userData.life--;
        if (pt.userData.life <= 0) {
            scene.remove(pt);
            if (pt.geometry) pt.geometry.dispose();
            if (pt.material) pt.material.dispose();
            explosionParticles.splice(i, 1);
        }
    }
}

function updateInteractPrompt() {
    const promptEl = document.getElementById('interact-prompt');
    if (!promptEl) return;

    if (!gameActive || isAnyOverlayOpen() || currentMap === 'space') {
        promptEl.style.display = 'none';
        return;
    }

    const pos = getActivePlayerPos();
    const ctxItem = typeof getNearestContextualInteractable === 'function'
        ? getNearestContextualInteractable(pos)
        : null;

    if (ctxItem) {
        promptEl.innerText = ctxItem.label;
        promptEl.style.display = 'block';
        return;
    }

    if (controlMode === 'soldier') {
        const station = typeof getNearestStation === 'function' ? getNearestStation(pos) : null;
        if (station) {
            promptEl.innerText = station.label;
            promptEl.style.display = 'block';
            return;
        }
    }

    promptEl.style.display = 'none';
}

function animate() {
    requestAnimationFrame(animate);
    if (!renderer || !scene || !camera) return;

    const dt = clock ? Math.min(clock.getDelta(), 0.05) : 0.016;

    if (gameActive) {
        updateSoldier(dt);
        updateVehicle(dt);
        updateJet(dt);
        updateHeli(dt);
        updateDoorsAndProps(dt);
        updateProjectilesAndParticles(dt);
        updateInteractPrompt();

        const pos = getActivePlayerPos();
        if (typeof updatePenumbraProximity === 'function') {
            updatePenumbraProximity(pos);
        }
        updateTorchAim(getAimPointFromPointer());
    }

    renderer.render(scene, camera);
}

// =========================================================================
// INPUT LISTENERS
// =========================================================================
window.addEventListener('keydown', (e) => {
    const activeEl = document.activeElement;
    const isTyping = activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName);
    if (isTyping) return;

    keys[e.code] = true;

    if (e.code === 'Escape') {
        if (typeof dismissOverlayIfSafe === 'function' && dismissOverlayIfSafe()) {
            e.preventDefault();
        }
        return;
    }

    if (dialogueActive) {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= currentDialogueOptions.length) {
            e.preventDefault();
            currentDialogueOptions[num - 1].action();
            return;
        }
        if (e.code === 'KeyR') {
            e.preventDefault();
            closeDialogue();
            return;
        }
    }

    if (e.code === 'KeyF') {
        e.preventDefault();
        switchControlMode();
        return;
    }

    if (e.code === 'KeyR') {
        e.preventDefault();
        if (typeof handleCollectKeyR === 'function' && handleCollectKeyR()) {
            return;
        }
        if (isAnyOverlayOpen()) return;

        const pos = getActivePlayerPos();
        const ctxItem = typeof getNearestContextualInteractable === 'function'
            ? getNearestContextualInteractable(pos)
            : null;
        if (ctxItem && typeof ctxItem.action === 'function') {
            ctxItem.action();
            return;
        }

        if (controlMode === 'soldier') {
            const station = typeof getNearestStation === 'function' ? getNearestStation(pos) : null;
            if (station && typeof openStationInteraction === 'function') {
                openStationInteraction(station.id);
            }
        }
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

window.addEventListener('mousemove', (e) => {
    updatePointerFromClientXY(e.clientX, e.clientY);
});

window.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    updatePointerFromClientXY(e.clientX, e.clientY);

    if (typeof handleKioskScreenClick === 'function' && handleKioskScreenClick(e.clientX, e.clientY)) {
        return;
    }
    if (typeof handleSceneObjectClick === 'function' && handleSceneObjectClick(e.clientX, e.clientY)) {
        return;
    }

    if (!isAnyOverlayOpen() && gameActive) {
        isAimFiring = true;
        fireWeapon();
    }
});

window.addEventListener('mouseup', () => {
    isAimFiring = false;
});

window.addEventListener('resize', () => {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
