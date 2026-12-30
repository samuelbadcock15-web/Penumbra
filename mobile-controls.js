window.GTA7 = window.GTA7 || {};

(function () {
  function initMobileControls() {
    if (document.getElementById('gta7-mobile-controls')) return;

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
        -webkit-touch-callout: none;
        display: none;
      }

      #gta7-mobile-controls.hidden {
        display: none !important;
      }

      #mob-aim-reticle,
      #pc-aim-reticle {
        position: fixed;
        width: 28px;
        height: 28px;
        margin-left: -14px;
        margin-top: -14px;
        border: 2px solid rgba(56, 189, 248, 0.9);
        border-radius: 50%;
        box-shadow: 0 0 10px rgba(56, 189, 248, 0.65);
        pointer-events: none;
        z-index: 34;
        display: none;
      }

      #mob-aim-reticle::after,
      #pc-aim-reticle::after {
        content: '';
        position: absolute;
        left: 50%;
        top: 50%;
        width: 4px;
        height: 4px;
        margin-left: -2px;
        margin-top: -2px;
        border-radius: 50%;
        background: #facc15;
      }

      #mob-aim-reticle.out-of-range,
      #pc-aim-reticle.out-of-range {
        border-color: rgba(239, 68, 68, 0.95);
        box-shadow: 0 0 14px rgba(239, 68, 68, 0.9);
      }

      #mob-aim-reticle.out-of-range::after,
      #pc-aim-reticle.out-of-range::after {
        background: #ef4444;
      }

      @media (pointer: coarse) and (max-width: 900px) {
        html, body, #hud, #canvas-container {
          user-select: none !important;
          -webkit-user-select: none !important;
          -webkit-touch-callout: none !important;
          touch-action: none !important;
        }
        #gta7-mobile-controls {
          display: block;
        }
        #pc-aim-reticle {
          display: none !important;
        }
        #health-bar-wrap,
        #armor-bar-wrap,
        #controls-hint,
        #throwable-info,
        #gta7-nitro-hud {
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
        #weapon-info, #vehicle-info {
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
        #radio-hud-badge,
        [id*="radio-banner"],
        [id*="radio-msg"],
        [id*="dj-line"],
        #customs-wall-toast,
        #venue-world-toast,
        #wall-shop-toast,
        #mirage-arcade-toast,
        #mirage-full-toast {
          top: 126px !important;
          bottom: auto !important;
          left: 50% !important;
          right: auto !important;
          transform: translateX(-50%) !important;
          max-width: 92vw !important;
          z-index: 45 !important;
        }
        #radio-hud-badge {
          top: 158px !important;
          font-size: 10px !important;
          white-space: nowrap;
        }
      }

      #mob-joy-zone {
        position: fixed;
        bottom: 16px;
        right: 16px;
        width: 196px;
        height: 196px;
        border-radius: 50%;
        background:
          radial-gradient(circle at center, rgba(14, 165, 233, 0.24) 0%, rgba(15, 23, 42, 0.58) 68%, rgba(2, 6, 23, 0.76) 100%);
        border: 2px solid rgba(56, 189, 248, 0.6);
        box-shadow: 0 0 26px rgba(14, 165, 233, 0.3), inset 0 0 22px rgba(56, 189, 248, 0.18);
        backdrop-filter: blur(6px);
        pointer-events: auto;
        touch-action: none;
        overflow: visible;
      }

      #mob-joy-vitals-svg {
        position: absolute;
        inset: -10px;
        width: calc(100% + 20px);
        height: calc(100% + 20px);
        pointer-events: none;
        z-index: 5;
        overflow: visible;
      }

      #mob-joy-web {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        opacity: 0.88;
      }

      .mob-web-arrow {
        position: absolute;
        width: 54px;
        height: 54px;
        border-radius: 14px;
        background: rgba(15, 23, 42, 0.82);
        border: 2px solid rgba(125, 211, 252, 0.68);
        color: #e0f2fe;
        font-size: 22px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
        transition: transform 0.08s ease, background 0.08s ease, box-shadow 0.08s ease, color 0.08s ease;
      }

      .mob-web-arrow.active {
        background: linear-gradient(135deg, #38bdf8, #0284c7);
        border-color: #ffffff;
        color: #020617;
        transform: scale(0.92);
        box-shadow: 0 0 18px rgba(56, 189, 248, 0.9);
      }

      #mob-arrow-left { left: 6px; top: 56%; margin-top: -27px; }
      #mob-arrow-right { right: 6px; top: 56%; margin-top: -27px; }

      #mob-joy-knob {
        position: absolute;
        left: 50%;
        top: 56%;
        width: 52px;
        height: 52px;
        margin-left: -26px;
        margin-top: -26px;
        z-index: 2;
        border-radius: 50%;
        background: radial-gradient(circle at 30% 30%, #7dd3fc, #0284c7 65%, #0c4a6e);
        border: 2px solid #e0f2fe;
        box-shadow: 0 0 20px rgba(56, 189, 248, 0.75);
        transform: translate(0px, 0px);
        transition: transform 0.04s linear;
        pointer-events: none;
      }

      #mob-btn-recycle-wpn {
        position: absolute;
        top: 8px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 4;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1.5px solid #38bdf8;
        background: rgba(9, 15, 34, 0.92);
        color: #38bdf8;
        font-size: 15px;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: manipulation;
        box-shadow: 0 0 12px rgba(56, 189, 248, 0.45);
      }
      #mob-btn-recycle-wpn:active,
      #mob-btn-recycle-wpn.active {
        background: #38bdf8;
        color: #020617;
        transform: translateX(-50%) scale(0.9);
      }

      #mob-btn-map-web {
        position: absolute;
        top: 32px;
        right: 16px;
        z-index: 4;
        width: 26px;
        height: 24px;
        padding: 0;
        border-radius: 999px;
        border: 1.5px solid rgba(56, 189, 248, 0.85);
        background: rgba(9, 15, 34, 0.92);
        color: #e0f2fe;
        font-size: 11px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: manipulation;
        box-shadow: 0 0 10px rgba(56, 189, 248, 0.4);
      }
      #mob-btn-map-web:active,
      #mob-btn-map-web.active {
        background: #38bdf8;
        color: #020617;
        transform: scale(0.9);
      }

      #mob-btn-mute-web {
        position: absolute;
        top: 32px;
        left: 16px;
        z-index: 4;
        width: 26px;
        height: 24px;
        border-radius: 999px;
        border: 1.5px solid rgba(56, 189, 248, 0.85);
        background: rgba(9, 15, 34, 0.92);
        color: #e2e8f0;
        font-size: 11px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: manipulation;
        box-shadow: 0 0 10px rgba(56, 189, 248, 0.4);
      }
      #mob-btn-mute-web:active,
      #mob-btn-mute-web.active {
        background: #38bdf8;
        color: #020617;
        transform: scale(0.9);
      }

      #mob-radio-web {
        position: absolute;
        top: 54px;
        left: 34px;
        z-index: 4;
        width: 24px;
        height: 24px;
        padding: 0;
        border-radius: 50%;
        border: 1.5px solid #38bdf8;
        background: rgba(9, 15, 34, 0.94);
        color: #7dd3fc;
        font-size: 11px;
        line-height: 1;
        display: none;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: manipulation;
        box-shadow: 0 0 10px rgba(56, 189, 248, 0.45);
      }
      #mob-radio-web.show {
        display: flex;
      }
      #mob-radio-web.muted-station {
        border-color: #64748b;
        color: #94a3b8;
        opacity: 0.75;
      }
      #mob-radio-web:active,
      #mob-radio-web.active {
        background: #38bdf8;
        color: #020617;
        transform: scale(0.9);
      }

      #mob-engine-light-web {
        position: absolute;
        top: 54px;
        right: 32px;
        z-index: 4;
        min-width: 26px;
        height: 22px;
        padding: 0 5px;
        border-radius: 999px;
        border: 1.5px solid #22c55e;
        background: rgba(20, 83, 45, 0.94);
        color: #dcfce7;
        font-family: monospace;
        font-size: 10px;
        font-weight: 900;
        line-height: 1;
        display: none;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        box-shadow: 0 0 10px rgba(34, 197, 94, 0.55);
        transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, color 0.15s ease;
      }
      #mob-engine-light-web.show {
        display: flex;
      }
      #mob-engine-light-web.on-fire {
        animation: mobEngineFirePulse 0.45s infinite alternate;
      }

      @keyframes mobEngineFirePulse {
        from { transform: scale(1); filter: brightness(1); }
        to { transform: scale(1.12); filter: brightness(1.3); }
      }

      #mob-n2o-level-web {
        position: absolute;
        top: 52px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 5;
        min-width: 26px;
        height: 18px;
        padding: 0 5px;
        border-radius: 999px;
        border: 1.5px solid #38bdf8;
        background: rgba(9, 15, 34, 0.94);
        color: #7dd3fc;
        font-family: monospace;
        font-size: 9px;
        font-weight: 900;
        line-height: 1;
        letter-spacing: 0.3px;
        display: none;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        box-shadow: 0 0 8px rgba(56, 189, 248, 0.55);
        transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, color 0.15s ease;
      }
      #mob-n2o-level-web.show {
        display: flex;
      }

      #mob-btn-nade-se {
        position: absolute;
        bottom: 18px;
        right: 18px;
        z-index: 4;
        width: 28px;
        height: 28px;
        padding: 0;
        border-radius: 50%;
        border: 1.5px solid rgba(248, 113, 113, 0.9);
        background: rgba(9, 15, 34, 0.94);
        color: #fca5a5;
        font-size: 13px;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: manipulation;
        box-shadow: 0 0 10px rgba(248, 113, 113, 0.45);
      }
      #mob-btn-nade-se:active,
      #mob-btn-nade-se.active {
        background: rgba(239, 68, 68, 0.95);
        color: #fff;
        transform: scale(0.9);
      }

      #mob-btn-flash-sw {
        position: absolute;
        bottom: 18px;
        left: 18px;
        z-index: 4;
        width: 28px;
        height: 28px;
        padding: 0;
        border-radius: 50%;
        border: 1.5px solid rgba(250, 204, 21, 0.9);
        background: rgba(9, 15, 34, 0.94);
        color: #fde047;
        font-size: 13px;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: manipulation;
        box-shadow: 0 0 10px rgba(250, 204, 21, 0.45);
      }
      #mob-btn-flash-sw:active,
      #mob-btn-flash-sw.active {
        background: rgba(250, 204, 21, 0.95);
        color: #090d16;
        transform: scale(0.9);
      }

      #mob-btn-jump-web {
        position: absolute;
        bottom: 6px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 4;
        min-width: 56px;
        height: 34px;
        padding: 0 10px;
        border-radius: 999px;
        border: 2px solid #6ee7b7;
        background: rgba(16, 185, 129, 0.88);
        color: #022c22;
        font-size: 10px;
        font-weight: 900;
        letter-spacing: 0.6px;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: none;
        box-shadow: 0 4px 14px rgba(16, 185, 129, 0.45);
      }
      #mob-btn-jump-web:active,
      #mob-btn-jump-web.active {
        transform: translateX(-50%) scale(0.92);
        filter: brightness(1.25);
      }

      #mob-left-cluster {
        position: fixed;
        bottom: 18px;
        left: 18px;
        width: 224px;
        height: 204px;
        pointer-events: none;
      }

      .mob-fb-arrow {
        position: absolute;
        pointer-events: auto;
        touch-action: none;
        width: 62px;
        height: 54px;
        border-radius: 14px;
        background: rgba(15, 23, 42, 0.82);
        border: 2px solid rgba(56, 189, 248, 0.72);
        color: #e0f2fe;
        font-size: 22px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.5);
        transition: transform 0.08s ease, background 0.08s ease;
      }

      .mob-fb-arrow.active {
        background: linear-gradient(135deg, #38bdf8, #0284c7);
        border-color: #ffffff;
        color: #020617;
        transform: scale(0.92);
      }

      #mob-arrow-fwd { left: 6px; bottom: 86px; }
      #mob-arrow-back { left: 6px; bottom: 18px; }

      .mob-btn {
        position: absolute;
        pointer-events: auto;
        touch-action: none;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.35);
        background: rgba(15, 23, 42, 0.76);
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

      #mob-btn-q {
        left: 82px;
        bottom: 78px;
        width: 54px;
        height: 54px;
        background: rgba(139, 92, 246, 0.85);
        border-color: #c4b5fd;
        font-size: 12px;
      }

      #mob-btn-e {
        left: 82px;
        bottom: 14px;
        width: 54px;
        height: 54px;
        background: rgba(168, 85, 247, 0.85);
        border-color: #d8b4fe;
        font-size: 12px;
      }

      #mob-btn-interact {
        left: 148px;
        bottom: 94px;
        width: 58px;
        height: 58px;
        background: rgba(234, 179, 8, 0.88);
        border-color: #fef08a;
        color: #090d16;
      }

      #mob-btn-alt-up {
        left: 152px;
        bottom: 162px;
        width: 44px;
        height: 44px;
        background: rgba(2, 132, 199, 0.9);
        border-color: #7dd3fc;
        font-size: 10px;
        display: none;
      }

      #mob-btn-alt-down {
        left: 92px;
        bottom: 162px;
        width: 44px;
        height: 44px;
        background: rgba(2, 132, 199, 0.9);
        border-color: #7dd3fc;
        font-size: 10px;
        display: none;
      }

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

      #mob-btn-horn { display: none; }

      #mob-btn-map-close {
        position: fixed;
        top: 16px;
        right: 16px;
        z-index: 2147483647;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        border: 2px solid #fda4af;
        background: rgba(225, 29, 72, 0.95);
        color: #fff;
        font-size: 16px;
        font-weight: 900;
        line-height: 1;
        display: none;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.7);
      }

      #mob-btn-map-close.show {
        display: flex;
      }
    `;
    document.head.appendChild(style);

    const root = document.createElement('div');
    root.id = 'gta7-mobile-controls';
    root.innerHTML = `
      <div id="mob-aim-reticle"></div>

      <div id="mob-utility-bar">
        <button class="mob-pill" id="mob-btn-horn">📣 HORN</button>
      </div>

      <div id="mob-joy-zone">
        <svg id="mob-joy-vitals-svg" viewBox="0 0 216 216">
          <path id="mob-hp-arc-bg"
            d="M 21.39 58 A 100 100 0 0 1 194.61 58"
            fill="none" stroke="rgba(15, 23, 42, 0.72)" stroke-width="8" stroke-linecap="round" />
          <path id="mob-hp-arc-fill"
            d="M 21.39 58 A 100 100 0 0 1 194.61 58"
            fill="none" stroke="#22c55e" stroke-width="7" stroke-linecap="round" />
          <path id="mob-shield-arc-fill"
            d="M 21.39 58 A 100 100 0 0 1 194.61 58"
            fill="none" stroke="rgba(56, 189, 248, 0.58)" stroke-width="7" stroke-linecap="round" />
        </svg>
        <svg id="mob-joy-web" viewBox="0 0 196 196">
          <circle cx="98" cy="108" r="64" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.55"/>
          <circle cx="98" cy="108" r="40" fill="none" stroke="#7dd3fc" stroke-width="1.2" opacity="0.45"/>
          <line x1="98" y1="36" x2="98" y2="176" stroke="#38bdf8" stroke-width="2" opacity="0.55"/>
          <line x1="22" y1="108" x2="174" y2="108" stroke="#38bdf8" stroke-width="2" opacity="0.55"/>
          <line x1="46" y1="56" x2="150" y2="160" stroke="#38bdf8" stroke-width="1.5" opacity="0.38"/>
          <line x1="150" y1="56" x2="46" y2="160" stroke="#38bdf8" stroke-width="1.5" opacity="0.38"/>
          <g id="mob-web-speedo-layer" style="display:none;"></g>
          <line id="mob-web-tether" x1="98" y1="108" x2="98" y2="108" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" opacity="0.85"/>
        </svg>
        <button id="mob-btn-mute-web" title="Mute / Unmute">🔊</button>
        <button id="mob-btn-recycle-wpn" title="Cycle Weapon">♻</button>
        <button id="mob-btn-map-web" title="Map">🗺️</button>
        <button id="mob-radio-web" aria-label="Radio">📻</button>
        <div id="mob-n2o-level-web" aria-label="N2O Level">N0</div>
        <div id="mob-engine-light-web" aria-label="Engine Level">L0</div>
        <button id="mob-btn-nade-se" title="Frag Grenade (G)">💣</button>
        <button id="mob-btn-flash-sw" title="Flashbang (G)">⚡</button>
        <div class="mob-web-arrow" id="mob-arrow-left">◄</div>
        <div class="mob-web-arrow" id="mob-arrow-right">►</div>
        <div id="mob-joy-knob"></div>
        <button id="mob-btn-jump-web">JUMP</button>
      </div>

      <div id="mob-left-cluster">
        <button class="mob-fb-arrow" id="mob-arrow-fwd">▲</button>
        <button class="mob-fb-arrow" id="mob-arrow-back">▼</button>
        <button class="mob-btn" id="mob-btn-q">Q</button>
        <button class="mob-btn" id="mob-btn-e">E</button>
        <button class="mob-btn" id="mob-btn-interact">USE /<br/>CAR</button>
        <button class="mob-btn" id="mob-btn-alt-up">UP</button>
        <button class="mob-btn" id="mob-btn-alt-down">DN</button>
      </div>
    `;
    document.body.appendChild(root);

    const pcReticleEl = document.createElement('div');
    pcReticleEl.id = 'pc-aim-reticle';
    document.body.appendChild(pcReticleEl);

    const mapCloseBtn = document.createElement('button');
    mapCloseBtn.id = 'mob-btn-map-close';
    mapCloseBtn.textContent = '✕';
    mapCloseBtn.setAttribute('aria-label', 'Close Map');
    document.body.appendChild(mapCloseBtn);

    const S = GTA7.State;
    if (!S) return;

    const reticleEl = document.getElementById('mob-aim-reticle');
    let reticleTimeout = null;

    function showAimReticle(clientX, clientY, outOfRange = false) {
      if (!reticleEl) return;
      reticleEl.style.left = `${clientX}px`;
      reticleEl.style.top = `${clientY}px`;
      reticleEl.classList.toggle('out-of-range', Boolean(outOfRange));
      reticleEl.style.display = 'block';
      clearTimeout(reticleTimeout);
      reticleTimeout = setTimeout(() => {
        reticleEl.style.display = 'none';
        reticleEl.classList.remove('out-of-range');
      }, 650);
    }

    function getCanvasEl() {
      return (
        document.getElementById('gameCanvas') ||
        document.querySelector('#canvas-container canvas') ||
        document.querySelector('canvas')
      );
    }

    function findNearestEntityDistAlongRay(startX, startY, startZ, aimNDC) {
      const cam = S.camera;
      if (!cam || !window.THREE) return null;

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(aimNDC.ndcX, aimNDC.ndcY), cam);
      const ray = raycaster.ray;
      const tmp = new THREE.Vector3();

      let closestEntityDist = null;
      const pools = [S.cops, S.pedestrians];
      for (const list of pools) {
        if (!Array.isArray(list)) continue;
        for (const ent of list) {
          if (!ent || ent.state === 'injured' || ent.state === 'faded' || ent.state === 'dead' || ent.state === 'in_car') continue;
          const ex = ent.x ?? (ent.mesh && ent.mesh.position.x);
          const ez = ent.z ?? (ent.mesh && ent.mesh.position.z);
          if (typeof ex !== 'number' || typeof ez !== 'number') continue;
          const ey = (ent.y ?? (ent.mesh && ent.mesh.position.y) ?? 0) + (ent.isDog ? 0.9 : 2.2);
          tmp.set(ex, ey, ez);

          const distToRay = ray.distanceToPoint(tmp);
          if (distToRay <= (ent.radius || 1.8) + 2.2) {
            const d = Math.hypot(ex - startX, ey - startY, ez - startZ);
            if (closestEntityDist === null || d < closestEntityDist) {
              closestEntityDist = d;
            }
          }
        }
      }
      return closestEntityDist;
    }

    function evaluateAimRange(clientX, clientY) {
      const p = S.player;
      const specs = GTA7.WEAPON_SPECS;
      if (!p || !specs || !specs[p.currentWeapon] || p.currentWeapon === 'fists') {
        return { outOfRange: false, aimNDC: null, distance: null, maxRange: null };
      }
      const cfg = specs[p.currentWeapon];
      const canvas = getCanvasEl();
      if (!canvas) return { outOfRange: false, aimNDC: null, distance: null, maxRange: cfg.maxRange };
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { outOfRange: false, aimNDC: null, distance: null, maxRange: cfg.maxRange };

      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      const aimNDC = { ndcX, ndcY };

      const startX = (p.x || 0) + Math.sin(p.yaw || 0) * 1.4;
      const startY = (p.y || 0) + 3.1;
      const startZ = (p.z || 0) + Math.cos(p.yaw || 0) * 1.4;

      let dist = typeof GTA7.getAimDistanceFromClick === 'function'
        ? GTA7.getAimDistanceFromClick(startX, startY, startZ, aimNDC)
        : null;

      if (dist === null) {
        dist = findNearestEntityDistAlongRay(startX, startY, startZ, aimNDC);
      }

      return {
        outOfRange: dist !== null && dist > cfg.maxRange,
        aimNDC,
        distance: dist,
        maxRange: cfg.maxRange
      };
    }

    const isMobileViewport = () =>
      window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches;

    // PC hover reticle + out-of-range click guard
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || isMobileViewport()) {
        pcReticleEl.style.display = 'none';
        return;
      }
      const p = S.player;
      if (!p || p.activeModal || p.inVehicle || p.isFreefalling || p.currentWeapon === 'fists') {
        pcReticleEl.style.display = 'none';
        return;
      }
      const { outOfRange } = evaluateAimRange(e.clientX, e.clientY);
      pcReticleEl.style.left = `${e.clientX}px`;
      pcReticleEl.style.top = `${e.clientY}px`;
      pcReticleEl.classList.toggle('out-of-range', outOfRange);
      pcReticleEl.style.display = 'block';
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || isMobileViewport()) return;
      const canvas = getCanvasEl();
      if (!canvas || !canvas.contains(e.target)) return;
      const p = S.player;
      if (!p || p.activeModal || p.inVehicle || p.isFreefalling || p.currentWeapon === 'fists') return;

      const { outOfRange } = evaluateAimRange(e.clientX, e.clientY);
      pcReticleEl.style.left = `${e.clientX}px`;
      pcReticleEl.style.top = `${e.clientY}px`;
      pcReticleEl.classList.toggle('out-of-range', outOfRange);
      pcReticleEl.style.display = 'block';

      if (outOfRange) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      }
    }, true);

    const hpArcFill = document.getElementById('mob-hp-arc-fill');
    const shieldArcFill = document.getElementById('mob-shield-arc-fill');
    const arcTotalLen = hpArcFill && typeof hpArcFill.getTotalLength === 'function'
      ? hpArcFill.getTotalLength()
      : 210;

    if (hpArcFill) {
      hpArcFill.style.strokeDasharray = String(arcTotalLen);
      hpArcFill.style.strokeDashoffset = '0';
    }
    if (shieldArcFill) {
      shieldArcFill.style.strokeDasharray = String(arcTotalLen);
      shieldArcFill.style.strokeDashoffset = String(arcTotalLen);
    }

    function updateCurvedVitals(p) {
      if (!p || !hpArcFill || !shieldArcFill) return;
      const rawHp = p.hp ?? p.health ?? 100;
      const maxHp = p.maxHp ?? p.maxHealth ?? 100;
      const hpRatio = Math.max(0, Math.min(1, maxHp > 0 ? rawHp / maxHp : 0));

      const rawArmor = p.armor ?? p.shield ?? 0;
      const maxArmor = p.maxArmor ?? p.maxShield ?? 100;
      const armorRatio = Math.max(0, Math.min(1, maxArmor > 0 ? rawArmor / maxArmor : 0));

      hpArcFill.style.strokeDashoffset = String(arcTotalLen * (1 - hpRatio));
      hpArcFill.setAttribute('stroke', hpRatio > 0.45 ? '#22c55e' : hpRatio > 0.2 ? '#eab308' : '#ef4444');

      shieldArcFill.style.strokeDashoffset = String(arcTotalLen * (1 - armorRatio));
      shieldArcFill.style.opacity = armorRatio > 0 ? '1' : '0';
    }

    const radioWebBtn = document.getElementById('mob-radio-web');
    const n2oLevelEl = document.getElementById('mob-n2o-level-web');
    const engineLightEl = document.getElementById('mob-engine-light-web');
    const nadeSeBtn = document.getElementById('mob-btn-nade-se');
    const flashSwBtn = document.getElementById('mob-btn-flash-sw');
    const speedoLayer = document.getElementById('mob-web-speedo-layer');

    function getNitroColor(pct) {
      if (pct > 72) return '#22c55e';
      if (pct > 50) return '#84cc16';
      if (pct > 30) return '#f59e0b';
      if (pct > 12) return '#b45309';
      return '#ef4444';
    }

    function getVehicleNitroInfo(v) {
      if (!v) return { hasN2O: false, level: 0, cur: 0, max: 100, pct: 0, hasCharge: false };
      const rawN2oLevel = Number(
        v.n2oLevel ?? v.n2oTier ?? v.nitroTier ?? v.nitroLevel ?? (v.hasNitro ? 1 : 0)
      ) || 0;
      const hasN2O = Boolean(
        v.hasNitro || v.hasN2o || v.n2oInstalled || v.nitroInstalled || rawN2oLevel > 0
      );
      const level = hasN2O ? Math.max(1, Math.min(5, rawN2oLevel || 1)) : 0;
      const max = Number(v.maxNitro || v.nitroMax || (level > 0 ? level * 100 : 100)) || 100;
      const cur = typeof v.nitro === 'number'
        ? v.nitro
        : (typeof v.n2o === 'number' ? v.n2o : (hasN2O ? max : 0));
      const pct = hasN2O ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0;
      const hasCharge = hasN2O && cur > 0.01;
      return { hasN2O, level, cur, max, pct, hasCharge };
    }

    function getVehicleTopMphForMobile(v) {
      const baseMax = typeof v.baseMaxSpeed === 'number' && v.baseMaxSpeed > 0
        ? v.baseMaxSpeed
        : Math.min(2.4, Math.max(0.6, v.maxSpeed || 1.1));
      const eng = Math.max(0, Math.min(5, Number(v.engineTier || 0)));
      const tur = Math.max(0, Math.min(5, Number(v.turboTier || 0)));
      const mult = Math.min(1.65, 1 + eng * 0.08 + tur * 0.04);
      return Math.max(20, Math.round(baseMax * mult * 65));
    }

    function updateWebSpeedoOverlay(v, mph, topMph, accentHex, hasN2O, nitroPct) {
      if (!speedoLayer) return;
      if (!isMobileViewport() || !v || v.exploded) {
        speedoLayer.style.display = 'none';
        speedoLayer.innerHTML = '';
        return;
      }

      speedoLayer.style.display = 'block';
      const cx = 98;
      const cy = 108;
      const r = 74;
      const startDeg = 135;
      const sweepDeg = 270;
      const ratio = Math.max(0, Math.min(1, mph / Math.max(1, topMph)));
      const activeDeg = startDeg + sweepDeg * ratio;

      const polar = (deg, rad) => {
        const a = (deg * Math.PI) / 180;
        return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad };
      };

      const arcPath = (d1, d2, rad) => {
        const p1 = polar(d1, rad);
        const p2 = polar(d2, rad);
        const large = Math.abs(d2 - d1) > 180 ? 1 : 0;
        return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${rad} ${rad} 0 ${large} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      };

      let ticksSvg = '';
      const numTicks = 6;
      for (let i = 0; i <= numTicks; i++) {
        const frac = i / numTicks;
        const deg = startDeg + sweepDeg * frac;
        const pIn = polar(deg, r - 6);
        const pOut = polar(deg, r + 2);
        const activeTick = frac <= ratio;
        ticksSvg += `<line x1="${pIn.x.toFixed(1)}" y1="${pIn.y.toFixed(1)}" x2="${pOut.x.toFixed(1)}" y2="${pOut.y.toFixed(1)}" stroke="${activeTick ? accentHex : 'rgba(226,232,240,0.45)'}" stroke-width="${i % 2 === 0 ? '2' : '1.2'}" />`;
      }

      const activeArc = ratio > 0.005
        ? `<path d="${arcPath(startDeg, activeDeg, r - 2)}" fill="none" stroke="${accentHex}" stroke-width="4" stroke-linecap="round" opacity="0.92"/>`
        : '';

      let n2oSvg = '';
      if (hasN2O) {
        const nStart = 205;
        const nSweep = 130;
        const nRatio = Math.max(0, Math.min(1, (nitroPct || 0) / 100));
        const nEnd = nStart + nSweep * nRatio;
        const nColor = getNitroColor(nitroPct || 0);
        const nActive = nRatio > 0.005
          ? `<path d="${arcPath(nStart, nEnd, r - 11)}" fill="none" stroke="${nColor}" stroke-width="4.5" stroke-linecap="round" opacity="0.96"/>`
          : '';
        n2oSvg = `
          <path d="${arcPath(nStart, nStart + nSweep, r - 11)}" fill="none" stroke="rgba(56,189,248,0.22)" stroke-width="4.5" stroke-linecap="round"/>
          ${nActive}
        `;
      }

      speedoLayer.innerHTML = `
        <path d="${arcPath(startDeg, startDeg + sweepDeg, r - 2)}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4" stroke-linecap="round"/>
        ${activeArc}
        ${n2oSvg}
        ${ticksSvg}
      `;
    }

    function updateVehicleDashIndicators(p) {
      if (!radioWebBtn || !engineLightEl) return;
      const v = p && p.inVehicle && !p.inVehicle.exploded ? p.inVehicle : null;
      if (!v) {
        radioWebBtn.classList.remove('show', 'muted-station');
        engineLightEl.classList.remove('show', 'on-fire');
        engineLightEl.textContent = 'L0';
        if (n2oLevelEl) {
          n2oLevelEl.classList.remove('show');
          n2oLevelEl.textContent = 'N0';
        }
        updateWebSpeedoOverlay(null, 0, 100, '#22c55e', false, 0);
        return;
      }

      const engLv = Math.max(0, Math.min(5, Number(v.engineTier || 0)));
      const mph = Math.round(Math.abs(v.speed || 0) * 65);
      const topMph = getVehicleTopMphForMobile(v);

      radioWebBtn.classList.add('show');
      if (GTA7.Audio && Array.isArray(GTA7.Audio.stations)) {
        const st = GTA7.Audio.stations[GTA7.Audio.stationIdx || 0];
        radioWebBtn.textContent = '📻';
        radioWebBtn.classList.toggle('muted-station', Boolean(st && st.id === 'off'));
      }

      const n2oInfo = getVehicleNitroInfo(v);

      if (n2oLevelEl) {
        if (n2oInfo.hasN2O) {
          const nColor = getNitroColor(n2oInfo.pct);
          n2oLevelEl.classList.add('show');
          n2oLevelEl.textContent = `N${n2oInfo.level}`;
          n2oLevelEl.style.borderColor = nColor;
          n2oLevelEl.style.color = nColor;
          n2oLevelEl.style.boxShadow = `0 0 8px ${nColor}88`;
        } else {
          n2oLevelEl.classList.remove('show');
          n2oLevelEl.textContent = 'N0';
        }
      }

      const maxHp = v.maxHp || 130;
      const curHp = typeof v.hp === 'number' ? v.hp : maxHp;
      const ratio = Math.max(0, Math.min(1, curHp / maxHp));

      engineLightEl.classList.add('show');
      engineLightEl.textContent = `L${engLv}`;

      if (v.onFire) {
        engineLightEl.classList.add('on-fire');
        engineLightEl.style.background = 'rgba(234, 88, 12, 0.95)';
        engineLightEl.style.borderColor = '#facc15';
        engineLightEl.style.color = '#fef08a';
        engineLightEl.style.boxShadow = '0 0 12px rgba(249, 115, 22, 0.9)';
        updateWebSpeedoOverlay(v, mph, topMph, '#f97316', n2oInfo.hasN2O, n2oInfo.pct);
        return;
      }

      engineLightEl.classList.remove('on-fire');
      let accentHex = '#22c55e';
      if (ratio > 0.72) {
        accentHex = '#22c55e';
        engineLightEl.style.background = 'rgba(34, 197, 94, 0.95)';
        engineLightEl.style.borderColor = '#bbf7d0';
        engineLightEl.style.color = '#052e16';
        engineLightEl.style.boxShadow = '0 0 10px rgba(34, 197, 94, 0.7)';
      } else if (ratio > 0.5) {
        accentHex = '#84cc16';
        engineLightEl.style.background = 'rgba(101, 163, 13, 0.94)';
        engineLightEl.style.borderColor = '#d9f99d';
        engineLightEl.style.color = '#1a2e05';
        engineLightEl.style.boxShadow = '0 0 10px rgba(132, 204, 22, 0.6)';
      } else if (ratio > 0.3) {
        accentHex = '#f59e0b';
        engineLightEl.style.background = 'rgba(245, 158, 11, 0.95)';
        engineLightEl.style.borderColor = '#fef08a';
        engineLightEl.style.color = '#451a03';
        engineLightEl.style.boxShadow = '0 0 10px rgba(245, 158, 11, 0.75)';
      } else if (ratio > 0.12) {
        accentHex = '#d97706';
        engineLightEl.style.background = 'rgba(146, 64, 14, 0.96)';
        engineLightEl.style.borderColor = '#fdba74';
        engineLightEl.style.color = '#ffedd5';
        engineLightEl.style.boxShadow = '0 0 10px rgba(180, 83, 9, 0.8)';
      } else {
        accentHex = '#ef4444';
        engineLightEl.style.background = 'rgba(220, 38, 38, 0.96)';
        engineLightEl.style.borderColor = '#fecaca';
        engineLightEl.style.color = '#ffffff';
        engineLightEl.style.boxShadow = '0 0 12px rgba(239, 68, 68, 0.9)';
      }

      updateWebSpeedoOverlay(v, mph, topMph, accentHex, n2oInfo.hasN2O, n2oInfo.pct);
    }

    function liftToastsAndRadioToTopOnMobile() {
      if (!isMobileViewport()) return;

      const fixedIds = [
        'radio-hud-badge',
        'customs-wall-toast',
        'venue-world-toast',
        'wall-shop-toast',
        'mirage-arcade-toast',
        'mirage-full-toast'
      ];
      fixedIds.forEach((id, idx) => {
        const el = document.getElementById(id);
        if (el) {
          el.style.top = `${126 + idx * 14}px`;
          el.style.bottom = 'auto';
          el.style.left = '50%';
          el.style.right = 'auto';
          el.style.transform = 'translateX(-50%)';
        }
      });
    }

    function stripTabMapHint() {
      if (!isMobileViewport()) return;
      const hud = document.getElementById('hud') || document.body;
      const candidates = hud.querySelectorAll('span, div, small, p');
      for (const el of candidates) {
        if (el.children.length > 0 || el.closest('#gta7-mobile-controls')) continue;
        const txt = el.textContent || '';
        if (/tab/i.test(txt) && /map/i.test(txt)) {
          const cleaned = txt
            .replace(/\s*[•·|\-\/]?\s*(\[?\s*tab\s*\]?\s*[:\-]?\s*map)\s*/gi, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim();
          if (cleaned !== txt.trim()) {
            el.textContent = cleaned;
          }
        }
      }
    }

    function clearTextSelection() {
      const sel = window.getSelection ? window.getSelection() : null;
      if (sel && sel.rangeCount > 0) {
        sel.removeAllRanges();
      }
    }

    document.addEventListener('selectionchange', () => {
      if (isMobileViewport()) {
        clearTextSelection();
      }
    });

    document.addEventListener('selectstart', (e) => {
      if (isMobileViewport()) {
        e.preventDefault();
      }
    }, { passive: false });

    const joyZone = document.getElementById('mob-joy-zone');
    const joyKnob = document.getElementById('mob-joy-knob');
    const webTether = document.getElementById('mob-web-tether');
    const arrowLeft = document.getElementById('mob-arrow-left');
    const arrowRight = document.getElementById('mob-arrow-right');
    const arrowFwd = document.getElementById('mob-arrow-fwd');
    const arrowBack = document.getElementById('mob-arrow-back');
    const jumpWebBtn = document.getElementById('mob-btn-jump-web');

    let joyTouchId = null;
    const maxRadius = 52;
    let stickUpActive = false;
    let stickDownActive = false;
    let fwdBtnHeld = false;
    let backBtnHeld = false;

    let lookTouchId = null;
    let lookStartX = 0;
    let lookStartY = 0;
    let lastLookX = 0;
    let lastLookY = 0;
    let movedDuringTouch = false;

    function ensureKeysObject() {
      if (!S.keys || typeof S.keys !== 'object') {
        S.keys = {};
      }
    }

    function syncForwardBackKeys() {
      ensureKeysObject();
      S.keys['w'] = Boolean(fwdBtnHeld || stickUpActive);
      S.keys['s'] = Boolean(backBtnHeld || stickDownActive);
    }

    function resetJoystick() {
      joyTouchId = null;
      joyKnob.style.transform = 'translate(0px, 0px)';
      webTether.setAttribute('x2', '98');
      webTether.setAttribute('y2', '108');
      ensureKeysObject();
      S.keys['a'] = false;
      S.keys['d'] = false;
      stickUpActive = false;
      stickDownActive = false;
      syncForwardBackKeys();
      arrowLeft.classList.remove('active');
      arrowRight.classList.remove('active');
    }

    function resetAllMovementInputs() {
      ensureKeysObject();
      joyTouchId = null;
      lookTouchId = null;
      movedDuringTouch = false;
      stickUpActive = false;
      stickDownActive = false;
      fwdBtnHeld = false;
      backBtnHeld = false;
      S.mobileNitroHeld = false;
      S.keys['w'] = false;
      S.keys['s'] = false;
      S.keys['a'] = false;
      S.keys['d'] = false;
      S.keys[' '] = false;
      S.keys['q'] = false;
      S.keys['e'] = false;
      joyKnob.style.transform = 'translate(0px, 0px)';
      webTether.setAttribute('x2', '98');
      webTether.setAttribute('y2', '108');
      arrowLeft.classList.remove('active');
      arrowRight.classList.remove('active');
      arrowFwd.classList.remove('active');
      arrowBack.classList.remove('active');
      jumpWebBtn.classList.remove('active');
    }

    function findActiveMapBox() {
      const allEls = document.querySelectorAll('div, section, aside, canvas');
      for (const el of allEls) {
        if (el === root || root.contains(el) || el === mapCloseBtn || el.id === 'radar-canvas') continue;
        const cs = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (
          cs.display === 'none' ||
          cs.visibility === 'hidden' ||
          parseFloat(cs.opacity || '1') <= 0 ||
          rect.width < 120 ||
          rect.height < 120
        ) {
          continue;
        }
        const txt = (el.textContent || '').toLowerCase();
        const idOrClass = `${el.id || ''} ${el.className || ''}`.toLowerCase();
        if (
          (txt.includes('tab') && txt.includes('close')) ||
          (txt.includes('esc') && txt.includes('close')) ||
          idOrClass.includes('minimap') ||
          idOrClass.includes('map-modal') ||
          idOrClass.includes('map-overlay')
        ) {
          return { el, rect };
        }
      }
      return null;
    }

    function positionCloseBtnAtMinimapTopRight() {
      const box = findActiveMapBox();
      if (!box) {
        mapCloseBtn.style.top = '16px';
        mapCloseBtn.style.right = '16px';
        mapCloseBtn.style.left = 'auto';
        return;
      }
      const topPos = Math.max(8, Math.round(box.rect.top - 8));
      const rightPos = Math.max(8, Math.round(window.innerWidth - box.rect.right - 8));
      mapCloseBtn.style.top = `${topPos}px`;
      mapCloseBtn.style.right = `${rightPos}px`;
      mapCloseBtn.style.left = 'auto';
    }

    const closeMapOverlay = (e) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      clearTextSelection();
      resetAllMovementInputs();

      if (S.player) S.player.activeModal = null;
      if (S.mapOpen !== undefined) S.mapOpen = false;
      if (S.isMapOpen !== undefined) S.isMapOpen = false;
      if (S.showMap !== undefined) S.showMap = false;

      for (const k of [
        { key: 'Escape', code: 'Escape', keyCode: 27, which: 27 },
        { key: 'Tab', code: 'Tab', keyCode: 9, which: 9 }
      ]) {
        window.dispatchEvent(new KeyboardEvent('keydown', { ...k, bubbles: true }));
        document.dispatchEvent(new KeyboardEvent('keydown', { ...k, bubbles: true }));
      }

      const box = findActiveMapBox();
      if (box && box.el && box.el.tagName !== 'CANVAS') {
        box.el.classList.remove('open', 'active', 'visible', 'show');
        box.el.style.display = 'none';
      }

      resetAllMovementInputs();
      mapCloseBtn.classList.remove('show');
    };

    GTA7.forceCloseMap = closeMapOverlay;

    mapCloseBtn.addEventListener('pointerdown', closeMapOverlay);
    mapCloseBtn.addEventListener('touchstart', closeMapOverlay, { passive: false });
    mapCloseBtn.addEventListener('click', closeMapOverlay);

    function aimAndFireAtScreenPoint(clientX, clientY) {
      const p = S.player;
      if (!p || p.activeModal || p.inVehicle || p.isFreefalling) return;

      const { outOfRange, aimNDC } = evaluateAimRange(clientX, clientY);
      if (aimNDC) {
        if (!S.mouse || typeof S.mouse !== 'object') S.mouse = {};
        S.mouse.ndcX = aimNDC.ndcX;
        S.mouse.ndcY = aimNDC.ndcY;
        S.mouse.hasMoved = true;
      }

      showAimReticle(clientX, clientY, outOfRange);
      if (outOfRange) return;

      if (typeof GTA7.firePlayerWeapon === 'function') {
        const res = GTA7.firePlayerWeapon(aimNDC);
        if (res && res.outOfRange) {
          showAimReticle(clientX, clientY, true);
        }
      }
    }

    function triggerMobileThrowable(type) {
      const p = S.player;
      if (!p || p.inVehicle || p.activeModal) return;
      p.throwables = p.throwables || {};
      const count = Number(p.throwables[type] || 0);
      if (count <= 0) return;

      p.currentThrowable = type;
      if (typeof GTA7.throwThrowable === 'function') {
        GTA7.throwThrowable(type);
      } else if (typeof GTA7.useThrowable === 'function') {
        GTA7.useThrowable(type);
      } else if (type === 'grenade' && typeof GTA7.throwGrenade === 'function') {
        GTA7.throwGrenade();
      } else {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
      }
      if (Number(p.throwables[type] || 0) === count) {
        p.throwables[type] = Math.max(0, count - 1);
      }
    }

    function isArmed() {
      const w = S.player && S.player.currentWeapon;
      return Boolean(w && w !== 'fists');
    }

    function setStrafeState(left, right, upFromStick, downFromStick) {
      ensureKeysObject();
      S.keys['a'] = left;
      S.keys['d'] = right;
      stickUpActive = Boolean(upFromStick);
      stickDownActive = Boolean(downFromStick);
      syncForwardBackKeys();
      arrowLeft.classList.toggle('active', left);
      arrowRight.classList.toggle('active', right);
    }

    function updateJoystick(clientX, clientY) {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.56;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      webTether.setAttribute('x2', String(98 + dx));
      webTether.setAttribute('y2', String(108 + dy));

      const threshold = 12;
      setStrafeState(
        dx < -threshold,
        dx > threshold,
        dy < -threshold * 1.25,
        dy > threshold * 1.25
      );
    }

    joyZone.addEventListener('touchstart', (e) => {
      if (e.target.closest('#mob-btn-recycle-wpn, #mob-btn-map-web, #mob-btn-mute-web, #mob-btn-jump-web, #mob-radio-web, #mob-btn-nade-se, #mob-btn-flash-sw')) return;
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

    const canvasWrap = document.getElementById('canvas-container');
    if (canvasWrap) {
      canvasWrap.addEventListener('touchstart', (e) => {
        if (!isMobileViewport()) return;
        if (e.target.closest('#gta7-mobile-controls, #mob-btn-map-close')) return;
        e.preventDefault();
        clearTextSelection();
        const t = e.changedTouches[0];
        lookTouchId = t.identifier;
        lookStartX = t.clientX;
        lookStartY = t.clientY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        movedDuringTouch = false;
      }, { passive: false });

      canvasWrap.addEventListener('touchmove', (e) => {
        if (!isMobileViewport() || lookTouchId === null) return;
        e.preventDefault();
        clearTextSelection();
        for (const t of e.changedTouches) {
          if (t.identifier === lookTouchId) {
            const dx = t.clientX - lastLookX;
            const dy = t.clientY - lastLookY;
            if (Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY) > 10) {
              movedDuringTouch = true;
            }
            lastLookX = t.clientX;
            lastLookY = t.clientY;
            if (!S.mouse || typeof S.mouse !== 'object') S.mouse = {};
            S.mouse.lookOffset = (S.mouse.lookOffset || 0) - dx * 0.008;
            S.mouse.pitch = Math.max(0.12, Math.min(1.1, (S.mouse.pitch || 0.4) + dy * 0.005));
            break;
          }
        }
      }, { passive: false });

      const endLookOrTapFire = (e) => {
        if (!isMobileViewport()) return;
        e.preventDefault();
        clearTextSelection();
        for (const t of e.changedTouches) {
          if (t.identifier === lookTouchId) {
            const wasTap = !movedDuringTouch;
            lookTouchId = null;
            if (wasTap && !(S.player && S.player.activeModal) && !(S.player && S.player.inVehicle)) {
              aimAndFireAtScreenPoint(t.clientX, t.clientY);
            }
            break;
          }
        }
      };

      canvasWrap.addEventListener('touchend', endLookOrTapFire, { passive: false });
      canvasWrap.addEventListener('touchcancel', () => {
        lookTouchId = null;
      }, { passive: true });
    }

    const bindHoldKey = (id, keyName) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const down = (e) => {
        e.preventDefault();
        ensureKeysObject();
        btn.classList.add('active');
        if (keyName === 'w') {
          fwdBtnHeld = true;
          syncForwardBackKeys();
        } else if (keyName === 's') {
          backBtnHeld = true;
          syncForwardBackKeys();
        } else {
          S.keys[keyName] = true;
          if (keyName === ' ' && S.player && S.player.inVehicle) {
            S.mobileNitroHeld = getVehicleNitroInfo(S.player.inVehicle).hasCharge;
          }
        }
      };
      const up = (e) => {
        e.preventDefault();
        ensureKeysObject();
        btn.classList.remove('active');
        if (keyName === 'w') {
          fwdBtnHeld = false;
          syncForwardBackKeys();
        } else if (keyName === 's') {
          backBtnHeld = false;
          syncForwardBackKeys();
        } else {
          S.keys[keyName] = false;
          if (keyName === ' ') {
            S.mobileNitroHeld = false;
          }
        }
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

    bindHoldKey('mob-arrow-fwd', 'w');
    bindHoldKey('mob-arrow-back', 's');
    const jumpWebBtnEl = document.getElementById('mob-btn-jump-web');
    if (jumpWebBtnEl) {
      const onJumpOrChute = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const p = S.player;
        if (p && !p.inVehicle && (p.isFreefalling || p.parachuteOpen)) {
          jumpWebBtnEl.classList.add('active');
          if (typeof GTA7.toggleParachute === 'function') {
            GTA7.toggleParachute();
          }
          setTimeout(() => jumpWebBtnEl.classList.remove('active'), 110);
          return;
        }
        ensureKeysObject();
        jumpWebBtnEl.classList.add('active');
        S.keys[' '] = true;
        if (p && p.inVehicle) {
          S.mobileNitroHeld = getVehicleNitroInfo(p.inVehicle).hasCharge;
        }
      };
      const releaseJumpOrChute = (e) => {
        e.preventDefault();
        ensureKeysObject();
        jumpWebBtnEl.classList.remove('active');
        S.keys[' '] = false;
        S.mobileNitroHeld = false;
      };
      jumpWebBtnEl.addEventListener('touchstart', onJumpOrChute, { passive: false });
      jumpWebBtnEl.addEventListener('touchend', releaseJumpOrChute, { passive: false });
      jumpWebBtnEl.addEventListener('touchcancel', releaseJumpOrChute, { passive: false });
      jumpWebBtnEl.addEventListener('mousedown', onJumpOrChute);
      jumpWebBtnEl.addEventListener('mouseup', releaseJumpOrChute);
      jumpWebBtnEl.addEventListener('mouseleave', releaseJumpOrChute);
    }

    const recycleBtn = document.getElementById('mob-btn-recycle-wpn');
    const mapWebBtn = document.getElementById('mob-btn-map-web');

    bindTap('mob-btn-recycle-wpn', () => {
      const p = S.player;
      if (!p) return;

      if (p.inVehicle && !p.inVehicle.exploded) {
        const v = p.inVehicle;
        if (typeof GTA7.toggleEmergencySiren === 'function') {
          GTA7.toggleEmergencySiren(v);
        } else if (v.type === 'police' || v.type === 'ambulance') {
          v.sirenOn = !v.sirenOn;
        }
        return;
      }

      const list = p.weapons && p.weapons.length ? p.weapons : ['fists'];
      const next = (list.indexOf(p.currentWeapon) + 1) % list.length;
      p.currentWeapon = list[next];
    });

    if (mapWebBtn) {
      let hornActive = false;

      const onMapOrHornDown = (e) => {
        e.preventDefault();
        mapWebBtn.classList.add('active');
        const p = S.player;

        if (p && p.inVehicle && !p.inVehicle.exploded) {
          hornActive = true;
          const audio = GTA7.Audio || {};
          if (typeof audio.playHorn === 'function') audio.playHorn();
          else if (typeof audio.honk === 'function') audio.honk();
          else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true }));
          return;
        }

        resetAllMovementInputs();
        window.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', keyCode: 9, which: 9, bubbles: true })
        );
      };

      const onMapOrHornUp = (e) => {
        e.preventDefault();
        mapWebBtn.classList.remove('active');
        if (hornActive) {
          hornActive = false;
          const audio = GTA7.Audio || {};
          if (typeof audio.stopHorn === 'function') audio.stopHorn();
          else window.dispatchEvent(new KeyboardEvent('keyup', { key: 'h', bubbles: true }));
        }
      };

      mapWebBtn.addEventListener('touchstart', onMapOrHornDown, { passive: false });
      mapWebBtn.addEventListener('touchend', onMapOrHornUp, { passive: false });
      mapWebBtn.addEventListener('touchcancel', onMapOrHornUp, { passive: false });
      mapWebBtn.addEventListener('mousedown', onMapOrHornDown);
      mapWebBtn.addEventListener('mouseup', onMapOrHornUp);
      mapWebBtn.addEventListener('mouseleave', onMapOrHornUp);
    }

    bindTap('mob-btn-mute-web', () => {
      if (GTA7.Audio && typeof GTA7.Audio.toggleMute === 'function') {
        GTA7.Audio.toggleMute();
        const mb = document.getElementById('mob-btn-mute-web');
        if (mb) mb.textContent = GTA7.Audio.muted ? '🔇' : '🔊';
      }
    });

    bindTap('mob-radio-web', () => {
      if (GTA7.Audio && typeof GTA7.Audio.cycleRadioStation === 'function') {
        GTA7.Audio.cycleRadioStation();
      }
    });

    bindTap('mob-btn-nade-se', () => triggerMobileThrowable('grenade'));
    bindTap('mob-btn-flash-sw', () => triggerMobileThrowable('flash'));

    function bind360FireButton(btn, meleeType) {
      if (!btn) return;
      let timer = null;
      let dragStartX = 0;
      let dragStartY = 0;
      let dragged = false;
      let aimOffsetX = 0;
      let aimOffsetY = 0;

      const emitAimedShot = () => {
        const p = S.player;
        if (!p || p.activeModal || p.inVehicle) return;
        const canvas = getCanvasEl();
        const rect = canvas ? canvas.getBoundingClientRect() : {
          left: 0,
          top: 0,
          width: window.innerWidth,
          height: window.innerHeight
        };

        const centerX = rect.left + rect.width * 0.5;
        const centerY = rect.top + rect.height * 0.5;
        const targetX = dragged
          ? Math.max(rect.left + 12, Math.min(rect.right - 12, centerX + aimOffsetX))
          : centerX;
        const targetY = dragged
          ? Math.max(rect.top + 12, Math.min(rect.bottom - 12, centerY + aimOffsetY))
          : centerY;

        aimAndFireAtScreenPoint(targetX, targetY);
      };

      const start = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        const pt = e.changedTouches ? e.changedTouches[0] : e;
        dragStartX = pt.clientX;
        dragStartY = pt.clientY;
        dragged = false;
        aimOffsetX = 0;
        aimOffsetY = 0;

        if (isArmed()) {
          emitAimedShot();
          if (!timer) {
            timer = setInterval(emitAimedShot, 120);
          }
        } else if (typeof GTA7.triggerMelee === 'function') {
          GTA7.triggerMelee(meleeType);
        }
      };

      const move = (e) => {
        if (!timer || !isArmed()) return;
        e.preventDefault();
        const pt = e.changedTouches ? e.changedTouches[0] : e;
        const dx = pt.clientX - dragStartX;
        const dy = pt.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 8) {
          dragged = true;
          aimOffsetX = dx * 5.5;
          aimOffsetY = dy * 5.5;
        }
      };

      const stop = () => {
        btn.classList.remove('active');
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
        dragged = false;
        aimOffsetX = 0;
        aimOffsetY = 0;
      };

      btn.addEventListener('touchstart', start, { passive: false });
      btn.addEventListener('touchmove', move, { passive: false });
      btn.addEventListener('touchend', stop);
      btn.addEventListener('touchcancel', stop);
      btn.addEventListener('mousedown', start);
      window.addEventListener('mousemove', (e) => {
        if (timer) move(e);
      });
      window.addEventListener('mouseup', stop);
      btn.addEventListener('mouseleave', stop);
    }

    const qBtn = document.getElementById('mob-btn-q');
    const eBtn = document.getElementById('mob-btn-e');
    bind360FireButton(qBtn, 'punch');
    bind360FireButton(eBtn, 'kick');

    bindTap('mob-btn-interact', () => {
      const p = S.player;
      if (p && !p.inVehicle && (p.isFreefalling || p.parachuteOpen)) {
        if (typeof GTA7.toggleParachute === 'function') {
          GTA7.toggleParachute();
          return;
        }
      }
      if (typeof GTA7.handleInteract === 'function') GTA7.handleInteract();
    });

    bindHoldKey('mob-btn-alt-up', 'q');
    bindHoldKey('mob-btn-alt-down', 'e');

    bindTap('mob-btn-horn', () => {
      if (GTA7.Audio && typeof GTA7.Audio.playHorn === 'function') {
        GTA7.Audio.playHorn();
      }
    });

    const interactBtn = document.getElementById('mob-btn-interact');
    const altUpBtn = document.getElementById('mob-btn-alt-up');
    const altDnBtn = document.getElementById('mob-btn-alt-down');
    const hornBtn = document.getElementById('mob-btn-horn');

    let wasModalOpen = false;

    setInterval(() => {
      const p = S.player;
      if (!p) return;

      updateCurvedVitals(p);
      updateVehicleDashIndicators(p);
      stripTabMapHint();
      liftToastsAndRadioToTopOnMobile();

      const mapBox = findActiveMapBox();
      const modalOpen = Boolean(p.activeModal) || Boolean(mapBox);

      if (modalOpen !== wasModalOpen) {
        wasModalOpen = modalOpen;
        resetAllMovementInputs();
      }

      root.classList.toggle('hidden', modalOpen);
      if (modalOpen) pcReticleEl.style.display = 'none';

      if (isMobileViewport() && modalOpen) {
        positionCloseBtnAtMinimapTopRight();
        mapCloseBtn.classList.add('show');
      } else {
        mapCloseBtn.classList.remove('show');
      }

      const armed = isArmed();
      qBtn.textContent = armed ? 'Q 🔥' : 'Q';
      eBtn.textContent = armed ? 'E 🔥' : 'E';

      const inVeh = Boolean(p.inVehicle && !p.inVehicle.exploded);
      const fragCount = Math.max(0, Number((p.throwables && p.throwables.grenade) || 0));
      const flashCount = Math.max(0, Number((p.throwables && p.throwables.flash) || 0));

      if (nadeSeBtn) {
        nadeSeBtn.style.display = inVeh ? 'none' : 'flex';
        nadeSeBtn.style.opacity = fragCount > 0 ? '1' : '0.45';
        nadeSeBtn.title = `Frag (${fragCount}) — G`;
      }
      if (flashSwBtn) {
        flashSwBtn.style.display = inVeh ? 'none' : 'flex';
        flashSwBtn.style.opacity = flashCount > 0 ? '1' : '0.45';
        flashSwBtn.title = `Flashbang (${flashCount}) — G`;
      }

      if (inVeh) {
        const isAir = ['plane', 'jet', 'helicopter'].includes(p.inVehicle.type);
        const isEmergency = p.inVehicle.type === 'police' || p.inVehicle.type === 'ambulance';
        const n2oInfo = getVehicleNitroInfo(p.inVehicle);
        if (!n2oInfo.hasCharge) {
          S.mobileNitroHeld = false;
        }
        interactBtn.innerHTML = 'EXIT<br/>CAR';
        jumpWebBtn.textContent = isAir ? 'TRIM' : n2oInfo.hasCharge ? 'N2O' : 'BRAKE';
        altUpBtn.style.display = isAir ? 'flex' : 'none';
        altDnBtn.style.display = isAir ? 'flex' : 'none';
        hornBtn.style.display = 'inline-block';

        if (recycleBtn) {
          recycleBtn.textContent = '🚨';
          recycleBtn.title = isEmergency ? 'Toggle Siren' : 'No Siren';
          recycleBtn.style.opacity = isEmergency ? '1' : '0.4';
          recycleBtn.style.borderColor =
            isEmergency && p.inVehicle.sirenOn ? '#ef4444' : '#38bdf8';
          recycleBtn.style.background =
            isEmergency && p.inVehicle.sirenOn
              ? 'rgba(220, 38, 38, 0.95)'
              : 'rgba(9, 15, 34, 0.92)';
        }
        if (mapWebBtn) {
          mapWebBtn.textContent = '📯';
          mapWebBtn.title = 'Horn';
          mapWebBtn.style.borderColor = '#4ade80';
        }
      } else if (p.isFreefalling) {
        interactBtn.innerHTML = p.parachuteOpen ? 'DROP<br/>CHUTE' : 'OPEN<br/>CHUTE';
        jumpWebBtn.textContent = p.parachuteOpen ? 'FALL' : 'CHUTE';
        altUpBtn.style.display = 'none';
        altDnBtn.style.display = 'none';
        hornBtn.style.display = 'none';
      } else {
        interactBtn.innerHTML = 'USE /<br/>CAR';
        jumpWebBtn.textContent = 'JUMP';
        altUpBtn.style.display = 'none';
        altDnBtn.style.display = 'none';
        hornBtn.style.display = 'none';

        if (recycleBtn) {
          recycleBtn.textContent = '♻';
          recycleBtn.title = 'Cycle Weapon';
          recycleBtn.style.opacity = '1';
          recycleBtn.style.borderColor = '#38bdf8';
          recycleBtn.style.background = 'rgba(9, 15, 34, 0.92)';
        }
        if (mapWebBtn) {
          mapWebBtn.textContent = '🗺️';
          mapWebBtn.title = 'Map';
          mapWebBtn.style.borderColor = 'rgba(56, 189, 248, 0.85)';
        }
      }
    }, 120);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileControls);
  } else {
    initMobileControls();
  }
})();
