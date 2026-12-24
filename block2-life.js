window.GTA7 = window.GTA7 || {};

GTA7.updateBlock2Life = function () {
  const S = GTA7.State;
  const B2 = GTA7.Block2;
  if (!S || !B2 || !S.player) return;

  const p = S.player;

  // 0. Register 4-wall + doorway-cutout colliders for the SWAT mission tower once,
  //    and keep vehicles from driving through any of its 4 sides.
  if (!B2._towerShellColliders && GTA7.Models && typeof GTA7.Models.createMissionTowerShellColliders === 'function') {
    const towerObj =
      B2.missionTowerMesh ||
      B2.missionTower ||
      S.missionTowerMesh ||
      (GTA7.scene && typeof GTA7.scene.getObjectByName === 'function'
        ? GTA7.scene.getObjectByName('swat_mission_tower') || GTA7.scene.getObjectByName('missionTower')
        : null);

    if (towerObj) {
      const shell = GTA7.Models.createMissionTowerShellColliders(towerObj, {
        doorSide: B2.missionTowerDoorSide || 'east', // 'north' | 'south' | 'east' | 'west'
        doorWidth: B2.missionTowerDoorWidth || 12,
        wallThickness: 2.5,
        padding: 0.5
      });

      if (Array.isArray(shell) && shell.length > 0) {
        B2._towerShellColliders = shell;
        if (Array.isArray(S.colliders)) S.colliders.push(...shell);
        GTA7.worldColliders = (GTA7.worldColliders || []).concat(shell);
      }
    }
  }

  // Fallback vehicle push-out against all 4 tower walls (leaves the doorway opening clear)
  if (Array.isArray(B2._towerShellColliders) && B2._towerShellColliders.length > 0) {
    const vehiclesToCheck = [];
    if (p.inVehicle) vehiclesToCheck.push(p.inVehicle);
    for (const v of S.vehicles || []) {
      if (v && !v.exploded && v !== p.inVehicle) vehiclesToCheck.push(v);
    }

    for (const v of vehiclesToCheck) {
      const carHalfW = v.halfW || v.radius || 2.4;
      const carHalfD = v.halfD || v.radius || 3.8;
      let hit = false;

      for (const b of B2._towerShellColliders) {
        if (b.minY !== undefined && b.maxY !== undefined) {
          const vy = v.y || 0;
          if (vy > b.maxY || vy + 4 < b.minY) continue;
        }

        const dx = v.x - b.x;
        const dz = v.z - b.z;
        const overlapX = carHalfW + b.halfW - Math.abs(dx);
        const overlapZ = carHalfD + b.halfD - Math.abs(dz);

        if (overlapX > 0 && overlapZ > 0) {
          hit = true;
          if (overlapX < overlapZ) {
            v.x += dx >= 0 ? overlapX : -overlapX;
          } else {
            v.z += dz >= 0 ? overlapZ : -overlapZ;
          }
        }
      }

      if (hit) {
        v.speed = (v.speed || 0) * 0.25;
        if (v.mesh) v.mesh.position.set(v.x, v.y || 0, v.z);
      }
    }
  }

  // 1. Sync LSPD vs. NCPD jurisdiction wanted stars across the Golden Bay Bridge
  if (typeof B2.syncJurisdiction === 'function') {
    B2.syncJurisdiction(p);
  }

  // 2. Inject New Leonida County Radio Stations into GTA7.Audio once
  if (GTA7.Audio && Array.isArray(GTA7.Audio.stations) && !B2._radioRegistered) {
    const hasCountry = GTA7.Audio.stations.some((st) => st.id === 'ncpd_country');
    const hasGfunk = GTA7.Audio.stations.some((st) => st.id === 'gfunk');
    if (!hasCountry) {
      GTA7.Audio.stations.push({
        id: 'ncpd_country',
        name: '104.3 NEW LEONIDA OUTLAW & SCANNER',
        bpm: 108,
        style: 'synth'
      });
    }
    if (!hasGfunk) {
      GTA7.Audio.stations.push({
        id: 'gfunk',
        name: '96.1 WESTSIDE G-FUNK FM',
        bpm: 96,
        style: 'club'
      });
    }
    B2._radioRegistered = true;

    GTA7.Audio.djLines = GTA7.Audio.djLines || {};
    GTA7.Audio.djLines.ncpd_country = [
      "You're crossing the Golden Bay Bridge onto one-oh-four point three New Leonida Outlaw FM! Leave your Vice-Neo felony warrants at the county line, partner!",
      "Sheriff's Department reminder: NCPD deputies drive green-and-white interceptors and they do not appreciate high-speed donuts outside the Royal Mirage Casino!",
      "Fuel prices at Ron Oil just hit a record high—please refrain from crashing stolen supercars into the gas pumps!"
    ];
    GTA7.Audio.djLines.gfunk = [
      "Ninety-six point one Westside G-Funk, broadcasting live from Croft Hills down to Port Leonida Harbor!",
      "Shout out to everybody hitting the heavy bag at Iron Temple Gym and rolling out in lifted desert muscle cars!"
    ];
  }

  // Auto-tune to County Radio on first entry into Block 2 while driving
  const inBlock2 = typeof B2.BORDER_X === 'number' && p.x <= B2.BORDER_X;
  if (inBlock2 && !B2._enteredOnce) {
    B2._enteredOnce = true;
    const audio = GTA7.Audio;
    const recapActive =
      audio &&
      typeof audio.isFourYearsLaterActive === 'function' &&
      audio.isFourYearsLaterActive() &&
      !audio._playedFourYearsEntryRecap;

    if (p.inVehicle && audio && Array.isArray(audio.stations) && !recapActive) {
      const idx = audio.stations.findIndex((st) => st.id === 'ncpd_country');
      if (idx !== -1 && !(window.speechSynthesis && window.speechSynthesis.speaking)) {
        audio.stationIdx = idx;
        if (typeof audio.updateRadioHud === 'function') audio.updateRadioHud();
        if (typeof audio.speakRadioSegment === 'function') audio.speakRadioSegment('ncpd_country', true);
      }
    }
  }

  // 3. Animate Elevated Monorail Sky-Train
  const train = B2.monorailTrain;
  const route = B2.monorailRoute;
  if (train && train.mesh && Array.isArray(route) && route.length > 0) {
    const idx = ((train.waypointIdx || 0) % route.length + route.length) % route.length;
    const target = route[idx];
    const dx = target.x - train.x;
    const dz = target.z - train.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 6) {
      train.x = target.x;
      train.z = target.z;
      train.waypointIdx = (idx + 1) % route.length;
    } else {
      train.yaw = Math.atan2(dx, dz);
      train.x += Math.sin(train.yaw) * (train.speed || 0.8);
      train.z += Math.cos(train.yaw) * (train.speed || 0.8);
    }
    train.mesh.position.set(train.x, train.y, train.z);
    train.mesh.rotation.y = train.yaw;
  }

  // 4. Explosive Ron Oil Fuel Pumps
  if (Array.isArray(B2.fuelPumps) && Array.isArray(S.bullets) && Array.isArray(S.vehicles)) {
    for (const pump of B2.fuelPumps) {
      if (pump.exploded) continue;

      const hitByBullet = S.bullets.some((b) => Math.hypot(b.x - pump.x, b.z - pump.z) < 3.5);
      const hitByFastCar = S.vehicles.some(
        (v) => !v.exploded && Math.abs(v.speed || 0) > 0.55 && Math.hypot(v.x - pump.x, v.z - pump.z) < 4.5
      );

      if (hitByBullet || hitByFastCar) {
        pump.exploded = true;
        if (typeof GTA7.triggerExplosion === 'function') {
          GTA7.triggerExplosion(pump.x, pump.z, 34, 240);
        }
        if (pump._respawnTimeout) clearTimeout(pump._respawnTimeout);
        pump._respawnTimeout = setTimeout(() => {
          pump.exploded = false;
          pump._respawnTimeout = null;
        }, 25000);
      }
    }
  }

  // 5. 60 FPS Distance Culling across the 10x city footprint
  const cullDist = 950;
  for (const ped of S.pedestrians || []) {
    if (!ped || !ped.mesh || ped.state === 'faded') continue;
    const d = Math.hypot(ped.x - p.x, ped.z - p.z);
    ped.mesh.visible = d < cullDist;
  }

  for (const v of S.vehicles || []) {
    if (!v || !v.mesh || v.exploded || v === p.inVehicle) continue;
    const d = Math.hypot(v.x - p.x, v.z - p.z);
    v.mesh.visible = d < cullDist * 1.25;
  }
};
