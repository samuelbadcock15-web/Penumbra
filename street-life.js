// =========================================================================
// CURRENT AREA PEDESTRIANS, CARJACKING, REPORTS, WANTED, POLICE & AMBULANCE
// =========================================================================

const streetPeds = [];
const streetNpcCars = [];
const streetPoliceCars = [];
const streetAmbulances = [];
const streetPoliceOfficers = [];
const streetParamedics = [];
const streetBlastEffects = [];

let activeBoardedNpcCar = null;
let streetWantedLevel = 0;
let streetReportPos = null;
let streetReportTimer = 0;
let streetReportEscapeHoldTimer = 0;
let streetWantedDecayTimer = 0;
let streetLifeInitialized = false;

// Player stillness & combat-against-police tracking
let lastObservedPlayerPos = null;
let playerStillTimer = 0;
let playerFiringAtPoliceTimer = 0;

const REPORT_ESCAPE_RADIUS = 180;
const REPORT_ESCAPE_HOLD_TIME = 15.0;
const STREET_WANTED_ESCAPE_RADIUS = 180;
const STREET_WANTED_ESCAPE_TIME = 15.0;
const POLICE_STANDOFF_DELAY = 2.2;
const POLICE_ENGAGE_RANGE = 26.0;

function syncStreetWantedToSystem(stars, originPos = null) {
    const clamped = Math.max(0, Math.min(5, Math.floor(stars)));
    streetWantedLevel = clamped;

    if (typeof wantedSystem !== 'undefined' && wantedSystem) {
        wantedSystem.stars = clamped;
        wantedSystem.pursuitActive = clamped > 0;
        wantedSystem.escapeRadius = STREET_WANTED_ESCAPE_RADIUS;
        wantedSystem.requiredEscapeTime = STREET_WANTED_ESCAPE_TIME;
        if (clamped === 0) {
            wantedSystem.escapeTimer = 0;
        }
        if (originPos && typeof originPos.x === 'number' && typeof originPos.z === 'number') {
            wantedSystem.lastCrimePos = { x: originPos.x, z: originPos.z };
        }
    }
    if (typeof wantedLevel !== 'undefined') {
        wantedLevel = clamped;
    }
    if (typeof gameState !== 'undefined' && gameState) {
        gameState.wantedLevel = clamped;
    }
}

function createStreetPedestrianMesh(shirtHex, pantsHex, skinHex, role = 'ped') {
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

    if (role === 'cop') {
        const cap = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 0.24, 0.74),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
        );
        cap.position.set(0, 3.24, 0.04);
        grp.add(cap);

        const gun = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.18, 0.85),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
        );
        gun.position.set(0.45, 1.95, -0.55);
        grp.add(gun);
    } else if (role === 'medic') {
        const cross = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.45, 0.62),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        cross.position.set(0, 1.95, 0);
        grp.add(cross);
    }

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

function safeFloorY(x, z, fallback = 0) {
    if (typeof getEffectiveFloorHeight === 'function') {
        const y = getEffectiveFloorHeight(x, z, fallback);
        if (typeof y === 'number' && Number.isFinite(y)) return y;
    }
    return fallback;
}

function makePedRecord(cfg, idx) {
    const built = createStreetPedestrianMesh(cfg.shirt, cfg.pants, cfg.skin, 'ped');
    const floorY = safeFloorY(cfg.x, cfg.z, 0);
    built.grp.position.set(cfg.x, floorY, cfg.z);
    scene.add(built.grp);
    return {
        id: idx + 1,
        mesh: built.grp,
        leftLeg: built.leftLeg,
        rightLeg: built.rightLeg,
        x: cfg.x,
        z: cfg.z,
        spawnX: cfg.x,
        spawnZ: cfg.z,
        minZ: cfg.minZ,
        maxZ: cfg.maxZ,
        shirt: cfg.shirt,
        pants: cfg.pants,
        skin: cfg.skin,
        dir: idx % 2 === 0 ? 1 : -1,
        speed: 4.5 + (idx % 4) * 0.6,
        radius: 0.65,
        hp: 50,
        downed: false,
        dead: false,
        beingTreated: false,
        treatedDone: false,
        recycleTimer: 0,
        isKnockedDown: false,
        knockdownTimer: 0,
        hitCooldown: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        fleeing: false,
        walkPhase: idx
    };
}

function recyclePedestrian(ped) {
    if (!ped || !ped.mesh) return;
    ped.downed = false;
    ped.dead = false;
    ped.beingTreated = false;
    ped.treatedDone = false;
    ped.recycleTimer = 0;
    ped.isKnockedDown = false;
    ped.knockdownTimer = 0;
    ped.hitCooldown = 0;
    ped.hp = 50;
    ped.vx = 0;
    ped.vy = 0;
    ped.vz = 0;
    ped.dir = Math.random() < 0.5 ? 1 : -1;

    const rx = ped.spawnX ?? 28;
    const rz = ped.minZ + Math.random() * Math.max(10, (ped.maxZ - ped.minZ));
    const ry = safeFloorY(rx, rz, 0);
    ped.mesh.visible = true;
    ped.mesh.position.set(rx, ry, rz);
    ped.mesh.rotation.order = 'YXZ';
    ped.mesh.rotation.set(0, ped.dir > 0 ? 0 : Math.PI, 0);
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
        streetPeds.push(makePedRecord(cfg, idx));
    });

    const carConfigs = [
        { x: 8,  z: -88,  minZ: -160, maxZ: -35, body: 0xb91c1c, roof: 0x1e293b, dir: 1 },
        { x: -4, z: -132, minZ: -165, maxZ: -40, body: 0x1d4ed8, roof: 0x0f172a, dir: -1 },
        { x: 12, z: -52,  minZ: -145, maxZ: -20, body: 0xd97706, roof: 0x1c1917, dir: 1 }
    ];

    carConfigs.forEach((cfg, idx) => {
        const mesh = createStreetCarMesh(cfg.body, cfg.roof, false, false);
        const floorY = safeFloorY(cfg.x, cfg.z, 0);
        mesh.position.set(cfg.x, floorY, cfg.z);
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
            hp: 60,
            destroyed: false,
            collisionRadius: 2.4,
            stolen: false
        });
    });
}

