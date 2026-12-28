window.GTA7 = window.GTA7 || {};

GTA7.ROAD_AXES = [-300, -100, 100, 300];
GTA7.LANE_OFFSET = 6.5;

function getCrowdTargetIndex(target) {
  if (!target) return -1;
  if (typeof target.index === 'number') return target.index;
  if (target.mesh && target.mesh.userData && typeof target.mesh.userData.crowdIndex === 'number') {
    return target.mesh.userData.crowdIndex;
  }
  return -1;
}

function killCopCleanly(cop, wantedBump = 0) {
  if (!cop) return;
  cop.health = 0;
  cop.state = 'dead';
  cop.isDowned = false;
  cop.speed = 0;
  cop.vx = 0;
  cop.vz = 0;
  cop.walkCycle = 0;
  cop.stunTimer = 0;
  cop.fireCooldown = 999999;
  cop.recoverTimer = null;
  if (typeof cop.deathTimer !== 'number' || cop.deathTimer > 180) {
    cop.deathTimer = 180;
  }
  if (cop.mesh) {
    cop.mesh.visible = true;
    cop.mesh.rotation.set(0, cop.yaw || 0, Math.PI / 2);
    cop.mesh.position.set(cop.x, 0.55, cop.z);
  }
  const S = GTA7.State;
  if (wantedBump > 0 && S && S.player && (S.player.smokeConcealTimer || 0) <= 0) {
    S.player.wantedLevel = Math.min(5, (S.player.wantedLevel || 0) + wantedBump);
  }
}

GTA7.applyFadeOut = function (entity) {
  const isDeadCop = entity && entity.cruiser !== undefined && entity.state === 'dead';
  const fadeWindow = isDeadCop ? 150 : 240;
  if (isDeadCop && (typeof entity.deathTimer !== 'number' || entity.deathTimer > 180)) {
    entity.deathTimer = 180;
  }
  entity.deathTimer--;
  if (entity.deathTimer < fadeWindow) {
    entity.fadeAlpha = Math.max(0, entity.deathTimer / fadeWindow);
    if (entity.mesh && entity.mesh.userData && entity.mesh.userData.materials) {
      for (const m of entity.mesh.userData.materials) {
        m.transparent = true;
        m.opacity = entity.fadeAlpha;
      }
    }
  }
  if (entity.deathTimer <= 0) {
    entity.state = 'faded';
    entity.isDowned = false;
    if (entity.mesh) entity.mesh.visible = false;
  }
};

GTA7.canPedMoveTo = function (x, z, radius = 1.45) {
  if (typeof GTA7.isWaterAt === 'function' && GTA7.isWaterAt(x, z)) {
    return false;
  }
  if (typeof GTA7.collidesWithWorld === 'function' && GTA7.collidesWithWorld(x, z, radius, true, 0, 3.5)) {
    return false;
  }
  if (typeof GTA7.collidesWithVehicles === 'function' && GTA7.collidesWithVehicles(x, z, radius * 0.85, null)) {
    return false;
  }
  return true;
};

GTA7.resolvePedWallStuck = function (ped, radius = 1.45) {
  if (!ped || GTA7.canPedMoveTo(ped.x, ped.z, radius)) return false;

  const stepSizes = [2.0, 4.5, 8.0, 13.0];
  for (const dist of stepSizes) {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const tx = ped.x + Math.cos(ang) * dist;
      const tz = ped.z + Math.sin(ang) * dist;
      if (GTA7.canPedMoveTo(tx, tz, radius)) {
        ped.x = tx;
        ped.z = tz;
        return true;
      }
    }
  }
  return false;
};

GTA7.isPlayerInsideBuilding = function (p) {
  if (!p) return false;
  if (p.activeModal) return true;
  const roofs = (GTA7.State && GTA7.State.roofs) || [];
  for (const r of roofs) {
    if (
      Math.abs(p.x - r.x) < (r.halfW || 12) &&
      Math.abs(p.z - r.z) < (r.halfD || 12) &&
      (p.y || 0) < (r.topY || 20)
    ) {
      return true;
    }
  }
  return false;
};

GTA7.safeReportCrimeAt = function (x, z) {
  const S = GTA7.State;
  if (typeof GTA7.reportCrimeAt === 'function') {
    GTA7.reportCrimeAt(x, z);
    return;
  }
  if (S && S.player && !S.pendingDispatch && (S.player.wantedLevel || 0) === 0) {
    S.pendingDispatch = { x, z, timer: 180 };
  }
};

GTA7.notifyPoliceRadio = function (text, durationFrames = 260) {
  const S = GTA7.State;
  S.policeRadioMessage = { text, timer: durationFrames };

  const el =
    document.getElementById('police-radio-banner') ||
    document.getElementById('dispatch-alert') ||
    document.getElementById('prompt-banner');
  if (el) {
    el.textContent = text;
    el.classList.remove('hidden');
  }
};

GTA7.ejectDriverFromVehicle = function (veh) {
  const S = GTA7.State;
  if (!veh || !GTA7.Models || typeof GTA7.Models.createHumanMesh !== 'function') return;

  const sideX = -Math.cos(veh.yaw) * 3.2;
  const sideZ = Math.sin(veh.yaw) * 3.2;
  let spawnX = veh.x + sideX;
  let spawnZ = veh.z + sideZ;

  if (!GTA7.canPedMoveTo(spawnX, spawnZ, 1.4)) {
    const oppX = veh.x - sideX;
    const oppZ = veh.z - sideZ;
    spawnX = GTA7.canPedMoveTo(oppX, oppZ, 1.4) ? oppX : veh.x;
    spawnZ = GTA7.canPedMoveTo(oppX, oppZ, 1.4) ? oppZ : veh.z;
  }

  const mesh = GTA7.Models.createHumanMesh({
    isPlayer: false,
    jacketHex: 0x38bdf8,
    accentHex: 0xfacc15,
    skinHex: 0xf1c27d,
    hairHex: 0x090d16
  });
  mesh.position.set(spawnX, 0.55, spawnZ);
  mesh.rotation.set(0, veh.yaw + Math.PI * 0.5, Math.PI / 2);
  S.scene.add(mesh);
  if (S.aimTargets) S.aimTargets.push(mesh);

  const pedObj = {
    x: spawnX,
    z: spawnZ,
    yaw: veh.yaw + Math.PI * 0.5,
    speed: 0.22,
    state: 'jacked',
    jackedTimer: 140,
    isMedic: veh.type === 'ambulance',
    health: 100,
    deathTimer: 1080,
    fadeAlpha: 1,
    stunTimer: 0,
    walkCycle: 0,
    turnTimer: 45,
    mesh
  };
  GTA7.resolvePedWallStuck(pedObj, 1.4);
  mesh.position.set(pedObj.x, 0.55, pedObj.z);
  S.pedestrians.push(pedObj);

  if (Math.abs(veh.speed) > 0.25) {
    GTA7.safeReportCrimeAt(veh.x, veh.z);
  }
};

GTA7.cleanupUnstolenPrisonCruisers = function (keepVeh = null) {
  const S = GTA7.State;
  if (!S || !Array.isArray(S.vehicles)) return;
  const activeKeep = keepVeh || (S.player && S.player.inVehicle) || null;
  const p = S.player;

  for (let i = S.vehicles.length - 1; i >= 0; i--) {
    const v = S.vehicles[i];
    if (!v || !v.isPrisonCruiser) continue;
    if (v === activeKeep || v.stolenByPlayer || v.abandoned || v.wasDrivenByPlayer) continue;
    if (p && Math.hypot((v.x || 0) - (p.x || 0), (v.z || 0) - (p.z || 0)) < 260) continue;

    if (v.collider && Array.isArray(S.colliders)) {
      const cIdx = S.colliders.indexOf(v.collider);
      if (cIdx !== -1) S.colliders.splice(cIdx, 1);
      v.collider = null;
    }
    if (v.mesh && v.mesh.parent) {
      v.mesh.parent.remove(v.mesh);
    }
    S.vehicles.splice(i, 1);
  }

  if (GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state) {
    const st = GTA7.VinnyPrisonMission.state;
    if (Array.isArray(st.policeCruisers)) {
      st.policeCruisers = st.policeCruisers.filter(
        (c) =>
          c &&
          (c.vehicleRef === activeKeep ||
            (c.vehicleRef && (c.vehicleRef.stolenByPlayer || c.vehicleRef.abandoned || c.vehicleRef.wasDrivenByPlayer)))
      );
    }
  }
};

