window.GTA7 = window.GTA7 || {};

(function () {
  const TOWER = { x: 0, z: -200, triggerRange: 105, breachRadius: 24 };

  const WEAPON_RANGES = {
    fists: 3.6,
    pistol: 65,
    shotgun: 38,
    rifle: 105,
    sniper: 175,
    rpg: 120
  };

  const Siege = {
    armed: false,
    announced: false,
    barrierActive: false,
    breached: false,
    barrierGroup: null,
    barrierColliders: [],
    coverPoints: [],
    enemies: [],
    boss: null,
    marcus: {
      active: false,
      x: 0,
      z: 0,
      yaw: 0,
      walkCycle: 0,
      fireCooldown: 0,
      coverTimer: 0,
      inCover: false,
      flankSide: 1,
      calloutCooldown: 0,
      mesh: null
    },
    shotOrigin: null,
    bannerEl: null,
    bannerTimer: 0
  };

  function ensureBanner() {
    if (Siege.bannerEl) return Siege.bannerEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'starlight-1034-banner';
    el.style.cssText = [
      'position:fixed',
      'top:126px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(15,23,42,0.95)',
      'border:2px solid #f43f5e',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'letter-spacing:0.4px',
      'z-index:31',
      'pointer-events:none',
      'display:none',
      'max-width:92vw',
      'text-align:center',
      'box-shadow:0 8px 24px rgba(0,0,0,0.7)'
    ].join(';');
    hud.appendChild(el);
    Siege.bannerEl = el;
    return el;
  }

  function notify1034(text, speak = true, color = '#f43f5e') {
    const el = ensureBanner();
    if (el) {
      el.style.borderColor = color;
      el.textContent = text;
      el.style.display = 'block';
      Siege.bannerTimer = 320;
    }
    const audio = GTA7.Audio;
    if (speak && (!audio || !audio.muted) && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.06;
        u.pitch = 0.94;
        u.volume = 0.85;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function canWalk(x, z, r = 1.35) {
    if (typeof GTA7.canPedMoveTo === 'function') {
      return GTA7.canPedMoveTo(x, z, r);
    }
    if (typeof GTA7.collidesWithWorld === 'function') {
      return !GTA7.collidesWithWorld(x, z, r, true, 0, 3.5);
    }
    return true;
  }

  function buildDefensiveBarrierAndCrew(scene) {
    const S = GTA7.State;
    if (!S || !scene || Siege.barrierActive) return;
    Siege.barrierActive = true;

    const group = new THREE.Group();
    const barricadeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.6 });
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.8 });

    const frontZ = TOWER.z + 36;
    const barrierOffsets = [-12, -4, 4, 12];
    Siege.barrierColliders = [];
    Siege.coverPoints = [];

    barrierOffsets.forEach((ox, idx) => {
      const bx = TOWER.x + ox;
      const bz = frontZ;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.2, 1.4), barricadeMat);
      bar.position.set(bx, 1.1, bz);
      group.add(bar);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.24, 1.5), hazardMat);
      strip.position.set(bx, 1.95, bz);
      strip.raycast = () => {};
      group.add(strip);

      if (Array.isArray(S.aimTargets)) S.aimTargets.push(bar);
      const col = { x: bx, z: bz, halfW: 3.1, halfD: 0.75 };
      Siege.barrierColliders.push(col);
      if (Array.isArray(S.colliders)) S.colliders.push(col);

      Siege.coverPoints.push({
        x: bx,
        z: bz + (idx % 2 === 0 ? 3.2 : -3.2),
        occupiedBy: null
      });
    });

    const chargePost = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 4.5, 12), shieldMat);
    chargePost.position.set(TOWER.x, 2.25, TOWER.z + 24);
    group.add(chargePost);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(chargePost);

    scene.add(group);
    Siege.barrierGroup = group;

    const spawns = [
      { x: TOWER.x - 10, z: frontZ - 5, hp: 90, isBoss: false },
      { x: TOWER.x + 10, z: frontZ - 5, hp: 90, isBoss: false },
      { x: TOWER.x - 4, z: frontZ - 11, hp: 100, isBoss: false },
      { x: TOWER.x + 5, z: frontZ - 11, hp: 100, isBoss: false },
      { x: TOWER.x, z: frontZ - 16, hp: 185, isBoss: true }
    ];

    Siege.enemies = [];
    if (GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function') {
      spawns.forEach((sp, i) => {
        const mesh = GTA7.Models.createHumanMesh({
          isPlayer: false,
          jacketHex: sp.isBoss ? 0x7f1d1d : 0x1e293b,
          accentHex: sp.isBoss ? 0xfacc15 : 0xf43f5e,
          pantsHex: 0x090d16,
          skinHex: 0xe0ac69,
          hairHex: 0x18181b
        });
        mesh.position.set(sp.x, 0, sp.z);
        mesh.rotation.y = Math.PI;
        scene.add(mesh);
        if (Array.isArray(S.aimTargets)) S.aimTargets.push(mesh);

        const unit = {
          id: i,
          isBoss: sp.isBoss,
          x: sp.x,
          z: sp.z,
          homeX: sp.x,
          homeZ: sp.z,
          yaw: Math.PI,
          hp: sp.hp,
          alive: true,
          fireCooldown: 35 + i * 14,
          walkCycle: 0,
          mesh
        };
        Siege.enemies.push(unit);
        if (sp.isBoss) Siege.boss = unit;
      });
    }
  }

  function ensureMarcusCompanionMesh(scene) {
    if (Siege.marcus.mesh) return Siege.marcus.mesh;
    if (!scene || !GTA7.Models || typeof GTA7.Models.createHumanMesh !== 'function') return null;
    const S = GTA7.State;
    const mesh = GTA7.Models.createHumanMesh({
      isCop: true,
      jacketHex: 0x1e3a8a,
      accentHex: 0xfacc15,
      pantsHex: 0x172554,
      skinHex: 0xc68642,
      hairHex: 0x090d16
    });
    mesh.visible = false;
    scene.add(mesh);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(mesh);
    Siege.marcus.mesh = mesh;
    return mesh;
  }

  function pickMarcusTarget(p) {
    const alive = Siege.enemies.filter((e) => e.alive);
    if (alive.length === 0) return null;

    if (Siege.shotOrigin) {
      let bestShotTarget = null;
      let bestShotDist = 38;
      for (const e of alive) {
        const d = Math.hypot(e.x - Siege.shotOrigin.x, e.z - Siege.shotOrigin.z);
        if (d < bestShotDist) {
          bestShotDist = d;
          bestShotTarget = e;
        }
      }
      if (bestShotTarget) return bestShotTarget;
    }

    let nearest = null;
    let bestDist = 95;
    for (const e of alive) {
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bestDist) {
        bestDist = d;
        nearest = e;
      }
    }
    return nearest;
  }

  function updateMarcusTacticalAI(p, scene) {
    const m = Siege.marcus;
    if (!p || p.inVehicle || p.isFreefalling || p.activeModal) {
      if (m.mesh) m.mesh.visible = false;
      return;
    }

    const mesh = ensureMarcusCompanionMesh(scene);
    if (!mesh) return;
    mesh.visible = true;

    if (m.fireCooldown > 0) m.fireCooldown--;
    if (m.calloutCooldown > 0) m.calloutCooldown--;

    const fwdX = Math.sin(p.yaw || 0);
    const fwdZ = Math.cos(p.yaw || 0);
    const rightX = Math.cos(p.yaw || 0);
    const rightZ = -Math.sin(p.yaw || 0);

    const targetEnemy = pickMarcusTarget(p);
    const distToTower = Math.hypot(p.x - TOWER.x, p.z - TOWER.z);
    const nearSiege = Siege.barrierActive && !Siege.breached && distToTower < TOWER.triggerRange + 20;

    let goalX = p.x + rightX * (4.2 * m.flankSide) - fwdX * 0.4;
    let goalZ = p.z + rightZ * (4.2 * m.flankSide) - fwdZ * 0.4;

    // Prevent Marcus from standing directly behind Kalean's back / aim line
    const relX = m.x - p.x;
    const relZ = m.z - p.z;
    const behindDot = -(relX * fwdX + relZ * fwdZ);
    const sideDot = Math.abs(relX * rightX + relZ * rightZ);
    if (behindDot > 2.0 && sideDot < 3.2) {
      m.flankSide = sideDot === 0 ? 1 : (relX * rightX + relZ * rightZ >= 0 ? 1 : -1);
      goalX = p.x + rightX * (4.8 * m.flankSide) + fwdX * 1.2;
      goalZ = p.z + rightZ * (4.8 * m.flankSide) + fwdZ * 1.2;
    }

    // Use nearby cover when engaging Viktor Kane's defenders
    if (nearSiege && Siege.coverPoints.length > 0) {
      let bestCover = null;
      let bestScore = Infinity;
      for (const cp of Siege.coverPoints) {
        const dPlayer = Math.hypot(cp.x - p.x, cp.z - p.z);
        const dMarcus = Math.hypot(cp.x - m.x, cp.z - m.z);
        if (dPlayer < 24 && dMarcus < 22) {
          const score = dMarcus * 0.6 + dPlayer * 0.4;
          if (score < bestScore) {
            bestScore = score;
            bestCover = cp;
          }
        }
      }
      if (bestCover) {
        goalX = bestCover.x;
        goalZ = bestCover.z;
        m.inCover = true;
      } else {
        m.inCover = false;
      }
    } else {
      m.inCover = false;
    }

    const gdx = goalX - m.x;
    const gdz = goalZ - m.z;
    const gDist = Math.hypot(gdx, gdz);
    const moveSpeed = Math.max(0.3, (p.speed || 0.55) * 0.95);

    if (gDist > 1.35) {
      const ang = Math.atan2(gdx, gdz);
      const step = Math.min(moveSpeed, gDist - 0.8);
      const nx = m.x + Math.sin(ang) * step;
      const nz = m.z + Math.cos(ang) * step;
      if (canWalk(nx, nz, 1.35)) {
        m.x = nx;
        m.z = nz;
      }
      m.walkCycle += 0.24;
    } else {
      m.walkCycle = 0;
    }

    if (targetEnemy) {
      m.yaw = Math.atan2(targetEnemy.x - m.x, targetEnemy.z - m.z);
      const eDist = Math.hypot(targetEnemy.x - m.x, targetEnemy.z - m.z);
      if (eDist < 90 && m.fireCooldown <= 0 && typeof GTA7.spawnBullet === 'function') {
        m.fireCooldown = 26;
        const spread = (Math.random() - 0.5) * 0.08;
        GTA7.spawnBullet(
          m.x + Math.sin(m.yaw) * 1.3,
          (p.y || 0) + 3.0,
          m.z + Math.cos(m.yaw) * 1.3,
          m.yaw + spread,
          5.6,
          28,
          'player',
          false
        );
        if (m.calloutCooldown <= 0) {
          m.calloutCooldown = 360;
          notify1034(
            targetEnemy.isBoss
              ? 'Officer Marcus Vance: Viktor Kane has eyes on us! Flanking right—keep pressure on him!'
              : 'Officer Marcus Vance: Covering your flank—engaging Starlight Plaza shooter!',
            true,
            '#38bdf8'
          );
        }
      }
    } else if (gDist > 0.4) {
      m.yaw = Math.atan2(gdx, gdz);
    } else {
      m.yaw = p.yaw || 0;
    }

    mesh.position.set(m.x, p.y || 0, m.z);
    mesh.rotation.set(0, m.yaw, 0);

    const rig = mesh.userData && mesh.userData.rig;
    if (rig) {
      const swing = m.walkCycle > 0 ? Math.sin(m.walkCycle) * 0.55 : 0;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.6;
      rig.rightArm.rotation.x = targetEnemy ? -1.45 : swing * 0.6;
    }
  }

  function updateSiegeEnemiesAndBreach(p, scene) {
    if (!Siege.barrierActive || Siege.breached) return;

    const aliveCount = Siege.enemies.filter((e) => e.alive).length;
    if (aliveCount === 0) {
      Siege.breached = true;
      if (GTA7.State && GTA7.State.marcusMission) {
        GTA7.State.marcusMission.active = false;
      }
      for (const col of Siege.barrierColliders) {
        if (idx !== -1) GTA7.State.colliders.splice(idx, 1);
      }
      Siege.barrierColliders = [];
      if (typeof p.money === 'number') p.money += 1500;
      notify1034(
        '✅ Perimeter & Viktor Kane’s crew neutralized! Lobby charge disarmed (+$1,500). Enter Starlight Plaza!',
        true,
        '#4ade80'
      );
      return;
    }

    for (const e of Siege.enemies) {
      if (!e.alive || !e.mesh) continue;
      const distPlayer = Math.hypot(p.x - e.x, p.z - e.z);
      if (distPlayer > TOWER.triggerRange + 25) continue;

      e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
      if (distPlayer > 18 && distPlayer < 65) {
        const nx = e.x + Math.sin(e.yaw) * 0.14;
        const nz = e.z + Math.cos(e.yaw) * 0.14;
        if (canWalk(nx, nz, 1.35)) {
          e.x = nx;
          e.z = nz;
        }
      }
      e.mesh.position.set(e.x, 0, e.z);
      e.mesh.rotation.y = e.yaw;

      if (e.fireCooldown > 0) e.fireCooldown--;
      if (e.fireCooldown <= 0 && distPlayer < 78 && !p.activeModal && typeof GTA7.spawnBullet === 'function') {
        e.fireCooldown = e.isBoss ? 34 : 52;
        const spread = (Math.random() - 0.5) * 0.14;
        GTA7.spawnBullet(
          e.x + Math.sin(e.yaw) * 1.3,
          3.0,
          e.z + Math.cos(e.yaw) * 1.3,
          e.yaw + spread,
          3.5,
          e.isBoss ? 11 : 7,
          'cop',
          false
        );
      }
    }
  }

  function trimBulletsByWeaponRange() {
    const S = GTA7.State;
    const p = S.player;
    if (!S || !p || !Array.isArray(S.bullets)) return;

    const maxR = WEAPON_RANGES[p.currentWeapon || 'fists'] || 80;
    for (let i = S.bullets.length - 1; i >= 0; i--) {
      const b = S.bullets[i];
      if (!b || b.owner !== 'player') continue;
      if (typeof b._startX !== 'number') {
        b._startX = b.x;
        b._startY = b.y;
        b._startZ = b.z;
      }
      const traveled = Math.hypot(b.x - b._startX, b.y - b._startY, b.z - b._startZ);
      if (traveled > maxR) {
        if (b.mesh && S.scene) S.scene.remove(b.mesh);
        S.bullets.splice(i, 1);
      }
    }
  }

  function checkPlayerHitsOnSiegeEnemies() {
    const S = GTA7.State;
    const p = S.player;
    if (!S || !p || !Siege.barrierActive || Siege.breached) return;
    if (!Array.isArray(S.bullets)) return;

    for (let i = S.bullets.length - 1; i >= 0; i--) {
      const b = S.bullets[i];
      if (!b || b.owner !== 'player') continue;

      for (const e of Siege.enemies) {
        if (!e.alive) continue;
        const hitRad = b.explosive ? 14 : 2.1;
        if (Math.hypot(b.x - e.x, b.z - e.z) < hitRad && Math.abs(b.y - 2.6) < 3.4) {
          e.hp -= b.damage;
          if (b.mesh && S.scene) S.scene.remove(b.mesh);
          S.bullets.splice(i, 1);
          if (e.hp <= 0) {
            e.alive = false;
            if (e.mesh) e.mesh.visible = false;
          }
          break;
        }
      }
    }
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !S.scene) return;

    if (Siege.bannerTimer > 0) {
      Siege.bannerTimer--;
      if (Siege.bannerTimer === 0 && Siege.bannerEl) {
        Siege.bannerEl.style.display = 'none';
      }
    }

    const pickedUp = Boolean(S.marcusMission && S.marcusMission.active === false);
    if (pickedUp && !Siege.armed) {
      Siege.armed = true;
      buildDefensiveBarrierAndCrew(S.scene);
      notify1034(
        '🚨 PRIORITY 10-34: Viktor Kane breached Starlight Plaza (X:0, Z:-200) with a titanium charge! Break through the outer barrier!',
        true,
        '#f43f5e'
      );
    }

    if (Siege.armed) {
      updateSiegeEnemiesAndBreach(p, S.scene);
      updateMarcusTacticalAI(p, S.scene);
      trimBulletsByWeaponRange();
      checkPlayerHitsOnSiegeEnemies();
    }
  }

  if (typeof GTA7.firePlayerWeapon === 'function') {
    const origFire = GTA7.firePlayerWeapon;
    GTA7.firePlayerWeapon = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (p) {
        Siege.shotOrigin = { x: p.x, z: p.z };
      }
      return origFire.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      tick();
      return res;
    };
  }
})();
