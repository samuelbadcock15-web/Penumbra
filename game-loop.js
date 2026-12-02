window.GTA7 = window.GTA7 || {};

GTA7.collidesWithWorld = function (x, z, radius = 1.5, checkVehicles = false) {
  const S = GTA7.State;

  // Expanded world boundary across Block 1 (+740), Block 2 (-3420), and Block 3 (-6600)
  if (Math.abs(z) > 2420 || x > 740 || x < -6620) return true;

  // Keep land/road/dune colliders from blocking boats deep out on the Block 3 ocean bay
  const inDeepOcean = GTA7.Block3 && typeof GTA7.Block3.COAST_X === 'number' && x < GTA7.Block3.COAST_X - 55;
  const p = S.player;
  const isDrivingBoat = checkVehicles && p && p.inVehicle && p.inVehicle.type === 'boat';
  if (inDeepOcean && isDrivingBoat) return false;

  for (const c of S.colliders) {
    const closestX = Math.max(c.x - c.halfW, Math.min(x, c.x + c.halfW));
    const closestZ = Math.max(c.z - c.halfD, Math.min(z, c.z + c.halfD));
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < radius * radius) {
      return true;
    }
  }

  if (checkVehicles) {
    const ignoreVeh = p ? p.inVehicle : null;
    for (const v of S.vehicles) {
      if (v === ignoreVeh || v.exploded) continue;
      if ((v.y || 0) > 2.5) continue;
      if (v.type === 'boat' && !isDrivingBoat) continue;
      const vRad =
        v.type === 'tank' ? 4.8 : v.type === 'bus' || v.type === 'tram' ? 4.4 : v.type === 'quad' ? 2.4 : 3.2;
      if (Math.hypot(x - v.x, z - v.z) < radius + vRad * 0.72) {
        return true;
      }
    }
  }

  return false;
};

GTA7.getSurfaceHeightAt = function (x, z, currentY = 0) {
  const S = GTA7.State;
  if (currentY > 2.5) {
    for (const r of S.roofs) {
      if (Math.abs(x - r.x) <= r.halfW && Math.abs(z - r.z) <= r.halfD && currentY >= r.topY - 2) {
        return r.topY;
      }
    }
  }
  return 0;
};