GTA7.resetPoliceAfterDeath = function () {
  const S = GTA7.State;
  S.pendingDispatch = null;
  S.policeRadioMessage = null;

  if (S.bridgeRoadblock && S.bridgeRoadblock.group) {
    S.scene.remove(S.bridgeRoadblock.group);
    S.bridgeRoadblock = null;
  }
  if (S.policeHeli && S.policeHeli.mesh) {
    S.scene.remove(S.policeHeli.mesh);
    S.policeHeli = null;
  }

  for (const v of S.vehicles) {
    if (v.isDedicatedRoadblockGuard) continue;
    if (v.isBridgeRoadblockCar) {
      v.isBridgeRoadblockCar = false;
      v.aiState = 'parked';
      v.sirenOn = false;
    }
    if (v.type === 'police') {
      if (v.isPrisonCruiser && v.stolenByPlayer) continue;
      if ((v.abandoned || v.wasDrivenByPlayer) && !v.exploded && !v.wreckFaded) {
        v.sirenOn = false;
        v.doorsOpen = false;
        v.speed = 0;
        v.aiState = 'parked';
        if (v.mesh) v.mesh.visible = true;
        continue;
      }
      v.abandoned = false;
      v.sirenOn = false;
      v.doorsOpen = false;
      v.parkedForBuilding = false;
      if (Array.isArray(v.officers)) {
        for (const off of v.officers) {
          off.role = 'pursuit';
          off.guardPos = null;
          if (off.state !== 'faded' && off.state !== 'dead' && off.state !== 'injured') {
            off.state = 'in_car';
            off.stunTimer = 0;
            off.x = v.x;
            off.z = v.z;
            off.mesh.visible = false;
            off.mesh.rotation.z = 0;
            off.mesh.position.y = 0;
            const rig = off.mesh.userData.rig;
            if (rig) {
              rig.rightArm.rotation.x = 0;
              rig.leftArm.rotation.x = 0;
              rig.leftLeg.rotation.x = 0;
              rig.rightLeg.rotation.x = 0;
            }
          }
        }
      }
    }
  }
};

GTA7.ensureLampCollidersRegistered = function () {
  const S = GTA7.State;
  if (!S || !Array.isArray(S.streetLamps) || !Array.isArray(S.colliders)) return;
  for (const lamp of S.streetLamps) {
    const st = lamp.userData && lamp.userData.lampState;
    const col = lamp.userData && lamp.userData.collider;
    if (col && st && !st.knockedDown && !S.colliders.includes(col)) {
      S.colliders.push(col);
    }
  }
};

GTA7.knockDownLamp = function (lamp, impactYaw = 0) {
  const S = GTA7.State;
  const st = lamp && lamp.userData ? lamp.userData.lampState : null;
  if (!st || st.knockedDown) return;

  st.knockedDown = true;
  st.faded = false;
  st.fallTimer = 28;
  st.fadeTimer = 180;
  st.respawnTimer = 600;

  const dx = Math.sin(impactYaw);
  const dz = Math.cos(impactYaw);
  if (Math.abs(dx) > Math.abs(dz)) {
    st.fallAxis = 'z';
    st.fallDir = dx >= 0 ? -1 : 1;
  } else {
    st.fallAxis = 'x';
    st.fallDir = dz >= 0 ? 1 : -1;
  }

  if (lamp.userData.collider) {
    const idx = S.colliders.indexOf(lamp.userData.collider);
    if (idx !== -1) S.colliders.splice(idx, 1);
  }
};

GTA7.updateStreetLamps = function () {
  const S = GTA7.State;
  if (!S.streetLamps) return;

  for (const lamp of S.streetLamps) {
    const st = lamp.userData.lampState;
    if (!st || !st.knockedDown) continue;

    if (st.fallTimer > 0) {
      st.fallTimer--;
      const progress = 1 - st.fallTimer / 28;
      const angle = progress * (Math.PI / 2) * st.fallDir;
      if (st.fallAxis === 'x') {
        lamp.rotation.x = angle;
      } else {
        lamp.rotation.z = angle;
      }
      continue;
    }

    if (st.fadeTimer > 0) {
      st.fadeTimer--;
      const alpha = Math.max(0, st.fadeTimer / 180);
      if (lamp.userData.materials) {
        for (const m of lamp.userData.materials) {
          m.transparent = true;
          m.opacity = alpha;
        }
      }
      if (st.fadeTimer === 0) {
        st.faded = true;
        lamp.visible = false;
      }
      continue;
    }

    if (st.respawnTimer > 0) {
      st.respawnTimer--;
      if (st.respawnTimer <= 0) {
        st.knockedDown = false;
        st.faded = false;
        st.fallTimer = 0;
        st.fadeTimer = 0;
        lamp.rotation.set(0, 0, 0);
        lamp.visible = true;

        if (lamp.userData.materials) {
          for (const m of lamp.userData.materials) {
            m.opacity = 1;
            m.transparent = false;
          }
        }
        if (lamp.userData.collider && !S.colliders.includes(lamp.userData.collider)) {
          S.colliders.push(lamp.userData.collider);
        }
      }
    }
  }
};

GTA7.damageVehicle = function (veh, amount) {
  if (!veh || veh.exploded) return;
  if (veh.stalledInWater && !(GTA7.canFloatOnWater && GTA7.canFloatOnWater(veh.type))) return;

  if (typeof veh.hp !== 'number') {
    veh.hp = veh.maxHp || (veh.type === 'tank' ? 1400 : 130);
  }

  const effectiveDamage = veh.type === 'tank' ? amount * 0.2 : amount;

  if (veh.onFire) {
    veh.burnTimer = Math.max(1, (veh.burnTimer || 260) - (veh.type === 'tank' ? 5 : 28));
    return;
  }

  veh.hp -= effectiveDamage;
  if (veh.hp <= 0) {
    veh.hp = 0;
    veh.onFire = true;
    veh.burnTimer = veh.type === 'tank' ? 420 : 260;
  }
};

GTA7.detonateVehicle = function (veh) {
  const S = GTA7.State;
  const p = S.player;
  if (!veh || veh.exploded) return;

  veh.exploded = true;
  veh.onFire = false;
  veh.abandoned = true;
  veh.aiState = 'parked';
  veh.speed = 0;
  veh.sirenOn = false;
  veh.wreckTimer = 420;
  veh.wreckFadeDuration = 180;
  veh.wreckMaterials = [];

  if (veh.fireMesh) {
    S.scene.remove(veh.fireMesh);
    veh.fireMesh = null;
  }

  if (p.inVehicle === veh) {
    p.inVehicle = null;
    p.mesh.visible = true;
    p.health = Math.max(0, p.health - 90);
  }

  if (veh.mesh) {
    veh.mesh.visible = true;
    if (veh.mesh.userData) {
      if (veh.mesh.userData.headlightGroup) veh.mesh.userData.headlightGroup.visible = false;
      if (veh.mesh.userData.sirenRed) veh.mesh.userData.sirenRed.visible = false;
      if (veh.mesh.userData.sirenBlue) veh.mesh.userData.sirenBlue.visible = false;
      if (veh.mesh.userData.barR) veh.mesh.userData.barR.visible = false;
      if (veh.mesh.userData.barB) veh.mesh.userData.barB.visible = false;
    }
    veh.mesh.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const darkened = mats.map((m) => {
        const clone = m.clone();
        if (clone.color) clone.color.setHex(0x111111);
        if (clone.emissive) clone.emissive.setHex(0x000000);
        if (typeof clone.metalness === 'number') clone.metalness = 0.1;
        if (typeof clone.roughness === 'number') clone.roughness = 0.95;
        clone.transparent = true;
        clone.opacity = 1;
        veh.wreckMaterials.push(clone);
        return clone;
      });
      child.material = Array.isArray(child.material) ? darkened : darkened[0];
    });
  }

  GTA7.triggerExplosion(veh.x, veh.z, 18, 90);
};

GTA7.updateExplodedWrecks = function () {
  const S = GTA7.State;
  const p = S.player;
  if (!S || !Array.isArray(S.vehicles)) return;

  for (const v of S.vehicles) {
    if (!v || !v.exploded || v.wreckFaded) continue;
    if (p && p.inVehicle === v) continue;

    if (typeof v.wreckTimer !== 'number') {
      v.wreckTimer = 420;
      v.wreckFadeDuration = 180;
    }

    v.wreckTimer--;
    const fadeDur = v.wreckFadeDuration || 180;
    if (v.wreckTimer < fadeDur) {
      const alpha = Math.max(0, v.wreckTimer / fadeDur);
      if (Array.isArray(v.wreckMaterials) && v.wreckMaterials.length > 0) {
        for (const m of v.wreckMaterials) {
          m.transparent = true;
          m.opacity = alpha;
        }
      } else if (v.mesh) {
        v.mesh.traverse((child) => {
          if (!child.isMesh || !child.material) return;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            m.transparent = true;
            m.opacity = alpha;
          }
        });
      }
    }

    if (v.wreckTimer <= 0) {
      v.wreckFaded = true;
      if (v.mesh) v.mesh.visible = false;
    }
  }
};

