window.GTA7 = window.GTA7 || {};

(function () {
  const FINALE_CONFIG = {
    towerX: 0,
    towerZ: -200,
    midFloorY: 70,
    roofDeckY: 140,
    crownPadY: 154,
    liftOffsetX: 34,
    liftOffsetZ: 0,
    liftCallRadius: 12,
    extractRadius: 16,
    holdSeconds: 8,
    victorMaxHp: 450,
    storageKey: 'gta7_starlight_finale_v4',
    bannerId: 'starlight-finale-banner',
    modalId: 'starlight-finale-modal'
  };

  const state = {
    active: false,
    completed: false,
    freeRoamUnlocked: false,
    extractX: FINALE_CONFIG.towerX,
    extractZ: FINALE_CONFIG.towerZ,
    phase: 'idle', // idle | heli_escort | lift_approach | lift_riding | victor_boss | rescue_maya | roof_siege | extract_hold | epilogue | free_roam
    liftY: 0,
    liftTargetY: 0,
    liftState: 'ground', // ground | moving | mid | roof
    playerOnLift: false,
    victorHp: FINALE_CONFIG.victorMaxHp,
    victorDefeated: false,
    mayaSaved: false,
    pylonsRemaining: 4,
    guardsRemaining: 6,
    holdRemaining: FINALE_CONFIG.holdSeconds,
    danteCalled: false,
    danteArrived: false,
    heliX: 630,
    heliY: 44,
    heliZ: -310,
    bannerTimer: 0,
    lastBannerText: ''
  };

  const Rig = {
    towerGroup: null,
    liftGroup: null,
    liftCar: null,
    midRing: null,
    victorMesh: null,
    victorAura: null,
    mayaMesh: null,
    padRing: null,
    beam: null,
    chopper: null,
    escortChopper: null,
    rotors: [],
    pylons: [],
    drones: [],
    guards: [],
    searchlights: [],
    bannerEl: null,
    hudEl: null,
    modalEl: null,
    escBound: false,
    inputBound: false,
    callTimer: null,
    clock: 0,
    lastFrameMs: 0
  };

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(FINALE_CONFIG.storageKey);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && typeof d === 'object') {
        state.completed = Boolean(d.completed);
        state.freeRoamUnlocked = Boolean(d.freeRoamUnlocked || d.completed);
        state.victorDefeated = Boolean(d.victorDefeated);
        state.mayaSaved = Boolean(d.mayaSaved);
        if (typeof d.extractX === 'number') state.extractX = d.extractX;
        if (typeof d.extractZ === 'number') state.extractZ = d.extractZ;
      }
    } catch (_) {}
  }

  function savePersisted() {
    try {
      localStorage.setItem(
        FINALE_CONFIG.storageKey,
        JSON.stringify({
          completed: state.completed,
          freeRoamUnlocked: state.freeRoamUnlocked,
          victorDefeated: state.victorDefeated,
          mayaSaved: state.mayaSaved,
          extractX: state.extractX,
          extractZ: state.extractZ
        })
      );
    } catch (_) {}
  }

  function ensureBanner() {
    if (Rig.bannerEl) return Rig.bannerEl;
    const host = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = FINALE_CONFIG.bannerId;
    el.style.cssText = [
      'position:fixed',
      'top:168px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(7,11,24,0.96)',
      'border:2px solid #facc15',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:12px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'z-index:34',
      'pointer-events:none',
      'display:none',
      'max-width:94vw',
      'text-align:center',
      'box-shadow:0 12px 32px rgba(0,0,0,0.85)'
    ].join(';');
    host.appendChild(el);
    Rig.bannerEl = el;
    return el;
  }

  function ensureBossHud() {
    if (Rig.hudEl) return Rig.hudEl;
    const host = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.id = 'starlight-boss-hud';
    el.style.cssText = [
      'position:fixed',
      'top:88px',
      'left:50%',
      'transform:translateX(-50%)',
      'width:min(420px,90vw)',
      'background:rgba(15,23,42,0.94)',
      'border:1px solid #ef4444',
      'border-radius:10px',
      'padding:8px 12px',
      'font-family:monospace',
      'color:#f8fafc',
      'z-index:33',
      'pointer-events:none',
      'display:none'
    ].join(';');
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:5px;">
        <span style="color:#fca5a5;">VICTOR • ATRIUM BOSS</span>
        <span id="starlight-victor-hp-text">450 / 450</span>
      </div>
      <div style="height:8px;background:#1e293b;border-radius:999px;overflow:hidden;">
        <div id="starlight-victor-hp-bar" style="height:100%;width:100%;background:linear-gradient(90deg,#ef4444,#f97316);"></div>
      </div>
    `;
    host.appendChild(el);
    Rig.hudEl = el;
    return el;
  }

  function syncBossHud(nearMidFloor) {
    const el = ensureBossHud();
    if (!state.active || state.victorDefeated || !nearMidFloor) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    const pct = Math.max(0, Math.min(100, (state.victorHp / FINALE_CONFIG.victorMaxHp) * 100));
    const bar = document.getElementById('starlight-victor-hp-bar');
    const txt = document.getElementById('starlight-victor-hp-text');
    if (bar) bar.style.width = `${pct}%`;
    if (txt) txt.textContent = `${Math.max(0, Math.ceil(state.victorHp))} / ${FINALE_CONFIG.victorMaxHp}`;
  }

  function showBanner(text, borderHex = '#facc15', durationFrames = 380) {
    const el = ensureBanner();
    el.style.borderColor = borderHex;
    el.textContent = text;
    el.style.display = 'block';
    state.lastBannerText = text;
    state.bannerTimer = durationFrames;
  }

  function ensureFinaleModal() {
    if (Rig.modalEl) return Rig.modalEl;
    const wrap = document.createElement('div');
    wrap.id = FINALE_CONFIG.modalId;
    wrap.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:980',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'background:rgba(2,6,18,0.86)',
      'backdrop-filter:blur(6px)',
      'padding:16px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,monospace'
    ].join(';');
    wrap.innerHTML = `
      <div style="width:100%;max-width:490px;background:#091021;border:2px solid #facc15;border-radius:18px;padding:20px;color:#f8fafc;box-shadow:0 24px 64px rgba(0,0,0,0.92);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:10px;margin-bottom:14px;">
          <strong id="starlight-finale-title" style="color:#facc15;font-size:14px;">🚁 STARLIGHT TOWER • EXTRACTION</strong>
          <button id="starlight-finale-close" type="button" style="background:#1e293b;border:1px solid #475569;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <div id="starlight-finale-summary" style="font-size:12px;line-height:1.65;color:#cbd5e1;margin-bottom:16px;"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button id="starlight-finale-stay" type="button" style="padding:9px 14px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-weight:800;cursor:pointer;">Continue Free Roam</button>
          <button id="starlight-finale-confirm" type="button" style="padding:9px 16px;border-radius:8px;border:none;background:#22c55e;color:#052e16;font-weight:900;cursor:pointer;">Extract With Maya & Dante</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const closeToFreeRoam = () => {
      wrap.style.display = 'none';
      const p = GTA7.State && GTA7.State.player;
      if (p && p.activeModal === 'starlight_finale') p.activeModal = null;
      if (state.completed) {
        state.freeRoamUnlocked = true;
        state.phase = 'free_roam';
        savePersisted();
      }
    };

    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) closeToFreeRoam();
    });
    document.getElementById('starlight-finale-close').addEventListener('click', closeToFreeRoam);
    document.getElementById('starlight-finale-stay').addEventListener('click', closeToFreeRoam);
    document.getElementById('starlight-finale-confirm').addEventListener('click', () => {
      completeFinale();
      const summary = document.getElementById('starlight-finale-summary');
      const title = document.getElementById('starlight-finale-title');
      const confirmBtn = document.getElementById('starlight-finale-confirm');
      if (title) title.textContent = '✨ FINALE COMPLETE • FREE ROAM UNLOCKED';
      if (summary) {
        summary.innerHTML = `
          <div>Maya is safe and the syndicate is broken.</div>
          <div style="margin-top:8px;color:#4ade80;">+£50,000 payout • Vinny debt cleared.</div>
          <div style="margin-top:8px;color:#94a3b8;">Close this window to keep exploring, riding the lift, or adding side missions later.</div>
        `;
      }
      if (confirmBtn) confirmBtn.style.display = 'none';
    });

    if (!Rig.escBound) {
      Rig.escBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && wrap.style.display !== 'none') {
          e.preventDefault();
          closeToFreeRoam();
        }
      });
    }

    Rig.modalEl = wrap;
    return wrap;
  }

  function buildHumanoid(torsoHex, accentHex, scale = 1) {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(1.4 * scale, 2.3 * scale, 0.95 * scale),
      new THREE.MeshStandardMaterial({ color: torsoHex, metalness: 0.55, roughness: 0.3 })
    );
    torso.position.y = 1.65 * scale;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.95 * scale, 0.95 * scale, 0.95 * scale),
      new THREE.MeshStandardMaterial({ color: 0xe0ac69, roughness: 0.6 })
    );
    head.position.y = 3.25 * scale;
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.5 * scale, 0.32 * scale, 1.05 * scale),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    trim.position.y = 2.4 * scale;
    g.add(torso, head, trim);
    return g;
  }

  function buildDrone() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.7, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.2 })
    );
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    eye.position.set(0, -0.2, 1.15);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.12, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(hull, eye, ring);
    g.raycast = () => {};
    return g;
  }

  function buildChopper(accentHex = 0x22c55e, scale = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.8 * scale, 2.3 * scale, 9.2 * scale),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.2 })
    );
    body.position.y = 2.2 * scale;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(3.92 * scale, 0.48 * scale, 7.6 * scale),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    stripe.position.y = 2.4 * scale;
    const rotor = new THREE.Mesh(
      new THREE.BoxGeometry(14 * scale, 0.2 * scale, 0.55 * scale),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    rotor.position.y = 3.8 * scale;
    g.add(body, stripe, rotor);
    g.userData.rotor = rotor;
    return g;
  }

  function ensureTowerCitadel(scene) {
    if (!scene || !window.THREE) return;
    if (!Rig.escortChopper) {
      Rig.escortChopper = buildChopper(0x38bdf8, 1.05);
      Rig.escortChopper.visible = false;
      scene.add(Rig.escortChopper);
    }
    if (Rig.towerGroup) return;

    const cx = state.extractX;
    const cz = state.extractZ;
    const midY = FINALE_CONFIG.midFloorY;
    const roofY = FINALE_CONFIG.roofDeckY;
    const padY = FINALE_CONFIG.crownPadY;

    const group = new THREE.Group();
    group.name = 'starlightCitadelTowerRig';
    group.position.set(cx, 0, cz);

    const midRing = new THREE.Mesh(
      new THREE.RingGeometry(18, 24, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    midRing.rotation.x = -Math.PI / 2;
    midRing.position.y = midY + 0.4;
    midRing.raycast = () => {};

    const victorMesh = buildHumanoid(0x111827, 0xef4444, 1.35);
    victorMesh.position.set(0, midY, 0);
    const victorAura = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    victorAura.rotation.x = -Math.PI / 2;
    victorAura.position.y = 0.25;
    victorMesh.add(victorAura);

    const mayaMesh = buildHumanoid(0xf43f5e, 0xfacc15, 0.95);
    mayaMesh.position.set(6, midY, -5);
    mayaMesh.visible = state.mayaSaved;

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 28, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0x0b1222, metalness: 0.8, roughness: 0.25 })
    );
    crown.position.y = roofY + 6;
    crown.raycast = () => {};

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 42, 6),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    spire.position.y = roofY + 32;
    spire.raycast = () => {};

    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(11.5, 13.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = padY + 0.3;
    padRing.raycast = () => {};

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 80, 14),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.18 })
    );
    beam.position.y = padY + 40;
    beam.raycast = () => {};

    const chopper = buildChopper(0x22c55e, 1);
    chopper.position.set(0, padY + 1.2, 0);
    chopper.visible = false;

    group.add(midRing, victorMesh, mayaMesh, crown, spire, padRing, beam, chopper);

    Rig.pylons = [];
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5;
      const pMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 2.1, 12, 6),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x0284c7, emissiveIntensity: 0.7 })
      );
      pMesh.position.set(Math.cos(ang) * 24, padY + 5, Math.sin(ang) * 24);
      group.add(pMesh);
      Rig.pylons.push({ mesh: pMesh, alive: true, angle: ang });
    }

    Rig.guards = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const gMesh = buildHumanoid(0x1e293b, 0xef4444, 1);
      gMesh.position.set(Math.cos(ang) * 18, padY, Math.sin(ang) * 18);
      group.add(gMesh);
      Rig.guards.push({ mesh: gMesh, alive: true, angle: ang, radius: 18 });
    }

    Rig.drones = [];
    for (let i = 0; i < 6; i++) {
      const dMesh = buildDrone();
      const ang = (i / 6) * Math.PI * 2;
      dMesh.position.set(Math.cos(ang) * 44, padY + 14 + (i % 2) * 10, Math.sin(ang) * 44);
      group.add(dMesh);
      Rig.drones.push({ mesh: dMesh, alive: true, angle: ang, radius: 44, altitude: padY + 14 + (i % 2) * 10 });
    }

    Rig.searchlights = [];
    for (let i = 0; i < 4; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(7, 75, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.12, side: THREE.DoubleSide })
      );
      cone.position.set(0, padY + 30, 0);
      cone.rotation.z = 0.55;
      cone.rotation.y = (i / 4) * Math.PI * 2;
      cone.raycast = () => {};
      group.add(cone);
      Rig.searchlights.push(cone);
    }

    scene.add(group);

    const liftGroup = new THREE.Group();
    liftGroup.name = 'starlightExpressLift';
    liftGroup.position.set(cx + FINALE_CONFIG.liftOffsetX, 0, cz + FINALE_CONFIG.liftOffsetZ);

    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, padY + 2, 8),
      new THREE.MeshBasicMaterial({ color: 0x64748b })
    );
    cable.position.y = (padY + 2) * 0.5;
    cable.raycast = () => {};

    const car = new THREE.Group();
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.6, 7.8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0369a1, emissiveIntensity: 0.55 })
    );
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 5.4, 7.9),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
    );
    frame.position.y = 2.7;
    car.add(floor, frame);
    liftGroup.add(cable, car);
    scene.add(liftGroup);

    Rig.towerGroup = group;
    Rig.liftGroup = liftGroup;
    Rig.liftCar = car;
    Rig.midRing = midRing;
    Rig.victorMesh = victorMesh;
    Rig.victorAura = victorAura;
    Rig.mayaMesh = mayaMesh;
    Rig.padRing = padRing;
    Rig.beam = beam;
    Rig.chopper = chopper;
    Rig.rotors = [chopper.userData.rotor, Rig.escortChopper.userData.rotor].filter(Boolean);
  }

  function closePhoneModalIfOpen() {
    if (typeof GTA7.closePocketUi === 'function') GTA7.closePocketUi();
    const pocket = document.getElementById('pocket-gear-modal');
    if (pocket) pocket.style.display = 'none';
    const contacts = document.querySelector('[data-phone-contacts], #phone-contacts-modal, .phone-contacts-modal');
    if (contacts) {
      contacts.style.display = 'none';
      contacts.classList.add('hidden');
    }
    const p = GTA7.State && GTA7.State.player;
    if (p && (p.activeModal === 'pocket_gear' || p.activeModal === 'phone_contacts')) {
      p.activeModal = null;
    }
  }

  function clearWantedForFinale(S, p) {
    if (S) {
      S.wantedLevel = 0;
      S.wanted = 0;
      S.pendingDispatch = null;
      S.policeRadioMessage = null;
    }
    if (p) {
      p.wantedLevel = 0;
      p.wanted = 0;
      p.inCellSanctuary = false;
    }
  }

  function startFinale(coords = {}) {
    const S = GTA7.State;
    const p = S && S.player;
    if (typeof coords.x === 'number') state.extractX = coords.x;
    if (typeof coords.z === 'number') state.extractZ = coords.z;

    state.active = true;
    state.danteCalled = true;
    state.danteArrived = true;
    state.liftY = 0;
    state.liftTargetY = FINALE_CONFIG.midFloorY;
    state.liftState = 'ground';
    state.playerOnLift = false;
    state.victorHp = FINALE_CONFIG.victorMaxHp;
    state.victorDefeated = false;
    state.mayaSaved = false;
    state.pylonsRemaining = 4;
    state.guardsRemaining = 6;
    state.holdRemaining = FINALE_CONFIG.holdSeconds;
    state.phase = 'heli_escort';

    const anchor = (p && p.inVehicle) || p || { x: 630, z: -310 };
    state.heliX = (anchor.x || 630) + 18;
    state.heliZ = (anchor.z || -310) - 18;
    state.heliY = (anchor.y || 0) + 32;

    if (S && S.scene) {
      ensureTowerCitadel(S.scene);
      if (Rig.escortChopper) {
        Rig.escortChopper.visible = true;
        Rig.escortChopper.position.set(state.heliX, state.heliY, state.heliZ);
      }
      if (Rig.victorMesh) Rig.victorMesh.visible = true;
      if (Rig.mayaMesh) Rig.mayaMesh.visible = false;
      Rig.pylons.forEach((x) => {
        x.alive = true;
        x.mesh.visible = true;
      });
      Rig.guards.forEach((g) => {
        g.alive = true;
        g.mesh.visible = true;
      });
      Rig.drones.forEach((d) => {
        d.alive = true;
        d.mesh.visible = true;
      });
    }

    clearWantedForFinale(S, p);
    showBanner('🚁 Dante’s chopper is inbound — escorting your car to Starlight Plaza [M]!', '#38bdf8', 520);

    if (typeof GTA7.updateFourYearsLater === 'function') {
      GTA7.updateFourYearsLater();
    }
  }

  function callDanteFromPhone(coords = {}) {
    showBanner('📞 Ringing Dante...', '#facc15', 220);
    if (Rig.callTimer) clearTimeout(Rig.callTimer);
    Rig.callTimer = setTimeout(() => {
      Rig.callTimer = null;
      closePhoneModalIfOpen();
      startFinale(coords);
    }, 1100);
  }

  function rideLiftTo(targetY, label) {
    if (!state.active && !state.freeRoamUnlocked) return;
    const S = GTA7.State;
    const p = S && S.player;
    if (p && p.inVehicle) {
      const v = p.inVehicle;
      p.inVehicle = null;
      if (p.mesh) p.mesh.visible = true;
      v.aiState = 'parked';
      v.speed = 0;
    }
    state.liftTargetY = targetY;
    state.liftState = 'moving';
    state.playerOnLift = true;
    state.phase = 'lift_riding';
    showBanner(label || `🛗 EXPRESS LIFT → ${targetY}m...`, '#38bdf8', 320);
  }

  function damageVictor(amount = 90) {
    if (!state.active || state.victorDefeated) return false;
    state.victorHp = Math.max(0, state.victorHp - amount);
    if (state.victorHp > 0) {
      showBanner(`⚔️ VICTOR HIT! (${Math.ceil(state.victorHp)}/${FINALE_CONFIG.victorMaxHp} HP)`, '#f97316', 220);
      return true;
    }
    state.victorDefeated = true;
    state.phase = 'rescue_maya';
    if (Rig.victorMesh) Rig.victorMesh.visible = false;
    if (Rig.mayaMesh) Rig.mayaMesh.visible = true;
    savePersisted();
    showBanner('💥 VICTOR DEFEATED! Press [E] or [F] to rescue Maya.', '#4ade80', 460);
    return true;
  }

  function rescueMaya() {
    if (!state.victorDefeated || state.mayaSaved) return false;
    state.mayaSaved = true;
    state.phase = 'roof_siege';
    savePersisted();
    showBanner('💛 MAYA RESCUED! Ride the Express Lift to the Crown Helipad (154m).', '#facc15', 480);
    return true;
  }

  function breachNearestRoofDefense() {
    const alivePylon = Rig.pylons.find((x) => x.alive);
    if (alivePylon) {
      alivePylon.alive = false;
      alivePylon.mesh.visible = false;
      state.pylonsRemaining = Rig.pylons.filter((x) => x.alive).length;
      showBanner(`⚡ PYLON SHATTERED! (${state.pylonsRemaining} left)`, '#4ade80', 240);
      return true;
    }
    const aliveGuard = Rig.guards.find((g) => g.alive);
    if (aliveGuard) {
      aliveGuard.alive = false;
      aliveGuard.mesh.visible = false;
      state.guardsRemaining = Rig.guards.filter((g) => g.alive).length;
      Rig.drones.forEach((d, idx) => {
        if (d.alive && idx < 2) {
          d.alive = false;
          d.mesh.visible = false;
        }
      });
      showBanner(`🎯 GUARD DOWN! (${state.guardsRemaining} left)`, '#f97316', 240);
      return true;
    }
    return false;
  }

  function openExtractModal() {
    const S = GTA7.State;
    const p = S && S.player;
    if (p && p.activeModal === 'starlight_finale') return;
    const modal = ensureFinaleModal();
    const title = document.getElementById('starlight-finale-title');
    const summary = document.getElementById('starlight-finale-summary');
    const confirmBtn = document.getElementById('starlight-finale-confirm');

    if (title) title.textContent = '🚁 STARLIGHT TOWER • EXTRACTION';
    if (confirmBtn) confirmBtn.style.display = state.completed ? 'none' : 'inline-block';
    if (summary) {
      summary.innerHTML = `
        <div>Victor: <strong style="color:${state.victorDefeated ? '#4ade80' : '#f87171'};">${state.victorDefeated ? 'Defeated' : 'Active'}</strong> • Maya: <strong style="color:${state.mayaSaved ? '#4ade80' : '#facc15'};">${state.mayaSaved ? 'Rescued' : 'Atrium'}</strong></div>
        <div style="margin-top:6px;">Roof Pylons Left: <strong>${state.pylonsRemaining}</strong> • Guards Left: <strong>${state.guardsRemaining}</strong></div>
        <div style="margin-top:6px;color:#94a3b8;">Completing extraction keeps you in free roam for future side missions.</div>
      `;
    }

    if (p) p.activeModal = 'starlight_finale';
    modal.style.display = 'flex';
  }

  function completeFinale() {
    const S = GTA7.State;
    const p = S && S.player;
    state.completed = true;
    state.freeRoamUnlocked = true;
    state.mayaSaved = true;
    state.phase = 'epilogue';
    savePersisted();

    if (p) {
      p.money = (p.money || 0) + 50000;
      p.debtToVinny = 0;
      p.inCellSanctuary = false;
    }
    if (S && S.royalMirageCasino) S.royalMirageCasino.debtAmount = 0;
    clearWantedForFinale(S, p);
    showBanner('✨ FINALE COMPLETE! Free roam active — side missions ready.', '#4ade80', 540);

    if (typeof GTA7.saveCheckpoint === 'function') {
      GTA7.saveCheckpoint('Starlight Finale Complete');
    }
  }

  function stopFinale() {
    if (Rig.callTimer) {
      clearTimeout(Rig.callTimer);
      Rig.callTimer = null;
    }
    state.active = false;
    state.playerOnLift = false;
    state.phase = state.completed ? 'free_roam' : 'idle';
    if (Rig.hudEl) Rig.hudEl.style.display = 'none';
    if (Rig.chopper) Rig.chopper.visible = false;
    if (Rig.escortChopper) Rig.escortChopper.visible = false;
    if (Rig.bannerEl) Rig.bannerEl.style.display = 'none';
    if (Rig.modalEl) Rig.modalEl.style.display = 'none';
    const p = GTA7.State && GTA7.State.player;
    if (p && p.activeModal === 'starlight_finale') p.activeModal = null;
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;
    if (!state.active && !state.freeRoamUnlocked) return;
    if (state.completed) return;

    const now = performance.now();
    const dt = Rig.lastFrameMs ? Math.min(0.1, (now - Rig.lastFrameMs) / 1000) : 0.016;
    Rig.lastFrameMs = now;
    Rig.clock += dt;

    if (S.scene) {
      ensureTowerCitadel(S.scene);

      if (Rig.escortChopper && state.danteArrived) {
        const anchor = p.inVehicle || p;
        const desiredX = (anchor.x || 0) + Math.cos(Rig.clock * 0.7) * 16;
        const desiredZ = (anchor.z || 0) + Math.sin(Rig.clock * 0.7) * 16;
        const desiredY = (anchor.y || 0) + 26 + Math.sin(Rig.clock * 2.2) * 1.4;
        state.heliX += (desiredX - state.heliX) * Math.min(1, dt * 2.4);
        state.heliZ += (desiredZ - state.heliZ) * Math.min(1, dt * 2.4);
        state.heliY += (desiredY - state.heliY) * Math.min(1, dt * 2.4);
        Rig.escortChopper.visible = true;
        Rig.escortChopper.position.set(state.heliX, state.heliY, state.heliZ);
        Rig.escortChopper.rotation.y = Math.atan2((anchor.x || 0) - state.heliX, (anchor.z || 0) - state.heliZ);
      }

      if (state.liftState === 'moving') {
        const diff = state.liftTargetY - state.liftY;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 32);
        state.liftY += step;
        if (Math.abs(state.liftTargetY - state.liftY) < 0.25) {
          state.liftY = state.liftTargetY;
          state.playerOnLift = false;
          if (state.liftY <= 0.5) state.liftState = 'ground';
          else if (Math.abs(state.liftY - FINALE_CONFIG.midFloorY) < 2) {
            state.liftState = 'mid';
            state.phase = state.victorDefeated ? 'rescue_maya' : 'victor_boss';
          } else {
            state.liftState = 'roof';
            state.phase = 'roof_siege';
          }
        }
      }

      if (Rig.liftCar) Rig.liftCar.position.y = state.liftY;
      if (state.playerOnLift) {
        p.x = state.extractX + FINALE_CONFIG.liftOffsetX;
        p.z = state.extractZ + FINALE_CONFIG.liftOffsetZ;
        p.y = state.liftY + 0.8;
        if (p.mesh) p.mesh.position.set(p.x, p.y, p.z);
      }

      if (Rig.victorMesh && !state.victorDefeated) {
        Rig.victorMesh.rotation.y += dt * 1.1;
      }
      Rig.pylons.forEach((py, i) => {
        if (py.alive) py.mesh.position.y = FINALE_CONFIG.crownPadY + 5 + Math.sin(Rig.clock * 2.5 + i) * 0.6;
      });
      Rig.guards.forEach((g) => {
        if (!g.alive) return;
        g.angle += dt * 0.35;
        g.mesh.position.x = Math.cos(g.angle) * g.radius;
        g.mesh.position.z = Math.sin(g.angle) * g.radius;
      });
      Rig.drones.forEach((d, i) => {
        if (!d.alive) return;
        d.angle += dt * (0.7 + i * 0.05);
        d.mesh.position.x = Math.cos(d.angle) * d.radius;
        d.mesh.position.z = Math.sin(d.angle) * d.radius;
        d.mesh.position.y = d.altitude + Math.sin(Rig.clock * 3 + i) * 2.2;
      });
      Rig.searchlights.forEach((cone, i) => {
        cone.rotation.y += dt * (i % 2 === 0 ? 0.55 : -0.45);
      });
      if (Rig.chopper) {
        Rig.chopper.visible = state.active || state.completed;
        Rig.chopper.position.y = Math.sin(Rig.clock * 1.5) * 0.3;
      }
      Rig.rotors.forEach((r) => {
        r.rotation.y += dt * 36;
      });
    }

    if (state.bannerTimer > 0) {
      state.bannerTimer -= 1;
      if (state.bannerTimer === 0 && Rig.bannerEl) Rig.bannerEl.style.display = 'none';
    }

    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const py = p.y || 0;
    const nearMid =
      Math.abs(py - FINALE_CONFIG.midFloorY) < 14 &&
      Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ) < 35;
    const nearRoof = py >= FINALE_CONFIG.roofDeckY - 8;
    const liftDist = Math.hypot(
      (px || 0) - (state.extractX + FINALE_CONFIG.liftOffsetX),
      (pz || 0) - (state.extractZ + FINALE_CONFIG.liftOffsetZ)
    );
    const padDist = Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ);

    syncBossHud(nearMid);

    if (nearRoof && padDist <= FINALE_CONFIG.extractRadius && !state.completed && !p.activeModal) {
      state.holdRemaining = Math.max(0, state.holdRemaining - dt);
      if (state.holdRemaining <= 0) openExtractModal();
    }

    const promptEl = document.getElementById('prompt-banner');
    if (promptEl && !p.activeModal) {
      if (liftDist <= FINALE_CONFIG.liftCallRadius) {
        promptEl.textContent = 'Press [E]: Express Lift (Ground ↔ Atrium 70m ↔ Crown 154m)';
        promptEl.classList.remove('hidden');
      } else if (nearMid && !state.victorDefeated) {
        promptEl.textContent = 'Press [F]: Strike Victor in the Atrium';
        promptEl.classList.remove('hidden');
      } else if (nearMid && state.victorDefeated && !state.mayaSaved) {
        promptEl.textContent = 'Press [E] or [F]: Rescue Maya';
        promptEl.classList.remove('hidden');
      } else if (nearRoof && (state.pylonsRemaining > 0 || state.guardsRemaining > 0)) {
        promptEl.textContent = `Press [F]: Breach Crown Defenses (${state.pylonsRemaining + state.guardsRemaining} left)`;
        promptEl.classList.remove('hidden');
      } else if (nearRoof && padDist <= FINALE_CONFIG.extractRadius && !state.completed) {
        promptEl.textContent = `HOLDING LZ: ${state.holdRemaining.toFixed(1)}s (or Press [E] to board)`;
        promptEl.classList.remove('hidden');
      }
    }

    if (!Rig.inputBound) {
      Rig.inputBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.key !== 'f' && e.key !== 'F') return;
        const curP = GTA7.State && GTA7.State.player;
        if (!curP || curP.activeModal) return;
        const cx = curP.inVehicle ? curP.inVehicle.x : curP.x;
        const cz = curP.inVehicle ? curP.inVehicle.z : curP.z;
        const cy = curP.y || 0;
        const curMid =
          Math.abs(cy - FINALE_CONFIG.midFloorY) < 14 &&
          Math.hypot((cx || 0) - state.extractX, (cz || 0) - state.extractZ) < 35;
        const curRoof = cy >= FINALE_CONFIG.roofDeckY - 8;

        if (curMid && !state.victorDefeated) damageVictor(95);
        else if (curMid && state.victorDefeated && !state.mayaSaved) rescueMaya();
        else if (curRoof) breachNearestRoofDefense();
      });
    }
  }

  loadPersisted();

  GTA7.StarlightFinale = {
    state,
    sideMissions: [],
    start: startFinale,
    startHeliExtract: startFinale,
    callDanteFromPhone,
    rideLiftTo,
    damageVictor,
    rescueMaya,
    breachNearestRoofDefense,
    openExtractModal,
    complete: completeFinale,
    stop: stopFinale,
    tick,
    update: tick
  };

  if (typeof GTA7.handleInteract === 'function' && !GTA7._starlightFinaleInteractWrapped) {
    GTA7._starlightFinaleInteractWrapped = true;
    const orig = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
      if (!p || p.activeModal) return orig.apply(this, arguments);
      if (state.completed || (!state.active && !state.freeRoamUnlocked)) return orig.apply(this, arguments);

      const px = p.inVehicle ? p.inVehicle.x : p.x;
      const pz = p.inVehicle ? p.inVehicle.z : p.z;
      const py = p.y || 0;
      const liftDist = Math.hypot(
        (px || 0) - (state.extractX + FINALE_CONFIG.liftOffsetX),
        (pz || 0) - (state.extractZ + FINALE_CONFIG.liftOffsetZ)
      );
      const padDist = Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ);

      if (liftDist <= FINALE_CONFIG.liftCallRadius) {
        if (py < 20) rideLiftTo(FINALE_CONFIG.midFloorY, '🛗 LIFT → ATRIUM (70m)');
        else if (py < FINALE_CONFIG.roofDeckY - 12) rideLiftTo(FINALE_CONFIG.crownPadY, '🛗 LIFT → CROWN (154m)');
        else rideLiftTo(0, '🛗 LIFT → GROUND (0m)');
        return;
      }

      if (Math.abs(py - FINALE_CONFIG.midFloorY) < 14 && state.victorDefeated && !state.mayaSaved) {
        rescueMaya();
        return;
      }

      if (py >= FINALE_CONFIG.roofDeckY - 8 && padDist <= FINALE_CONFIG.extractRadius) {
        openExtractModal();
        return;
      }

      return orig.apply(this, arguments);
    };
  }
})();
