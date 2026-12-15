window.GTA7 = window.GTA7 || {};

(function () {
  const container = document.getElementById('canvas-container');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.FogExp2(0x0f172a, 0.0016);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 1600);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Dynamic Sun & Ambient Lighting
  const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.65);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xffedd5, 1.25);
  sunLight.position.set(250, 420, 200);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 50;
  sunLight.shadow.camera.far = 1200;
  const d = 450;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  GTA7.collidesWithWorld = function (x, z, radius) {
    for (const c of GTA7.State.colliders) {
      if (Math.abs(x - c.x) < c.halfW + radius && Math.abs(z - c.z) < c.halfD + radius) {
        return true;
      }
    }
    return false;
  };

  function updateAtmosphere() {
    const S = GTA7.State;
    S.timeOfDay = (S.timeOfDay + 0.0015) % 24;
    const h = S.timeOfDay;

    if (h >= 6 && h < 17) {
      // Daytime
      scene.background.setHex(0x38bdf8);
      scene.fog.color.setHex(0x7dd3fc);
      sunLight.intensity = 1.3;
      sunLight.color.setHex(0xffffff);
    } else if (h >= 17 && h < 20) {
      // GTA 6/7 Vice-Neo Sunset
      scene.background.setHex(0x4c1d95);
      scene.fog.color.setHex(0x831843);
      sunLight.intensity = 1.05;
      sunLight.color.setHex(0xfb7185);
    } else {
      // Midnight Neon
      scene.background.setHex(0x050814);
      scene.fog.color.setHex(0x090d1f);
      sunLight.intensity = 0.35;
      sunLight.color.setHex(0x6366f1);
    }
  }

  function updatePlayerAndCamera() {
    const S = GTA7.State;
    const p = S.player;
    const k = S.keys;

    if (p.health <= 0) {
      p.health = 100;
      p.wantedLevel = 0;
      p.inVehicle = null;
      p.mesh.visible = true;
      p.x = 150;
      p.y = 0;
      p.z = -180;
      p.money = Math.max(0, p.money - 1000);
    }

    if (!p.insideHouse) {
      if (!p.inVehicle) {
        // 3D On-Foot Movement relative to camera yaw
        let forward = 0;
        let strafe = 0;
        if (k['w'] || k['arrowup']) forward += 1;
        if (k['s'] || k['arrowdown']) forward -= 1;
        if (k['a'] || k['arrowleft']) strafe += 1;
        if (k['d'] || k['arrowright']) strafe -= 1;

        if (forward !== 0 || strafe !== 0) {
          const moveAngle = S.mouse.yaw + Math.atan2(strafe, forward);
          p.yaw = moveAngle;
          const nx = p.x + Math.sin(moveAngle) * p.speed;
          const nz = p.z + Math.cos(moveAngle) * p.speed;

          if (!GTA7.collidesWithWorld(nx, nz, 1.5)) {
            p.x = nx;
            p.z = nz;
          }
        }

        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y = p.yaw;
      } else {
        // 3D Driving & Flying
        const v = p.inVehicle;
        const accel = v.type === 'plane' ? 0.032 : 0.045;

        if (k['w'] || k['arrowup']) v.speed = Math.min(v.maxSpeed, v.speed + accel);
        else if (k['s'] || k['arrowdown']) v.speed = Math.max(-v.maxSpeed * 0.4, v.speed - accel);
        else v.speed *= 0.97;

        if (k[' '] && v.type !== 'plane') v.speed *= 0.85;

        if (Math.abs(v.speed) > 0.05) {
          const turnRate = v.type === 'plane' ? 0.022 : 0.042;
          const dir = v.speed >= 0 ? 1 : -1;
          if (k['a'] || k['arrowleft']) v.yaw += turnRate * dir;
          if (k['d'] || k['arrowright']) v.yaw -= turnRate * dir;
        }

        // Plane 3D Flight Altitude & Pitch
        if (v.type === 'plane') {
          if (v.speed > 1.6 && k[' ']) v.y = Math.min(260, v.y + 0.85);
          if (k['shift'] && v.y > 0) v.y = Math.max(0, v.y - 0.85);
          if (v.speed < 1.3 && v.y > 0) v.y = Math.max(0, v.y - 0.6);
        }

        const nx = v.x + Math.sin(v.yaw) * v.speed;
        const nz = v.z + Math.cos(v.yaw) * v.speed;

        if (v.y > 25 || !GTA7.collidesWithWorld(nx, nz, 3.5)) {
          v.x = nx;
          v.z = nz;
        } else {
          v.speed *= -0.35;
        }

        v.mesh.position.set(v.x, v.y, v.z);
        v.mesh.rotation.y = v.yaw;
        p.x = v.x;
        p.y = v.y;
        p.z = v.z;
      }
    }

    // 3rd-Person Chase / Orbit Camera
    const targetX = p.x;
    const targetY = p.y + (p.inVehicle ? 3.5 : 2.8);
    const targetZ = p.z;

    const camDist = p.inVehicle ? (p.inVehicle.type === 'plane' ? 42 : 22) : 13;
    const effectiveYaw = p.inVehicle && !S.mouse.isDown ? p.inVehicle.yaw + Math.PI : S.mouse.yaw + Math.PI;

    const camX = targetX + Math.sin(effectiveYaw) * Math.cos(S.mouse.pitch) * camDist;
    const camY = targetY + Math.sin(S.mouse.pitch) * camDist;
    const camZ = targetZ + Math.cos(effectiveYaw) * Math.cos(S.mouse.pitch) * camDist;

    camera.position.lerp(new THREE.Vector3(camX, Math.max(1.5, camY), camZ), 0.14);
    camera.lookAt(targetX, targetY, targetZ);
  }

  function updateHUD() {
    const S = GTA7.State;
    const p = S.player;

    document.getElementById('district-name').textContent = GTA7.getDistrictName(p.x, p.z);
    document.getElementById('money-display').textContent = `$${p.money.toLocaleString()}`;
    document.getElementById('health-bar').style.width = `${(p.health / p.maxHealth) * 100}%`;

    const hrs = Math.floor(S.timeOfDay).toString().padStart(2, '0');
    const mins = Math.floor((S.timeOfDay % 1) * 60).toString().padStart(2, '0');
    const phase = S.timeOfDay >= 6 && S.timeOfDay < 17 ? 'DAY' : S.timeOfDay < 20 ? 'SUNSET' : 'NEON NIGHT';
    document.getElementById('time-display').textContent = `${hrs}:${mins} • ${phase}`;

    document.getElementById('wanted-stars').textContent =
      '★'.repeat(p.wantedLevel) + '☆'.repeat(5 - p.wantedLevel);

    if (p.inVehicle) {
      const mph = Math.round(Math.abs(p.inVehicle.speed) * 65);
      const alt = p.inVehicle.type === 'plane' ? ` • ALT ${Math.round(p.inVehicle.y * 10)} FT` : '';
      document.getElementById('vehicle-info').textContent = `${p.inVehicle.name.toUpperCase()} • ${mph} MPH${alt}`;
    } else {
      document.getElementById('vehicle-info').textContent = 'ON FOOT';
    }

    // Contextual Interaction Prompt
    const banner = document.getElementById('prompt-banner');
    let promptText = '';
    if (!p.inVehicle && !p.insideHouse) {
      for (const h of S.houses) {
        if (Math.hypot(p.x - h.doorX, p.z - h.doorZ) < 6) {
          promptText = `Press [E] to Enter ${h.name}`;
          break;
        }
      }
      if (!promptText) {
        for (const v of S.vehicles) {
          if (Math.hypot(v.x - p.x, v.z - p.z) < 11) {
            promptText = `Press [E] to Board ${v.name}`;
            break;
          }
        }
      }
    }

    if (promptText) {
      banner.textContent = promptText;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    updateAtmosphere();
    updatePlayerAndCamera();
    GTA7.updateStreetLife();
    updateHUD();
    renderer.render(scene, camera);
  }

  GTA7.initWorld(scene);
  animate();
})();