GTA7.triggerExplosion = function (x, z, radius, damage) {
  const S = GTA7.State;
  const p = S.player;

  const blast = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.5, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  blast.position.set(x, 2.2, z);
  S.scene.add(blast);
  setTimeout(() => S.scene.remove(blast), 220);

  GTA7.safeReportCrimeAt(x, z);

  for (const ped of S.pedestrians) {
    if ((ped.state === 'walking' || ped.state === 'jacked') && Math.hypot(ped.x - x, ped.z - z) < radius) {
      if (typeof GTA7.knockDownPedestrian === 'function') {
        GTA7.knockDownPedestrian(ped, ped.yaw || 0, false, x, z);
      } else {
        ped.state = 'injured';
        ped.speed = 0;
        ped.vx = 0;
        ped.vz = 0;
        ped.deathTimer = 1080;
        ped.recoverTimer = null;
      }
    }
  }
  for (const cop of S.cops) {
    if (cop.state === 'combat' && Math.hypot(cop.x - x, cop.z - z) < radius) {
      killCopCleanly(cop, 1);
    }
  }
  if (typeof GTA7.getCheeringCrowdTargets === 'function' && typeof GTA7.damageCheeringCrowdAt === 'function') {
    const crowdTargets = GTA7.getCheeringCrowdTargets();
    for (const c of crowdTargets) {
      const cx = c.baseX ?? (c.mesh && c.mesh.position.x);
      const cz = c.baseZ ?? (c.mesh && c.mesh.position.z);
      const rad = c.radius || 1.4;
      if (typeof cx === 'number' && typeof cz === 'number') {
        const dist = Math.hypot(cx - x, cz - z);
        if (dist < radius + rad) {
          const idx = getCrowdTargetIndex(c);
          if (idx !== -1) {
            GTA7.damageCheeringCrowdAt(idx, damage, 'explosion');
          }
        }
      }
    }
  }
  for (const v of S.vehicles) {
    if (v.exploded) continue;
    const d = Math.hypot(v.x - x, v.z - z);
    if (d < radius && d > 0.1) {
      GTA7.damageVehicle(v, damage * 0.45);
    }
  }
  const inTank = p.inVehicle && p.inVehicle.type === 'tank';
  if (!inTank && Math.hypot(p.x - x, p.z - z) < radius * 0.75) {
    p.health = Math.max(0, p.health - damage * 0.4);
  }
};

GTA7.canAiVehicleMoveTo = function (veh, nx, nz, radius) {
  const canFloat = GTA7.canFloatOnWater ? GTA7.canFloatOnWater(veh.type) : veh.type === 'boat';
  if (!canFloat && typeof GTA7.isWaterAt === 'function' && GTA7.isWaterAt(nx, nz) && (veh.y || 0) <= 0.5) {
    return false;
  }
  if (GTA7.collidesWithWorld(nx, nz, radius, true, veh.y || 0, 3.5)) return false;

  const isRespondingEms = veh.type === 'ambulance' && Boolean(veh.targetPed);
  if (!isRespondingEms) {
    if (typeof GTA7.collidesWithVehicles === 'function' && GTA7.collidesWithVehicles(nx, nz, radius * 0.9, veh)) {
      return false;
    }
    const p = GTA7.State.player;
    if (p && !p.inVehicle && !p.isFreefalling && Math.hypot(nx - p.x, nz - p.z) < radius + 1.3) {
      return false;
    }
  }
  return true;
};

GTA7.steerEmergencyToward = function (veh, targetX, targetZ, moveSpeed, radius = 3.2) {
  const dx = targetX - veh.x;
  const dz = targetZ - veh.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.01) return false;

  const desiredYaw = Math.atan2(dx, dz);
  const candidateAngles = [
    desiredYaw,
    desiredYaw + 0.45,
    desiredYaw - 0.45,
    desiredYaw + 0.95,
    desiredYaw - 0.95,
    desiredYaw + 1.5,
    desiredYaw - 1.5
  ];

  for (const ang of candidateAngles) {
    const nx = veh.x + Math.sin(ang) * moveSpeed;
    const nz = veh.z + Math.cos(ang) * moveSpeed;
    if (GTA7.canAiVehicleMoveTo(veh, nx, nz, radius)) {
      veh.yaw = ang;
      veh.speed = moveSpeed;
      veh.x = nx;
      veh.z = nz;
      return true;
    }
  }

  veh.speed = 0;
  return false;
};

GTA7.updateBridgeRoadblock = function () {
  const S = GTA7.State;
  const p = S.player;
  const active = (p.wantedLevel || 0) >= 4 && !p.activeModal;

  const removeDedicatedGuards = () => {
    if (!Array.isArray(S.vehicles)) return;
    for (let i = S.vehicles.length - 1; i >= 0; i--) {
      const v = S.vehicles[i];
      if (!v || !v.isDedicatedRoadblockGuard) continue;
      if (v.fireMesh && S.scene) {
        S.scene.remove(v.fireMesh);
        v.fireMesh = null;
      }
      if (v.mesh && v.mesh.parent) {
        v.mesh.parent.remove(v.mesh);
      }
      S.vehicles.splice(i, 1);
    }
  };

  if (!active) {
    if (S.bridgeRoadblock && S.bridgeRoadblock.group) {
      S.scene.remove(S.bridgeRoadblock.group);
    }
    S.bridgeRoadblock = null;
    removeDedicatedGuards();
    return;
  }

  const bridgeZ = Math.abs(p.z - -600) < Math.abs(p.z - 0) ? -600 : 0;
  const blockX = -400;

  if (S.bridgeRoadblock && S.bridgeRoadblock.bridgeZ !== bridgeZ) {
    if (S.bridgeRoadblock.group) {
      S.scene.remove(S.bridgeRoadblock.group);
    }
    S.bridgeRoadblock = null;
    removeDedicatedGuards();
  }

  if (!S.bridgeRoadblock) {
    const group = new THREE.Group();

    const stripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 11), stripMat);
    strip.position.set(blockX, 0.08, bridgeZ);
    strip.raycast = () => {};
    group.add(strip);

    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.9, roughness: 0.2 });
    const spikeGeo = new THREE.ConeGeometry(0.12, 0.44, 6);
    for (let sz = -4.8; sz <= 4.8; sz += 0.8) {
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.position.set(blockX, 0.3, bridgeZ + sz);
      spike.raycast = () => {};
      group.add(spike);
    }

    S.scene.add(group);
    S.vehicles = S.vehicles || [];

    const createGuardCruiser = (label, x, z, yaw) => {
      let mesh;
      if (GTA7.Models && typeof GTA7.Models.createVehicleMesh === 'function') {
        mesh = GTA7.Models.createVehicleMesh('police', 0x0f172a);
      } else {
        mesh = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(3.7, 2.0, 7.8),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.3 })
        );
        body.position.y = 1.1;
        mesh.add(body);
      }
      mesh.position.set(x, 0, z);
      mesh.rotation.y = yaw;
      S.scene.add(mesh);

      const v = {
        id: `bridge_guard_${bridgeZ}_${label}`,
        type: 'police',
        name: label,
        isPolice: true,
        isBridgeRoadblockCar: true,
        isDedicatedRoadblockGuard: true,
        stealable: false,
        aiState: 'roadblock_guard',
        officers: [],
        x,
        y: 0,
        z,
        yaw,
        angle: yaw,
        speed: 0,
        maxSpeed: 0.08,
        baseMaxSpeed: 0.08,
        radius: 3.8,
        hp: 260,
        maxHp: 260,
        exploded: false,
        wreckFaded: false,
        sirenOn: true,
        mesh
      };
      S.vehicles.push(v);
      return v;
    };

    const car1 = createGuardCruiser('Bridge Guard #1', blockX + 4.0, bridgeZ - 3.6, Math.PI * 0.22);
    const car2 = createGuardCruiser('Bridge Guard #2', blockX - 4.0, bridgeZ + 3.6, -Math.PI * 0.22);

    S.bridgeRoadblock = { group, bridgeZ, blockX, cars: [car1, car2] };
    GTA7.notifyPoliceRadio(
      `🚨 DISPATCH: 4 STARS — 2 GUARD CRUISERS & SPIKES BLOCKING BRIDGE (Z=${bridgeZ})!`,
      300
    );
  }
};