function resolveVehicleToVehicleCollisions() {
    const entries = [];

    if (activeBoardedNpcCar && activeBoardedNpcCar.mesh && activeBoardedNpcCar.mesh.visible !== false && !activeBoardedNpcCar.destroyed) {
        entries.push({
            mesh: activeBoardedNpcCar.mesh,
            radius: activeBoardedNpcCar.collisionRadius ?? 2.4,
            isPlayerControlled: true,
            carObj: activeBoardedNpcCar
        });
    }

    if (
        typeof playerGroup !== 'undefined' &&
        playerGroup &&
        playerGroup.visible !== false &&
        typeof controlMode !== 'undefined' &&
        controlMode === 'vehicle' &&
        !activeBoardedNpcCar
    ) {
        entries.push({
            mesh: playerGroup,
            radius: 2.4,
            isPlayerControlled: true,
            carObj: null
        });
    }

    for (const car of streetNpcCars) {
        if (!car || !car.mesh || car.mesh.visible === false || car.destroyed) continue;
        if (car === activeBoardedNpcCar) continue;
        entries.push({
            mesh: car.mesh,
            radius: car.collisionRadius ?? 2.4,
            isPlayerControlled: false,
            carObj: car
        });
    }

    for (const cop of streetPoliceCars) {
        if (!cop || !cop.mesh || cop.mesh.visible === false || cop.destroyed) continue;
        entries.push({
            mesh: cop.mesh,
            radius: cop.collisionRadius ?? 2.4,
            isPlayerControlled: false,
            carObj: cop
        });
    }

    for (const amb of streetAmbulances) {
        if (!amb || !amb.mesh || amb.mesh.visible === false || amb.destroyed) continue;
        entries.push({
            mesh: amb.mesh,
            radius: amb.collisionRadius ?? 2.4,
            isPlayerControlled: false,
            carObj: amb
        });
    }

    for (let i = 0; i < entries.length; i++) {
        const a = entries[i];
        for (let j = i + 1; j < entries.length; j++) {
            const b = entries[j];
            const dx = b.mesh.position.x - a.mesh.position.x;
            const dz = b.mesh.position.z - a.mesh.position.z;
            const dist = Math.hypot(dx, dz);
            const minDist = a.radius + b.radius;

            if (dist < minDist) {
                const nx = dist > 0.0001 ? dx / dist : 1;
                const nz = dist > 0.0001 ? dz / dist : 0;
                const overlap = minDist - dist;

                let wA = 0.5;
                let wB = 0.5;
                if (a.isPlayerControlled && !b.isPlayerControlled) {
                    wA = 0.15;
                    wB = 0.85;
                } else if (!a.isPlayerControlled && b.isPlayerControlled) {
                    wA = 0.85;
                    wB = 0.15;
                }

                a.mesh.position.x -= nx * overlap * wA;
                a.mesh.position.z -= nz * overlap * wA;
                b.mesh.position.x += nx * overlap * wB;
                b.mesh.position.z += nz * overlap * wB;

                a.mesh.position.y = safeFloorY(a.mesh.position.x, a.mesh.position.z, a.mesh.position.y);
                b.mesh.position.y = safeFloorY(b.mesh.position.x, b.mesh.position.z, b.mesh.position.y);

                if (a.carObj && !a.isPlayerControlled && typeof a.carObj.dir === 'number') {
                    a.carObj.dir *= -1;
                }
                if (b.carObj && !b.isPlayerControlled && typeof b.carObj.dir === 'number') {
                    b.carObj.dir *= -1;
                }
            }
        }
    }
}

function killPoliceOfficer(off, vx = 0, vy = 5.0, vz = 0) {
    if (!off || !off.mesh || off.dead) return;
    off.dead = true;
    off.downed = true;
    off.isKnockedDown = true;
    off.knockdownTimer = 0.9;
    off.deathTimer = 6.0;
    off.vx = vx;
    off.vy = vy;
    off.vz = vz;
    off.leftLeg.rotation.x = 0;
    off.rightLeg.rotation.x = 0;
    off.mesh.rotation.order = 'YXZ';
    off.mesh.rotation.x = Math.PI / 2;
    off.mesh.position.y = safeFloorY(off.mesh.position.x, off.mesh.position.z, 0) + 0.35;

    if (typeof spawnExplosion === 'function') {
        spawnExplosion(off.mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
    }
}

function triggerMegaExplosion(centerPos, radius = 14, damage = 120) {
    if (typeof scene === 'undefined' || !scene || !centerPos) return;

    const ringGeo = new THREE.SphereGeometry(1, 14, 10);
    const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff6b00,
        transparent: true,
        opacity: 0.75,
        wireframe: true
    });
    const shockMesh = new THREE.Mesh(ringGeo, ringMat);
    shockMesh.position.copy(centerPos);
    scene.add(shockMesh);

    streetBlastEffects.push({
        mesh: shockMesh,
        mat: ringMat,
        age: 0,
        maxAge: 0.45,
        maxRadius: radius
    });

    if (typeof spawnExplosion === 'function') {
        spawnExplosion(centerPos);
        spawnExplosion(new THREE.Vector3(centerPos.x + 1.5, centerPos.y + 0.8, centerPos.z - 1.2));
    }

    const allVehicles = [...streetNpcCars, ...streetPoliceCars, ...streetAmbulances];
    for (const veh of allVehicles) {
        if (!veh || !veh.mesh || veh.destroyed) continue;
        const dist = veh.mesh.position.distanceTo(centerPos);
        if (dist <= radius) {
            veh.hp = (veh.hp ?? 80) - damage * (1 - dist / (radius * 1.2));
            if (veh.hp <= 0) {
                veh.destroyed = true;
                veh.speed = 0;
                veh.mesh.rotation.z = (Math.random() - 0.5) * 0.45;
                veh.mesh.rotation.x = (Math.random() - 0.5) * 0.25;
                veh.mesh.traverse((child) => {
                    if (child.isMesh && child.material && child.material.color && !child.geometry?.type?.includes('Cylinder')) {
                        child.material = child.material.clone();
                        child.material.color.setHex(0x1f2428);
                    }
                });
                if (typeof spawnExplosion === 'function') {
                    spawnExplosion(veh.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)));
                }
            }
        }
    }

    for (const ped of streetPeds) {
        if (!ped || !ped.mesh || ped.dead) continue;
        const dx = ped.mesh.position.x - centerPos.x;
        const dz = ped.mesh.position.z - centerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= radius * 0.85) {
            const nx = dist > 0.001 ? dx / dist : 0;
            const nz = dist > 0.001 ? dz / dist : 1;
            knockDownStreetPed(ped, nx * 16, 9, nz * 16, 60);
        }
    }

    for (const off of streetPoliceOfficers) {
        if (!off?.mesh || off.dead) continue;
        const dx = off.mesh.position.x - centerPos.x;
        const dz = off.mesh.position.z - centerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= radius) {
            const nx = dist > 0.001 ? dx / dist : 0;
            const nz = dist > 0.001 ? dz / dist : 1;
            killPoliceOfficer(off, nx * 14, 8, nz * 14);
        }
    }

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'DETONATION // CHAOS EVENT',
            'EXPLOSIVE IMPACT — EVERYTHING IN BLAST RADIUS SHAKEN',
            '#ff6b00',
            'rgba(36, 10, 0, 0.96)'
        );
    }
}

