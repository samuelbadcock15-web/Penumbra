window.GTA7 = window.GTA7 || {};

(function () {
  function ensureStateRefs() {
    GTA7.State = GTA7.State || {};
    GTA7.State.keys = GTA7.State.keys || {};
    GTA7.State.mouse = GTA7.State.mouse || {
      lookOffset: 0,
      pitch: 0.28,
      isDown: false,
      ndcX: 0,
      ndcY: 0,
      hasMoved: false
    };
  }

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

    const hud = document.getElementById('hud');
    (hud || document.body).appendChild(layer);
  }

  function bindHold(id, key) {
    const el = document.getElementById(id);
    if (!el) return;

    let mouseHeld = false;

    const setKey = (pressed) => {
      ensureStateRefs();
      GTA7.State.keys[key] = pressed;
      el.classList.toggle('pressed', pressed);
    };

    const onTouchStart = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (GTA7.Audio && typeof GTA7.Audio.init === 'function') {
        GTA7.Audio.init();
      }
      setKey(true);
    };

    const onTouchEnd = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setKey(false);
    };

    const onMouseDown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      mouseHeld = true;
      if (GTA7.Audio && typeof GTA7.Audio.init === 'function') {
        GTA7.Audio.init();
      }
      setKey(true);
    };

    const onMouseUp = () => {
      if (!mouseHeld) return;
      mouseHeld = false;
      setKey(false);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchEnd, { passive: false });
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
  }

  function bindLookPad() {
    const lookPad = document.getElementById('lookPad');
    const lookKnob = document.getElementById('lookKnob');
    if (!lookPad || !lookKnob) return;

    let lookTouchId = null;
    let mouseDragging = false;
    let lastLookX = 0;
    let lastLookY = 0;

    const applyLookDelta = (cx, cy) => {
      ensureStateRefs();
      const m = GTA7.State.mouse;
      const dx = cx - lastLookX;
      const dy = cy - lastLookY;
      m.lookOffset -= dx * 0.008;
      m.pitch = Math.max(0.05, Math.min(0.75, m.pitch + dy * 0.006));
      lastLookX = cx;
      lastLookY = cy;

      const rect = lookPad.getBoundingClientRect();
      const rx = Math.max(-22, Math.min(22, cx - (rect.left + rect.width / 2)));
      const ry = Math.max(-22, Math.min(22, cy - (rect.top + rect.height / 2)));
      lookKnob.style.transform = `translate(${rx}px, ${ry}px)`;
    };

    lookPad.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (GTA7.Audio && typeof GTA7.Audio.init === 'function') {
          GTA7.Audio.init();
        }
        const t = e.changedTouches[0];
        if (!t) return;
        lookTouchId = t.identifier;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        ensureStateRefs();
        GTA7.State.mouse.isDown = true;
      },
      { passive: false }
    );

    lookPad.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === lookTouchId) {
            applyLookDelta(t.clientX, t.clientY);
          }
        }
      },
      { passive: false }
    );

    const endTouchLook = (e) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      lookTouchId = null;
      lookKnob.style.transform = 'translate(0,0)';
      ensureStateRefs();
      GTA7.State.mouse.isDown = false;
    };

    lookPad.addEventListener('touchend', endTouchLook, { passive: false });
    lookPad.addEventListener('touchcancel', endTouchLook, { passive: false });

    lookPad.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      mouseDragging = true;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      if (GTA7.Audio && typeof GTA7.Audio.init === 'function') {
        GTA7.Audio.init();
      }
      ensureStateRefs();
      GTA7.State.mouse.isDown = true;
    });

    window.addEventListener('mousemove', (e) => {
      if (!mouseDragging) return;
      applyLookDelta(e.clientX, e.clientY);
    });

    window.addEventListener('mouseup', () => {
      if (!mouseDragging) return;
      mouseDragging = false;
      lookKnob.style.transform = 'translate(0,0)';
      ensureStateRefs();
      GTA7.State.mouse.isDown = false;
    });
  }

  GTA7.initMobileControls = function () {
    ensureStateRefs();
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