GTA7.updatePoliceHelicopter = function () {
  const S = GTA7.State;
  const p = S.player;
  const wanted = p.wantedLevel || 0;

  if (wanted < 4) {
    if (S.policeHeli && S.policeHeli.mesh) {
      S.scene.remove(S.policeHeli.mesh);
    }
    S.policeHeli = null;
    return;
  }

  if (!S.policeHeli) {
    const mesh = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });
    const rotorMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 7.5), bodyMat);
    fuselage.raycast = () => {};
    mesh.add(fuselage);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.5, 5.5), stripeMat);
    stripe.position.set(0, 0.2, 0.4);
    stripe.raycast = () => {};
    mesh.add(stripe);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 5.2), bodyMat);
    tail.position.set(0, 0.4, -6.0);
    tail.raycast = () => {};
    mesh.add(tail);

    const rotor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 0.45), rotorMat);
    rotor.position.set(0, 1.55, 0.5);
    rotor.raycast = () => {};
    mesh.add(rotor);

    S.scene.add(mesh);
    S.policeHeli = {
      x: p.x + 45,
      y: (p.y || 0) + 46,
      z: p.z - 45,
      yaw: 0,
      rotor,
      phase: 'patrol',
      fuelTimer: 1680,
      maxFuel: 1680,
      refuelTimer: 0,
      fireCooldown: 90,
      mesh
    };
    GTA7.notifyPoliceRadio('🚁 AIR SUPPORT ON STATION — POLICE HELICOPTER OVERHEAD (4 STARS)', 240);
  }

  const h = S.policeHeli;
  if (h.rotor) h.rotor.rotation.y += 0.55;

  if (h.phase === 'patrol') {
    h.fuelTimer--;
    const orbitAng = S.sirenTick * 0.018;
    const desiredX = p.x + Math.cos(orbitAng) * 34;
    const desiredZ = p.z + Math.sin(orbitAng) * 34;
    const desiredY = Math.max(38, (p.y || 0) + 42);

    h.x += (desiredX - h.x) * 0.04;
    h.z += (desiredZ - h.z) * 0.04;
    h.y += (desiredY - h.y) * 0.05;
    h.yaw = Math.atan2(p.x - h.x, p.z - h.z);

    h.mesh.visible = true;
    h.mesh.position.set(h.x, h.y, h.z);
    h.mesh.rotation.y = h.yaw;

    if (h.fireCooldown > 0) h.fireCooldown--;
    if (h.fireCooldown <= 0 && !p.activeModal && p.smokeConcealTimer <= 0 && typeof GTA7.spawnBullet === 'function') {
      h.fireCooldown = 110;
      GTA7.spawnBullet(h.x, h.y - 1.5, h.z, h.yaw, 3.6, 12, 'cop', false);
    }

    if (h.fuelTimer <= 0) {
      h.phase = 'refueling';
      h.refuelTimer = 1080;
      h.mesh.visible = false;
      GTA7.notifyPoliceRadio('🚁 POLICE HELICOPTER LOW ON FUEL — RTB FOR REFUEL', 240);
    }
  } else if (h.phase === 'refueling') {
    h.refuelTimer--;
    h.mesh.visible = false;
    if (h.refuelTimer <= 0) {
      h.phase = 'patrol';
      h.fuelTimer = h.maxFuel;
      h.x = p.x + 60;
      h.y = Math.max(42, (p.y || 0) + 46);
      h.z = p.z + 60;
      h.mesh.visible = true;
      GTA7.notifyPoliceRadio('🚁 POLICE HELICOPTER REFUELED & BACK ON STATION!', 220);
    }
  }
};

function distPointToSegment2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - bx, pz - bz);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

GTA7.checkVehiclePedestrianHits = function () {
  const S = GTA7.State;
  const p = S.player;
  if (!S || !p || !p.inVehicle || !Array.isArray(S.pedestrians)) return;

  const v = p.inVehicle;
  if (v.exploded || (v.y || 0) >= 4.0) return;

  const prevX = typeof v._prevPedHitX === 'number' ? v._prevPedHitX : v.x;
  const prevZ = typeof v._prevPedHitZ === 'number' ? v._prevPedHitZ : v.z;
  const movedDist = Math.hypot((v.x || 0) - prevX, (v.z || 0) - prevZ);
  v._prevPedHitX = v.x;
  v._prevPedHitZ = v.z;

  const speed = Math.max(Math.abs(v.speed || 0), movedDist);
  if (speed <= 0.08) return;

  const hitRadius = v.type === 'tank' || v.type === 'bus' ? 6.5 : 5.6;
  for (const ped of S.pedestrians) {
    if (!ped || ped.isDowned || (ped.state !== 'walking' && ped.state !== 'jacked')) continue;
    const d = Math.min(
      Math.hypot((ped.x || 0) - (v.x || 0), (ped.z || 0) - (v.z || 0)),
      distPointToSegment2D(ped.x || 0, ped.z || 0, prevX, prevZ, v.x || 0, v.z || 0)
    );
    if (d < hitRadius) {
      if (typeof GTA7.knockDownPedestrian === 'function') {
        GTA7.knockDownPedestrian(ped, v.yaw || 0, true, v.x, v.z);
      }
    }
  }
};

