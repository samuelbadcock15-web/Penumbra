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
        if (Math.abs(x - r.x) < r.halfW + radius * 0.25 && Math.abs(z - r.z) < r.halfD + radius * 0.25) {
          return true;
        }
      }
    }
    return false;
  };

  GTA7.getSurfaceHeightAt = function (x, z, currentY = 0) {
    let bestY = 0;
    for (const r of GTA7.State.roofs) {
      if (Math.abs(x - r.x) <= r.halfW + 1.5 && Math.abs(z - r.z) <= r.halfD + 1.5) {
        if (currentY >= r.topY - 8 && r.topY > bestY) {
          bestY = r.topY;
        }
      }
    }
    return bestY;
  };

  GTA7.getAircraftSupportY = function (x, z, currentY = 0, allowRoof = true) {
    let bestY = 0;
    if (allowRoof) {
      for (const r of GTA7.State.roofs) {
        if (Math.abs(x - r.x) <= r.halfW + 2.0 && Math.abs(z - r.z) <= r.halfD + 2.0) {
          if (currentY >= r.topY - 3.0 && r.topY > bestY) {
            bestY = r.topY;
          }
        }
      }
    }
    return bestY;
  };

  GTA7.collidesWithVehicles = function (x, z, radius, excludeVeh) {
    for (const v of GTA7.State.vehicles) {
      if (v === excludeVeh || v.exploded) continue;
      if (Math.abs((v.y || 0) - (excludeVeh ? excludeVeh.y || 0 : 0)) > 4) continue;
      const vRad = v.type === 'tram' ? 5.5 : v.type === 'bus' || v.type === 'tank' ? 4.5 : 3.4;
      if (Math.hypot(x - v.x, z - v.z) < radius + vRad) {
        return v;
      }
    }
    return null;
  };

  GTA7.isAboveRoofHeight = function (x, z, y, clearance = 1) {
    for (const r of GTA7.State.roofs) {
      if (Math.abs(x - r.x) <= r.halfW + 1.5 && Math.abs(z - r.z) <= r.halfD + 1.5) {
        if (y >= r.topY - clearance) return true;
      }
    }
    return false;
  };

  function checkLampHits(x, z, radius, yaw, speed) {
    const S = GTA7.State;
    if (!S.streetLamps || Math.abs(speed) < 0.15) return;
    for (const lamp of S.streetLamps) {
      const st = lamp.userData && lamp.userData.lampState;
      if (!st || st.knockedDown) continue;
      if (Math.hypot(x - st.x, z - st.z) < radius + 1.4) {
        if (typeof GTA7.knockDownLamp === 'function') {
          GTA7.knockDownLamp(lamp, yaw);
        }
      }
    }
  }

  function ensureVehicleHeadlights(v) {
    if (v.mesh.userData.headlightGroup) return v.mesh.userData.headlightGroup;

    const group = new THREE.Group();
    const frontZ =
      v.type === 'tram'
        ? 8.2
        : v.type === 'bus'
        ? 6.8
        : v.type === 'tank'
        ? 4.6
        : 3.35;
    const heightY =
      v.type === 'tram' || v.type === 'bus'
        ? 1.45
        : v.type === 'tank'
        ? 1.75
        : 1.05;
    const spreadX = v.type === 'tank' ? 1.55 : 1.15;

    const lensMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    [-spreadX, spreadX].forEach((offsetX) => {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.18), lensMat);
      lens.position.set(offsetX, heightY, frontZ);
      group.add(lens);

      const beam = new THREE.Mesh(new THREE.ConeGeometry(2.4, 15, 14, 1, true), beamMat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(offsetX, heightY - 0.35, frontZ + 7.5);
      group.add(beam);
    });

    const spot = new THREE.PointLight(0xfef08a, 1.35, 28, 1.6);
    spot.position.set(0, heightY + 0.5, frontZ + 4.5);
    group.add(spot);

    v.mesh.add(group);
    v.mesh.userData.headlightGroup = group;
    return group;
  }

  let lastFrameTime = performance.now();

  function updateAtmosphere() {
    const S = GTA7.State;
    const now = performance.now();
    const dtSeconds = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    // 1 real-life second = 1 in-game minute (60 real seconds = 1 in-game hour)
    S.timeOfDay = (S.timeOfDay + dtSeconds / 60) % 24;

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

    if (S.vehicles) {
      for (const v of S.vehicles) {
        if (!v || !v.mesh) continue;
        const isGroundVehicle = ['sedan', 'police', 'ambulance', 'bus', 'tram', 'tank'].includes(v.type);
        if (!isGroundVehicle) continue;

        const hlGroup = ensureVehicleHeadlights(v);
        hlGroup.visible = isNight && !v.exploded;
      }
    }
  }

  function updateUnmannedAircraft() {
    const S = GTA7.State;
    for (const v of S.vehicles) {
      if (v === S.player.inVehicle || v.exploded) continue;
      if ((v.type === 'helicopter' || v.type === 'jet' || v.type === 'plane') && v.y > 0) {
        const allowRoof = v.type === 'jet' || v.type === 'helicopter';
        const floorY = GTA7.getAircraftSupportY(v.x, v.z, v.y, allowRoof);
        v.speed *= 0.985;
        v.x += Math.sin(v.yaw) * v.speed;
        v.z += Math.cos(v.yaw) * v.speed;
        v.y = Math.max(floorY, v.y - 0.75);
        v.roll = (v.roll || 0) * 0.85;
        v.mesh.position.set(v.x, v.y, v.z);
        v.mesh.rotation.z = v.roll;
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
      if (typeof GTA7.resetPoliceAfterDeath === 'function') {
        GTA7.resetPoliceAfterDeath();
      }
    }

    if (!p.activeModal) {
      if (p.isFreefalling) {
        if (k['a'] || k['arrowleft']) p.yaw += 0.04;
        if (k['d'] || k['arrowright']) p.yaw -= 0.04;

        let forwardGlide = p.parachuteOpen ? 0.55 : 0.45;
        if (k['w'] || k['arrowup']) forwardGlide = p.parachuteOpen ? 1.15 : 0.75;
        if (k['s'] || k['arrowdown']) forwardGlide = p.parachuteOpen ? 0.15 : 0.1;

        p.x += Math.sin(p.yaw) * forwardGlide;
        p.z += Math.cos(p.yaw) * forwardGlide;

        if (p.parachuteOpen) {
          p.vy = -0.32;
          p.mesh.rotation.x = 0.12;
        } else {
          p.vy = Math.max(-2.4, p.vy - 0.045);
          p.mesh.rotation.x = p.vy < -0.6 ? 1.15 : 0;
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

        const supportY = GTA7.getSurfaceHeightAt(p.x, p.z, p.y + 1.5);
        if (k[' '] && p.y <= supportY + 0.5) {
          p.vy = 0.72;
          p.y += 0.55;
          p.isFreefalling = true;
          p.parachuteOpen = false;
        } else if (p.y > supportY + 0.5) {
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
              const punchArc = Math.sin((p.meleeTimer / 15) * Math.PI) * 2.15;
              if (p.punchHand === 'right') {
                rig.rightArm.rotation.x = -punchArc;
                rig.rightArm.rotation.z = -0.25;
              } else {
                rig.leftArm.rotation.x = -punchArc;
                rig.leftArm.rotation.z = 0.25;
              }
            } else if (p.meleeType === 'kick') {
              const kickArc = Math.sin((p.meleeTimer / 20) * Math.PI) * 1.95;
              rig.rightLeg.rotation.x = -kickArc;
              rig.leftArm.rotation.x = 0.6;
              rig.rightArm.rotation.x = 0.6;
            }
          }
        }

        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y = p.yaw;
      } else {
        const v = p.inVehicle;
        if (v.exploded) {
          p.inVehicle = null;
          p.mesh.visible = true;
        } else {
          const isAir = v.type === 'plane' || v.type === 'jet' || v.type === 'helicopter';
          const canLandOnRoof = v.type === 'jet' || v.type === 'helicopter';
          const accel = v.type === 'jet' ? 0.065 : v.type === 'plane' ? 0.036 : 0.045;

          if (k['w'] || k['arrowup']) v.speed = Math.min(v.maxSpeed, v.speed + accel);
          else if (k['s'] || k['arrowdown']) v.speed = Math.max(-v.maxSpeed * 0.4, v.speed - accel);
          else v.speed *= 0.97;

          if (k[' '] && !isAir) v.speed *= 0.85;

          const baseFloorY = GTA7.getAircraftSupportY(v.x, v.z, v.y, canLandOnRoof);
          const inAir = isAir && v.y > baseFloorY + 0.2;
          let targetRoll = 0;

          if (v.type === 'helicopter' || Math.abs(v.speed) > 0.04) {
            const turnRate = v.type === 'helicopter' ? 0.038 : isAir ? 0.028 : 0.042;
            const dir = v.type === 'helicopter' ? 1 : v.speed >= 0 ? 1 : -1;
            if (k['a'] || k['arrowleft']) {
              v.yaw += turnRate * dir;
              if (inAir) targetRoll = -0.52;
            }
            if (k['d'] || k['arrowright']) {
              v.yaw -= turnRate * dir;
              if (inAir) targetRoll = 0.52;
            }
          }

          v.roll = (v.roll || 0) + (targetRoll - (v.roll || 0)) * 0.16;
          if (!inAir) v.roll *= 0.7;

          if (v.type === 'helicopter') {
            if (k['q']) v.y = Math.min(340, v.y + 0.85);
            if (k['e']) v.y = Math.max(baseFloorY, v.y - 0.85);
            else v.y = Math.max(baseFloorY, v.y);
          } else if (v.type === 'jet') {
            if (k['q'] && v.speed > 0.35) v.y = Math.min(380, v.y + 1.05);
            if (k['e']) v.y = Math.max(baseFloorY, v.y - 0.95);
            else if (v.speed < 0.85 && v.y > baseFloorY) v.y = Math.max(baseFloorY, v.y - 0.65);
            else v.y = Math.max(baseFloorY, v.y);
          } else if (v.type === 'plane') {
            const takeoffSpeed = 1.3;
            if (v.speed > takeoffSpeed && k['q']) v.y = Math.min(380, v.y + 1.1);
            if (k['e'] && v.y > 0) v.y = Math.max(0, v.y - 0.95);
            if (v.speed < takeoffSpeed * 0.75 && v.y > 0) v.y = Math.max(0, v.y - 0.65);
          }

          const nx = v.x + Math.sin(v.yaw) * v.speed;
          const nz = v.z + Math.cos(v.yaw) * v.speed;

          const nextFloorY = GTA7.getAircraftSupportY(nx, nz, v.y, canLandOnRoof);
          if (canLandOnRoof && v.y >= nextFloorY - 1.5 && v.y <= nextFloorY + 2.5 && !k['q']) {
            v.y = nextFloorY;
          }

          const clearAboveRoof = GTA7.isAboveRoofHeight(nx, nz, v.y, 0.5);
          const hitWall = !inAir && !clearAboveRoof && GTA7.collidesWithWorld(nx, nz, 3.2, true);
          const hitVeh = !inAir ? GTA7.collidesWithVehicles(nx, nz, 3.4, v) : null;

          if (!hitWall && !hitVeh) {
            v.x = nx;
            v.z = nz;
            if (!inAir) {
              checkLampHits(v.x, v.z, 3.2, v.yaw, v.speed);
            }
          } else {
            if (hitVeh && hitVeh.type === 'police' && Math.abs(v.speed) > 0.12) {
              if (p.smokeConcealTimer <= 0 && p.wantedLevel < 1) {
                p.wantedLevel = 1;
                S.pendingDispatch = null;
              }
              if (typeof GTA7.damageVehicle === 'function') {
                GTA7.damageVehicle(hitVeh, Math.abs(v.speed) * 25);
              }
            }
            if (hitVeh && typeof GTA7.damageVehicle === 'function' && Math.abs(v.speed) > 0.4) {
              GTA7.damageVehicle(v, Math.abs(v.speed) * 12);
            }
            v.speed *= -0.35;
          }

          v.mesh.position.set(v.x, v.y, v.z);
          v.mesh.rotation.y = v.yaw;
          v.mesh.rotation.z = v.roll;
          p.x = v.x;
          p.y = v.y;
          p.z = v.z;
          p.yaw = v.yaw;
        }
      }
    }

    const activeYaw = p.inVehicle ? p.inVehicle.yaw : p.yaw;
    const camYaw = activeYaw + Math.PI + S.mouse.lookOffset;
    const camDist = p.inVehicle
      ? p.inVehicle.type === 'plane'
        ? 44
        : p.inVehicle.type === 'jet' || p.inVehicle.type === 'helicopter'
        ? 30
        : 21
      : p.parachuteOpen
      ? 18
      : 11.5;

    const targetX = p.x;
    const targetY = p.y + (p.inVehicle ? 3.3 : p.parachuteOpen ? 4.5 : 3.1);
    const targetZ = p.z;

    const camX = targetX + Math.sin(camYaw) * Math.cos(S.mouse.pitch) * camDist;
    const camY = targetY + Math.sin(S.mouse.pitch) * camDist;
    const camZ = targetZ + Math.cos(camYaw) * Math.cos(S.mouse.pitch) * camDist;

    camera.position.lerp(new THREE.Vector3(camX, Math.max(1.5, camY), camZ), 0.22);
    camera.lookAt(
      targetX + Math.sin(activeYaw) * 6,
      targetY,
      targetZ + Math.cos(activeYaw) * 6
    );
  }

  function drawRadar() {
    if (!rCtx) return;
    const S = GTA7.State;
    const p = S.player;
    const cx = radarCanvas.width / 2;
    const cy = radarCanvas.height / 2;
    const scale = 0.22;

    rCtx.clearRect(0, 0, radarCanvas.width, radarCanvas.height);
    rCtx.save();
    rCtx.beginPath();
    rCtx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    rCtx.clip();

    rCtx.fillStyle = '#070c17';
    rCtx.fillRect(0, 0, radarCanvas.width, radarCanvas.height);

    rCtx.translate(cx, cy);
    rCtx.rotate(p.yaw + Math.PI);

    rCtx.strokeStyle = '#334155';
    rCtx.lineWidth = 4;
    [-300, -100, 100, 300].forEach((coord) => {
      rCtx.beginPath();
      rCtx.moveTo((-330 - p.x) * scale, (coord - p.z) * scale);
      rCtx.lineTo((330 - p.x) * scale, (coord - p.z) * scale);
      rCtx.stroke();

      rCtx.beginPath();
      rCtx.moveTo((coord - p.x) * scale, (-330 - p.z) * scale);
      rCtx.lineTo((coord - p.x) * scale, (330 - p.z) * scale);
      rCtx.stroke();
    });

    for (const spot of S.interactiveSpots) {
      const colorMap = {
        gunstore: '#f43f5e',
        style: '#c084fc',
        customs: '#facc15',
        shop: '#34d399',
        house: '#4ade80'
      };
      rCtx.fillStyle = colorMap[spot.modal] || '#ffffff';
      rCtx.fillRect((spot.x - p.x) * scale - 3.5, (spot.z - p.z) * scale - 3.5, 7, 7);
    }

    for (const v of S.vehicles) {
      if (v.exploded) continue;
      const rx = (v.x - p.x) * scale;
      const rz = (v.z - p.z) * scale;
      if (v.type === 'police') rCtx.fillStyle = '#38bdf8';
      else if (v.type === 'tank') rCtx.fillStyle = '#84cc16';
      else if (v.type === 'ambulance') rCtx.fillStyle = '#f87171';
      else if (v.type === 'tram' || v.type === 'bus') rCtx.fillStyle = '#facc15';
      else if (v.type === 'plane' || v.type === 'jet' || v.type === 'helicopter') rCtx.fillStyle = '#c084fc';
      else rCtx.fillStyle = '#94a3b8';

      rCtx.fillRect(rx - 2.5, rz - 2.5, 5, 5);
    }

    rCtx.restore();

    rCtx.fillStyle = '#4ade80';
    rCtx.beginPath();
    rCtx.moveTo(cx, cy - 6);
    rCtx.lineTo(cx - 4.5, cy + 5);
    rCtx.lineTo(cx + 4.5, cy + 5);
    rCtx.closePath();
    rCtx.fill();
  }

  function updateHUD() {
    const S = GTA7.State;
    const p = S.player;

    document.getElementById('district-name').textContent = GTA7.getDistrictName(p.x, p.z);
    document.getElementById('money-display').textContent = `$${p.money.toLocaleString()}`;
    document.getElementById('health-bar').style.width = `${(p.health / p.maxHealth) * 100}%`;
    document.getElementById('armor-bar').style.width = `${p.armor}%`;
    document.getElementById('weapon-info').textContent = `WEAPON: ${p.currentWeapon.toUpperCase()}`;

    const tType = p.currentThrowable;
    const tCount = p.throwables[tType] || 0;
    document.getElementById('throwable-info').textContent = `THROWABLE [G]: ${tType.toUpperCase()} (${tCount}) • [5] CYCLE`;

    const hrs = Math.floor(S.timeOfDay).toString().padStart(2, '0');
    const mins = Math.floor((S.timeOfDay % 1) * 60).toString().padStart(2, '0');
    const phase = S.timeOfDay >= 6 && S.timeOfDay < 17 ? 'DAY' : S.timeOfDay < 20 ? 'SUNSET' : 'NEON NIGHT';
    document.getElementById('time-display').textContent = `${hrs}:${mins} • ${phase}`;

    document.getElementById('wanted-stars').textContent =
      '★'.repeat(p.wantedLevel) + '☆'.repeat(5 - p.wantedLevel);

    const dispatchEl = document.getElementById('dispatch-alert');
    if (S.pendingDispatch) {
      const secs = (S.pendingDispatch.timer / 60).toFixed(1);
      dispatchEl.textContent = `911 WITNESS CALL IN ${secs}s — LEAVE AREA!`;
      dispatchEl.classList.remove('hidden');
    } else {
      dispatchEl.classList.add('hidden');
    }

    const chuteWarnEl = document.getElementById('chute-warning');
    if (p.isFreefalling && !p.parachuteOpen && p.y < 55) {
      chuteWarnEl.textContent = `⚠️ PULL CHUTE NOW! ALT ${Math.round(p.y * 10)} FT — PRESS [R]!`;
      chuteWarnEl.classList.remove('hidden');
    } else {
      chuteWarnEl.classList.add('hidden');
    }

    if (p.inVehicle) {
      const mph = Math.round(Math.abs(p.inVehicle.speed) * 65);
      const isAir = p.inVehicle.type === 'plane' || p.inVehicle.type === 'jet' || p.inVehicle.type === 'helicopter';
      const alt = isAir ? ` • ALT ${Math.round(p.inVehicle.y * 10)} FT [Q/E]` : '';
      document.getElementById('vehicle-info').textContent = `${p.inVehicle.name.toUpperCase()} • ${mph} MPH${alt}`;
    } else if (p.isFreefalling) {
      const mode = p.parachuteOpen ? 'PARACHUTE GLIDING' : 'FREEFALL [R: CHUTE]';
      document.getElementById('vehicle-info').textContent = `${mode} • ALT ${Math.round(p.y * 10)} FT`;
    } else {
      document.getElementById('vehicle-info').textContent = 'ON FOOT';
    }

    const banner = document.getElementById('prompt-banner');
    let promptText = '';
    if (!p.activeModal && !p.isFreefalling) {
      if (p.inVehicle) {
        for (const spot of S.interactiveSpots) {
          if (spot.requiresVehicle && Math.hypot(p.inVehicle.x - spot.x, p.inVehicle.z - spot.z) < spot.radius) {
            promptText = `Press [R] to Enter ${spot.name}`;
            break;
          }
        }
      } else {
        for (const spot of S.interactiveSpots) {
          if (!spot.requiresVehicle && Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius) {
            promptText = `Press [R] to Use ${spot.name}`;
            break;
          }
        }
        if (!promptText) {
          for (const v of S.vehicles) {
            if (v.exploded) continue;
            if (Math.hypot(v.x - p.x, v.z - p.z) < 13) {
              promptText = `Press [R] to Board ${v.name}`;
              break;
            }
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
    try {
      requestAnimationFrame(animate);
      GTA7.State.camera = camera;
      updateAtmosphere();
      updateUnmannedAircraft();
      updatePlayerAndCamera();
      updateBurningVehicles();
      if (typeof GTA7.updateStreetLife === 'function') {
        GTA7.updateStreetLife();
      }
      updateHUD();
      drawRadar();
      renderer.render(scene, camera);
    } catch (err) {
      console.error('GTA7 frame error:', err);
    }
  }

  try {
    GTA7.initWorld(scene);
    animate();
  } catch (err) {
    console.error('GTA7 init error:', err);
    container.innerHTML = `<div style="padding:24px;color:#f87171;font-family:monospace;">Init Error: ${err.message}</div>`;
  }
})();
