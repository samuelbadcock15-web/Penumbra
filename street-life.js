window.GTA7 = window.GTA7 || {};

GTA7.updateStreetLife = function () {
  const S = GTA7.State;
  const p = S.player;
  S.sirenTick++;

  // Update Pedestrians
  for (const ped of S.pedestrians) {
    if (ped.state === 'injured') continue;

    ped.turnTimer--;
    if (ped.turnTimer <= 0) {
      ped.angle += (Math.random() - 0.5) * 2.2;
      ped.turnTimer = 80 + Math.floor(Math.random() * 140);
    }

    const nx = ped.x + Math.cos(ped.angle) * ped.speed;
    const ny = ped.y + Math.sin(ped.angle) * ped.speed;

    if (!GTA7.collidesWithBuilding(nx, ny, 10)) {
      ped.x = nx;
      ped.y = ny;
    } else {
      ped.angle += Math.PI * 0.75;
    }

    // Check if struck by player's fast-moving vehicle
    if (p.inVehicle && Math.abs(p.inVehicle.speed) > 3.2 && p.inVehicle.altitude < 10) {
      const dist = Math.hypot(ped.x - p.inVehicle.x, ped.y - p.inVehicle.y);
      if (dist < (p.inVehicle.length * 0.5) + 10) {
        ped.state = 'injured';
        p.wantedLevel = Math.min(5, p.wantedLevel + 1);
      }
    }
  }

  // Update AI Vehicles (Tram, Police, Ambulance, Traffic)
  for (const v of S.vehicles) {
    if (v === p.inVehicle) continue;

    if (v.type === 'tram') {
      GTA7.updateTramAI(v);
    } else if (v.type === 'police') {
      GTA7.updatePoliceAI(v);
    } else if (v.type === 'ambulance') {
      GTA7.updateAmbulanceAI(v);
    } else if (v.type === 'sedan') {
      GTA7.updateCivilianTrafficAI(v);
    }
  }
};

GTA7.updateTramAI = function (tram) {
  const S = GTA7.State;

  if (tram.tramStopTimer > 0) {
    tram.tramStopTimer--;
    tram.speed = 0;
    return;
  }

  const target = S.tramTrack[tram.tramWaypointIndex];
  const dx = target.x - tram.x;
  const dy = target.y - tram.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 12) {
    tram.x = target.x;
    tram.y = target.y;
    tram.tramWaypointIndex = (tram.tramWaypointIndex + 1) % S.tramTrack.length;
    tram.tramStopTimer = 110; // Pause at corner/station transfer
    return;
  }

  tram.angle = Math.atan2(dy, dx);
  tram.speed = 3.6;
  tram.x += Math.cos(tram.angle) * tram.speed;
  tram.y += Math.sin(tram.angle) * tram.speed;

  // Slow/stop briefly at mid-avenue stations
  for (const st of S.tramStations) {
    const stDist = Math.hypot((st.x + st.w / 2) - tram.x, (st.y + st.h / 2) - tram.y);
    if (stDist < 14 && Math.random() < 0.08) {
      tram.tramStopTimer = 90;
    }
  }
};

GTA7.updatePoliceAI = function (cop) {
  const S = GTA7.State;
  const p = S.player;
  const targetX = p.inVehicle ? p.inVehicle.x : p.x;
  const targetY = p.inVehicle ? p.inVehicle.y : p.y;

  if (p.wantedLevel > 0) {
    cop.sirenOn = true;
    const dx = targetX - cop.x;
    const dy = targetY - cop.y;
    const dist = Math.hypot(dx, dy);
    const desiredAngle = Math.atan2(dy, dx);

    cop.angle = desiredAngle;
    if (dist > 55) {
      cop.speed = 5.4 + p.wantedLevel * 0.35;
      const nx = cop.x + Math.cos(cop.angle) * cop.speed;
      const ny = cop.y + Math.sin(cop.angle) * cop.speed;
      if (!GTA7.collidesWithBuilding(nx, ny, 20)) {
        cop.x = nx;
        cop.y = ny;
      }
    } else {
      // Arrest/Damage pressure when close
      if (S.sirenTick % 45 === 0) {
        p.health = Math.max(0, p.health - 4);
      }
    }
  } else {
    cop.sirenOn = false;
    GTA7.updateCivilianTrafficAI(cop);
  }
};

GTA7.updateAmbulanceAI = function (amb) {
  const S = GTA7.State;

  // Find an injured pedestrian if we don't have one
  if (!amb.targetPed || amb.targetPed.state !== 'injured') {
    amb.targetPed = S.pedestrians.find((ped) => ped.state === 'injured') || null;
  }

  if (amb.targetPed) {
    amb.sirenOn = true;
    const dx = amb.targetPed.x - amb.x;
    const dy = amb.targetPed.y - amb.y;
    const dist = Math.hypot(dx, dy);
    amb.angle = Math.atan2(dy, dx);

    if (dist > 36) {
      amb.speed = 5.5;
      const nx = amb.x + Math.cos(amb.angle) * amb.speed;
      const ny = amb.y + Math.sin(amb.angle) * amb.speed;
      if (!GTA7.collidesWithBuilding(nx, ny, 22)) {
        amb.x = nx;
        amb.y = ny;
      }
    } else {
      // Revive pedestrian!
      amb.targetPed.state = 'walking';
      amb.targetPed = null;
      amb.sirenOn = false;
    }
  } else {
    amb.sirenOn = false;
    amb.speed = 0;
  }
};

GTA7.updateCivilianTrafficAI = function (car) {
  car.speed = 2.4;
  const nx = car.x + Math.cos(car.angle) * car.speed;
  const ny = car.y + Math.sin(car.angle) * car.speed;

  if (GTA7.collidesWithBuilding(nx, ny, 22) || nx < 350 || nx > 2550 || ny < 350 || ny > 2550) {
    car.angle += Math.PI / 2;
  } else {
    car.x = nx;
    car.y = ny;
  }
};