GTA7.updateStreetLife = function () {
  const S = GTA7.State;
  const p = S.player;
  S.sirenTick++;

  if (p.inVehicle) {
    p.lastVehicle = p.inVehicle;
    if (p.inVehicle.type === 'police') {
      p.inVehicle.wasDrivenByPlayer = true;
    }
    if (p.inVehicle.isBridgeRoadblockCar) {
      p.inVehicle.isBridgeRoadblockCar = false;
    }
  }

  GTA7.ensureLampCollidersRegistered();
  GTA7.checkVehiclePedestrianHits();

  if (S.policeRadioMessage) {
    S.policeRadioMessage.timer--;
    if (S.policeRadioMessage.timer <= 0) {
      S.policeRadioMessage = null;
    }
  }

  if (p.smokeConcealTimer > 0) p.smokeConcealTimer--;

  if (p.x > 385 && p.wantedLevel < 5 && !p.activeModal) {
    p.wantedLevel = 5;
    S.pendingDispatch = null;
  }

  if (S.pendingDispatch) {
    S.pendingDispatch.timer--;
    const escapeDist = Math.hypot(p.x - S.pendingDispatch.x, p.z - S.pendingDispatch.z);
    if (escapeDist > 135 || p.smokeConcealTimer > 0) {
      S.pendingDispatch = null;
    } else if (S.pendingDispatch.timer <= 0) {
      p.wantedLevel = Math.max(1, p.wantedLevel);
      S.pendingDispatch = null;
    }
  }

  for (const ped of S.pedestrians) {
    if (ped.state === 'faded') continue;

    if (ped.isDowned || ped.state === 'injured' || ped.state === 'fading') {
      continue;
    }

    if (ped.state === 'jacked') {
      ped.jackedTimer--;
      GTA7.resolvePedWallStuck(ped, 1.4);
      ped.mesh.rotation.set(0, ped.yaw || 0, ped.jackedTimer > 35 ? Math.PI / 2 : 0.25);
      ped.mesh.position.set(ped.x, ped.jackedTimer > 35 ? 0.55 : 0, ped.z);
      if (ped.jackedTimer <= 0) {
        ped.state = 'walking';
        ped.mesh.rotation.set(0, ped.yaw || 0, 0);
        ped.mesh.position.y = 0;
        ped.yaw = Math.random() * Math.PI * 2;
      }
      continue;
    }

    if (ped.stunTimer > 0) {
      ped.stunTimer--;
      GTA7.resolvePedWallStuck(ped, 1.4);
      ped.mesh.visible = true;
      ped.mesh.position.set(ped.x, 0.55, ped.z);
      ped.mesh.rotation.set(0, ped.yaw || 0, Math.PI / 2);
      continue;
    }

    ped.mesh.visible = true;
    ped.mesh.rotation.z = 0;
    ped.mesh.position.y = 0;

    GTA7.resolvePedWallStuck(ped, 1.55);

    ped.turnTimer--;
    if (ped.turnTimer <= 0) {
      ped.yaw += (Math.random() - 0.5) * 2.4;
      ped.turnTimer = 80 + Math.floor(Math.random() * 140);
    }

    const nx = ped.x + Math.sin(ped.yaw) * ped.speed;
    const nz = ped.z + Math.cos(ped.yaw) * ped.speed;

    if (GTA7.canPedMoveTo(nx, nz, 1.55)) {
      ped.x = nx;
      ped.z = nz;
    } else {
      const turnOffsets = [Math.PI * 0.5, -Math.PI * 0.5, Math.PI * 0.75, -Math.PI * 0.75, Math.PI];
      let turned = false;
      for (const offset of turnOffsets) {
        const tryYaw = ped.yaw + offset;
        const tx = ped.x + Math.sin(tryYaw) * ped.speed;
        const tz = ped.z + Math.cos(tryYaw) * ped.speed;
        if (GTA7.canPedMoveTo(tx, tz, 1.55)) {
          ped.yaw = tryYaw;
          ped.x = tx;
          ped.z = tz;
          turned = true;
          break;
        }
      }
      if (!turned) {
        ped.yaw += Math.PI * 0.7;
      }
    }

    ped.mesh.position.set(ped.x, 0, ped.z);
    ped.mesh.rotation.y = ped.yaw;

    ped.walkCycle += ped.speed * 1.45;
    const swing = Math.sin(ped.walkCycle) * 0.52;
    const rig = ped.mesh.userData.rig;
    if (rig) {
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.7;
      rig.rightArm.rotation.x = swing * 0.7;
    }
  }

  GTA7.updateBridgeRoadblock();
  GTA7.updatePoliceHelicopter();
  GTA7.updateTacticalCops();
  GTA7.updateStreetLamps();
  GTA7.updateExplodedWrecks();

  for (const v of S.vehicles) {
    if (v.exploded) {
      if (v.mesh && !v.wreckFaded && (v.wasDrivenByPlayer || v === p.lastVehicle)) {
        v.mesh.visible = true;
      }
      continue;
    }

    if (v.type === 'police' && !v.wreckFaded && v.mesh && v !== p.inVehicle) {
      if (v.abandoned || v.wasDrivenByPlayer || v.isKaleanCruiser || v === p.lastVehicle || v.aiState === 'parked') {
        v.mesh.visible = true;
      }
    }

    if (v.isBridgeRoadblockCar && (p.wantedLevel || 0) >= 4 && v !== p.inVehicle && !v.wasDrivenByPlayer) {
      v.speed = 0;
      v.sirenOn = true;
      if (v.mesh) {
        v.mesh.position.set(v.x, v.y || 0, v.z);
        v.mesh.rotation.y = v.yaw || 0;
      }
      continue;
    }

    if (v.type === 'tank' && (v.fireCooldown || 0) > 0) {
      v.fireCooldown--;
    }

    if (v.mesh && v.mesh.userData && v.mesh.userData.sirenRed) {
      const flash = Math.floor(S.sirenTick / 7) % 2 === 0;
      v.mesh.userData.sirenRed.material.color.setHex(v.sirenOn && flash ? 0xff1111 : 0x450a0a);
      v.mesh.userData.sirenBlue.material.color.setHex(v.sirenOn && !flash ? 0x2288ff : 0x172554);
    }

    if (v.mesh && v.mesh.userData && v.mesh.userData.leftDoor && v.mesh.userData.rightDoor) {
      const shouldDoorsStayOpen =
        v.doorsOpen && (v !== p.inVehicle || Math.abs(v.speed) < 0.25);
      if (v === p.inVehicle && Math.abs(v.speed) >= 0.25) {
        v.doorsOpen = false;
      }
      const targetAngle = shouldDoorsStayOpen ? 1.15 : 0;
      v.mesh.userData.leftDoor.rotation.y += (targetAngle - v.mesh.userData.leftDoor.rotation.y) * 0.22;
      v.mesh.userData.rightDoor.rotation.y += (-targetAngle - v.mesh.userData.rightDoor.rotation.y) * 0.22;
    }

    if (v.type === 'helicopter' && v.mesh && v.mesh.userData && v.mesh.userData.mainRotor) {
      const spinSpeed = v === p.inVehicle || v.y > 0 ? 0.42 : 0.04;
      v.mesh.userData.mainRotor.rotation.y += spinSpeed;
      if (v.mesh.userData.tailRotor) v.mesh.userData.tailRotor.rotation.x += spinSpeed * 1.4;
    }

    if (v === p.inVehicle) continue;

    if (v.aiState === 'bailing_stop' || v.aiState === 'parked') {
      if (Math.abs(v.speed) > 0.015) {
        const drag = Math.abs(v.speed) > 1.0 ? 0.972 : 0.955;
        v.speed *= drag;
        if (Math.abs(v.speed) < 0.015) {
          v.speed = 0;
          v.aiState = 'parked';
        }
        const nx = v.x + Math.sin(v.yaw) * v.speed;
        const nz = v.z + Math.cos(v.yaw) * v.speed;
        if (GTA7.canAiVehicleMoveTo(v, nx, nz, 3.2)) {
          v.x = nx;
          v.z = nz;
        } else {
          v.speed = 0;
          v.aiState = 'parked';
        }
        if (v.mesh) {
          v.mesh.position.set(v.x, v.y || 0, v.z);
          v.mesh.rotation.y = v.yaw;
        }
      } else {
        v.speed = 0;
        v.aiState = 'parked';
      }
      continue;
    }

    if (v.type === 'tram') {
      GTA7.followRouteAI(v, S.tramTrack, 0.85);
    } else if (v.type === 'bus') {
      const activeBusRoute =
        v.jurisdiction === 'NCPD' && GTA7.Block2 && GTA7.Block2.metroBusRoute
          ? GTA7.Block2.metroBusRoute
          : S.busRoute;
      GTA7.followRouteAI(v, activeBusRoute, 0.72);
    } else if (v.type === 'police') {
      GTA7.updatePoliceCruiserAI(v);
    } else if (v.type === 'tank') {
      GTA7.updateMilitaryTankAI(v);
    } else if (v.type === 'sedan') {
      GTA7.updateTrafficAI(v);
    }
    // Ambulances remain owned by updateAmbulances() in game-loop.js for pedestrians only
  }

  GTA7.updateGrenadesAndSmoke();
  GTA7.updateBullets();

  if (typeof GTA7.updateBlock2Life === 'function') {
    GTA7.updateBlock2Life();
  }
  if (typeof GTA7.updateBlock3Life === 'function') {
    GTA7.updateBlock3Life();
  }
};

GTA7.updateMilitaryTankAI = function (tank) {
  const S = GTA7.State;
  const p = S.player;
  if (p.wantedLevel < 5 || p.activeModal || tank.exploded) return;

  const tx = p.inVehicle ? p.inVehicle.x : p.x;
  const tz = p.inVehicle ? p.inVehicle.z : p.z;
  const dx = tx - tank.x;
  const dz = tz - tank.z;
  const dist = Math.hypot(dx, dz);

  if (dist < 260) {
    tank.yaw = Math.atan2(dx, dz);
    if (dist > 45) {
      GTA7.steerEmergencyToward(tank, tx, tz, 0.55, 4.5);
    }
    tank.mesh.position.set(tank.x, 0, tank.z);
    tank.mesh.rotation.y = tank.yaw;

    if (tank.fireCooldown <= 0 && p.smokeConcealTimer <= 0) {
      tank.fireCooldown = 140;
      GTA7.spawnBullet(
        tank.x + Math.sin(tank.yaw) * 7.5,
        2.9,
        tank.z + Math.cos(tank.yaw) * 7.5,
        tank.yaw,
        4.4,
        45,
        'cop',
        true
      );
    }
  }
};

GTA7.updateGrenadesAndSmoke = function () {
  const S = GTA7.State;
  const p = S.player;

  for (let i = S.grenades.length - 1; i >= 0; i--) {
    const g = S.grenades[i];
    g.fuse--;
    g.vy -= 0.025;
    g.x += g.vx;
    g.y += g.vy;
    g.z += g.vz;

    if (g.y <= 0.35) {
      g.y = 0.35;
      g.vy *= -0.45;
      g.vx *= 0.78;
      g.vz *= 0.78;
    }
    g.mesh.position.set(g.x, g.y, g.z);

    if (g.fuse <= 0) {
      if (g.type === 'frag') {
        GTA7.triggerExplosion(g.x, g.z, 24, 150);
      } else if (g.type === 'flash') {
        const flashSphere = new THREE.Mesh(
          new THREE.SphereGeometry(14, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
        );
        flashSphere.position.set(g.x, 2, g.z);
        S.scene.add(flashSphere);
        setTimeout(() => S.scene.remove(flashSphere), 180);

        for (const cop of S.cops) {
          if (Math.hypot(cop.x - g.x, cop.z - g.z) < 32) cop.stunTimer = 300;
        }
        for (const ped of S.pedestrians) {
          if (Math.hypot(ped.x - g.x, ped.z - g.z) < 32) ped.stunTimer = 300;
        }
      } else if (g.type === 'smoke') {
        const cloud = new THREE.Mesh(
          new THREE.SphereGeometry(12, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.68, roughness: 0.9 })
        );
        cloud.position.set(g.x, 4.5, g.z);
        S.scene.add(cloud);
        S.smokeClouds.push({ x: g.x, z: g.z, life: 600, mesh: cloud });
      }

      S.scene.remove(g.mesh);
      S.grenades.splice(i, 1);
    }
  }

  for (let i = S.smokeClouds.length - 1; i >= 0; i--) {
    const sc = S.smokeClouds[i];
    sc.life--;
    if (Math.hypot(p.x - sc.x, p.z - sc.z) < 16) {
      p.smokeConcealTimer = 30;
    }
    if (sc.life <= 0) {
      S.scene.remove(sc.mesh);
      S.smokeClouds.splice(i, 1);
    }
  }
};

