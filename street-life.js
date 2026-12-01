// =========================================================================
// CURRENT AREA PEDESTRIANS, CARJACKING, REPORTS, WANTED, POLICE & AMBULANCE
// =========================================================================

const streetPeds = [];
const streetNpcCars = [];
const streetPoliceCars = [];
const streetAmbulances = [];

let activeBoardedNpcCar = null;
let streetWantedLevel = 0;
let streetReportPos = null;
let streetReportTimer = 0;
let streetWantedDecayTimer = 0;
let streetLifeInitialized = false;

const REPORT_ESCAPE_RADIUS = 50;

function createStreetPedestrianMesh(shirtHex, pantsHex, skinHex) {
    const grp = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.6 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.55), shirtMat);
    torso.position.y = 1.85;
    torso.castShadow = true;
    grp.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), skinMat);
    head.position.y = 2.88;
    head.castShadow = true;
    grp.add(head);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.4), pantsMat);
    leftLeg.position.set(-0.24, 0.575, 0);
    grp.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.4), pantsMat);
    rightLeg.position.set(0.24, 0.575, 0);
    grp.add(rightLeg);

    return { grp, leftLeg, rightLeg };
}

function createStreetCarMesh(bodyHex, roofHex, isPolice = false, isAmbulance = false) {
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.45, metalness: 0.4 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.35, metalness: 0.5 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 6.8), bodyMat);
    chassis.position.y = 1.3;
    chassis.castShadow = true;
    grp.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.05, 3.1), cabinMat);
    cabin.position.set(0, 2.35, -0.2);
    cabin.castShadow = true;
    grp.add(cabin);

    if (isPolice || isAmbulance) {
        const lightColor = isPolice ? 0x2979ff : 0x00e676;
        const bar = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 0.35, 0.6),
            new THREE.MeshBasicMaterial({ color: lightColor })
        );
        bar.position.set(0, 3.02, -0.2);
        grp.add(bar);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.65, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.85 });

    [
        [-1.85, 0.85, 2.2],
        [1.85, 0.85, 2.2],
        [-1.85, 0.85, -2.2],
        [1.85, 0.85, -2.2]
    ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        grp.add(w);
    });

    return grp;
}

function initStreetLife() {
    if (streetLifeInitialized || typeof scene === 'undefined' || !scene) return;
    streetLifeInitialized = true;

    const pedConfigs = [
        { x: 26, z: -135, minZ: -165, maxZ: -65, shirt: 0x3b82f6, pants: 0x1e293b, skin: 0xd9a077 },
        { x: 34, z: -85,  minZ: -155, maxZ: -45, shirt: 0xf59e0b, pants: 0x27272a, skin: 0xc68642 },
        { x: 22, z: -60,  minZ: -140, maxZ: -25, shirt: 0x10b981, pants: 0x1f2937, skin: 0xf1c27d },
        { x: 40, z: -120, minZ: -165, maxZ: -55, shirt: 0xec4899, pants: 0x18181b, skin: 0x8d5524 }
    ];

    pedConfigs.forEach((cfg, idx) => {
        const built = createStreetPedestrianMesh(cfg.shirt, cfg.pants, cfg.skin);
        built.grp.position.set(cfg.x, 0, cfg.z);
        scene.add(built.grp);
        streetPeds.push({
            id: idx + 1,
            mesh: built.grp,
            leftLeg: built.leftLeg,
            rightLeg: built.rightLeg,
            x: cfg.x,
            z: cfg.z,
            minZ: cfg.minZ,
            maxZ: cfg.maxZ,
            dir: idx % 2 === 0 ? 1 : -1,
            speed: 4.5 + idx * 0.6,
            downed: false,
            fleeing: false,
            walkPhase: idx
        });
    });

    const carConfigs = [
        { x: 8,  z: -88,  minZ: -160, maxZ: -35, body: 0xb91c1c, roof: 0x1e293b, dir: 1 },
        { x: -4, z: -132, minZ: -165, maxZ: -40, body: 0x1d4ed8, roof: 0x0f172a, dir: -1 },
        { x: 12, z: -52,  minZ: -145, maxZ: -20, body: 0xd97706, roof: 0x1c1917, dir: 1 }
    ];

    carConfigs.forEach((cfg, idx) => {
        const mesh = createStreetCarMesh(cfg.body, cfg.roof, false, false);
        mesh.position.set(cfg.x, 0, cfg.z);
        mesh.rotation.y = cfg.dir > 0 ? 0 : Math.PI;
        scene.add(mesh);
        streetNpcCars.push({
            id: idx + 1,
            mesh,
            x: cfg.x,
            z: cfg.z,
            minZ: cfg.minZ,
            maxZ: cfg.maxZ,
            dir: cfg.dir,
            speed: 14,
            stolen: false
        });
    });
}

