window.GTA7 = window.GTA7 || {};

(function () {
  const MARCUS_PICKUP = { x: -165, z: -55, label: 'Near LSPD Central HQ (Vice-Neo)' };
  const ROYAL_MIRAGE_CASINO = {
    x: 260,
    z: -340,
    label: 'THE ROYAL MIRAGE CASINO (BASEMENT PARLORS)'
  };

  const Mission = {
    initialized: false,
    started: false,
    pickedUpMarcus: false,
    wasInVehicleAfterPickup: false,
    lastVehicle: null,
    marcusCallCooldown: 0,
    marcus: null,
    markerMesh: null,
    bannerEl: null,
    bannerTimer: 0
  };

  function isFourYearsLaterRetired(S, p) {
    return Boolean(
      (S &&
        (S.homeWakeup ||
          S.playerRetired ||
          S.timeskipYears === 4 ||
          S.fourYearsLater ||
          S.currentMission === 'four_years_later_royal_mirage' ||
          S.storyChapter === 'RETIRED_AT_HOME_NO_MARCUS')) ||
        (p && p.retired)
    );
  }

  function hideMarcusAndLockCasino(S) {
    if (Mission.marcus && Mission.marcus.mesh) {
      Mission.marcus.mesh.visible = false;
    }
    if (Mission.markerMesh) {
      Mission.markerMesh.visible = false;
    }
    if (S) {
      S.marcusActive = false;
      S.marcusCompanion = null;
      if (S.marcusMesh) {
        S.marcusMesh.visible = false;
      }

      let tx = S.royalMirageCasino && typeof S.royalMirageCasino.x === 'number'
        ? S.royalMirageCasino.x
        : ROYAL_MIRAGE_CASINO.x;
      let tz = S.royalMirageCasino && typeof S.royalMirageCasino.z === 'number'
        ? S.royalMirageCasino.z
        : ROYAL_MIRAGE_CASINO.z;

      try {
        const saved = JSON.parse(localStorage.getItem('gta7_royal_mirage_coords_v1') || 'null');
        if (saved && typeof saved.x === 'number' && typeof saved.z === 'number') {
          tx = saved.x;
          tz = saved.z;
        }
      } catch (_) {}

      S.marcusMission = {
        x: tx,
        z: tz,
        label: ROYAL_MIRAGE_CASINO.label,
        stage: 'royal_mirage_casino',
        active: true
      };
    }
  }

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
      u.pitch = 0.96;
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

  function canMarcusMoveTo(x, z, radius = 1.45) {
    if (typeof GTA7.canPedMoveTo === 'function') {
      return GTA7.canPedMoveTo(x, z, radius);
    }
    return true;
  }

  function placeMarcusNearPlayer(p) {
    const m = Mission.marcus;
    if (!m || !m.mesh || !p) return;

    const backYaw = (p.yaw || 0) + Math.PI;
    let sx = p.x + Math.sin(backYaw) * 3.2;
    let sz = p.z + Math.cos(backYaw) * 3.2;

    if (!canMarcusMoveTo(sx, sz, 1.45)) {
      const sideX = p.x + Math.cos(p.yaw || 0) * 3.0;
      const sideZ = p.z - Math.sin(p.yaw || 0) * 3.0;
      if (canMarcusMoveTo(sideX, sideZ, 1.45)) {
        sx = sideX;
        sz = sideZ;
      } else {
        sx = p.x;
        sz = p.z;
      }
    }

    m.x = sx;
    m.z = sz;
    m.yaw = Math.atan2(p.x - m.x, p.z - m.z);

    if (typeof GTA7.resolvePedWallStuck === 'function') {
      GTA7.resolvePedWallStuck(m, 1.45);
    }

    m.mesh.visible = true;
    m.mesh.rotation.set(0, m.yaw, 0);
    m.mesh.position.set(m.x, p.y || 0, m.z);
  }

  function updateMarcusFollowOnFoot(p) {
    const m = Mission.marcus;
    if (!m || !m.mesh || !p) return;

    m.mesh.visible = true;
    m.mesh.rotation.z = 0;
    m.mesh.position.y = p.y || 0;

    if (typeof GTA7.resolvePedWallStuck === 'function') {
      GTA7.resolvePedWallStuck(m, 1.45);
    }

    const dx = p.x - m.x;
    const dz = p.z - m.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.01) {
      m.yaw = Math.atan2(dx, dz);
    }

    const followSpeed = Math.max(0.28, (p.speed || 0.55) * 0.96);
    if (dist > 3.8) {
      const step = Math.min(followSpeed, dist - 3.4);
      const nx = m.x + Math.sin(m.yaw) * step;
      const nz = m.z + Math.cos(m.yaw) * step;

      if (canMarcusMoveTo(nx, nz, 1.45)) {
        m.x = nx;
        m.z = nz;
      } else {
        const offsets = [0.6, -0.6, 1.2, -1.2];
        for (const off of offsets) {
          const ang = m.yaw + off;
          const tx = m.x + Math.sin(ang) * step;
          const tz = m.z + Math.cos(ang) * step;
          if (canMarcusMoveTo(tx, tz, 1.45)) {
            m.yaw = ang;
            m.x = tx;
            m.z = tz;
            break;
          }
        }
      }

      m.walkCycle = (m.walkCycle || 0) + 0.24;
    } else {
      m.walkCycle = 0;
    }

    m.mesh.position.set(m.x, p.y || 0, m.z);
    m.mesh.rotation.y = m.yaw;

    const rig = m.mesh.userData && m.mesh.userData.rig;
    if (rig) {
      const swing = m.walkCycle > 0 ? Math.sin(m.walkCycle) * 0.55 : 0;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.7;
      rig.rightArm.rotation.x = swing * 0.7;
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
        yaw: Math.PI / 2,
        walkCycle: 0,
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

    if (isFourYearsLaterRetired(S, p)) {
      hideMarcusAndLockCasino(S);
      Mission.lastVehicle = p.inVehicle || null;
      return;
    }

    if (Mission.marcusCallCooldown > 0) {
      Mission.marcusCallCooldown--;
    }

    if (!Mission.pickedUpMarcus) {
      if (p.inVehicle && p.inVehicle !== Mission.lastVehicle) {
        announceMarcusPickupInVehicle();
      }
      Mission.lastVehicle = p.inVehicle || null;

      if (Mission.marcus && Mission.marcus.mesh) {
        const distToMarcus = Math.hypot(p.x - Mission.marcus.x, p.z - Mission.marcus.z);
        if (p.inVehicle && distToMarcus < 11) {
          Mission.pickedUpMarcus = true;
          Mission.wasInVehicleAfterPickup = true;
          Mission.marcus.joined = true;
          Mission.marcus.mesh.visible = false;
          if (Mission.markerMesh) Mission.markerMesh.visible = false;
          S.marcusMission = {
            x: 0,
            z: -200,
            label: '10-34: Starlight Plaza (Viktor Kane)',
            stage: 'starlight_1034',
            active: true
          };
          S.siegeReport = {
            deviceThreat: 'SELF-EXCLUSION RESET DEVICE',
            status: 'ACTIVE_BREACH',
            cleared: false
          };
          if (typeof p.money === 'number') p.money += 500;
          showMissionRadio(
            'Officer Marcus Vance is in the ride! Plus $500. Radio alert: Kane’s crew has hostages and plans to plant a device at Starlight Plaza to reset city-wide self-exclusion records!',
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
      return;
    }

    // After Marcus has been picked up: ride in vehicle, or call out & follow on foot when exiting
    if (p.inVehicle) {
      Mission.wasInVehicleAfterPickup = true;
      if (Mission.marcus && Mission.marcus.mesh) {
        Mission.marcus.mesh.visible = false;
        Mission.marcus.x = p.x;
        Mission.marcus.z = p.z;
      }
    } else if (!p.isFreefalling && !p.activeModal) {
      if (Mission.wasInVehicleAfterPickup) {
        Mission.wasInVehicleAfterPickup = false;
        placeMarcusNearPlayer(p);
        if (Mission.marcusCallCooldown <= 0) {
          Mission.marcusCallCooldown = 240;
          showMissionRadio(
            'Officer Marcus Vance: Kalean! Hold up, I got your six—following you now!',
            true
          );
        }
      }
      updateMarcusFollowOnFoot(p);
    }

    Mission.lastVehicle = p.inVehicle || null;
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