function triggerDetonationAtAimOrPlayer() {
    const origin = (typeof getAimPointFromPointer === 'function')
        ? getAimPointFromPointer()
        : ((activeBoardedNpcCar && activeBoardedNpcCar.mesh)
            ? activeBoardedNpcCar.mesh.position.clone()
            : (typeof getActivePlayerPos === 'function' ? getActivePlayerPos().clone() : new THREE.Vector3(16, 0, -106)));

    playerFiringAtPoliceTimer = 4.0;
    triggerMegaExplosion(origin, 16, 150);
    if (streetWantedLevel === 0) {
        applyStreetWanted('EXPLOSIVE DETONATION REPORTED', origin);
    }
}

function notifyPlayerFiredWeapon(aimPoint = null) {
    playerFiringAtPoliceTimer = 3.5;

    let nearPolice = false;
    for (const cop of streetPoliceCars) {
        if (!cop?.mesh || cop.destroyed) continue;
        if (aimPoint && aimPoint.distanceTo(cop.mesh.position) < 20) nearPolice = true;
    }
    for (const off of streetPoliceOfficers) {
        if (!off?.mesh || off.dead) continue;
        if (aimPoint && aimPoint.distanceTo(off.mesh.position) < 18) nearPolice = true;
    }

    if (nearPolice && streetWantedLevel === 0) {
        applyStreetWanted('OPEN FIRE ON POLICE', aimPoint);
    }
}

function spawnPoliceOfficersFromCar(copCar) {
    if (!copCar || !copCar.mesh || copCar.destroyed || copCar.officersExited) return;
    copCar.officersExited = true;
    copCar.speed = 0;

    const basePos = copCar.mesh.position;
    const offsets = [
        { x: -3.4, z: 0.9 },
        { x: 3.4, z: -0.9 }
    ];

    offsets.forEach((off, idx) => {
        const ox = basePos.x + off.x;
        const oz = basePos.z + off.z;
        const oy = safeFloorY(ox, oz, basePos.y);
        const built = createStreetPedestrianMesh(0x1d4ed8, 0x0f172a, 0xe0ac69, 'cop');
        built.grp.position.set(ox, oy, oz);
        scene.add(built.grp);

        streetPoliceOfficers.push({
            id: `${copCar.id || 1}-${idx + 1}`,
            isPoliceOfficer: true,
            mesh: built.grp,
            leftLeg: built.leftLeg,
            rightLeg: built.rightLeg,
            car: copCar,
            radius: 0.75,
            hp: 40,
            downed: false,
            dead: false,
            isKnockedDown: false,
            knockdownTimer: 0,
            vx: 0,
            vy: 0,
            vz: 0,
            deathTimer: 6.0,
            hitCooldown: 0,
            fireCooldown: 0.45 + idx * 0.25,
            walkPhase: idx * 1.5
        });
    });
}

function firePoliceTracerAtPlayer(officer, playerPos) {
    if (typeof scene === 'undefined' || !scene || !officer?.mesh || !playerPos || officer.downed || officer.dead) return;

    const start = officer.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));
    const target = playerPos.clone().add(new THREE.Vector3(0, 1.4, 0));
    const dir = target.sub(start).normalize();

    if (typeof projectiles !== 'undefined' && Array.isArray(projectiles)) {
        const bolt = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 6, 6),
            new THREE.MeshBasicMaterial({ color: 0xff2a55 })
        );
        bolt.position.copy(start);
        scene.add(bolt);
        projectiles.push({
            mesh: bolt,
            vel: dir.clone().multiplyScalar(3.6),
            life: 65,
            fromPolice: true
        });
    }

    if (typeof spawnExplosion === 'function') {
        const hitApprox = start.clone().addScaledVector(dir, Math.min(24, start.distanceTo(playerPos)));
        spawnExplosion(hitApprox);
    }
}

