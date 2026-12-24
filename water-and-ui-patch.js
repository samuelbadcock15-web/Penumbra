window.GTA7 = window.GTA7 || {};

(function () {
  const S = GTA7.State;

  // 1. Guard scene-dependent helpers
  ['detonateVehicle', 'triggerExplosion', 'updateGrenadesAndSmoke', 'spawnBullet'].forEach((fnName) => {
    const orig = GTA7[fnName];
    if (typeof orig === 'function') {
      GTA7[fnName] = function () {
        if (!GTA7.State || !GTA7.State.scene) return;
        return orig.apply(this, arguments);
      };
    }
  });

  // 2. Center #story-tab-btn & separate mission banners on mobile viewports
  const fixStyle = document.createElement('style');
  fixStyle.textContent = `
    @media (pointer: coarse) and (max-width: 900px) {
      #story-tab-btn {
        top: auto !important;
        bottom: 12px !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
      }
    }
    @media (max-width: 900px) {
      #kalean-mission-banner {
        top: 156px !important;
        background: rgba(11, 18, 32, 0.58) !important;
        backdrop-filter: blur(4px);
        padding: 8px 12px !important;
        max-height: 92px;
        overflow-y: auto;
      }
      #starlight-1034-banner {
        top: 268px !important;
        background: rgba(11, 18, 32, 0.58) !important;
        backdrop-filter: blur(4px);
        padding: 8px 12px !important;
      }
    }
  `;
  document.head.appendChild(fixStyle);

  // 3. Shared Modal & Overlay Manager
  const MODAL_IDS = [
    'house-modal',
    'gunstore-modal',
    'style-modal',
    'customs-modal',
    'shop-modal',
    'casino-modal',
    'gym-modal',
    'gas-modal',
    'bank-modal'
  ];

  GTA7.UI = {
    isAnyOpen() {
      const mapEl = document.getElementById('world-map-overlay');
      const storyEl = document.getElementById('story-modal-overlay');
      const mapOpen = mapEl && !mapEl.classList.contains('hidden');
      const storyOpen = storyEl && storyEl.classList.contains('open');
      return Boolean((S && S.player && S.player.activeModal) || mapOpen || storyOpen);
    },
    openModal(modalName) {
      if (!S || !S.player) return;
      this.closeAll(false);
      S.player.activeModal = modalName;
      const el = document.getElementById(`${modalName}-modal`);
      if (el) {
        el.style.display = 'flex';
        el.classList.remove('hidden');
      }
    },
    closeAll(clearActive = true) {
      if (clearActive && S && S.player) S.player.activeModal = null;
      MODAL_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.add('hidden');
        if (['casino-modal', 'gym-modal', 'gas-modal', 'bank-modal'].includes(id)) {
          el.style.display = 'none';
        }
      });
    }
  };

  GTA7.closeAllModals = function () {
    GTA7.UI.closeAll(true);
  };

  // 4. Water Detection: Block 2 River + Block 3 Open Ocean
  GTA7.isWaterAt = function (x, z) {
    // Block 2 river channel around x = -400 (width 140 => -470..-330), excluding twin road bridges at z = 0 and z = -600
    if (x >= -470 && x <= -330 && Math.abs(z) <= 1600) {
      const onBridge0 = Math.abs(z - 0) < 15;
      const onBridge600 = Math.abs(z - -600) < 15;
      if (!onBridge0 && !onBridge600) return true;
    }

    // Block 3 ocean west of shoreline (excluding Sunset Marina pier at x in [-5860..-5750], z in [-411..-389])
    const coastX = GTA7.Block3 && typeof GTA7.Block3.COAST_X === 'number' ? GTA7.Block3.COAST_X : -5750;
    if (x < coastX - 55 && Math.abs(z) <= 2500) {
      const onPier = x >= coastX - 120 && Math.abs(z - -400) < 12;
      if (!onPier) return true;
    }

    return false;
  };

  // 5. Swimming + Floating Stalled Cars + Smooth Quad/Boat Handling
  const origGetSurface = GTA7.getSurfaceHeightAt;
  GTA7.getSurfaceHeightAt = function (x, z, currentY = 0) {
    const baseY = typeof origGetSurface === 'function' ? origGetSurface.call(this, x, z, currentY) : 0;
    if (baseY <= 0 && GTA7.isWaterAt(x, z)) {
      return -0.35; // Swim depth slightly submerged so player doesn't walk on water
    }
    return baseY;
  };

  // Prevent water-stalled cars from catching fire or exploding
  const origDamageVeh = GTA7.damageVehicle;
  if (typeof origDamageVeh === 'function') {
    GTA7.damageVehicle = function (veh, amount) {
      if (veh && veh.stalledInWater && veh.type !== 'boat') return;
      return origDamageVeh.apply(this, arguments);
    };
  }

  let lastTick = performance.now();
  setInterval(() => {
    if (!S || !S.player) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastTick) / 1000);
    lastTick = now;

    // Drive AudioEngine smoothly with real elapsed time
    if (GTA7.Audio && GTA7.Audio.unlocked && typeof GTA7.Audio.tick === 'function') {
      GTA7.Audio.tick();
    }

    const p = S.player;
    const k = S.keys || {};
    const inWater = !p.inVehicle && p.y <= 0.1 && GTA7.isWaterAt(p.x, p.z);

    if (inWater && !p.activeModal) {
      p.isFreefalling = false;
      p.parachuteOpen = false;
      p.vy = 0;
      p.y = -0.35 + Math.sin(now * 0.004) * 0.08;

      if (k['a'] || k['arrowleft']) p.yaw += p.turnSpeed * 0.75;
      if (k['d'] || k['arrowright']) p.yaw -= p.turnSpeed * 0.75;

      let swimDir = 0;
      if (k['w'] || k['arrowup']) swimDir += 1;
      if (k['s'] || k['arrowdown']) swimDir -= 0.5;

      if (swimDir !== 0) {
        const swimSpeed = p.speed * 0.52;
        const nx = p.x + Math.sin(p.yaw) * swimSpeed * swimDir;
        const nz = p.z + Math.cos(p.yaw) * swimSpeed * swimDir;
        if (!GTA7.collidesWithWorld(nx, nz, 1.3, true)) {
          p.x = nx;
          p.z = nz;
        }
        p.walkCycle += 0.16;
      }

      if (p.mesh) {
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y = p.yaw;
        p.mesh.rotation.x = swimDir > 0 ? 0.35 : 0.05;
        const rig = p.mesh.userData && p.mesh.userData.rig;
        if (rig) {
          const stroke = Math.sin(p.walkCycle * 1.4) * 0.7;
          rig.leftArm.rotation.x = -1.1 + stroke;
          rig.rightArm.rotation.x = -1.1 - stroke;
          rig.leftLeg.rotation.x = -stroke * 0.6;
          rig.rightLeg.rotation.x = stroke * 0.6;
        }
      }
    }

    // Smooth Quad & Boat tuning + floating dead cars in water
    if (Array.isArray(S.vehicles)) {
      for (const v of S.vehicles) {
        if (!v || v.exploded || !v.mesh) continue;
        const vInWater = GTA7.isWaterAt(v.x, v.z);

        if (v.type === 'boat') {
          if (v === p.inVehicle && !p.activeModal) {
            // Smooth acceleration, glide, and speed-linked rudder turn
            if (k['w'] || k['arrowup']) v.speed = Math.min(v.maxSpeed, v.speed + 0.028 * (dt * 60));
            else if (k['s'] || k['arrowdown']) v.speed = Math.max(-v.maxSpeed * 0.35, v.speed - 0.024 * (dt * 60));
            else v.speed *= Math.pow(0.986, dt * 60);

            if (k[' ']) v.speed *= Math.pow(0.93, dt * 60);

            const steerFactor = Math.min(1, Math.abs(v.speed) / 0.8 + 0.25);
            const dir = v.speed >= -0.02 ? 1 : -1;
            if (k['a'] || k['arrowleft']) v.yaw += 0.024 * steerFactor * dir;
            if (k['d'] || k['arrowright']) v.yaw -= 0.024 * steerFactor * dir;
          }
          if (vInWater) {
            v.y = Math.sin(now * 0.003 + v.x * 0.01) * 0.18;
            v.mesh.position.y = v.y;
          }
        } else if (v.type === 'quad') {
          if (v === p.inVehicle && !p.activeModal && !v.stalledInWater) {
            if (k['w'] || k['arrowup']) v.speed = Math.min(v.maxSpeed, v.speed + 0.068 * (dt * 60));
            else if (k['s'] || k['arrowdown']) v.speed = Math.max(-v.maxSpeed * 0.45, v.speed - 0.06 * (dt * 60));
            else v.speed *= Math.pow(0.968, dt * 60);

            if (k[' ']) v.speed *= Math.pow(0.78, dt * 60);

            const dir = v.speed >= 0 ? 1 : -1;
            if (k['a'] || k['arrowleft']) v.yaw += 0.056 * dir;
            if (k['d'] || k['arrowright']) v.yaw -= 0.056 * dir;
          }
        } else if (vInWater && !['plane', 'jet', 'helicopter'].includes(v.type)) {
          // Ground vehicles float on water, stall out, and do not explode
          v.stalledInWater = true;
          v.onFire = false;
          if (v.fireMesh && S.scene) {
            S.scene.remove(v.fireMesh);
            v.fireMesh = null;
          }
          v.speed *= Math.pow(0.88, dt * 60);
          v.y = 0.12 + Math.sin(now * 0.0035 + v.z * 0.02) * 0.1;
          v.mesh.position.y = v.y;
          v.mesh.rotation.z = Math.sin(now * 0.0025 + v.x * 0.02) * 0.05;
        }
      }
    }
  }, 16);
})();
