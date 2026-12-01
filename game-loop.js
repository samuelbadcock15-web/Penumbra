window.GTA7 = window.GTA7 || {};

(function () {
  const container = document.getElementById('canvas-container');
  const hud = document.getElementById('hud');

  if (!window.THREE || !container) {
    if (container) {
      container.innerHTML = '<div style="padding:24px;color:#fff;">Three.js failed to load. Check internet connection or script order.</div>';
    }
    return;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.FogExp2(0x1b1438, 0.0014);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 1800);
  GTA7.State.camera = camera;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const radarCanvas = document.createElement('canvas');
  radarCanvas.id = 'radar-canvas';
  radarCanvas.width = 176;
  radarCanvas.height = 176;
  if (hud) hud.appendChild(radarCanvas);
  const rCtx = radarCanvas.getContext('2d');

  const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e1b4b, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffedd5, 1.45);
  sunLight.position.set(260, 440, 210);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 50;
  sunLight.shadow.camera.far = 1300;
  const d = 480;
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

  GTA7.collidesWithWorld = function (x, z, radius, ignoreRoof = false) {
    for (const c of GTA7.State.colliders) {
      if (Math.abs(x - c.x) < c.halfW + radius && Math.abs(z - c.z) < c.halfD + radius) {
        return true;
      }
    }
    if (!ignoreRoof) {
      for (const r of GTA7.State.roofs) {
        if (Math.abs(x - r.x) < r.halfW + radius * 0.4 && Math.abs(z - r.z) < r.halfD + radius * 0.4) {
          return true;
        }
      }
    }
    return false;
  };

  GTA7.getSurfaceHeightAt = function (x, z, currentY = 0) {
    let bestY = 0;
    for (const r of GTA7.State.roofs) {
      if (Math.abs(x - r.x) <= r.halfW && Math.abs(z - r.z) <= r.halfD) {
        if (currentY >= r.topY - 3.5 && r.topY > bestY) {
          bestY = r.topY;
        }
      }
    }
    return bestY;
  };

  GTA7.collidesWithVehicles = function (x, z, radius, excludeVeh) {
    for (const v of GTA7.State.vehicles) {
      if (v === excludeVeh || v.exploded) continue;
      if (Math.abs(v.y - (excludeVeh ? excludeVeh.y : 0)) > 4) continue;
      const vRad = v.type === 'tram' ? 5.5 : v.type === 'bus' || v.type === 'tank' ? 4.5 : 3.4;
      if (Math.hypot(x - v.x, z - v.z) < radius + vRad) {
        return v;
      }
    }
    return null;
  };

  GTA7.isAboveRoofHeight = function (x, z, y, clearance = 2) {
    for (const r of GTA7.State.roofs) {
      if (Math.abs(x - r.x) <= r.halfW && Math.abs(z - r.z) <= r.halfD) {
        if (y > r.topY + clearance) return true;
      }
    }
    return false;
  };

  function updateAtmosphere() {
    const S = GTA7.State;
    S.timeOfDay = (S.timeOfDay + 0.0015) % 24;
    const h = S.timeOfDay;
    const isNight = h < 6 || h >= 20;

    if (h >= 6 && h < 17) {
      scene.background.setHex(0x38bdf8);
      scene.fog.color.setHex(0x93c5fd);
      if (S.skyDome) S.skyDome.material.color.setHex(0x0284c7);
      sunLight.intensity = 1.5;
      sunLight.color.setHex(0xfffbeb);
      hemiLight.intensity = 0.9;
    } else if (h >= 17 && h < 20) {
      scene.background.setHex(0x581c87);
      scene.fog.color.setHex(0x9d174d);
      if (S.skyDome) S.skyDome.material.color.setHex(0x4c1d95);
      sunLight.intensity = 1.25;
      sunLight.color.setHex(0xff7eb3);
      hemiLight.intensity = 0.7;
    } else {
      scene.background.setHex(0x050816);
      scene.fog.color.setHex(0x0b1026);
      if (S.skyDome) S.skyDome.material.color.setHex(0x040714);
      sunLight.intensity = 0.42;
      sunLight.color.setHex(0x818cf8);
      hemiLight.intensity = 0.55;
    }

    if (S.streetLamps) {
      for (const lamp of S.streetLamps) {
        if (lamp.userData.bulb) {
          lamp.userData.bulb.material.color.setHex(isNight ? 0xfef08a : 0x64748b);
        }
      }
    }
  }

  function updateUnmannedAircraft() {
    const S = GTA7.State;
    for (const v of S.vehicles) {
      if (v === S.player.inVehicle || v.exploded) continue;
      if ((v.type === 'helicopter' || v.type === 'jet' || v.type === 'plane') && v.y > 0) {
        v.speed *= 0.985;
        v.x += Math.sin(v.yaw) * v.speed;
        v.z += Math.cos(v.yaw) * v.speed;
        v.y = Math.max(0, v.y - 0.75);
        v.mesh.position.set(v.x, v.y, v.z);
      }
    }
  }

  function updateBurningVehicles() {
    const S = GTA7.State;
    for (const v of S.vehicles) {
      if (!v.onFire || v.exploded) continue;

      if (!v.fireMesh) {
        const flameMat = new THREE.MeshBasicMaterial({
          color: 0xff5500,
          transparent: true,
          opacity: 0.85
        });
        v.fireMesh = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5.5, 10), flameMat);
        v.fireMesh.position.set(v.x, (v.y || 0) + 3.2, v.z);
        S.scene.add(v.fireMesh);
      }

      v.burnTimer--;
      v.fireMesh.position.set(v.x, (v.y || 0) + 3.2 + Math.sin(S.sirenTick * 0.5) * 0.4, v.z);
      const pulse = 0.85 + Math.sin(S.sirenTick * 0.6) * 0.35;
      v.fireMesh.scale.set(pulse, pulse, pulse);
      v.fireMesh.material.color.setHex(S.sirenTick % 6 < 3 ? 0xff4500 : 0xfacc15);

      if (v.burnTimer <= 0 && typeof GTA7.detonateVehicle === 'function') {
        GTA7.detonateVehicle(v);
      }
    }
  }

  function updatePlayerAndCamera() {
    const S = GTA7.State;
    const p = S.player;
    const k = S.keys;

    if (p.fireCooldown > 0) p.fireCooldown--;

    if (p.health <= 0) {
      p.health = 100;
      p.armor = 0;
      p.wantedLevel = 0;
      S.pendingDispatch = null;
      p.inVehicle = null;
      p.isFreefalling = false;
      p.parachuteOpen = false;
      if (p.parachuteMesh) p.parachuteMesh.visible = false;
      p.mesh.visible = true;
      p.mesh.rotation.x = 0;
      p.x = 150;
      p.y = 0;
      p.z = -180;
      p.money = Math.max(0, p.money - 1000);
    }

    if (!p.activeModal) {
      if (p.isFreefalling) {
        if (k['a'] || k['arrowleft']) p.yaw += 0.04;
        if (k['d'] || k['arrowright']) p.yaw -= 0.04;

        let forwardGlide = p.parachuteOpen ? 0.55 : 0.35;
        if (k['w'] || k['arrowup']) forwardGlide = p.parachuteOpen ? 1.15 : 0.75;
        if (k['s'] || k['arrowdown']) forwardGlide = p.parachuteOpen ? 0.15 : 0.1;

        p.x += Math.sin(p.yaw) * forwardGlide;
        p.z += Math.cos(p.yaw) * forwardGlide;

        if (p.parachuteOpen) {
          p.vy = -0.32;
          p.mesh.rotation.x = 0.12;
        } else {
          p.vy = Math.max(-2.4, p.vy - 0.045);
          p.mesh.rotation.x = 1.15;
        }

        const prevY = p.y;
        p.y += p.vy;
        const floorY = GTA7.getSurfaceHeightAt(p.x, p.z, prevY);

        if (p.y <= floorY) {
          p.y = floorY;
          if (!p.parachuteOpen && Math.abs(p.vy) > 1.1) {
            p.health = Math.max(0, p.health - 75);
          }
          p.isFreefalling = false;
          p.parachuteOpen = false;
          p.vy = 0;
          p.mesh.rotation.x = 0;
          if (p.parachuteMesh) p.parachuteMesh.visible = false;
        }

        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y = p.yaw;
      } else if (!p.inVehicle) {
        p.mesh.rotation.x = 0;
        if (k['a'] || k['arrowleft']) p.yaw += p.turnSpeed;
        if (k['d'] || k['arrowright']) p.yaw -= p.turnSpeed;

        let moveDir = 0;
        if (k['w'] || k['arrowup']) moveDir += 1;
        if (k['s'] || k['arrowdown']) moveDir -= 0.65;

        if (moveDir !== 0) {
          const nx = p.x + Math.sin(p.yaw) * p.speed * moveDir;
          const nz = p.z + Math.cos(p.yaw) * p.speed * moveDir;

          if (!GTA7.collidesWithWorld(nx, nz, 1.3, true) && !GTA7.collidesWithVehicles(nx, nz, 1.1, null)) {
            p.x = nx;
            p.z = nz;
          }
          p.walkCycle += 0.24;
        } else {
          p.walkCycle = 0;
        }

        const supportY = GTA7.getSurfaceHeightAt(p.x, p.z, p.y + 1);
        if (p.y > supportY + 0.25) {
          p.isFreefalling = true;
          p.parachuteOpen = false;
          p.vy = -0.15;
        } else {
          p.y = supportY;
        }

        const rig = p.mesh.userData.rig;
        if (rig) {
          const swing = moveDir !== 0 ? Math.sin(p.walkCycle) * 0.65 : 0;
          rig.leftLeg.rotation.x = swing;
          rig.rightLeg.rotation.x = -swing;
          rig.leftArm.rotation.x = -swing * 0.75;
          rig.rightArm.rotation.x = p.currentWeapon !== 'fists' ? -1.4 : swing * 0.75;
          rig.rightArm.rotation.z = 0;
          rig.leftArm.rotation.z = 0;

          if (rig.rightArm.userData.gunMesh) {
            rig.rightArm.userData.gunMesh.visible = p.currentWeapon !== 'fists';
          }

          if (p.meleeTimer > 0) {
            p.meleeTimer--;
            if (p.meleeType === 'punch') {
              const punchArc = Math.sin