GTA7.updatePoliceCruiserAI = function (copCar) {
  const S = GTA7.State;
  const p = S.player;
  if (copCar === p.inVehicle || copCar.aiState === 'player_driven' || copCar.exploded) {
    return;
  }

  if (copCar.isPrisonCruiser) {
    if (copCar.stolenByPlayer) return;
    if (copCar.mesh) {
      copCar.mesh.position.set(copCar.x, copCar.y || 0, copCar.z);
      copCar.mesh.rotation.y = copCar.yaw || 0;
    }
    return;
  }

  const officersList = Array.isArray(copCar.officers) ? copCar.officers : [];
  const livingOfficers = officersList.filter(
    (o) =>
      o &&
      o.state !== 'faded' &&
      o.state !== 'dead' &&
      o.state !== 'injured' &&
      !o.isDowned &&
      (o.health === undefined || o.health > 0)
  );
  const combatOfficers = livingOfficers.filter((o) => o.state === 'combat');
  const readyInCarOfficers = livingOfficers.filter((o) => o.state === 'in_car');

  // When all officers on a cruiser are dead/faded or abandoned, keep the car parked and visible
  if (livingOfficers.length === 0 || copCar.abandoned || copCar.wasDrivenByPlayer) {
    copCar.abandoned = true;
    copCar.sirenOn = false;
    copCar.speed = 0;
    copCar.aiState = 'parked';
    if (copCar.mesh && !copCar.exploded && !copCar.wreckFaded) {
      copCar.mesh.visible = true;
      copCar.mesh.position.set(copCar.x, copCar.y || 0, copCar.z);
      copCar.mesh.rotation.y = copCar.yaw || 0;
    }
    return;
  }

  const tx = p.inVehicle ? p.inVehicle.x : p.x;
  const tz = p.inVehicle ? p.inVehicle.z : p.z;
  const dx = tx - copCar.x;
  const dz = tz - copCar.z;
  const dist = Math.hypot(dx, dz);

  const playerInBuilding = GTA7.isPlayerInsideBuilding(p);
  const chaseRange = playerInBuilding ? 180 : 145;

  if (
    p.wantedLevel > 0 &&
    p.smokeConcealTimer <= 0 &&
    dist <= chaseRange &&
    (combatOfficers.length > 0 || readyInCarOfficers.length > 0)
  ) {
    copCar.sirenOn = true;

    const playerOnFoot = !p.inVehicle;
    const playerStoppedInCar = p.inVehicle && Math.abs(p.inVehicle.speed) < 0.25 && p.inVehicle.y < 3;
    const engageDist = playerInBuilding ? 34 : playerOnFoot ? 46 : 28;
    const shouldDeploy =
      (playerInBuilding && dist < 44) ||
      (playerOnFoot && dist < 52) ||
      (playerStoppedInCar && dist < 34);

    if (shouldDeploy) {
      copCar.speed = 0;
      copCar.doorsOpen = true;

      livingOfficers.forEach((off, idx) => {
        off.role = playerInBuilding ? (idx === 0 ? 'guard' : 'breach') : 'pursuit';
        if (off.role === 'guard') {
          off.guardPos = {
            x: copCar.x + Math.cos(copCar.yaw) * 4.5,
            z: copCar.z - Math.sin(copCar.yaw) * 4.5
          };
        } else {
          off.guardPos = null;
        }
        if (off.state === 'in_car') {
          off.state = 'combat';
          off.mesh.visible = true;
          const sideX = Math.cos(copCar.yaw) * (off.side * 3.1);
          const sideZ = -Math.sin(copCar.yaw) * (off.side * 3.1);
          off.x = copCar.x + sideX;
          off.z = copCar.z + sideZ;
          GTA7.resolvePedWallStuck(off, 1.45);
        }
      });
    } else {
      const keepDeployedForBuilding = playerInBuilding && combatOfficers.length > 0;
      if (combatOfficers.length > 0 && !keepDeployedForBuilding && !playerOnFoot && !playerStoppedInCar) {
        let allBoarded = true;
        for (const off of combatOfficers) {
          if (off.stunTimer > 0 || off.state !== 'combat') continue;
          off.role = 'pursuit';
          off.guardPos = null;
          const dToCar = Math.hypot(copCar.x - off.x, copCar.z - off.z);
          if (dToCar > 4.5) {
            allBoarded = false;
            off.yaw = Math.atan2(copCar.x - off.x, copCar.z - off.z);
            const bx = off.x + Math.sin(off.yaw) * 0.35;
            const bz = off.z + Math.cos(off.yaw) * 0.35;
            if (GTA7.canPedMoveTo(bx, bz, 1.35)) {
              off.x = bx;
              off.z = bz;
            } else {
              GTA7.resolvePedWallStuck(off, 1.35);
            }
          } else {
            off.state = 'in_car';
            off.mesh.visible = false;
          }
        }
        if (!allBoarded) return;
      }

      if (combatOfficers.length === 0) {
        copCar.doorsOpen = false;
        if (dist > engageDist - 4) {
          const chaseSpeed = 1.2 + p.wantedLevel * 0.1;
          GTA7.steerEmergencyToward(copCar, tx, tz, chaseSpeed, 3.2);
        } else {
          copCar.yaw = Math.atan2(dx, dz);
        }
      }
    }

    copCar.mesh.position.set(copCar.x, 0, copCar.z);
    copCar.mesh.rotation.y = copCar.yaw;
  } else {
    copCar.sirenOn = false;

    if (combatOfficers.length > 0) {
      copCar.doorsOpen = true;
      copCar.speed = 0;
      let allBoarded = true;
      for (const off of combatOfficers) {
        if (off.stunTimer > 0 || off.state !== 'combat') continue;
        off.role = 'pursuit';
        off.guardPos = null;
        const dToCar = Math.hypot(copCar.x - off.x, copCar.z - off.z);
        if (dToCar > 4.5) {
          allBoarded = false;
          off.yaw = Math.atan2(copCar.x - off.x, copCar.z - off.z);
          const bx = off.x + Math.sin(off.yaw) * 0.35;
          const bz = off.z + Math.cos(off.yaw) * 0.35;
          if (GTA7.canPedMoveTo(bx, bz, 1.35)) {
            off.x = bx;
            off.z = bz;
          } else {
            GTA7.resolvePedWallStuck(off, 1.35);
          }
          off.walkCycle += 0.22;
          off.mesh.position.set(off.x, 0, off.z);
          off.mesh.rotation.y = off.yaw;
        } else {
          off.state = 'in_car';
          off.mesh.visible = false;
        }
      }
      if (!allBoarded) return;
    }

    copCar.doorsOpen = false;
    // Do NOT teleport/snap an empty or deployed cruiser back onto a road
    if (copCar.abandoned || combatOfficers.length > 0 || readyInCarOfficers.length === 0) {
      copCar.speed = 0;
      copCar.aiState = 'parked';
      if (copCar.mesh && !copCar.exploded && !copCar.wreckFaded) {
        copCar.mesh.visible = true;
        copCar.mesh.position.set(copCar.x, copCar.y || 0, copCar.z);
        copCar.mesh.rotation.y = copCar.yaw || 0;
      }
      return;
    }
    GTA7.updateTrafficAI(copCar);
  }
};

