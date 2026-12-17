/* ==========================================================================
   garage-progression.js
   Finite N2O (no auto-refill), Garage Leveling (1-5), & Engine-Gated Upgrades
   ========================================================================== */
(function () {
  window.GTA7 = window.GTA7 || {};
  const G = window.GTA7;

  const MAX_GARAGE_LEVEL = 5;

  // Escalating cost to upgrade garage from key level -> key level + 1
  const GARAGE_UPGRADE_COSTS = {
    1: 1500,   // Lv 1 -> 2
    2: 4500,   // Lv 2 -> 3
    3: 10000,  // Lv 3 -> 4
    4: 22000   // Lv 4 -> 5
  };

  // Engine-related performance parts (scales by 1.65x per tier; cosmetics stay unlocked)
  const PERF_PARTS = {
    engine: { label: 'Engine Block', basePrice: 800 },
    turbo:  { label: 'Twin Turbo',   basePrice: 650 },
    n2o:    { label: 'N2O Kit',      basePrice: 700 }
  };

  const NITRO_DRAIN_PER_SEC = 25;   // Tier 1 (100) = ~4s boost, Tier 5 (500) = ~20s
  const NITRO_REFILL_COST_PER_UNIT = 1.5;

  function getState() {
    if (!G.State) G.State = {};
    const S = G.State;
    S.player = S.player || {};
    if (typeof S.player.money !== 'number') S.player.money = 0;
    if (typeof S.garageLevel !== 'number') S.garageLevel = 1;
    if (typeof S.maxGarageLevel !== 'number') S.maxGarageLevel = MAX_GARAGE_LEVEL;
    return S;
  }

  function getActiveVehicle() {
    const S = getState();
    return S.player.inVehicle || null;
  }

  function showToast(msg) {
    if (typeof G.showToast === 'function') {
      G.showToast(msg);
      return;
    }
    const statusEl = document.getElementById('customs-status');
    if (statusEl) statusEl.textContent = msg;

    let el = document.getElementById('gta7-gp-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gta7-gp-toast';
      Object.assign(el.style, {
        position: 'fixed',
        top: '18px',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(10, 12, 18, 0.92)',
        color: '#fff',
        padding: '10px 18px',
        borderRadius: '999px',
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontWeight: '600',
        letterSpacing: '0.3px',
        border: '1px solid rgba(0, 229, 255, 0.45)',
        zIndex: '99999',
        pointerEvents: 'none',
        transition: 'opacity 0.25s ease',
        opacity: '0'
      });
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.style.opacity = '0';
    }, 2400);
  }

  function ensureVehiclePerf(veh) {
    if (!veh) return null;
    if (typeof veh.baseMaxSpeed !== 'number') veh.baseMaxSpeed = veh.maxSpeed || 1.1;
    if (typeof veh.engineTier !== 'number') veh.engineTier = 0;
    if (typeof veh.turboTier !== 'number') veh.turboTier = 0;

    // Preserve N2O if already installed via Customs or N2O tier
    if (veh.hasNitro && (!veh.n2oTier || veh.n2oTier <= 0)) {
      veh.n2oTier = 1;
      veh.maxNitro = 100;
      if (typeof veh.nitro !== 'number') veh.nitro = 100;
    }
    if (typeof veh.n2oTier !== 'number') veh.n2oTier = 0;

    if (veh.n2oTier > 0) {
      veh.hasNitro = true;
      veh.maxNitro = veh.n2oTier * 100;
      if (typeof veh.nitro !== 'number') veh.nitro = veh.maxNitro;
      if (veh.nitro > veh.maxNitro) veh.nitro = veh.maxNitro;
    } else {
      veh.hasNitro = false;
      veh.maxNitro = 0;
      veh.nitro = 0;
    }

    if (typeof veh.isBoosting !== 'boolean') veh.isBoosting = false;
    return veh;
  }

  function applyVehicleStats(veh) {
    ensureVehiclePerf(veh);
    const engineBonus = 1 + veh.engineTier * 0.12;
    const turboBonus = 1 + veh.turboTier * 0.08;
    veh.maxSpeed = veh.baseMaxSpeed * engineBonus * turboBonus;
    if (veh.n2oTier > 0) {
      veh.hasNitro = true;
      veh.maxNitro = veh.n2oTier * 100;
    }
  }

  function getPartPrice(partKey, targetTier) {
    const def = PERF_PARTS[partKey];
    if (!def) return 0;
    return Math.round(def.basePrice * Math.pow(1.65, Math.max(0, targetTier - 1)));
  }

  /* ------------------------------------------------------------------------
     Public API
     ------------------------------------------------------------------------ */
  const GP = {
    MAX_GARAGE_LEVEL,
    GARAGE_UPGRADE_COSTS,
    PERF_PARTS,
    ensureVehiclePerf,
    applyVehicleStats,
    getPartPrice,

    buyPerfUpgrade(veh, partKey) {
      const S = getState();
      const targetVeh = veh || getActiveVehicle();
      if (!targetVeh) {
        const msg = 'Get in a vehicle first.';
        showToast(msg);
        return { ok: false, msg };
      }
      const def = PERF_PARTS[partKey];
      if (!def) return { ok: false, msg: 'Unknown performance part.' };

      ensureVehiclePerf(targetVeh);
      const tierKey = partKey + 'Tier';
      const currentTier = targetVeh[tierKey] || 0;

      if (currentTier >= S.maxGarageLevel) {
        const msg = `${def.label} is already at MAX Tier ${S.maxGarageLevel}.`;
        showToast(msg);
        return { ok: false, msg };
      }

      if (currentTier >= S.garageLevel) {
        const msg = `Upgrade Garage to Lv ${S.garageLevel + 1} first to unlock ${def.label} Tier ${currentTier + 1}.`;
        showToast(msg);
        return { ok: false, msg };
      }

      const nextTier = currentTier + 1;
      const price = getPartPrice(partKey, nextTier);
      if (S.player.money < price) {
        const msg = `Need $${price.toLocaleString()} for ${def.label} Tier ${nextTier}.`;
        showToast(msg);
        return { ok: false, msg };
      }

      S.player.money -= price;
      targetVeh[tierKey] = nextTier;
      applyVehicleStats(targetVeh);

      // Upgrading N2O fills the newly installed/larger bottle once; drains with no auto-refill
      if (partKey === 'n2o') {
        targetVeh.hasNitro = true;
        targetVeh.maxNitro = nextTier * 100;
        targetVeh.nitro = targetVeh.maxNitro;
      }

      const msg = `${def.label} upgraded to Tier ${nextTier} (-$${price.toLocaleString()})`;
      showToast(msg);
      GP.refreshUI();
      return { ok: true, msg, tier: nextTier, price };
    },

    refillNitro(veh) {
      const S = getState();
      const targetVeh = veh || getActiveVehicle();
      if (!targetVeh) {
        const msg = 'Get in a vehicle first.';
        showToast(msg);
        return { ok: false, msg };
      }
      ensureVehiclePerf(targetVeh);

      if (!targetVeh.hasNitro || targetVeh.n2oTier <= 0) {
        const msg = 'Install an N2O Kit first.';
        showToast(msg);
        return { ok: false, msg };
      }

      const missing = (targetVeh.maxNitro || 100) - (targetVeh.nitro || 0);
      if (missing <= 1) {
        const msg = 'N2O tank is already full.';
        showToast(msg);
        return { ok: false, msg };
      }

      const cost = Math.ceil(missing * NITRO_REFILL_COST_PER_UNIT);
      if (S.player.money < cost) {
        const msg = `Need $${cost.toLocaleString()} to refill N2O.`;
        showToast(msg);
        return { ok: false, msg };
      }

      S.player.money -= cost;
      targetVeh.nitro = targetVeh.maxNitro;
      const msg = `N2O refilled (-$${cost.toLocaleString()})`;
      showToast(msg);
      GP.refreshUI();
      return { ok: true, msg, cost };
    },

    canUpgradeGarage(veh) {
      const S = getState();
      if (S.garageLevel >= S.maxGarageLevel) {
        return { ok: false, reason: 'Garage is at MAX level.' };
      }
      const targetVeh = veh || getActiveVehicle();
      if (!targetVeh) {
        return { ok: false, reason: 'Get in a vehicle to check Engine tier.' };
      }
      ensureVehiclePerf(targetVeh);

      // Engine must be maxed to the current garage level before advancing
      if (targetVeh.engineTier < S.garageLevel) {
        return {
          ok: false,
          reason: `Max Engine to Tier ${S.garageLevel} first (${targetVeh.engineTier}/${S.garageLevel}).`
        };
      }

      const cost = GARAGE_UPGRADE_COSTS[S.garageLevel] || 25000;
      if (S.player.money < cost) {
        return {
          ok: false,
          reason: `Need $${cost.toLocaleString()} to upgrade Garage.`
        };
      }

      return { ok: true, cost };
    },

    upgradeGarage(veh) {
      const S = getState();
      const targetVeh = veh || getActiveVehicle();
      const check = GP.canUpgradeGarage(targetVeh);
      if (!check.ok) {
        showToast(check.reason);
        return check;
      }

      S.player.money -= check.cost;
      S.garageLevel += 1;
      const msg = `Garage upgraded to Level ${S.garageLevel}! (-$${check.cost.toLocaleString()})`;
      showToast(msg);
      GP.refreshUI();
      return { ok: true, msg, level: S.garageLevel, cost: check.cost };
    },

    /* ----------------------------------------------------------------------
       Per-Frame N2O Boost & Drain (NO auto-replenish)
       ---------------------------------------------------------------------- */
    _emptyWarnCooldown: 0,
    updateNitro(dt, boostHeld) {
      const S = getState();
      const v = getActiveVehicle();
      if (!v) {
        GP.updateNitroHUD(null);
        return;
      }
      ensureVehiclePerf(v);

      if (GP._emptyWarnCooldown > 0) {
        GP._emptyWarnCooldown = Math.max(0, GP._emptyWarnCooldown - dt);
      }

      const isAir = v.type === 'plane' || v.type === 'jet' || v.type === 'helicopter';
      const moving = Math.abs(v.speed || 0) > 0.25;

      if (boostHeld && !isAir && v.hasNitro && v.n2oTier > 0 && moving) {
        if (v.nitro > 0) {
          v.nitro = Math.max(0, v.nitro - NITRO_DRAIN_PER_SEC * dt);
          const boostMult = 1.32 + v.n2oTier * 0.06;
          v.isBoosting = true;
          v.speed = Math.min(v.maxSpeed * boostMult, v.speed + 0.08 * dt * 60);

          if (v.nitro === 0) {
            v.isBoosting = false;
            showToast('N2O empty! Refill at Customs or Garage.');
            GP._emptyWarnCooldown = 2.0;
          }
        } else {
          v.isBoosting = false;
          if (GP._emptyWarnCooldown <= 0) {
            showToast('N2O empty! Refill at Customs or Garage.');
            GP._emptyWarnCooldown = 2.5;
          }
        }
      } else {
        v.isBoosting = false;
      }

      GP.updateNitroHUD(v);
    },

    /* ----------------------------------------------------------------------
       HUD Bar (auto-hidden when N2O not installed)
       ---------------------------------------------------------------------- */
    updateNitroHUD(veh) {
  let wrap = document.getElementById('gta7-nitro-hud');
  const isMobile = window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches;

  if (isMobile || !veh || !veh.hasNitro || !veh.n2oTier || veh.n2oTier <= 0) {
    if (wrap) wrap.style.display = 'none';
    return;
  }
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'gta7-nitro-hud';
        Object.assign(wrap.style, {
          position: 'fixed',
          right: '20px',
          bottom: '110px',
          width: '140px',
          background: 'rgba(10, 12, 18, 0.78)',
          border: '1px solid rgba(0, 229, 255, 0.5)',
          borderRadius: '8px',
          padding: '6px 8px',
          fontFamily: 'system-ui, sans-serif',
          zIndex: '9000',
          pointerEvents: 'none',
          userSelect: 'none'
        });
        wrap.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:#9beeff;margin-bottom:4px;">
            <span id="gta7-nitro-label">N2O T1</span>
            <span id="gta7-nitro-val">0%</span>
          </div>
          <div style="width:100%;height:7px;background:rgba(255,255,255,0.12);border-radius:4px;overflow:hidden;">
            <div id="gta7-nitro-fill" style="width:0%;height:100%;background:linear-gradient(90deg,#00a2ff,#00f6ff);transition:width 0.06s linear;"></div>
          </div>
        `;
        document.body.appendChild(wrap);
      }
      wrap.style.display = 'block';
      const maxCap = veh.maxNitro || veh.n2oTier * 100 || 100;
      const pct = Math.max(0, Math.min(100, Math.round(((veh.nitro || 0) / maxCap) * 100)));
      const label = document.getElementById('gta7-nitro-label');
      const fill = document.getElementById('gta7-nitro-fill');
      const val = document.getElementById('gta7-nitro-val');
      if (label) label.textContent = `N2O T${veh.n2oTier}`;
      if (fill) {
        fill.style.width = pct + '%';
        fill.style.background = pct <= 15
          ? 'linear-gradient(90deg,#ff3b30,#ff9500)'
          : 'linear-gradient(90deg,#00a2ff,#00f6ff)';
      }
      if (val) val.textContent = pct + '%';
    },

    /* ----------------------------------------------------------------------
       Garage Upgrade Modal (Press U or call GP.openUI())
       ---------------------------------------------------------------------- */
    openUI() {
      let modal = document.getElementById('gta7-garage-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'gta7-garage-modal';
        Object.assign(modal.style, {
          position: 'fixed',
          inset: '0',
          background: 'rgba(0,0,0,0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: '99990',
          fontFamily: 'system-ui, sans-serif'
        });
        modal.addEventListener('click', (e) => {
          if (e.target === modal) GP.closeUI();
        });
        document.body.appendChild(modal);
      }
      modal.style.display = 'flex';
      GP.refreshUI();
    },

    closeUI() {
      const modal = document.getElementById('gta7-garage-modal');
      if (modal) modal.style.display = 'none';
    },

    refreshUI() {
      const modal = document.getElementById('gta7-garage-modal');
      if (!modal || modal.style.display === 'none') return;

      const S = getState();
      const v = getActiveVehicle();
      if (v) ensureVehiclePerf(v);

      const garageCheck = GP.canUpgradeGarage(v);
      const nextGarageCost = GARAGE_UPGRADE_COSTS[S.garageLevel];
      const maxCap = v && v.hasNitro ? (v.maxNitro || v.n2oTier * 100 || 100) : 0;
      const refillCost = v && v.hasNitro && v.n2oTier > 0
        ? Math.ceil(Math.max(0, maxCap - (v.nitro || 0)) * NITRO_REFILL_COST_PER_UNIT)
        : 0;

      const partRows = Object.keys(PERF_PARTS).map((key) => {
        const def = PERF_PARTS[key];
        const tier = v ? (v[key + 'Tier'] || 0) : 0;
        const nextTier = tier + 1;
        const locked = tier >= S.garageLevel && tier < S.maxGarageLevel;
        const maxed = tier >= S.maxGarageLevel;
        const price = getPartPrice(key, nextTier);

        const btnText = maxed
          ? 'MAX'
          : locked
            ? `Locked (Lv ${S.garageLevel + 1})`
            : `Upgrade $${price.toLocaleString()}`;

        const disabled = !v || maxed || locked || S.player.money < price;

        return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.08);">
            <div>
              <div style="font-weight:700;color:#fff;font-size:14px;">${def.label}</div>
              <div style="font-size:12px;color:#9aa4b2;">Tier ${tier} / ${S.maxGarageLevel}</div>
            </div>
            <button data-gp-part="${key}" ${disabled ? 'disabled' : ''} style="padding:7px 12px;border-radius:6px;border:none;font-weight:600;font-size:12px;cursor:${disabled ? 'not-allowed' : 'pointer'};background:${disabled ? '#2a303c' : '#00b8d9'};color:${disabled ? '#6b7280' : '#071018'};">
              ${btnText}
            </button>
          </div>
        `;
      }).join('');

      modal.innerHTML = `
        <div style="width:min(92vw,420px);background:#0f131b;border:1px solid rgba(0,229,255,0.35);border-radius:12px;padding:18px;color:#fff;box-shadow:0 18px 48px rgba(0,0,0,0.6);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div>
              <div style="font-size:18px;font-weight:800;">Garage Level ${S.garageLevel} / ${S.maxGarageLevel}</div>
              <div style="font-size:12px;color:#7ce8ff;">Cash: $${S.player.money.toLocaleString()} • ${v ? v.name : 'No Vehicle'}</div>
            </div>
            <button id="gp-close-btn" style="background:transparent;border:1px solid rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:4px 10px;cursor:pointer;">✕</button>
          </div>

          ${!v ? `<div style="padding:10px;background:rgba(255,193,7,0.12);border:1px solid rgba(255,193,7,0.35);border-radius:8px;font-size:12px;color:#ffe082;margin-bottom:10px;">Enter a vehicle to upgrade performance parts or refill N2O.</div>` : ''}

          <div style="margin-bottom:12px;">
            ${partRows}
          </div>

          <div style="display:flex;gap:8px;margin-top:12px;">
            <button id="gp-refill-btn" ${!v || !v.hasNitro || v.n2oTier <= 0 || refillCost <= 0 || S.player.money < refillCost ? 'disabled' : ''} style="flex:1;padding:10px;border-radius:8px;border:none;font-weight:700;font-size:13px;cursor:${!v || !v.hasNitro || v.n2oTier <= 0 || refillCost <= 0 || S.player.money < refillCost ? 'not-allowed' : 'pointer'};background:${!v || !v.hasNitro || v.n2oTier <= 0 || refillCost <= 0 || S.player.money < refillCost ? '#2a303c' : '#10b981'};color:#05140e;">
              ${v && v.hasNitro && v.n2oTier > 0 ? (refillCost > 0 ? `Refill N2O ($${refillCost.toLocaleString()})` : 'N2O Full') : 'No N2O Installed'}
            </button>
          </div>

          <button id="gp-garage-up-btn" ${!garageCheck.ok ? 'disabled' : ''} style="width:100%;margin-top:10px;padding:11px;border-radius:8px;border:none;font-weight:800;font-size:13px;cursor:${!garageCheck.ok ? 'not-allowed' : 'pointer'};background:${!garageCheck.ok ? '#2a303c' : 'linear-gradient(90deg,#f59e0b,#ef4444)'};color:${!garageCheck.ok ? '#8b95a5' : '#fff'};">
            ${S.garageLevel >= S.maxGarageLevel
              ? 'Garage Maxed Out'
              : garageCheck.ok
                ? `Upgrade Garage to Lv ${S.garageLevel + 1} ($${nextGarageCost.toLocaleString()})`
                : garageCheck.reason}
          </button>

          <div style="margin-top:10px;font-size:11px;color:#7b8494;text-align:center;">
            Cosmetics (paint, neon, spoilers) remain unlocked at all garage levels.
          </div>
        </div>
      `;

      modal.querySelector('#gp-close-btn').onclick = () => GP.closeUI();
      modal.querySelectorAll('[data-gp-part]').forEach((btn) => {
        btn.onclick = () => GP.buyPerfUpgrade(getActiveVehicle(), btn.getAttribute('data-gp-part'));
      });
      const refillBtn = modal.querySelector('#gp-refill-btn');
      if (refillBtn) refillBtn.onclick = () => GP.refillNitro(getActiveVehicle());
      const garageBtn = modal.querySelector('#gp-garage-up-btn');
      if (garageBtn) garageBtn.onclick = () => GP.upgradeGarage(getActiveVehicle());
    }
  };

  G.GarageProgression = GP;

  // Track Space key for N2O Boost + U key to open Garage Progression panel
  // (leaves G free for Throw Grenade!)
  const heldKeys = new Set();
  window.addEventListener('keydown', (e) => {
    heldKeys.add(e.code);
    if (e.code === 'KeyU' && !e.repeat) {
      const modal = document.getElementById('gta7-garage-modal');
      if (modal && modal.style.display === 'flex') GP.closeUI();
      else GP.openUI();
    }
  });
  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
  });

  // Also hook existing #btn-upgrade-customs button if present
  const existingUpgradeBtn = document.getElementById('btn-upgrade-customs');
  if (existingUpgradeBtn) {
    existingUpgradeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      GP.openUI();
    });
  }

  // Self-running lightweight N2O loop (no auto-refill)
  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    const S = getState();
    const boostHeld = heldKeys.has('Space') || Boolean(S.mobileNitroHeld);
    GP.updateNitro(dt, boostHeld);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
