window.GTA7 = window.GTA7 || {};

(function () {
  const S = GTA7.State;

  ['detonateVehicle', 'triggerExplosion', 'updateGrenadesAndSmoke', 'spawnBullet'].forEach((fnName) => {
    const orig = GTA7[fnName];
    if (typeof orig === 'function') {
      GTA7[fnName] = function () {
        if (!GTA7.State || !GTA7.State.scene) return;
        return orig.apply(this, arguments);
      };
    }
  });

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
`;
  document.head.appendChild(fixStyle);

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

  GTA7.isWaterAt = function (x, z) {
    if (x >= -470 && x <= -330 && Math.abs(z) <= 1600) {
      const onBridge0 = Math.abs(z - 0) < 15;
      const onBridge600 = Math.abs(z - -600) < 15;
      if (!onBridge0 && !onBridge600) return true;
    }

    const coastX = GTA7.Block3 && typeof GTA7.Block3.COAST_X === 'number' ? GTA7.Block3.COAST_X : -5750;
    if (x < coastX - 55 && Math.abs(z) <= 2500) {
      const onPier = x >= coastX - 120 && Math.abs(z - -400) < 12;
      if (!onPier) return true;
    }

    return false;
  };

  GTA7.canFloatOnWater = function (vehType) {
    return vehType === 'boat' || vehType === 'jet';
  };

  const origGetSurface = GTA7.getSurfaceHeightAt;
  GTA7.getSurfaceHeightAt = function (x, z, currentY = 0) {
    const baseY = typeof origGetSurface === 'function' ? origGetSurface.call(this, x, z, currentY) : 0;
    if (baseY <= 0 && GTA7.isWaterAt(x, z)) {
      return -0.45;
    }
    return baseY;
  };

  const origDamageVeh = GTA7.damageVehicle;
  if (typeof origDamageVeh === 'function') {
    GTA7.damageVehicle = function (veh, amount) {
      if (veh && veh.stalledInWater && !GTA7.canFloatOnWater(veh.type)) return;
      return origDamageVeh.apply(this, arguments);
    };
  }

  let lastTick = performance.now();
  setInterval(() => {
    if (!S || !S.player) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastTick) / 1000);
    lastTick = now;

    if (GTA7.Audio && GTA7.Audio.unlocked && typeof GTA7.Audio.tick === 'function') {
      GTA7.Audio.tick();
    }

    const p = S.player;
    const k = S.keys || {};
    const inWater = !p.inVehicle && !p.isFreefalling && p.y <= 0.2 && GTA7.isWaterAt(p.x, p.z);

    if (inWater && !p.activeModal) {
      p.isSwimming = true;
      p.vy = 0;
      p.y = -0.45 + Math.sin(now * 0.004) * 0.08;

      if (p.mesh) {
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y = p.yaw;
      }
    }

    if (Array.isArray(S.vehicles)) {
      for (const v of S.vehicles) {
        if (!v || v.exploded || !v.mesh) continue;
        const vInWater = GTA7.isWaterAt(v.x, v.z) && (v.y || 0) <= 0.5;
        const canFloat = GTA7.canFloatOnWater(v.type);

        if (v.type === 'boat') {
          if (v === p.inVehicle && !p.activeModal) {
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
        } else if (v.type === 'jet' && vInWater) {
          v.stalledInWater = false;
          v.y = 0.25 + Math.sin(now * 0.003 + v.x * 0.01) * 0.14;
          v.mesh.position.y = v.y;
        } else if (v.type === 'quad') {
          if (!vInWater && v === p.inVehicle && !p.activeModal && !v.stalledInWater) {
            if (k['w'] || k['arrowup']) v.speed = Math.min(v.maxSpeed, v.speed + 0.068 * (dt * 60));
            else if (k['s'] || k['arrowdown']) v.speed = Math.max(-v.maxSpeed * 0.45, v.speed - 0.06 * (dt * 60));
            else v.speed *= Math.pow(0.968, dt * 60);

            if (k[' ']) v.speed *= Math.pow(0.78, dt * 60);

            const dir = v.speed >= 0 ? 1 : -1;
            if (k['a'] || k['arrowleft']) v.yaw += 0.056 * dir;
            if (k['d'] || k['arrowright']) v.yaw -= 0.056 * dir;
          }
        }

        if (vInWater && !canFloat) {
          v.stalledInWater = true;
          v.onFire = false;
          if (v.fireMesh && S.scene) {
            S.scene.remove(v.fireMesh);
            v.fireMesh = null;
          }
          v.speed = 0;
          v.y = 0.1 + Math.sin(now * 0.0035 + v.z * 0.02) * 0.08;
          v.mesh.position.y = v.y;
          v.mesh.rotation.z = Math.sin(now * 0.0025 + v.x * 0.02) * 0.04;
        }
      }
    }
  }, 16);
})();
