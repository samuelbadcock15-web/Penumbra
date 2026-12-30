function clearFogFromMaps(S) {
    if (S && S.scene) {
      S.scene.fog = null;
    }

    const radar = document.getElementById('radar-canvas');
    if (radar && radar.getContext) {
      const ctx = radar.getContext('2d');
      ctx.clearRect(0, 0, radar.width, radar.height);
    }

    const worldMap =
      document.getElementById('world-map-canvas') ||
      document.getElementById('map-canvas');
    if (worldMap && worldMap.getContext) {
      const ctx = worldMap.getContext('2d');
      ctx.clearRect(0, 0, worldMap.width, worldMap.height);
    }

    const fogOverlay =
      document.getElementById('world-map-fog') ||
      document.getElementById('minimap-fog-overlay');
    if (fogOverlay) {
      fogOverlay.style.display = 'none';
      fogOverlay.remove();
    }
  }

  function drawFogOnMaps() {
    const S = GTA7.State;
    if (!State.cataclysmTriggered) return;

    if (!State.fogCleared) {
      State.fogProgress = Math.min(1, State.fogProgress + CFG.fogSpreadSpeed);
      if (State.fogProgress >= 1) {
        State.fogCleared = true;
        State.fogProgress = 0;
        clearFogFromMaps(S);
        toast('FOG HAS INFECTED THE CITY — RADAR & WORLD MAP CLEARED');
        return;
      }
    } else {
      clearFogFromMaps(S);
      return;
    }

    if (S && S.scene && window.THREE) {
      if (!S.scene.fog) S.scene.fog = new THREE.FogExp2(0x1e293b, 0.002);
      if (S.scene.fog.density !== undefined) {
        S.scene.fog.density = Math.min(CFG.fogMaxDensity, 0.002 + State.fogProgress * CFG.fogMaxDensity);
      }
    }

    const radar = document.getElementById('radar-canvas');
    if (radar && radar.getContext) {
      const ctx = radar.getContext('2d');
      const r = (radar.width / 2) * State.fogProgress;
      ctx.save();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
      ctx.beginPath();
      ctx.arc(radar.width / 2, radar.height / 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
