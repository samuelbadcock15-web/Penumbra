window.GTA7 = window.GTA7 || {};

(function () {
  function ensureMobileControlsDom() {
    if (document.querySelector('.controls-layer')) return;

    const layer = document.createElement('div');
    layer.className = 'controls-layer';
    layer.innerHTML = `
      <div class="dpad-crosshair" aria-label="Crosshair Movement and Turning Pad">
        <button type="button" class="dpad-btn dpad-up" id="btnUp">▲<small>Fwd</small></button>
        <button type="button" class="dpad-btn dpad-left" id="btnLeft">◀<small>Turn</small></button>
        <div class="dpad-center">WALK</div>
        <button type="button" class="dpad-btn dpad-right" id="btnRight">▶<small>Turn</small></button>
        <button type="button" class="dpad-btn dpad-down" id="btnDown">▼<small>Back</small></button>
      </div>

      <div class="right-touch-cluster">
        <div class="look-pad" id="lookPad">
          <div class="look-pad-ring">
            <div class="look-pad-knob" id="lookKnob"></div>
          </div>
          <span class="look-pad-label">LOOK PAD</span>
        </div>
      </div>
    `;

    document.body.appendChild(layer);
  }

  function bindHold(id, key) {
    const el = document.getElementById(id);
    if (!el) return;

    const on = (e) => {
      e.preventDefault();
      if (GTA7.Audio && typeof GTA7.Audio.init === 'function') {
        GTA7.Audio.init();
      }
      if (GTA7.State && GTA7.State.keys) {
        GTA7.State.keys[key] = true;
      }
      el.classList.add('pressed');
    };

    const off = (e) => {
      e.preventDefault();
      if (GTA7.State && GTA7.State.keys) {
        GTA7.State.keys[key] = false;
      }
      el.classList.remove('pressed');
    };

    el.addEventListener('touchstart', on, { passive: false });
    el.addEventListener('touchend', off, { passive: false });
    el.addEventListener('touchcancel', off, { passive: false });
    el.addEventListener('mousedown', on);
    window.addEventListener('mouseup', off);
  }

  function bindLookPad() {
    const lookPad = document.getElementById('lookPad');
    const lookKnob = document.getElementById('lookKnob');
    if (!lookPad || !lookKnob) return;

    let lookTouchId = null;
    let lastLookX = 0;
    let lastLookY = 0;

    lookPad.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        if (GTA7.Audio && typeof GTA7.Audio.init === 'function') {
          GTA7.Audio.init();
        }
        const t = e.changedTouches[0];
        if (!t) return;
        lookTouchId = t.identifier;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        if (GTA7.State && GTA7.State.mouse) {
          GTA7.State.mouse.isDown = true;
        }
      },
      { passive: false }
    );

    lookPad.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        const m = GTA7.State && GTA7.State.mouse;
        if (!m) return;

        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === lookTouchId) {
            const dx = t.clientX - lastLookX;
            const dy = t.clientY - lastLookY;
            m.lookOffset -= dx * 0.008;
            m.pitch = Math.max(0.05, Math.min(0.75, m.pitch + dy * 0.006));
            lastLookX = t.clientX;
            lastLookY = t.clientY;

            const rect = lookPad.getBoundingClientRect();
            const rx = Math.max(-22, Math.min(22, t.clientX - (rect.left + rect.width / 2)));
            const ry = Math.max(-22, Math.min(22, t.clientY - (rect.top + rect.height / 2)));
            lookKnob.style.transform = `translate(${rx}px, ${ry}px)`;
          }
        }
      },
      { passive: false }
    );

    const endLook = () => {
      lookTouchId = null;
      lookKnob.style.transform = 'translate(0,0)';
      if (GTA7.State && GTA7.State.mouse) {
        GTA7.State.mouse.isDown = false;
        GTA7.State.mouse.lookOffset = 0;
      }
    };

    lookPad.addEventListener('touchend', endLook);
    lookPad.addEventListener('touchcancel', endLook);
  }

  GTA7.initMobileControls = function () {
    ensureMobileControlsDom();
    bindHold('btnUp', 'w');
    bindHold('btnDown', 's');
    bindHold('btnLeft', 'a');
    bindHold('btnRight', 'd');
    bindLookPad();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', GTA7.initMobileControls);
  } else {
    GTA7.initMobileControls();
  }
})();
