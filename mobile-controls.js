window.GTA7 = window.GTA7 || {};

(function () {
  const MobileControls = {
    initialized: false,
    rootEl: null,
    stickZone: null,
    stickKnob: null,
    stickTouchId: null,
    stickCenter: { x: 0, y: 0 },
    maxStickRadius: 44,
    lookTouchId: null,
    lastLookPos: { x: 0, y: 0 },
    heldKeys: new Set(),

    setVirtualKey(key, pressed) {
      const S = GTA7.State;
      if (!S || !S.keys) return;
      const k = key.toLowerCase();
      S.keys[k] = Boolean(pressed);
      if (pressed) {
        this.heldKeys.add(k);
      } else {
        this.heldKeys.delete(k);
      }
    },

    clearStickKeys() {
      ['w', 'a', 's', 'd'].forEach((k) => this.setVirtualKey(k, false));
    },

    updateStickFromDelta(dx, dy) {
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, this.maxStickRadius);
      const angle = Math.atan2(dy, dx);

      const knobX = Math.cos(angle) * clampedDist;
      const knobY = Math.sin(angle) * clampedDist;

      if (this.stickKnob) {
        this.stickKnob.style.transform = `translate(${knobX}px, ${knobY}px)`;
      }

      const deadzone = 12;
      if (dist < deadzone) {
        this.clearStickKeys();
        return;
      }

      const normX = knobX / this.maxStickRadius;
      const normY = knobY / this.maxStickRadius;

      // Forward / Backward (W / S)
      this.setVirtualKey('w', normY < -0.28);
      this.setVirtualKey('s', normY > 0.28);

      // Left / Right (A / D)
      this.setVirtualKey('a', normX < -0.32);
      this.setVirtualKey('d', normX > 0.32);
    },

    resetStick() {
      this.stickTouchId = null;
      this.clearStickKeys();
      if (this.stickKnob) {
        this.stickKnob.style.transform = 'translate(0px, 0px)';
      }
    },

    bindHoldButton(btn, keyName) {
      const press = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (GTA7.Audio && typeof GTA7.Audio.init === 'function') GTA7.Audio.init();
        btn.classList.add('active');
        this.setVirtualKey(keyName, true);
      };
      const release = (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.remove('active');
        this.setVirtualKey(keyName, false);
      };

      btn.addEventListener('touchstart', press, { passive: false });
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
      btn.addEventListener('mouseleave', release);
    },

    bindTapAction(btn, handler) {
      const trigger = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (GTA7.Audio && typeof GTA7.Audio.init === 'function') GTA7.Audio.init();
        btn.classList.add('active');
        setTimeout(() => btn.classList.remove('active'), 130);
        handler();
      };
      btn.addEventListener('touchstart', trigger, { passive: false });
      btn.addEventListener('click', trigger);
    },

    init() {
      if (this.initialized) return;
      this.initialized = true;

      const style = document.createElement('style');
      style.textContent = `
        #mobile-controls {
          position: fixed;
          inset: 0;
          z-index: 28;
          pointer-events: none;
          display: none;
          font-family: 'Segoe UI', system-ui, sans-serif;
        }
        @media (hover: none) and (pointer: coarse), (max-width: 900px) {
          #mobile-controls.mc-enabled {
            display: block;
          }
          #controls-hint {
            display: none !important;
          }
          #radar-canvas {
            width: 124px !important;
            height: 124px !important;
            bottom: 168px !important;
            left: 16px !important;
          }
          #story-tab-btn {
            top: 12px !important;
            left: 50% !important;
            padding: 6px 12px !important;
            font-size: 11px !important;
          }
        }

        .mc-stick-zone {
          position: fixed;
          bottom: 24px;
          left: 24px;
          width: 128px;
          height: 128px;
          border-radius: 50%;
          background: rgba(9, 15, 34, 0.58);
          border: 2px solid rgba(56, 189, 248, 0.5);
          backdrop-filter: blur(8px);
          pointer-events: auto;
          touch-action: none;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
        }
        .mc-stick-knob {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          background: radial-gradient(circle at 30% 30%, #38bdf8, #0284c7);
          border: 2px solid #e0f2fe;
          box-shadow: 0 4px 14px rgba(56, 189, 248, 0.55);
          transform: translate(0px, 0px);
          transition: transform 0.04s linear;
          pointer-events: none;
        }

        .mc-right-cluster {
          position: fixed;
          bottom: 22px;
          right: 18px;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 10px;
          pointer-events: auto;
        }
        .mc-row {
          display: flex;
          gap: 9px;
          align-items: center;
        }
        .mc-btn {
          min-width: 54px;
          height: 48px;
          padding: 0 11px;
          border-radius: 12px;
          border: 1.5px solid rgba(255, 255, 255, 0.22);
          background: rgba(11, 18, 32, 0.78);
          backdrop-filter: blur(8px);
          color: #f8fafc;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.5px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          touch-action: none;
          user-select: none;
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
        }
        .mc-btn.active {
          transform: scale(0.94);
          background: rgba(56, 189, 248, 0.35);
          border-color: #38bdf8;
        }
        .mc-btn.fire {
          width: 68px;
          height: 68px;
          border-radius: 50%;
          background: linear-gradient(135deg, #f43f5e, #e11d48);
          border-color: #fda4af;
          font-size: 12px;
        }
        .mc-btn.interact {
          background: linear-gradient(135deg, #ff2a85, #be185d);
          border-color: #fbcfe8;
        }
        .mc-btn.alt {
          min-width: 44px;
          height: 40px;
          font-size: 10.5px;
          color: #38bdf8;
          border-color: rgba(56, 189, 248, 0.45);
        }

        .mc-top-strip {
          position: fixed;
          bottom: 162px;
          right: 18px;
          display: flex;
          gap: 7px;
          pointer-events: auto;
        }
        .mc-mini {
          height: 34px;
          padding: 0 9px;
          border-radius: 8px;
          border: 1px solid rgba(250, 204, 21, 0.4);
          background: rgba(9, 15, 34, 0.78);
          color: #facc15;
          font-size: 10.5px;
          font-weight: 800;
          touch-action: none;
        }
        .mc-mini.active {
          background: rgba(250, 204, 21, 0.25);
        }
      `;
      document.head.appendChild(style);

      const root = document.createElement('div');
      root.id = 'mobile-controls';
      root.className = 'mc-enabled';
      root.innerHTML = `
        <div class="mc-stick-zone" id="mc-stick-zone" aria-label="Move Joystick">
          <div class="mc-stick-knob" id="mc-stick-knob"></div>
        </div>

        <div class="mc-top-strip">
          <button class="mc-mini" id="mc-btn-weap">1-4 WPN</button>
          <button class="mc-mini" id="mc-btn-thrw">5 GRN</button>
          <button class="mc-mini" id="mc-btn-radio">V RAD</button>
          <button class="mc-mini" id="mc-btn-horn">H HRN</button>
          <button class="mc-mini" id="mc-btn-mute">M MUT</button>
          <button class="mc-mini" id="mc-btn-map">MAP</button>
        </div>

        <div class="mc-right-cluster">
          <div class="mc-row" id="mc-air-row" style="display:none;">
            <button class="mc-btn alt" id="mc-btn-alt-up">Q ALT+</button>
            <button class="mc-btn alt" id="mc-btn-alt-dn">E ALT-</button>
          </div>
          <div class="mc-row">
            <button class="mc-btn" id="mc-btn-punch">Q PUNCH</button>
            <button class="mc-btn" id="mc-btn-kick">E KICK</button>
            <button class="mc-btn" id="mc-btn-grenade">G THROW</button>
            <button class="mc-btn" id="mc-btn-jump">SPACE</button>
          </div>
          <div class="mc-row">
            <button class="mc-btn interact" id="mc-btn-interact">R ACT</button>
            <button class="mc-btn fire" id="mc-btn-fire">FIRE</button>
          </div>
        </div>
      `;
      document.body.appendChild(root);
      this.rootEl = root;
      this.stickZone = document.getElementById('mc-stick-zone');
      this.stickKnob = document.getElementById('mc-stick-knob');

      // Left virtual thumbstick
      this.stickZone.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (GTA7.Audio && typeof GTA7.Audio.init === 'function') GTA7.Audio.init();
          const touch = e.changedTouches[0];
          this.stickTouchId = touch.identifier;
          const rect = this.stickZone.getBoundingClientRect();
          this.stickCenter = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2
          };
          this.updateStickFromDelta(touch.clientX - this.stickCenter.x, touch.clientY - this.stickCenter.y);
        },
        { passive: false }
      );

      window.addEventListener(
        'touchmove',
        (e) => {
          if (this.stickTouchId === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === this.stickTouchId) {
              e.preventDefault();
              this.updateStickFromDelta(t.clientX - this.stickCenter.x, t.clientY - this.stickCenter.y);
              break;
            }
          }
        },
        { passive: false }
      );

      const endStickTouch = (e) => {
        if (this.stickTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.stickTouchId) {
            this.resetStick();
            break;
          }
        }
      };
      window.addEventListener('touchend', endStickTouch, { passive: false });
      window.addEventListener('touchcancel', endStickTouch, { passive: false });

      // Right-side / background touch drag for camera look & aim NDC
      window.addEventListener(
        'touchstart',
        (e) => {
          if (e.target.closest('#mobile-controls') || e.target.closest('button') || e.target.closest('.modal-card') || e.target.closest('#world-map-overlay')) {
            return;
          }
          const t = e.changedTouches[0];
          const S = GTA7.State;
          if (S && S.mouse) {
            S.mouse.isDown = true;
            S.mouse.ndcX = (t.clientX / window.innerWidth) * 2 - 1;
            S.mouse.ndcY = -(t.clientY / window.innerHeight) * 2 + 1;
            S.mouse.hasMoved = true;
          }
          if (this.lookTouchId === null && t.identifier !== this.stickTouchId) {
            this.lookTouchId = t.identifier;
            this.lastLookPos = { x: t.clientX, y: t.clientY };
          }
        },
        { passive: true }
      );

      window.addEventListener(
        'touchmove',
        (e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            const S = GTA7.State;
            if (t.identifier === this.lookTouchId && S && S.mouse) {
              const dx = t.clientX - this.lastLookPos.x;
              const dy = t.clientY - this.lastLookPos.y;
              this.lastLookPos = { x: t.clientX, y: t.clientY };
              S.mouse.lookOffset -= dx * 0.007;
              S.mouse.pitch = Math.max(0.12, Math.min(1.1, S.mouse.pitch + dy * 0.005));
              S.mouse.ndcX = (t.clientX / window.innerWidth) * 2 - 1;
              S.mouse.ndcY = -(t.clientY / window.innerHeight) * 2 + 1;
              S.mouse.hasMoved = true;
            }
          }
        },
        { passive: true }
      );

      const endLookTouch = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.lookTouchId) {
            this.lookTouchId = null;
            const S = GTA7.State;
            if (S && S.mouse) {
              S.mouse.isDown = false;
              S.mouse.lookOffset = 0;
            }
          }
        }
      };
      window.addEventListener('touchend', endLookTouch, { passive: true });
      window.addEventListener('touchcancel', endLookTouch, { passive: true });

      // Action & Hold Buttons
      this.bindHoldButton(document.getElementById('mc-btn-jump'), ' ');
      this.bindHoldButton(document.getElementById('mc-btn-alt-up'), 'q');
      this.bindHoldButton(document.getElementById('mc-btn-alt-dn'), 'e');

      this.bindTapAction(document.getElementById('mc-btn-interact'), () => {
        if (typeof GTA7.handleInteract === 'function') GTA7.handleInteract();
      });

      this.bindTapAction(document.getElementById('mc-btn-fire'), () => {
        const S = GTA7.State;
        const m = S && S.mouse;
        const aim = m && m.hasMoved ? { ndcX: m.ndcX, ndcY: m.ndcY } : null;
        if (typeof GTA7.firePlayerWeapon === 'function') GTA7.firePlayerWeapon(aim);
      });

      this.bindTapAction(document.getElementById('mc-btn-punch'), () => {
        if (typeof GTA7.triggerMelee === 'function') GTA7.triggerMelee('punch');
      });

      this.bindTapAction(document.getElementById('mc-btn-kick'), () => {
        if (typeof GTA7.triggerMelee === 'function') GTA7.triggerMelee('kick');
      });

      this.bindTapAction(document.getElementById('mc-btn-grenade'), () => {
        if (typeof GTA7.throwGrenade === 'function') GTA7.throwGrenade();
      });

      // Cycle owned weapons (1-4)
      this.bindTapAction(document.getElementById('mc-btn-weap'), () => {
        const p = GTA7.State && GTA7.State.player;
        if (!p || !Array.isArray(p.weapons) || p.weapons.length === 0) return;
        const idx = p.weapons.indexOf(p.currentWeapon);
        p.currentWeapon = p.weapons[(idx + 1) % p.weapons.length];
      });

      // Cycle throwables (5)
      this.bindTapAction(document.getElementById('mc-btn-thrw'), () => {
        const p = GTA7.State && GTA7.State.player;
        if (!p) return;
        const types = ['frag', 'flash', 'smoke'];
        p.currentThrowable = types[(types.indexOf(p.currentThrowable) + 1) % types.length];
      });

      // Radio, Horn, Mute, Map
      this.bindTapAction(document.getElementById('mc-btn-radio'), () => {
        const p = GTA7.State && GTA7.State.player;
        if (p && p.inVehicle && GTA7.Audio && typeof GTA7.Audio.cycleRadioStation === 'function') {
          GTA7.Audio.cycleRadioStation();
        }
      });

      this.bindTapAction(document.getElementById('mc-btn-horn'), () => {
        const p = GTA7.State && GTA7.State.player;
        if (p && p.inVehicle && GTA7.Audio && typeof GTA7.Audio.playHorn === 'function') {
          GTA7.Audio.playHorn();
        }
      });

      this.bindTapAction(document.getElementById('mc-btn-mute'), () => {
        if (GTA7.Audio && typeof GTA7.Audio.toggleMute === 'function') {
          GTA7.Audio.toggleMute();
        }
      });

      this.bindTapAction(document.getElementById('mc-btn-map'), () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      });

      // Toggle Q/E between Melee (on foot) and Altitude Up/Down (in aircraft)
      setInterval(() => {
        const p = GTA7.State && GTA7.State.player;
        const airRow = document.getElementById('mc-air-row');
        const punchBtn = document.getElementById('mc-btn-punch');
        const kickBtn = document.getElementById('mc-btn-kick');
        const isAir =
          p &&
          p.inVehicle &&
          ['plane', 'jet', 'helicopter'].includes(p.inVehicle.type);

        if (airRow) airRow.style.display = isAir ? 'flex' : 'none';
        if (punchBtn) punchBtn.style.display = isAir ? 'none' : 'inline-flex';
        if (kickBtn) kickBtn.style.display = isAir ? 'none' : 'inline-flex';
      }, 150);
    }
  };

  GTA7.MobileControls = MobileControls;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => MobileControls.init());
  } else {
    MobileControls.init();
  }
})();