function dispatchEmergencyServices(crimePos) {
    streetReportPos = crimePos.clone();
    streetReportTimer = 6.0; // Seconds before police arrive if you don't leave the area

    if (streetPoliceCars.length === 0) {
        const pMesh = createStreetCarMesh(0x111827, 0xf8fafc, true, false);
        pMesh.position.set(-28, 0, -165);
        scene.add(pMesh);
        streetPoliceCars.push({ mesh: pMesh, arrived: false, speed: 26 });
    } else {
        streetPoliceCars[0].arrived = false;
    }

    if (streetAmbulances.length === 0) {
        const aMesh = createStreetCarMesh(0xf8fafc, 0x16a34a, false, true);
        aMesh.position.set(-36, 0, -155);
        scene.add(aMesh);
        streetAmbulances.push({ mesh: aMesh, targetPos: crimePos.clone(), arrived: false, speed: 22 });
    } else {
        streetAmbulances[0].targetPos = crimePos.clone();
        streetAmbulances[0].arrived = false;
    }

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'PEDESTRIAN DOWN // REPORTED!',
            'AMBULANCE & POLICE DISPATCHED — LEAVE AREA BEFORE COPS ARRIVE',
            '#ffaa00',
            'rgba(28, 14, 0, 0.95)'
        );
    }
}

function applyStreetWanted(reasonText) {
    let heatGain = 1;
    if (typeof hasChangedAppearance !== 'undefined' && hasChangedAppearance) heatGain = Math.max(1, heatGain - 0.35);
    if (typeof hasChangedPhone !== 'undefined' && hasChangedPhone) heatGain = Math.max(1, heatGain - 0.25);
    if (activeBoardedNpcCar && activeBoardedNpcCar.stolen) heatGain += 1;

    streetWantedLevel = Math.min(5, Math.max(1, Math.round(streetWantedLevel + heatGain)));
    streetWantedDecayTimer = 9.0;

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            `WANTED LEVEL ★${streetWantedLevel}`,
            `${reasonText} — DISGUISE/PHONE: ${(typeof hasChangedAppearance !== 'undefined' && hasChangedAppearance) ? 'ALT LOOK' : 'STD'} / ${(typeof hasChangedPhone !== 'undefined' && hasChangedPhone) ? 'BURNER' : 'MAIN'}`,
            '#ff3b30',
            'rgba(32, 4, 4, 0.96)'
        );
    }
}

function checkStreetProjectileHits(boltPos) {
    for (const ped of streetPeds) {
        if (ped.downed) continue;
        const dx = boltPos.x - ped.mesh.position.x;
        const dz = boltPos.z - ped.mesh.position.z;
        const dy = boltPos.y - (ped.mesh.position.y + 1.6);
        if (dx * dx + dz * dz < 2.2 && Math.abs(dy) < 2.2) {
            ped.downed = true;
            // Make pedestrian go horizontal on the ground
            ped.mesh.rotation.order = 'YXZ';
            ped.mesh.rotation.x = Math.PI / 2;
            ped.mesh.position.y = 0.35;
            dispatchEmergencyServices(ped.mesh.position.clone());
            return true;
        }
    }
    return false;
}

