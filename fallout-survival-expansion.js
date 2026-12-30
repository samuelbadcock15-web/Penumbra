window.GTA7 = window.GTA7 || {};

(function () {
  if (window.GTA7._falloutExpansionLoaded) return;
  window.GTA7._falloutExpansionLoaded = true;

  const STORAGE_KEY = 'gta7_fallout_survival_bank_v1';

  const CFG = {
    carryWeightMax: 100,
    storageRooms: [
      { id: 'storage_west', name: 'ARCHIVE STORAGE WEST', x: -155, z: -134, icon: 'scroll' },
      { id: 'storage_east', name: 'ARCHIVE STORAGE EAST', x: -245, z: -134, icon: 'scroll' },
      { id: 'salvage_depot_1', name: 'SALVAGE ANNEX NORTH', x: 145, z: -66, icon: 'scroll' },
      { id: 'salvage_depot_2', name: 'SALVAGE ANNEX SOUTH', x: -145, z: 135, icon: 'scroll' }
    ],
    pipBoySquare: { x: -80, z: 95, radius: 10 },
    kioskInteractRadius: 34,
    linkProcessMs: 1400,
    fogSpreadSpeed: 0.004,
    fogMaxDensity: 0.022,
    turretRange: 85,
    turretCooldown: 28
  };

  const JUNK_CATALOG = [
    { id: 'desk_fan', name: 'Desk Fan', weight: 6, parts: { steel: 2, gears: 2, screws: 1 } },
    { id: 'typewriter', name: 'Carlisle Typewriter', weight: 8, parts: { steel: 3, gears: 3, springs: 2 } },
    { id: 'duct_tape', name: 'Duct Tape Roll', weight: 2, parts: { adhesive: 3, cloth: 1 } },
    { id: 'hot_plate', name: 'Hot Plate', weight: 7, parts: { circuitry: 2, copper: 2, steel: 2 } },
    { id: 'alarm_clock', name: 'Alarm Clock', weight: 3, parts: { aluminum: 2, springs: 2, glass: 1 } },
    { id: 'wrench_kit', name: 'Adjustable Wrench', weight: 4, parts: { steel: 3, gears: 1 } },
    { id: 'fuse_box', name: 'Fuse Relay', weight: 5, parts: { circuitry: 3, copper: 2, rubber: 1 } },
    { id: 'wood_crate_scrap', name: 'Timber Plank Bundle', weight: 12, parts: { wood: 8, nails_steel: 1 } }
  ];

  const BUILD_BLUEPRINTS = {
    wall: {
      label: 'Scrap Wall',
      cost: { steel: 6, wood: 4 },
      hp: 350,
      w: 10,
      h: 7,
      d: 1.6
    },
    shelter: {
      label: 'Rad Shelter',
      cost: { steel: 14, wood: 10, rubber: 4, adhesive: 3 },
      hp: 900,
      w: 18,
      h: 10,
      d: 18
    },
    turret: {
      label: 'Auto Turret',
      cost: { steel: 8, gears: 4, springs: 3, circuitry: 3 },
      hp: 260,
      w: 3.2,
      h: 5.5,
      d: 3.2
    }
  };

  const DEFAULT_COMPONENTS = {
    steel: 12,
    gears: 4,
    springs: 4,
    circuitry: 2,
    adhesive: 4,
    rubber: 4,
    aluminum: 2,
    wood: 10,
    copper: 2,
    glass: 2,
    cloth: 2,
    screws: 2
  };

  const KIOSK_TABS = ['LOOT', 'LINK', 'BANK', 'SCRAP'];

  const State = {
    carryWeightMax: CFG.carryWeightMax,
    inventory: [],
    savedBank: [],
    components: { ...DEFAULT_COMPONENTS },
    kiosks: [],
    screenMeshes: [],
    activeTab: 'LOOT',
    linkOriginRoomId: null,
    linkPairs: [],
    pendingLink: null,
    pipBoyPickedUp: false,
    pipBoyBeacon: null,
    pipBoyWristMesh: null,
    pipBoyOpen: false,
    pipBoyTab: 'SCRAP',
    buildMode: null,
    placedStructures: [],
    cataclysmTriggered: false,
    fogProgress: 0,
    fogCleared: false,
    zombieNightActive: false,
    zombieBackup: new WeakMap(),
    pipBoyEl: null,
    hudBtnEl: null,
    builtRooms: false,
    uiBound: false,
    lastTickMs: 0
  };

  function pairKey(a, b) {
    return [a, b].sort().join('::');
  }

  function areRoomsLinked(a, b) {
    if (!a || !b || a === b) return false;
    return State.linkPairs.includes(pairKey(a, b));
  }

  function getLinkedRoomsFor(roomId) {
    const set = new Set();
    for (const key of State.linkPairs) {
      const [a, b] = key.split('::');
      if (a === roomId && b) set.add(b);
      if (b === roomId && a) set.add(a);
    }
    return [...set];
  }

  function saveBankToStorage() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          savedBank: State.savedBank,
          components: State.components,
          linkPairs: State.linkPairs,
          pipBoyPickedUp: State.pipBoyPickedUp,
          cataclysmTriggered: State.cataclysmTriggered,
          fogCleared: State.fogCleared
        })
      );
    } catch (_) {}
  }

  function loadBankFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.savedBank)) State.savedBank = parsed.savedBank;
      if (parsed.components && typeof parsed.components === 'object') {
        State.components = { ...DEFAULT_COMPONENTS, ...parsed.components };
      }
      if (Array.isArray(parsed.linkPairs)) State.linkPairs = parsed.linkPairs;
      if (typeof parsed.pipBoyPickedUp === 'boolean') State.pipBoyPickedUp = parsed.pipBoyPickedUp;
      if (typeof parsed.cataclysmTriggered === 'boolean') State.cataclysmTriggered = parsed.cataclysmTriggered;
      if (typeof parsed.fogCleared === 'boolean') State.fogCleared = parsed.fogCleared;
    } catch (_) {}
  }

  loadBankFromStorage();

  function getCarryWeight() {
    return State.inventory.reduce((sum, item) => sum + (item.weight || 0), 0);
  }

  function toast(text) {
    const el = document.getElementById('prompt-banner');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  function makeItemInstance(item) {
    return {
      ...item,
      uid: `${item.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    };
  }

  function depositItemToBank(item) {
    State.savedBank.push(makeItemInstance(item));
    saveBankToStorage();
  }

  function startKioskLink(roomId) {
    State.linkOriginRoomId = roomId;
    State.pendingLink = null;
    State.activeTab = 'LINK';
    toast('START LINK: Drive to another kiosk and click FINISH LINK');
    redrawAllKiosks();
  }

  function cancelKioskLink() {
    State.linkOriginRoomId = null;
    State.pendingLink = null;
    toast('Link cancelled');
    redrawAllKiosks();
  }

  function finishKioskLink(targetRoomId) {
    const originId = State.linkOriginRoomId;
    if (!originId || originId === targetRoomId) return;
    if (State.pendingLink) return;
    State.pendingLink = {
      fromId: originId,
      toId: targetRoomId,
      finishAtMs: performance.now() + CFG.linkProcessMs
    };
    toast('PROCESSING KIOSK LINK...');
    redrawAllKiosks();
  }

  function completePendingLink() {
    const pending = State.pendingLink;
    if (!pending) return;
    const key = pairKey(pending.fromId, pending.toId);
    if (!State.linkPairs.includes(key)) {
      State.linkPairs.push(key);
    }
    State.linkOriginRoomId = null;
    State.pendingLink = null;
    saveBankToStorage();
    toast('KIOSKS LINKED — SHARED NETWORK ONLINE');
    redrawAllKiosks();
    renderPipBoy();
  }

  function redrawKioskScreen(kiosk) {
    if (!kiosk || !kiosk.canvas || !kiosk.texture) return;
    const ctx = kiosk.canvas.getContext('2d');
    const w = kiosk.canvas.width;
    const h = kiosk.canvas.height;
    const now = performance.now();

    ctx.fillStyle = '#05101f';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    const linkedPeers = getLinkedRoomsFor(kiosk.roomId);
    const isProcessing = Boolean(
      State.pendingLink &&
        (State.pendingLink.fromId === kiosk.roomId || State.pendingLink.toId === kiosk.roomId)
    );

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 32px monospace';
    ctx.fillText(`PC // ${kiosk.name}`, 38, 66);

    ctx.fillStyle = isProcessing ? '#facc15' : linkedPeers.length ? '#4ade80' : '#94a3b8';
    ctx.font = 'bold 22px monospace';
    const statusLabel = isProcessing
      ? 'STATUS: PROCESSING...'
      : linkedPeers.length
      ? `STATUS: LINKED (${linkedPeers.length})`
      : 'STATUS: STANDALONE';
    ctx.fillText(
      `${statusLabel}  |  BANK: ${State.savedBank.length}  |  CARRY: ${getCarryWeight()}/${State.carryWeightMax} WT`,
      38,
      104
    );

    kiosk.hitRegions = { tabs: [], collectAll: null, rows: [], linkPrimary: null, linkSecondary: null, scrapAll: null };
    const tabGap = 14;
    const tabW = (w - 76 - tabGap * (KIOSK_TABS.length - 1)) / KIOSK_TABS.length;
    const tabY = 124;
    const tabH = 56;

    KIOSK_TABS.forEach((tab, i) => {
      const tx = 38 + i * (tabW + tabGap);
      const active = State.activeTab === tab;
      ctx.fillStyle = active ? '#0284c7' : '#0f172a';
      ctx.fillRect(tx, tabY, tabW, tabH);
      ctx.strokeStyle = active ? '#7dd3fc' : '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(tx, tabY, tabW, tabH);
      ctx.fillStyle = active ? '#ffffff' : '#94a3b8';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(tab, tx + tabW * 0.25, tabY + 37);
      kiosk.hitRegions.tabs.push({ tab, x: tx, y: tabY, bw: tabW, bh: tabH });
    });

    const bodyTop = 204;

    if (State.activeTab === 'LOOT') {
      const allBtn = { x: w - 300, y: bodyTop, bw: 262, bh: 62 };
      kiosk.hitRegions.collectAll = allBtn;
      ctx.fillStyle = kiosk.stock.length ? '#22c55e' : '#1e293b';
      ctx.fillRect(allBtn.x, allBtn.y, allBtn.bw, allBtn.bh);
      ctx.fillStyle = kiosk.stock.length ? '#052e16' : '#64748b';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('COLLECT ALL', allBtn.x + 34, allBtn.y + 41);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('AVAILABLE SALVAGE', 38, bodyTop + 40);

      if (!kiosk.stock.length) {
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 34px monospace';
        ctx.fillText('ALL STOCK BANKED', 38, bodyTop + 130);
      } else {
        const startY = bodyTop + 82;
        const rowH = 82;
        kiosk.stock.slice(0, 6).forEach((item, idx) => {
          const ry = startY + idx * rowH;
          ctx.fillStyle = 'rgba(15,23,42,0.92)';
          ctx.fillRect(38, ry, w - 76, rowH - 10);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 28px monospace';
          ctx.fillText(`${item.name} (${item.weight} WT)`, 54, ry + 45);

          const bx = w - 245;
          const by = ry + 10;
          const bw = 190;
          const bh = 52;
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 3;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 24px monospace';
          ctx.fillText('COLLECT', bx + 36, by + 35);
          kiosk.hitRegions.rows.push({ action: 'collect', index: idx, x: bx, y: by, bw, bh });
        });
      }
    } else if (State.activeTab === 'LINK') {
      const originRoom = CFG.storageRooms.find((r) => r.id === State.linkOriginRoomId);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 28px monospace';
      ctx.fillText('KIOSK NETWORK LINKER', 38, bodyTop + 36);

      if (State.pendingLink) {
        const rem = Math.max(0, (State.pendingLink.finishAtMs - now) / CFG.linkProcessMs);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 34px monospace';
        ctx.fillText('PROCESSING LINK...', 38, bodyTop + 115);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.strokeRect(38, bodyTop + 145, w - 76, 46);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(42, bodyTop + 149, (w - 84) * (1 - rem), 38);
      } else if (!State.linkOriginRoomId) {
        const btn = { x: 38, y: bodyTop + 72, bw: 330, bh: 74 };
        kiosk.hitRegions.linkPrimary = { action: 'start', ...btn };
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 30px monospace';
        ctx.fillText('START LINK', btn.x + 68, btn.y + 48);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '24px monospace';
        ctx.fillText('1. Click START LINK here.', 38, bodyTop + 205);
        ctx.fillText('2. Drive to another kiosk and click FINISH LINK.', 38, bodyTop + 245);
      } else if (State.linkOriginRoomId === kiosk.roomId) {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('LINK STARTED AT THIS KIOSK — DRIVE TO ANOTHER', 38, bodyTop + 98);

        const cancelBtn = { x: 38, y: bodyTop + 132, bw: 310, bh: 68 };
        kiosk.hitRegions.linkSecondary = { action: 'cancel', ...cancelBtn };
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(cancelBtn.x, cancelBtn.y, cancelBtn.bw, cancelBtn.bh);
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 3;
        ctx.strokeRect(cancelBtn.x, cancelBtn.y, cancelBtn.bw, cancelBtn.bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('CANCEL LINK', cancelBtn.x + 56, cancelBtn.y + 44);
      } else {
        const already = areRoomsLinked(State.linkOriginRoomId, kiosk.roomId);
        const btn = { x: 38, y: bodyTop + 72, bw: 380, bh: 74 };
        kiosk.hitRegions.linkPrimary = { action: 'finish', ...btn };
        ctx.fillStyle = already ? '#0284c7' : '#22c55e';
        ctx.fillRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.fillStyle = already ? '#ffffff' : '#052e16';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(already ? 'RE-VERIFY LINK' : 'FINISH LINK', btn.x + 82, btn.y + 48);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '24px monospace';
        ctx.fillText(`Origin: ${originRoom ? originRoom.name : State.linkOriginRoomId}`, 38, bodyTop + 195);
      }

      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('CONNECTED NODES:', 38, bodyTop + 340);
      const names = linkedPeers.length
        ? linkedPeers.map((id) => (CFG.storageRooms.find((r) => r.id === id) || { name: id }).name).join(', ')
        : 'None yet';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '22px monospace';
      ctx.fillText(names, 38, bodyTop + 380);
    } else if (State.activeTab === 'BANK') {
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(`SHARED SAVED BANK (${State.savedBank.length} ITEMS)`, 38, bodyTop + 36);

      if (!State.savedBank.length) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '26px monospace';
        ctx.fillText('Bank empty. Use LOOT tab to collect items.', 38, bodyTop + 110);
      } else {
        State.savedBank.slice(0, 6).forEach((item, idx) => {
          const ry = bodyTop + 68 + idx * 72;
          ctx.fillStyle = 'rgba(15,23,42,0.92)';
          ctx.fillRect(38, ry, w - 76, 60);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 26px monospace';
          ctx.fillText(`${item.name} (${item.weight} WT)`, 54, ry + 40);
        });
      }
    } else if (State.activeTab === 'SCRAP') {
      const scrapBtn = { x: w - 340, y: bodyTop, bw: 302, bh: 60 };
      kiosk.hitRegions.scrapAll = scrapBtn;
      ctx.fillStyle = State.savedBank.length ? '#22c55e' : '#1e293b';
      ctx.fillRect(scrapBtn.x, scrapBtn.y, scrapBtn.bw, scrapBtn.bh);
      ctx.fillStyle = State.savedBank.length ? '#052e16' : '#64748b';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('SCRAP ALL BANK', scrapBtn.x + 42, scrapBtn.y + 39);

      const compSummary = Object.entries(State.components)
        .slice(0, 6)
        .map(([k, v]) => `${k.toUpperCase()}:${v}`)
        .join('  ');
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(compSummary, 38, bodyTop + 40);

      State.savedBank.slice(0, 5).forEach((item, idx) => {
        const ry = bodyTop + 82 + idx * 80;
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.fillRect(38, ry, w - 76, 68);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(item.name, 54, ry + 44);

        const bx = w - 235;
        const by = ry + 9;
        const bw = 180;
        const bh = 50;
        ctx.fillStyle = '#14532d';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = '#dcfce7';
        ctx.font = 'bold 24px monospace';
        ctx.fillText('SCRAP', bx + 48, by + 34);
        kiosk.hitRegions.rows.push({ action: 'scrap', index: idx, x: bx, y: by, bw, bh });
      });
    }

    kiosk.texture.needsUpdate = true;
  }

  function redrawAllKiosks() {
    for (const k of State.kiosks) redrawKioskScreen(k);
  }

  function collectKioskItem(roomId, index) {
    const kiosk = State.kiosks.find((k) => k.roomId === roomId);
    if (!kiosk || !kiosk.stock[index]) return;
    const [picked] = kiosk.stock.splice(index, 1);

    depositItemToBank(picked);
    const curWt = getCarryWeight();
    if (curWt + (picked.weight || 0) <= State.carryWeightMax) {
      State.inventory.push(makeItemInstance(picked));
      toast(`BANKED +${picked.name} (${getCarryWeight()}/${State.carryWeightMax} WT)`);
    } else {
      toast(`BANKED +${picked.name} (Carry full — saved in Bank)`);
    }

    const p = GTA7.State && GTA7.State.player;
    if (p) p.carryWeight = getCarryWeight();
    redrawAllKiosks();
    renderPipBoy();
  }

  function collectAllFromKiosk(roomId) {
    const kiosk = State.kiosks.find((k) => k.roomId === roomId);
    if (!kiosk || !kiosk.stock.length) return;
    let count = 0;
    while (kiosk.stock.length) {
      const picked = kiosk.stock.shift();
      depositItemToBank(picked);
      const curWt = getCarryWeight();
      if (curWt + (picked.weight || 0) <= State.carryWeightMax) {
        State.inventory.push(makeItemInstance(picked));
      }
      count++;
    }
    const p = GTA7.State && GTA7.State.player;
    if (p) p.carryWeight = getCarryWeight();
    toast(`COLLECTED ALL (${count}) INTO ITEM BANK`);
    redrawAllKiosks();
    renderPipBoy();
  }

  function moveBankItemToCarry(bankIdx) {
    const item = State.savedBank[bankIdx];
    if (!item) return;
    const curWt = getCarryWeight();
    if (curWt + (item.weight || 0) > State.carryWeightMax) {
      toast(`Carry bag full (${curWt}/${State.carryWeightMax} WT)`);
      return;
    }
    State.inventory.push({ ...item });
    renderPipBoy();
  }

  function scrapBankItemAt(bankIdx) {
    const item = State.savedBank[bankIdx];
    if (!item) return;
    State.savedBank.splice(bankIdx, 1);
    const invMatch = State.inventory.findIndex((i) => i.uid === item.uid);
    if (invMatch !== -1) State.inventory.splice(invMatch, 1);

    const parts = item.parts || {};
    for (const [k, v] of Object.entries(parts)) {
      if (k === 'nails_steel') {
        State.components.steel = (State.components.steel || 0) + v;
      } else {
        State.components[k] = (State.components[k] || 0) + v;
      }
    }
    saveBankToStorage();
    toast(`SCRAPPED ${item.name.toUpperCase()} FROM BANK`);
    redrawAllKiosks();
    renderPipBoy();
  }

  function scrapAllBankItems() {
    if (!State.savedBank.length) return;
    while (State.savedBank.length) scrapBankItemAt(0);
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => (State.components[k] || 0) >= v);
  }

  function spendCost(cost) {
    if (!canAfford(cost)) return false;
    for (const [k, v] of Object.entries(cost)) {
      State.components[k] -= v;
    }
    saveBankToStorage();
    return true;
  }

  function createLargeKiosk(room, stock) {
    const g = new THREE.Group();
    g.name = `lootKiosk_${room.id}`;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(6.5, 8.4, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    ring.raycast = () => {};
    g.add(ring);

    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 8.4, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.3 })
    );
    cabinet.position.y = 4.2;
    g.add(cabinet);

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 768;
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 6.6),
      new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
    );
    screenMesh.position.set(0, 4.6, 1.28);
    screenMesh.name = `kioskScreen_${room.id}`;
    g.add(screenMesh);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.3, 0),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    beacon.position.y = 9.9;
    beacon.raycast = () => {};
    g.userData.beacon = beacon;
    g.add(beacon);

    g.position.set(room.x, 0, room.z);

    const kiosk = {
      roomId: room.id,
      name: room.name,
      x: room.x,
      z: room.z,
      group: g,
      screenMesh,
      canvas,
      texture,
      stock,
      hitRegions: { tabs: [], collectAll: null, rows: [], linkPrimary: null, linkSecondary: null, scrapAll: null }
    };
    screenMesh.userData.kiosk = kiosk;
    State.screenMeshes.push(screenMesh);
    redrawKioskScreen(kiosk);
    return kiosk;
  }

  function buildLocationKiosks(scene) {
    if (State.builtRooms || !scene || !window.THREE) return;
    State.builtRooms = true;

    const staleDock = document.getElementById('gta7-live-kiosk-dock');
    if (staleDock) staleDock.remove();

    const S = GTA7.State || {};
    S.mapPins = S.mapPins || [];

    CFG.storageRooms.forEach((room, rIdx) => {
      if (!S.mapPins.some((pin) => pin.id === room.id)) {
        S.mapPins.push({
          id: room.id,
          label: room.name,
          x: room.x,
          z: room.z,
          icon: room.icon || 'scroll',
          category: 'storage'
        });
      }

      const stock = [];
      for (let i = 0; i < 6; i++) {
        stock.push(JUNK_CATALOG[(rIdx * 2 + i) % JUNK_CATALOG.length]);
      }

      const kiosk = createLargeKiosk(room, stock);
      scene.add(kiosk.group);
      State.kiosks.push(kiosk);
    });
  }

  function ensurePipBoyUi() {
    if (State.pipBoyEl) return State.pipBoyEl;
    const el = document.createElement('aside');
    el.id = 'gta7-pipboy-dash';
    el.style.cssText = [
      'position:fixed',
      'left:18px',
      'top:145px',
      'width:min(440px,46vw)',
      'max-height:calc(100vh - 270px)',
      'overflow:auto',
      'background:rgba(4,24,14,0.92)',
      'border:2px solid #4ade80',
      'box-shadow:0 0 28px rgba(74,222,128,0.28)',
      'color:#86efac',
      'font-family:monospace',
      'border-radius:12px',
      'padding:12px',
      'z-index:265',
      'pointer-events:auto',
      'display:none'
    ].join(';');
    document.body.appendChild(el);
    State.pipBoyEl = el;
    return el;
  }

  function renderPipBoy() {
    const el = ensurePipBoyUi();
    if (!State.pipBoyOpen) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';

    const weight = getCarryWeight();
    const partsHtml = Object.entries(State.components)
      .map(
        ([k, v]) =>
          `<span style="padding:2px 6px;border:1px solid #22c55e;border-radius:6px;font-size:10px;">${k.toUpperCase()}: <b>${v}</b></span>`
      )
      .join(' ');

    const bankHtml = State.savedBank.length
      ? State.savedBank
          .map(
            (it, idx) =>
              `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid rgba(74,222,128,0.2);font-size:11px;">
                <span>${it.name} (${it.weight} WT)</span>
                <div style="display:flex;gap:5px;">
                  <button data-bank-carry="${idx}" style="background:#0f172a;color:#7dd3fc;border:1px solid #38bdf8;border-radius:6px;padding:2px 7px;cursor:pointer;font-weight:800;">CARRY</button>
                  <button data-scrap-idx="${idx}" style="background:#14532d;color:#dcfce7;border:1px solid #4ade80;border-radius:6px;padding:2px 8px;cursor:pointer;font-weight:800;">SCRAP</button>
                </div>
              </div>`
          )
          .join('')
      : '<div style="font-size:11px;opacity:0.75;">Saved Item Bank is empty. Click items on a 3D Kiosk screen.</div>';

    const buildHtml = Object.entries(BUILD_BLUEPRINTS)
      .map(([key, bp]) => {
        const costText = Object.entries(bp.cost)
          .map(([k, v]) => `${v} ${k}`)
          .join(', ');
        const ok = canAfford(bp.cost);
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(74,222,128,0.2);font-size:11px;">
          <div><b>${bp.label}</b> <span style="opacity:0.8;">(${costText})</span></div>
          <button data-build-key="${key}" ${ok ? '' : 'disabled'} style="background:${ok ? '#22c55e' : '#1e293b'};color:${ok ? '#052e16' : '#64748b'};border:none;border-radius:6px;padding:4px 10px;cursor:pointer;font-weight:900;">PLACE</button>
        </div>`;
      })
      .join('');

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4ade80;padding-bottom:6px;margin-bottom:8px;">
        <strong style="font-size:11px;">PIP-BOY • LINKS ${State.linkPairs.length} • BANK ${State.savedBank.length} • WT ${weight}/${State.carryWeightMax}</strong>
        <div style="display:flex;gap:5px;">
          <button data-pb-tab="SCRAP" style="padding:3px 7px;cursor:pointer;background:#14532d;color:#fff;border:1px solid #4ade80;border-radius:6px;font-size:10px;">BANK</button>
          <button data-pb-tab="BUILD" style="padding:3px 7px;cursor:pointer;background:#14532d;color:#fff;border:1px solid #4ade80;border-radius:6px;font-size:10px;">BUILD</button>
          <button data-pb-close="1" style="padding:3px 7px;cursor:pointer;background:#7f1d1d;color:#fff;border:1px solid #f87171;border-radius:6px;font-size:10px;">✕</button>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px;">${partsHtml}</div>
      ${
        State.pipBoyTab === 'BUILD'
          ? buildHtml
          : `<div style="margin-bottom:6px;"><button id="pb-scrap-all" style="padding:4px 8px;background:#22c55e;color:#052e16;border:none;border-radius:6px;font-weight:900;cursor:pointer;font-size:10px;">SCRAP ALL BANKED</button></div>${bankHtml}`
      }
    `;

    el.querySelectorAll('[data-pb-tab]').forEach((b) => {
      b.onclick = () => {
        State.pipBoyTab = b.getAttribute('data-pb-tab');
        renderPipBoy();
      };
    });
    el.querySelectorAll('[data-bank-carry]').forEach((b) => {
      b.onclick = () => moveBankItemToCarry(parseInt(b.getAttribute('data-bank-carry'), 10));
    });
    el.querySelectorAll('[data-scrap-idx]').forEach((b) => {
      b.onclick = () => scrapBankItemAt(parseInt(b.getAttribute('data-scrap-idx'), 10));
    });
    const scrapAllBtn = el.querySelector('#pb-scrap-all');
    if (scrapAllBtn) scrapAllBtn.onclick = scrapAllBankItems;

    el.querySelectorAll('[data-build-key]').forEach((b) => {
      b.onclick = () => {
        State.buildMode = b.getAttribute('data-build-key');
        toast(`Click/Tap ground to place ${BUILD_BLUEPRINTS[State.buildMode].label}`);
      };
    });
    const closeBtn = el.querySelector('[data-pb-close]');
    if (closeBtn) {
      closeBtn.onclick = () => {
        State.pipBoyOpen = false;
        renderPipBoy();
      };
    }
  }

  function ensureBankHudButton() {
    if (State.hudBtnEl) return;
    const hud = document.getElementById('hud');
    if (!hud) return;
    const btn = document.createElement('button');
    btn.id = 'bank-hud-btn';
    btn.type = 'button';
    btn.textContent = '🎒 BANK / PIP-BOY [B]';
    btn.style.cssText =
      'position:fixed;bottom:92px;right:20px;background:rgba(4,24,14,0.92);border:1px solid #4ade80;color:#4ade80;padding:6px 12px;border-radius:8px;font-family:monospace;font-size:12px;font-weight:900;z-index:260;cursor:pointer;';
    btn.onclick = () => {
      State.pipBoyOpen = !State.pipBoyOpen;
      renderPipBoy();
    };
    hud.appendChild(btn);
    State.hudBtnEl = btn;
  }

  function placeStructureAt(scene, type, x, z) {
    const bp = BUILD_BLUEPRINTS[type];
    if (!bp || !scene || !window.THREE || !spendCost(bp.cost)) {
      toast('Not enough scrapped components!');
      return;
    }
    const mat =
      type === 'turret'
        ? new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 })
        : type === 'shelter'
        ? new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 })
        : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bp.w, bp.h, bp.d), mat);
    mesh.position.set(x, bp.h / 2, z);
    scene.add(mesh);

    State.placedStructures.push({
      type,
      x,
      z,
      hp: bp.hp,
      maxHp: bp.hp,
      cooldown: 0,
      mesh
    });
    State.buildMode = null;
    toast(`Built ${bp.label}!`);
  }

  function attachWristPipBoy(player) {
    if (State.pipBoyWristMesh || !player || !player.mesh || !window.THREE) return;
    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.45, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
    );
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.3, 0.46),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    screen.position.set(0.34, 0.04, 0);
    cuff.add(screen);
    cuff.position.set(0.75, 1.85, 0.35);
    cuff.name = 'pipBoyWristMount';
    player.mesh.add(cuff);
    State.pipBoyWristMesh = cuff;
  }

  function ensurePipBoyBeacon(scene) {
    if (State.pipBoyBeacon || State.pipBoyPickedUp || !scene || !window.THREE) return;
    const { x, z } = CFG.pipBoySquare;
    const g = new THREE.Group();
    g.name = 'pipBoyPickupBeacon';
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 6.2, 32),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.4;
    const unit = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.4, 2.2),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    unit.position.y = 1.6;
    g.add(ring, unit);
    g.position.set(x, 0, z);
    scene.add(g);
    State.pipBoyBeacon = g;
  }

  function triggerSupermaxCataclysm(S) {
    if (State.cataclysmTriggered) return;
    State.cataclysmTriggered = true;
    State.fogCleared = false;
    State.fogProgress = 0;
    saveBankToStorage();

    if (S) {
      S.missionMarker = null;
      S.mMarker = null;
      S.waypoint = null;
      S.activeObjective = null;
      S.missionStage = 'wasteland_fog_survival';
      S.missionName = 'WASTELAND NIGHTFALL — BUILD SHELTER';
    }
    const markerEl = document.getElementById('mission-marker') || document.getElementById('m-marker');
    if (markerEl) {
      markerEl.textContent = '';
      markerEl.style.display = 'none';
    }

    const prison = (S && S.prisonConfig) || { x: 630, z: -457 };
    if (typeof GTA7.triggerExplosion === 'function') {
      GTA7.triggerExplosion(prison.x, 4, prison.z, 180);
    } else if (GTA7.Audio && typeof GTA7.Audio.playExplosion === 'function') {
      GTA7.Audio.playExplosion();
    }

    const msg = 'EMERGENCY BROADCAST: Tartarus Supermax just detonated! A thick fog is rolling across Vice-Neo—build shelter before nightfall!';
    if (S) S.policeRadioMessage = msg;
    if (GTA7.Audio && !GTA7.Audio.muted && typeof GTA7.Audio.speakRadioSegment === 'function') {
      GTA7.Audio.speakRadioSegment('news', false, true);
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(msg));
      } catch (_) {}
    }

    if (S && S.scene) {
      const prisonObj = S.scene.getObjectByName('tartarusSupermaxCompound');
      if (prisonObj) prisonObj.visible = false;
    }
  }

  function inBox(cx, cy, box) {
    return box && cx >= box.x && cx <= box.x + box.bw && cy >= box.y && cy <= box.y + box.bh;
  }

  function getRenderCanvas() {
    return document.querySelector('#canvas-container canvas') || document.querySelector('canvas');
  }

  function handle3DKioskClick(e, S) {
    if (!S || !S.camera || !State.screenMeshes.length || !window.THREE) return false;
    const canvas = getRenderCanvas();
    if (!canvas) return false;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;

    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );

    S.camera.updateMatrixWorld();
    for (const m of State.screenMeshes) m.updateWorldMatrix(true, false);

    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, S.camera);
    const hits = ray.intersectObjects(State.screenMeshes, false);
    if (!hits.length) return false;

    const hit = hits[0];
    const kiosk = hit.object && hit.object.userData && hit.object.userData.kiosk;
    if (!kiosk) return false;

    let uv = hit.uv;
    if (!uv && hit.point && hit.object.worldToLocal) {
      const localPt = hit.object.worldToLocal(hit.point.clone());
      uv = { x: localPt.x / 8.8 + 0.5, y: localPt.y / 6.6 + 0.5 };
    }
    if (!uv) return false;

    const cx = uv.x * kiosk.canvas.width;
    const cy = (1 - uv.y) * kiosk.canvas.height;
    const hr = kiosk.hitRegions || {};

    for (const tabBox of hr.tabs || []) {
      if (inBox(cx, cy, tabBox)) {
        State.activeTab = tabBox.tab;
        redrawAllKiosks();
        return true;
      }
    }

    if (inBox(cx, cy, hr.collectAll)) {
      collectAllFromKiosk(kiosk.roomId);
      return true;
    }

    if (inBox(cx, cy, hr.scrapAll)) {
      scrapAllBankItems();
      return true;
    }

    if (inBox(cx, cy, hr.linkPrimary)) {
      if (hr.linkPrimary.action === 'start') startKioskLink(kiosk.roomId);
      else if (hr.linkPrimary.action === 'finish') finishKioskLink(kiosk.roomId);
      return true;
    }

    if (inBox(cx, cy, hr.linkSecondary) && hr.linkSecondary.action === 'cancel') {
      cancelKioskLink();
      return true;
    }

    for (const row of hr.rows || []) {
      if (inBox(cx, cy, row)) {
        if (row.action === 'collect') collectKioskItem(kiosk.roomId, row.index);
        else if (row.action === 'scrap') scrapBankItemAt(row.index);
        return true;
      }
    }
    return true;
  }

  function bindUiAndControls() {
    if (State.uiBound) return;
    State.uiBound = true;

    window.addEventListener(
      'pointerdown',
      (e) => {
        const S = GTA7.State;
        const p = S && S.player;
        if (!S || !p) return;
        if (e.target && e.target.closest && (e.target.closest('#gta7-pipboy-dash') || e.target.closest('#bank-hud-btn'))) {
          return;
        }

        if (handle3DKioskClick(e, S)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          return;
        }

        if (State.buildMode && S.scene && S.camera && window.THREE) {
          const canvas = getRenderCanvas();
          if (canvas) {
            const rect = canvas.getBoundingClientRect();
            const ndc = new THREE.Vector2(
              ((e.clientX - rect.left) / rect.width) * 2 - 1,
              -((e.clientY - rect.top) / rect.height) * 2 + 1
            );
            const ray = new THREE.Raycaster();
            ray.setFromCamera(ndc, S.camera);
            const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
            const pt = new THREE.Vector3();
            if (ray.ray.intersectPlane(plane, pt)) {
              placeStructureAt(S.scene, State.buildMode, pt.x, pt.z);
            }
          }
        }
      },
      { capture: true }
    );

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key.toLowerCase() === 'b') {
        State.pipBoyOpen = !State.pipBoyOpen;
        renderPipBoy();
      }
    });
  }

  function updateZombieNightCycle(S, p) {
    const tod = S && typeof S.timeOfDay === 'number' ? S.timeOfDay : 12;
    const shouldBeZombieNight = State.cataclysmTriggered && (tod >= 20 || tod < 6);

    if (shouldBeZombieNight !== State.zombieNightActive) {
      State.zombieNightActive = shouldBeZombieNight;
      const peds = (S && S.pedestrians) || [];
      for (const ped of peds) {
        if (!ped || !ped.mesh) continue;
        if (shouldBeZombieNight) {
          if (!State.zombieBackup.has(ped)) {
            State.zombieBackup.set(ped, { speed: ped.speed || 0.16, state: ped.state || 'walking' });
          }
          ped.isZombie = true;
          ped.zombieHp = 90;
          ped.state = 'walking';
          ped.mesh.traverse((child) => {
            if (child.isMesh && child.material && child.material.color) {
              if (!child.userData._origHex) child.userData._origHex = child.material.color.getHex();
              child.material.color.setHex(0x4d7c0f);
            }
          });
        } else {
          ped.isZombie = false;
          const prev = State.zombieBackup.get(ped);
          if (prev) {
            ped.speed = prev.speed;
            ped.state = prev.state;
          }
          ped.mesh.traverse((child) => {
            if (child.isMesh && child.material && child.material.color && child.userData._origHex) {
              child.material.color.setHex(child.userData._origHex);
            }
          });
        }
      }
    }

    if (!State.zombieNightActive || !S || !Array.isArray(S.pedestrians)) return;

    for (const ped of S.pedestrians) {
      if (!ped || !ped.isZombie || (ped.zombieHp || 0) <= 0) continue;
      const targetStruct = State.placedStructures.find(
        (st) => st.hp > 0 && Math.hypot(st.x - ped.x, st.z - ped.z) < 28
      );
      const tx = targetStruct ? targetStruct.x : p.x || 0;
      const tz = targetStruct ? targetStruct.z : p.z || 0;
      const dx = tx - ped.x;
      const dz = tz - ped.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 3.5) {
        ped.x += (dx / d) * 0.24;
        ped.z += (dz / d) * 0.24;
        if (ped.mesh) {
          ped.mesh.position.x = ped.x;
          ped.mesh.position.z = ped.z;
          ped.mesh.rotation.y = Math.atan2(dx, dz);
        }
      } else if (targetStruct) {
        targetStruct.hp = Math.max(0, targetStruct.hp - 0.35);
        if (targetStruct.hp <= 0 && targetStruct.mesh && S.scene) {
          S.scene.remove(targetStruct.mesh);
        }
      }
    }

    for (const st of State.placedStructures) {
      if (st.type !== 'turret' || st.hp <= 0) continue;
      if (st.cooldown > 0) {
        st.cooldown--;
        continue;
      }
      const zombie = S.pedestrians.find(
        (ped) => ped && ped.isZombie && (ped.zombieHp || 0) > 0 && Math.hypot(ped.x - st.x, ped.z - st.z) < CFG.turretRange
      );
      if (zombie) {
        st.cooldown = CFG.turretCooldown;
        zombie.zombieHp -= 45;
        if (zombie.zombieHp <= 0 && zombie.mesh) {
          zombie.mesh.rotation.z = Math.PI / 2;
        }
      }
    }
  }

  function clearFogFromMaps(S) {
    if (S && S.scene) S.scene.fog = null;

    const radar = document.getElementById('radar-canvas');
    if (radar && radar.getContext) {
      const ctx = radar.getContext('2d');
      ctx.clearRect(0, 0, radar.width, radar.height);
    }

    const worldMap = document.getElementById('world-map-canvas') || document.getElementById('map-canvas');
    if (worldMap && worldMap.getContext) {
      const ctx = worldMap.getContext('2d');
      ctx.clearRect(0, 0, worldMap.width, worldMap.height);
    }

    const fogOverlay = document.getElementById('world-map-fog') || document.getElementById('minimap-fog-overlay');
    if (fogOverlay) {
      fogOverlay.style.display = 'none';
      fogOverlay.remove();
    }
  }

  function drawFogOnMaps() {
    const S = GTA7.State;
    if (!State.cataclysmTriggered) return;

    if (!State.fogCleared) {
      State.fogProgress = Math.min(1, State.fogProgress + CFG.fogSpreadSpeed);
      if (State.fogProgress >= 1) {
        State.fogCleared = true;
        State.fogProgress = 0;
        saveBankToStorage();
        clearFogFromMaps(S);
        toast('FOG HAS INFECTED THE CITY — RADAR & WORLD MAP CLEARED');
        return;
      }
    } else {
      clearFogFromMaps(S);
      return;
    }

    if (S && S.scene && window.THREE) {
      if (!S.scene.fog) S.scene.fog = new THREE.FogExp2(0x1e293b, 0.002);
      if (S.scene.fog.density !== undefined) {
        S.scene.fog.density = Math.min(CFG.fogMaxDensity, 0.002 + State.fogProgress * CFG.fogMaxDensity);
      }
    }

    const radar = document.getElementById('radar-canvas');
    if (radar && radar.getContext) {
      const ctx = radar.getContext('2d');
      const r = (radar.width / 2) * State.fogProgress;
      ctx.save();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
      ctx.beginPath();
      ctx.arc(radar.width / 2, radar.height / 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;

    const now = performance.now();
    State.lastTickMs = now;

    bindUiAndControls();
    ensureBankHudButton();
    if (S.scene) buildLocationKiosks(S.scene);

    if (State.pendingLink && now >= State.pendingLink.finishAtMs) {
      completePendingLink();
    } else if (State.pendingLink && State.activeTab === 'LINK') {
      redrawAllKiosks();
    }

    const t = now * 0.004;
    for (const k of State.kiosks) {
      const isLinked = getLinkedRoomsFor(k.roomId).length > 0;
      if (k.group && k.group.userData && k.group.userData.beacon) {
        k.group.userData.beacon.rotation.y += 0.04;
        k.group.userData.beacon.position.y = 9.9 + Math.sin(t) * 0.45;
        k.group.userData.beacon.material.color.setHex(
          State.linkOriginRoomId === k.roomId ? 0x38bdf8 : isLinked ? 0x4ade80 : 0xfacc15
        );
      }
      if (k.group && S.camera) {
        const camPos = S.camera.position;
        const targetYaw = Math.atan2(camPos.x - k.x, camPos.z - k.z);
        k.group.rotation.y = targetYaw;
      }
    }

    const creditsDone = Boolean(
      S.gameComplete || (GTA7.StarlightFinale && GTA7.StarlightFinale.state && GTA7.StarlightFinale.state.completed)
    );
    if (creditsDone && !State.pipBoyPickedUp) {
      if (S.scene) ensurePipBoyBeacon(S.scene);
      S.missionMarker = 'M';
      S.mMarker = { letter: 'M', x: CFG.pipBoySquare.x, z: CFG.pipBoySquare.z, title: 'PIP-BOY PICKUP' };

      const d = Math.hypot((p.x || 0) - CFG.pipBoySquare.x, (p.z || 0) - CFG.pipBoySquare.z);
      if (d <= CFG.pipBoySquare.radius) {
        State.pipBoyPickedUp = true;
        if (State.pipBoyBeacon && S.scene) S.scene.remove(State.pipBoyBeacon);
        attachWristPipBoy(p);
        triggerSupermaxCataclysm(S);
        State.pipBoyOpen = true;
        renderPipBoy();
      }
    }

    drawFogOnMaps();
    updateZombieNightCycle(S, p);
  }

  GTA7.FalloutSurvival = {
    config: CFG,
    state: State,
    catalog: JUNK_CATALOG,
    blueprints: BUILD_BLUEPRINTS,
    redrawAllKiosks,
    startKioskLink,
    cancelKioskLink,
    finishKioskLink,
    areRoomsLinked,
    collectKioskItem,
    collectAllFromKiosk,
    scrapBankItemAt,
    scrapAllBankItems,
    saveBankToStorage,
    tick
  };

  function wrapStreetLife() {
    if (typeof GTA7.updateStreetLife === 'function' && !GTA7._falloutWrapped) {
      GTA7._falloutWrapped = true;
      const prev = GTA7.updateStreetLife;
      GTA7.updateStreetLife = function () {
        const res = prev.apply(this, arguments);
        tick();
        return res;
      };
    }
  }

  wrapStreetLife();
  setInterval(() => {
    wrapStreetLife();
    if (performance.now() - State.lastTickMs > 250) {
      tick();
    }
  }, 150);
})();
