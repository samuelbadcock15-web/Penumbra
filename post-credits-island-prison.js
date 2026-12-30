window.GTA7 = window.GTA7 || {};

(function () {
  if (window.GTA7._postCreditsIslandLoaded) return;
  window.GTA7._postCreditsIslandLoaded = true;

  const CFG = {
    // Placed out in the sea area off the main city grid (adjust x/z to match your sea zone)
    island: { x: -780, y: 0, z: 720, w: 120, d: 100, deckY: 18 },
    noFlyRadius: 210,      // SAMs lock on at this horizontal distance
    samFireCooldown: 95,   // frames between rocket volleys
    rocketSpeed: 4.8,
    rocketDamage: 55
  };

  const IslandState = {
    built: false,
    group: null,
    samTurrets: [],
    rockets: [],
    samCooldown: 0,
    radioPlayed: false,
    radioBannerEl: null
  };

  // === 1. POST-CREDITS HERO RADIO BROADCAST ===
  function showPostCreditsRadio(text) {
    let el = IslandState.radioBannerEl || document.getElementById('post-credits-radio-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'post-credits-radio-banner';
      el.style.cssText = [
        'position:fixed',
        'top:164px',
        'left:50%',
        'transform:translateX(-50%)',
        'background:rgba(9,15,34,0.96)',
        'border:2px solid #22c55e',
        'color:#f8fafc',
        'padding:10px 18px',
        'border-radius:10px',
        'font-family:monospace',
        'font-size:12px',
        'font-weight:800',
        'z-index:48',
        'pointer-events:none',
        'max-width:92vw',
        'text-align:center',
        'box-shadow:0 8px 28px rgba(0,0,0,0.8)'
      ].join(';');
      (document.getElementById('hud') || document.body).appendChild(el);
      IslandState.radioBannerEl = el;
    }
    el.textContent = text;
    el.style.display = 'block';

    const audio = GTA7.Audio;
    if (audio && !audio.muted) {
      if (typeof audio.ensureRunning === 'function') audio.ensureRunning();
      if (Array.isArray(audio.stations) && typeof audio.stationIdx === 'number') {
        const st = audio.stations[audio.stationIdx];
        if (!st || st.id === 'off') {
          audio.stationIdx = 3; // News / Talk station
          if (typeof audio.updateRadioHud === 'function') audio.updateRadioHud();
        }
      }
      if (typeof audio.speakRadioSegment === 'function') {
        audio.speakRadioSegment('postCreditsHero', false, true);
      }
    }

    if ((!audio || !audio.muted) && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.01;
        u.pitch = 0.94;
        u.volume = 0.9;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }

    setTimeout(() => {
      if (el) el.style.display = 'none';
    }, 12000);
  }

  function hasCreditsFinished(S) {
    const f = GTA7.StarlightFinale && GTA7.StarlightFinale.state;
    const creditsEl =
      document.getElementById('end-credits') ||
      document.getElementById('credits-modal') ||
      document.getElementById('credits-overlay');
    const creditsHidden = !creditsEl || creditsEl.classList.contains('hidden') || creditsEl.style.display === 'none';

    return Boolean(
      (S && (S.creditsFinished || S.endCreditsDone || S.postCredits)) ||
      (f && f.completed && creditsHidden)
    );
  }

  function triggerPostCreditsRadio(S) {
    if (IslandState.radioPlayed) return;
    IslandState.radioPlayed = true;
    const msg =
      '📻 BREAKING NEWS: Kalean Vex is hailed a hero once again! He has saved Maya, and both Victor and Vinny are finally where they belong — locked away on the offshore Supermax Island Prison. Keep clear: the facility is a restricted no-fly zone with active ground-to-air missiles!';
    if (S) {
      S.policeRadioMessage = 'RESTRICTED AIRSPACE: Offshore Supermax Island SAM defenses live.';
    }
    showPostCreditsRadio(msg);
  }

  // === 2. BUILD GIANT OFFSHORE SUPERMAX PRISON ON STILTS ===
  function buildOffshoreIslandPrison(scene) {
    if (IslandState.built || !scene || !window.THREE) return;
    IslandState.built = true;

    const { x, z, w, d, deckY } = CFG.island;
    const g = new THREE.Group();
    g.name = 'offshoreSupermaxIslandPrison';
    g.position.set(x, 0, z);

    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      roughness: 0.25,
      metalness: 0.45,
      transparent: true,
      opacity: 0.92
    });
    const stiltMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.35 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
    const cellMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const alertMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const samMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.3 });

    // Local ocean surface under the prison so it clearly reads as sitting in open sea
    const seaPatch = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), seaMat);
    seaPatch.rotation.x = -Math.PI / 2;
    seaPatch.position.y = 0.2;
    seaPatch.raycast = () => {};
    g.add(seaPatch);

    // 12 giant steel stilts holding the entire compound above the water
    const stiltXs = [-w * 0.45, -w * 0.15, w * 0.15, w * 0.45];
    const stiltZs = [-d * 0.42, 0, d * 0.42];
    for (const sx of stiltXs) {
      for (const sz of stiltZs) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, deckY + 6, 12), stiltMat);
        stilt.position.set(sx, (deckY - 4) / 2, sz);
        g.add(stilt);
      }
    }

    // Main elevated steel deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, d), deckMat);
    deck.position.y = deckY;
    g.add(deck);

    // Perimeter fortress walls
    const wallH = 18;
    const northW = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 4), wallMat);
    northW.position.set(0, deckY + wallH / 2, -d / 2 + 2);
    const southW = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 4), wallMat);
    southW.position.set(0, deckY + wallH / 2, d / 2 - 2);
    const westW = new THREE.Mesh(new THREE.BoxGeometry(4, wallH, d), wallMat);
    westW.position.set(-w / 2 + 2, deckY + wallH / 2, 0);
    const eastW = new THREE.Mesh(new THREE.BoxGeometry(4, wallH, d), wallMat);
    eastW.position.set(w / 2 - 2, deckY + wallH / 2, 0);
    g.add(northW, southW, westW, eastW);

    // Central high-security cellblock holding Victor & Vinny
    const block = new THREE.Mesh(new THREE.BoxGeometry(56, 26, 44), cellMat);
    block.position.set(0, deckY + 13, 0);
    g.add(block);

    const redBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 5, 10), alertMat);
    redBeacon.position.set(0, deckY + 29, 0);
    g.add(redBeacon);

    // 4 Corner Guard Towers + Ground-to-Air SAM Launchers
    const corners = [
      [-w / 2 + 6, -d / 2 + 6],
      [w / 2 - 6, -d / 2 + 6],
      [-w / 2 + 6, d / 2 - 6],
      [w / 2 - 6, d / 2 - 6]
    ];

    IslandState.samTurrets = [];
    for (const [cx, cz] of corners) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 26, 10), stiltMat);
      tower.position.set(cx, deckY + 13, cz);
      g.add(tower);

      const launcher = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, 7.5), samMat);
      launcher.position.set(cx, deckY + 27.5, cz);
      const podLight = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), alertMat);
      podLight.position.set(0, 2.2, 0);
      launcher.add(podLight);
      g.add(launcher);

      IslandState.samTurrets.push({
        localX: cx,
        localZ: cz,
        worldX: x + cx,
        worldY: deckY + 28,
        worldZ: z + cz,
        mesh: launcher
      });
    }

    // Sea exclusion perimeter ring so player cannot drive/walk right up to it
    if (GTA7.State && Array.isArray(GTA7.State.colliders)) {
      GTA7.State.colliders.push({
        x,
        z,
        halfW: w / 2 + 24,
        halfD: d / 2 + 24
      });
    }

    scene.add(g);
    IslandState.group = g;
  }

  // === 3. GROUND-TO-AIR ROCKETS (HITS AIRCRAFT & PARACHUTES) ===
  function fireSamRocket(scene, turret, targetX, targetY, targetZ) {
    if (!scene || !window.THREE) return;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.7, 3.2, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    mesh.position.set(turret.worldX, turret.worldY, turret.worldZ);
    mesh.rotation.x = Math.PI / 2;
    scene.add(mesh);

    IslandState.rockets.push({
      x: turret.worldX,
      y: turret.worldY,
      z: turret.worldZ,
      targetX,
      targetY,
      targetZ,
      life: 140,
      mesh
    });
  }

  function updateSamDefenses(S, p) {
    if (!IslandState.built || !S || !p) return;

    const target = p.inVehicle || p;
    const tx = target.x || 0;
    const ty = (target.y || 0) + (p.inVehicle ? 2 : 1.5);
    const tz = target.z || 0;

    const dist = Math.hypot(tx - CFG.island.x, tz - CFG.island.z);
    const isAirborne =
      Boolean(p.inVehicle && ['plane', 'jet', 'helicopter'].includes(p.inVehicle.type)) ||
      Boolean(p.isFreefalling || p.parachuteOpen) ||
      (GTA7.PrisonEscapePatch && GTA7.PrisonEscapePatch.state && GTA7.PrisonEscapePatch.state.chuteActive) ||
      ty > 10;

    // Warn & fire SAM rockets at anyone flying or parachuting too close
    if (dist <= CFG.noFlyRadius && (isAirborne || dist <= CFG.island.w * 0.9)) {
      const promptEl = document.getElementById('prompt-banner');
      if (promptEl && !p.activeModal) {
        promptEl.textContent = '⚠️ RESTRICTED NO-FLY ZONE — SAM LOCK!';
        promptEl.classList.remove('hidden');
      }

      if (IslandState.samCooldown <= 0 && S.scene) {
        IslandState.samCooldown = CFG.samFireCooldown;
        for (const t of IslandState.samTurrets) {
          t.mesh.lookAt(tx, ty, tz);
        }
        // Fire from the two nearest turrets
        const nearest = [...IslandState.samTurrets]
          .sort((a, b) => Math.hypot(a.worldX - tx, a.worldZ - tz) - Math.hypot(b.worldX - tx, b.worldZ - tz))
          .slice(0, 2);
        for (const t of nearest) {
          fireSamRocket(S.scene, t, tx, ty, tz);
        }
      }
    }

    if (IslandState.samCooldown > 0) IslandState.samCooldown--;

    // Move homing rockets and detonate on aircraft / parachutes
    for (let i = IslandState.rockets.length - 1; i >= 0; i--) {
      const r = IslandState.rockets[i];
      r.life--;

      const dx = tx - r.x;
      const dy = ty - r.y;
      const dz = tz - r.z;
      const d = Math.hypot(dx, dy, dz) || 1;

      r.x += (dx / d) * CFG.rocketSpeed;
      r.y += (dy / d) * CFG.rocketSpeed;
      r.z += (dz / d) * CFG.rocketSpeed;
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.lookAt(tx, ty, tz);

      // Direct hit on player, aircraft, or parachute
      if (d < 8.5) {
        if (S.scene) S.scene.remove(r.mesh);
        IslandState.rockets.splice(i, 1);

        if (p.inVehicle) {
          p.inVehicle.hp = Math.max(0, (p.inVehicle.hp || 100) - CFG.rocketDamage);
          p.inVehicle.onFire = true;
          if (p.inVehicle.hp <= 0) {
            p.inVehicle.exploded = true;
          }
        } else {
          // Shred parachute if trying to bail out and glide in
          p.parachuteOpen = false;
          if (p.parachuteMesh) p.parachuteMesh.visible = false;
          if (GTA7.PrisonEscapePatch && GTA7.PrisonEscapePatch.state) {
            GTA7.PrisonEscapePatch.state.chuteActive = false;
          }
          p.health = Math.max(0, (p.health || 100) - CFG.rocketDamage);
          p.vy = -8;
        }
        continue;
      }

      if (r.life <= 0) {
        if (S.scene) S.scene.remove(r.mesh);
        IslandState.rockets.splice(i, 1);
      }
    }
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;

    if (S.scene && !IslandState.built) {
      buildOffshoreIslandPrison(S.scene);
    }

    if (!IslandState.radioPlayed && hasCreditsFinished(S)) {
      triggerPostCreditsRadio(S);
    }

    updateSamDefenses(S, p);
  }

  GTA7.OffshoreIslandPrison = {
    config: CFG,
    state: IslandState,
    triggerPostCreditsRadio,
    tick
  };

  if (typeof GTA7.updateStreetLife === 'function' && !GTA7._islandPrisonWrapped) {
    GTA7._islandPrisonWrapped = true;
    const prev = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = prev.apply(this, arguments);
      tick();
      return res;
    };
  }
})();