function ensureParamedicSpawnedForAmbulance(amb) {
    if (!amb || !amb.mesh || amb.destroyed) return;
    const existing = streetParamedics.find(m => m.ambulance === amb);
    if (existing) return;

    const pos = amb.mesh.position;
    const mx = pos.x + 2.8;
    const mz = pos.z;
    const my = safeFloorY(mx, mz, pos.y);
    const built = createStreetPedestrianMesh(0xf8fafc, 0x15803d, 0xf1c27d, 'medic');
    built.grp.position.set(mx, my, mz);
    scene.add(built.grp);

    streetParamedics.push({
        id: `medic-${amb.id || 1}`,
        mesh: built.grp,
        leftLeg: built.leftLeg,
        rightLeg: built.rightLeg,
        ambulance: amb,
        targetPed: null,
        treatmentTimer: 0,
        speed: 6.2,
        walkPhase: 0
    });
}

function dispatchEmergencyServices(crimePos) {
    streetReportPos = crimePos.clone();
    streetReportTimer = 6.0;
    streetReportEscapeHoldTimer = 0;

    if (typeof wantedSystem !== 'undefined' && wantedSystem) {
        wantedSystem.lastCrimePos = { x: crimePos.x, z: crimePos.z };
    }

    if (streetPoliceCars.length === 0) {
        const pMesh = createStreetCarMesh(0x111827, 0xf8fafc, true, false);
        const pY = safeFloorY(-28, -165, 0);
        pMesh.position.set(-28, pY, -165);
        scene.add(pMesh);
        streetPoliceCars.push({
            id: 1,
            mesh: pMesh,
            arrived: false,
            officersExited: false,
            speed: 26,
            hp: 100,
            destroyed: false,
            collisionRadius: 2.4
        });
    } else if (!streetPoliceCars[0].destroyed) {
        streetPoliceCars[0].arrived = false;
    }

    if (streetAmbulances.length === 0) {
        const aMesh = createStreetCarMesh(0xf8fafc, 0x16a34a, false, true);
        const aY = safeFloorY(-36, -155, 0);
        aMesh.position.set(-36, aY, -155);
        scene.add(aMesh);
        streetAmbulances.push({
            id: 1,
            mesh: aMesh,
            targetPos: crimePos.clone(),
            arrived: false,
            speed: 22,
            hp: 80,
            destroyed: false,
            collisionRadius: 2.4
        });
    } else if (!streetAmbulances[0].destroyed) {
        streetAmbulances[0].targetPos = crimePos.clone();
        streetAmbulances[0].arrived = false;
    }

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            'PEDESTRIAN DOWN // REPORTED!',
            `AMBULANCE & POLICE DISPATCHED — GET ${REPORT_ESCAPE_RADIUS}m CLEAR & STAY AWAY`,
            '#ffaa00',
            'rgba(28, 14, 0, 0.95)'
        );
    }
}

function applyStreetWanted(reasonText, crimePos = null) {
    let heatGain = 1;
    if (typeof hasChangedAppearance !== 'undefined' && hasChangedAppearance) heatGain = Math.max(1, heatGain - 0.35);
    if (typeof hasChangedPhone !== 'undefined' && hasChangedPhone) heatGain = Math.max(1, heatGain - 0.25);
    if (activeBoardedNpcCar && activeBoardedNpcCar.stolen) heatGain += 1;

    const nextStars = Math.min(5, Math.max(1, Math.round(streetWantedLevel + heatGain)));
    const pPos = crimePos || (
        (activeBoardedNpcCar && activeBoardedNpcCar.mesh)
            ? activeBoardedNpcCar.mesh.position
            : (typeof getActivePlayerPos === 'function' ? getActivePlayerPos() : null)
    );

    syncStreetWantedToSystem(nextStars, pPos);
    streetWantedDecayTimer = STREET_WANTED_ESCAPE_TIME;
    streetReportPos = null;
    streetReportTimer = 0;
    streetReportEscapeHoldTimer = 0;

    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            `WANTED LEVEL ★${streetWantedLevel}`,
            `${reasonText} — STAY ${STREET_WANTED_ESCAPE_RADIUS}m CLEAR FOR ${STREET_WANTED_ESCAPE_TIME}s TO SHAKE HEAT`,
            '#ff3b30',
            'rgba(32, 4, 4, 0.96)'
        );
    }
}

function knockDownStreetPed(ped, vx = 0, vy = 5.5, vz = 0, damage = 30) {
    if (!ped || !ped.mesh || ped.dead) return;
    ped.hp = (ped.hp ?? 50) - damage;
    ped.downed = true;
    ped.beingTreated = false;
    ped.treatedDone = false;
    ped.isKnockedDown = true;
    ped.knockdownTimer = 1.2;
    ped.vx = vx;
    ped.vy = vy;
    ped.vz = vz;
    ped.mesh.rotation.order = 'YXZ';
    ped.mesh.rotation.x = Math.PI / 2;
    ped.mesh.position.y = Math.max(ped.mesh.position.y, safeFloorY(ped.mesh.position.x, ped.mesh.position.z, 0) + 0.35);

    if (ped.hp <= 0) {
        ped.dead = true;
        ped.recycleTimer = 6.0;
    }

    dispatchEmergencyServices(ped.mesh.position.clone());
}

function onPedestrianHitByVehicle(ped, vehicleObj, speed) {
    if (!ped || !ped.mesh) return;

    // Handle running over police officers on foot
    if (ped.isPoliceOfficer) {
        killPoliceOfficer(ped, ped.vx ?? 0, ped.vy ?? 5.5, ped.vz ?? 0);
        applyStreetWanted('STRUCK POLICE OFFICER WITH VEHICLE', ped.mesh.position);
        return;
    }

    const hitPos = ped.mesh.position.clone();
    dispatchEmergencyServices(hitPos);
    if (speed >= 9) {
        applyStreetWanted('VEHICLE IMPACT ON PEDESTRIAN', hitPos);
    }
}