function getNearestNpcCarToBoard(pos) {
    if (typeof controlMode === 'undefined' || controlMode !== 'soldier') return null;
    for (const car of streetNpcCars) {
        if (pos.distanceTo(car.mesh.position) < 9.5) {
            return car;
        }
    }
    return null;
}

function boardNpcCar(car) {
    if (!car || typeof soldierGroup === 'undefined' || !soldierGroup) return;
    activeBoardedNpcCar = car;
    car.stolen = true;
    soldierGroup.visible = false;
    controlMode = 'vehicle';
    if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.visible = false;
    }
    if (typeof attachCameraToRig === 'function') {
        attachCameraToRig(car.mesh, 0, 7.2, 13.0, -0.22);
    }
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            `CARJACKED VEHICLE #${car.id}`,
            'DRIVE WITH [W/A/S/D] — PRESS [R] TO EXIT ON FOOT',
            '#00ffff',
            'rgba(0, 22, 34, 0.94)'
        );
    }
}

function exitNpcCarToSoldier() {
    if (!activeBoardedNpcCar || typeof soldierGroup === 'undefined' || !soldierGroup) return false;
    const carPos = activeBoardedNpcCar.mesh.position.clone();
    soldierGroup.position.set(carPos.x - 3.2, 0, carPos.z);
    soldierGroup.rotation.y = yaw;
    soldierGroup.visible = true;
    controlMode = 'soldier';
    activeBoardedNpcCar = null;
    if (typeof attachCameraToRig === 'function') {
        attachCameraToRig(soldierGroup, 0, 5.2, 8.5, -0.22);
    }
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    return true;
}

function handleStreetLifeInteract() {
    if (activeBoardedNpcCar) {
        return exitNpcCarToSoldier();
    }
    if (typeof getActivePlayerPos !== 'function') return false;
    const pos = getActivePlayerPos();
    const nearCar = getNearestNpcCarToBoard(pos);
    if (nearCar) {
        boardNpcCar(nearCar);
        return true;
    }
    return false;
}

function getStreetLifeInteractLabel(pos) {
    if (activeBoardedNpcCar) {
        return '[R] EXIT CAR ON FOOT';
    }
    const nearCar = getNearestNpcCarToBoard(pos);
    if (nearCar) {
        return `[R] TAKE CAR #${nearCar.id}`;
    }
    return null;
}

