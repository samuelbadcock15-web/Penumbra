window.GTA7 = window.GTA7 || {};

GTA7.updateStreetLife = function () {
  const S = GTA7.State;
  const p = S.player;
  S.sirenTick++;

  // 1. Update 3D Pedestrians
  for (const ped of S.pedestrians) {
    if (ped.state === 'injured') {
      ped.mesh.rotation.z = Math.PI / 2;
      ped.mesh.position.y = 0.5;
      continue;
    }

    ped.mesh.rotation.z = 0;
    ped.mesh.position.y = 0;

    ped.turnTimer--;
    if (ped.turnTimer <= 0) {
      ped.yaw += (Math.random() - 0.5) * 2.4;
      ped.turnTimer = 80 + Math.floor(Math.random() * 140);
    }

    const nx = ped.x + Math.sin(ped.yaw) * ped.speed;
    const nz = ped.z + Math.cos(ped.yaw) * ped.speed;

    if (!GTA7.collidesWithWorld(nx, nz, 1.5)) {
      ped.x = nx;
      ped.z = nz;
    } else {
      ped.yaw += Math.PI * 0.7;
    }

    ped.mesh.position.set(ped.x, 0, ped.z);
    ped.mesh.rotation.y = ped.yaw;

    // Hit detection if player drives fast on the ground
    if (p.inVehicle && Math.abs(p.inVehicle.speed) > 0.65 && p.inVehicle.y < 3) {
      const dist = Math.hypot(ped.x - p.inVehicle.x, ped.z - p.inVehicle.z);
      if (dist < 4.5) {
        ped.state = 'injured';
        p.wantedLevel = Math.min(5, p.wantedLevel + 1);
      }
    }
  }

  // 2. Update All AI Vehicles & Flashing 3D Lightbars
  for (const v of S.vehicles) {
    // Animate 3D Siren Lightbars
    if (v.mesh.userData.sirenRed) {
      const flash = Math.floor(S.sirenTick / 7) % 2 === 0;
      v.mesh.userData.sirenRed.material.color.setHex(v.sirenOn && flash ? 0xff1111 : 0x450a0a);
      v.mesh.userData.sirenBlue.material.color.setHex(v.sirenOn && !flash ? 0x2288ff : 0x172554);
    }

    if (v === p.inVehicle) continue;

    if (v.type === 'tram') {
      GTA7.followRouteAI(v, S.tramTrack, 0.85);
    } else if (v.type === 'bus') {
      GTA7.followRouteAI(v, S.busRoute, 0.72);
    } else if (v.type === 'police') {
      GTA7.updatePoliceAI(v);
    } else if (v.type === 'ambulance') {
      GTA7.updateAmbulanceAI(v);
    } else if (v.type === 'sedan') {
      GTA7.updateTrafficAI(v);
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

  if (dist < 3.5) {
    veh.x = target.x;
    veh.z = target.z;
    veh.waypointIdx = (veh.waypointIdx + 1) % route.length;
    veh.stopTimer = 110; // Pause at station/bus stop
    return;
  }

  veh.yaw = Math.atan2(dx, dz);
  veh.speed = cruiseSpeed;
  veh.x += Math.sin(veh.yaw) * veh.speed;
  veh.z += Math.cos(veh.yaw) * veh.speed;

  veh.mesh.position.set(veh.x, veh.y, veh.z);
  veh.mesh.rotation.y = veh.yaw;
};

GTA7.updatePoliceAI = function (cop) {
  const S = GTA7.State;
  const p = S.player;
  const tx = p.inVehicle ? p.inVehicle.x : p.x;
  const tz = p.inVehicle ? p.inVehicle.z : p.z;

  if (p.wantedLevel > 0 && !p.insideHouse) {
    cop.sirenOn = true;
    const dx = tx - cop.x;
    const dz = tz - cop.z;
    const dist = Math.hypot(dx, dz);
    cop.yaw = Math.atan2(dx, dz);

    if (dist > 11) {
      cop.speed = 1.15 + p.wantedLevel * 0.1;
      const nx = cop.x + Math.sin(cop.yaw) * cop.speed;
      const nz = cop.z + Math.cos(cop.yaw) * cop.speed;
      if (!GTA7.collidesWithWorld(nx, nz, 3.2)) {
        cop.x = nx;
        cop.z = nz;
      }
    } else if (S.sirenTick % 45 === 0) {
      p.health = Math.max(0, p.health - 5);
    }

    cop.mesh.position.set(cop.x, 0, cop.z);
    cop.mesh.rotation.y = cop.yaw;
  } else {
    cop.sirenOn = false;
    GTA7.updateTrafficAI(cop);
  }
};

GTA7.updateAmbulanceAI = function (amb) {
  const S = GTA7.State;

  if (!amb.targetPed || amb.targetPed.state !== 'injured') {
    amb.targetPed = S.pedestrians.find((ped) => ped.state === 'injured') || null;
  }

  if (amb.targetPed) {
    amb.sirenOn = true;
    const dx = amb.targetPed.x - amb.x;
    const dz = amb.targetPed.z - amb.z;
    const dist = Math.hypot(dx, dz);
    amb.yaw = Math.atan2(dx, dz);

    if (dist > 8) {
      amb.speed = 1.25;
      const nx = amb.x + Math.sin(amb.yaw) * amb.speed;
      const nz = amb.z + Math.cos(amb.yaw) * amb.speed;
      if (!GTA7.collidesWithWorld(nx, nz, 3.5)) {
        amb.x = nx;
        amb.z = nz;
      }
    } else {
      // Paramedics revive citizen
      amb.targetPed.state = 'walking';
      amb.targetPed = null;
      amb.sirenOn = false;
    }

    amb.mesh.position.set(amb.x, 0, amb.z);
    amb.mesh.rotation.y = amb.yaw;
  } else {
    amb.sirenOn = false;
  }
};

GTA7.updateTrafficAI = function (car) {
  car.speed = 0.55;
  const nx = car.x + Math.sin(car.yaw) * car.speed;
  const nz = car.z + Math.cos(car.yaw) * car.speed;

  if (GTA7.collidesWithWorld(nx, nz, 3.5) || Math.abs(nx) > 320 || Math.abs(nz) > 320) {
    car.yaw += Math.PI / 2;
  } else {
    car.x = nx;
    car.z = nz;
  }

  car.mesh.position.set(car.x, 0, car.z);
  car.mesh.rotation.y = car.yaw;
};
