window.GTA7 = window.GTA7 || {};

(function () {
  const MARCUS_PICKUP = { x: -165, z: -55, label: 'Near LSPD Central HQ (Vice-Neo)' };

  const Mission = {
    initialized: false,
    started: false,
    pickedUpMarcus: false,
    lastVehicle: null,
    marcus: null,
    markerMesh: null,
    bannerEl: null,
    bannerTimer: 0
  };

  function ensureMissionBanner() {
    if (Mission.bannerEl) return Mission.bannerEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'kalean-mission-banner';
    el.style.cssText = [
      'position:fixed',
      'top:84px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(9,15,34,0.94)',
      'border:2px solid #38bdf8',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:12.5px',
      'font-weight:800',
      'letter-spacing:0.5px',
      'z-index:30',
      'pointer-events:none',
      'display:none',
      'max-width:92vw',
      'text-align:center',
      'box-shadow:0 8px 24px rgba(0,0,0,0.65)'
    ].join(';');
    hud.appendChild(el);
    Mission.bannerEl = el;
    return el;
  }

  function speakDispatch(text) {
    const audio = GTA7.Audio;
    if (audio && typeof audio.ensureRunning === 'function') {
      audio.ensureRunning();
    }
    if (audio && audio.muted) return;
    if (!('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.05;
      u.pitch = 0.92;
      u.volume = 0.85;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function showMissionRadio(text, speak = true) {
    const el = ensureMissionBanner();
    if (el) {
      el.textContent = text;
      el.style.display = 'block';
      Mission.bannerTimer = 300;
    }
    if (speak) {
      speakDispatch(text);
    }
  }

  function spawnKaleanCruiserAndMarcus(scene) {
    const S = GTA7.State;
    if (!S || !scene || Mission.initialized) return;
    Mission.initialized = true;

    S.marcusMission = {
      x: MARCUS_PICKUP.x,
      z: MARCUS_PICKUP.z,
      label: 'Officer Marcus Vance',
      active: true
    };

    const p = S.player;
    if (p) {
      p.callsign = 'Officer Kalean Vex (Badge #412)';
      p.x = 55;
      p.y = 0;
      p.z = -145;
      p.yaw = -Math.PI / 2;
      if (p.mesh) {
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y = p.yaw;
      }
    }

    if (GTA7.Models && typeof GTA7.Models.createVehicleMesh === 'function') {
      const carX = 44;
      const carZ = -145;
      const carYaw = -Math.PI / 2;
      const mesh = GTA7.Models.createVehicleMesh('police', 0x0f172a);
      mesh.position.set(carX, 0, carZ);
      mesh.rotation.y = carYaw;
      scene.add(mesh);
      if (Array.isArray(S.aimTargets)) S.aimTargets.push(mesh);

      const cruiser = {
        type: 'police',
        name: 'LSPD Unit #412 (Kalean)',
        isKaleanCruiser: true,
        x: carX,
        y: 0,
        z: carZ,
        yaw: carYaw,
        speed: 0,
        maxSpeed: 1.95,
        baseMaxSpeed: 1.95,
        engineTier: 0,
        turboTier: 0,
        n2oTier: 0,
        n2oLevel: 0,
        hp: 160,
        maxHp: 160,
        hasNitro: false,
        nitro: 0,
        maxNitro: 0,
        onFire: false,
        burnTimer: 260,
        exploded: false,
        fireMesh: null,
        mesh,
        sirenOn: false,
        aiState: 'parked',
        waypointIdx: 1,
        stopTimer: 0,
        targetPed: null,
        doorsOpen: false,
        officers: [],
        fireCooldown: 0
      };
      S.vehicles = S.vehicles || [];
      S.vehicles.unshift(cruiser);
    }

    if (GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function') {
      const mMesh = GTA7.Models.createHumanMesh({
        isCop: true,
        jacketHex: 0x1e3a8a,
        accentHex: 0xfacc15,
        pantsHex: 0x172554,
        skinHex: 0xc68642,
        hairHex: 0x090d16
      });
      mMesh.position.set(MARCUS_PICKUP.x, 0, MARCUS_PICKUP.z);
      mMesh.rotation.y = Math.PI / 2;
      scene.add(mMesh);
      if (Array.isArray(S.aimTargets)) S.aimTargets.push(mMesh);

      Mission.marcus = {
        name: 'Officer Marcus Vance',
        x: MARCUS_PICKUP.x,
        z: MARCUS_PICKUP.z,
        joined: false,
        mesh: mMesh
      };
    }

    if (window.THREE) {
      const beacon = new THREE.Mesh(
        new THREE.RingGeometry(2.2, 3.1, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      beacon.rotation.x = -Math.PI / 2;
      beacon.position.set(MARCUS_PICKUP.x, 0.24, MARCUS_PICKUP.z);
      beacon.raycast = () => {};
      scene.add(beacon);
      Mission.markerMesh = beacon;
    }

    showMissionRadio(
      'Officer Kalean Vex (Badge #412): Hop into your patrol car on the grass to receive dispatch.',
      false
    );
  }

  function announceMarcusPickupInVehicle() {
    Mission.started = true;
    showMissionRadio(
      `DISPATCH TO BADGE #412, KALEAN VEX: Pick up Officer Marcus Vance at X ${MARCUS_PICKUP.x}, Z ${MARCUS_PICKUP.z}, ${MARCUS_PICKUP.label}.`,
      true
    );
  }

  function updateMissionTick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p) return;

    if (!Mission.initialized && S.scene) {
      spawnKaleanCruiserAndMarcus(S.scene);
    }

    if (Mission.bannerTimer > 0) {
      Mission.bannerTimer--;
      if (Mission.bannerTimer === 0 && Mission.bannerEl) {
        Mission.bannerEl.style.display = 'none';
      }
    }

    if (!Mission.pickedUpMarcus && p.inVehicle && p.inVehicle !== Mission.lastVehicle) {
      announceMarcusPickupInVehicle();
    }
    Mission.lastVehicle = p.inVehicle || null;

    if (!Mission.pickedUpMarcus && Mission.marcus && Mission.marcus.mesh) {
      const distToMarcus = Math.hypot(p.x - Mission.marcus.x, p.z - Mission.marcus.z);
      if (p.inVehicle && distToMarcus < 11) {
        Mission.pickedUpMarcus = true;
        Mission.marcus.joined = true;
        Mission.marcus.mesh.visible = false;
        if (Mission.markerMesh) Mission.markerMesh.visible = false;
        if (S.marcusMission) S.marcusMission.active = false;
        if (typeof p.money === 'number') p.money += 500;
        showMissionRadio(
          'Officer Marcus Vance is in the ride! Mission 1 Complete, plus $500. Patrol Vice-Neo.',
          true
        );
      } else if (p.inVehicle && Mission.started) {
        const banner = document.getElementById('prompt-banner');
        if (banner && !p.activeModal && banner.classList.contains('hidden')) {
          banner.textContent = `Drive to Marcus Vance (${Math.round(distToMarcus)}m) • X:${MARCUS_PICKUP.x}, Z:${MARCUS_PICKUP.z}`;
          banner.classList.remove('hidden');
        }
      }
    }
  }

  if (typeof GTA7.initWorld === 'function') {
    const origInit = GTA7.initWorld;
    GTA7.initWorld = function () {
      const res = origInit.apply(this, arguments);
      spawnKaleanCruiserAndMarcus(GTA7.State && GTA7.State.scene);
      return res;
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      updateMissionTick();
      return res;
    };
  }
})();
