window.GTA7 = window.GTA7 || {};

(function () {
  const FINALE_CONFIG = {
    extractX: 0,
    extractZ: -200,
    extractRadius: 14,
    storageKey: 'gta7_starlight_finale_v1',
    bannerId: 'starlight-finale-banner',
    modalId: 'starlight-finale-modal'
  };

  const state = {
    active: false,
    completed: false,
    extractX: FINALE_CONFIG.extractX,
    extractZ: FINALE_CONFIG.extractZ,
    phase: 'idle', // idle | approach | standoff | extracted
    countdown: 0,
    danteArrived: false,
    lastBannerText: '',
    bannerTimer: 0
  };

  const Rig = {
    group: null,
    padRing: null,
    beam: null,
    chopper: null,
    rotors: [],
    bannerEl: null,
    modalEl: null,
    escBound: false,
    clock: 0
  };

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(FINALE_CONFIG.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.completed = Boolean(parsed.completed);
        if (typeof parsed.extractX === 'number') state.extractX = parsed.extractX;
        if (typeof parsed.extractZ === 'number') state.extractZ = parsed.extractZ;
      }
    } catch (_) {}
  }

  function savePersisted() {
    try {
      localStorage.setItem(
        FINALE_CONFIG.storageKey,
        JSON.stringify({
          completed: state.completed,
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
      'background:rgba(9,13,28,0.96)',
      'border:2px solid #38bdf8',
      'color:#f8fafc',
      'padding:9px 18px',
      'border-radius:12px',
      'font-family:monospace',
      'font-size:12px',
      'font-weight:800',
      'z-index:34',
      'pointer-events:none',
      'display:none',
      'max-width:92vw',
      'text-align:center',
      'box-shadow:0 12px 30px rgba(0,0,0,0.8)'
    ].join(';');
    host.appendChild(el);
    Rig.bannerEl = el;
    return el;
  }

  function showBanner(text, borderHex = '#38bdf8', durationFrames = 360) {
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
      'background:rgba(2,6,18,0.84)',
      'backdrop-filter:blur(6px)',
      'padding:16px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,monospace'
    ].join(';');
    wrap.innerHTML = `
      <div style="width:100%;max-width:460px;background:#091021;border:2px solid #facc15;border-radius:18px;padding:20px;color:#f8fafc;box-shadow:0 24px 64px rgba(0,0,0,0.9);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:10px;margin-bottom:14px;">
          <strong style="color:#facc15;font-size:14px;">🚁 STARLIGHT PLAZA • FINALE EXTRACT</strong>
          <button id="starlight-finale-close" type="button" style="background:#1e293b;border:1px solid #475569;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <div id="starlight-finale-summary" style="font-size:12px;line-height:1.6;color:#cbd5e1;margin-bottom:16px;"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button id="starlight-finale-stay" type="button" style="padding:9px 14px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-weight:800;cursor:pointer;">Stay in Free Roam</button>
          <button id="starlight-finale-confirm" type="button" style="padding:9px 16px;border-radius:8px;border:none;background:#facc15;color:#091021;font-weight:900;cursor:pointer;">Board Chopper</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const closeModal = () => {
      wrap.style.display = 'none';
      const p = GTA7.State && GTA7.State.player;
      if (p && p.activeModal === 'starlight_finale') p.activeModal = null;
    };

    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) closeModal();
    });
    document.getElementById('starlight-finale-close').addEventListener('click', closeModal);
    document.getElementById('starlight-finale-stay').addEventListener('click', closeModal);
    document.getElementById('starlight-finale-confirm').addEventListener('click', () => {
      closeModal();
      completeFinale();
    });

    if (!Rig.escBound) {
      Rig.escBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && wrap.style.display !== 'none') {
          e.preventDefault();
          closeModal();
        }
      });
    }

    Rig.modalEl = wrap;
    return wrap;
  }

  function ensureHelipadRig(scene) {
    if (!scene || !window.THREE) return null;
    if (Rig.group) {
      Rig.group.position.set(state.extractX, 0, state.extractZ);
      return Rig.group;
    }

    const g = new THREE.Group();
    g.name = 'starlightPlazaHelipad';
    g.position.set(state.extractX, 0, state.extractZ);

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11.5, 0.5, 28),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 })
    );
    deck.position.y = 0.25;
    deck.raycast = () => {};

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(8.2, 9.5, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.53;
    ring.raycast = () => {};

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 52, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 })
    );
    beam.position.y = 26;
    beam.raycast = () => {};

    const chopper = new THREE.Group();
    const fuselage = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.1, 7.6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.25 })
    );
    fuselage.position.y = 3.2;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 1.2, 2.4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
    );
    canopy.position.set(0, 3.4, 2.7);
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.2, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    tail.position.set(0, 3.7, -5.8);
    const mainRotor = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.14, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    mainRotor.position.y = 4.55;
    chopper.add(fuselage, canopy, tail, mainRotor);
    chopper.visible = false;

    g.add(deck, ring, beam, chopper);
    scene.add(g);

    Rig.group = g;
    Rig.padRing = ring;
    Rig.beam = beam;
    Rig.chopper = chopper;
    Rig.rotors = [mainRotor];
    return g;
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
    state.phase = 'approach';
    state.danteArrived = true;

    if (S && S.scene) {
      ensureHelipadRig(S.scene);
      if (Rig.chopper) Rig.chopper.visible = true;
    }

    clearWantedForFinale(S, p);
    showBanner('🚁 STARLIGHT FINALE: Reach the Starlight Plaza helipad [M] to extract.', '#facc15', 480);

    if (typeof GTA7.updateFourYearsLater === 'function') {
      GTA7.updateFourYearsLater();
    }
  }

  function openExtractModal() {
    const S = GTA7.State;
    const p = S && S.player;
    const modal = ensureFinaleModal();
    const summary = document.getElementById('starlight-finale-summary');
    const cash = Math.round(p && typeof p.money === 'number' ? p.money : 0).toLocaleString();
    const debt = Math.round(p && typeof p.debtToVinny === 'number' ? p.debtToVinny : 0).toLocaleString();

    if (summary) {
      summary.innerHTML = `
        <div>Dante's chopper is spooling up on <strong>Starlight Plaza</strong>.</div>
        <div style="margin-top:8px;">Cash on hand: <strong style="color:#4ade80;">£${cash}</strong></div>
        <div>Remaining Vinny balance: <strong style="color:#facc15;">£${debt}</strong></div>
      `;
    }

    if (p) p.activeModal = 'starlight_finale';
    modal.style.display = 'flex';
  }

  function completeFinale() {
    const S = GTA7.State;
    const p = S && S.player;
    state.completed = true;
    state.phase = 'extracted';
    savePersisted();

    if (p) {
      p.money = (p.money || 0) + 25000;
      p.debtToVinny = 0;
      p.inCellSanctuary = false;
    }
    if (S && S.royalMirageCasino) {
      S.royalMirageCasino.debtAmount = 0;
    }

    clearWantedForFinale(S, p);
    showBanner('✨ FINALE COMPLETE: Extracted with Dante (+£25,000 • Debt Cleared).', '#4ade80', 600);

    if (typeof GTA7.saveCheckpoint === 'function') {
      GTA7.saveCheckpoint('Starlight Finale Complete');
    }
  }

  function stopFinale() {
    state.active = false;
    state.phase = 'idle';
    if (Rig.chopper) Rig.chopper.visible = false;
    if (Rig.bannerEl) Rig.bannerEl.style.display = 'none';
    if (Rig.modalEl) Rig.modalEl.style.display = 'none';
    const p = GTA7.State && GTA7.State.player;
    if (p && p.activeModal === 'starlight_finale') p.activeModal = null;
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!state.active || !S || !p) return;

    if (S.scene) {
      ensureHelipadRig(S.scene);
      Rig.clock += 0.05;
      if (Rig.chopper) {
        Rig.chopper.visible = true;
        Rig.chopper.position.y = Math.sin(Rig.clock * 1.4) * 0.35;
      }
      for (let i = 0; i < Rig.rotors.length; i++) {
        Rig.rotors[i].rotation.y += 0.9;
      }
      if (Rig.padRing) {
        const pulse = 1 + Math.sin(Rig.clock * 2) * 0.05;
        Rig.padRing.scale.set(pulse, pulse, 1);
      }
    }

    if (state.bannerTimer > 0) {
      state.bannerTimer -= 1;
      if (state.bannerTimer === 0 && Rig.bannerEl) {
        Rig.bannerEl.style.display = 'none';
      }
    }

    const px = p.inVehicle ? p.inVehicle.x : p.x;
    const pz = p.inVehicle ? p.inVehicle.z : p.z;
    const dist = Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ);

    const promptEl = document.getElementById('prompt-banner');
    if (dist <= FINALE_CONFIG.extractRadius && state.phase !== 'extracted') {
      state.phase = 'standoff';
      if (promptEl && !p.activeModal) {
        promptEl.textContent = 'Press [E] or [R]: Board Dante’s Chopper (Starlight Finale)';
        promptEl.classList.remove('hidden');
      }
    }
  }

  loadPersisted();

  GTA7.StarlightFinale = {
    state,
    start: startFinale,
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
      if (p && p.activeModal === 'starlight_finale') {
        stopFinale();
        return;
      }
      if (state.active && state.phase !== 'extracted' && p && !p.activeModal) {
        const px = p.inVehicle ? p.inVehicle.x : p.x;
        const pz = p.inVehicle ? p.inVehicle.z : p.z;
        if (Math.hypot((px || 0) - state.extractX, (pz || 0) - state.extractZ) <= FINALE_CONFIG.extractRadius) {
          openExtractModal();
          return;
        }
      }
      return orig.apply(this, arguments);
    };
  }
})();
