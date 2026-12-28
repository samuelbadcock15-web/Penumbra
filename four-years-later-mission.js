window.GTA7 = window.GTA7 || {};

(function () {
  // Matches the area under your cursor on the map (New Leonida grid)
  const ROYAL_MIRAGE_CASINO = {
    name: 'THE ROYAL MIRAGE CASINO (BASEMENT PARLORS)',
    x: -1200,
    z: 120,
    marker: 'M'
  };

  const Story = {
    wokeUpAlone: false,
    initialMReached: false,
    crowdSpawned: false,
    initialMSpot: { x: 0, z: 0 },
    prevInVehicle: null,
    carRadioCooldown: 0,
    initialMBeacon: null,
    crowdMeshes: [],
    casinoBeacon: null,
    bannerEl: null,
    bannerTimer: 0
  };

  function ensureBanner() {
    if (Story.bannerEl) return Story.bannerEl;
    const hud = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'four-years-later-banner';
    el.style.cssText = [
      'position:fixed',
      'top:126px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(15,23,42,0.95)',
      'border:2px solid #facc15',
      'color:#f8fafc',
      'padding:10px 18px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'letter-spacing:0.4px',
      'z-index:32',
      'pointer-events:none',
      'display:none',
      'max-width:94vw',
      'text-align:center',
      'box-shadow:0 8px 24px rgba(0,0,0,0.75)'
    ].join(';');
    hud.appendChild(el);
    Story.bannerEl = el;
    return el;
  }

  function showStoryBanner(text, speak = true, borderHex = '#facc15') {
    const el = ensureBanner();
    if (el) {
      el.style.borderColor = borderHex;
      el.textContent = text;
      el.style.display = 'block';
      Story.bannerTimer = 420;
    }
    const audio = GTA7.Audio;
    if (speak && (!audio || !audio.muted) && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.03;
        u.pitch = 0.94;
        u.volume = 0.85;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function clearWantedLevel(S, p) {
    if (S) {
      S.wantedLevel = 0;
      S.wanted = 0;
      S.pendingDispatch = null;
      S.policeRadioMessage = null;
    }
    if (p) {
      p.wantedLevel = 0;
      p.wanted = 0;
    }
  }

  function clearMarcusCompanion(S) {
    if (!S) return;
    S.marcusActive = false;
    S.marcusCompanion = null;
    if (S.marcusMesh) {
      S.marcusMesh.visible = false;
    }
    if (Array.isArray(S.pedestrians)) {
      for (const ped of S.pedestrians) {
        if (ped && (ped.isMarcus || ped.name === 'Marcus' || ped.id === 'marcus')) {
          ped.state = 'faded';
          if (ped.mesh) ped.mesh.visible = false;
        }
      }
    }
    if (Array.isArray(S.cops)) {
      for (const cop of S.cops) {
        if (cop && (cop.isMarcus || cop.name === 'Marcus' || cop.id === 'marcus')) {
          cop.state = 'faded';
          if (cop.mesh) cop.mesh.visible = false;
        }
      }
    }
  }

  function setMarkerTarget(S, p, targetX, targetZ, label, stage) {
    if (!S) return;
    S.missionMarker = 'M';
    S.missionStage = stage;

    S.marcusMission = {
      active: true,
      stage,
      x: targetX,
      z: targetZ,
      label
    };
    S.activeObjective = {
      id: 'four_years_later',
      marker: 'M',
      label: `M — ${label}`,
      x: targetX,
      z: targetZ,
      targetName: label
    };
    S.waypoint = {
      x: targetX,
      z: targetZ,
      label: `M: ${label}`
    };
    S.mMarker = {
      letter: 'M',
      x: targetX,
      z: targetZ,
      title: label
    };

    if (p) {
      p.objectiveMarker = 'M';
      p.objectiveTarget = {
        x: targetX,
        z: targetZ,
        label
      };
    }

    const markerEl =
      document.getElementById('mission-marker') ||
      document.getElementById('m-marker') ||
      document.querySelector('[data-mission-marker]');
    if (markerEl) {
      markerEl.textContent = `M: ${label}`;
    }
  }

  function syncFourYearsLaterState(S, p) {
    if (!S) return;
    clearMarcusCompanion(S);
    clearWantedLevel(S, p);

    S.currentMission = 'four_years_later_royal_mirage';
    S.missionName = 'FOUR YEARS LATER — THE ROYAL MIRAGE';
    S.royalMirageCasino = {
      x: ROYAL_MIRAGE_CASINO.x,
      z: ROYAL_MIRAGE_CASINO.z,
      hasBasementParlors: true,
      loanShark: 'Vinny "The Clock" Moretti',
      debtAmount: 85000,
      deadlineHours: 48,
      lostChip: 'Silver LSPD Lucky Chip',
      estrangedWife: 'Maya'
    };
    S.fourYearsLaterStory = {
      yearsLater: 4,
      wokeUpAlone: true,
      heroStatus: 'City Hero',
      injury: 'Shattered knee from Starlight Plaza blast',
      role: 'Quiet desk role (chronic pain & missing street adrenaline)',
      addiction: 'Underground high-stakes poker & off-track markers',
      loanShark: 'Vinny "The Clock" Moretti',
      debt: 85000,
      hoursLeft: 48,
      lostItem: 'Silver LSPD Lucky Chip',
      mayaMovedToSeparateApartment: true
    };

    if (p) {
      p.kneeInjured = true;
      p.deskRole = true;
      p.debtToVinny = 85000;
      p.vinnyDeadlineHours = 48;
      p.hasSilverLuckyChip = false;
    }

    if (!Story.initialMReached) {
      setMarkerTarget(
        S,
        p,
        Story.initialMSpot.x,
        Story.initialMSpot.z,
        'REACH [M] TO SHIFT TO THE ROYAL MIRAGE CASINO',
        'reach_initial_m'
      );
    } else {
      setMarkerTarget(
        S,
        p,
        ROYAL_MIRAGE_CASINO.x,
        ROYAL_MIRAGE_CASINO.z,
        ROYAL_MIRAGE_CASINO.name,
        'drive_to_royal_mirage_casino'
      );
    }
  }

  function triggerCarRadioChatter(p) {
    if (!p || !p.inVehicle || p.activeModal) return;
    if (Story.carRadioCooldown > 0) return;

    const audio = GTA7.Audio;
    if (!audio) return;

    if (typeof audio.ensureRunning === 'function') {
      audio.ensureRunning();
    }
    if (Array.isArray(audio.stations) && typeof audio.stationIdx === 'number') {
      const st = audio.stations[audio.stationIdx];
      if (!st || st.id === 'off') {
        audio.stationIdx = 3;
        if (typeof audio.updateRadioHud === 'function') {
          audio.updateRadioHud();
        }
      }
    }
    if (typeof audio.speakRadioSegment === 'function') {
      audio.speakRadioSegment('fourYears', false, true);
      Story.carRadioCooldown = 250;
    }
  }

  function updateCarEntryRadioTrigger(p) {
    if (!p) return;
    if (Story.carRadioCooldown > 0) {
      Story.carRadioCooldown--;
    }
    const currentVeh = p.inVehicle || null;
    if (currentVeh && currentVeh !== Story.prevInVehicle) {
      triggerCarRadioChatter(p);
    }
    Story.prevInVehicle = currentVeh;
  }

  function makeFallbackPersonMesh(jacketHex, accentHex) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 2.1, 0.8),
      new THREE.MeshStandardMaterial({ color: jacketHex })
    );
    body.position.y = 1.55;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xe0ac69 })
    );
    head.position.y = 3.15;
    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.32, 0.85),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    accent.position.y = 2.1;
    accent.raycast = () => {};
    g.add(body, head, accent);
    return g;
  }

  // Hide any duplicate arm objects while preserving sub-rigs (e.g. backPocketGearRig)
  function dedupeExtraArms(mesh) {
    const rig = mesh && mesh.userData && mesh.userData.rig;
    if (!rig) return;
    const kept = new Set([rig.leftArm, rig.rightArm].filter(Boolean));
    const extra = [];
    mesh.traverse((obj) => {
      if (kept.has(obj)) return;
      const name = (obj.name || '').toLowerCase();
      if (name.includes('pocket') || name.includes('gear') || name.includes('rig')) return;
      if (name.includes('arm') || obj.userData?.isArm) {
        extra.push(obj);
      }
    });
    for (const obj of extra) {
      obj.visible = false;
      if (obj.parent) obj.parent.remove(obj);
    }
  }

  function removeExistingCrowd(scene, S) {
    const keepMeshes = new Set(
      (Story.crowdMeshes || []).map((c) => c && c.mesh).filter(Boolean)
    );

    if (Array.isArray(Story.crowdMeshes)) {
      for (const c of Story.crowdMeshes) {
        if (c && c.mesh && c.mesh.parent) c.mesh.parent.remove(c.mesh);
        if (c && c.mesh && S && Array.isArray(S.aimTargets)) {
          const aIdx = S.aimTargets.indexOf(c.mesh);
          if (aIdx !== -1) S.aimTargets.splice(aIdx, 1);
        }
        if (c && c.ped && S && Array.isArray(S.pedestrians)) {
          const pIdx = S.pedestrians.indexOf(c.ped);
          if (pIdx !== -1) S.pedestrians.splice(pIdx, 1);
        }
      }
    }
    Story.crowdMeshes = [];

    if (S && Array.isArray(S.pedestrians)) {
      for (let i = S.pedestrians.length - 1; i >= 0; i--) {
        const ped = S.pedestrians[i];
        if (!ped) continue;
        const looksLikeCrowd =
          ped.isCheeringCrowd || /cheer|crowd|fan/i.test(`${ped.id || ''} ${ped.name || ''}`);
        if (looksLikeCrowd && !keepMeshes.has(ped.mesh)) {
          if (ped.mesh && ped.mesh.parent) ped.mesh.parent.remove(ped.mesh);
          S.pedestrians.splice(i, 1);
        }
      }
    }

    if (scene && typeof scene.traverse === 'function') {
      const toRemove = [];
      scene.traverse((obj) => {
        if (obj && obj.userData && obj.userData.isFourYearsCrowd) {
          toRemove.push(obj);
        }
      });
      for (const obj of toRemove) {
        if (obj.parent) obj.parent.remove(obj);
        if (S && Array.isArray(S.aimTargets)) {
          const aIdx = S.aimTargets.indexOf(obj);
          if (aIdx !== -1) S.aimTargets.splice(aIdx, 1);
        }
      }
    }
  }

  function spawnInitialMBeacon(scene, p) {
    if (!scene || Story.initialMBeacon || !window.THREE) return;

    const ax = p && typeof p.x === 'number' ? p.x : 0;
    const ay = p && typeof p.y === 'number' ? p.y : 0;
    const az = p && typeof p.z === 'number' ? p.z : 0;
    const yaw = p && typeof p.yaw === 'number' ? p.yaw : 0;

    const spotX = ax + Math.sin(yaw) * 4.5;
    const spotZ = az + Math.cos(yaw) * 4.5;
    Story.initialMSpot = { x: spotX, z: spotZ };

    const spotY =
      typeof GTA7.getSurfaceHeightAt === 'function'
        ? GTA7.getSurfaceHeightAt(spotX, spotZ, ay)
        : ay;

    const beacon = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.set(spotX, spotY + 0.25, spotZ);
    beacon.raycast = () => {};
    scene.add(beacon);
    Story.initialMBeacon = beacon;
  }

  function spawnCheeringCrowd(scene, p) {
    const S = GTA7.State;
    if (!scene || !window.THREE) return;
    if (Story.crowdSpawned || (scene.userData && scene.userData.fourYearsCrowdSpawned)) return;

    Story.crowdSpawned = true;
    scene.userData = scene.userData || {};
    scene.userData.fourYearsCrowdSpawned = true;
    removeExistingCrowd(scene, S);

    const createMesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? (opts) => GTA7.Models.createHumanMesh(opts)
        : (opts) => makeFallbackPersonMesh(opts.jacketHex, opts.accentHex);

    const ax = p && typeof p.x === 'number' ? p.x : 0;
    const ay = p && typeof p.y === 'number' ? p.y : 0;
    const az = p && typeof p.z === 'number' ? p.z : 0;

    const offsets = [
      { x: -5, z: 5, jacket: 0x38bdf8, accent: 0xfacc15 },
      { x: -2.5, z: 6.5, jacket: 0xf43f5e, accent: 0x4ade80 },
      { x: 2.5, z: 6.5, jacket: 0xa855f7, accent: 0xfacc15 },
      { x: 5, z: 5, jacket: 0x22c55e, accent: 0x38bdf8 },
      { x: -6.5, z: 2.5, jacket: 0xf97316, accent: 0xf8fafc },
      { x: 6.5, z: 2.5, jacket: 0x06b6d4, accent: 0xf43f5e }
    ];

    Story.crowdMeshes = [];
    offsets.forEach((o, idx) => {
      const m = createMesh({
        isPlayer: false,
        jacketHex: o.jacket,
        accentHex: o.accent,
        pantsHex: 0x1e293b,
        skinHex: 0xe0ac69,
        hairHex: 0x18181b
      });
      dedupeExtraArms(m);
      m.userData = m.userData || {};
      m.userData.isFourYearsCrowd = true;

      const baseX = ax + o.x;
      const baseZ = az + o.z;
      const baseY =
        typeof GTA7.getSurfaceHeightAt === 'function'
          ? GTA7.getSurfaceHeightAt(baseX, baseZ, ay)
          : ay;
      const yaw = Math.atan2(ax - baseX, az - baseZ);

      m.position.set(baseX, baseY, baseZ);
      m.rotation.y = yaw;
      scene.add(m);

      const pedEntry = {
        id: `cheer_crowd_${idx}`,
        name: 'Fan',
        x: baseX,
        y: baseY,
        z: baseZ,
        yaw,
        speed: 0,
        vx: 0,
        vz: 0,
        hp: 50,
        maxHp: 50,
        isDowned: false,
        state: 'walking',
        isCheeringCrowd: true,
        mesh: m
      };

      if (S && Array.isArray(S.pedestrians)) {
        S.pedestrians.push(pedEntry);
      }
      if (S && Array.isArray(S.aimTargets)) {
        S.aimTargets.push(m);
      }

      Story.crowdMeshes.push({
        ped: pedEntry,
        mesh: m,
        baseX,
        baseY,
        baseZ,
        phase: idx * 0.9
      });
    });
  }

  function spawnRoyalMirageCasinoBeacon(scene) {
    if (!scene || Story.casinoBeacon || !window.THREE) return;

    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(ROYAL_MIRAGE_CASINO.x, 0, ROYAL_MIRAGE_CASINO.z);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 6.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    ring.raycast = () => {};

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 38, 16),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.32 })
    );
    pillar.position.y = 19;
    pillar.raycast = () => {};

    beaconGroup.add(ring, pillar);
    scene.add(beaconGroup);
    Story.casinoBeacon = beaconGroup;
  }

  function updateCrowdCheers(p) {
    const S = GTA7.State;
    const veh = p && p.inVehicle && !p.inVehicle.exploded ? p.inVehicle : null;
    const vehSpeed = veh ? Math.abs(veh.speed || 0) : 0;

    for (let i = Story.crowdMeshes.length - 1; i >= 0; i--) {
      const c = Story.crowdMeshes[i];
      if (!c || !c.mesh) continue;
      const ped = c.ped;
      const stillInWorld =
        !S || !Array.isArray(S.pedestrians) || !ped || S.pedestrians.includes(ped);
      if (
        !stillInWorld ||
        (ped &&
          (ped.isDowned || ped.state === 'injured' || ped.state === 'fading' || ped.state === 'dead'))
      ) {
        if (!stillInWorld) Story.crowdMeshes.splice(i, 1);
        continue;
      }

      if (
        veh &&
        vehSpeed >= 0.08 &&
        Math.abs((veh.y || 0) - (c.baseY || 0)) < 4 &&
        Math.hypot((veh.x || 0) - c.baseX, (veh.z || 0) - c.baseZ) < 6.5 &&
        typeof GTA7.knockDownPedestrian === 'function'
      ) {
        GTA7.knockDownPedestrian(ped, veh.yaw || 0, true, veh.x, veh.z);
        continue;
      }

      ped.x = c.baseX;
      ped.y = c.baseY;
      ped.z = c.baseZ;
      c.phase += 0.28;
      c.mesh.position.set(c.baseX, c.baseY + Math.abs(Math.sin(c.phase)) * 0.35, c.baseZ);
      const rig = c.mesh.userData && c.mesh.userData.rig;
      if (rig) {
        const wave = Math.sin(c.phase) * 0.85;
        if (rig.leftArm) rig.leftArm.rotation.x = -2.4 + wave * 0.3;
        if (rig.rightArm) rig.rightArm.rotation.x = -2.4 - wave * 0.3;
        if (rig.leftLeg) rig.leftLeg.rotation.x = wave * 0.25;
        if (rig.rightLeg) rig.rightLeg.rotation.x = -wave * 0.25;
      }
    }
  }

  function updateInitialMShift(S, p) {
    if (Story.initialMReached) return;
    const dist = Math.hypot((p.x || 0) - Story.initialMSpot.x, (p.z || 0) - Story.initialMSpot.z);
    if (dist < 11) {
      Story.initialMReached = true;
      if (Story.initialMBeacon) {
        Story.initialMBeacon.visible = false;
      }
      syncFourYearsLaterState(S, p);
      showStoryBanner(
        '[M] moved to THE ROYAL MIRAGE CASINO! Head over to the basement parlors.',
        true,
        '#38bdf8'
      );
    }
  }

  function shouldStartFourYearsLater(S, p) {
    if (Story.wokeUpAlone || !p) return false;
    const finale = GTA7.StarlightFinale && GTA7.StarlightFinale.state;
    if (finale && finale.active && !finale.completed) return false;
    return Boolean(
      (S &&
        (S.homeWakeup ||
          S.playerRetired ||
          S.timeskipYears === 4 ||
          S.fourYearsLater ||
          S.storyChapter === 'RETIRED_AT_HOME_NO_MARCUS')) ||
        p.retired
    );
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !S.scene) return;

    if (Story.bannerTimer > 0) {
      Story.bannerTimer--;
      if (Story.bannerTimer === 0 && Story.bannerEl) {
        Story.bannerEl.style.display = 'none';
      }
    }

    if (shouldStartFourYearsLater(S, p)) {
      Story.wokeUpAlone = true;
      Story.prevInVehicle = p.inVehicle || null;
      spawnCheeringCrowd(S.scene, p);
      spawnInitialMBeacon(S.scene, p);
      spawnRoyalMirageCasinoBeacon(S.scene);
      clearWantedLevel(S, p);
      p.smokeConcealTimer = 0;
      syncFourYearsLaterState(S, p);

      showStoryBanner(
        '4 YEARS LATER: Shattered knee, desk job, $85,000 debt to Vinny "The Clock" Moretti (48h) & lost silver LSPD chip. Follow [M] to The Royal Mirage Casino!',
        true,
        '#facc15'
      );
    }

    if (Story.wokeUpAlone) {
      if (!Story.crowdSpawned) {
        spawnCheeringCrowd(S.scene, p);
      }
      if (!Story.initialMBeacon) {
        spawnInitialMBeacon(S.scene, p);
      }
      if (!Story.casinoBeacon) {
        spawnRoyalMirageCasinoBeacon(S.scene);
      }
      updateCrowdCheers(p);
      updateCarEntryRadioTrigger(p);
      updateInitialMShift(S, p);
    }
  }

  GTA7.updateFourYearsLater = tick;

  if (typeof GTA7.updateStreetLife === 'function' && !GTA7._fourYearsWrapped) {
    GTA7._fourYearsWrapped = true;
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      tick();
      return res;
    };
  } else if (!GTA7._fourYearsInterval) {
    GTA7._fourYearsInterval = setInterval(() => {
      if (typeof GTA7.updateStreetLife !== 'function') {
        tick();
      }
    }, 100);
  }
})();
