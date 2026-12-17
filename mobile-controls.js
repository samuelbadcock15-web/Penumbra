window.GTA7 = window.GTA7 || {};

(function () {
  function initMobileControls() {
    if (document.getElementById('gta7-mobile-controls')) return;

    // 1. Inject responsive mobile HUD styles (hidden on desktop PC)
    const style = document.createElement('style');
    style.id = 'gta7-mobile-styles';
    style.textContent = `
      #gta7-mobile-controls {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 35;
        font-family: 'Segoe UI', system-ui, sans-serif;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        display: none;
      }

      @media (pointer: coarse) and (max-width: 900px) {
        #gta7-mobile-controls {
          display: block;
        }
        #controls-hint {
          display: none !important;
        }
        #radar-canvas {
          width: 112px !important;
          height: 112px !important;
          bottom: auto !important;
          top: 12px !important;
          left: 12px !important;
        }
        .hud-top-left {
          left: 132px !important;
          top: 12px !important;
        }
        #district-name { font-size: 14px !important; }
        #money-display { font-size: 18px !important; }
        #wanted-stars { font-size: 16px !important; }
        .hud-top-right {
          top: 12px !important;
          right: 12px !important;
          gap: 4px !important;
        }
        #health-bar-wrap, #armor-bar-wrap {
          width: 145px !important;
          padding: 4px 8px !important;
        }
        .bar-bg { width: 85px !important; height: 8px !important; }
        #weapon-info, #throwable-info, #vehicle-info {
          font-size: 10px !important;
          padding: 4px 8px !important;
        }
        #story-tab-btn {
          top: auto !important;
          bottom: 12px !important;
          left: 50% !important;
          font-size: 10px !important;
          padding: 6px 12px !important;
        }
        #radio-hud-badge {
          bottom: 48px !important;
          left: 50% !important;
          right: auto !important;
          transform: translateX(-50%) !important;
          font-size: 10px !important;
          white-space: nowrap;
        }
      }

      /* Hybrid D-Pad + Joystick Webbing on the Right */
      #mob-joy-zone {
        position: fixed;
        bottom: 16px;
        right: 16px;
        width: 188px;
        height: 188px;
        border-radius: 50%;
        background:
          radial-gradient(circle at center, rgba(14, 165, 233, 0.22) 0%, rgba(15, 23, 42, 0.55) 68%, rgba(2, 6, 23, 0.72) 100%);
        border: 2px solid rgba(56, 189, 248, 0.55);
        box-shadow: 0 0 26px rgba(14, 165, 233, 0.28), inset 0 0 22px rgba(56, 189, 248, 0.18);
        backdrop-filter: blur(6px);
        pointer-events: auto;
        touch-action: none;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* Webbing SVG sitting behind arrows and knob */
      #mob-joy-web {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        opacity: 0.75;
      }

      /* Large Cardinal Arrow Pads */
      .mob-arrow {
        position: absolute;
        width: 56px;
        height: 56px;
        border-radius: 14px;
        background: rgba(15, 23, 42, 0.78);
        border: 2px solid rgba(125, 211, 252, 0.65);
        color: #e0f2fe;
        font-size: 24px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
        transition: transform 0.08s ease, background 0.08s ease, box-shadow 0.08s ease, color 0.08s ease;
      }

      .mob-arrow.active {
        background: linear-gradient(135deg, #38bdf8, #0284c7);
        border-color: #ffffff;
        color: #020617;
        transform: scale(0.92);
        box-shadow: 0 0 18px rgba(56, 189, 248, 0.9);
      }

      #mob-arrow-up    { top: 6px;    left: 50%; margin-left: -28px; }
      #mob-arrow-down  { bottom: 6px; left: 50%; margin-left: -28px; }
      #mob-arrow-left  { left: 6px;   top: 50%;  margin-top: -28px; }
      #mob-arrow-right { right: 6px;  top: 50%;  margin-top: -28px; }

      /* Center Joystick Knob inside the Webbing */
      #mob-joy-knob {
        position: relative;
        z-index: 2;
        width: 58px;
        height: 58px;
        border-radius: 50%;
        background: radial-gradient(circle at 30% 30%, #7dd3fc, #0284c7 65%, #0c4a6e);
        border: 2px solid #e0f2fe;
        box-shadow: 0 0 20px rgba(56, 189, 248, 0.75);
        transform: translate(0px, 0px);
        transition: transform 0.04s linear;
        pointer-events: none;
      }

      /* Action Cluster on the Left */
      #mob-action-cluster {
        position: fixed;
        bottom: 22px;
        left: 20px;
        width: 215px;
        height: 195px;
        pointer-events: none;
      }

      .mob-btn {
        position: absolute;
        pointer-events: auto;
        touch-action: none;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.35);
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        font-weight: 900;
        font-size: 11px;
        letter-spacing: 0.5px;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        backdrop-filter: blur(6px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
        transition: transform 0.08s ease, background 0.08s ease;
      }

      .mob-btn.active,
      .mob-btn:active {
        transform: scale(0.9);
        filter: brightness(1.3);
      }

      #mob-btn-fire {
        left: 4px;
        bottom: 58px;
        width: 68px;
        height: 68px;
        background: rgba(225, 29, 72, 0.85);
        border-color: #fda4af;
        font-size: 12px;
      }

      #mob-btn-interact {
        left: 84px;
        bottom: 108px;
        width: 58px;
        height: 58px;
        background: rgba(234, 179, 8, 0.85);
        border-color: #fef08a;
        color: #090d16;
      }

      #mob-btn-jump {
        left: 82px;
        bottom: 34px;
        width: 54px;
        height: 54px;
        background: rgba(16, 185, 129, 0.82);
        border-color: #6ee7b7;
      }

      #mob-btn-grenade {
        left: 146px;
        bottom: 76px;
        width: 48px;
        height: 48px;
        background: rgba(249, 115, 22, 0.85);
        border-color: #fdba74;
        font-size: 10px;
      }

      #mob-btn-punch {
        left: 144px;
        bottom: 14px;
        width: 44px;
        height: 44px;
        background: rgba(139, 92, 246, 0.82);
        border-color: #c4b5fd;
        font-size: 9px;
      }

      #mob-btn-kick {
        left: 16px;
        bottom: 2px;
        width: 44px;
        height: 44px;
        background: rgba(168, 85, 247, 0.82);
        border-color: #d8b4fe;
        font-size: 9px;
      }

      #mob-btn-alt-up {
        left: 144px;
        bottom: 136px;
        width: 46px;
        height: 46px;
        background: rgba(2, 132, 199, 0.88);
        border-color: #7dd3fc;
        font-size: 10px;
        display: none;
      }

      #mob-btn-alt-down {
        left: 82px;
        bottom: 174px;
        width: 46px;
        height: 46px;
        background: rgba(2, 132, 199, 0.88);
        border-color: #7dd3fc;
        font-size: 10px;
        display: none;
      }

      /* Top-Center Mini Utility Bar */
      #mob-utility-bar {
        position: fixed;
        top: 12px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 6px;
        pointer-events: auto;
      }

      .mob-pill {
        border: 1px solid rgba(56, 189, 248, 0.55);
        background: rgba(9, 15, 34, 0.82);
        color: #e2e8f0;
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.5px;
        touch-action: manipulation;
      }

      #mob-btn-radio, #mob-btn-horn { display: none; }
    `;
    document.head.appendChild(style);

    // 2. Build Mobile Controls DOM
    const root = document.createElement('div');
    root.id = 'gta7-mobile-controls';
    root.innerHTML = `
      <div id="mob-utility-bar">
        <button class="mob-pill" id="mob-btn-map">🗺️ MAP</button>
        <button class="mob-pill" id="mob-btn-weapon">🔫 WPN</button>
        <button class="mob-pill" id="mob-btn-throwtype">💣 TYPE</button>
        <button class="mob-pill" id="mob-btn-radio">📻 RADIO</button>
        <button class="mob-pill" id="mob-btn-horn">📣 HORN</button>
        <button class="mob-pill" id="mob-btn-mute">🔊</button>
      </div>

      <div id="mob-joy-zone">
        <svg id="mob-joy-web" viewBox="0 0 188 188">
          <circle cx="94" cy="94" r="64" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.55"/>
          <circle cx="94" cy="94" r="40" fill="none" stroke="#7dd3fc" stroke-width="1.2" opacity="0.45"/>
          <line x1="94" y1="22" x2="94" y2="166" stroke="#38bdf8" stroke-width="2" opacity="0.55"/>
          <line x1="22" y1="94" x2="166" y2="94" stroke="#38bdf8" stroke-width="2" opacity="0.55"/>
          <line x1="42" y1="42" x2="146" y2="146" stroke="#38bdf8" stroke-width="1.5" opacity="0.38"/>
          <line x1="146" y1="42" x2="42" y2="146" stroke="#38bdf8" stroke-width="1.5" opacity="0.38"/>
          <line id="mob-web-tether" x1="94" y1="94" x2="94" y2="94" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" opacity="0.85"/>
        </svg>
        <div class="mob-arrow" id="mob-arrow-up">▲</div>
        <div class="mob-arrow" id="mob-arrow-down">▼</div>
        <div class="mob-arrow" id="mob-arrow-left">◄</div>
        <div class="mob-arrow" id="mob-arrow-right">►</div>
        <div id="mob-joy-knob"></div>
      </div>

      <div id="mob-action-cluster">
        <button class="mob-btn" id="mob-btn-fire">FIRE</button>
        <button class="mob-btn" id="mob-btn-interact">USE /<br/>CAR</button>
        <button class="mob-btn" id="mob-btn-jump">JUMP</button>
        <button class="mob-btn" id="mob-btn-grenade">NADE</button>
        <button class="mob-btn" id="mob-btn-punch">Q</button>
        <button class="mob-btn" id="mob-btn-kick">E</button>
        <button class="mob-btn" id="mob-btn-alt-up">UP</button>
        <button class="mob-btn" id="mob-btn-alt-down">DN</button>
      </div>
    `;
    document.body.appendChild(root);

    const S = GTA7.State;
    if (!S) return;

    // 3. Hybrid Arrow D-Pad + Joystick Webbing -> drives GTA7.State.keys w/a/s/d
    const joyZone = document.getElementById('mob-joy-zone');
    const joyKnob = document.getElementById('mob-joy-knob');
    const webTether = document.getElementById('mob-web-tether');
    const arrowUp = document.getElementById('mob-arrow-up');
    const arrowDown = document.getElementById('mob-arrow-down');
    const arrowLeft = document.getElementById('mob-arrow-left');
    const arrowRight = document.getElementById('mob-arrow-right');

    let joyTouchId = null;
    const maxRadius = 60;

    function applyDir(up, down, left, right) {
      S.keys['w'] = up;
      S.keys['s'] = down;
      S.keys['a'] = left;
      S.keys['d'] = right;
      arrowUp.classList.toggle('active', up);
      arrowDown.classList.toggle('active', down);
      arrowLeft.classList.toggle('active', left);
      arrowRight.classList.toggle('active', right);
    }

    function resetJoystick() {
      joyTouchId = null;
      joyKnob.style.transform = 'translate(0px, 0px)';
      webTether.setAttribute('x2', '94');
      webTether.setAttribute('y2', '94');
      applyDir(false, false, false, false);
    }

    function updateJoystick(clientX, clientY) {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      webTether.setAttribute('x2', String(94 + dx));
      webTether.setAttribute('y2', String(94 + dy));

      const threshold = 14;
      applyDir(
        dy < -threshold,
        dy > threshold,
        dx < -threshold,
        dx > threshold
      );
    }

    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (joyTouchId === null) {
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        updateJoystick(t.clientX, t.clientY);
      }
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          updateJoystick(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    joyZone.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) resetJoystick();
      }
    });
    joyZone.addEventListener('touchcancel', resetJoystick);

    // 4. Touch Camera Look (drag anywhere on open canvas)
    let lookTouchId = null;
    let lastLookX = 0;
    let lastLookY = 0;
    const canvasWrap = document.getElementById('canvas-container');
    if (canvasWrap) {
      canvasWrap.addEventListener('touchstart', (e) => {
        if (e.target.closest('#gta7-mobile-controls')) return;
        const t = e.changedTouches[0];
        lookTouchId = t.identifier;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
      }, { passive: true });

      canvasWrap.addEventListener('touchmove', (e) => {
        if (lookTouchId === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier === lookTouchId) {
            const dx = t.clientX - lastLookX;
            const dy = t.clientY - lastLookY;
            lastLookX = t.clientX;
            lastLookY = t.clientY;
            S.mouse.lookOffset -= dx * 0.008;
            S.mouse.pitch = Math.max(0.12, Math.min(1.1, S.mouse.pitch + dy * 0.005));
            break;
          }
        }
      }, { passive: true });

      const endLook = () => {
        lookTouchId = null;
        S.mouse.lookOffset = 0;
      };
      canvasWrap.addEventListener('touchend', endLook, { passive: true });
      canvasWrap.addEventListener('touchcancel', endLook, { passive: true });
    }

    // 5. Hold-to-repeat / Tap button bindings
    const bindHoldKey = (id, keyName) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const down = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        S.keys[keyName] = true;
      };
      const up = (e) => {
        e.preventDefault();
        btn.classList.remove('active');
        S.keys[keyName] = false;
      };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
      btn.addEventListener('mousedown', down);
      btn.addEventListener('mouseup', up);
      btn.addEventListener('mouseleave', up);
    };

    const bindTap = (id, handler) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const trigger = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        handler();
        setTimeout(() => btn.classList.remove('active'), 110);
      };
      btn.addEventListener('touchstart', trigger, { passive: false });
      btn.addEventListener('mousedown', trigger);
    };

    // Action Buttons
    let fireInterval = null;
    const fireBtn = document.getElementById('mob-btn-fire');
    const startFire = (e) => {
      e.preventDefault();
      fireBtn.classList.add('active');
      if (typeof GTA7.firePlayerWeapon === 'function') GTA7.firePlayerWeapon(null);
      if (!fireInterval) {
        fireInterval = setInterval(() => {
          if (typeof GTA7.firePlayerWeapon === 'function') GTA7.firePlayerWeapon(null);
        }, 120);
      }
    };
    const stopFire = () => {
      fireBtn.classList.remove('active');
      if (fireInterval) {
        clearInterval(fireInterval);
        fireInterval = null;
      }
    };
    fireBtn.addEventListener('touchstart', startFire, { passive: false });
    fireBtn.addEventListener('touchend', stopFire);
    fireBtn.addEventListener('touchcancel', stopFire);
    fireBtn.addEventListener('mousedown', startFire);
    fireBtn.addEventListener('mouseup', stopFire);
    fireBtn.addEventListener('mouseleave', stopFire);

    bindTap('mob-btn-interact', () => {
      if (typeof GTA7.handleInteract === 'function') GTA7.handleInteract();
    });
    bindHoldKey('mob-btn-jump', ' ');
    bindTap('mob-btn-grenade', () => {
      if (typeof GTA7.throwGrenade === 'function') GTA7.throwGrenade();
    });
    bindTap('mob-btn-punch', () => {
      if (typeof GTA7.triggerMelee === 'function') GTA7.triggerMelee('punch');
    });
    bindTap('mob-btn-kick', () => {
      if (typeof GTA7.triggerMelee === 'function') GTA7.triggerMelee('kick');
    });

    // Aircraft altitude buttons
    bindHoldKey('mob-btn-alt-up', 'q');
    bindHoldKey('mob-btn-alt-down', 'e');

    // Utility Bar
    bindTap('mob-btn-map', () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    });
    bindTap('mob-btn-weapon', () => {
      const p = S.player;
      const list = p.weapons || ['fists'];
      const next = (list.indexOf(p.currentWeapon) + 1) % list.length;
      p.currentWeapon = list[next];
    });
    bindTap('mob-btn-throwtype', () => {
      const types = ['frag', 'flash', 'smoke'];
      const p = S.player;
      const next = (types.indexOf(p.currentThrowable) + 1) % types.length;
      p.currentThrowable = types[next];
    });
    bindTap('mob-btn-radio', () => {
      if (GTA7.Audio && typeof GTA7.Audio.cycleRadioStation === 'function') {
        GTA7.Audio.cycleRadioStation();
      }
    });
    bindTap('mob-btn-horn', () => {
      if (GTA7.Audio && typeof GTA7.Audio.playHorn === 'function') {
        GTA7.Audio.playHorn();
      }
    });
    bindTap('mob-btn-mute', () => {
      if (GTA7.Audio && typeof GTA7.Audio.toggleMute === 'function') {
        GTA7.Audio.toggleMute();
        const mb = document.getElementById('mob-btn-mute');
        if (mb) mb.textContent = GTA7.Audio.muted ? '🔇' : '🔊';
      }
    });

    // 6. Dynamic Context Labels (On-Foot vs Driving vs Flying vs Freefall)
    const interactBtn = document.getElementById('mob-btn-interact');
    const jumpBtn = document.getElementById('mob-btn-jump');
    const altUpBtn = document.getElementById('mob-btn-alt-up');
    const altDnBtn = document.getElementById('mob-btn-alt-down');
    const radioBtn = document.getElementById('mob-btn-radio');
    const hornBtn = document.getElementById('mob-btn-horn');

    setInterval(() => {
      const p = S.player;
      if (!p) return;

      root.classList.toggle('hidden', Boolean(p.activeModal));

      if (p.inVehicle) {
        const isAir = ['plane', 'jet', 'helicopter'].includes(p.inVehicle.type);
        interactBtn.innerHTML = 'EXIT<br/>CAR';
        jumpBtn.textContent = isAir ? 'TRIM' : 'BRAKE';
        altUpBtn.style.display = isAir ? 'flex' : 'none';
        altDnBtn.style.display = isAir ? 'flex' : 'none';
        radioBtn.style.display = 'inline-block';
        hornBtn.style.display = 'inline-block';
      } else if (p.isFreefalling) {
        interactBtn.innerHTML = p.parachuteOpen ? 'GLIDE' : 'PULL<br/>CHUTE';
        jumpBtn.textContent = 'DROP';
        altUpBtn.style.display = 'none';
        altDnBtn.style.display = 'none';
        radioBtn.style.display = 'none';
        hornBtn.style.display = 'none';
      } else {
        interactBtn.innerHTML = 'USE /<br/>CAR';
        jumpBtn.textContent = 'JUMP';
        altUpBtn.style.display = 'none';
        altDnBtn.style.display = 'none';
        radioBtn.style.display = 'none';
        hornBtn.style.display = 'none';
      }
    }, 120);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileControls);
  } else {
    initMobileControls();
  }
})();
