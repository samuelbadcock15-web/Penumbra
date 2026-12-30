window.GTA7 = window.GTA7 || {};

(function () {
  const container = document.getElementById('canvas-container');
  const hud = document.getElementById('hud') || document.body;

  if (!window.THREE || !container) {
    if (container) {
      container.innerHTML =
        '<div style="padding:24px;color:#fff;font-family:monospace;">Three.js or #canvas-container missing. Check script order and HTML IDs.</div>';
    }
    return;
  }

  // Ensure GTA7.State exists with safe defaults even if loaded early
  GTA7.State = GTA7.State || {};
  const S0 = GTA7.State;
  S0.keys = S0.keys || {};
  S0.mouse = S0.mouse || { lookOffset: 0, pitch: 0.22 };
  S0.vehicles = S0.vehicles || [];
  S0.colliders = S0.colliders || [];
  S0.roofs = S0.roofs || [];
  S0.interactiveSpots = S0.interactiveSpots || [];
  S0.allBuildings = S0.allBuildings || [];
  S0.cops = S0.cops || [];
  S0.pedestrians = S0.pedestrians || [];
  S0.streetLamps = S0.streetLamps || [];
  if (typeof S0.timeOfDay !== 'number') S0.timeOfDay = 12;
  if (typeof S0.sirenTick !== 'number') S0.sirenTick = 0;

  S0.player = S0.player || {
    x: 150,
    y: 0,
    z: -180,
    vy: 0,
    yaw: 0,
    speed: 0.55,
    turnSpeed: 0.045,
    health: 100,
    maxHealth: 100,
    armor: 0,
    money: 5000,
    wantedLevel: 0,
    inVehicle: null,
    isFreefalling: false,
    parachuteOpen: false,
    isSwimming: false,
    currentWeapon: 'fists',
    currentThrowable: 'grenade',
    throwables: { grenade: 2 },
    walkCycle: 0,
    fireCooldown: 0,
    meleeTimer: 0,
    meleeType: null,
    punchHand: 'right',
    smokeConcealTimer: 0,
    activeModal: false
  };

  // --- Kalean Vex + Pin-Protected Slots Bridge ---
  let pinHudEl = null;
  let pinToastTimer = 0;

  function ensurePinHudEl() {
    if (pinHudEl) return pinHudEl;
    pinHudEl = document.createElement('div');
    pinHudEl.id = 'gta7-pin-bridge-hud';
    pinHudEl.style.cssText = [
      'position:fixed',
      'left:18px',
      'top:18px',
      'z-index:40',
      'padding:6px 10px',
      'border-radius:8px',
      'border:1px solid rgba(56,189,248,0.6)',
      'background:rgba(7,12,23,0.88)',
      'color:#e2e8f0',
      'font-family:monospace',
      'font-size:11px',
      'pointer-events:none',
      'white-space:nowrap'
    ].join(';');
    hud.appendChild(pinHudEl);
    return pinHudEl;
  }

  function renderPinHud(snap) {
    if (!snap) return;
    const el = ensurePinHudEl();
    const mins = Math.floor((snap.secondsRemaining || 0) / 60);
    const secs = String(Math.floor((snap.secondsRemaining || 0) % 60)).padStart(2, '0');
    const status = snap.excluded
      ? 'EXCLUDED'
      : snap.unlocked
      ? `SLOT UNLOCKED (${mins}:${secs})`
      : snap.matPausedSlot
      ? `MAT PAUSED #${snap.matPausedSlot}`
      : snap.issuedPin
      ? `PIN ${snap.issuedPin}`
      : snap.expired
      ? 'PIN EXPIRED'
      : 'IDLE';
    el.textContent = `${snap.character} • ${status}`;
    el.style.borderColor = snap.excluded
      ? 'rgba(248,113,113,0.9)'
      : snap.unlocked
      ? 'rgba(74,222,128,0.9)'
      : 'rgba(56,189,248,0.6)';
  }

  function initPinBridgeIfReady() {
    const PinBridgeCtor = window.KaleanVexPinSlotsBridge;
    if (!PinBridgeCtor || GTA7.pinBridge) return;

    GTA7.pinBridge = new PinBridgeCtor({
      onHudUpdate: (snap) => {
        S0.pinBridgeHud = snap;
        renderPinHud(snap);
      },
      onToast: (msg) => {
        S0.pinBridgeToast = msg;
        pinToastTimer = 0;

        if (typeof GTA7.speakToast === 'function') {
          GTA7.speakToast(msg);
        } else if (GTA7.Audio && typeof GTA7.Audio.speak === 'function') {
          GTA7.Audio.speak(msg);
        } else if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(msg);
          window.speechSynthesis.speak(utter);
        }

        const banner = document.getElementById('prompt-banner');
        if (banner) {
          banner.textContent = '';
          banner.classList.add('hidden');
        }
      },
      onLockdown: (ex) => {
        S0.pinBridgeLockdown = ex;
        console.warn('[PIN LOCKDOWN]', ex);
      },
      onMatAlert: (alert) => {
        S0.pinBridgeMatAlert = alert;
        console.warn('[MAT ALERT]', alert);
      }
    });
    renderPinHud(GTA7.pinBridge.getHudSnapshot());
  }

  initPinBridgeIfReady();
  window.addEventListener('DOMContentLoaded', initPinBridgeIfReady);

  // Ignore repeat keydowns and typing inside form fields
  window.addEventListener(
    'keydown',
    (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        e.stopImmediatePropagation();
        return;
      }
      if (e.repeat) {
        e.stopImmediatePropagation();
      }
    },
    true
  );

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.FogExp2(0x1b1438, 0.0011);
  S0.scene = scene;

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 2600);
  S0.camera = camera;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const radarCanvas = document.createElement('canvas');
  radarCanvas.id = 'radar-canvas';
  radarCanvas.width = 190;
  radarCanvas.height = 190;
  hud.appendChild(radarCanvas);
  const rCtx = radarCanvas.getContext('2d');

  // Engine badge kept hidden on PC (engine tier lives on the dash/speedo instead)
  const engineBadge = document.createElement('div');
  engineBadge.id = 'engine-status-badge';
  engineBadge.className = 'hidden';
  engineBadge.style.display = 'none';
  hud.appendChild(engineBadge);

  // PC Webbing Control Panel + Speedo Hub (bottom-right on desktop, toggleable)
  const pcWebPanel = document.createElement('div');
  pcWebPanel.id = 'pc-web-control-panel';
  pcWebPanel.style.cssText = [
    'position:fixed',
    'right:18px',
    'bottom:46px',
    'width:196px',
    'height:196px',
    'z-index:34',
    'pointer-events:none',
    'user-select:none',
    'display:none'
  ].join(';');
  pcWebPanel.innerHTML = `
    <canvas id="pc-web-panel-canvas" width="196" height="196" style="width:196px;height:196px;display:block;"></canvas>
    <div id="pc-web-actions" style="position:absolute;inset:0;pointer-events:none;">
      <button type="button" data-pc-key="w" title="Throttle / Forward (W)" style="position:absolute;top:6px;left:50%;transform:translateX(-50%);width:28px;height:22px;border-radius:7px;border:1px solid rgba(56,189,248,0.7);background:rgba(9,15,34,0.88);color:#e0f2fe;font-family:monospace;font-size:10px;font-weight:900;pointer-events:auto;cursor:pointer;">W</button>
      <button type="button" data-pc-key="s" title="Reverse / Brake (S)" style="position:absolute;bottom:6px;left:50%;transform:translateX(-50%);width:28px;height:22px;border-radius:7px;border:1px solid rgba(56,189,248,0.7);background:rgba(9,15,34,0.88);color:#e0f2fe;font-family:monospace;font-size:10px;font-weight:900;pointer-events:auto;cursor:pointer;">S</button>
      <button type="button" data-pc-key="a" title="Steer / Strafe Left (A)" style="position:absolute;left:6px;top:50%;transform:translateY(-50%);width:22px;height:28px;border-radius:7px;border:1px solid rgba(56,189,248,0.7);background:rgba(9,15,34,0.88);color:#e0f2fe;font-family:monospace;font-size:10px;font-weight:900;pointer-events:auto;cursor:pointer;">A</button>
      <button type="button" data-pc-key="d" title="Steer / Strafe Right (D)" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);width:22px;height:28px;border-radius:7px;border:1px solid rgba(56,189,248,0.7);background:rgba(9,15,34,0.88);color:#e0f2fe;font-family:monospace;font-size:10px;font-weight:900;pointer-events:auto;cursor:pointer;">D</button>

      <button type="button" id="pc-web-weapon-btn" title="Cycle Weapon (1-5)" style="position:absolute;top:14px;right:48px;width:22px;height:22px;border-radius:50%;border:1px solid rgba(56,189,248,0.85);background:rgba(7,12,23,0.92);color:#e2e8f0;font-family:monospace;font-size:10px;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;padding:0;">✊</button>
      <button type="button" id="pc-web-frag-btn" title="Throw Frag (G)" style="position:absolute;top:27px;right:31px;width:22px;height:22px;border-radius:50%;border:1px solid rgba(248,113,113,0.85);background:rgba(7,12,23,0.92);color:#fca5a5;font-family:monospace;font-size:10px;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;padding:0;">💣</button>
      <button type="button" id="pc-web-flash-btn" title="Throw Flash (G)" style="position:absolute;top:45px;right:18px;width:22px;height:22px;border-radius:50%;border:1px solid rgba(250,204,21,0.85);background:rgba(7,12,23,0.92);color:#fde047;font-family:monospace;font-size:10px;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;padding:0;">⚡</button>

      <button type="button" id="pc-web-siren-btn" title="Toggle Siren (I)" style="position:absolute;top:32px;left:18px;width:22px;height:22px;border-radius:50%;border:1px solid rgba(248,113,113,0.85);background:rgba(15,23,42,0.9);color:#fca5a5;font-size:10px;display:none;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">🚨</button>
    </div>
  `;
  hud.appendChild(pcWebPanel);

  const pcWebCanvas = document.getElementById('pc-web-panel-canvas');
  const pcWebCtx = pcWebCanvas ? pcWebCanvas.getContext('2d') : null;
  const pcWebSirenBtn = document.getElementById('pc-web-siren-btn');
  const pcWebWeaponBtn = document.getElementById('pc-web-weapon-btn');
  const pcWebFragBtn = document.getElementById('pc-web-frag-btn');
  const pcWebFlashBtn = document.getElementById('pc-web-flash-btn');

  // Mobile-only speedo webbing canvas (shown only when driving on mobile)
  const mobileSpeedoCanvas = document.createElement('canvas');
  mobileSpeedoCanvas.id = 'mobile-web-speedo-canvas';
  mobileSpeedoCanvas.width = 156;
  mobileSpeedoCanvas.height = 156;
  mobileSpeedoCanvas.className = 'hidden';
  mobileSpeedoCanvas.style.cssText = [
    'position:fixed',
    'right:14px',
    'bottom:14px',
    'width:132px',
    'height:132px',
    'z-index:32',
    'pointer-events:none',
    'user-select:none'
  ].join(';');
  hud.appendChild(mobileSpeedoCanvas);
  const mSpeedoCtx = mobileSpeedoCanvas.getContext('2d');

  // Mobile-only Radio Cycle button overlaid on the bottom-right web speedo
  const mobileRadioBtn = document.createElement('button');
  mobileRadioBtn.id = 'mobile-web-radio-btn';
  mobileRadioBtn.type = 'button';
  mobileRadioBtn.className = 'hidden';
  mobileRadioBtn.textContent = '📻';
  mobileRadioBtn.style.cssText = [
    'position:fixed',
    'right:108px',
    'bottom:108px',
    'width:34px',
    'height:34px',
    'border-radius:50%',
    'border:1px solid rgba(56,189,248,0.85)',
    'background:rgba(9,15,34,0.92)',
    'color:#7dd3fc',
    'font-family:monospace',
    'font-size:14px',
    'font-weight:900',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'z-index:35',
    'pointer-events:auto',
    'user-select:none'
  ].join(';');
  hud.appendChild(mobileRadioBtn);

  if (!document.getElementById('gta7-toast-text-kill-style')) {
    const toastKillStyle = document.createElement('style');
    toastKillStyle.id = 'gta7-toast-text-kill-style';
    toastKillStyle.textContent = `
      #controls-bar, #controls-hint, #pc-controls-bar, .controls-bar, .controls-hint,
      #prompt-banner {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
      #gta7-controls-popover.hidden {
        display: none !important;
      }
    `;
    document.head.appendChild(toastKillStyle);
  }

  const controlsInfoBtn = document.createElement('button');
  controlsInfoBtn.id = 'gta7-controls-info-btn';
  controlsInfoBtn.type = 'button';
  controlsInfoBtn.title = 'PC Controls';
  controlsInfoBtn.textContent = 'i';
  controlsInfoBtn.style.cssText = [
    'position:fixed',
    'top:14px',
    'right:56px',
    'width:30px',
    'height:30px',
    'border-radius:999px',
    'border:1px solid rgba(56,189,248,0.85)',
    'background:rgba(9,15,34,0.92)',
    'color:#e0f2fe',
    'font-family:monospace',
    'font-size:13px',
    'font-weight:900',
    'z-index:9998',
    'cursor:pointer',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'pointer-events:auto',
    'touch-action:manipulation'
  ].join(';');
  hud.appendChild(controlsInfoBtn);

  const controlsPopover = document.createElement('div');
  controlsPopover.id = 'gta7-controls-popover';
  controlsPopover.className = 'hidden';
  controlsPopover.style.cssText = [
    'position:fixed',
    'top:52px',
    'right:18px',
    'width:320px',
    'max-width:92vw',
    'padding:10px 12px',
    'border-radius:10px',
    'border:1px solid rgba(56,189,248,0.75)',
    'background:rgba(7,12,23,0.95)',
    'color:#e2e8f0',
    'font-family:monospace',
    'font-size:11px',
    'line-height:1.45',
    'z-index:9999',
    'pointer-events:auto'
  ].join(';');
  controlsPopover.innerHTML = `
    <div style="font-weight:900;color:#7dd3fc;margin-bottom:4px;">PC CONTROLS</div>
    <div>WASD: Move / Drive • R: Interact / Enter / Chute</div>
    <div>P: Phone • Q/E: Punch/Kick or Air Alt • Click/F: Shoot</div>
    <div>G: Throw Grenade ([5] Type) • 1-5: Weapons</div>
    <div>V/H/M: Radio / Horn / Mute • TAB: Map</div>
  `;
  hud.appendChild(controlsPopover);

  function dockControlsInfoBtn() {
    if (!controlsInfoBtn) return;
    const bookIcon = document.querySelector(
      '#book-btn, #story-btn, #journal-btn, [data-action*="book"], [data-action*="story"], [title*="Book" i], [title*="Story" i], [aria-label*="book" i]'
    );
    if (bookIcon && bookIcon.parentElement) {
      controlsInfoBtn.style.position = 'relative';
      controlsInfoBtn.style.top = '0';
      controlsInfoBtn.style.right = '0';
      controlsInfoBtn.style.marginLeft = '6px';
      controlsInfoBtn.style.flex = '0 0 auto';
      bookIcon.insertAdjacentElement('afterend', controlsInfoBtn);
      controlsInfoBtn.dataset.gta7Docked = '1';
    } else if (!controlsInfoBtn.parentElement) {
      hud.appendChild(controlsInfoBtn);
    }
  }
  dockControlsInfoBtn();
  window.addEventListener('DOMContentLoaded', dockControlsInfoBtn);

  function syncControlsPopover() {
    const isHidden = controlsPopover.classList.contains('hidden');
    controlsPopover.style.setProperty('display', isHidden ? 'none' : 'block', 'important');
  }
  syncControlsPopover();

  controlsInfoBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    controlsPopover.classList.toggle('hidden');
    syncControlsPopover();
  });

  document.addEventListener('pointerdown', (e) => {
    if (
      !controlsPopover.classList.contains('hidden') &&
      !controlsPopover.contains(e.target) &&
      e.target !== controlsInfoBtn
    ) {
      controlsPopover.classList.add('hidden');
      syncControlsPopover();
    }
  });

  function triggerVehicleHorn(down) {
    const audio = GTA7.Audio || {};
    if (down) {
      if (typeof audio.playHorn === 'function') audio.playHorn();
      else if (typeof audio.honk === 'function') audio.honk();
      else if (typeof GTA7.playHorn === 'function') GTA7.playHorn();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true }));
    } else {
      if (typeof audio.stopHorn === 'function') audio.stopHorn();
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'h', bubbles: true }));
    }
  }

  const throwableDash = document.createElement('div');
  throwableDash.id = 'gta7-throwable-web-dash';
  throwableDash.style.cssText = [
    'position:fixed',
    'right:18px',
    'bottom:272px',
    'z-index:36',
    'display:none',
    'gap:8px',
    'align-items:center',
    'pointer-events:none',
    'user-select:none'
  ].join(';');
  throwableDash.innerHTML = `
    <button type="button" id="web-frag-btn" title="Throw Frag (G)" style="position:relative;width:44px;height:44px;border-radius:50%;border:1.5px solid rgba(248,113,113,0.85);background:rgba(7,12,23,0.92);color:#fca5a5;font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;touch-action:none;">
      <span style="font-size:15px;line-height:1;">💣</span>
      <span id="web-frag-count" style="font-size:9px;font-weight:900;color:#fff;margin-top:2px;">0</span>
    </button>
    <button type="button" id="web-flash-btn" title="Throw Flash (G)" style="position:relative;width:44px;height:44px;border-radius:50%;border:1.5px solid rgba(250,204,21,0.85);background:rgba(7,12,23,0.92);color:#fde047;font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;touch-action:none;">
      <span style="font-size:15px;line-height:1;">⚡</span>
      <span id="web-flash-count" style="font-size:9px;font-weight:900;color:#fff;margin-top:2px;">0</span>
    </button>
  `;
  hud.appendChild(throwableDash);

  const webFragBtn = document.getElementById('web-frag-btn');
  const webFlashBtn = document.getElementById('web-flash-btn');

  function triggerThrowableFromDash(type) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.inVehicle || p.activeModal || worldMapOpen) return;

    p.throwables = p.throwables || {};
    const currentCount = Number(p.throwables[type] || 0);
    if (currentCount <= 0) return;

    p.currentThrowable = type;
    const beforeCount = currentCount;

    if (typeof GTA7.throwThrowable === 'function') {
      GTA7.throwThrowable(type);
    } else if (typeof GTA7.useThrowable === 'function') {
      GTA7.useThrowable(type);
    } else {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
    }

    if (Number(p.throwables[type] || 0) === beforeCount) {
      p.throwables[type] = Math.max(0, beforeCount - 1);
    }
  }

  if (webFragBtn) {
    webFragBtn.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerThrowableFromDash('grenade');
      },
      { passive: false }
    );
  }

  if (webFlashBtn) {
    webFlashBtn.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerThrowableFromDash('flash');
      },
      { passive: false }
    );
  }

  const WEAPON_META = {
    fists: { code: 'F', icon: '✊', color: '#94a3b8' },
    unarmed: { code: 'F', icon: '✊', color: '#94a3b8' },
    pistol: { code: 'P', icon: '🔫', color: '#38bdf8' },
    handgun: { code: 'P', icon: '🔫', color: '#38bdf8' },
    revolver: { code: 'P', icon: '🔫', color: '#38bdf8' },
    shotgun: { code: 'SH', icon: '💥', color: '#fb923c' },
    sawedoff: { code: 'SH', icon: '💥', color: '#fb923c' },
    smg: { code: 'SMG', icon: '🔫', color: '#a78bfa' },
    rifle: { code: 'AR', icon: '🎯', color: '#4ade80' },
    ar: { code: 'AR', icon: '🎯', color: '#4ade80' },
    sniper: { code: 'SN', icon: '🔭', color: '#f472b6' },
    rocket: { code: 'R', icon: '🚀', color: '#f87171' },
    rpg: { code: 'R', icon: '🚀', color: '#f87171' },
    launcher: { code: 'R', icon: '🚀', color: '#f87171' },
    minigun: { code: 'MG', icon: '🔥', color: '#facc15' },
    knife: { code: 'KN', icon: '🗡️', color: '#e2e8f0' },
    bat: { code: 'KN', icon: '🏏', color: '#e2e8f0' }
  };

  function getWeaponMeta(weaponName) {
    const key = String(weaponName || 'fists').trim().toLowerCase();
    if (WEAPON_META[key]) return WEAPON_META[key];
    if (key.includes('shot')) return WEAPON_META.shotgun;
    if (key.includes('rocket') || key.includes('rpg') || key.includes('launch')) return WEAPON_META.rocket;
    if (key.includes('pistol') || key.includes('gun')) return WEAPON_META.pistol;
    if (key.includes('smg')) return WEAPON_META.smg;
    if (key.includes('rifle') || key.includes('carbine')) return WEAPON_META.rifle;
    if (key.includes('snip')) return WEAPON_META.sniper;
    const fallbackCode = (key.replace(/[^a-z0-9]/gi, '').slice(0, 2) || 'W').toUpperCase();
    return { code: fallbackCode, icon: '⚔️', color: '#7dd3fc' };
  }

  const weaponDashBtn = document.createElement('button');
  weaponDashBtn.id = 'gta7-weapon-web-dash';
  weaponDashBtn.type = 'button';
  weaponDashBtn.title = 'Cycle Weapon (1-5)';
  weaponDashBtn.style.cssText = [
    'position:fixed',
    'right:18px',
    'bottom:324px',
    'z-index:36',
    'min-width:52px',
    'height:38px',
    'padding:0 8px',
    'border-radius:999px',
    'border:1.5px solid rgba(56,189,248,0.85)',
    'background:rgba(7,12,23,0.92)',
    'color:#e2e8f0',
    'font-family:monospace',
    'display:none',
    'align-items:center',
    'justify-content:center',
    'gap:4px',
    'pointer-events:auto',
    'cursor:pointer',
    'user-select:none',
    'touch-action:none'
  ].join(';');
  weaponDashBtn.innerHTML = `
    <span id="web-weapon-icon" style="font-size:13px;line-height:1;">✊</span>
    <span id="web-weapon-code" style="font-size:11px;font-weight:900;letter-spacing:0.5px;">F</span>
  `;
  hud.appendChild(weaponDashBtn);

  function cyclePlayerWeapon() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.activeModal || worldMapOpen) return;

    if (typeof GTA7.cycleWeapon === 'function') {
      GTA7.cycleWeapon();
    } else if (Array.isArray(p.weapons) && p.weapons.length > 0) {
      const idx = p.weapons.indexOf(p.currentWeapon || 'fists');
      p.currentWeapon = p.weapons[(idx + 1) % p.weapons.length];
    } else {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true }));
    }
  }

  weaponDashBtn.addEventListener(
    'pointerdown',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      cyclePlayerWeapon();
    },
    { passive: false }
  );

  if (pcWebWeaponBtn) {
    pcWebWeaponBtn.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        cyclePlayerWeapon();
      },
      { passive: false }
    );
  }
  if (pcWebFragBtn) {
    pcWebFragBtn.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const S = GTA7.State;
        const p = S && S.player;
        const inVeh = Boolean(p && p.inVehicle && !p.inVehicle.exploded);
        if (inVeh) {
          const audio = GTA7.Audio;
          if (audio && typeof audio.cycleStation === 'function') audio.cycleStation();
          else if (audio && typeof audio.nextStation === 'function') audio.nextStation();
          else if (typeof GTA7.cycleRadio === 'function') GTA7.cycleRadio();
          else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true }));
        } else {
          triggerThrowableFromDash('grenade');
        }
      },
      { passive: false }
    );
  }
  if (pcWebFlashBtn) {
    pcWebFlashBtn.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerThrowableFromDash('flash');
      },
      { passive: false }
    );
  }

  // Dedicated Mobile Horn button (kept hidden; #mob-btn-map-web handles Horn in vehicles)
  const mobileHornBtn = document.createElement('button');
  mobileHornBtn.id = 'gta7-mobile-horn-btn';
  mobileHornBtn.type = 'button';
  mobileHornBtn.textContent = '📯';
  mobileHornBtn.style.cssText = [
    'position:fixed',
    'right:68px',
    'bottom:146px',
    'width:34px',
    'height:34px',
    'border-radius:50%',
    'border:1.5px solid #4ade80',
    'background:rgba(7,12,23,0.96)',
    'color:#fde047',
    'font-family:monospace',
    'font-size:14px',
    'font-weight:900',
    'display:none',
    'align-items:center',
    'justify-content:center',
    'z-index:9999',
    'pointer-events:auto',
    'user-select:none',
    'touch-action:none'
  ].join(';');
  mobileHornBtn.addEventListener(
    'pointerdown',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      mobileHornBtn.style.background = 'rgba(74,222,128,0.92)';
      mobileHornBtn.style.color = '#052e16';
      triggerVehicleHorn(true);
    },
    { passive: false }
  );
  const releaseHorn = () => {
    mobileHornBtn.style.background = 'rgba(7,12,23,0.96)';
    mobileHornBtn.style.color = '#fde047';
    triggerVehicleHorn(false);
  };
  mobileHornBtn.addEventListener('pointerup', releaseHorn);
  mobileHornBtn.addEventListener('pointercancel', releaseHorn);
  mobileHornBtn.addEventListener('pointerleave', releaseHorn);
  document.body.appendChild(mobileHornBtn);

  function isMobileLayout() {
    return (
      window.matchMedia('(max-width: 900px), (pointer: coarse)').matches ||
      window.innerWidth <= 900 ||
      'ontouchstart' in window ||
      (navigator.maxTouchPoints || 0) > 0
    );
  }

  function isRadioOff() {
    const audio = GTA7.Audio || {};
    const S = GTA7.State || {};
    const stationName =
      typeof audio.getStationName === 'function'
        ? String(audio.getStationName() || '')
        : String(S.radioStation || S.currentStation || '');

    return Boolean(
      audio.muted ||
        audio.isMuted ||
        audio.radioOff ||
        S.radioMuted ||
        S.radioOff ||
        /^\s*(off|mute|muted)\s*$/i.test(stationName)
    );
  }

  function syncMobileRadioButton() {
    const p = GTA7.State && GTA7.State.player;
    if (!isMobileLayout() || !p || !p.inVehicle || p.inVehicle.exploded || worldMapOpen || p.activeModal) {
      mobileRadioBtn.classList.add('hidden');
      mobileRadioBtn.style.display = 'none';
      return;
    }

    mobileRadioBtn.classList.remove('hidden');
    mobileRadioBtn.style.display = 'flex';

    if (isRadioOff()) {
      mobileRadioBtn.textContent = 'OFF';
      mobileRadioBtn.style.fontSize = '9px';
      mobileRadioBtn.style.color = '#fca5a5';
      mobileRadioBtn.style.borderColor = 'rgba(248,113,113,0.85)';
    } else {
      mobileRadioBtn.textContent = '📻';
      mobileRadioBtn.style.fontSize = '14px';
      mobileRadioBtn.style.color = '#7dd3fc';
      mobileRadioBtn.style.borderColor = 'rgba(56,189,248,0.85)';
    }
  }

  function positionMobileWebDashButtons(veh) {
    const p = GTA7.State && GTA7.State.player;
    const isDrivingMobile =
      isMobileLayout() && Boolean(veh) && !veh.exploded && !worldMapOpen && !(p && p.activeModal);
    const isAirVehicle = Boolean(
      veh && (veh.type === 'plane' || veh.type === 'jet' || veh.type === 'helicopter')
    );

    mobileHornBtn.classList.add('hidden');
    mobileHornBtn.style.setProperty('display', 'none', 'important');

    const allButtons = Array.from(document.querySelectorAll('button, [role="button"]')).filter(
      (el) =>
        el !== mobileRadioBtn &&
        el !== mobileHornBtn &&
        !el.closest('#pc-web-control-panel') &&
        !el.closest('#gta7-mobile-controls')
    );

    const findAllBtns = (idPatterns, textPattern, dataKey) =>
      allButtons.filter((el) => {
        const dk = (el.getAttribute('data-key') || '').toLowerCase();
        if (dataKey && dk === dataKey) return true;
        const meta = `${el.id || ''} ${el.className || ''} ${el.title || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
        const txt = (el.textContent || '').trim().toLowerCase();
        return idPatterns.some((pat) => meta.includes(pat)) || textPattern.test(txt);
      });

    if (isMobileLayout()) {
      findAllBtns(['horn', 'hgrn', 'h-btn'], /horn|hgrn|📯|📢|📣/).forEach((el) => {
        el.style.setProperty('display', 'none', 'important');
      });
      findAllBtns(['siren'], /siren|🚨/).forEach((el) => {
        el.style.setProperty('display', 'none', 'important');
      });
      findAllBtns(['nade', 'grenade', 'throwable'], /^(nade|grenade|💣)$/i, 'g').forEach((el) => {
        el.style.setProperty('display', isDrivingMobile ? 'none' : '', 'important');
      });
      findAllBtns(['btn-q', 'key-q', 'alt-up', 'ascend'], /^\s*q\b/i, 'q').forEach((el) => {
        el.style.setProperty('display', isDrivingMobile && !isAirVehicle ? 'none' : '', 'important');
      });
      findAllBtns(['btn-e', 'key-e', 'alt-down', 'descend'], /^\s*e(\s*[\W]|$)/i, 'e').forEach((el) => {
        el.style.setProperty('display', isDrivingMobile && !isAirVehicle ? 'none' : '', 'important');
      });
    }
  }

  function hideMobileRadioBanner() {
    const selectors = [
      '#radio-hud-badge',
      '#radio-banner',
      '#radio-info',
      '#radio-hud',
      '#radio-controls-hint',
      '#radio-station',
      '#station-display',
      '.radio-banner',
      '.radio-info',
      '.radio-hud',
      '.radio-station',
      '[id*="radio-banner"]',
      '[id*="radio-msg"]'
    ];
    document.querySelectorAll(selectors.join(',')).forEach((el) => {
      if (el !== mobileRadioBtn && !mobileRadioBtn.contains(el)) {
        el.style.setProperty('display', 'none', 'important');
        el.style.setProperty('visibility', 'hidden', 'important');
        el.style.setProperty('opacity', '0', 'important');
      }
    });

    const radioTextRegex =
      /(\b\d{2,3}\.\d\b|westside|radio\s*station|fm\b|am\b|v\s*tune|m\s*mute)/i;

    document.querySelectorAll('body *').forEach((el) => {
      if (
        el === document.body ||
        el === hud ||
        el === container ||
        el === worldMapOverlay ||
        el === mobileRadioBtn ||
        el === mobileHornBtn ||
        el.contains(mobileRadioBtn) ||
        el.closest('#pc-web-control-panel') ||
        el.closest('#gta7-mobile-controls') ||
        el.closest('#world-map-overlay')
      ) {
        return;
      }

      if (
        el.id === 'district-name' ||
        el.id === 'money-display' ||
        el.id === 'time-display' ||
        el.id === 'weapon-info' ||
        el.id === 'throwable-info' ||
        el.id === 'vehicle-info' ||
        el.id === 'wanted-stars' ||
        el.id === 'prompt-banner'
      ) {
        return;
      }

      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 90) return;

      if (radioTextRegex.test(txt)) {
        const rect = el.getBoundingClientRect();
        const isSmallBanner =
          rect.width > 0 && rect.width < window.innerWidth * 0.85 && rect.height < 110;
        if (isSmallBanner || el.children.length === 0) {
          el.style.setProperty('display', 'none', 'important');
          el.style.setProperty('visibility', 'hidden', 'important');
          el.style.setProperty('opacity', '0', 'important');
        }
      }
    });
  }

  if (!document.getElementById('gta7-mobile-radio-kill-style')) {
    const mobileRadioKillStyle = document.createElement('style');
    mobileRadioKillStyle.id = 'gta7-mobile-radio-kill-style';
    mobileRadioKillStyle.textContent = `
      #radio-hud-badge, #radio-banner, #radio-info, #radio-hud, #radio-controls-hint,
      #radio-station, #station-display, .radio-banner, .radio-info,
      .radio-hud, .radio-station, [id*="radio-banner"], [id*="radio-msg"] {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
      }
    `;
    document.head.appendChild(mobileRadioKillStyle);
  }

  if (!document.getElementById('gta7-hud-text-kill-style')) {
    const hudTextKillStyle = document.createElement('style');
    hudTextKillStyle.id = 'gta7-hud-text-kill-style';
    hudTextKillStyle.textContent = `
      #throwable-info, #weapon-info, #pc-web-toggle-btn {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
      }
      @media (min-width: 901px) {
        #health-bar, #armor-bar,
        #health-bar-wrap, #armor-bar-wrap,
        .hud-top-right {
          display: none !important;
          visibility: hidden !important;
        }
      }
    `;
    document.head.appendChild(hudTextKillStyle);
  }

  mobileRadioBtn.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }
      const audio = GTA7.Audio;
      if (audio && typeof audio.cycleStation === 'function') {
        audio.cycleStation();
      } else if (audio && typeof audio.nextStation === 'function') {
        audio.nextStation();
      } else if (typeof GTA7.cycleRadio === 'function') {
        GTA7.cycleRadio();
      } else {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true }));
      }
      syncMobileRadioButton();
      hideMobileRadioBanner();
    },
    { passive: false }
  );

  let worldMapOpen = false;
  const worldMapOverlay = document.createElement('div');
  worldMapOverlay.id = 'world-map-overlay';
  worldMapOverlay.className = 'hidden';
  worldMapOverlay.style.cssText =
    'position:fixed;inset:0;background:rgba(5,8,22,0.92);z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:monospace;color:#f8fafc;';
  worldMapOverlay.innerHTML = `
<div style="display:flex;justify-content:space-between;align-items:center;width:680px;max-width:94vw;margin-bottom:10px;">
<div style="font-size:18px;font-weight:bold;color:#38bdf8;letter-spacing:1px;">🗺️ VICE-NEO, LEONIDA & APEX COAST MAP</div>
<div style="font-size:12px;color:#94a3b8;">Press [TAB] or [ESC] to Close</div>
</div>
<canvas id="world-map-canvas" width="680" height="520" style="border:2px solid #38bdf8;border-radius:12px;background:#070c17;max-width:94vw;height:auto;"></canvas>
<div style="display:flex;flex-wrap:wrap;gap:14px;margin-top:12px;font-size:12px;background:rgba(15,23,42,0.9);padding:8px 16px;border-radius:8px;border:1px solid #334155;">
<span>🔫 Ammu-Nation</span>
<span>✂️ Hair & Style</span>
<span>🔧 Customs</span>
<span>🛒 24/7 Shop</span>
<span>🏠 Safehouse</span>
<span>🏦 Bank</span>
<span style="color:#38bdf8;">K1 Grid</span>
<span style="color:#f87171;">K2 Casino</span>
<span style="color:#c084fc;">K3 Sea</span>
<span style="color:#38bdf8;">🚨 Patrol</span>
<span style="color:#4ade80;">▲ You</span>
</div>
`;
  document.body.appendChild(worldMapOverlay);
  const wmCanvas = document.getElementById('world-map-canvas');
  const wmCtx = wmCanvas ? wmCanvas.getContext('2d') : null;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      worldMapOpen = !worldMapOpen;
      worldMapOverlay.classList.toggle('hidden', !worldMapOpen);
      if (worldMapOpen) drawFullWorldMap();
    } else if (e.key === 'Escape' && worldMapOpen) {
      worldMapOpen = false;
      worldMapOverlay.classList.add('hidden');
    }
  });

  function isEmergencyVehicle(v) {
    return Boolean(v && (v.type === 'police' || v.type === 'ambulance'));
  }

  GTA7.toggleEmergencySiren = function (targetVeh = null) {
    const S = GTA7.State;
    const p = S && S.player;
    const v = targetVeh || (p && p.inVehicle);
    if (!isEmergencyVehicle(v)) return false;
    v.sirenOn = !v.sirenOn;
    if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
      GTA7.Audio.playUiChime(v.sirenOn);
    }
    return v.sirenOn;
  };

  if (pcWebSirenBtn) {
    pcWebSirenBtn.type = 'button';
    pcWebSirenBtn.tabIndex = -1;

    const triggerSiren = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }
      if (document.activeElement === pcWebSirenBtn) {
        pcWebSirenBtn.blur();
      }
      if (window.GTA7 && typeof GTA7.toggleEmergencySiren === 'function') {
        GTA7.toggleEmergencySiren();
      }
    };

    pcWebSirenBtn.addEventListener('pointerdown', triggerSiren, { passive: false });
    pcWebSirenBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  }

  let activeWebPad = null;

  pcWebPanel.querySelectorAll('button[data-pc-key]').forEach((btn) => {
    const keyChar = btn.getAttribute('data-pc-key');
    const setKey = (down) => {
      const S = GTA7.State;
      if (!S) return;
      if (!S.keys) S.keys = {};
      S.keys[keyChar] = down;
      btn.style.background = down ? 'rgba(56,189,248,0.9)' : 'rgba(9,15,34,0.88)';
      btn.style.color = down ? '#020617' : '#e0f2fe';
    };

    btn.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        activeWebPad = { keyChar, setKey };
        setKey(true);
      },
      { passive: false }
    );

    btn.addEventListener('pointerleave', () => {
      if (activeWebPad && activeWebPad.keyChar === keyChar) {
        setKey(false);
        activeWebPad = null;
      }
    });
  });

  window.addEventListener('pointerup', () => {
    if (activeWebPad) {
      activeWebPad.setKey(false);
      activeWebPad = null;
    }
  });

  renderer.domElement.addEventListener('click', (e) => {
    if (e.button !== 0 || worldMapOpen) return;
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.activeModal || !Array.isArray(S.vehicles) || S.vehicles.length === 0) return;

    const rect = renderer.domElement.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

    const emergencyMeshes = S.vehicles
      .filter((veh) => veh && !veh.exploded && veh.mesh && isEmergencyVehicle(veh))
      .map((veh) => veh.mesh);

    if (emergencyMeshes.length === 0) {
      if (p.isFreefalling || p.parachuteOpen) GTA7.toggleParachute();
      return;
    }
    const hits = raycaster.intersectObjects(emergencyMeshes, true);
    if (hits.length === 0) {
      if (p.isFreefalling || p.parachuteOpen) GTA7.toggleParachute();
      return;
    }
    if (p.isFreefalling || p.parachuteOpen) {
      GTA7.toggleParachute();
    }
    const hitRoot = hits[0].object;
    const matchedVeh = S.vehicles.find((veh) => {
      if (!veh || !veh.mesh) return false;
      let cur = hitRoot;
      while (cur) {
        if (cur === veh.mesh) return true;
        cur = cur.parent;
      }
      return false;
    });

    if (matchedVeh) {
      GTA7.toggleEmergencySiren(matchedVeh);
    }
  });

  let lastParachuteToggleAt = 0;

  GTA7.toggleParachute = function (forceState = null) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.activeModal || p.inVehicle) return false;

    const airborne = Boolean(p.isFreefalling || p.parachuteOpen || (typeof p.y === 'number' && p.y > 2.2));
    if (!airborne) return false;

    const now = performance.now();
    if (forceState === null && now - lastParachuteToggleAt < 220) return false;
    lastParachuteToggleAt = now;

    const nextOpen = typeof forceState === 'boolean' ? forceState : !p.parachuteOpen;
    p.isFreefalling = true;
    p.parachuteOpen = nextOpen;

    if (nextOpen) {
      if (typeof p.vy === 'number' && p.vy < -0.32) p.vy = -0.32;
      if (GTA7.Audio && typeof GTA7.Audio.playParachuteSnap === 'function') {
        GTA7.Audio.playParachuteSnap();
      }
    } else {
      if (typeof p.vy === 'number' && p.vy > -0.75) p.vy = -0.85;
      if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
        GTA7.Audio.playUiChime(false);
      }
    }

    if (p.parachuteMesh) p.parachuteMesh.visible = nextOpen;
    return true;
  };

  window.addEventListener(
    'keydown',
    (e) => {
      const S = GTA7.State;
      const p = S && S.player;
      if (!p || p.activeModal || p.inVehicle || worldMapOpen) return;
      const key = (e.key || '').toLowerCase();
      if ((key === ' ' || key === 'p') && (p.isFreefalling || p.parachuteOpen)) {
        if (GTA7.toggleParachute()) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }
    },
    true
  );

  const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e1b4b, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffedd5, 1.45);
  sunLight.position.set(260, 440, 210);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 50;
  sunLight.shadow.camera.far = 1300;
  const d = 520;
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

  function syncAndGetVehicleSpeedStats(v) {
    if (!v) return { level: 0, topMph: 0, effectiveMaxSpeed: 0 };
    if (typeof v.baseMaxSpeed !== 'number' || v.baseMaxSpeed <= 0) {
      v.baseMaxSpeed = Math.min(2.4, Math.max(0.6, v.maxSpeed || 1.1));
    }
    const clampedEngine = Math.max(0, Math.min(5, Number(v.engineTier || 0)));
    const clampedTurbo = Math.max(0, Math.min(5, Number(v.turboTier || 0)));
    const speedMult = Math.min(1.65, 1 + clampedEngine * 0.08 + clampedTurbo * 0.04);
    const effectiveMaxSpeed = v.baseMaxSpeed * speedMult;
    v.maxSpeed = effectiveMaxSpeed;
    return {
      level: clampedEngine,
      topMph: Math.round(effectiveMaxSpeed * 65),
      effectiveMaxSpeed
    };
  }

  function getHealthColorHex(v) {
    const maxHp = v && v.maxHp ? v.maxHp : 100;
    const hp = v && typeof v.hp === 'number' ? v.hp : maxHp;
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    if (ratio > 0.6) return '#4ade80';
    if (ratio > 0.3) return '#facc15';
    return '#f43f5e';
  }

  function getNitroArcColor(pct) {
    if (pct > 65) return '#38bdf8';
    if (pct > 30) return '#22c55e';
    if (pct > 12) return '#f59e0b';
    return '#ef4444';
  }

  function hideOversizedExternalNitroBars() {
    const ids = ['gta7-nitro-hud', 'nitro-hud', 'nitro-bar-wrap', 'n2o-bar-wrap', 'n2o-hud', 'n2o-gauge', 'nitro-gauge'];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.closest('#pc-web-control-panel') && !el.closest('#gta7-mobile-controls')) {
        el.style.display = 'none';
      }
    });

    const candidates = document.querySelectorAll('div, section, aside');
    candidates.forEach((el) => {
      if (
        el === hud ||
        el === container ||
        el === worldMapOverlay ||
        el.closest('#pc-web-control-panel') ||
        el.closest('#gta7-mobile-controls') ||
        el.id === 'vehicle-info'
      ) {
        return;
      }
      const idOrCls = `${el.id || ''} ${el.className || ''}`.toLowerCase();
      const txt = (el.textContent || '').trim();
      const rect = el.getBoundingClientRect();
      const inLowerRight =
        rect.right > window.innerWidth * 0.65 &&
        rect.bottom > window.innerHeight * 0.55 &&
        rect.width > 50 &&
        rect.width < 340 &&
        rect.height < 120;

      if (
        inLowerRight &&
        (idOrCls.includes('n2o') || idOrCls.includes('nitro') || /^n2o\b/i.test(txt))
      ) {
        el.style.setProperty('display', 'none', 'important');
      }
    });
  }

  function drawWebHubDial(ctx, W, H, outerR, innerR, veh, mph, engLv, topMph, hpColor, isPcPanel, player = null) {
    if (!ctx) return;
    const cx = W / 2;
    const cy = H / 2;

    ctx.clearRect(0, 0, W, H);
    ctx.save();

    ctx.fillStyle = 'rgba(7, 12, 23, 0.84)';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    const spokes = 12;
    for (let i = 0; i < spokes; i++) {
      const ang = (i / spokes) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
      ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
      ctx.stroke();
    }

    [0.45, 0.72, 1].forEach((rScale) => {
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * rScale, 0, Math.PI * 2);
      ctx.stroke();
    });

    if (veh && !veh.exploded) {
      const startAng = Math.PI * 0.75;
      const sweepAng = Math.PI * 1.5;
      const safeTop = Math.max(1, topMph || 1);
      const speedRatio = Math.max(0, Math.min(1.15, mph / safeTop));
      const activeEndAng = startAng + sweepAng * Math.min(1, speedRatio);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, outerR - 7, startAng, startAng + sweepAng);
      ctx.stroke();

      ctx.strokeStyle = hpColor;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR - 7, startAng, activeEndAng);
      ctx.stroke();

      const n2oLv = Number(veh.n2oLevel ?? veh.n2oTier ?? (veh.hasNitro ? 1 : 0)) || 0;
      const hasN2O = Boolean(veh.hasNitro || n2oLv > 0);
      const maxN = Number(veh.maxNitro || (n2oLv > 0 ? n2oLv * 100 : 100)) || 100;
      const curN = typeof veh.nitro === 'number' ? veh.nitro : hasN2O ? maxN : 0;
      const n2oPct = hasN2O ? Math.max(0, Math.min(100, (curN / maxN) * 100)) : 0;

      if (hasN2O) {
        const n2oRadius = Math.max(innerR + 6, outerR - 15);
        const n2oRatio = n2oPct / 100;
        const n2oEndAng = startAng + sweepAng * n2oRatio;

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, n2oRadius, startAng, startAng + sweepAng);
        ctx.stroke();

        if (n2oRatio > 0.005) {
          ctx.strokeStyle = veh.isBoosting ? '#7dd3fc' : getNitroArcColor(n2oPct);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, n2oRadius, startAng, n2oEndAng);
          ctx.stroke();
        }
      }

      const ticks = 5;
      for (let t = 0; t <= ticks; t++) {
        const ratio = t / ticks;
        const tickAng = startAng + sweepAng * ratio;
        const tickTopMph = Math.round(safeTop * ratio);
        const r1 = outerR - 11;
        const r2 = outerR - 3;
        ctx.strokeStyle = ratio <= speedRatio ? hpColor : 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(tickAng) * r1, cy + Math.sin(tickAng) * r1);
        ctx.lineTo(cx + Math.cos(tickAng) * r2, cy + Math.sin(tickAng) * r2);
        ctx.stroke();

        if (t === 0 || t === ticks) {
          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            String(tickTopMph),
            cx + Math.cos(tickAng) * (outerR - 23),
            cy + Math.sin(tickAng) * (outerR - 23)
          );
        }
      }

      ctx.fillStyle = hpColor;
      ctx.font = '800 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`ENG L${engLv}`, cx, hasN2O ? cy - 10 : cy - 6);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10px monospace';
      ctx.fillText(`${mph}/${topMph}`, cx, hasN2O ? cy + 3 : cy + 9);

      if (hasN2O) {
        ctx.fillStyle = veh.isBoosting ? '#7dd3fc' : getNitroArcColor(n2oPct);
        ctx.font = '800 9px monospace';
        ctx.fillText(`N2O T${Math.max(1, n2oLv)} ${Math.round(n2oPct)}%`, cx, cy + 15);
      }
    } else if (isPcPanel) {
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '800 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('WEB HUB', cx, cy - 5);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9px monospace';
      ctx.fillText('WASD', cx, cy + 9);
    }

    if (isPcPanel && player) {
      const arcStart = Math.PI * 1.12;
      const arcEnd = Math.PI * 1.88;
      const arcR = Math.min(Math.min(W, H) / 2 - 4, outerR + 5);
      const maxHp = Math.max(1, Number(player.maxHealth || 100));
      const hpRatio = Math.max(0, Math.min(1, Number(player.health || 0) / maxHp));
      const armorRatio = Math.max(0, Math.min(1, Number(player.armor || 0) / 100));

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, arcStart, arcEnd);
      ctx.stroke();

      if (hpRatio > 0) {
        ctx.strokeStyle = hpRatio > 0.6 ? '#4ade80' : hpRatio > 0.3 ? '#facc15' : '#f43f5e';
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, arcStart, arcStart + (arcEnd - arcStart) * hpRatio);
        ctx.stroke();
      }

      if (armorRatio > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, arcStart, arcStart + (arcEnd - arcStart) * armorRatio);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawMobileWebSpeedo(veh, mph, engLv, topMph, hpColor) {
    if (!mSpeedoCtx) return;
    if (!isMobileLayout() || !veh || veh.exploded) {
      mobileSpeedoCanvas.classList.add('hidden');
      syncMobileRadioButton();
      positionMobileWebDashButtons(null);
      return;
    }
    mobileSpeedoCanvas.classList.remove('hidden');
    syncMobileRadioButton();
    positionMobileWebDashButtons(veh);
    drawWebHubDial(
      mSpeedoCtx,
      mobileSpeedoCanvas.width,
      mobileSpeedoCanvas.height,
      68,
      30,
      veh,
      mph,
      engLv,
      topMph,
      hpColor,
      false
    );
  }

  function updatePcWebPanel(p, veh, mph, engLv, topMph, hpColor) {
    if (isMobileLayout() || worldMapOpen || (p && p.activeModal)) {
      pcWebPanel.style.display = 'none';
      return;
    }

    pcWebPanel.style.display = 'block';
    if (pcWebSirenBtn) {
      const showSiren = Boolean(veh && isEmergencyVehicle(veh));
      pcWebSirenBtn.style.display = showSiren ? 'flex' : 'none';
      pcWebSirenBtn.style.background =
        showSiren && veh.sirenOn ? 'rgba(220,38,38,0.95)' : 'rgba(15,23,42,0.9)';
    }

    drawWebHubDial(
      pcWebCtx,
      pcWebCanvas.width,
      pcWebCanvas.height,
      78,
      32,
      veh,
      mph,
      engLv,
      topMph,
      hpColor,
      true,
      p
    );
  }

  GTA7.isWaterAt = function (x, z) {
    if (x >= -470 && x <= -330 && Math.abs(z) <= 1600) {
      const onBridge0 = Math.abs(z - 0) < 15;
      const onBridge600 = Math.abs(z - -600) < 15;
      if (!onBridge0 && !onBridge600) return true;
    }

    const coastX = GTA7.Block3 && typeof GTA7.Block3.COAST_X === 'number' ? GTA7.Block3.COAST_X : -5750;
    if (x < coastX - 55 && Math.abs(z) <= 2500) {
      const onPier = x >= coastX - 120 && Math.abs(z - -400) < 12;
      if (!onPier) return true;
    }

    return false;
  };

  GTA7.canFloatOnWater = function (vehType) {
    return vehType === 'boat' || vehType === 'jet';
  };

  GTA7.hitsBuildingAt3D = function (x, z, y, radius, craftHeight = 3.5, blockOverhead = false) {
    const state = GTA7.State || {};
    const roofs = state.roofs || [];
    const bottomY = y || 0;
    const vType = state.vehicle && state.vehicle.type;
    const isAirVehicle =
      Boolean(state.player && state.player.inVehicle) &&
      (vType === 'plane' || vType === 'jet' || vType === 'helicopter');
    const rimForgiveness = isAirVehicle ? 2.0 : 0.5;

    for (const r of roofs) {
      const bldgTop = typeof r.topY === 'number' ? r.topY : 20;
      if (bottomY >= bldgTop - rimForgiveness) continue;

      const withinX = Math.abs(x - r.x) < r.halfW + radius;
      const withinZ = Math.abs(z - r.z) < r.halfD + radius;
      if (withinX && withinZ) {
        if (blockOverhead) {
          if (bottomY < bldgTop + 2.0) return true;
        } else {
          const topY = bottomY + craftHeight;
          if (bottomY < bldgTop && topY > 0.1) {
            return true;
          }
        }
      }
    }
    return false;
  };

  GTA7.getAircraftCeilingY = function (x, z, vehType) {
    return vehType === 'plane' ? 260 : 320;
  };

  GTA7.collidesWithWorld = function (x, z, radius, ignoreRoof = false, altitudeY = 0, craftHeight = 3.5) {
    const outOfBounds = Math.abs(z) > 2420 || x > 740 || x < -6620;
    const p = GTA7.State.player;
    const vehType = p && p.inVehicle ? p.inVehicle.type : null;
    const isAirAboveDeck =
      (vehType === 'plane' || vehType === 'jet' || vehType === 'helicopter') &&
      typeof altitudeY === 'number' &&
      altitudeY > 12;

    if (isAirAboveDeck) {
      return outOfBounds || GTA7.hitsBuildingAt3D(x, z, altitudeY, radius, craftHeight, false);
    }

    if (outOfBounds) {
      return true;
    }

    if (altitudeY > 0.5 && GTA7.hitsBuildingAt3D(x, z, altitudeY, radius, craftHeight)) {
      return true;
    }

    const inDeepOcean =
      GTA7.Block3 && typeof GTA7.Block3.COAST_X === 'number' && x < GTA7.Block3.COAST_X - 55;
    const isFloatingVeh = p && p.inVehicle && GTA7.canFloatOnWater(p.inVehicle.type);
    if (inDeepOcean && (isFloatingVeh || (!p.inVehicle && GTA7.isWaterAt(x, z)))) {
      return false;
    }

    for (const c of GTA7.State.colliders || []) {
      if (Math.abs(x - c.x) < c.halfW + radius && Math.abs(z - c.z) < c.halfD + radius) {
        return true;
      }
    }
    if (!ignoreRoof) {
      for (const r of GTA7.State.roofs || []) {
        if (Math.abs(x - r.x) < r.halfW + radius * 0.25 && Math.abs(z - r.z) < r.halfD + radius * 0.25) {
          return true;
        }
      }
    }
    return false;
  };

  GTA7.getSurfaceHeightAt = function (x, z, currentY = 0) {
    let bestY = 0;
    for (const r of GTA7.State.roofs || []) {
      if (Math.abs(x - r.x) <= r.halfW + 1.5 && Math.abs(z - r.z) <= r.halfD + 1.5) {
        if (currentY >= r.topY - 8 && r.topY > bestY) {
          bestY = r.topY;
        }
      }
    }
    if (bestY <= 0 && GTA7.isWaterAt(x, z)) {
      return -0.45;
    }
    return bestY;
  };

  GTA7.getAircraftSupportY = function (x, z, currentY = 0, allowRoof = true) {
    let bestY = 0;
    if (allowRoof) {
      for (const r of GTA7.State.roofs || []) {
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
    for (const v of GTA7.State.vehicles || []) {
      if (v === excludeVeh || v.exploded) continue;
      if (Math.abs((v.y || 0) - (excludeVeh ? excludeVeh.y || 0 : 0)) > 4) continue;
      const vRad =
        v.type === 'tram' ? 5.5 : v.type === 'bus' || v.type === 'tank' ? 4.5 : v.type === 'quad' ? 2.4 : 3.4;
      if (Math.hypot(x - v.x, z - v.z) < radius + vRad) {
        return v;
      }
    }
    return null;
  };

  GTA7.collidesWithCops = function (x, z, radius) {
    const S = GTA7.State;
    if (!S.cops) return false;

    for (const cop of S.cops) {
      if (cop.state !== 'combat') continue;
      if (cop.stunTimer > 0) continue;
      if (Math.hypot(x - cop.x, z - cop.z) < radius + 1.05) {
        return true;
      }
    }
    return false;
  };

  GTA7.isAboveRoofHeight = function (x, z, y, clearance = 1) {
    for (const r of GTA7.State.roofs || []) {
      if (Math.abs(x - r.x) <= r.halfW + 1.5 && Math.abs(z - r.z) <= r.halfD + 1.5) {
        if (y >= r.topY + clearance) return true;
      }
    }
    return false;
  };

  // --- Pedestrian Knockdown, Fade & Ambulance Dispatch (override-proof) ---
  function preparePedForFade(root) {
    if (!root || root.userData?.fadePrepared) return;
    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material = Array.isArray(obj.material)
          ? obj.material.map((m) => m.clone())
          : obj.material.clone();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          m.transparent = true;
          m.depthWrite = false;
          if (typeof m.opacity !== 'number') m.opacity = 1;
        });
      }
    });
    root.userData = root.userData || {};
    root.userData.fadePrepared = true;
  }

  function setPedOpacity(root, alpha) {
    if (!root) return;
    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          m.transparent = true;
          m.opacity = alpha;
        });
      }
    });
  }

  function removePedestrian(ped) {
    const S = GTA7.State;
    if (!ped) return;
    if (ped.mesh && ped.mesh.parent) {
      ped.mesh.parent.remove(ped.mesh);
    }
    if (Array.isArray(S.vehicles)) {
      for (const v of S.vehicles) {
        if (v && v.targetPed === ped) {
          v.targetPed = null;
          v.treatTimer = 0;
          if (v.type === 'ambulance') v.sirenOn = false;
        }
      }
    }
    if (Array.isArray(S.pedestrians)) {
      const idx = S.pedestrians.indexOf(ped);
      if (idx !== -1) S.pedestrians.splice(idx, 1);
    }
  }

  function knockDownPedestrian(ped, impactYaw = 0, reportAsPlayer = false, carX = null, carZ = null) {
    const S = GTA7.State;
    const p = S.player;
    if (!ped || ped.state === 'fading' || ped.state === 'dead') return;
    if (ped.isDowned && ped.state === 'injured') return;

    ped.claimedByAmbulance = false;
    ped.reviveCooldown = 0;
    if (Array.isArray(S.vehicles)) {
      for (const v of S.vehicles) {
        if (v && v.type === 'ambulance' && v.targetPed === ped) {
          v.targetPed = null;
          v.treatTimer = 0;
          v.sirenOn = false;
        }
      }
    }

    ped.isDowned = true;
    ped.state = 'injured';
    ped.speed = 0;
    ped.vx = 0;
    ped.vz = 0;
    ped.downSeconds = 0;
    ped.maxDownSeconds = 15;
    ped.fadeAlpha = 1;
    ped.claimedByAmbulance = false;

    if (carX !== null && carZ !== null) {
      const rightX = Math.cos(impactYaw);
      const rightZ = -Math.sin(impactYaw);
      const side = (ped.x - carX) * rightX + (ped.z - carZ) * rightZ >= 0 ? 1 : -1;
      let downX = (ped.x || 0) + rightX * side * 4.4;
      let downZ = (ped.z || 0) + rightZ * side * 4.4;
      if (Math.hypot(downX - carX, downZ - carZ) < 5.6) {
        const awayYaw = Math.atan2((ped.x || 0) - carX, (ped.z || 0) - carZ);
        downX = carX + Math.sin(awayYaw) * 6.0;
        downZ = carZ + Math.cos(awayYaw) * 6.0;
      }
      ped.downX = downX;
      ped.downZ = downZ;
    } else {
      ped.downX = ped.x || 0;
      ped.downZ = ped.z || 0;
    }
    ped.x = ped.downX;
    ped.z = ped.downZ;
    ped.downYaw = impactYaw || ped.yaw || 0;

    if (ped.mesh) {
      setPedOpacity(ped.mesh, 1);
      ped.mesh.rotation.set(0, ped.downYaw, Math.PI / 2);
      ped.mesh.position.set(ped.downX, 0.55, ped.downZ);
    }

    if (reportAsPlayer && p) {
      if (typeof GTA7.reportCrimeAt === 'function') {
        GTA7.reportCrimeAt(ped.x, ped.z);
      } else if (!S.pendingDispatch && (p.wantedLevel || 0) === 0) {
        S.pendingDispatch = { x: ped.x, z: ped.z, timer: 180 };
      }
    }
  }

  GTA7.knockDownPedestrian = knockDownPedestrian;

  function runOverPedestriansWithVehicle(veh, x, z, radius, speed) {
    const S = GTA7.State;
    const p = S.player;
    if (!S || !Array.isArray(S.pedestrians) || !veh || veh.exploded) return;
    if (Math.abs(speed || 0) < 0.08 || (veh.y || 0) >= 4.0) return;

    const hitRadius = radius + 2.4;
    for (const ped of S.pedestrians) {
      if (!ped || ped.state === 'fading' || ped.state === 'dead') continue;
      if (ped.isDowned && ped.state === 'injured') continue;
      if (ped.state !== 'walking' && ped.state !== 'jacked' && ped.state !== 'injured') continue;
      if (Math.hypot((ped.x || 0) - x, (ped.z || 0) - z) < hitRadius) {
        knockDownPedestrian(ped, veh.yaw || 0, Boolean(p && p.inVehicle === veh), x, z);
      }
    }
  }

  function updatePedestrianLifecycle(dtSeconds) {
    const S = GTA7.State;
    if (!Array.isArray(S.pedestrians) || S.pedestrians.length === 0) return;

    for (let i = S.pedestrians.length - 1; i >= 0; i--) {
      const ped = S.pedestrians[i];
      if (!ped) continue;

      if ((ped.reviveCooldown || 0) > 0) {
        ped.reviveCooldown = Math.max(0, ped.reviveCooldown - dtSeconds);
      }

      if (!ped.isDowned) continue;

      ped.speed = 0;
      ped.vx = 0;
      ped.vz = 0;
      const dx = ped.downX ?? ped.x ?? 0;
      const dz = ped.downZ ?? ped.z ?? 0;
      ped.x = dx;
      ped.z = dz;
      if (ped.mesh) {
        ped.mesh.position.set(dx, 0.55, dz);
        ped.mesh.rotation.set(0, ped.downYaw || 0, Math.PI / 2);
      }

      if (ped.state !== 'fading') {
        ped.state = 'injured';
        ped.downSeconds = (ped.downSeconds || 0) + dtSeconds;
        if (ped.downSeconds >= (ped.maxDownSeconds || 15)) {
          ped.state = 'fading';
          ped.fadeAlpha = 1;
          preparePedForFade(ped.mesh);
        }
      } else {
        ped.fadeAlpha = (typeof ped.fadeAlpha === 'number' ? ped.fadeAlpha : 1) - dtSeconds * 0.7;
        setPedOpacity(ped.mesh, Math.max(0, ped.fadeAlpha));
        if (ped.fadeAlpha <= 0) {
          removePedestrian(ped);
        }
      }
    }
  }

  function findNearestDownedPed(fromX, fromZ, peds, vehicles = []) {
    let best = null;
    let bestDistSq = Infinity;
    for (const ped of peds) {
      if (!ped || !ped.isDowned || ped.state !== 'injured') continue;
      const claimedByActiveAmb =
        ped.claimedByAmbulance &&
        vehicles.some((v) => v && v.type === 'ambulance' && !v.exploded && v.targetPed === ped);
      if (claimedByActiveAmb) continue;

      const dx = (ped.downX ?? ped.x ?? 0) - fromX;
      const dz = (ped.downZ ?? ped.z ?? 0) - fromZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = ped;
      }
    }
    return best;
  }

  function updateAmbulances(dtSeconds) {
    const S = GTA7.State;
    const p = S.player;
    if (!Array.isArray(S.vehicles) || !Array.isArray(S.pedestrians)) return;

    const activeTargets = new Set(
      S.vehicles
        .filter((v) => v && v.type === 'ambulance' && !v.exploded && v.targetPed)
        .map((v) => v.targetPed)
    );
    for (const ped of S.pedestrians) {
      if (ped && ped.claimedByAmbulance && !activeTargets.has(ped)) {
        ped.claimedByAmbulance = false;
      }
    }

    for (const amb of S.vehicles) {
      if (!amb || amb.type !== 'ambulance' || amb.exploded || !amb.mesh) continue;
      if (p && p.inVehicle === amb) continue;

      if (
        amb.targetPed &&
        (!amb.targetPed.isDowned ||
          amb.targetPed.state !== 'injured' ||
          !S.pedestrians.includes(amb.targetPed))
      ) {
        amb.targetPed.claimedByAmbulance = false;
        amb.targetPed = null;
        amb.treatTimer = 0;
        amb.sirenOn = false;
      }

      if (!amb.targetPed) {
        const candidate = findNearestDownedPed(amb.x || 0, amb.z || 0, S.pedestrians, S.vehicles);
        if (candidate) {
          amb.targetPed = candidate;
          candidate.claimedByAmbulance = true;
          amb.treatTimer = 0;
          amb.sirenOn = true;
        }
      }

      if (!amb.targetPed) continue;

      const target = amb.targetPed;
      const tx = target.downX ?? target.x ?? 0;
      const tz = target.downZ ?? target.z ?? 0;
      const dx = tx - (amb.x || 0);
      const dz = tz - (amb.z || 0);
      const dist = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);

      amb.yaw = yaw;
      amb.sirenOn = true;

      if (dist > 10.5) {
        const step = Math.min(dist - 6.0, 24 * dtSeconds);
        amb.x = (amb.x || 0) + (dx / dist) * step;
        amb.z = (amb.z || 0) + (dz / dist) * step;
        amb.speed = 0.85;
      } else {
        amb.speed = 0;
        amb.treatTimer = (amb.treatTimer || 0) + dtSeconds;

        if (amb.treatTimer >= 2.0) {
          target.isDowned = false;
          target.state = 'walking';
          target.downSeconds = 0;
          target.downX = tx;
          target.downZ = tz;
          target.fadeAlpha = 1;
          target.claimedByAmbulance = false;
          target.reviveCooldown = 0;
          target.stuckTimer = 0;

          const walkSpeed = target.baseSpeed || target.walkSpeed || 0.08;
          const resumeYaw = typeof target.yaw === 'number' ? target.yaw : Math.random() * Math.PI * 2;
          target.yaw = resumeYaw;
          target.downYaw = resumeYaw;
          target.speed = walkSpeed;
          target.vx = Math.sin(resumeYaw) * walkSpeed;
          target.vz = Math.cos(resumeYaw) * walkSpeed;

          if (target.mesh) {
            target.mesh.position.set(tx, 0, tz);
            target.mesh.rotation.set(0, resumeYaw, 0);
            setPedOpacity(target.mesh, 1);
          }

          amb.targetPed = null;
          amb.treatTimer = 0;
          amb.sirenOn = false;
        }
      }

      amb.mesh.position.set(amb.x || 0, amb.y || 0, amb.z || 0);
      amb.mesh.rotation.y = amb.yaw || 0;
    }
  }

  function snapLampLikeMatchstick(lamp, tank, impactYaw, speed) {
    const st = lamp && lamp.userData ? lamp.userData.lampState : null;
    if (!st || st.knockedDown) return;

    const fromTankX = st.x - tank.x;
    const fromTankZ = st.z - tank.z;
    const moveDir = speed >= 0 ? 1 : -1;
    const fwdX = Math.sin(impactYaw) * moveDir;
    const fwdZ = Math.cos(impactYaw) * moveDir;

    const pushX = fromTankX + fwdX * 2.2;
    const pushZ = fromTankZ + fwdZ * 2.2;
    const pushAngle = Math.atan2(pushX, pushZ);

    if (typeof GTA7.knockDownLamp === 'function') {
      GTA7.knockDownLamp(lamp, pushAngle);
    }
    if (st.knockedDown) {
      st.fallTimer = 14;
      st.fadeTimer = 140;
    }
  }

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

  function applyTankCrush(tank) {
    const S = GTA7.State;
    const p = S.player;
    if (!tank || tank.type !== 'tank' || tank.exploded) return;

    const crushRadius = 6.2;

    if (S.streetLamps) {
      for (const lamp of S.streetLamps) {
        const st = lamp.userData && lamp.userData.lampState;
        if (!st || st.knockedDown) continue;
        if (Math.hypot(tank.x - st.x, tank.z - st.z) < 5.6) {
          snapLampLikeMatchstick(lamp, tank, tank.yaw, tank.speed || 0.2);
        }
      }
    }

    for (const target of S.vehicles || []) {
      if (target === tank || target.type === 'tank' || target.exploded) continue;
      if (Math.abs((target.y || 0) - (tank.y || 0)) > 4) continue;

      const dist = Math.hypot(tank.x - target.x, tank.z - target.z);
      if (dist < crushRadius) {
        target.speed = 0;

        if (target.mesh) {
          target.mesh.scale.y = Math.max(0.42, (target.mesh.scale.y || 1) - 0.04);
        }

        if (typeof GTA7.damageVehicle === 'function') {
          const crushDmg = 4.5 + Math.abs(tank.speed) * 18;
          GTA7.damageVehicle(target, crushDmg);
        }

        if (target.onFire) {
          target.burnTimer = Math.max(1, (target.burnTimer || 260) - 6);
        }

        if (target.type === 'police' && p.smokeConcealTimer <= 0) {
          p.wantedLevel = Math.min(5, Math.max(2, p.wantedLevel + 1));
        }
      }
    }

    if (S.cops) {
      for (const cop of S.cops) {
        if (cop.state === 'combat' && Math.hypot(tank.x - cop.x, tank.z - cop.z) < 4.6) {
          cop.state = 'injured';
          cop.speed = 0;
          cop.vx = 0;
          cop.vz = 0;
          cop.deathTimer = 1080;
          cop.recoverTimer = null;
          if (p.smokeConcealTimer <= 0) p.wantedLevel = Math.min(5, Math.max(2, p.wantedLevel + 1));
        }
      }
    }
    if (S.pedestrians) {
      for (const ped of S.pedestrians) {
        if ((ped.state === 'walking' || ped.state === 'jacked') && Math.hypot(tank.x - ped.x, tank.z - ped.z) < 4.6) {
          knockDownPedestrian(ped, tank.yaw || 0, Boolean(p && p.inVehicle === tank), tank.x, tank.z);
        }
      }
    }
  }

  function ensureVehicleHeadlights(v) {
    if (!v || !v.mesh) return null;
    if (v.mesh.userData.headlightGroup) return v.mesh.userData.headlightGroup;

    const group = new THREE.Group();
    const frontZ =
      v.type === 'tram' ? 8.2 : v.type === 'bus' ? 6.8 : v.type === 'tank' ? 4.6 : 3.35;
    const heightY =
      v.type === 'tram' || v.type === 'bus' ? 1.45 : v.type === 'tank' ? 1.75 : 1.05;
    const spreadX = v.type === 'tank' ? 1.55 : 1.15;

    const lensMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    [-spreadX, spreadX].forEach((offsetX) => {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.18), lensMat);
      lens.position.set(offsetX, heightY, frontZ);
      lens.raycast = () => {};
      group.add(lens);

      const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 14, 12, 1, true), beamMat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(offsetX, heightY - 0.35, frontZ + 7.0);
      beam.raycast = () => {};
      group.add(beam);
    });

    v.mesh.add(group);
    v.mesh.userData.headlightGroup = group;
    return group;
  }

  function updateTailAndBrakeLights(v, isBrakingOrReversing = false) {
    if (!v || !v.mesh || !v.mesh.userData) return;
    const lights = v.mesh.userData.tailLights;
    if (!Array.isArray(lights) || lights.length === 0) return;

    const colorHex = isBrakingOrReversing ? 0xff3b5c : 0xff1e42;
    const scaleXY = isBrakingOrReversing ? 1.25 : 1.0;
    const scaleZ = isBrakingOrReversing ? 1.45 : 1.0;

    for (const lightMesh of lights) {
      if (!lightMesh) continue;
      lightMesh.visible = !v.exploded;
      if (lightMesh.material && lightMesh.material.color) {
        lightMesh.material.color.setHex(colorHex);
      }
      lightMesh.scale.set(scaleXY, scaleXY, scaleZ);
    }
  }

  let lastFrameTime = performance.now();
  let lastSeenEngineTier = null;
  let lastSeenN2oTier = null;
  let upgradeBannerTimer = 0;
  let upgradeBannerText = '';

  function updateAtmosphere(dtSeconds) {
    const S = GTA7.State;
    S.timeOfDay = ((S.timeOfDay || 12) + dtSeconds / 60) % 24;

    const h = S.timeOfDay;
    const isNight = h < 6 || h >= 20;

    if (h >= 6 && h < 17) {
      scene.background.setHex(0x38bdf8);
      scene.fog.color.setHex(0x93c5fd);
      if (S.skyDome && S.skyDome.material) S.skyDome.material.color.setHex(0x0284c7);
      sunLight.intensity = 1.5;
      sunLight.color.setHex(0xfffbeb);
      hemiLight.intensity = 0.9;
    } else if (h >= 17 && h < 20) {
      scene.background.setHex(0x581c87);
      scene.fog.color.setHex(0x9d174d);
      if (S.skyDome && S.skyDome.material) S.skyDome.material.color.setHex(0x4c1d95);
      sunLight.intensity = 1.25;
      sunLight.color.setHex(0xff7eb3);
      hemiLight.intensity = 0.7;
    } else {
      scene.background.setHex(0x050816);
      scene.fog.color.setHex(0x0b1026);
      if (S.skyDome && S.skyDome.material) S.skyDome.material.color.setHex(0x040714);
      sunLight.intensity = 0.42;
      sunLight.color.setHex(0x818cf8);
      hemiLight.intensity = 0.55;
    }

    if (S.streetLamps) {
      for (const lamp of S.streetLamps) {
        if (lamp && lamp.userData && lamp.userData.bulb && lamp.userData.bulb.material) {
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
        if (hlGroup) hlGroup.visible = isNight && !v.exploded;
        if (v !== (S.player && S.player.inVehicle)) {
          updateTailAndBrakeLights(v, false);
        }
      }
    }
  }

  function updatePinBridge(dtSeconds) {
    initPinBridgeIfReady();
    if (!GTA7.pinBridge) return;

    const p = S0.player || {};
    const matSpot = (S0.interactiveSpots || []).find(
      (sp) =>
        (sp.modal === 'slots' || /slot|mat/i.test(sp.name || '')) &&
        Math.hypot((p.x || 0) - sp.x, (p.z || 0) - sp.z) < (sp.radius || 4)
    );
    const activeMatSlotId = matSpot ? matSpot.slotId || 1 : null;
    GTA7.pinBridge.tick(dtSeconds, activeMatSlotId);
  }

  function updateUnmannedAircraft() {
    const S = GTA7.State;
    for (const v of S.vehicles || []) {
      if (!v || !v.mesh || v === S.player.inVehicle || v.exploded) continue;
      if ((v.type === 'helicopter' || v.type === 'jet' || v.type === 'plane') && v.y > 0) {
        const allowRoof = v.type === 'jet' || v.type === 'helicopter';
        const floorY = GTA7.getAircraftSupportY(v.x, v.z, v.y, allowRoof);
        v.speed = (v.speed || 0) * 0.985;
        const nx = v.x + Math.sin(v.yaw || 0) * v.speed;
        const nz = v.z + Math.cos(v.yaw || 0) * v.speed;
        const ceilingY = GTA7.getAircraftCeilingY(nx, nz, v.type);
        const ny = Math.min(ceilingY, Math.max(floorY, v.y - 0.75));
        if (!GTA7.hitsBuildingAt3D(nx, nz, ny, 4.5, 6.0, false)) {
          v.x = nx;
          v.z = nz;
          v.y = ny;
        } else {
          v.speed = 0;
          v.y = Math.max(floorY, v.y - 0.75);
        }
        v.roll = (v.roll || 0) * 0.85;
        v.mesh.position.set(v.x, v.y, v.z);
        v.mesh.rotation.z = v.roll;
      }
    }
  }

  function updateBurningVehicles() {
    const S = GTA7.State;
    for (const v of S.vehicles || []) {
      if (!v || !v.onFire || v.exploded) continue;

      if (v.stalledInWater && !GTA7.canFloatOnWater(v.type)) {
        v.onFire = false;
        if (v.fireMesh) {
          scene.remove(v.fireMesh);
          v.fireMesh = null;
        }
        continue;
      }

      if (!v.fireMesh) {
        const flameMat = new THREE.MeshBasicMaterial({
          color: 0xff5500,
          transparent: true,
          opacity: 0.85
        });
        v.fireMesh = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5.5, 10), flameMat);
        v.fireMesh.position.set(v.x, (v.y || 0) + 3.2, v.z);
        scene.add(v.fireMesh);
      }

      v.burnTimer = (v.burnTimer || 240) - 1;
      const tick = S.sirenTick || 0;
      v.fireMesh.position.set(v.x, (v.y || 0) + 3.2 + Math.sin(tick * 0.5) * 0.4, v.z);
      const pulse = 0.85 + Math.sin(tick * 0.6) * 0.35;
      v.fireMesh.scale.set(pulse, pulse, pulse);
      if (v.fireMesh.material && v.fireMesh.material.color) {
        v.fireMesh.material.color.setHex(tick % 6 < 3 ? 0xff4500 : 0xfacc15);
      }

      if (v.burnTimer <= 0 && typeof GTA7.detonateVehicle === 'function') {
        GTA7.detonateVehicle(v);
      }
    }
  }

  function updatePlayerAndCamera() {
    const S = GTA7.State;
    const p = S.player;
    const k = S.keys || {};
    const now = performance.now();

    if (!p) return;
    if (p.fireCooldown > 0) p.fireCooldown--;

    if (p.health <= 0) {
      p.health = 100;
      p.armor = 0;
      p.wantedLevel = 0;
      p.wanted = 0;
      p.smokeConcealTimer = 0;
      S.wantedLevel = 0;
      S.wanted = 0;
      S.pendingDispatch = null;
      S.policeRadioMessage = null;
      if (GTA7.Block2) {
        if (GTA7.Block2.jurisdiction) {
          GTA7.Block2.jurisdiction.lspdStars = 0;
          GTA7.Block2.jurisdiction.ncpdStars = 0;
        }
        GTA7.Block2._wasInBlock2 = undefined;
      }
      p.inVehicle = null;
      p.isFreefalling = false;
      p.parachuteOpen = false;
      p.isSwimming = false;
      if (p.parachuteMesh) p.parachuteMesh.visible = false;
      if (p.mesh) {
        p.mesh.visible = true;
        p.mesh.rotation.x = 0;
      }
      p.x = 150;
      p.y = 0;
      p.z = -180;
      p.money = Math.max(0, (p.money || 0) - 1000);
      if (typeof GTA7.resetPoliceAfterDeath === 'function') {
        GTA7.resetPoliceAfterDeath();
      }
    }

    if (!p.activeModal && !worldMapOpen) {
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
          if (p.mesh) p.mesh.rotation.x = 0.12;
        } else {
          p.vy = Math.max(-2.4, (p.vy || 0) - 0.045);
          if (p.mesh) p.mesh.rotation.x = p.vy < -0.6 ? 1.15 : 0;
        }

        const prevY = p.y;
        p.y += p.vy;
        const floorY = GTA7.getSurfaceHeightAt(p.x, p.z, prevY);
        const landedInWater = floorY < -0.1 && GTA7.isWaterAt(p.x, p.z);

        if (p.y <= floorY) {
          p.y = floorY;
          if (!p.parachuteOpen && !landedInWater && Math.abs(p.vy) > 1.1) {
            p.health = Math.max(0, p.health - 75);
          }
          p.isFreefalling = false;
          p.parachuteOpen = false;
          p.isSwimming = landedInWater;
          p.vy = 0;
          if (p.mesh) p.mesh.rotation.x = 0;
          if (p.parachuteMesh) p.parachuteMesh.visible = false;
        }

        if (p.mesh) {
          p.mesh.position.set(p.x, p.y, p.z);
          p.mesh.rotation.y = p.yaw;
        }
      } else if (!p.inVehicle) {
        const supportY = GTA7.getSurfaceHeightAt(p.x, p.z, p.y + 1.5);
        const inWater = GTA7.isWaterAt(p.x, p.z) && p.y <= 0.25 && supportY < 0;
        p.isSwimming = inWater;

        if (inWater) {
          if (k['a'] || k['arrowleft']) p.yaw += (p.turnSpeed || 0.045) * 0.78;
          if (k['d'] || k['arrowright']) p.yaw -= (p.turnSpeed || 0.045) * 0.78;

          let swimDir = 0;
          if (k['w'] || k['arrowup']) swimDir += 1;
          if (k['s'] || k['arrowdown']) swimDir -= 0.5;

          if (swimDir !== 0) {
            const nx = p.x + Math.sin(p.yaw) * (p.speed || 0.55) * 0.52 * swimDir;
            const nz = p.z + Math.cos(p.yaw) * (p.speed || 0.55) * 0.52 * swimDir;

            if (
              !GTA7.collidesWithWorld(nx, nz, 1.2, true, 0, 3.5) &&
              !GTA7.collidesWithVehicles(nx, nz, 1.1, null) &&
              !GTA7.collidesWithCops(nx, nz, 1.1)
            ) {
              p.x = nx;
              p.z = nz;
            }
            p.walkCycle = (p.walkCycle || 0) + 0.16;
          } else {
            p.walkCycle = (p.walkCycle || 0) + 0.04;
          }

          p.vy = 0;
          p.y = -0.45 + Math.sin(now * 0.004) * 0.08;
          if (p.mesh) {
            p.mesh.position.set(p.x, p.y, p.z);
            p.mesh.rotation.set(swimDir > 0 ? 0.35 : 0.05, p.yaw, 0);
          }

          const rig = p.mesh && p.mesh.userData ? p.mesh.userData.rig : null;
          if (rig) {
            const stroke = Math.sin(p.walkCycle * 1.4) * 0.7;
            rig.leftArm.rotation.x = -1.1 + stroke;
            rig.rightArm.rotation.x = -1.1 - stroke;
            rig.leftLeg.rotation.x = -stroke * 0.6;
            rig.rightLeg.rotation.x = stroke * 0.6;
          }
        } else {
          if (p.mesh) p.mesh.rotation.x = 0;
          if (k['a'] || k['arrowleft']) p.yaw += p.turnSpeed || 0.045;
          if (k['d'] || k['arrowright']) p.yaw -= p.turnSpeed || 0.045;

          let moveDir = 0;
          if (k['w'] || k['arrowup']) moveDir += 1;
          if (k['s'] || k['arrowdown']) moveDir -= 0.65;

          if (moveDir !== 0) {
            const nx = p.x + Math.sin(p.yaw) * (p.speed || 0.55) * moveDir;
            const nz = p.z + Math.cos(p.yaw) * (p.speed || 0.55) * moveDir;

            if (
              !GTA7.collidesWithWorld(nx, nz, 1.3, true, p.y, 3.5) &&
              !GTA7.collidesWithVehicles(nx, nz, 1.1, null) &&
              !GTA7.collidesWithCops(nx, nz, 1.1)
            ) {
              p.x = nx;
              p.z = nz;
            }
            p.walkCycle = (p.walkCycle || 0) + 0.24;
          } else {
            p.walkCycle = 0;
          }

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

          const rig = p.mesh && p.mesh.userData ? p.mesh.userData.rig : null;
          if (rig) {
            const swing = moveDir !== 0 ? Math.sin(p.walkCycle) * 0.65 : 0;
            rig.leftLeg.rotation.x = swing;
            rig.rightLeg.rotation.x = -swing;
            rig.leftArm.rotation.x = -swing * 0.75;
            rig.rightArm.rotation.x = p.currentWeapon !== 'fists' ? -1.4 : swing * 0.75;
            rig.rightArm.rotation.z = 0;
            rig.leftArm.rotation.z = 0;

            if (rig.rightArm.userData && rig.rightArm.userData.gunMesh) {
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
          if (p.parachuteMesh) p.parachuteMesh.visible = Boolean(p.parachuteOpen);
          if (p.mesh) {
            p.mesh.position.set(p.x, p.y, p.z);
            p.mesh.rotation.y = p.yaw;
          }
        }
      } else {
        const v = p.inVehicle;
        if (!v || !v.mesh || v.exploded) {
          p.inVehicle = null;
          if (p.mesh) p.mesh.visible = true;
        } else {
          S.vehicle = v;
          const isAir = v.type === 'plane' || v.type === 'jet' || v.type === 'helicopter';
          const isQuad = v.type === 'quad';
          const isBoat = v.type === 'boat';
          const isTank = v.type === 'tank';
          const canFloat = GTA7.canFloatOnWater(v.type);
          const canLandOnRoof = v.type === 'jet' || v.type === 'helicopter';
          const craftHeight = v.type === 'plane' ? 9.0 : v.type === 'helicopter' || v.type === 'jet' ? 5.5 : 3.5;

          const { level: clampedEngine, effectiveMaxSpeed } = syncAndGetVehicleSpeedStats(v);
          const clampedTurbo = Math.max(0, Math.min(5, Number(v.turboTier || 0)));

          if (v.hasNitro && (!v.n2oTier || v.n2oTier <= 0)) {
            v.n2oTier = 1;
            v.maxNitro = 100;
            if (typeof v.nitro !== 'number') v.nitro = 100;
          }

          if (typeof v.n2oTier !== 'number') v.n2oTier = v.hasNitro ? 1 : 0;
          v.n2oLevel = v.n2oTier;

          if (v.n2oTier > 0) {
            v.hasNitro = true;
            if (typeof v.maxNitro !== 'number' || v.maxNitro <= 0) {
              v.maxNitro = v.n2oTier * 100;
            }
            if (typeof v.nitro !== 'number') {
              v.nitro = v.maxNitro;
            }
          } else {
            v.hasNitro = false;
            v.maxNitro = 0;
            v.nitro = 0;
          }

          const spaceHeld = Boolean(k[' ']);
          const wasBoosting = Boolean(v.isBoosting);

          if (typeof v.nitroEmptyGraceTimer !== 'number') v.nitroEmptyGraceTimer = 0;
          if (v.nitroEmptyGraceTimer > 0) v.nitroEmptyGraceTimer--;

          const wantsNitro = Boolean(
            v.hasNitro &&
              !isAir &&
              spaceHeld &&
              v.nitro > 0 &&
              (k['w'] || k['arrowup'] || Math.abs(v.speed || 0) > 0.25)
          );

          if (wasBoosting && v.nitro <= 0 && spaceHeld) {
            v.nitroEmptyGraceTimer = 72;
          }
          v.isBoosting = wantsNitro;

          if (!spaceHeld) {
            v.nitroEmptyGraceTimer = 0;
          }

          const brakingNow = !isAir && !wantsNitro && spaceHeld && v.nitroEmptyGraceTimer <= 0;
          const reversingNow = Boolean(k['s'] || k['arrowdown']);
          updateTailAndBrakeLights(v, brakingNow || reversingNow);

          const onWaterNow = GTA7.isWaterAt(v.x, v.z) && (v.y || 0) <= 0.5;
          if (!canFloat && onWaterNow) {
            v.stalledInWater = true;
            v.onFire = false;
            if (v.fireMesh) {
              scene.remove(v.fireMesh);
              v.fireMesh = null;
            }
            v.speed = 0;
            v.y = 0.1 + Math.sin(now * 0.0035 + v.z * 0.02) * 0.08;
            v.mesh.position.set(v.x, v.y, v.z);
            v.mesh.rotation.y = v.yaw || 0;
            v.mesh.rotation.z = Math.sin(now * 0.0025 + v.x * 0.02) * 0.04;
            p.x = v.x;
            p.y = v.y;
            p.z = v.z;
            p.yaw = v.yaw || 0;
          } else {
            v.stalledInWater = false;
            v.speed = v.speed || 0;
            v.yaw = v.yaw || 0;

            const accel =
              v.type === 'jet'
                ? 0.065
                : v.type === 'plane'
                ? 0.036
                : isBoat
                ? 0.026
                : isQuad
                ? 0.064
                : 0.045 * (1 + clampedEngine * 0.07 + clampedTurbo * 0.07);
            const coastDrag = isBoat ? 0.986 : isQuad ? 0.968 : 0.97;
            const brakeDrag = isBoat ? 0.93 : isQuad ? 0.78 : 0.85;

            if (wantsNitro) {
              const boostTopSpeed = effectiveMaxSpeed * (1.22 + (v.n2oTier || 1) * 0.035);
              v.speed = Math.min(boostTopSpeed, v.speed + accel * 2.0);
              v.nitro = Math.max(0, v.nitro - 1.15);
            } else {
              if (k['w'] || k['arrowup']) v.speed = Math.min(effectiveMaxSpeed, v.speed + accel);
              else if (reversingNow) v.speed = Math.max(-effectiveMaxSpeed * 0.4, v.speed - accel);
              else v.speed *= coastDrag;

              if (brakingNow) v.speed *= brakeDrag;
            }

            const baseFloorY = GTA7.getAircraftSupportY(v.x, v.z, v.y || 0, canLandOnRoof);
            const inAir = isAir && (v.y || 0) > baseFloorY + 0.2;
            let targetRoll = 0;

            if (v.type === 'helicopter' || Math.abs(v.speed) > 0.04) {
              const rudderScale = isBoat ? Math.min(1, Math.abs(v.speed) / 0.8 + 0.25) : 1;
              const turnRate =
                v.type === 'helicopter'
                  ? 0.038
                  : isAir
                  ? 0.028
                  : isBoat
                  ? 0.023 * rudderScale
                  : isQuad
                  ? 0.054
                  : 0.042;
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

            let nextY = v.y || 0;
            if (v.type === 'helicopter') {
              if (k['q']) nextY = Math.min(340, nextY + 0.85);
              if (k['e']) nextY = Math.max(baseFloorY, nextY - 0.85);
            } else if (v.type === 'jet') {
              if (k['q'] && v.speed > 0.35) nextY = Math.min(380, nextY + 1.05);
              if (k['e']) nextY = Math.max(baseFloorY, nextY - 0.95);
              else if (v.speed < 0.85 && nextY > baseFloorY) nextY = Math.max(baseFloorY, nextY - 0.65);
              else nextY = Math.max(baseFloorY, nextY);
            } else if (v.type === 'plane') {
              const takeoffSpeed = 1.3;
              if (v.speed > takeoffSpeed && k['q']) nextY = Math.min(380, nextY + 1.1);
              if (k['e'] && nextY > 0) nextY = Math.max(0, nextY - 0.95);
              if (v.speed < takeoffSpeed * 0.75 && nextY > 0) nextY = Math.max(0, nextY - 0.65);
            }

            const nx = v.x + Math.sin(v.yaw) * v.speed;
            const nz = v.z + Math.cos(v.yaw) * v.speed;

            if (isAir) {
              const ceilingY = GTA7.getAircraftCeilingY(nx, nz, v.type);
              if (nextY > ceilingY) {
                nextY = ceilingY;
                v.speed = Math.min(v.speed, 0.55);
              }
            }

            if (!canFloat && !isAir && GTA7.isWaterAt(nx, nz) && nextY <= 0.5) {
              v.stalledInWater = true;
              v.speed = 0;
              v.y = 0.1;
              v.mesh.position.set(v.x, v.y, v.z);
              v.mesh.rotation.y = v.yaw;
              p.x = v.x;
              p.y = v.y;
              p.z = v.z;
              p.yaw = v.yaw;
            } else {
              const hitRadius = isQuad ? 2.2 : isBoat ? 3.6 : isTank ? 4.2 : 3.2;
              const outOfBounds = Math.abs(nz) > 2420 || nx > 740 || nx < -6620;
              const hitWall =
                isAir && nextY > 12
                  ? outOfBounds || GTA7.hitsBuildingAt3D(nx, nz, nextY, hitRadius + 2.0, craftHeight, true)
                  : GTA7.collidesWithWorld(nx, nz, hitRadius, true, nextY, craftHeight);

              let hitVeh = null;
              if (!inAir) {
                const candidateVeh = GTA7.collidesWithVehicles(nx, nz, isTank ? 4.4 : 3.4, v);
                if (candidateVeh && (!isTank || candidateVeh.type === 'tank')) {
                  hitVeh = candidateVeh;
                }
              }

              if (!inAir && !isBoat && !isTank && S.cops && Math.abs(v.speed) > 0.12) {
                for (const cop of S.cops) {
                  if (!cop || cop.state === 'dead' || cop.state === 'faded' || cop.state === 'in_car') continue;
                  if (Math.hypot(nx - cop.x, nz - cop.z) < hitRadius + 1.45) {
                    const rightX = Math.cos(v.yaw);
                    const rightZ = -Math.sin(v.yaw);
                    const side = (cop.x - v.x) * rightX + (cop.z - v.z) * rightZ >= 0 ? 1 : -1;
                    cop.x += rightX * side * 3.2;
                    cop.z += rightZ * side * 3.2;
                    cop.health = 0;
                    cop.state = 'dead';
                    cop.isDowned = false;
                    cop.speed = 0;
                    cop.vx = 0;
                    cop.vz = 0;
                    cop.walkCycle = 0;
                    cop.stunTimer = 0;
                    cop.fireCooldown = 999999;
                    cop.recoverTimer = null;
                    cop.deathTimer = Math.min(cop.deathTimer || 180, 180);
                    if (cop.mesh) {
                      cop.mesh.visible = true;
                      cop.mesh.rotation.set(0, cop.yaw || 0, Math.PI / 2);
                      cop.mesh.position.set(cop.x, 0.55, cop.z);
                    }
                    if ((p.smokeConcealTimer || 0) <= 0) {
                      p.wantedLevel = Math.min(5, Math.max(2, (p.wantedLevel || 0) + 1));
                    }
                  }
                }
              }

              if (!hitWall && !hitVeh) {
                v.x = nx;
                v.z = nz;
                const nextFloorY = GTA7.getAircraftSupportY(nx, nz, nextY, canLandOnRoof);
                if (canLandOnRoof && nextY >= nextFloorY - 1.5 && nextY <= nextFloorY + 2.5 && !k['q']) {
                  nextY = nextFloorY;
                }
                v.y = nextY;
                if (isTank) {
                  applyTankCrush(v);
                } else if (!inAir && !isBoat) {
                  checkLampHits(v.x, v.z, 3.2, v.yaw, v.speed);
                  runOverPedestriansWithVehicle(v, v.x, v.z, hitRadius, v.speed);
                }
              } else {
                if (!inAir && !isBoat) {
                  runOverPedestriansWithVehicle(v, v.x, v.z, hitRadius, v.speed);
                }
                if (hitVeh && hitVeh.type === 'police' && Math.abs(v.speed) > 0.12) {
                  if ((p.smokeConcealTimer || 0) <= 0 && (p.wantedLevel || 0) < 1) {
                    p.wantedLevel = 1;
                    S.pendingDispatch = null;
                  }
                  if (typeof GTA7.damageVehicle === 'function') {
                    GTA7.damageVehicle(hitVeh, Math.abs(v.speed) * 25);
                  }
                }
                if (hitVeh && typeof GTA7.damageVehicle === 'function' && Math.abs(v.speed) > 0.4) {
                  GTA7.damageVehicle(v, Math.abs(v.speed) * 12);
                  GTA7.damageVehicle(hitVeh, Math.abs(v.speed) * 18);
                }
                if (isTank && hitVeh && hitVeh.type === 'tank') {
                  const pushAngle = Math.atan2(hitVeh.x - v.x, hitVeh.z - v.z);
                  const px = hitVeh.x + Math.sin(pushAngle) * 1.4;
                  const pz = hitVeh.z + Math.cos(pushAngle) * 1.4;
                  if (!GTA7.collidesWithWorld(px, pz, 4.5, true, v.y, craftHeight)) {
                    hitVeh.x = px;
                    hitVeh.z = pz;
                    if (hitVeh.mesh) hitVeh.mesh.position.set(hitVeh.x, hitVeh.y || 0, hitVeh.z);
                  }
                }
                if (!isAir) {
                  v.speed *= -0.35;
                } else {
                  v.speed *= -0.25;
                }
              }

              if (canFloat && GTA7.isWaterAt(v.x, v.z) && (v.y || 0) <= 0.35) {
                v.y = Math.sin(now * 0.003 + v.x * 0.01) * 0.18;
              } else if (!isBoat) {
                v.y = v.y || 0;
              }
              v.mesh.position.set(v.x, v.y, v.z);
              v.mesh.rotation.y = v.yaw;
              if (!isBoat) v.mesh.rotation.z = v.roll;
              p.x = v.x;
              p.y = v.y;
              p.z = v.z;
              p.yaw = v.yaw;
            }
          }
        }
      }
    }

    const activeYaw = p.inVehicle ? p.inVehicle.yaw || 0 : p.yaw || 0;
    const lookOffset = (S.mouse && S.mouse.lookOffset) || 0;
    const pitch = (S.mouse && S.mouse.pitch) || 0.22;
    const camYaw = activeYaw + Math.PI + lookOffset;
    const camDist = p.inVehicle
      ? p.inVehicle.type === 'plane'
        ? 44
        : p.inVehicle.type === 'jet' || p.inVehicle.type === 'helicopter'
        ? 30
        : p.inVehicle.type === 'boat'
        ? 23
        : 21
      : p.parachuteOpen
      ? 18
      : 11.5;

    const targetX = p.x || 0;
    const targetY = (p.y || 0) + (p.inVehicle ? 3.3 : p.parachuteOpen ? 4.5 : 3.1);
    const targetZ = p.z || 0;

    const camX = targetX + Math.sin(camYaw) * Math.cos(pitch) * camDist;
    const camY = targetY + Math.sin(pitch) * camDist;
    const camZ = targetZ + Math.cos(camYaw) * Math.cos(pitch) * camDist;

    camera.position.lerp(new THREE.Vector3(camX, Math.max(1.5, camY), camZ), 0.22);
    camera.lookAt(
      targetX + Math.sin(activeYaw) * 6,
      targetY,
      targetZ + Math.cos(activeYaw) * 6
    );
  }

  function drawBuildingSymbol(ctx, key, x, y, size = 11) {
    ctx.save();
    ctx.translate(x, y);

    const badgeColors = {
      gunstore: '#f43f5e',
      style: '#c084fc',
      customs: '#facc15',
      shop: '#10b981',
      house: '#4ade80',
      bank: '#facc15',
      casino: '#f43f5e',
      gym: '#38bdf8',
      gas: '#facc15',
      hospital: '#f87171',
      marina: '#38bdf8',
      farm: '#a3e635',
      swamp: '#4ade80',
      mansion: '#4ade80',
      office: '#60a5fa'
    };
    const glyphs = {
      gunstore: '🔫',
      style: '✂️',
      customs: '🔧',
      shop: '🛒',
      house: '🏠',
      bank: '🏦',
      casino: '🎰',
      gym: '🏋️',
      gas: '⛽',
      hospital: '🏥',
      marina: '⚓',
      farm: '🌾',
      swamp: '🐊',
      mansion: '🏛️',
      office: '🏢'
    };

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = badgeColors[key] || '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = `${Math.round(size * 0.9)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyphs[key] || '🏢', 0, 0.5);
    ctx.restore();
  }

  function drawDramaticCopIcon(ctx, x, y, yaw, sirenOn, tick) {
    ctx.save();
    ctx.translate(x, y);

    const flash = Math.floor(tick / 6) % 2 === 0;
    const pulseRadius = 7 + Math.sin(tick * 0.35) * 3;

    if (sirenOn) {
      ctx.fillStyle = flash ? 'rgba(239, 68, 68, 0.36)' : 'rgba(56, 189, 248, 0.36)';
      ctx.beginPath();
      ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(-yaw + Math.PI);

    if (sirenOn) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-9, -22);
      ctx.lineTo(9, -22);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-3.5, -5.5, 7, 11);
    ctx.strokeRect(-3.5, -5.5, 7, 11);

    ctx.fillStyle = flash ? '#ef4444' : '#7f1d1d';
    ctx.fillRect(-3, -1.5, 3, 2.5);
    ctx.fillStyle = !flash ? '#38bdf8' : '#1e3a8a';
    ctx.fillRect(0, -1.5, 3, 2.5);

    ctx.restore();
  }

  function drawMarcusMissionIcon(ctx, x, y, radius = 11) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = `900 ${Math.round(radius * 1.25)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 0, 0.5);

    ctx.restore();
  }

  function getSurvivalKioskRooms(S) {
    const fs = GTA7.FalloutSurvival;
    if (fs && fs.config && Array.isArray(fs.config.storageRooms)) {
      return fs.config.storageRooms;
    }
    return Array.isArray(S && S.mapPins) ? S.mapPins : [];
  }

  function drawRadar() {
    if (!rCtx) return;
    const S = GTA7.State;
    const p = S.player;
    if (!p) return;
    const cx = radarCanvas.width / 2;
    const cy = radarCanvas.height / 2;
    const scale = 0.23;
    const maxRadarDist = cx - 10;

    rCtx.clearRect(0, 0, radarCanvas.width, radarCanvas.height);
    rCtx.save();
    rCtx.beginPath();
    rCtx.arc(cx, cy, cx - 3, 0, Math.PI * 2);
    rCtx.clip();

    rCtx.fillStyle = '#070c17';
    rCtx.fillRect(0, 0, radarCanvas.width, radarCanvas.height);

    rCtx.translate(cx, cy);
    rCtx.rotate((p.yaw || 0) + Math.PI);

    const localAxes =
      typeof GTA7.getLocalRoadAxes === 'function'
        ? GTA7.getLocalRoadAxes(p.x, p.z)
        : { xAxes: GTA7.ROAD_AXES || [-300, -100, 100, 300], zAxes: GTA7.ROAD_AXES || [-300, -100, 100, 300] };

    rCtx.strokeStyle = '#334155';
    rCtx.lineWidth = 4.5;

    const minX = Math.min(...localAxes.xAxes) - 30;
    const maxX = Math.max(...localAxes.xAxes) + 30;
    const minZ = Math.min(...localAxes.zAxes) - 30;
    const maxZ = Math.max(...localAxes.zAxes) + 30;

    localAxes.xAxes.forEach((coord) => {
      rCtx.beginPath();
      rCtx.moveTo((coord - p.x) * scale, (minZ - p.z) * scale);
      rCtx.lineTo((coord - p.x) * scale, (maxZ - p.z) * scale);
      rCtx.stroke();
    });
    localAxes.zAxes.forEach((coord) => {
      rCtx.beginPath();
      rCtx.moveTo((minX - p.x) * scale, (coord - p.z) * scale);
      rCtx.lineTo((maxX - p.x) * scale, (coord - p.z) * scale);
      rCtx.stroke();
    });

    for (const v of S.vehicles || []) {
      if (!v || v.exploded) continue;
      let rx = (v.x - p.x) * scale;
      let rz = (v.z - p.z) * scale;
      const dRadar = Math.hypot(rx, rz);
      if (dRadar > maxRadarDist && dRadar > 0.001) {
        rx = (rx / dRadar) * maxRadarDist;
        rz = (rz / dRadar) * maxRadarDist;
      }

      if (v.type === 'police') {
        drawDramaticCopIcon(rCtx, rx, rz, v.yaw || 0, v.sirenOn || (p.wantedLevel || 0) > 0, S.sirenTick || 0);
      } else {
        if (v.type === 'tank') rCtx.fillStyle = '#84cc16';
        else if (v.type === 'ambulance') rCtx.fillStyle = '#f87171';
        else if (v.type === 'tram' || v.type === 'bus') rCtx.fillStyle = '#facc15';
        else if (v.type === 'boat') rCtx.fillStyle = '#38bdf8';
        else if (v.type === 'quad') rCtx.fillStyle = '#fb923c';
        else if (v.type === 'plane' || v.type === 'jet' || v.type === 'helicopter') rCtx.fillStyle = '#c084fc';
        else rCtx.fillStyle = '#94a3b8';
        rCtx.fillRect(rx - 2.5, rz - 2.5, 5, 5);
      }
    }

    const spots = S.interactiveSpots || [];
    const allBldgs = S.allBuildings || [];
    for (const b of allBldgs) {
      const alreadyDrawnSpot = spots.some(
        (sp) => sp.modal === b.modal && Math.hypot(sp.x - b.x, sp.z - b.z) < 25
      );
      if (alreadyDrawnSpot) continue;

      let bx = (b.x - p.x) * scale;
      let bz = (b.z - p.z) * scale;
      const dRadar = Math.hypot(bx, bz);
      if (dRadar > maxRadarDist && dRadar > 0.001) {
        bx = (bx / dRadar) * maxRadarDist;
        bz = (bz / dRadar) * maxRadarDist;
      }

      rCtx.save();
      rCtx.translate(bx, bz);
      rCtx.rotate(-((p.yaw || 0) + Math.PI));
      drawBuildingSymbol(rCtx, b.modal || b.interiorType || 'office', 0, 0, 10);
      rCtx.restore();
    }

    for (const spot of spots) {
      let sx = (spot.x - p.x) * scale;
      let sz = (spot.z - p.z) * scale;
      const dRadar = Math.hypot(sx, sz);
      if (dRadar > maxRadarDist && dRadar > 0.001) {
        sx = (sx / dRadar) * maxRadarDist;
        sz = (sz / dRadar) * maxRadarDist;
      }

      rCtx.save();
      rCtx.translate(sx, sz);
      rCtx.rotate(-((p.yaw || 0) + Math.PI));
      drawBuildingSymbol(rCtx, spot.modal, 0, 0, 12);
      rCtx.restore();
    }

    const fs = GTA7.FalloutSurvival;
    const linkedIds = new Set();
    if (fs && fs.state && Array.isArray(fs.state.linkPairs)) {
      for (const key of fs.state.linkPairs) {
        const [a, b] = key.split('::');
        if (a) linkedIds.add(a);
        if (b) linkedIds.add(b);
      }
    }

    for (const room of getSurvivalKioskRooms(S)) {
      let kx = (room.x - p.x) * scale;
      let kz = (room.z - p.z) * scale;
      const dRadar = Math.hypot(kx, kz);
      if (dRadar > maxRadarDist && dRadar > 0.001) {
        kx = (kx / dRadar) * maxRadarDist;
        kz = (kz / dRadar) * maxRadarDist;
      }
      const blockId = room.block || 1;
      const blockColor = blockId === 2 ? '#f87171' : blockId === 3 ? '#c084fc' : '#38bdf8';
      const isLinked = Boolean(room.id && linkedIds.has(room.id));

      rCtx.save();
      rCtx.translate(kx, kz);
      rCtx.rotate(-((p.yaw || 0) + Math.PI));
      rCtx.fillStyle = isLinked ? 'rgba(7, 12, 23, 0.95)' : '#070c17';
      rCtx.strokeStyle = blockColor;
      rCtx.lineWidth = isLinked ? 2.4 : 2;
      rCtx.beginPath();
      rCtx.arc(0, 0, isLinked ? 6.5 : 5.5, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.stroke();

      if (isLinked) {
        rCtx.strokeStyle = blockColor;
        rCtx.lineWidth = 2;
        rCtx.lineCap = 'round';
        rCtx.lineJoin = 'round';
        rCtx.beginPath();
        rCtx.moveTo(-3.2, 0.2);
        rCtx.lineTo(-0.8, 2.8);
        rCtx.lineTo(3.6, -2.6);
        rCtx.stroke();
      } else {
        rCtx.fillStyle = blockColor;
        rCtx.font = 'bold 8px monospace';
        rCtx.textAlign = 'center';
        rCtx.textBaseline = 'middle';
        rCtx.fillText(`K${blockId}`, 0, 0.5);
      }
      rCtx.restore();
    }

    const mm = S.marcusMission;
    if (mm && mm.active) {
      let mx = (mm.x - p.x) * scale;
      let mz = (mm.z - p.z) * scale;
      const dRadar = Math.hypot(mx, mz);
      if (dRadar > maxRadarDist - 8 && dRadar > 0.001) {
        mx = (mx / dRadar) * (maxRadarDist - 8);
        mz = (mz / dRadar) * (maxRadarDist - 8);
      }
      rCtx.save();
      rCtx.translate(mx, mz);
      rCtx.rotate(-((p.yaw || 0) + Math.PI));
      drawMarcusMissionIcon(rCtx, 0, 0, 10);
      rCtx.restore();
    }

    rCtx.restore();

    rCtx.strokeStyle =
      (p.wantedLevel || 0) > 0 ? (Math.floor((S.sirenTick || 0) / 6) % 2 === 0 ? '#ef4444' : '#38bdf8') : '#38bdf8';
    rCtx.lineWidth = 2.5;
    rCtx.beginPath();
    rCtx.arc(cx, cy, cx - 3, 0, Math.PI * 2);
    rCtx.stroke();

    rCtx.fillStyle = '#4ade80';
    rCtx.beginPath();
    rCtx.moveTo(cx, cy - 6.5);
    rCtx.lineTo(cx - 4.8, cy + 5);
    rCtx.lineTo(cx + 4.8, cy + 5);
    rCtx.closePath();
    rCtx.fill();
  }

  function drawFullWorldMap() {
    if (!wmCtx || !wmCanvas) return;
    const S = GTA7.State;
    const p = S.player;
    if (!p) return;
    const W = wmCanvas.width;
    const H = wmCanvas.height;

    wmCtx.clearRect(0, 0, W, H);
    wmCtx.fillStyle = '#070c17';
    wmCtx.fillRect(0, 0, W, H);

    const toMapX = (wx) => ((wx + 6600) / 7340) * W;
    const toMapY = (wz) => ((wz + 2400) / 4800) * H;

    wmCtx.fillStyle = 'rgba(2, 132, 199, 0.25)';
    wmCtx.fillRect(0, 0, toMapX(-5795), H);

    wmCtx.fillStyle = '#1e293b';
    wmCtx.fillRect(toMapX(390), toMapY(-350), toMapX(740) - toMapX(390), toMapY(350) - toMapY(-350));

    wmCtx.strokeStyle = '#475569';
    wmCtx.lineWidth = 3;
    const allX = [-300, -100, 100, 300, ...(GTA7.Block2 ? GTA7.Block2.roadX : []), ...(GTA7.Block3 ? GTA7.Block3.roadX : [])];
    const allZ = [-300, -100, 100, 300, ...(GTA7.Block2 ? GTA7.Block2.roadZ : []), ...(GTA7.Block3 ? GTA7.Block3.roadZ : [])];

    allX.forEach((coord) => {
      wmCtx.beginPath();
      wmCtx.moveTo(toMapX(coord), 0);
      wmCtx.lineTo(toMapX(coord), H);
      wmCtx.stroke();
    });
    allZ.forEach((coord) => {
      wmCtx.beginPath();
      wmCtx.moveTo(0, toMapY(coord));
      wmCtx.lineTo(W, toMapY(coord));
      wmCtx.stroke();
    });

    wmCtx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    wmCtx.font = 'bold 11px monospace';
    wmCtx.fillText('APEX COAST & BAY', toMapX(-6450), toMapY(-2150));
    wmCtx.fillText('NEW LEONIDA COUNTY', toMapX(-3100), toMapY(-2150));
    wmCtx.fillText('VICE-NEO & AIRBASE', toMapX(-320), toMapY(-2150));

    const spots = S.interactiveSpots || [];
    const allBldgs = S.allBuildings || [];
    for (const b of allBldgs) {
      const alreadyDrawnSpot = spots.some(
        (sp) => sp.modal === b.modal && Math.hypot(sp.x - b.x, sp.z - b.z) < 25
      );
      if (alreadyDrawnSpot) continue;

      const bx = toMapX(b.x);
      const by = toMapY(b.z);
      const bw = Math.max(4, (b.w / 7340) * W);
      const bd = Math.max(4, (b.d / 4800) * H);

      wmCtx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      wmCtx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      wmCtx.lineWidth = 1;
      wmCtx.fillRect(bx - bw / 2, by - bd / 2, bw, bd);
      wmCtx.strokeRect(bx - bw / 2, by - bd / 2, bw, bd);

      drawBuildingSymbol(wmCtx, b.modal || b.interiorType || 'office', bx, by, 11);
      wmCtx.fillStyle = '#cbd5e1';
      wmCtx.font = '8px monospace';
      wmCtx.fillText((b.name || '').split(' ')[0], bx + 8, by + 3);
    }

    for (const spot of spots) {
      const mx = toMapX(spot.x);
      const my = toMapY(spot.z);
      drawBuildingSymbol(wmCtx, spot.modal, mx, my, 13);
      wmCtx.fillStyle = '#e2e8f0';
      wmCtx.font = '9px monospace';
      wmCtx.fillText((spot.name || '').split(' ')[0], mx + 10, my + 3);
    }

    const fsWm = GTA7.FalloutSurvival;
    const linkedIdsWm = new Set();
    if (fsWm && fsWm.state && Array.isArray(fsWm.state.linkPairs)) {
      for (const key of fsWm.state.linkPairs) {
        const [a, b] = key.split('::');
        if (a) linkedIdsWm.add(a);
        if (b) linkedIdsWm.add(b);
      }
    }

    for (const room of getSurvivalKioskRooms(S)) {
      const mx = toMapX(room.x);
      const my = toMapY(room.z);
      const blockId = room.block || 1;
      const blockColor = blockId === 2 ? '#f87171' : blockId === 3 ? '#c084fc' : '#38bdf8';
      const isLinked = Boolean(room.id && linkedIdsWm.has(room.id));

      wmCtx.save();
      wmCtx.fillStyle = isLinked ? 'rgba(7, 12, 23, 0.95)' : '#070c17';
      wmCtx.strokeStyle = blockColor;
      wmCtx.lineWidth = isLinked ? 2.6 : 2.2;
      wmCtx.beginPath();
      wmCtx.arc(mx, my, isLinked ? 7.5 : 6.5, 0, Math.PI * 2);
      wmCtx.fill();
      wmCtx.stroke();

      if (isLinked) {
        wmCtx.strokeStyle = blockColor;
        wmCtx.lineWidth = 2.2;
        wmCtx.lineCap = 'round';
        wmCtx.lineJoin = 'round';
        wmCtx.beginPath();
        wmCtx.moveTo(mx - 3.6, my + 0.2);
        wmCtx.lineTo(mx - 0.9, my + 3.1);
        wmCtx.lineTo(mx + 4.1, my - 2.9);
        wmCtx.stroke();
      } else {
        wmCtx.fillStyle = blockColor;
        wmCtx.font = 'bold 9px monospace';
        wmCtx.textAlign = 'center';
        wmCtx.textBaseline = 'middle';
        wmCtx.fillText(`K${blockId}`, mx, my + 0.5);
      }
      wmCtx.restore();
    }

    for (const v of S.vehicles || []) {
      if (!v || v.exploded) continue;
      const vx = toMapX(v.x);
      const vy = toMapY(v.z);
      if (v.type === 'police') {
        drawDramaticCopIcon(wmCtx, vx, vy, v.yaw || 0, v.sirenOn || (p.wantedLevel || 0) > 0, S.sirenTick || 0);
      } else {
        wmCtx.fillStyle = v.type === 'boat' ? '#38bdf8' : v.type === 'quad' ? '#fb923c' : '#94a3b8';
        wmCtx.fillRect(vx - 2.5, vy - 2.5, 5, 5);
      }
    }

    const mm = S.marcusMission;
    if (mm && mm.active) {
      const mx = toMapX(mm.x);
      const my = toMapY(mm.z);
      drawMarcusMissionIcon(wmCtx, mx, my, 12);
      wmCtx.fillStyle = '#facc15';
      wmCtx.font = 'bold 10px monospace';
      wmCtx.fillText('M • OBJECTIVE', mx + 14, my + 3);
    }

    const px = toMapX(p.x);
    const py = toMapY(p.z);
    wmCtx.save();
    wmCtx.translate(px, py);
    wmCtx.rotate(-(p.yaw || 0) + Math.PI);
    wmCtx.fillStyle = '#4ade80';
    wmCtx.beginPath();
    wmCtx.moveTo(0, -9);
    wmCtx.lineTo(-6, 7);
    wmCtx.lineTo(6, 7);
    wmCtx.closePath();
    wmCtx.fill();
    wmCtx.restore();
  }

  function setTextIfExists(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function updateHUD() {
    const S = GTA7.State;
    const p = S.player;
    if (!p) return;

    if (!controlsInfoBtn.dataset.gta7Docked) {
      dockControlsInfoBtn();
    }

    hideOversizedExternalNitroBars();
    hideMobileRadioBanner();
    engineBadge.classList.add('hidden');
    engineBadge.style.display = 'none';

    const districtLabel =
      typeof GTA7.getDistrictName === 'function' ? GTA7.getDistrictName(p.x, p.z) : 'VICE-NEO';
    setTextIfExists('district-name', districtLabel);
    setTextIfExists('money-display', `$${Number(p.money || 0).toLocaleString()}`);

    const healthEl = document.getElementById('health-bar');
    if (healthEl) {
      const maxHp = p.maxHealth || 100;
      healthEl.style.width = `${Math.max(0, Math.min(100, ((p.health || 0) / maxHp) * 100))}%`;
    }

    const armorEl = document.getElementById('armor-bar');
    if (armorEl) {
      armorEl.style.width = `${Math.max(0, Math.min(100, p.armor || 0))}%`;
    }

    const vitalsBox =
      (healthEl && (healthEl.closest('[id*="health"], [id*="vital"], [id*="stat"], [class*="health"], [class*="vital"], [class*="stat"]') || healthEl.parentElement)) ||
      (armorEl && armorEl.parentElement);
    if (vitalsBox && vitalsBox !== hud && vitalsBox !== document.body) {
      if (!isMobileLayout()) {
        vitalsBox.style.setProperty('display', 'none', 'important');
      } else {
        vitalsBox.style.removeProperty('display');
      }
    }

    const weaponInfoEl = document.getElementById('weapon-info');
    if (weaponInfoEl) {
      weaponInfoEl.textContent = '';
      weaponInfoEl.style.display = 'none';
    }

    const tod = Number(S.timeOfDay || 12);
    const hrs = Math.floor(tod).toString().padStart(2, '0');
    const mins = Math.floor((tod % 1) * 60).toString().padStart(2, '0');
    const phase = tod >= 6 && tod < 17 ? 'DAY' : tod >= 17 && tod < 20 ? 'SUNSET' : 'NIGHT';
    setTextIfExists('time-display', `${hrs}:${mins} • ${phase} • [TAB: MAP]`);

    const wanted = Math.max(0, Math.min(5, Number(p.wantedLevel || 0)));
    setTextIfExists('wanted-stars', '★'.repeat(wanted) + '☆'.repeat(5 - wanted));

    const dispatchEl = document.getElementById('dispatch-alert');
    if (dispatchEl) {
      if (S.pendingDispatch) {
        const secs = ((S.pendingDispatch.timer || 0) / 60).toFixed(1);
        dispatchEl.textContent = `911 WITNESS CALL IN ${secs}s — LEAVE AREA!`;
        dispatchEl.classList.remove('hidden');
      } else {
        dispatchEl.classList.add('hidden');
      }
    }

    const chuteWarnEl = document.getElementById('chute-warning');
    const altFeet = Math.round((p.y || 0) * 10);
    if (chuteWarnEl) {
      if (p.isFreefalling && !p.parachuteOpen && altFeet > 100) {
        chuteWarnEl.textContent = `⚠️ PULL CHUTE NOW! ALT ${altFeet} FT — PRESS [R]!`;
        chuteWarnEl.classList.remove('hidden');
      } else {
        chuteWarnEl.classList.add('hidden');
      }
    }

    if (p.inVehicle && !p.inVehicle.exploded) {
      const veh = p.inVehicle;
      const mph = Math.round(Math.abs(veh.speed || 0) * 65);
      const isAir = veh.type === 'plane' || veh.type === 'jet' || veh.type === 'helicopter';
      const currentN2oLv = veh.n2oLevel || veh.n2oTier || 0;

      const { level: engLv, topMph } = syncAndGetVehicleSpeedStats(veh);
      const hpColor = getHealthColorHex(veh);
      const mobileEngNum = `ENG L${engLv}`;

      if (lastSeenEngineTier !== null && engLv > lastSeenEngineTier) {
        upgradeBannerText = `ENG L${engLv} (${topMph})`;
        upgradeBannerTimer = 140;
      } else if (lastSeenN2oTier !== null && currentN2oLv > lastSeenN2oTier) {
        upgradeBannerText = `N2O T${currentN2oLv}`;
        upgradeBannerTimer = 140;
      }
      lastSeenEngineTier = engLv;
      lastSeenN2oTier = currentN2oLv;

      const vehInfoEl = document.getElementById('vehicle-info');
      if (vehInfoEl) {
        if (isAir) {
          vehInfoEl.textContent = `ALT ${Math.round((veh.y || 0) * 10)} FT [Q/E]`;
          vehInfoEl.style.display = '';
        } else {
          vehInfoEl.textContent = '';
          vehInfoEl.style.display = 'none';
        }
      }

      const mobileDashEl =
        document.getElementById('mobile-engine-warning') ||
        document.getElementById('engine-warning-light') ||
        document.getElementById('mobile-dash-panel') ||
        document.querySelector('.engine-warning, .mobile-dash-panel');

      if (isMobileLayout()) {
        if (mobileDashEl) {
          let readout = mobileDashEl.querySelector('.eng-tier-readout');
          if (!readout) {
            readout = document.createElement('span');
            readout.className = 'eng-tier-readout';
            readout.style.cssText =
              'margin-left:6px;font-family:monospace;font-size:12px;font-weight:900;white-space:nowrap;';
            mobileDashEl.appendChild(readout);
          }
          readout.textContent = mobileEngNum;
          readout.style.color = hpColor;
          mobileDashEl.style.borderColor = hpColor;
        }

        if (upgradeBannerTimer > 0) {
          upgradeBannerTimer--;
          engineBadge.textContent = upgradeBannerText;
          engineBadge.style.display = 'block';
          engineBadge.style.top = '18px';
          engineBadge.style.maxWidth = '92vw';
          engineBadge.style.borderColor = hpColor;
          engineBadge.style.color = hpColor;
          engineBadge.classList.remove('hidden');
        } else {
          engineBadge.classList.add('hidden');
          engineBadge.style.display = 'none';
        }

        drawMobileWebSpeedo(veh, mph, engLv, topMph, hpColor);
        updatePcWebPanel(p, veh, mph, engLv, topMph, hpColor);
      } else {
        mobileSpeedoCanvas.classList.add('hidden');
        syncMobileRadioButton();
        positionMobileWebDashButtons(null);
        document.querySelectorAll('.eng-tier-readout').forEach((el) => {
          el.textContent = '';
        });
        engineBadge.classList.add('hidden');
        engineBadge.style.display = 'none';
        updatePcWebPanel(p, veh, mph, engLv, topMph, hpColor);
      }
    } else {
      const vehInfoEl = document.getElementById('vehicle-info');
      if (vehInfoEl) {
        vehInfoEl.textContent = '';
        vehInfoEl.style.display = 'none';
      }

      lastSeenEngineTier = null;
      lastSeenN2oTier = null;
      upgradeBannerTimer = 0;
      engineBadge.classList.add('hidden');
      engineBadge.style.display = 'none';
      mobileSpeedoCanvas.classList.add('hidden');
      syncMobileRadioButton();
      positionMobileWebDashButtons(null);
      document.querySelectorAll('.eng-tier-readout').forEach((el) => {
        el.textContent = '';
      });
      updatePcWebPanel(p, null, 0, 0, 0, '#4ade80');
    }

    const banner = document.getElementById('prompt-banner');
    let promptText = '';
    if (!p.activeModal && !p.isFreefalling) {
      const spots = S.interactiveSpots || [];
      if (p.inVehicle) {
        for (const spot of spots) {
          if (spot.requiresVehicle && Math.hypot(p.inVehicle.x - spot.x, p.inVehicle.z - spot.z) < spot.radius) {
            promptText = `Press [R] to Enter ${spot.name}`;
            break;
          }
        }
      } else {
        for (const spot of spots) {
          if (!spot.requiresVehicle && Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius) {
            promptText = `Press [R] to Use ${spot.name}`;
            break;
          }
        }
        if (!promptText) {
          for (const v of S.vehicles || []) {
            if (!v || v.exploded) continue;
            if (Math.hypot(v.x - p.x, v.z - p.z) < 13) {
              promptText = `Press [R] to Board ${v.name}`;
              break;
            }
          }
        }
      }
    }

    if (banner) {
      if (promptText) {
        banner.textContent = promptText;
        banner.classList.remove('hidden');
        pinToastTimer = 0;
      } else if (pinToastTimer > 0 && S.pinBridgeToast) {
        pinToastTimer--;
        banner.textContent = S.pinBridgeToast;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }
    }

    throwableDash.style.display = 'none';
    weaponDashBtn.style.display = 'none';

    const showPcMiniTools = !isMobileLayout() && !p.activeModal && !worldMapOpen;
    const inVeh = Boolean(p.inVehicle && !p.inVehicle.exploded);
    const meta = getWeaponMeta(p.currentWeapon);
    const fragCount = Math.max(0, Number((p.throwables && p.throwables.grenade) || 0));
    const flashCount = Math.max(0, Number((p.throwables && p.throwables.flash) || 0));

    if (pcWebWeaponBtn) {
      pcWebWeaponBtn.style.display = showPcMiniTools && !inVeh ? 'flex' : 'none';
      pcWebWeaponBtn.textContent = meta.icon;
      pcWebWeaponBtn.style.borderColor = meta.color;
      pcWebWeaponBtn.title = `Weapon: ${meta.code} (1-5)`;
    }
    if (pcWebFragBtn) {
      pcWebFragBtn.style.display = showPcMiniTools ? 'flex' : 'none';
      if (inVeh) {
        const radioOff = isRadioOff();
        pcWebFragBtn.textContent = radioOff ? 'OFF' : '📻';
        pcWebFragBtn.style.fontSize = radioOff ? '8px' : '10px';
        pcWebFragBtn.style.opacity = radioOff ? '0.45' : '1';
        pcWebFragBtn.style.filter = radioOff ? 'grayscale(1)' : 'none';
        pcWebFragBtn.style.borderColor = radioOff
          ? 'rgba(148,163,184,0.65)'
          : 'rgba(56,189,248,0.85)';
        pcWebFragBtn.style.boxShadow = radioOff ? 'none' : '0 0 8px rgba(56,189,248,0.65)';
        pcWebFragBtn.title = radioOff ? 'Radio OFF — Click / V to tune' : 'Radio ON — Click / V to cycle';
      } else {
        pcWebFragBtn.textContent = '💣';
        pcWebFragBtn.style.fontSize = '10px';
        pcWebFragBtn.style.filter = 'none';
        pcWebFragBtn.style.opacity = fragCount > 0 ? '1' : '0.45';
        pcWebFragBtn.style.borderColor = 'rgba(248,113,113,0.85)';
        pcWebFragBtn.style.boxShadow =
          p.currentThrowable === 'grenade' ? '0 0 8px rgba(248,113,113,0.75)' : 'none';
        pcWebFragBtn.title = `Frag (${fragCount}) — G`;
      }
    }
    if (pcWebFlashBtn) {
      pcWebFlashBtn.style.display = showPcMiniTools && !inVeh ? 'flex' : 'none';
      pcWebFlashBtn.style.opacity = flashCount > 0 ? '1' : '0.45';
      pcWebFlashBtn.style.boxShadow =
        p.currentThrowable === 'flash' ? '0 0 8px rgba(250,204,21,0.75)' : 'none';
      pcWebFlashBtn.title = `Flash (${flashCount}) — G`;
    }

    if (GTA7.pinBridge) {
      renderPinHud(GTA7.pinBridge.getHudSnapshot());
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    try {
      const now = performance.now();
      const dtSeconds = Math.min(0.1, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      GTA7.State.camera = camera;
      updateAtmosphere(dtSeconds);
      updatePinBridge(dtSeconds);
      updateUnmannedAircraft();
      updatePlayerAndCamera();
      updateBurningVehicles();
      if (typeof GTA7.updateStreetLife === 'function') {
        GTA7.updateStreetLife();
      }
      updatePedestrianLifecycle(dtSeconds);
      updateAmbulances(dtSeconds);
      if (typeof GTA7.updateFourYearsLater === 'function') {
        GTA7.updateFourYearsLater();
      }
    } catch (err) {
      console.error('GTA7 sim frame error:', err);
    }

    try {
      renderer.render(scene, camera);
    } catch (err) {
      console.error('GTA7 render error:', err);
    }

    try {
      updateHUD();
      drawRadar();
      if (worldMapOpen) drawFullWorldMap();
    } catch (err) {
      console.error('GTA7 HUD/map error:', err);
    }
  }

  try {
    if (typeof GTA7.initWorld === 'function') {
      GTA7.initWorld(scene);
    }
  } catch (err) {
    console.error('GTA7 initWorld error:', err);
  }

  const initPlayer = GTA7.State && GTA7.State.player;
  if (initPlayer && !GTA7.State._seededThrowables) {
    GTA7.State._seededThrowables = true;
    initPlayer.throwables = initPlayer.throwables || {};
    if (typeof initPlayer.throwables.grenade !== 'number') {
      initPlayer.throwables.grenade = 3;
    }
  }

  animate();
})();