function checkStreetProjectileHits(boltPos) {
    // 1. Check pedestrians (stays shootable while downed or walking until recycled after death)
    for (const ped of streetPeds) {
        if (!ped || !ped.mesh || ped.mesh.visible === false || ped.dead) continue;
        const dx = boltPos.x - ped.mesh.position.x;
        const dz = boltPos.z - ped.mesh.position.z;
        const dy = boltPos.y - (ped.mesh.position.y + 1.4);
        if (dx * dx + dz * dz < 2.6 && Math.abs(dy) < 2.6) {
            knockDownStreetPed(ped, 0, 3.5, 0, 30);
            return true;
        }
    }

    // 2. Check police officers on foot
    for (const off of streetPoliceOfficers) {
        if (!off || !off.mesh || off.dead || off.downed) continue;
        const dx = boltPos.x - off.mesh.position.x;
        const dz = boltPos.z - off.mesh.position.z;
        const dy = boltPos.y - (off.mesh.position.y + 1.6);
        if (dx * dx + dz * dz < 2.8 && Math.abs(dy) < 2.8) {
            off.hp = (off.hp ?? 40) - 40;
            if (off.hp <= 0) {
                killPoliceOfficer(off, 0, 4.0, 0);
            }
            if (streetWantedLevel === 0) {
                applyStreetWanted('SHOT POLICE OFFICER', off.mesh.position);
            }
            return true;
        }
    }

    // 3. Check street cars (NPC, police, ambulance)
    const allCars = [...streetNpcCars, ...streetPoliceCars, ...streetAmbulances];
    for (const car of allCars) {
        if (!car || !car.mesh || car.destroyed) continue;
        const dx = boltPos.x - car.mesh.position.x;
        const dz = boltPos.z - car.mesh.position.z;
        const dy = boltPos.y - (car.mesh.position.y + 1.6);
        if (dx * dx + dz * dz < 10.5 && Math.abs(dy) < 3.2) {
            car.hp = (car.hp ?? 70) - 25;
            if (car.hp <= 0) {
                triggerMegaExplosion(car.mesh.position.clone(), 12, 110);
            }
            return true;
        }
    }

    return false;
}

function getNearestNpcCarToBoard(pos) {
    if (typeof controlMode === 'undefined' || controlMode !== 'soldier') return null;
    for (const car of streetNpcCars) {
        if (car.destroyed) continue;
        if (pos.distanceTo(car.mesh.position) < 9.5) {
            return car;
        }
    }
    return null;
}

function boardNpcCar(car) {
    if (!car || car.destroyed || typeof soldierGroup === 'undefined' || !soldierGroup) return;

    activeBoardedNpcCar = car;
    car.stolen = true;
    soldierGroup.visible = false;
    controlMode = 'vehicle';

    if (typeof attachCameraToRig === 'function') {
        attachCameraToRig(car.mesh, 0, 7.2, 13.0, -0.22);
    }
    if (typeof updateVesselHudLabel === 'function') updateVesselHudLabel();
    if (typeof showEntryBanner === 'function') {
        showEntryBanner(
            `CARJACKED VEHICLE #${car.id}`,
            'DRIVE WITH [W/A/S/D] — [G] DETONATE — PRESS [R] TO EXIT ON FOOT',
            '#00ffff',
            'rgba(0, 22, 34, 0.94)'
        );
    }
}