GTA7.updateTacticalCops = function () {
  const S = GTA7.State;
  const p = S.player;
  const playerInBuilding = GTA7.isPlayerInsideBuilding(p);

  for (const off of S.cops) {
    if (!off || off.state === 'in_car') continue;

    if (off.state === 'faded') {
      off.fireCooldown = 999999;
      if (off.mesh) off.mesh.visible = false;
      continue;
    }

    if (off.state === 'dead' || off.state === 'injured' || (off.health !== undefined && off.health <= 0)) {
      off.state = 'dead';
      off.isDowned = false;
      off.speed = 0;
      off.vx = 0;
      off.vz = 0;
      off.walkCycle = 0;
      off.stunTimer = 0;
      off.fireCooldown = 999999;
      off.recoverTimer = null;
      if (off.mesh) {
        off.mesh.visible = true;
        off.mesh.rotation.set(0, off.yaw || 0, Math.PI / 2);
        off.mesh.position.set(off.x, 0.55, off.z);
        const rig = off.mesh.userData && off.mesh.userData.rig;
        if (rig) {
          if (rig.leftLeg) rig.leftLeg.rotation.x = 0;
          if (rig.rightLeg) rig.rightLeg.rotation.x = 0;
          if (rig.leftArm) rig.leftArm.rotation.x = 0;
          if (rig.rightArm) rig.rightArm.rotation.x = 0;
        }
      }
      GTA7.applyFadeOut(off);
      continue;
    }

    if (off.stunTimer > 0) {
      off.stunTimer--;
      off.speed = 0;
      off.vx = 0;
      off.vz = 0;
      off.fireCooldown = 999999;
      if (off.mesh) {
        off.mesh.visible = true;
        off.mesh.position.set(off.x, 0.55, off.z);
        off.mesh.rotation.set(0, off.yaw || 0, Math.PI / 2);
      }
      continue;
    }

    off.mesh.visible = true;
    off.mesh.rotation.z = 0;

    GTA7.resolvePedWallStuck(off, 1.45);

    const tx = p.inVehicle ? p.inVehicle.x : p.x;
    const tz = p.inVehicle ? p.inVehicle.z : p.z;
    const dx = tx - off.x;
    const dz = tz - off.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 165 && off.cruiser && off.cruiser.aiState === 'player_driven') {
      off.state = 'faded';
      off.mesh.visible = false;
      continue;
    }

    if (p.wantedLevel > 0) {
      if (playerInBuilding && off.role === 'guard' && off.guardPos) {
        const gdx = off.guardPos.x - off.x;
        const gdz = off.guardPos.z - off.z;
        const gDist = Math.hypot(gdx, gdz);
        off.yaw = Math.atan2(dx, dz);
        if (gDist > 2.2) {
          const gAng = Math.atan2(gdx, gdz);
          const nx = off.x + Math.sin(gAng) * 0.16;
          const nz = off.z + Math.cos(gAng) * 0.16;
          if (GTA7.canPedMoveTo(nx, nz, 1.45)) {
            off.x = nx;
            off.z = nz;
          }
          off.walkCycle += 0.2;
        } else {
          off.walkCycle = 0;
        }
      } else {
        off.yaw = Math.atan2(dx, dz);
        const shouldAdvance = (playerInBuilding || p.wantedLevel >= 2) && dist > 16 && p.smokeConcealTimer <= 0;
        if (shouldAdvance) {
          const nx = off.x + Math.sin(off.yaw) * (playerInBuilding ? 0.2 : 0.16);
          const nz = off.z + Math.cos(off.yaw) * (playerInBuilding ? 0.2 : 0.16);
          const hitsPlayer = !p.inVehicle && Math.hypot(nx - p.x, nz - p.z) < 2.2;
          if (!hitsPlayer && GTA7.canPedMoveTo(nx, nz, 1.45)) {
            off.x = nx;
            off.z = nz;
          }
          off.walkCycle += 0.22;
        } else {
          off.walkCycle = 0;
        }
      }
    }

    off.mesh.position.set(off.x, 0, off.z);
    off.mesh.rotation.y = off.yaw;

    const rig = off.mesh.userData.rig;
    if (rig) {
      const swing = Math.sin(off.walkCycle) * 0.45;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      if (p.wantedLevel > 0) {
        rig.rightArm.rotation.x = -1.45;
        rig.leftArm.rotation.x = 0;
      } else {
        rig.rightArm.rotation.x = -swing * 0.7;
        rig.leftArm.rotation.x = swing * 0.7;
      }
    }

    if (p.wantedLevel > 0 && !p.activeModal && p.smokeConcealTimer <= 0 && dist < 95) {
      off.fireCooldown--;
      if (off.fireCooldown <= 0) {
        off.fireCooldown = Math.max(24, 65 - p.wantedLevel * 8);
        const spread = (Math.random() - 0.5) * 0.12;
        GTA7.spawnBullet(
          off.x + Math.sin(off.yaw) * 1.4,
          3.1,
          off.z + Math.cos(off.yaw) * 1.4,
          off.yaw + spread,
          3.8,
          7,
          'cop',
          false
        );
      }
    }
  }
};

// Delegated to updateAmbulances() in game-loop.js so ambulances stay focused on pedestrians
GTA7.updateAmbulanceAI = function () {};

GTA7.updateBullets = function () {
  const S = GTA7.State;
  const p = S.player;

  for (let i = S.bullets.length - 1; i >= 0; i--) {
    const b = S.bullets[i];
    b.life--;

    const stepX = typeof b.vx === 'number' ? b.vx : Math.sin(b.yaw) * b.speed;
    const stepY = typeof b.vy === 'number' ? b.vy : 0;
    const stepZ = typeof b.vz === 'number' ? b.vz : Math.cos(b.yaw) * b.speed;

    b.x += stepX;
    b.y += stepY;
    b.z += stepZ;
    b.mesh.position.set(b.x, b.y, b.z);

    let hit = b.y <= 0.1 || GTA7.collidesWithWorld(b.x, b.z, 0.3, true, b.y, 0.4);

    if (!hit && b.owner === 'player') {
      for (const v of S.vehicles) {
        if (p.inVehicle === v || v.exploded) continue;

        const isCraft = v.type === 'plane' || v.type === 'jet' || v.type === 'helicopter';
        const vRadius =
          v.type === 'plane'
            ? 14
            : v.type === 'jet' || v.type === 'tram'
            ? 8.5
            : v.type === 'helicopter'
            ? 7.5
            : v.type === 'bus' || v.type === 'tank'
            ? 6.0
            : 4.5;

        const baseY = v.y || 0;
        const vHeight = isCraft ? 9.5 : v.type === 'tank' ? 4.5 : 4.2;

        if (
          Math.hypot(v.x - b.x, v.z - b.z) < vRadius &&
          b.y >= baseY - 0.5 &&
          b.y <= baseY + vHeight
        ) {
          hit = true;
          GTA7.damageVehicle(v, b.damage);
          if ((v.type === 'police' || v.type === 'tank') && p.wantedLevel < 5) {
            p.wantedLevel = Math.min(5, p.wantedLevel + 1);
          }
          break;
        }
      }

      if (!hit) {
        for (const cop of S.cops) {
          if (cop.state !== 'combat') continue;
          if (Math.hypot(cop.x - b.x, cop.z - b.z) < 1.7 && Math.abs(b.y - 2.6) < 3.0) {
            cop.health -= b.damage;
            hit = true;
            if (cop.health <= 0) {
              killCopCleanly(cop, 1);
            }
            break;
          }
        }
      }

      if (!hit) {
        for (const ped of S.pedestrians) {
          if (ped.state !== 'walking' && ped.state !== 'jacked') continue;
          if (Math.hypot(ped.x - b.x, ped.z - b.z) < 1.6 && Math.abs(b.y - 2.6) < 3.0) {
            ped.health -= b.damage;
            hit = true;
            if (ped.health <= 0) {
              if (typeof GTA7.knockDownPedestrian === 'function') {
                GTA7.knockDownPedestrian(ped, ped.yaw || 0, true, b.x, b.z);
              } else {
                ped.state = 'injured';
                ped.speed = 0;
                ped.vx = 0;
                ped.vz = 0;
                ped.deathTimer = 1080;
                ped.recoverTimer = null;
                GTA7.safeReportCrimeAt(ped.x, ped.z);
              }
            }
            break;
          }
        }
      }

      if (!hit && typeof GTA7.getCheeringCrowdTargets === 'function' && typeof GTA7.damageCheeringCrowdAt === 'function') {
        const crowdTargets = GTA7.getCheeringCrowdTargets();
        for (const c of crowdTargets) {
          const cx = c.baseX ?? (c.mesh && c.mesh.position.x);
          const cz = c.baseZ ?? (c.mesh && c.mesh.position.z);
          const rad = c.radius || 1.4;
          if (typeof cx === 'number' && typeof cz === 'number') {
            if (Math.hypot(cx - b.x, cz - b.z) < rad + 0.5 && Math.abs(b.y - 2.6) < 3.0) {
              hit = true;
              const idx = getCrowdTargetIndex(c);
              if (idx !== -1) {
                GTA7.damageCheeringCrowdAt(idx, b.damage, 'gun');
              }
              break;
            }
          }
        }
      }
    } else if (!hit && b.owner === 'cop') {
      const hitRadius = p.inVehicle ? 3.5 : 1.5;
      if (Math.hypot(p.x - b.x, p.z - b.z) < hitRadius && Math.abs(b.y - (p.y + 2.5)) < 3.2 && !p.activeModal) {
        hit = true;
        let dmg = p.inVehicle ? b.damage * 0.45 : b.damage;
        if (p.armor > 0) {
          const absorbed = Math.min(p.armor, dmg);
          p.armor -= absorbed;
          dmg -= absorbed;
        }
        p.health = Math.max(0, p.health - dmg);
      }
    }

    if (hit || b.life <= 0) {
      if (hit && b.explosive) {
        GTA7.triggerExplosion(b.x, b.z, 22, b.damage);
      }
      S.scene.remove(b.mesh);
      S.bullets.splice(i, 1);
    }
  }
};

