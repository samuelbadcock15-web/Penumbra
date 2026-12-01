function getProjectileSolidTargets() {
    const targets = [];
    if (Array.isArray(buildableMeshes)) targets.push(...buildableMeshes);
    if (Array.isArray(venueColliders)) targets.push(...venueColliders);

    const activeRig = typeof getActiveRigObject === 'function' ? getActiveRigObject() : null;
    const rigs = [
        typeof singleJet !== 'undefined' ? singleJet : null,
        typeof singleHeli !== 'undefined' ? singleHeli : null,
        typeof playerGroup !== 'undefined' ? playerGroup : null,
        typeof vehicleChassisGroup !== 'undefined' ? vehicleChassisGroup : null
    ];

    for (const rig of rigs) {
        if (!rig || rig === activeRig || rig.visible === false) continue;
        targets.push(rig);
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

        if (!hitPoint && stepDist > 0.0001 && solidTargets.length > 0) {
            stepRay.set(prevPos, stepVec.clone().normalize());
            stepRay.far = stepDist + 0.35;
            const hits = stepRay.intersectObjects(solidTargets, true);
            if (hits.length > 0) {
                hitPoint = hits[0].point;
            }
        }

        b.mesh.position.add(stepVec);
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