GTA7.startGameLoop = function () {
  const S = GTA7.State;
  const p = S.player;

  const container = document.getElementById('canvas-container');
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x181c28, 0.0011);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 2600);
  S.camera = camera;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.62);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.55);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
  dirLight.position.set(160, 260, 140);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.near = 20;
  dirLight.shadow.camera.far = 750;
  const d = 220;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);
  scene.add(dirLight.target);

  GTA7.initWorld(scene);
  if (GTA7.Audio && typeof GTA7.Audio.init === 'function') {
    GTA7.Audio.init();
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    S.keys[k] = true;

    if (k === 'r') {
      GTA7.handleInteract();
      return;
    }

    if (p.activeModal) return;

    if (k === 'q') GTA7.triggerMelee('punch');
    if (k === 'e') GTA7.triggerMelee('kick');
    if (k === 'f') GTA7.firePlayerWeapon();
    if (k === 'g') GTA7.throwGrenade();

    if (k === '1') p.currentWeapon = 'fists';
    if (k === '2' && p.weapons.includes('pistol')) p.currentWeapon = 'pistol';
    if (k === '3' && p.weapons.includes('shotgun')) p.currentWeapon = 'shotgun';
    if (k === '4' && p.weapons.includes('rifle')) p.currentWeapon = 'rifle';
    if (k === '5') {
      if (p.weapons.includes('sniper') || p.weapons.includes('rpg')) {
        if (p.currentWeapon === 'sniper' && p.weapons.includes('rpg')) {
          p.currentWeapon = 'rpg';
        } else if (p.weapons.includes('sniper')) {
          p.currentWeapon = 'sniper';
        } else if (p.weapons.includes('rpg')) {
          p.currentWeapon = 'rpg';
        }
      } else {
        const order = ['frag', 'flash', 'smoke'];
        const idx = order.indexOf(p.currentThrowable);
        p.currentThrowable = order[(idx + 1) % order.length];
      }
    }

    if (k === 'v' && GTA7.Audio) {
      GTA7.Audio.cycleStation();
    }
    if (k === 'h' && p.inVehicle && GTA7.Audio) {
      GTA7.Audio.playHorn(p.inVehicle.type);
    }
    if (k === 'm' && GTA7.Audio) {
      GTA7.Audio.toggleMute();
    }
  });

  window.addEventListener('keyup', (e) => {
    S.keys[e.key.toLowerCase()] = false;
  });

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();

  const updatePointerNDC = (clientX, clientY) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    S.mouse.ndcX = ndcX;
    S.mouse.ndcY = ndcY;
    S.mouse.hasMoved = true;
    return { ndcX, ndcY };
  };

  renderer.domElement.addEventListener('pointermove', (e) => {
    updatePointerNDC(e.clientX, e.clientY);
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const aimNDC = updatePointerNDC(e.clientX, e.clientY);
    if (GTA7.Audio) GTA7.Audio.unlock();
    if (p.activeModal || p.isFreefalling) return;

    if (!p.inVehicle && aimNDC && window.THREE) {
      pointerNDC.set(aimNDC.ndcX, aimNDC.ndcY);
      raycaster.setFromCamera(pointerNDC, camera);
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(p.y + 1.5));
      const hitPt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
        const dx = hitPt.x - p.x;
        const dz = hitPt.z - p.z;
        if (Math.hypot(dx, dz) > 0.25) {
          p.yaw = Math.atan2(dx, dz);
          p.mesh.rotation.y = p.yaw;
        }
      }
    }

    S.mouse.down = true;
    GTA7.firePlayerWeapon(aimNDC);
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) S.mouse.down = false;
  });

  window.addEventListener('blur', () => {
    S.mouse.down = false;
    S.keys = {};
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function updateLightingAndSky() {
    S.timeOfDay = (S.timeOfDay + 0.0022) % 24;
    const t = S.timeOfDay;

    let skyTopHex, skyHorizonHex, lightHex, lightIntensity, ambIntensity, fogHex;
    if (t >= 6 && t < 17) {
      skyTopHex = 0x1d4ed8;
      skyHorizonHex = 0x93c5fd;
      lightHex = 0xfffbeb;
      lightIntensity = 1.45;
      ambIntensity = 0.72;
      fogHex = 0x7dd3fc;
    } else if ((t >= 17 && t < 20) || (t >= 5 && t < 6)) {
      skyTopHex = 0x311042;
      skyHorizonHex = 0xf97316;
      lightHex = 0xfdba74;
      lightIntensity = 1.15;
      ambIntensity = 0.56;
      fogHex = 0x6b21a8;
    } else {
      skyTopHex = 0x030712;
      skyHorizonHex = 0x172554;
      lightHex = 0x93c5fd;
      lightIntensity = 0.72;
      ambIntensity = 0.42;
      fogHex = 0x090d16;
    }

    if (S.skyDome && S.skyDome.material && S.skyDome.material.uniforms) {
      S.skyDome.material.uniforms.topColor.value.setHex(skyTopHex);
      S.skyDome.material.uniforms.bottomColor.value.setHex(skyHorizonHex);
    }
    scene.fog.color.setHex(fogHex);
    dirLight.color.setHex(lightHex);
    dirLight.intensity = lightIntensity;
    ambientLight.intensity = ambIntensity;

    const sunAngle = ((t - 6) / 24) * Math.PI * 2;
    const sunX = p.x + Math.cos(sunAngle) * 240;
    const sunY = Math.max(35, Math.sin(sunAngle) * 260);
    const sunZ = p.z + Math.sin(sunAngle) * 180;
    dirLight.position.set(sunX, sunY, sunZ);
    dirLight.target.position.set(p.x, 0, p.z);
    dirLight.target.updateMatrixWorld();
  }

  function updatePlayerAndVehicle() {
    if (p.fireCooldown > 0) p.fireCooldown--;
    if (p.meleeTimer > 0) p.meleeTimer--;

    if (p.health <= 0) {
      p.health = p.maxHealth;
      p.armor = 0;
      p.wantedLevel = 0;
      p.inVehicle = null;
      p.isFreefalling = false;
      p.parachuteOpen = false;
      if (p.parachuteMesh) p.parachuteMesh.visible = false;
      p.x = 200;
      p.z = -155;
      p.y = 0;
      p.mesh.visible = true;
      if (typeof GTA7.resetPoliceAfterDeath === 'function') {
        GTA7.resetPoliceAfterDeath();
      }
      GTA7.closeAllModals();
      return;
    }

    if (p.activeModal) return;

    if (S.mouse.down && !p.inVehicle && !p.isFreefalling) {
      GTA7.firePlayerWeapon();
    }

    if (p.isFreefalling) {
      const fallGravity = p.parachuteOpen ? -0.012 : -0.028;
      p.vy = Math.max(p.parachuteOpen ? -0.35 : -1.55, p.vy + fallGravity);
      p.y += p.vy;

      const driftSpeed = p.parachuteOpen ? 0.52 : 0.72;
      if (S.keys['w']) p.yaw = 0;
      if (S.keys['s']) p.yaw = Math.PI;
      if (S.keys['a']) p.yaw = Math.PI / 2;
      if (S.keys['d']) p.yaw = -Math.PI / 2;

      if (S.keys['w'] || S.keys['s'] || S.keys['a'] || S.keys['d']) {
        const nx = p.x + Math.sin(p.yaw) * driftSpeed;
        const nz = p.z + Math.cos(p.yaw) * driftSpeed;
        if (!GTA7.collidesWithWorld(nx, nz, 1.4, false)) {
          p.x = nx;
          p.z = nz;
        }
      }

      const groundY = GTA7.getSurfaceHeightAt(p.x, p.z, 0);
      if (p.y <= groundY) {
        p.y = groundY;
        if (!p.parachuteOpen && p.vy < -0.95) {
          p.health = Math.max(0, p.health - 45);
        }
        p.isFreefalling = false;
        p.parachuteOpen = false;
        p.vy = 0;
        if (p.parachuteMesh) p.parachuteMesh.visible = false;
      }

      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.y = p.yaw;
      return;
    }

    if (p.inVehicle) {
      const v = p.inVehicle;
      v.aiState = 'player_driven';
      const isAircraft = v.type === 'plane' || v.type === 'jet' || v.type === 'helicopter';

      if (v.type === 'tank' && (v.fireCooldown || 0) > 0) {
        v.fireCooldown--;
      }

      if (isAircraft) {
        const accel = v.type === 'jet' ? 0.095 : v.type === 'plane' ? 0.07 : 0.065;
        const turnRate = v.type === 'helicopter' ? 0.042 : 0.032;

        if (S.keys['w']) v.speed = Math.min(v.maxSpeed, v.speed + accel);
        else if (S.keys['s']) v.speed = Math.max(-v.maxSpeed * 0.35, v.speed - accel * 0.85);
        else v.speed *= 0.988;

        if (Math.abs(v.speed) > 0.05 || v.type === 'helicopter') {
          if (S.keys['a']) v.yaw += turnRate;
          if (S.keys['d']) v.yaw -= turnRate;
        }

        if (S.keys['q']) v.y = Math.min(260, v.y + 1.35);
        if (S.keys['e']) v.y = Math.max(0, v.y - 1.35);

        if (v.type === 'plane' || v.type === 'jet') {
          const minFlightSpeed = 0.75;
          if (v.y > 2 && Math.abs(v.speed) < minFlightSpeed) {
            v.speed = minFlightSpeed;
          }
          if (v.y > 1.5 && Math.abs(v.speed) >= minFlightSpeed && !S.keys['q'] && !S.keys['e']) {
            v.y = Math.min(260, v.y + Math.abs(v.speed) * 0.14);
          }
          if (v.y > 0 && Math.abs(v.speed) < minFlightSpeed * 0.7) {
            v.y = Math.max(0, v.y - 0.65);
          }
        }

        const nx = v.x + Math.sin(v.yaw) * v.speed;
        const nz = v.z + Math.cos(v.yaw) * v.speed;
        if (v.y > 3 || !GTA7.collidesWithWorld(nx, nz, 4.5, false)) {
          v.x = Math.max(-6580, Math.min(720, nx));
          v.z = Math.max(-2380, Math.min(2380, nz));
        } else {
          v.speed *= -0.25;
        }

        if (v.y <= 0.2 && Math.abs(v.speed) > 0.1) {
          v.y = 0;
        }
      } else {
        const isQuad = v.type === 'quad';
        const isBoat = v.type === 'boat';
        const accel = isQuad ? 0.075 : isBoat ? 0.062 : 0.055;
        const turnRate = isQuad ? 0.055 : isBoat ? 0.036 : 0.045;

        if (S.keys['w']) v.speed = Math.min(v.maxSpeed, v.speed + accel);
        else if (S.keys['s']) v.speed = Math.max(-v.maxSpeed * 0.5, v.speed - accel);
        else v.speed *= 0.94;

        if (Math.abs(v.speed) > 0.04) {
          const dir = v.speed >= 0 ? 1 : -1;
          if (S.keys['a']) v.yaw += turnRate * dir;
          if (S.keys['d']) v.yaw -= turnRate * dir;
        }

        const nx = v.x + Math.sin(v.yaw) * v.speed;
        const nz = v.z + Math.cos(v.yaw) * v.speed;
        const hitRadius = isQuad ? 2.2 : isBoat ? 3.6 : 3.2;

        if (GTA7.collidesWithWorld(nx, nz, hitRadius, true)) {
          if (Math.abs(v.speed) > 0.85) {
            GTA7.damageVehicle(v, Math.abs(v.speed) * 14);
          }
          v.speed *= -0.3;
        } else {
          v.x = nx;
          v.z = nz;
        }

        if (S.streetLamps && !isBoat) {
          for (const lamp of S.streetLamps) {
            const st = lamp.userData.lampState;
            if (st && !st.knockedDown && Math.abs(v.speed) > 0.35) {
              if (Math.hypot(v.x - st.x, v.z - st.z) < 4.2) {
                GTA7.knockDownLamp(lamp, v.yaw);
              }
            }
          }
        }
      }

      if (!isBoat) v.y = v.y || 0;
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;
      if (!isBoat) {
        v.mesh.rotation.x = isAircraft && v.y > 2 ? -Math.min(0.25, v.speed * 0.05) : 0;
        v.mesh.rotation.z = isAircraft && v.y > 2 && (S.keys['a'] || S.keys['d']) ? (S.keys['a'] ? -0.22 : 0.22) : 0;
      }

      p.x = v.x;
      p.y = v.y;
      p.z = v.z;
      p.yaw = v.yaw;
      return;
    }

    let moving = false;
    let moveX = 0;
    let moveZ = 0;
    if (S.keys['w']) moveZ -= 1;
    if (S.keys['s']) moveZ += 1;
    if (S.keys['a']) moveX -= 1;
    if (S.keys['d']) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      moving = true;
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;
      p.yaw = Math.atan2(moveX, moveZ);

      const nx = p.x + moveX * p.speed;
      const nz = p.z + moveZ * p.speed;
      if (!GTA7.collidesWithWorld(nx, nz, 1.35, true)) {
        p.x = nx;
        p.z = nz;
      }
    }

    p.y = GTA7.getSurfaceHeightAt(p.x, p.z, p.y);
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.y = p.yaw;

    const rig = p.mesh.userData.rig;
    if (rig) {
      if (p.meleeTimer > 0) {
        const swing = Math.sin((p.meleeTimer / 15) * Math.PI) * 1.45;
        if (p.meleeType === 'kick') {
          rig.rightLeg.rotation.x = -swing;
          rig.leftLeg.rotation.x = 0.2;
        } else if (p.punchHand === 'left') {
          rig.leftArm.rotation.x = -swing;
          rig.rightArm.rotation.x = 0;
        } else {
          rig.rightArm.rotation.x = -swing;
          rig.leftArm.rotation.x = 0;
        }
      } else if (moving) {
        p.walkCycle += 0.26;
        const legSwing = Math.sin(p.walkCycle) * 0.6;
        rig.leftLeg.rotation.x = legSwing;
        rig.rightLeg.rotation.x = -legSwing;
        rig.leftArm.rotation.x = p.currentWeapon === 'fists' ? -legSwing * 0.75 : -1.35;
        rig.rightArm.rotation.x = p.currentWeapon === 'fists' ? legSwing * 0.75 : -1.35;
      } else {
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.leftArm.rotation.x = p.currentWeapon === 'fists' ? 0 : -1.35;
        rig.rightArm.rotation.x = p.currentWeapon === 'fists' ? 0 : -1.35;
      }
    }
  }

  function updateVehicleFiresAndExplosions() {
    for (const v of S.vehicles) {
      if (v.exploded) continue;

      if (v.onFire) {
        if (!v.fireMesh) {
          const fireGroup = new THREE.Group();
          const core = new THREE.Mesh(
            new THREE.ConeGeometry(2.4, 5.2, 10),
            new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 })
          );
          core.position.y = 3.2;
          const tip = new THREE.Mesh(
            new THREE.ConeGeometry(1.4, 3.4, 8),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 })
          );
          tip.position.y = 4.6;
          fireGroup.add(core, tip);
          v.mesh.add(fireGroup);
          v.fireMesh = fireGroup;
        }

        if (v.fireMesh) {
          const pulse = 0.85 + Math.sin(S.sirenTick * 0.45) * 0.25;
          v.fireMesh.scale.set(pulse, 0.8 + Math.cos(S.sirenTick * 0.55) * 0.3, pulse);
          v.fireMesh.rotation.y += 0.15;
        }

        v.burnTimer = (v.burnTimer || 260) - 1;
        if (v.burnTimer <= 0 && typeof GTA7.detonateVehicle === 'function') {
          GTA7.detonateVehicle(v);
        }
      }
    }
  }

  function updateCamera() {
    const isAircraft = p.inVehicle && (p.inVehicle.type === 'plane' || p.inVehicle.type === 'jet' || p.inVehicle.type === 'helicopter');
    const isBoat = p.inVehicle && p.inVehicle.type === 'boat';
    const dist = p.inVehicle ? (isAircraft ? 28 : isBoat ? 22 : 18) : 14;
    const height = p.inVehicle ? (isAircraft ? 12 : isBoat ? 10 : 9) : 8.5;

    const desiredX = p.x - Math.sin(p.yaw) * dist;
    const desiredY = p.y + height;
    const desiredZ = p.z - Math.cos(p.yaw) * dist;

    camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), 0.12);
    camera.lookAt(p.x + Math.sin(p.yaw) * 6, p.y + 1.8, p.z + Math.cos(p.yaw) * 6);
  }

  function updateHUD() {
    const districtEl = document.getElementById('district-name');
    if (districtEl && typeof GTA7.getDistrictName === 'function') {
      districtEl.textContent = GTA7.getDistrictName(p.x, p.z);
    }

    const hrs = Math.floor(S.timeOfDay);
    const mins = Math.floor((S.timeOfDay - hrs) * 60);
    const period = hrs >= 6 && hrs < 17 ? 'DAY' : hrs >= 17 && hrs < 20 ? 'SUNSET' : 'NIGHT';
    const timeEl = document.getElementById('time-display');
    if (timeEl) {
      timeEl.textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')} • ${period}`;
    }

    const starsEl = document.getElementById('wanted-stars');
    if (starsEl) {
      starsEl.textContent = '★'.repeat(p.wantedLevel) + '☆'.repeat(Math.max(0, 5 - p.wantedLevel));
    }

    const dispatchEl = document.getElementById('dispatch-alert');
    if (dispatchEl) {
      if (S.pendingDispatch && p.wantedLevel === 0) {
        dispatchEl.classList.remove('hidden');
        dispatchEl.textContent = `911 DISPATCH IN ${(S.pendingDispatch.timer / 60).toFixed(1)}s — LEAVE AREA!`;
      } else {
        dispatchEl.classList.add('hidden');
      }
    }

    const moneyEl = document.getElementById('money-display');
    if (moneyEl) moneyEl.textContent = `$${p.money.toLocaleString()}`;

    const hpBar = document.getElementById('health-bar');
    if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, (p.health / p.maxHealth) * 100))}%`;

    const armorBar = document.getElementById('armor-bar');
    if (armorBar) armorBar.style.width = `${Math.max(0, Math.min(100, p.armor))}%`;

    const wepEl = document.getElementById('weapon-info');
    if (wepEl) wepEl.textContent = `WEAPON: ${p.currentWeapon.toUpperCase()}`;

    const throwEl = document.getElementById('throwable-info');
    if (throwEl) {
      const tType = p.currentThrowable;
      throwEl.textContent = `THROWABLE [G]: ${tType.toUpperCase()} (${p.throwables[tType] || 0}) • [5] CYCLE`;
    }

    const vehEl = document.getElementById('vehicle-info');
    if (vehEl) {
      if (p.inVehicle) {
        const mph = Math.round(Math.abs(p.inVehicle.speed) * 48);
        vehEl.textContent = `${p.inVehicle.name.toUpperCase()} • ${mph} MPH`;
      } else {
        vehEl.textContent = 'ON FOOT';
      }
    }

    const chuteWarn = document.getElementById('chute-warning');
    if (chuteWarn) {
      if (p.isFreefalling && !p.parachuteOpen) chuteWarn.classList.remove('hidden');
      else chuteWarn.classList.add('hidden');
    }

    const promptEl = document.getElementById('prompt-banner');
    if (promptEl) {
      let nearSpot = null;
      for (const spot of S.interactiveSpots) {
        if (spot.requiresVehicle && p.inVehicle) {
          if (Math.hypot(p.inVehicle.x - spot.x, p.inVehicle.z - spot.z) < spot.radius) {
            nearSpot = spot;
            break;
          }
        } else if (!spot.requiresVehicle && !p.inVehicle) {
          if (Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius) {
            nearSpot = spot;
            break;
          }
        }
      }

      if (nearSpot && !p.activeModal) {
        promptEl.textContent = `Press [R] for ${nearSpot.name}`;
        promptEl.classList.remove('hidden');
      } else {
        promptEl.classList.add('hidden');
      }
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    updateLightingAndSky();
    updatePlayerAndVehicle();
    GTA7.updateStreetLife();
    updateVehicleFiresAndExplosions();
    updateCamera();
    updateHUD();
    renderer.render(scene, camera);
  }

  animate();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => GTA7.startGameLoop());
} else {
  GTA7.startGameLoop();
}