GTA7.followRouteAI = function (veh, route, cruiseSpeed) {
  if (veh.stopTimer > 0) {
    veh.stopTimer--;
    veh.speed = 0;
    return;
  }

  const target = route[veh.waypointIdx];
  const dx = target.x - veh.x;
  const dz = target.z - veh.z;
  const dist = Math.hypot(dx, dz);

  if (dist < 4.5) {
    veh.x = target.x;
    veh.z = target.z;
    veh.waypointIdx = (veh.waypointIdx + 1) % route.length;
    veh.stopTimer = 50;
    veh.blockedFrames = 0;
    return;
  }

  veh.yaw = Math.atan2(dx, dz);
  const nx = veh.x + Math.sin(veh.yaw) * cruiseSpeed;
  const nz = veh.z + Math.cos(veh.yaw) * cruiseSpeed;

  if (GTA7.canAiVehicleMoveTo(veh, nx, nz, 3.8)) {
    veh.speed = cruiseSpeed;
    veh.x = nx;
    veh.z = nz;
    veh.blockedFrames = 0;
  } else {
    veh.blockedFrames = (veh.blockedFrames || 0) + 1;

    if (veh.blockedFrames > 24) {
      const creepSpeed = cruiseSpeed * 0.55;
      const cx = veh.x + Math.sin(veh.yaw) * creepSpeed;
      const cz = veh.z + Math.cos(veh.yaw) * creepSpeed;
      const perpX = Math.cos(veh.yaw) * 0.35;
      const perpZ = -Math.sin(veh.yaw) * 0.35;

      if (GTA7.canAiVehicleMoveTo(veh, cx + perpX, cz + perpZ, 3.2)) {
        veh.x = cx + perpX;
        veh.z = cz + perpZ;
        veh.speed = creepSpeed;
      } else if (GTA7.canAiVehicleMoveTo(veh, cx - perpX, cz - perpZ, 3.2)) {
        veh.x = cx - perpX;
        veh.z = cz - perpZ;
        veh.speed = creepSpeed;
      } else if (GTA7.canAiVehicleMoveTo(veh, cx, cz, 3.2)) {
        veh.x = cx;
        veh.z = cz;
        veh.speed = creepSpeed;
      } else {
        veh.speed = 0;
      }

      if (veh.blockedFrames > 140) {
        veh.blockedFrames = 0;
        veh.waypointIdx = (veh.waypointIdx + 1) % route.length;
      }
    } else {
      veh.speed = 0;
    }
  }

  veh.mesh.position.set(veh.x, veh.y, veh.z);
  veh.mesh.rotation.y = veh.yaw;
};

GTA7.getLocalRoadAxes = function (x, z) {
  const allAxes = GTA7.ROAD_AXES || [-300, -100, 100, 300];
  if (x <= -3420 && GTA7.Block3) {
    return {
      xAxes: GTA7.Block3.roadX || [-5400, -4600, -3800],
      zAxes: GTA7.Block3.roadZ || [-1600, -400, 800, 1800]
    };
  }
  if (x <= -380 && GTA7.Block2) {
    return {
      xAxes: GTA7.Block2.roadX || [-3200, -2600, -2000, -1400, -800],
      zAxes: GTA7.Block2.roadZ || [-1200, -600, 0, 600, 1200]
    };
  }
  return { xAxes: allAxes, zAxes: allAxes };
};

GTA7.snapToRoadLane = function (car) {
  const { xAxes, zAxes } = GTA7.getLocalRoadAxes(car.x, car.z);
  const lane = GTA7.LANE_OFFSET;
  const minX = Math.min(...xAxes) - 5;
  const maxX = Math.max(...xAxes) + 5;
  const minZ = Math.min(...zAxes) - 5;
  const maxZ = Math.max(...zAxes) + 5;

  let nearestX = xAxes[0];
  let distX = Infinity;
  for (const ax of xAxes) {
    const d = Math.abs(car.x - ax);
    if (d < distX) {
      distX = d;
      nearestX = ax;
    }
  }

  let nearestZ = zAxes[0];
  let distZ = Infinity;
  for (const az of zAxes) {
    const d = Math.abs(car.z - az);
    if (d < distZ) {
      distZ = d;
      nearestZ = az;
    }
  }

  if (Math.min(distX, distZ) > 22) {
    car.speed = 0;
    return;
  }

  if (distX <= distZ) {
    const dirZ = Math.cos(car.yaw) >= 0 ? 1 : -1;
    car.yaw = dirZ > 0 ? 0 : Math.PI;
    car.x = nearestX + (dirZ > 0 ? -lane : lane);
    car.z = Math.max(minZ, Math.min(maxZ, car.z));
  } else {
    const dirX = Math.sin(car.yaw) >= 0 ? 1 : -1;
    car.yaw = dirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    car.z = nearestZ + (dirX > 0 ? lane : -lane);
    car.x = Math.max(minX, Math.min(maxX, car.x));
  }
};

GTA7.updateTrafficAI = function (car) {
  const { xAxes, zAxes } = GTA7.getLocalRoadAxes(car.x, car.z);
  const lane = GTA7.LANE_OFFSET;
  const minX = Math.min(...xAxes);
  const maxX = Math.max(...xAxes);
  const minZ = Math.min(...zAxes);
  const maxZ = Math.max(...zAxes);
  car.speed = 0.55;

  const onXRoad = xAxes.some((ax) => Math.abs(car.x - ax) <= 14);
  const onZRoad = zAxes.some((az) => Math.abs(car.z - az) <= 14);
  if (!onXRoad && !onZRoad) {
    GTA7.snapToRoadLane(car);
  }

  const movingAlongX = Math.abs(Math.sin(car.yaw)) > Math.abs(Math.cos(car.yaw));

  if (movingAlongX) {
    const dirX = Math.sin(car.yaw) >= 0 ? 1 : -1;
    car.yaw = dirX > 0 ? Math.PI / 2 : -Math.PI / 2;

    let roadZ = zAxes[0];
    let bestD = Infinity;
    for (const az of zAxes) {
      const d = Math.abs(car.z - az);
      if (d < bestD) {
        bestD = d;
        roadZ = az;
      }
    }
    const targetZ = roadZ + (dirX > 0 ? lane : -lane);
    car.z += (targetZ - car.z) * 0.25;

    const nx = car.x + dirX * car.speed;

    for (const ix of xAxes) {
      if (Math.abs(car.x - ix) > 1.2 && Math.abs(nx - ix) <= 1.2) {
        const atEdge = (dirX > 0 && ix >= maxX) || (dirX < 0 && ix <= minX);
        if (atEdge || Math.random() < 0.35) {
          const validDirs = [];
          if (roadZ < maxZ) validDirs.push(0);
          if (roadZ > minZ) validDirs.push(Math.PI);
          if (!atEdge) validDirs.push(car.yaw);
          const nextYaw = validDirs[Math.floor(Math.random() * validDirs.length)];
          if (nextYaw !== car.yaw) {
            car.yaw = nextYaw;
            const newDirZ = Math.cos(car.yaw) >= 0 ? 1 : -1;
            car.x = ix + (newDirZ > 0 ? -lane : lane);
            car.mesh.position.set(car.x, 0, car.z);
            car.mesh.rotation.y = car.yaw;
            return;
          }
        }
      }
    }

    if (nx > maxX + 7 || nx < minX - 7 || !GTA7.canAiVehicleMoveTo(car, nx, car.z, 3.3)) {
      car.yaw = -car.yaw;
      car.z = roadZ + (-dirX > 0 ? lane : -lane);
    } else {
      car.x = nx;
    }
  } else {
    const dirZ = Math.cos(car.yaw) >= 0 ? 1 : -1;
    car.yaw = dirZ > 0 ? 0 : Math.PI;

    let roadX = xAxes[0];
    let bestD = Infinity;
    for (const ax of xAxes) {
      const d = Math.abs(car.x - ax);
      if (d < bestD) {
        bestD = d;
        roadX = ax;
      }
    }
    const targetX = roadX + (dirZ > 0 ? -lane : lane);
    car.x += (targetX - car.x) * 0.25;

    const nz = car.z + dirZ * car.speed;

    for (const iz of zAxes) {
      if (Math.abs(car.z - iz) > 1.2 && Math.abs(nz - iz) <= 1.2) {
        const atEdge = (dirZ > 0 && iz >= maxZ) || (dirZ < 0 && iz <= minZ);
        if (atEdge || Math.random() < 0.35) {
          const validDirs = [];
          if (roadX < maxX) validDirs.push(Math.PI / 2);
          if (roadX > minX) validDirs.push(-Math.PI / 2);
          if (!atEdge) validDirs.push(car.yaw);
          const nextYaw = validDirs[Math.floor(Math.random() * validDirs.length)];
          if (nextYaw !== car.yaw) {
            car.yaw = nextYaw;
            const newDirX = Math.sin(car.yaw) >= 0 ? 1 : -1;
            car.z = iz + (newDirX > 0 ? -lane : lane);
            car.mesh.position.set(car.x, 0, car.z);
            car.mesh.rotation.y = car.yaw;
            return;
          }
        }
      }
    }

    if (nz > maxZ + 7 || nz < minZ - 7 || !GTA7.canAiVehicleMoveTo(car, car.x, nz, 3.3)) {
      car.yaw = car.yaw === 0 ? Math.PI : 0;
      car.x = roadX + (-dirZ > 0 ? -lane : lane);
    } else {
      car.z = nz;
    }
  }

  car.mesh.position.set(car.x, 0, car.z);
  car.mesh.rotation.y = car.yaw;
};