function exitNpcCarToSoldier() {
    if (!activeBoardedNpcCar || typeof soldierGroup === 'undefined' || !soldierGroup) return false;
    const carPos = activeBoardedNpcCar.mesh.position.clone();
    const exitX = carPos.x - 3.4;
    const exitZ = carPos.z;
    const exitY = safeFloorY(exitX, exitZ, carPos.y);

    let safePos = new THREE.Vector3(exitX, exitY, exitZ);
    if (typeof resolveHorizontalCollisions === 'function') {
        safePos = resolveHorizontalCollisions(carPos, safePos, 1.45);
    }
    if (typeof clampPositionToEarthBounds === 'function') {
        clampPositionToEarthBounds(safePos, 1.45, null);
    }

    soldierGroup.position.set(safePos.x, exitY, safePos.z);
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

    const playerPos = (activeBoardedNpcCar && activeBoardedNpcCar.mesh)
        ? activeBoardedNpcCar.mesh.position
        : (typeof getActivePlayerPos === 'function' ? getActivePlayerPos() : new THREE.Vector3(16, 0, -106));

    // Track if player is stopped or firing at police
    playerFiringAtPoliceTimer = Math.max(0, playerFiringAtPoliceTimer - dt);
    if (!lastObservedPlayerPos) {
        lastObservedPlayerPos = playerPos.clone();
    } else {
        const movedDist = Math.hypot(playerPos.x - lastObservedPlayerPos.x, playerPos.z - lastObservedPlayerPos.z);
        if (movedDist < 0.35) {
            playerStillTimer += dt;
        } else {
            playerStillTimer = 0;
            lastObservedPlayerPos.copy(playerPos);
        }
    }

    // 1. Pedestrians: knockdown physics, death recycling, or normal walk/flee
    for (const ped of streetPeds) {
        if (!ped || !ped.mesh) continue;

        if (ped.isKnockedDown) {
            ped.knockdownTimer = Math.max(0, (ped.knockdownTimer ?? 1.2) - dt);
            ped.vy = (ped.vy ?? 0) - 24 * dt;
            ped.mesh.position.x += (ped.vx ?? 0) * dt;
            ped.mesh.position.y += (ped.vy ?? 0) * dt;
            ped.mesh.position.z += (ped.vz ?? 0) * dt;
            const damp = Math.pow(0.22, dt);
            ped.vx = (ped.vx ?? 0) * damp;
            ped.vz = (ped.vz ?? 0) * damp;
            const gY = safeFloorY(ped.mesh.position.x, ped.mesh.position.z, 0);
            if (ped.mesh.position.y <= gY + 0.35) {
                ped.mesh.position.y = gY + 0.35;
                ped.vy = 0;
            }
            if (ped.knockdownTimer === 0 && ped.vy === 0) {
                ped.isKnockedDown = false;
                ped.vx = 0;
                ped.vz = 0;
            }
            continue;
        }

        if (ped.dead) {
            ped.recycleTimer = (ped.recycleTimer ?? 5.0) - dt;
            if (ped.recycleTimer <= 0) {
                recyclePedestrian(ped);
            }
            continue;
        }

        if (ped.downed) {
            ped.mesh.rotation.order = 'YXZ';
            ped.mesh.rotation.x = Math.PI / 2;
            ped.mesh.position.y = safeFloorY(ped.mesh.position.x, ped.mesh.position.z, 0) + 0.35;
            continue;
        }

        const alertOrigin = streetReportPos || (streetWantedLevel > 0 ? playerPos : null);
        const panic = Boolean(alertOrigin && ped.mesh.position.distanceTo(alertOrigin) < 45);
        const spd = panic ? ped.speed * 1.85 : ped.speed;

        ped.mesh.position.z += ped.dir * spd * dt;
        if (ped.mesh.position.z >= ped.maxZ) {
            ped.mesh.position.z = ped.maxZ;
            ped.dir = -1;
        } else if (ped.mesh.position.z <= ped.minZ) {
            ped.mesh.position.z = ped.minZ;
            ped.dir = 1;
        }

        ped.mesh.rotation.order = 'YXZ';
        ped.mesh.rotation.x = 0;
        ped.mesh.rotation.y = ped.dir > 0 ? 0 : Math.PI;
        ped.mesh.position.y = safeFloorY(ped.mesh.position.x, ped.mesh.position.z, 0);
        ped.walkPhase += dt * (panic ? 18 : 10);
        ped.leftLeg.rotation.x = Math.sin(ped.walkPhase) * 0.55;
        ped.rightLeg.rotation.x = -Math.sin(ped.walkPhase) * 0.55;
    }

    // 2. Unboarded NPC cars cruise along lanes
    for (const car of streetNpcCars) {
        if (car === activeBoardedNpcCar || car.destroyed) continue;
        car.mesh.position.z += car.dir * car.speed * dt;
        if (car.mesh.position.z >= car.maxZ) {
            car.mesh.position.z = car.maxZ;
            car.dir = -1;
        } else if (car.mesh.position.z <= car.minZ) {
            car.mesh.position.z = car.minZ;
            car.dir = 1;
        }
        car.mesh.rotation.order = 'YXZ';
        car.mesh.rotation.x = 0;
        car.mesh.rotation.z = 0;
        car.mesh.rotation.y = car.dir > 0 ? 0 : Math.PI;
        car.mesh.position.y = safeFloorY(car.mesh.position.x, car.mesh.position.z, 0);
    }

    // 3. Active stolen/boarded NPC car movement + collision/floor/bounds
    if (activeBoardedNpcCar && activeBoardedNpcCar.mesh && !activeBoardedNpcCar.destroyed && typeof isAnyOverlayOpen === 'function' && !isAnyOverlayOpen()) {
        const car = activeBoardedNpcCar;
        const prevPos = car.mesh.position.clone();

        let turning = 0;
        if (keys['KeyA'] || keys['ArrowLeft']) turning += 1;
        if (keys['KeyD'] || keys['ArrowRight']) turning -= 1;
        yaw += turning * turnSpeed * (dt * 60);

        let fwd = 0;
        if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
        if (keys['KeyS'] || keys['ArrowDown']) fwd -= 0.7;

        const baseSpd = (typeof boatSpeed === 'number' ? boatSpeed : 1.2) * 1.15 * (dt * 60);
        const signedMove = fwd * baseSpd;
        car.speed = signedMove / Math.max(dt, 0.001);

        const candidate = prevPos.clone();
        candidate.x -= Math.sin(yaw) * signedMove;
        candidate.z -= Math.cos(yaw) * signedMove;

        const resolved = typeof resolveHorizontalCollisions === 'function'
            ? resolveHorizontalCollisions(prevPos, candidate, car.collisionRadius ?? 2.4)
            : candidate;

        car.mesh.position.x = resolved.x;
        car.mesh.position.z = resolved.z;

        if (typeof clampPositionToEarthBounds === 'function') {
            clampPositionToEarthBounds(car.mesh.position, car.collisionRadius ?? 2.4, null);
        }

        car.mesh.position.y = safeFloorY(car.mesh.position.x, car.mesh.position.z, prevPos.y);
        car.mesh.rotation.order = 'YXZ';
        car.mesh.rotation.x = 0;
        car.mesh.rotation.z = 0;
        car.mesh.rotation.y = yaw;
    }

    // Resolve car-vs-car separation cleanly so cars never ghost through each other
    resolveVehicleToVehicleCollisions();

    // 4. Pre-wanted report countdown: must get far away AND stay clear for REPORT_ESCAPE_HOLD_TIME
    if (streetWantedLevel === 0 && streetReportPos && streetReportTimer > 0) {
        const distFromReport = playerPos.distanceTo(streetReportPos);
        if (distFromReport >= REPORT_ESCAPE_RADIUS) {
            streetReportEscapeHoldTimer += dt;
            if (streetReportEscapeHoldTimer >= REPORT_ESCAPE_HOLD_TIME) {
                streetReportTimer = 0;
                streetReportPos = null;
                streetReportEscapeHoldTimer = 0;
                if (typeof showEntryBanner === 'function') {
                    showEntryBanner(
                        'LEFT THE SCENE IN TIME',
                        'STAYED CLEAR LONG ENOUGH — NO WANTED LEVEL',
                        '#20c20e',
                        'rgba(4, 22, 8, 0.92)'
                    );
                }
            }
        } else {
            streetReportEscapeHoldTimer = 0;
            streetReportTimer -= dt;
            if (streetReportTimer <= 0) {
                streetReportTimer = 0;
                applyStreetWanted('REPORTED AT SCENE & DID NOT LEAVE', streetReportPos);
            }
        }
    }

    // 5. Police car responds, exits officers on stand-still or player firing, and fires
    const playerFiringNow = playerFiringAtPoliceTimer > 0;
    for (const cop of streetPoliceCars) {
        if (!cop || !cop.mesh || cop.destroyed) continue;
        cop.mesh.position.y = safeFloorY(cop.mesh.position.x, cop.mesh.position.z, cop.mesh.position.y);

        const goal = streetWantedLevel > 0 ? playerPos : streetReportPos;
        if (!goal) continue;

        const dx = goal.x - cop.mesh.position.x;
        const dz = goal.z - cop.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        const withinEngageRange = dist <= POLICE_ENGAGE_RANGE;
        const shouldBailAndFire = withinEngageRange && (
            playerFiringNow ||
            (streetWantedLevel > 0 && playerStillTimer >= POLICE_STANDOFF_DELAY)
        );

        if (shouldBailAndFire && !cop.officersExited) {
            spawnPoliceOfficersFromCar(cop);
        }

        if (!cop.officersExited && dist > 11.0) {
            cop.mesh.position.x += (dx / dist) * cop.speed * dt;
            cop.mesh.position.z += (dz / dist) * cop.speed * dt;
            cop.mesh.position.y = safeFloorY(cop.mesh.position.x, cop.mesh.position.z, cop.mesh.position.y);
            cop.mesh.rotation.order = 'YXZ';
            cop.mesh.rotation.x = 0;
            cop.mesh.rotation.z = 0;
            cop.mesh.rotation.y = Math.atan2(dx, dz);
        } else if (!cop.arrived && streetReportPos && streetWantedLevel === 0 && dist <= 12.0) {
            cop.arrived = true;
            if (playerPos.distanceTo(streetReportPos) < REPORT_ESCAPE_RADIUS) {
                applyStreetWanted('SPOTTED BY ARRIVING POLICE', playerPos);
            }
        }
    }

    // Update armed police officers who exited their vehicle
    for (let i = streetPoliceOfficers.length - 1; i >= 0; i--) {
        const off = streetPoliceOfficers[i];
        if (!off || !off.mesh) continue;

        // Dead or downed cops NEVER move or shoot again
        if (off.dead || off.downed) {
            if (off.isKnockedDown) {
                off.knockdownTimer = Math.max(0, (off.knockdownTimer ?? 0.9) - dt);
                off.vy = (off.vy ?? 0) - 24 * dt;
                off.mesh.position.x += (off.vx ?? 0) * dt;
                off.mesh.position.y += (off.vy ?? 0) * dt;
                off.mesh.position.z += (off.vz ?? 0) * dt;
                const damp = Math.pow(0.22, dt);
                off.vx = (off.vx ?? 0) * damp;
                off.vz = (off.vz ?? 0) * damp;
                const gY = safeFloorY(off.mesh.position.x, off.mesh.position.z, 0);
                if (off.mesh.position.y <= gY + 0.35) {
                    off.mesh.position.y = gY + 0.35;
                    off.vy = 0;
                }
                if (off.knockdownTimer === 0 && off.vy === 0) {
                    off.isKnockedDown = false;
                    off.vx = 0;
                    off.vz = 0;
                }
            }
            off.mesh.rotation.order = 'YXZ';
            off.mesh.rotation.x = Math.PI / 2;
            off.deathTimer = (off.deathTimer ?? 6.0) - dt;
            if (off.deathTimer <= 0) {
                scene.remove(off.mesh);
                streetPoliceOfficers.splice(i, 1);
            }
            continue;
        }

        const oPos = off.mesh.position;
        oPos.y = safeFloorY(oPos.x, oPos.z, oPos.y);

        const toPlayerX = playerPos.x - oPos.x;
        const toPlayerZ = playerPos.z - oPos.z;
        const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);

        if (distToPlayer > 0.01) {
            off.mesh.rotation.y = Math.atan2(-toPlayerX, -toPlayerZ);
        }

        if (distToPlayer > 22) {
            oPos.x += (toPlayerX / distToPlayer) * 5.0 * dt;
            oPos.z += (toPlayerZ / distToPlayer) * 5.0 * dt;
            oPos.y = safeFloorY(oPos.x, oPos.z, oPos.y);
            off.walkPhase += dt * 12;
            off.leftLeg.rotation.x = Math.sin(off.walkPhase) * 0.5;
            off.rightLeg.rotation.x = -Math.sin(off.walkPhase) * 0.5;
        } else {
            off.leftLeg.rotation.x = 0;
            off.rightLeg.rotation.x = 0;
        }

        off.fireCooldown = Math.max(0, (off.fireCooldown ?? 0) - dt);
        const canFireAtPlayer = distToPlayer <= POLICE_ENGAGE_RANGE + 8 && (
            playerFiringNow || playerStillTimer >= POLICE_STANDOFF_DELAY
        );

        if (canFireAtPlayer && off.fireCooldown <= 0) {
            off.fireCooldown = 0.75;
            firePoliceTracerAtPlayer(off, playerPos);
        }
    }

    // 6. Ambulance drives to downed pedestrian & spawns paramedic
    for (const amb of streetAmbulances) {
        if (!amb || !amb.mesh || amb.destroyed) continue;
        const hurtPed = streetPeds.find(p => p && p.mesh && p.downed && !p.dead && !p.treatedDone && !p.isKnockedDown);
        const goal = hurtPed ? hurtPed.mesh.position : amb.targetPos;
        if (!goal) continue;

        const dx = goal.x - amb.mesh.position.x;
        const dz = goal.z - amb.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 8.5) {
            amb.mesh.position.x += (dx / dist) * amb.speed * dt;
            amb.mesh.position.z += (dz / dist) * amb.speed * dt;
            amb.mesh.position.y = safeFloorY(amb.mesh.position.x, amb.mesh.position.z, amb.mesh.position.y);
            amb.mesh.rotation.order = 'YXZ';
            amb.mesh.rotation.x = 0;
            amb.mesh.rotation.z = 0;
            amb.mesh.rotation.y = Math.atan2(dx, dz);
        } else {
            amb.arrived = true;
            if (hurtPed) {
                ensureParamedicSpawnedForAmbulance(amb);
            }
        }
    }

    // 7. Paramedics treat ONE hurt pedestrian at a time; some recover, some pass away & recycle
    const busyTargets = new Set(
        streetParamedics.filter(m => m.targetPed).map(m => m.targetPed)
    );

    for (const medic of streetParamedics) {
        if (!medic || !medic.mesh) continue;
        const mPos = medic.mesh.position;

        if (medic.targetPed && (medic.targetPed.dead || !medic.targetPed.downed || medic.targetPed.isKnockedDown)) {
            medic.targetPed.beingTreated = false;
            medic.targetPed = null;
            medic.treatmentTimer = 0;
        }

        if (!medic.targetPed) {
            const nextHurt = streetPeds.find(
                p => p && p.mesh && p.downed && !p.dead && !p.isKnockedDown && !p.treatedDone && !p.beingTreated && !busyTargets.has(p)
            );
            if (nextHurt) {
                medic.targetPed = nextHurt;
                nextHurt.beingTreated = true;
                busyTargets.add(nextHurt);
                medic.treatmentTimer = 2.6;
            }
        }

        if (medic.targetPed) {
            const tPos = medic.targetPed.mesh.position;
            const dx = tPos.x - mPos.x;
            const dz = tPos.z - mPos.z;
            const dist = Math.hypot(dx, dz);

            if (dist > 1.8) {
                mPos.x += (dx / dist) * medic.speed * dt;
                mPos.z += (dz / dist) * medic.speed * dt;
                mPos.y = safeFloorY(mPos.x, mPos.z, mPos.y);
                medic.mesh.rotation.y = Math.atan2(dx, dz);
                medic.walkPhase += dt * 12;
                medic.leftLeg.rotation.x = Math.sin(medic.walkPhase) * 0.5;
                medic.rightLeg.rotation.x = -Math.sin(medic.walkPhase) * 0.5;
            } else {
                medic.leftLeg.rotation.x = 0;
                medic.rightLeg.rotation.x = 0;
                medic.treatmentTimer -= dt;

                if (medic.treatmentTimer <= 0) {
                    const patient = medic.targetPed;
                    patient.beingTreated = false;
                    patient.treatedDone = true;

                    if (Math.random() < 0.55) {
                        patient.downed = false;
                        patient.hp = 50;
                        patient.mesh.rotation.order = 'YXZ';
                        patient.mesh.rotation.x = 0;
                        patient.mesh.position.y = safeFloorY(patient.mesh.position.x, patient.mesh.position.z, 0);
                    } else {
                        patient.dead = true;
                        patient.recycleTimer = 4.5;
                    }

                    medic.targetPed = null;
                    medic.treatmentTimer = 0;
                }
            }
        } else {
            const amb = medic.ambulance;
            if (amb && amb.mesh) {
                const ax = amb.mesh.position.x + 2.8;
                const az = amb.mesh.position.z;
                const dx = ax - mPos.x;
                const dz = az - mPos.z;
                const dist = Math.hypot(dx, dz);
                if (dist > 1.2) {
                    mPos.x += (dx / dist) * medic.speed * dt;
                    mPos.z += (dz / dist) * medic.speed * dt;
                    mPos.y = safeFloorY(mPos.x, mPos.z, mPos.y);
                    medic.walkPhase += dt * 10;
                    medic.leftLeg.rotation.x = Math.sin(medic.walkPhase) * 0.45;
                    medic.rightLeg.rotation.x = -Math.sin(medic.walkPhase) * 0.45;
                } else {
                    medic.leftLeg.rotation.x = 0;
                    medic.rightLeg.rotation.x = 0;
                }
            }
        }
    }

    // 8. Animate shockwave spheres
    for (let i = streetBlastEffects.length - 1; i >= 0; i--) {
        const b = streetBlastEffects[i];
        b.age += dt;
        const t = Math.min(1, b.age / b.maxAge);
        const scale = 1 + t * b.maxRadius;
        b.mesh.scale.set(scale, scale, scale);
        b.mat.opacity = 0.75 * (1 - t);
        if (b.age >= b.maxAge) {
            scene.remove(b.mesh);
            b.mesh.geometry.dispose();
            b.mat.dispose();
            streetBlastEffects.splice(i, 1);
        }
    }

    // 9. Wanted level lock: must get >= 180 units away AND stay away for 15s
    if (streetWantedLevel > 0) {
        let nearestCopDist = Infinity;
        for (const cop of streetPoliceCars) {
            if (!cop || !cop.mesh || cop.destroyed) continue;
            const d = Math.hypot(cop.mesh.position.x - playerPos.x, cop.mesh.position.z - playerPos.z);
            if (d < nearestCopDist) nearestCopDist = d;
        }
        for (const off of streetPoliceOfficers) {
            if (!off || !off.mesh || off.dead || off.downed) continue;
            const d = Math.hypot(off.mesh.position.x - playerPos.x, off.mesh.position.z - playerPos.z);
            if (d < nearestCopDist) nearestCopDist = d;
        }
        if (!Number.isFinite(nearestCopDist) && streetReportPos) {
            nearestCopDist = Math.hypot(streetReportPos.x - playerPos.x, streetReportPos.z - playerPos.z);
        }

        if (nearestCopDist >= STREET_WANTED_ESCAPE_RADIUS) {
            streetWantedDecayTimer -= dt;
            if (streetWantedDecayTimer <= 0) {
                syncStreetWantedToSystem(Math.max(0, streetWantedLevel - 1), playerPos);
                streetWantedDecayTimer = streetWantedLevel > 0 ? STREET_WANTED_ESCAPE_TIME : 0;
                if (streetWantedLevel === 0 && typeof showEntryBanner === 'function') {
                    showEntryBanner(
                        'HEAT LOST',
                        'STAYED CLEAR LONG ENOUGH — WANTED LEVEL CLEARED',
                        '#20c20e',
                        'rgba(4, 22, 8, 0.92)'
                    );
                }
            }
        } else {
            streetWantedDecayTimer = STREET_WANTED_ESCAPE_TIME;
        }
    }
}
