window.GTA7 = window.GTA7 || {};

(function () {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  GTA7.collidesWithBuilding = function (x, y, radius) {
    for (const b of GTA7.State.buildings) {
      if (
        x + radius > b.x &&
        x - radius < b.x + b.w &&
        y + radius > b.y &&
        y - radius < b.y + b.h
      ) {
        return true;
      }
    }
    return false;
  };

  function updatePlayer() {
    const S = GTA7.State;
    const p = S.player;
    const k = S.keys;

    if (p.health <= 0) {
      // Respawn at Hospital
      p.health = 100;
      p.wantedLevel = 0;
      p.inVehicle = null;
      p.x = 2040;
      p.y = 750;
      p.money = Math.max(0, p.money - 500);
    }

    if (!p.inVehicle) {
      // On-foot movement
      let dx = 0;
      let dy = 0;
      if (k['w'] || k['arrowup']) dy -= 1;
      if (k['s'] || k['arrowdown']) dy += 1;
      if (k['a'] || k['arrowleft']) dx -= 1;
      if (k['d'] || k['arrowright']) dx += 1;

      if (dx !== 0 || dy !== 0) {
        p.angle = Math.atan2(dy, dx);
        const nx = p.x + Math.cos(p.angle) * p.speed;
        const ny = p.y + Math.sin(p.angle) * p.speed;
        if (!GTA7.collidesWithBuilding(nx, ny, 10)) {
          p.x = Math.max(50, Math.min(S.worldWidth - 50, nx));
          p.y = Math.max(50, Math.min(S.worldHeight - 50, ny));
        }
      }
    } else {
      // Driving / Flying vehicle
      const v = p.inVehicle;
      const accel = v.type === 'plane' ? 0.16 : 0.28;

      if (k['w'] || k['arrowup']) v.speed = Math.min(v.maxSpeed, v.speed + accel);
      else if (k['s'] || k['arrowdown']) v.speed = Math.max(-v.maxSpeed * 0.4, v.speed - accel);
      else v.speed *= 0.96;

      if (k[' ']) v.speed *= 0.85;

      // Steering (Tram stays locked to rails if near track, otherwise free steering)
      if (Math.abs(v.speed) > 0.2) {
        const turnRate = v.type === 'plane' ? 0.025 : 0.048;
        const dir = v.speed >= 0 ? 1 : -1;
        if (k['a'] || k['arrowleft']) v.angle -= turnRate * dir;
        if (k['d'] || k['arrowright']) v.angle += turnRate * dir;
      }

      // Plane takeoff altitude based on speed
      if (v.type === 'plane') {
        v.altitude = v.speed > 9 ? Math.min(40, (v.speed - 9) * 8) : 0;
      }

      const nx = v.x + Math.cos(v.angle) * v.speed;
      const ny = v.y + Math.sin(v.angle) * v.speed;

      // Planes fly over buildings once airborne
      if (v.altitude > 15 || !GTA7.collidesWithBuilding(nx, ny, v.width * 0.5)) {
        v.x = Math.max(60, Math.min(S.worldWidth - 60, nx));
        v.y = Math.max(60, Math.min(S.worldHeight - 60, ny));
      } else {
        v.speed *= -0.4;
      }

      p.x = v.x;
      p.y = v.y;
    }

    // Smooth camera follow
    S.camera.x = p.x - canvas.width / 2;
    S.camera.y = p.y - canvas.height / 2;
  }

  function updateHUD() {
    const S = GTA7.State;
    const p = S.player;

    document.getElementById('district-name').textContent = GTA7.getDistrictName(p.x, p.y);
    document.getElementById('money-display').textContent = `$${p.money.toLocaleString()}`;
    document.getElementById('health-bar').style.width = `${(p.health / p.maxHealth) * 100}%`;

    const stars = '★'.repeat(p.wantedLevel) + '☆'.repeat(5 - p.wantedLevel);
    document.getElementById('wanted-stars').textContent = stars;

    const vehText = p.inVehicle
      ? `${p.inVehicle.name.toUpperCase()} (${Math.round(Math.abs(p.inVehicle.speed) * 12)} MPH)`
      : 'ON FOOT (Press E near vehicle)';
    document.getElementById('vehicle-info').textContent = vehText;
  }

  function drawWorld() {
    const S = GTA7.State;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-S.camera.x, -S.camera.y);

    // Grass / Base terrain
    ctx.fillStyle = '#1e2923';
    ctx.fillRect(0, 0, S.worldWidth, S.worldHeight);

    // Airport Tarmac & Runway
    ctx.fillStyle = '#27272a';
    ctx.fillRect(2700, 300, 1150, 2400);
    // Main Runway
    ctx.fillStyle = '#18181b';
    ctx.fillRect(3250, 420, 200, 2150);
    ctx.strokeStyle = '#f8fafc';
    ctx.setLineDash([35, 35]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(3350, 450);
    ctx.lineTo(3350, 2540);
    ctx.stroke();
    ctx.setLineDash([]);

    // City Roads
    for (const r of S.roads) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(r.x, r.y, r.w, r.h);

      // Center yellow dashed line
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 18]);
      ctx.beginPath();
      if (r.dir === 'H') {
        ctx.moveTo(r.x, r.y + r.h / 2);
        ctx.lineTo(r.x + r.w, r.y + r.h / 2);
      } else {
        ctx.moveTo(r.x + r.w / 2, r.y);
        ctx.lineTo(r.x + r.w / 2, r.y + r.h);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Tram Rails
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    S.tramTrack.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.stroke();

    // Tram Stations
    for (const st of S.tramStations) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(st.x, st.y, st.w, st.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('TRAM STOP', st.x + 6, st.y + 18);
    }

    // Buildings & Houses
    for (const b of S.buildings) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(b.x + 8, b.y + 8, b.w, b.h);

      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(b.name, b.x + 12, b.y + 24);
    }

    // Pedestrians
    for (const ped of S.pedestrians) {
      ctx.save();
      ctx.translate(ped.x, ped.y);
      if (ped.state === 'injured') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = ped.color;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Vehicles
    for (const v of S.vehicles) {
      ctx.save();
      const scale = 1 + (v.altitude || 0) * 0.015;
      ctx.translate(v.x, v.y);
      ctx.scale(scale, scale);
      ctx.rotate(v.angle);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-v.length / 2 + 5, -v.width / 2 + 5, v.length, v.width);

      // Body
      ctx.fillStyle = v.color;
      ctx.fillRect(-v.length / 2, -v.width / 2, v.length, v.width);

      // Plane wings
      if (v.type === 'plane') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-15, -v.width * 1.1, 32, v.width * 2.2);
      }

      // Windshield
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(v.length * 0.15, -v.width * 0.38, v.length * 0.22, v.width * 0.76);

      // Flashing Sirens (Police & Ambulance)
      if (v.sirenOn) {
        const flash = Math.floor(S.sirenTick / 8) % 2 === 0;
        ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
        ctx.fillRect(-4, -v.width * 0.35, 8, v.width * 0.7);
      }

      ctx.restore();
    }

    // Player (if on foot)
    if (!S.player.inVehicle) {
      ctx.save();
      ctx.translate(S.player.x, S.player.y);
      ctx.rotate(S.player.angle);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function loop() {
    updatePlayer();
    GTA7.updateStreetLife();
    updateHUD();
    drawWorld();
    requestAnimationFrame(loop);
  }

  GTA7.initWorld();
  loop();
})();
