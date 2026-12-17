window.GTA7 = window.GTA7 || {};

(function () {
  const HOME = {
    x: 0,
    z: 0,
    crowdRadius: 8
  };

  const ROYAL_MIRAGE_CASINO = {
    name: 'THE ROYAL MIRAGE CASINO (BASEMENT PARLORS)',
    x: 260,
    z: -340,
    marker: 'M'
  };

  const Story = {
    wokeUpAlone: false,
    crowdSpawned: false,
    mUpdatedToCasino: false,
    prevInVehicle: null,
    carRadioCooldown: 0,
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
    }
    if (p) {
      p.wantedLevel = 0;
      p.wanted = 0;
    }
  }

  function clearAnyCompanion() {
    const S = GTA7.State;
    if (!S) return;
    S.marcusMission = S.marcusMission || {};
    S.marcusMission.active = false;
    S.marcusActive = false;
    S.marcusCompanion = null;
    if (S.marcusMesh) {
      S.marcusMesh.visible = false;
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
        audio.stationIdx = 3; // 100.1 STORYLINE CHRONICLES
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

  function syncFourYearsLaterState(S, p) {
    if (!S) return;
    clearAnyCompanion();
    clearWantedLevel(S, p);

    S.currentMission = 'four_years_later_royal_mirage';
    S.missionName = 'FOUR YEARS LATER — THE ROYAL MIRAGE';
    S.missionStage = 'head_to_royal_mirage_casino';
    S.missionMarker = 'M';
    S.activeObjective = {
      id: 'four_years_later',
      marker: 'M',
      label: 'M — Head to The Royal Mirage Casino',
      x: ROYAL_MIRAGE_CASINO.x,
      z: ROYAL_MIRAGE_CASINO.z,
      targetName: ROYAL_MIRAGE_CASINO.name
    };
    S.waypoint = {
      x: ROYAL_MIRAGE_CASINO.x,
      z: ROYAL_MIRAGE_CASINO.z,
      label: 'M: The Royal Mirage Casino'
    };
    S.mMarker = {
      letter: 'M',
      x: ROYAL_MIRAGE_CASINO.x,
      z: ROYAL_MIRAGE_CASINO.z,
      title: ROYAL_MIRAGE_CASINO.name
    };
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
      p.objectiveMarker = 'M';
      p.objectiveTarget = {
        x: ROYAL_MIRAGE_CASINO.x,
        z: ROYAL_MIRAGE_CASINO.z,
        label: 'The Royal Mirage Casino'
      };
    }

    const markerEl =
      document.getElementById('mission-marker') ||
      document.getElementById('m-marker') ||
      document.querySelector('[data-mission-marker]');
    if (markerEl) {
      markerEl.textContent = 'M: THE ROYAL MIRAGE CASINO';
    }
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

  function spawnCheeringCrowd(scene, p) {
    if (!scene || Story.crowdSpawned) return;
    Story.crowdSpawned = true;

    const createMesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? (opts) => GTA7.Models.createHumanMesh(opts)
        : (opts) => makeFallbackPersonMesh(opts.jacketHex, opts.accentHex);

    const offsets = [
      { x: -6, z: 7, jacket: 0x38bdf8, accent: 0xfacc15 },
      { x: -3, z: 9, jacket: 0xf43f5e, accent: 0x4ade80 },
      { x: 3, z: 9, jacket: 0xa855f7, accent: 0xfacc15 },
      { x: 6, z: 7, jacket: 0x22c55e, accent: 0x38bdf8 },
      { x: -8, z: 4, jacket: 0xf97316, accent: 0xf8fafc },
      { x: 8, z: 4, jacket: 0x06b6d4, accent: 0xf43f5e }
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
      m.position.set((p ? p.x : 0) + o.x, p ? p.y || 0 : 0, (p ? p.z : 0) + o.z);
      scene.add(m);
      Story.crowdMeshes.push({ mesh: m, phase: idx * 0.9 });
    });
  }

  function spawnRoyalMirageCasinoBeacon(scene) {
    if (!scene || Story.casinoBeacon) return;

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

  function updateCrowdCheers() {
    for (const c of Story.crowdMeshes) {
      if (!c || !c.mesh) continue;
      c.phase += 0.28;
      c.mesh.position.y += Math.abs(Math.sin(c.phase)) * 0.08;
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

  function shouldStartFourYearsLater(S, p) {
    if (Story.wokeUpAlone || !p) return false;
    const afterSiege = Boolean(
      S && (S.homeWakeup || S.playerRetired || S.timeskipYears === 4)
    );
    const movedFromOrigin = Math.hypot((p.x || 0) - HOME.x, (p.z || 0) - HOME.z) >= 2;
    return afterSiege || movedFromOrigin;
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
      syncFourYearsLaterState(S, p);
      spawnCheeringCrowd(S.scene, p);
      spawnRoyalMirageCasinoBeacon(S.scene);
      Story.mUpdatedToCasino = true;

      showStoryBanner(
        '4 YEARS LATER (ALONE): Shattered knee, desk job, $85,000 debt to Vinny "The Clock" Moretti (48h) & lost silver LSPD chip. Wanted level cleared — [M] → The Royal Mirage Casino',
        true,
        '#facc15'
      );
    }

    if (Story.wokeUpAlone) {
      clearWantedLevel(S, p);
      updateCrowdCheers();
      updateCarEntryRadioTrigger(p);
      if (Story.mUpdatedToCasino) {
        syncFourYearsLaterState(S, p);
      }
    }
  }

  GTA7.updateFourYearsLater = tick;

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      tick();
      return res;
    };
  }

  setInterval(() => {
    if (typeof GTA7.updateStreetLife !== 'function') {
      tick();
    }
  }, 100);
})();