function updateStreetLife(dt) {
    if (!streetLifeInitialized) initStreetLife();
    if (typeof currentMap !== 'undefined' && currentMap !== 'earth') return;

    const playerPos = typeof getActivePlayerPos === 'function' ? getActivePlayerPos() : new THREE.Vector3(16, 0, -106);

    // Pedestrians walk or flee when a report is active
    for (const ped of streetPeds) {
        if (ped.downed) continue;
        const panic = Boolean(streetReportPos && ped.mesh.position.distanceTo(streetReportPos) < 45);
        const spd = panic ? ped.speed * 1.85 : ped.speed;
        ped.mesh.position.z += ped.dir * spd * dt;
        if (ped.mesh.position.z >= ped.maxZ) {
            ped.mesh.position.z = ped.maxZ;
            ped.dir = -1;
        } else if (ped.mesh.position.z <= ped.minZ) {
            ped.mesh.position.z = ped.minZ;
            ped.dir = 1;
        }
        ped.mesh.rotation.y = ped.dir > 0 ? 0 : Math.PI;
        ped.walkPhase += dt * (panic ? 18 : 10);
        ped.leftLeg.rotation.x = Math.sin(ped.walkPhase) * 0.55;
        ped.rightLeg.rotation.x = -Math.sin(ped.walkPhase) * 0.55;
    }

    // Unboarded NPC cars cruise along lanes
    for (const car of streetNpcCars) {
        if (car === activeBoardedNpcCar) continue;
        car.mesh.position.z += car.dir * car.speed * dt;
        if (car.mesh.position.z >= car.maxZ) {
            car.mesh.position.z = car.maxZ;
            car.dir = -1;
        } else if (car.mesh.position.z <= car.minZ) {
            car.mesh.position.z = car.minZ;
            car.dir = 1;
        }
        car.mesh.rotation.y = car.dir > 0 ? 0 : Math.PI;
    }

    // Active stolen/boarded NPC car movement
    if (activeBoardedNpcCar && typeof isAnyOverlayOpen === 'function' && !isAnyOverlayOpen()) {
        let turning = 0;
        if (keys['KeyA'] || keys['ArrowLeft']) turning += 1;
        if (keys['KeyD'] || keys['ArrowRight']) turning -= 1;
        yaw += turning * turnSpeed * (dt * 60);

        let fwd = 0;
        if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
        if (keys['KeyS'] || keys['ArrowDown']) fwd -= 0.7;

        const spd = fwd * (boatSpeed * 1.15) * (dt * 60);
        activeBoardedNpcCar.mesh.position.x -= Math.sin(yaw) * spd;
        activeBoardedNpcCar.mesh.position.z -= Math.cos(yaw) * spd;
        activeBoardedNpcCar.mesh.rotation.y = yaw;
    }

    // Report countdown: leave the area before cops arrive to avoid wanted level
    if (streetReportPos && streetReportTimer > 0) {
        const distFromReport = playerPos.distanceTo(streetReportPos);
        if (distFromReport > REPORT_ESCAPE_RADIUS) {
            streetReportTimer = 0;
            streetReportPos = null;
            if (typeof showEntryBanner === 'function') {
                showEntryBanner(
                    'LEFT THE SCENE IN TIME',
                    'ESCAPED BEFORE POLICE ARRIVED — NO WANTED LEVEL',
                    '#20c20e',
                    'rgba(4, 22, 8, 0.92)'
                );
            }
        } else {
            streetReportTimer -= dt;
            if (streetReportTimer <= 0) {
                streetReportTimer = 0;
                applyStreetWanted('REPORTED AT SCENE & DID NOT LEAVE');
            }
        }
    }

    // Police car responds to report or pursues wanted player
    for (const cop of streetPoliceCars) {
        const goal = streetWantedLevel > 0 ? playerPos : streetReportPos;
        if (!goal) continue;
        const dx = goal.x - cop.mesh.position.x;
        const dz = goal.z - cop.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 7.5) {
            cop.mesh.position.x += (dx / dist) * cop.speed * dt;
            cop.mesh.position.z += (dz / dist) * cop.speed * dt;
            cop.mesh.rotation.y = Math.atan2(dx, dz);
        } else if (!cop.arrived && streetReportPos && streetWantedLevel === 0) {
            cop.arrived = true;
            if (playerPos.distanceTo(streetReportPos) <= REPORT_ESCAPE_RADIUS) {
                applyStreetWanted('SPOTTED BY ARRIVING POLICE');
            }
        }
    }

    // Ambulance drives to downed pedestrian
    for (const amb of streetAmbulances) {
        if (!amb.targetPos) continue;
        const dx = amb.targetPos.x - amb.mesh.position.x;
        const dz = amb.targetPos.z - amb.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 6.5) {
            amb.mesh.position.x += (dx / dist) * amb.speed * dt;
            amb.mesh.position.z += (dz / dist) * amb.speed * dt;
            amb.mesh.rotation.y = Math.atan2(dx, dz);
        } else if (!amb.arrived) {
            amb.arrived = true;
        }
    }

    if (streetWantedLevel > 0) {
        streetWantedDecayTimer -= dt;
        if (streetWantedDecayTimer <= 0) {
            streetWantedLevel = Math.max(0, streetWantedLevel - 1);
            streetWantedDecayTimer = streetWantedLevel > 0 ? 8.0 : 0;
        }
    }
}
