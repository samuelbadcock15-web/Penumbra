window.GTA7 = window.GTA7 || {};

(function () {
  const GUN_CATALOG = [
    { id: 'pistol', label: '9mm Pistol', cost: 400, kind: 'weapon', color: 0x94a3b8, len: 1.1, h: 0.7 },
    { id: 'shotgun', label: 'Pump Shotgun', cost: 1200, kind: 'weapon', color: 0xf97316, len: 2.1, h: 0.55 },
    { id: 'rifle', label: 'M4 Carbine', cost: 2500, kind: 'weapon', color: 0x38bdf8, len: 2.3, h: 0.65 },
    { id: 'sniper', label: 'Heavy Sniper', cost: 4200, kind: 'weapon', color: 0xf43f5e, len: 2.9, h: 0.55 },
    { id: 'rpg', label: 'RPG-7 Launcher', cost: 6500, kind: 'weapon', color: 0xfacc15, len: 2.8, h: 0.9 },
    { id: 'armor', label: 'Kevlar Armor (+100)', cost: 500, kind: 'armor', color: 0x22d3ee, len: 1.5, h: 1.6 },
    { id: 'frag', label: 'Frag Grenades (+3)', cost: 300, kind: 'throwable', color: 0x22c55e, len: 0.8, h: 0.9 },
    { id: 'flash', label: 'Flashbangs (+3)', cost: 250, kind: 'throwable', color: 0xe0f2fe, len: 0.8, h: 0.9 },
    { id: 'smoke', label: 'Smoke Grenades (+3)', cost: 250, kind: 'throwable', color: 0xcbd5e1, len: 0.8, h: 0.9 }
  ];

  const STYLE_CATALOG = [
    { id: 'suit', label: 'Executive Stealth Suit', cost: 350, kind: 'outfit', outfitKey: 'suit', color: 0x38bdf8, len: 1.4, h: 1.7 },
    { id: 'street', label: 'Vice Neon Streetwear', cost: 350, kind: 'outfit', outfitKey: 'street', color: 0xff2a85, len: 1.4, h: 1.7 },
    { id: 'tactical', label: 'Ops Combat Gear', cost: 350, kind: 'outfit', outfitKey: 'tactical', color: 0x4ade80, len: 1.4, h: 1.7 },
    { id: 'casual', label: 'Miami Linen Resort', cost: 350, kind: 'outfit', outfitKey: 'casual', color: 0xf59e0b, len: 1.4, h: 1.7 },
    { id: 'hair_black', label: 'Fade Cut (Jet Black)', cost: 150, kind: 'hair', hairHex: 0x090d16, color: 0x94a3b8, len: 1.1, h: 0.85 },
    { id: 'hair_blonde', label: 'Bleached Blonde Crop', cost: 150, kind: 'hair', hairHex: 0xfacc15, color: 0xfacc15, len: 1.1, h: 0.85 },
    { id: 'hair_neon', label: 'Neon Vice Mullet', cost: 200, kind: 'hair', hairHex: 0xff2a85, color: 0xff2a85, len: 1.1, h: 0.85 },
    { id: 'hair_copper', label: 'Copper Taper', cost: 150, kind: 'hair', hairHex: 0xd97706, color: 0xd97706, len: 1.1, h: 0.85 }
  ];

  const SHOP_CATALOG = [
    { id: 'snack_50', label: 'Sprunk & EgoChaser (+50 HP)', cost: 40, kind: 'snack', heal: 50, color: 0x34d399, len: 1.3, h: 1.1 },
    { id: 'snack_100', label: 'First-Aid Medkit (+100 HP)', cost: 90, kind: 'snack', heal: 100, color: 0xf43f5e, len: 1.4, h: 1.1 },
    { id: 'snack_50_b', label: 'Sprunk & EgoChaser (+50 HP)', cost: 40, kind: 'snack', heal: 50, color: 0x38bdf8, len: 1.3, h: 1.1 },
    { id: 'snack_100_b', label: 'First-Aid Medkit (+100 HP)', cost: 90, kind: 'snack', heal: 100, color: 0xfacc15, len: 1.4, h: 1.1 }
  ];

  const STORE_BUILDINGS = [
    { name: 'AMMU-NATION DOWNTOWN', modal: 'gunstore', x: -200, z: -134, w: 46, d: 42 },
    { name: 'AMMU-NATION WESTSIDE DEPOT', modal: 'gunstore', x: -2300, z: 300, w: 62, d: 56 },
    { name: 'COASTAL GUARD ARMORY', modal: 'gunstore', x: -4515, z: 720, w: 68, d: 62 },
    { name: 'VICE STYLE HAIR & CLOTHING', modal: 'style', x: -200, z: 135, w: 46, d: 42 },
    { name: '24/7 SUPERMARKET', modal: 'shop', x: 0, z: -66, w: 44, d: 40 },
    { name: 'SURF & SWAMP GENERAL STORE', modal: 'shop', x: -4515, z: 1715, w: 62, d: 56 }
  ];

  const WallShop = {
    displays: [],
    nearest: null,
    statusBanner: null,
    statusTimer: 0,
    initialized: false
  };

  function ensureStatusBanner() {
    if (WallShop.statusBanner) return WallShop.statusBanner;
    const hud = document.getElementById('hud');
    if (!hud) return null;

    const el = document.createElement('div');
    el.id = 'wall-shop-toast';
    el.style.cssText = [
      'position:fixed',
      'bottom:92px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(9,15,34,0.92)',
      'border:2px solid #38bdf8',
      'color:#fef08a',
      'padding:8px 18px',
      'border-radius:10px',
      'font-family:monospace',
      'font-size:13px',
      'font-weight:800',
      'letter-spacing:0.6px',
      'z-index:26',
      'pointer-events:none',
      'display:none',
      'box-shadow:0 8px 24px rgba(0,0,0,0.65)'
    ].join(';');
    hud.appendChild(el);
    WallShop.statusBanner = el;
    return el;
  }

  function showToast(text, borderHex = '#38bdf8') {
    const el = ensureStatusBanner();
    if (!el) return;
    el.style.borderColor = borderHex;
    el.textContent = text;
    el.style.display = 'block';
    WallShop.statusTimer = 150;
  }

  function buildWallMount(item, worldX, worldY, worldZ, rotY, facingX, facingZ) {
    const S = GTA7.State;
    const group = new THREE.Group();
    group.position.set(worldX, worldY, worldZ);
    group.rotation.y = rotY;

    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.75
    });
    const trimMat = new THREE.MeshBasicMaterial({ color: item.color });
    const propMat = new THREE.MeshStandardMaterial({
      color: item.color,
      roughness: 0.25,
      metalness: 0.8
    });

    const backing = new THREE.Mesh(new THREE.BoxGeometry(item.len + 0.9, item.h + 0.8, 0.28), plateMat);
    backing.castShadow = true;
    group.add(backing);

    const border = new THREE.Mesh(new THREE.BoxGeometry(item.len + 1.05, 0.14, 0.34), trimMat);
    border.position.y = -(item.h + 0.8) / 2 - 0.06;
    group.add(border);

    if (item.kind === 'weapon') {
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(item.len * 0.72, item.h * 0.45, 0.35), propMat);
      receiver.position.set(-item.len * 0.08, 0.05, 0.22);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(item.len * 0.45, item.h * 0.2, 0.22), plateMat);
      barrel.position.set(item.len * 0.24, 0.1, 0.24);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.26, item.h * 0.48, 0.24), plateMat);
      grip.position.set(-item.len * 0.24, -item.h * 0.3, 0.22);
      grip.rotation.z = 0.25;
      group.add(receiver, barrel, grip);
    } else if (item.kind === 'armor' || item.kind === 'outfit') {
      const vest = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 0.36), propMat);
      vest.position.set(0, 0, 0.24);
      const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.45, 0.4), plateMat);
      strapL.position.set(-0.34, 0.65, 0.25);
      const strapR = strapL.clone();
      strapR.position.x = 0.34;
      group.add(vest, strapL, strapR);
    } else if (item.kind === 'hair') {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.82, 0.45), plateMat);
      head.position.set(0, -0.05, 0.22);
      const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.52), propMat);
      hairCap.position.set(0, 0.32, 0.23);
      group.add(head, hairCap);
    } else {
      [-0.26, 0, 0.26].forEach((ox) => {
        const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10), propMat);
        pack.position.set(ox, 0, 0.24);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.14), plateMat);
        cap.position.set(ox, 0.2, 0.24);
        group.add(pack, cap);
      });
    }

    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: item.color, side: THREE.DoubleSide })
    );
    floorRing.rotation.x = -Math.PI / 2;
    const spotX = worldX + facingX * 2.2;
    const spotZ = worldZ + facingZ * 2.2;
    floorRing.position.set(spotX, 0.28, spotZ);
    floorRing.raycast = () => {};

    S.scene.add(group);
    S.scene.add(floorRing);
    if (Array.isArray(S.aimTargets)) {
      S.aimTargets.push(group);
    }

    const entry = {
      item,
      mesh: group,
      trimMat,
      floorRing,
      spotX,
      spotZ,
      radius: 3.1
    };
    group.userData.wallShopItem = entry;
    WallShop.displays.push(entry);
  }

  function catalogForModal(modal) {
    if (modal === 'gunstore') return GUN_CATALOG;
    if (modal === 'style') return STYLE_CATALOG;
    if (modal === 'shop') return SHOP_CATALOG;
    return [];
  }

  function populateWallShops() {
    const S = GTA7.State;
    if (!S || !S.scene || WallShop.initialized) return;
    WallShop.initialized = true;

    const targetModals = new Set(STORE_BUILDINGS.map((b) => b.modal));
    if (Array.isArray(S.interactiveSpots)) {
      for (let i = S.interactiveSpots.length - 1; i >= 0; i--) {
        if (targetModals.has(S.interactiveSpots[i].modal)) {
          S.interactiveSpots.splice(i, 1);
        }
      }
    }

    const wallThick = 1.6;
    STORE_BUILDINGS.forEach((store) => {
      const items = catalogForModal(store.modal);
      if (!items.length) return;

      const halfW = store.w / 2;
      const halfD = store.d / 2;
      const wallY = 4.6;

      const splitIdx = Math.ceil(items.length / 2);
      const northItems = items.slice(0, splitIdx);
      const southItems = items.slice(splitIdx);

      northItems.forEach((item, idx) => {
        const span = store.w - 8;
        const offsetX =
          northItems.length > 1
            ? -span / 2 + (span / (northItems.length - 1)) * idx
            : 0;
        buildWallMount(
          item,
          store.x + offsetX,
          wallY,
          store.z - halfD + wallThick + 0.16,
          0,
          0,
          1
        );
      });

      southItems.forEach((item, idx) => {
        const span = store.w - 10;
        const offsetX =
          southItems.length > 1
            ? -span / 2 + (span / (southItems.length - 1)) * idx
            : 0;
        buildWallMount(
          item,
          store.x + offsetX,
          wallY,
          store.z + halfD - wallThick - 0.16,
          Math.PI,
          0,
          -1
        );
      });
    });
  }

  function applyOutfit(p, key) {
    const palettes = {
      suit: { jacket: 0x0f172a, accent: 0x38bdf8, pants: 0x090d16 },
      street: { jacket: 0xff2a85, accent: 0xfacc15, pants: 0x1e293b },
      tactical: { jacket: 0x14532d, accent: 0x4ade80, pants: 0x052e16 },
      casual: { jacket: 0xf8fafc, accent: 0x0284c7, pants: 0xd97706 }
    };
    const pal = palettes[key];
    const mats = p.mesh && p.mesh.userData && p.mesh.userData.materials;
    if (mats && pal) {
      mats[1].color.setHex(pal.jacket);
      mats[2].color.setHex(pal.accent);
      mats[3].color.setHex(pal.pants);
    }
  }

  function applyHair(p, hairHex) {
    const head = p.mesh && p.mesh.userData && p.mesh.userData.rig && p.mesh.userData.rig.headGroup;
    if (!head) return;
    head.children.forEach((child, idx) => {
      if ((idx === 1 || idx === 2) && child.material && child.material.color) {
        child.material.color.setHex(hairHex);
      }
    });
  }

  function purchaseWallItem(entry) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !entry || !entry.item) return false;

    const item = entry.item;
    p.fireCooldown = Math.max(p.fireCooldown || 0, 18);

    if (p.money < item.cost) {
      showToast(
        `Need $${item.cost.toLocaleString()} for ${item.label} (Cash: $${p.money.toLocaleString()})`,
        '#f43f5e'
      );
      if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
        GTA7.Audio.playUiChime(false);
      }
      return true;
    }

    p.money -= item.cost;

    if (item.kind === 'armor') {
      p.armor = 100;
      showToast(`Equipped Kevlar Armor (+100) — $${item.cost.toLocaleString()}`, '#f43f5e');
    } else if (item.kind === 'throwable') {
      p.throwables = p.throwables || {};
      p.throwables[item.id] = (p.throwables[item.id] || 0) + 3;
      p.currentThrowable = item.id;
      showToast(`Stocked +3 ${item.label} — $${item.cost.toLocaleString()}`, '#f43f5e');
    } else if (item.kind === 'weapon') {
      if (!Array.isArray(p.weapons)) p.weapons = ['fists'];
      if (!p.weapons.includes(item.id)) p.weapons.push(item.id);
      p.currentWeapon = item.id;
      p.fireCooldown = 18;
      showToast(`Bought & Equipped ${item.label} — $${item.cost.toLocaleString()}`, '#f43f5e');
    } else if (item.kind === 'outfit') {
      applyOutfit(p, item.outfitKey);
      p.wantedLevel = Math.max(0, p.wantedLevel - 2);
      S.pendingDispatch = null;
      showToast(`Equipped ${item.label}! (-2 Stars) — $${item.cost.toLocaleString()}`, '#c084fc');
    } else if (item.kind === 'hair') {
      applyHair(p, item.hairHex);
      p.wantedLevel = Math.max(0, p.wantedLevel - 1);
      showToast(`Applied ${item.label}! (-1 Star) — $${item.cost.toLocaleString()}`, '#c084fc');
    } else if (item.kind === 'snack') {
      p.health = Math.min(p.maxHealth, p.health + item.heal);
      showToast(`Grabbed ${item.label} — $${item.cost.toLocaleString()}`, '#34d399');
    }

    if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
      GTA7.Audio.playUiChime(true);
    }
    return true;
  }

  function findNearestDisplay() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.inVehicle || p.isFreefalling || p.activeModal) return null;

    let best = null;
    let bestDist = Infinity;
    for (const d of WallShop.displays) {
      const dist = Math.hypot(p.x - d.spotX, p.z - d.spotZ);
      if (dist < d.radius && dist < bestDist) {
        best = d;
        bestDist = dist;
      }
    }
    return best;
  }

  function updateWallHighlights() {
    const S = GTA7.State;
    const p = S && S.player;
    WallShop.nearest = findNearestDisplay();

    if (WallShop.statusTimer > 0) {
      WallShop.statusTimer--;
      if (WallShop.statusTimer === 0 && WallShop.statusBanner) {
        WallShop.statusBanner.style.display = 'none';
      }
    }

    for (const d of WallShop.displays) {
      const isNear = d === WallShop.nearest;
      const owned =
        d.item.kind === 'weapon' && p && Array.isArray(p.weapons) && p.weapons.includes(d.item.id);

      const pulse = isNear ? 1.15 + Math.sin(performance.now() * 0.01) * 0.12 : owned ? 1.04 : 1.0;
      d.mesh.scale.setScalar(pulse);
    }

    const banner = document.getElementById('prompt-banner');
    if (banner && WallShop.nearest && !p.activeModal && !p.isFreefalling && !p.inVehicle) {
      const it = WallShop.nearest.item;
      banner.textContent = `Press [R] or Click Wall Display: ${it.label} ($${it.cost.toLocaleString()})`;
      banner.classList.remove('hidden');
    }
  }

  window.addEventListener('pointerdown', (e) => {
    const S = GTA7.State;
    const p = S && S.player;
    const cam = S && S.camera;
    if (!p || !cam || !window.THREE || p.inVehicle || p.isFreefalling || p.activeModal) return;
    if (WallShop.displays.length === 0) return;

    const wrap = document.getElementById('canvas-container');
    const canvas = wrap ? wrap.querySelector('canvas') : null;
    const rect = canvas ? canvas.getBoundingClientRect() : null;
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cam);

    const roots = WallShop.displays.map((d) => d.mesh);
    const hits = raycaster.intersectObjects(roots, true);
    for (const h of hits) {
      let obj = h.object;
      while (obj && !obj.userData?.wallShopItem) {
        obj = obj.parent;
      }
      if (obj && obj.userData.wallShopItem) {
        const entry = obj.userData.wallShopItem;
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        if (Math.hypot(p.x - entry.spotX, p.z - entry.spotZ) <= entry.radius + 2.5) {
          purchaseWallItem(entry);
        } else {
          p.fireCooldown = Math.max(p.fireCooldown || 0, 12);
          showToast(
            `Walk closer to ${entry.item.label} on the wall ($${entry.item.cost.toLocaleString()})`
          );
        }
        break;
      }
    }
  }, true);

  if (typeof GTA7.firePlayerWeapon === 'function') {
    const origFire = GTA7.firePlayerWeapon;
    GTA7.firePlayerWeapon = function () {
      const p = GTA7.State && GTA7.State.player;
      if (!p || p.activeModal || (p.fireCooldown || 0) > 0) return;
      return origFire.apply(this, arguments);
    };
  }

  if (typeof GTA7.initWorld === 'function') {
    const origInitWorld = GTA7.initWorld;
    GTA7.initWorld = function () {
      const res = origInitWorld.apply(this, arguments);
      populateWallShops();
      return res;
    };
  }

  if (typeof GTA7.handleInteract === 'function') {
    const origHandleInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const nearest = findNearestDisplay();
      if (nearest) {
        purchaseWallItem(nearest);
        return;
      }
      return origHandleInteract.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origUpdateStreetLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origUpdateStreetLife.apply(this, arguments);
      if (!WallShop.initialized && GTA7.State && GTA7.State.scene) {
        populateWallShops();
      }
      updateWallHighlights();
      return res;
    };
  }
})();
