window.GTA7 = window.GTA7 || {};

GTA7.updateBlock3Life = function () {
  const S = GTA7.State;
  const B3 = GTA7.Block3;
  if (!S || !B3 || !S.player) return;

  const p = S.player;
  if (p.inVehicle) {
    p.lastVehicle = p.inVehicle;
    if (p.inVehicle.type === 'police') {
      p.inVehicle.wasDrivenByPlayer = true;
    }
  }
  const inBlock3 = p.x <= B3.BORDER_X;

  // 1. Register Apex Coast Radio station once
  if (GTA7.Audio && Array.isArray(GTA7.Audio.stations) && !B3._radioRegistered) {
    B3._radioRegistered = true;
    GTA7.Audio.stations.push({
      id: 'apex_coast',
      name: '107.9 APEX COAST, DUNES & BAYOU FM',
      bpm: 102,
      style: 'club'
    });
    GTA7.Audio.djLines.apex_coast = [
      "One-oh-seven point nine Apex Coast FM! Boats on the bay, quads on the dunes, and heavy cash inside First Apex Reserve Bank!",
      "Watch the gators and soft mud out in Blackwater Marsh—or kick up rooster tails across the sand dunes!"
    ];
  }

  if (inBlock3 && !B3._enteredOnce) {
    B3._enteredOnce = true;
    if (p.inVehicle && GTA7.Audio && Array.isArray(GTA7.Audio.stations)) {
      const idx = GTA7.Audio.stations.findIndex((st) => st.id === 'apex_coast');
      if (idx !== -1) {
        GTA7.Audio.stationIdx = idx;
        GTA7.Audio.updateRadioHud();
        GTA7.Audio.speakRadioSegment('apex_coast', true);
      }
    }
  }

  // 2. Update Boats, Quadbikes & Terrain Off-Road / Swamp Physics
  const nowSec = performance.now() * 0.004;

  for (const v of S.vehicles) {
    if (v.exploded) continue;

    // Gentle ocean swell bobbing for boats
    if (v.type === 'boat') {
      const isOverWater = v.x < B3.COAST_X - 35;
      v.y = isOverWater ? Math.sin(nowSec + v.x * 0.01) * 0.25 : 0.05;
      v.mesh.position.y = v.y;
      v.mesh.rotation.z = isOverWater ? Math.sin(nowSec * 0.8 + v.z * 0.01) * 0.04 : 0;

      // AI boat route patrol when not driven by player
      if (v !== p.inVehicle && v.aiState !== 'parked' && v.aiState !== 'bailing_stop') {
        const route = B3.boatRoute;
        if (Array.isArray(route) && route.length > 0) {
          const target = route[v.waypointIdx % route.length];
          const dx = target.x - v.x;
          const dz = target.z - v.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 14) {
            v.waypointIdx = (v.waypointIdx + 1) % route.length;
          } else {
            v.yaw = Math.atan2(dx, dz);
            v.speed = Math.min(v.maxSpeed * 0.55, 1.35);
            v.x += Math.sin(v.yaw) * v.speed;
            v.z += Math.cos(v.yaw) * v.speed;
            v.mesh.position.set(v.x, v.y, v.z);
            v.mesh.rotation.y = v.yaw;
          }
        }
      }
    }

    // Swamp/marsh drag for street sedans/buses, or off-road grip for quads
    if (v.x <= B3.BORDER_X && v.type !== 'boat') {
      const inSwamp =
        Array.isArray(B3.swampZones) &&
        B3.swampZones.some((sz) => Math.hypot(v.x - sz.x, v.z - sz.z) < sz.r * 0.55);

      if (inSwamp && v.type !== 'quad' && Math.abs(v.speed) > 0.35) {
        v.speed *= 0.94;
      }
    }
  }

  // 3. Distance culling for Block 3 entities
  const cullDist = 1150;
  for (const ped of S.pedestrians) {
    if (ped.state === 'faded') continue;
    if (ped.x <= B3.BORDER_X) {
      ped.mesh.visible = Math.hypot(ped.x - p.x, ped.z - p.z) < cullDist;
    }
  }
  for (const v of S.vehicles) {
    if (v.exploded) continue;
    if (v === p.inVehicle) {
      v.mesh.visible = true;
      continue;
    }
    if (v.x <= B3.BORDER_X) {
      if (v.wreckFaded) {
        v.mesh.visible = false;
        continue;
      }
      if (
        v.type === 'police' &&
        (v.abandoned || v.isPrisonCruiser || v.wasDrivenByPlayer || v.isKaleanCruiser || v === p.lastVehicle)
      ) {
        v.mesh.visible = true;
        continue;
      }
      v.mesh.visible = Math.hypot(v.x - p.x, v.z - p.z) < cullDist * 1.3;
    }
  }
};
