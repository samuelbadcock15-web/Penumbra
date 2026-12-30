window.GTA7 = window.GTA7 || {};

(function () {
  if (window.GTA7._postCreditsIslandLoaded) return;
  window.GTA7._postCreditsIslandLoaded = true;

  const CFG = {
    // Deep sea sector off the main grid; wide enough for plane landings & takeoffs
    island: { x: -780, y: 0, z: 720, w: 240, d: 120, deckY: 16 },
    hatchRadius: 16,
    exclusionPadding: 34,
    radioText:
      'RADIO UPDATE: Kalean Vex is hailed a hero once again after saving Maya. Victor and Vinny are locked down inside the submerged Supermax Sea Bunker—every hatch is sealed tight.'
  };

  const IslandState = {
    built: false,
    cleanedUp: false,
    group: null,
    hatchMesh: null,
    radioPlayed: false,
    radioBannerEl: null,
    hatchCooldown: 0,
    seaCooldown: 0
  };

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
          audio.stationIdx = 4; // News station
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
        u.rate = 1.0;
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
    const b = GTA7.NewStarlightBunker && GTA7.NewStarlightBunker.state;
    const creditsEl =
      document.getElementById('gta7-closing-credits') ||
      document.getElementById('end-credits') ||
      document.getElementById('credits-modal') ||
      document.getElementById('credits-overlay');
    const creditsClosed =
      !creditsEl ||
      creditsEl.classList.contains('hidden') ||
      creditsEl.style.display === 'none' ||
      window.getComputedStyle(creditsEl).display === 'none';

    return Boolean(
      (S && (S.gameComplete || S.creditsFinished || S.endCreditsDone || S.postCredits)) ||
        (b && b.gameComplete && creditsClosed) ||
        (f && f.completed && creditsClosed)
    );
  }

  function cleanupAfterCredits(S, p) {
    if (IslandState.cleanedUp || !S || !p) return;
    IslandState.cleanedUp = true;

    S.missionMarker = null;
    S.mMarker = null;
    S.marcusMission = null;
    S.activeObjective = null;
    S.waypoint = null;
    S.missionStage = 'free_roam_complete';
    S.wantedLevel = 0;
    S.wanted = 0;

    p.objectiveMarker = null;
    p.objectiveTarget = null;
    p.activeModal = null;
    p.isFreefalling = false;
    p.skydiving = false;
    p.freefall = false;
    p.ragdoll = false;
    p.parachuteOpen = false;
    if (p.parachuteMesh) p.parachuteMesh.visible = false;

    const markerEl =
      document.getElementById('mission-marker') ||
      document.getElementById('m-marker') ||
      document.querySelector('[data-mission-marker]');
    if (markerEl) {
      markerEl.textContent = '';
      markerEl.style.display = 'none';
    }

    if (S.scene && typeof S.scene.traverse === 'function') {
      S.scene.traverse((obj) => {
        if (!obj || !obj.name) return;
        const n = obj.name.toLowerCase();
        if (n.includes('beacon') || n.includes('marker') || n.includes('m_ring')) {
          obj.visible = false;
        }
      });
    }

    const f = GTA7.StarlightFinale && GTA7.StarlightFinale.state;
    if (f) {
      f.active = false;
      f.playerOnLift = false;
      f.liftState = 'disabled';
      f.phase = 'free_roam';
    }

    if (GTA7.PrisonEscapePatch && GTA7.PrisonEscapePatch.state) {
      const ps = GTA7.PrisonEscapePatch.state;
      ps.chuteActive = false;
      if (ps.chuteMesh) ps.chuteMesh.visible = false;
    }

    const promptEl = document.getElementById('prompt-banner');
    if (promptEl && /roof hatch|lift|starlight|press \[e\]|press \[f\]/i.test(promptEl.textContent || '')) {
      promptEl.classList.add('hidden');
    }
  }

  function buildSubmergedSupermax(scene) {
    if (IslandState.built || !scene || !window.THREE) return;
    IslandState.built = true;

    const { x, z, w, d, deckY } = CFG.island;
    const g = new THREE.Group();
    g.name = 'offshoreSupermaxSeaBunker';
    g.position.set(x, 0, z);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.4 });
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.8 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const lockMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const submergedHull = new THREE.Mesh(new THREE.BoxGeometry(w + 24, 34, d + 24), hullMat);
    submergedHull.position.y = -15;
    submergedHull.raycast = () => {};
    g.add(submergedHull);

    const legXs = [-w * 0.44, -w * 0.22, 0, w * 0.22, w * 0.44];
    const legZs = [-d * 0.38, d * 0.38];
    for (const lx of legXs) {
      for (const lz of legZs) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.8, deckY + 26, 12), legMat);
        leg.position.set(lx, (deckY - 26) / 2, lz);
        g.add(leg);
      }
    }

    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 4.5, d), deckMat);
    deck.position.y = deckY;
    deck.receiveShadow = true;
    g.add(deck);

    for (let rx = -w * 0.4; rx <= w * 0.4; rx += 26) {
      if (Math.abs(rx) < 24) continue;
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), stripeMat);
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(rx, deckY + 2.32, 0);
      mark.raycast = () => {};
      g.add(mark);
    }

    const hatchFrame = new THREE.Mesh(new THREE.BoxGeometry(28, 2.2, 28), legMat);
    hatchFrame.position.set(0, deckY + 3.1, 0);
    const hatchSeal = new THREE.Mesh(new THREE.BoxGeometry(20, 0.8, 20), lockMat);
    hatchSeal.position.set(0, deckY + 4.3, 0);
    g.add(hatchFrame, hatchSeal);
    IslandState.hatchMesh = hatchSeal;

    const buoyCoords = [
      [-w / 2 - 22, -d / 2 - 14],
      [w / 2 + 22, -d / 2 - 14],
      [-w / 2 - 22, d / 2 + 14],
      [w / 2 + 22, d / 2 + 14],
      [0, -d / 2 - 24],
      [0, d / 2 + 24]
    ];
    for (const [bx, bz] of buoyCoords) {
      const buoy = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.5, 9, 10), lockMat);
      buoy.position.set(bx, 3.5, bz);
      g.add(buoy);
    }

    if (GTA7.State && Array.isArray(GTA7.State.colliders)) {
      GTA7.State.colliders.push({
        x,
        z,
        halfW: w / 2 + CFG.exclusionPadding,
        halfD: d / 2 + CFG.exclusionPadding
      });
    }

    scene.add(g);
    IslandState.group = g;
  }

  function enforceLockdown(S, p) {
    if (!IslandState.built || !S || !p) return;

    const { x, z, w, d, deckY } = CFG.island;
    const target = p.inVehicle || p;
    const tx = target.x || 0;
    const tz = target.z || 0;

    const dx = tx - x;
    const dz = tz - z;
    const insideDeckXZ = Math.abs(dx) <= w / 2 && Math.abs(dz) <= d / 2;
    const nearSeaPerimeter =
      Math.abs(dx) <= w / 2 + CFG.exclusionPadding &&
      Math.abs(dz) <= d / 2 + CFG.exclusionPadding;

    if (insideDeckXZ && (target.y || 0) >= deckY - 2) {
      const distHatch = Math.hypot(dx, dz);
      if (distHatch <= CFG.hatchRadius && IslandState.hatchCooldown <= 0) {
        IslandState.hatchCooldown = 180;
        const promptEl = document.getElementById('prompt-banner');
        if (promptEl) {
          promptEl.textContent = '🔒 HATCH SEALED — VICTOR & VINNY CONTAINMENT LOCKED';
          promptEl.classList.remove('hidden');
        }
      }
    } else if (nearSeaPerimeter && !p.inVehicle && (target.y || 0) < 4) {
      const len = Math.hypot(dx, dz) || 1;
      p.x = x + (dx / len) * (w / 2 + CFG.exclusionPadding + 4);
      p.z = z + (dz / len) * (d / 2 + CFG.exclusionPadding + 4);
      if (p.mesh) p.mesh.position.set(p.x, p.y || 0, p.z);

      if (IslandState.seaCooldown <= 0) {
        IslandState.seaCooldown = 180;
        const promptEl = document.getElementById('prompt-banner');
        if (promptEl) {
          promptEl.textContent = '🌊 SEA EXCLUSION ZONE — NO DOCKING PERMITTED';
          promptEl.classList.remove('hidden');
        }
      }
    }

    if (IslandState.hatchCooldown > 0) IslandState.hatchCooldown--;
    if (IslandState.seaCooldown > 0) IslandState.seaCooldown--;

    if (IslandState.hatchMesh) {
      const pulse = 0.65 + Math.sin(performance.now() * 0.006) * 0.35;
      IslandState.hatchMesh.scale.set(1, pulse, 1);
    }
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;

    if (S.scene && !IslandState.built) {
      buildSubmergedSupermax(S.scene);
    }

    if (hasCreditsFinished(S)) {
      cleanupAfterCredits(S, p);
      if (!IslandState.radioPlayed) {
        IslandState.radioPlayed = true;
        S.policeRadioMessage = 'VICTOR & VINNY CONTAINED — OFFSHORE BUNKER LOCKED.';
        showPostCreditsRadio(CFG.radioText);
      }
    }

    enforceLockdown(S, p);
  }

  GTA7.OffshoreIslandPrison = {
    config: CFG,
    state: IslandState,
    triggerPostCreditsRadio: () => showPostCreditsRadio(CFG.radioText),
    cleanupAfterCredits,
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
