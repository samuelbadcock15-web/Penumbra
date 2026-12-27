window.GTA7 = window.GTA7 || {};

(function () {
  const PRISON_GATE = { x: 630, z: -310 };
  const STARLIGHT_TOWER = { x: 0, z: -200 };

  const FLEET_SPECS = [
    { id: 'pd_interceptor', label: 'NCPD Interceptor V8', color: 0x0f172a, accent: 0xf8fafc, w: 3.7, h: 2.15, d: 8.0, maxSpeed: 1.35, mass: 1.1, offset: [-14, 14] },
    { id: 'pd_swat_van', label: 'SWAT Enforcer Van', color: 0x1e293b, accent: 0x3b82f6, w: 4.3, h: 3.7, d: 9.8, maxSpeed: 1.0, mass: 2.2, offset: [14, 14] },
    { id: 'pd_k9_suv', label: 'K9 Tactical SUV', color: 0x111827, accent: 0xfacc15, w: 3.9, h: 2.5, d: 8.4, maxSpeed: 1.18, mass: 1.5, offset: [-26, 28] },
    { id: 'pd_undercover', label: 'Unmarked Charger GT', color: 0x334155, accent: 0x38bdf8, w: 3.7, h: 2.1, d: 8.0, maxSpeed: 1.42, mass: 1.0, offset: [26, 28] },
    { id: 'pd_riot_truck', label: 'Armored Riot Carrier', color: 0x090d16, accent: 0xef4444, w: 4.5, h: 3.8, d: 10.2, maxSpeed: 0.92, mass: 3.0, offset: [0, 42] }
  ];

  const Overhaul = {
    spawned: false,
    pursuitActive: false,
    fleet: [],
    units: [],
    clock: 0,
    lastFrameMs: 0,
    shootBound: false,
    bannerEl: null,
    bannerTimer: 0
  };

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function showNotice(text, color = '#38bdf8') {
    if (!Overhaul.bannerEl) {
      const el = document.createElement('div');
      el.id = 'prison-overhaul-banner';
      el.style.cssText = 'position:fixed;top:210px;left:50%;transform:translateX(-50%);background:rgba(7,11,24,0.94);border:2px solid #38bdf8;color:#f8fafc;padding:7px 14px;border-radius:10px;font-family:monospace;font-size:12px;font-weight:800;z-index:35;pointer-events:none;display:none;';
      (document.getElementById('hud') || document.body).appendChild(el);
      Overhaul.bannerEl = el;
    }
    Overhaul.bannerEl.style.borderColor = color;
    Overhaul.bannerEl.textContent = text;
    Overhaul.bannerEl.style.display = 'block';
    Overhaul.bannerTimer = 240;
  }

  function buildPoliceCarMesh(spec) {
    if (GTA7.Models && typeof GTA7.Models.createVehicleMesh === 'function') {
      const cruiser = GTA7.Models.createVehicleMesh('police', spec.color);
      if (cruiser && cruiser.userData) {
        if (cruiser.userData.bodyMat && spec.color != null) {
          cruiser.userData.bodyMat.color.setHex(spec.color);
        }
        if (spec.accent != null) {
          cruiser.traverse((child) => {
            if (
              child.isMesh &&
              child.material &&
              child.material.color &&
              child !== cruiser.userData.sirenRed &&
              child !== cruiser.userData.sirenBlue
            ) {
              if (child.material.color.getHex() === 0xf8fafc) {
                child.material = child.material.clone();
                child.material.color.setHex(spec.accent);
              }
            }
          });
        }
        cruiser.userData.barR = cruiser.userData.sirenRed || null;
        cruiser.userData.barB = cruiser.userData.sirenBlue || null;
      }
      return cruiser;
    }

    const g = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w, spec.h * 0.65, spec.d),
      new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.72, roughness: 0.25 })
    );
    chassis.position.y = spec.h * 0.45;
    g.add(chassis);
    return g;
  }

  function buildUnitMesh(isDog) {
    const g = new THREE.Group();
    if (isDog) {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.65, 1.35),
        new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.85 })
      );
      body.position.y = 0.55;
      const vest = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.42, 0.65),
        new THREE.MeshBasicMaterial({ color: 0x2563eb })
      );
      vest.position.set(0, 0.68, 0.05);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.5, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x1c1917 })
      );
      head.position.set(0, 0.85, 0.72);
      g.add(body, vest, head);
    } else if (GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function') {
      return GTA7.Models.createHumanMesh({ isCop: true });
    } else {
      const torso = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.65, 0.75),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 })
      );
      torso.position.y = 1.35;
      g.add(torso);
    }
    return g;
  }

  function spawnPrisonFleetAndUnits(S) {
    if (Overhaul.spawned || !S || !S.scene || !window.THREE) return;
    Overhaul.spawned = true;
    S.vehicles = S.vehicles || [];
    S.cops = S.cops || [];

    FLEET_SPECS.forEach((spec, idx) => {
      const x = PRISON_GATE.x + spec.offset[0];
      const z = PRISON_GATE.z + spec.offset[1];
      const y = typeof GTA7.getSurfaceHeightAt === 'function' ? GTA7.getSurfaceHeightAt(x, z, 0) : 0;
      const mesh = buildPoliceCarMesh(spec);
      mesh.position.set(x, y, z);
      mesh.rotation.y = Math.PI;
      S.scene.add(mesh);
      if (S.aimTargets) S.aimTargets.push(mesh);

      const v = {
        id: `${spec.id}_${idx}`,
        type: 'police',
        name: spec.label,
        isPolice: true,
        stealable: true,
        aiState: 'parked',
        officers: [],
        x, y, z,
        yaw: Math.PI,
        angle: Math.PI,
        speed: 0,
        maxSpeed: spec.maxSpeed,
        baseMaxSpeed: spec.maxSpeed,
        radius: Math.max(spec.w, spec.d) * 0.48,
        mass: spec.mass,
        hp: 160,
        maxHp: 160,
        health: 160,
        exploded: false,
        wreckFaded: false,
        abandoned: false,
        wasDrivenByPlayer: false,
        sirenOn: false,
        mesh,
        driver: null
      };
      S.vehicles.push(v);
      Overhaul.fleet.push(v);
    });

    for (let i = 0; i < 10; i++) {
      const isDog = i >= 6;
      const ang = (i / 10) * Math.PI * 2;
      const r = isDog ? 18 : 26;
      const x = PRISON_GATE.x + Math.cos(ang) * r;
      const z = PRISON_GATE.z + 18 + Math.sin(ang) * r;
      const y = typeof GTA7.getSurfaceHeightAt === 'function' ? GTA7.getSurfaceHeightAt(x, z, 0) : 0;
      const mesh = buildUnitMesh(isDog);
      mesh.position.set(x, y, z);
      S.scene.add(mesh);
      if (S.aimTargets) S.aimTargets.push(mesh);

      const unit = {
        id: isDog ? `k9_${i}` : `guard_${i}`,
        type: isDog ? 'k9_dog' : 'prison_guard',
        isPolice: true,
        isPrisonGuard: true,
        isDog,
        x, y, z,
        yaw: Math.PI,
        vx: 0, vy: 0, vz: 0,
        radius: isDog ? 1.15 : 1.35,
        health: isDog ? 45 : 85,
        state: 'patrol',
        assignedCar: null,
        mesh
      };
      S.cops.push(unit);
      Overhaul.units.push(unit);
    }
  }

  function knockDownUnit(unit, hitX, hitZ, power = 1.4, label = 'DOWN') {
    if (!unit || unit.state === 'dead' || unit.state === 'injured') return;
    unit.health -= power * 55;
    unit.vx = hitX * Math.max(0.55, power);
    unit.vz = hitZ * Math.max(0.55, power);
    unit.vy = 0.45 + Math.min(0.6, power * 0.25);

    if (unit.health <= 0) {
      unit.state = 'dead';
      if (unit.mesh) unit.mesh.rotation.x = Math.PI / 2;
      showNotice(`${unit.isDog ? '🐕 K9' : '👮 GUARD'} ${label}!`, '#facc15');
    } else {
      unit.state = 'knocked_down';
    }
  }

  function fireShotAtNearestTarget(S, p) {
    if (!p || p.activeModal) return;
    if (typeof GTA7.isPlayerInCellSanctuary === 'function' && GTA7.isPlayerInCellSanctuary()) return;
    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;

    let best = null;
    let bestDist = 42;
    Overhaul.units.forEach((u) => {
      if (u.state === 'dead' || u.state === 'injured' || u.state === 'in_car') return;
      const d = Math.hypot(u.x - px, u.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = u;
      }
    });

    if (best) {
      const dx = (best.x - px) / Math.max(0.1, bestDist);
      const dz = (best.z - pz) / Math.max(0.1, bestDist);
      knockDownUnit(best, dx, dz, 1.35, 'SHOT');
    }
  }

  function bindShooting() {
    if (Overhaul.shootBound) return;
    Overhaul.shootBound = true;
    window.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const S = GTA7.State;
      const p = S && S.player;
      if (!p || p.activeModal) return;
      fireShotAtNearestTarget(S, p);
    });
  }

  function isEscapeTriggered(S, p) {
    if (Overhaul.pursuitActive) return true;
    const gateBroken = Boolean(S && S.prisonGate && S.prisonGate.broken);
    const finaleOn = Boolean(GTA7.StarlightFinale && GTA7.StarlightFinale.state && GTA7.StarlightFinale.state.active);
    const farFromPrison = p && Math.hypot((p.x || 0) - PRISON_GATE.x, (p.z || 0) - PRISON_GATE.z) > 65;
    if (gateBroken || (finaleOn && farFromPrison)) {
      Overhaul.pursuitActive = true;
      showNotice('🚨 ALL UNITS: Intercept suspect en route to Starlight Plaza [M]!', '#ef4444');
      return true;
    }
    return false;
  }

  function resolveFleetCollisions(v, fleet, vehicles) {
    const pool = [];
    if (Array.isArray(fleet)) pool.push(...fleet);
    if (Array.isArray(vehicles)) {
      for (const other of vehicles) {
        if (other && other !== v && !pool.includes(other)) pool.push(other);
      }
    }
    for (const other of pool) {
      if (!other || other === v || other.exploded) continue;
      const dx = v.x - other.x;
      const dz = v.z - other.z;
      const dist = Math.hypot(dx, dz);
      const minDist = (v.radius || 3.8) + (other.radius || 3.8);
      if (dist > 0.001 && dist < minDist) {
        const push = (minDist - dist) * 0.6;
        const nx = dx / dist;
        const nz = dz / dist;
        v.x += nx * push;
        v.z += nz * push;
        v.speed *= 0.5;
      }
    }
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p || !S.scene) return;

    spawnPrisonFleetAndUnits(S);
    bindShooting();

    if (p.inVehicle && p.inVehicle.type === 'police') {
      p.inVehicle.wasDrivenByPlayer = true;
      p.lastVehicle = p.inVehicle;
    }

    const now = performance.now();
    const dt = Overhaul.lastFrameMs ? Math.min(0.1, (now - Overhaul.lastFrameMs) / 1000) : 0.016;
    Overhaul.lastFrameMs = now;
    Overhaul.clock += dt;

    if (Overhaul.bannerTimer > 0) {
      Overhaul.bannerTimer -= 1;
      if (Overhaul.bannerTimer === 0 && Overhaul.bannerEl) Overhaul.bannerEl.style.display = 'none';
    }

    if (typeof GTA7.isPlayerInCellSanctuary === 'function' && GTA7.isPlayerInCellSanctuary()) return;

    const escaping = isEscapeTriggered(S, p);
    const targetObj = p.inVehicle || p;

    // 1) Push ONLY the AI cruiser away — never yank the player's car
    if (p.inVehicle) {
      Overhaul.fleet.forEach((v) => {
        if (v === p.inVehicle || v.exploded) return;
        const dx = v.x - p.inVehicle.x;
        const dz = v.z - p.inVehicle.z;
        const dist = Math.hypot(dx, dz);
        const minDist = (v.radius || 3.8) + (p.inVehicle.radius || 3.6);
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.7;
          const nx = dx / dist;
          const nz = dz / dist;
          v.x += nx * push;
          v.z += nz * push;
          if (v.mesh) v.mesh.position.set(v.x, v.y, v.z);
        }
      });
    }

    // 2) Keep injured/dead/faded/downed units completely frozen (no turning, no sliding)
    Overhaul.units.forEach((u) => {
      if (u.state === 'dead' || u.state === 'injured' || u.state === 'faded' || u.isDowned) {
        u.vx = 0;
        u.vy = 0;
        u.vz = 0;
        if (u.mesh && u.state !== 'faded') {
          u.mesh.visible = true;
          u.mesh.rotation.set(0, u.yaw || 0, Math.PI / 2);
          u.mesh.position.set(u.x, 0.55, u.z);
        }
        return;
      }

      if (u.state === 'in_car') {
        if (u.mesh) u.mesh.visible = false;
        return;
      }

      if (p.inVehicle) {
        const dx = u.x - p.inVehicle.x;
        const dz = u.z - p.inVehicle.z;
        const dist = Math.hypot(dx, dz);
        const speed = Math.abs(p.inVehicle.speed || 0);
        const hitRadius = (p.inVehicle.radius || 3.8) + (u.isDog ? 2.2 : u.radius);
        if (dist < hitRadius && speed > 0.05) {
          const nx = dx / Math.max(0.01, dist);
          const nz = dz / Math.max(0.01, dist);
          knockDownUnit(u, nx, nz, Math.max(1.4, speed * 2.1), 'RAMMED');
          u.state = 'dead';
          u.isDowned = true;
          return;
        }
      }

      if (u.state === 'knocked_down') {
        u.x += u.vx;
        u.z += u.vz;
        u.y = Math.max(0, u.y + u.vy);
        u.vy -= 0.035;
        u.vx *= 0.9;
        u.vz *= 0.9;
        if (u.y === 0 && Math.abs(u.vx) < 0.04) {
          u.state = 'dead';
          u.isDowned = true;
        }
        if (u.mesh) u.mesh.position.set(u.x, u.y, u.z);
        return;
      }

      if (escaping && !u.isDog) {
        const openCar = Overhaul.fleet.find((c) => !c.driver && c !== p.inVehicle && !c.wasDrivenByPlayer && !c.exploded);
        if (openCar) {
          openCar.driver = u;
          u.assignedCar = openCar;
          u.state = 'in_car';
          if (u.mesh) u.mesh.visible = false;
          return;
        }
      }

      const dx = (targetObj.x || 0) - u.x;
      const dz = (targetObj.z || 0) - u.z;
      const d = Math.hypot(dx, dz);
      if (d < 45 && d > 1.5) {
        const spd = u.isDog ? 0.24 : 0.14;
        u.x += (dx / d) * spd;
        u.z += (dz / d) * spd;
        u.yaw = Math.atan2(dx, dz);
        if (u.mesh) {
          u.mesh.position.set(u.x, u.y, u.z);
          u.mesh.rotation.y = u.yaw;
        }
      }
    });

    const flash = Math.floor(Overhaul.clock * 6) % 2 === 0;
    Overhaul.fleet.forEach((v) => {
      if (v.exploded) return;
      if (p.inVehicle === v) {
        v.wasDrivenByPlayer = true;
        v.driver = null;
        p.lastVehicle = v;
      }
      if (v.mesh && !v.wreckFaded && v !== p.inVehicle && (v.abandoned || v.wasDrivenByPlayer || v === p.lastVehicle)) {
        v.mesh.visible = true;
      }
      if (v.mesh && v.mesh.userData.barR && v.mesh.userData.barB) {
        v.mesh.userData.barR.visible = flash;
        v.mesh.userData.barB.visible = !flash;
      }

      if (typeof GTA7.getSurfaceHeightAt === 'function') {
        const gy = GTA7.getSurfaceHeightAt(v.x, v.z, v.y || 0);
        v.y += (gy - (v.y || 0)) * Math.min(1, dt * 12);
      }

      if (v.driver && v !== p.inVehicle && !v.wasDrivenByPlayer && !v.abandoned && escaping) {
        const destX = targetObj.x || STARLIGHT_TOWER.x;
        const destZ = targetObj.z || STARLIGHT_TOWER.z;
        const dx = destX - v.x;
        const dz = destZ - v.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 14) {
          const desiredYaw = Math.atan2(dx, dz);
          const diff = normalizeAngle(desiredYaw - (v.yaw || 0));
          v.yaw = normalizeAngle((v.yaw || 0) + diff * Math.min(1, dt * 4.5));
          v.angle = v.yaw;

          const turnPenalty = Math.max(0.35, 1 - Math.abs(diff) / Math.PI);
          const targetSpd = Math.min(v.maxSpeed * 0.55, dist * 0.04) * turnPenalty;
          v.speed = (v.speed || 0) + (targetSpd - (v.speed || 0)) * Math.min(1, dt * 3.5);

          const stepX = Math.sin(v.yaw) * v.speed;
          const stepZ = Math.cos(v.yaw) * v.speed;

          if (typeof GTA7.stepVehicleWithSlide === 'function') {
            GTA7.stepVehicleWithSlide(v, stepX, stepZ, v.radius || 3.8);
          } else {
            v.x += stepX;
            v.z += stepZ;
          }
        } else {
          v.speed *= 0.85;
        }
      }

      resolveFleetCollisions(v, Overhaul.fleet, S.vehicles);

      if (v.mesh) {
        v.mesh.position.set(v.x, v.y, v.z);
        v.mesh.rotation.y = v.yaw || 0;
      }
    });
  }

  GTA7.PrisonPoliceOverhaul = {
    state: Overhaul,
    spawn: spawnPrisonFleetAndUnits,
    tick,
    update: tick
  };
})();
