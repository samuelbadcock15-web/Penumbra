window.GTA7 = window.GTA7 || {};

(function () {
  if (window.GTA7._falloutExpansionLoaded) return;
  window.GTA7._falloutExpansionLoaded = true;

  const STORAGE_KEY = 'gta7_fallout_survival_bank_v1';

  const BLOCK_META = {
    1: {
      id: 1,
      name: 'BLOCK 1 // GRID',
      colorHex: 0x38bdf8,
      css: '#38bdf8',
      outlayLabel: 'OUTLAY I: SALVAGE GRID',
      nextBlock: 2,
      nextLabel: 'B2 CASINO BRIDGE',
      restockIntervalMs: 16000,
      maxStockCap: 4,
      baseSlots: 4,
      scrapBonus: { steel: 1, wood: 1 }
    },
    2: {
      id: 2,
      name: 'BLOCK 2 // CASINO BRIDGE',
      colorHex: 0xef4444,
      css: '#f87171',
      outlayLabel: 'OUTLAY II: HEAVY FOUNDRY',
      nextBlock: 3,
      nextLabel: 'B3 SEA & JET-SKIS',
      restockIntervalMs: 13000,
      maxStockCap: 6,
      baseSlots: 5,
      scrapBonus: { gears: 1, copper: 1, circuitry: 1 }
    },
    3: {
      id: 3,
      name: 'BLOCK 3 // SEA & JET-SKIS',
      colorHex: 0xa855f7,
      css: '#c084fc',
      outlayLabel: 'OUTLAY III: VAULT NEXUS',
      nextBlock: 1,
      nextLabel: 'B1 HOME GRID',
      restockIntervalMs: 10000,
      maxStockCap: 8,
      baseSlots: 6,
      scrapBonus: { circuitry: 1, aluminum: 1, springs: 1 }
    }
  };

  const CFG = {
    carryWeightMax: 100,
    storageRooms: [
      // Block 1 (Blue / Cyan — Starting World)
      { id: 'storage_west', name: 'ARCHIVE STORAGE WEST', block: 1, x: -155, z: -134, icon: 'scroll' },
      { id: 'storage_east', name: 'ARCHIVE STORAGE EAST', block: 1, x: -245, z: -134, icon: 'scroll' },
      { id: 'salvage_depot_1', name: 'SALVAGE ANNEX NORTH', block: 1, x: 145, z: -66, icon: 'scroll' },
      { id: 'salvage_depot_2', name: 'SALVAGE ANNEX SOUTH', block: 1, x: -145, z: 135, icon: 'scroll' },
      // Block 2 (Red — Across the Bridge / Casino World)
      { id: 'crimson_hub_n', name: 'CASINO RIDGE RELAY', block: 2, x: 880, z: -260, icon: 'scroll' },
      { id: 'crimson_hub_e', name: 'ROYAL MIRAGE KIOSK', block: 2, x: 1060, z: 40, icon: 'scroll' },
      { id: 'crimson_hub_s', name: 'BRIDGEHEAD VAULT', block: 2, x: 760, z: 240, icon: 'scroll' },
      // Block 3 (Purple — Far Sea, Quad Bikes & Jet-Skis)
      { id: 'violet_spire_w', name: 'JET-SKI PIER WEST', block: 3, x: -1680, z: 180, icon: 'scroll' },
      { id: 'violet_spire_n', name: 'OFFSHORE BUOY NORTH', block: 3, x: -1460, z: -1080, icon: 'scroll' },
      { id: 'violet_spire_s', name: 'QUAD ATOLL SOUTH', block: 3, x: -1540, z: 1120, icon: 'scroll' }
    ],
    pipBoySquare: { x: -80, z: 95, radius: 10 },
    buildPlotRadius: 24,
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
    wall: { label: 'Scrap Wall', unlockBlock: 1, cost: { steel: 6, wood: 4 }, hp: 350, w: 10, h: 7, d: 1.6 },
    shelter: { label: 'Rad Shelter', unlockBlock: 2, cost: { steel: 14, wood: 10, rubber: 4, adhesive: 3 }, hp: 900, w: 18, h: 10, d: 18 },
    turret: { label: 'Auto Turret', unlockBlock: 3, cost: { steel: 8, gears: 4, springs: 3, circuitry: 3 }, hp: 260, w: 3.2, h: 5.5, d: 3.2 }
  };

  const DEFAULT_COMPONENTS = {
    steel: 12, gears: 4, springs: 4, circuitry: 2, adhesive: 4, rubber: 4,
    aluminum: 2, wood: 10, copper: 2, glass: 2, cloth: 2, screws: 2
  };

  const KIOSK_TABS = ['LOOT', 'LINK', 'MAP', 'BANK', 'SCRAP'];

  const PIPBOY_ICON_SVG = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <circle cx="9" cy="12" r="2.5" />
      <path d="M14 10h4M14 14h3" />
    </svg>
  `;

  const PENUMBRA_ICON_SVG = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M10 6h4M11 18.5h2" />
    </svg>
  `;

  const SIREN_ICON_SVG = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M7 18v-5a5 5 0 0 1 10 0v5" />
      <path d="M4 18h16" />
      <path d="M12 3v2M5.5 6.5l1.4 1.4M18.5 6.5l-1.4 1.4" />
    </svg>
  `;

  const State = {
    carryWeightMax: CFG.carryWeightMax,
    inventory: [],
    savedBank: [],
    collectedLootIds: [],
    components: { ...DEFAULT_COMPONENTS },
    kiosks: [],
    screenMeshes: [],
    activeTab: 'LOOT',
    linkOriginRoomId: null,
    linkPairs: [],
    pendingLink: null,
    blockLastRestockMs: { 1: 0, 2: 0, 3: 0 },
    maxOutputAnnounced: false,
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
    pcClusterEl: null,
    mobileClusterEl: null,
    builtRooms: false,
    uiBound: false,
    lastTickMs: 0,
    lastMapRedrawMs: 0
  };

  function pairKey(a, b) {
    return [a, b].sort().join('::');
  }

  function getRoomMeta(roomId) {
    return CFG.storageRooms.find((r) => r.id === roomId) || null;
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

  function getBlockConnectedComponents(blockId) {
    const rooms = CFG.storageRooms.filter((r) => r.block === blockId);
    const allowedIds = new Set(rooms.map((r) => r.id));
    const visited = new Set();
    const components = [];

    for (const room of rooms) {
      if (visited.has(room.id)) continue;
      const queue = [room.id];
      const cluster = [];
      visited.add(room.id);

      while (queue.length) {
        const cur = queue.shift();
        cluster.push(cur);
        for (const peer of getLinkedRoomsFor(cur)) {
          if (allowedIds.has(peer) && !visited.has(peer)) {
            visited.add(peer);
            queue.push(peer);
          }
        }
      }
      components.push(cluster);
    }
    return components;
  }

  function getSupplyLineNodeIds(blockId) {
    const active = new Set();
    for (const cluster of getBlockConnectedComponents(blockId)) {
      if (cluster.length >= 2) {
        for (const id of cluster) active.add(id);
      }
    }
    return active;
  }

  function getBlockLinkStats(blockId) {
    const rooms = CFG.storageRooms.filter((r) => r.block === blockId);
    const total = rooms.length;
    const supplyIds = getSupplyLineNodeIds(blockId);
    const linkedCount = supplyIds.size;
    const ratio = total ? linkedCount / total : 0;

    let tier = 'ISOLATED';
    let rateLabel = 'NO SUPPLY LINE';
    let restockBatch = 0;

    if (linkedCount >= 2 && ratio < 0.6) {
      tier = 'LOW GROWTH';
      rateLabel = 'LOW GROWTH';
      restockBatch = 1;
    } else if (ratio >= 0.6 && ratio < 1) {
      tier = 'MEDIUM RATE';
      rateLabel = 'MEDIUM ITEMS RATE';
      restockBatch = 2;
    } else if (total > 0 && linkedCount === total) {
      tier = 'HIGH CAPACITY';
      rateLabel = 'HIGH CAPACITY';
      restockBatch = 3;
    }

    return { blockId, total, linkedCount, ratio, tier, rateLabel, restockBatch, supplyIds };
  }

  function isBlockNetworkFull(blockId) {
    const st = getBlockLinkStats(blockId);
    return st.total > 0 && st.linkedCount >= st.total;
  }

  function getCompletedNetworksCount() {
    return [1, 2, 3].filter((b) => isBlockNetworkFull(b)).length;
  }

  function isMaxOutputReached() {
    return getCompletedNetworksCount() === 3;
  }

  function isBlueprintUnlocked(bp) {
    if (!bp || !bp.unlockBlock) return true;
    return getBlockLinkStats(bp.unlockBlock).linkedCount >= 2;
  }

  function saveBankToStorage() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          savedBank: State.savedBank,
          collectedLootIds: State.collectedLootIds,
          components: State.components,
          linkPairs: State.linkPairs,
          maxOutputAnnounced: State.maxOutputAnnounced,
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
      if (Array.isArray(parsed.collectedLootIds)) State.collectedLootIds = parsed.collectedLootIds;
      if (parsed.components && typeof parsed.components === 'object') {
        State.components = { ...DEFAULT_COMPONENTS, ...parsed.components };
      }
      if (Array.isArray(parsed.linkPairs)) State.linkPairs = parsed.linkPairs;
      if (typeof parsed.maxOutputAnnounced === 'boolean') State.maxOutputAnnounced = parsed.maxOutputAnnounced;
      if (typeof parsed.pipBoyPickedUp === 'boolean') State.pipBoyPickedUp = parsed.pipBoyPickedUp;
      if (typeof parsed.cataclysmTriggered === 'boolean') State.cataclysmTriggered = parsed.cataclysmTriggered;
      if (typeof parsed.fogCleared === 'boolean') State.fogCleared = parsed.fogCleared;
    } catch (_) {}
  }

  loadBankFromStorage();

  function getPlayerXZ(S) {
    const p = S && S.player;
    if (!p) return null;
    if (p.mesh && p.mesh.position) return { x: p.mesh.position.x, z: p.mesh.position.z };
    return { x: p.x || 0, z: p.z || 0 };
  }

  function extractEntityXZ(ent) {
    if (!ent) return null;
    if (ent.mesh && ent.mesh.position) {
      return { x: ent.mesh.position.x, z: ent.mesh.position.z, rotY: ent.mesh.rotation ? ent.mesh.rotation.y : 0 };
    }
    if (ent.position && typeof ent.position.x === 'number' && typeof ent.position.z === 'number') {
      return { x: ent.position.x, z: ent.position.z, rotY: ent.rotation ? ent.rotation.y || 0 : 0 };
    }
    if (typeof ent.x === 'number' && typeof ent.z === 'number') {
      return { x: ent.x, z: ent.z, rotY: ent.heading || ent.yaw || ent.rotY || 0 };
    }
    return null;
  }

  function collectLiveVehicles(S) {
    const out = [];
    const seen = new Set();
    const pools = [S?.vehicles, S?.traffic, S?.cars, S?.boatTraffic, S?.boats];
    for (const pool of pools) {
      if (!Array.isArray(pool)) continue;
      for (const v of pool) {
        if (!v || seen.has(v)) continue;
        seen.add(v);
        const pos = extractEntityXZ(v);
        if (!pos) continue;
        const isCurrent = Boolean(
          S?.currentVehicle === v || S?.vehicle === v || S?.player?.vehicle === v
        );
        out.push({ ...pos, isCurrent, isPolice: Boolean(v.isPolice || v.police || v.wanted) });
      }
    }
    if (S?.scene && typeof S.scene.traverse === 'function') {
      S.scene.traverse((obj) => {
        if (!obj || !obj.userData) return;
        if (!obj.userData.isVehicle && !obj.userData.vehicle && !obj.name?.toLowerCase?.().includes('vehicle')) return;
        if (seen.has(obj)) return;
        seen.add(obj);
        const p = obj.position;
        if (!p || typeof p.x !== 'number' || typeof p.z !== 'number') return;
        out.push({ x: p.x, z: p.z, rotY: obj.rotation ? obj.rotation.y || 0 : 0, isCurrent: false, isPolice: false });
      });
    }
    return out;
  }

  function getDistanceToPipBoyPlot(S) {
    const pos = getPlayerXZ(S);
    if (!pos) return Infinity;
    return Math.hypot(pos.x - CFG.pipBoySquare.x, pos.z - CFG.pipBoySquare.z);
  }

  function isAtPipBoyPlot(S) {
    return getDistanceToPipBoyPlot(S) <= CFG.buildPlotRadius;
  }

  function isPlayerInVehicle(S) {
    const p = S && S.player;
    if (!S && !p) return false;
    if (S && (S.controlMode === 'foot' || S.mode === 'foot')) return false;
    if (p && (p.onFoot === true || p.inVehicle === false)) return false;

    if (typeof S?.inVehicle === 'boolean') return S.inVehicle;
    if (typeof p?.inVehicle === 'boolean') return p.inVehicle;
    if (typeof S?.driving === 'boolean') return S.driving;
    if (typeof p?.driving === 'boolean') return p.driving;

    const veh = S?.currentVehicle || S?.vehicle || p?.vehicle || null;
    if (!veh) return false;
    if (veh.occupied === false || veh.hasDriver === false) return false;

    const pos = getPlayerXZ(S);
    if (pos && typeof veh.x === 'number' && typeof veh.z === 'number') {
      const dist = Math.hypot(pos.x - veh.x, pos.z - veh.z);
      if (dist > 4.5) return false;
    }

    if (veh.driver && p && veh.driver !== p && veh.driver !== p.mesh) return false;
    return Boolean(veh.isSeated === true || veh.hasPlayer === true || S?.cameraMode === 'vehicle');
  }

  function openPenumbraDash() {
    const api = window.RoyalMiragePinSlotsBridge || window.PocketPhoneSystem;
    if (api && typeof api.openModal === 'function') {
      api.openModal('phone');
      return;
    }
    const backdrop = document.getElementById('pocket-modal-backdrop');
    if (backdrop) backdrop.classList.remove('hidden');
  }

  function getTotalScrapCount() {
    return Object.values(State.components).reduce((sum, n) => sum + (Number(n) || 0), 0);
  }

  function toast(text) {
    const el = document.getElementById('prompt-banner');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2400);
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
    const room = getRoomMeta(roomId);
    if (!room) return;
    if (isBlockNetworkFull(room.block)) {
      toast(`BLOCK ${room.block} NETWORK COMPLETE — LINKING LOCKED`);
      return;
    }
    State.linkOriginRoomId = roomId;
    State.pendingLink = null;
    State.activeTab = 'LINK';
    toast(`START LINK (BLOCK ${room.block}): Link only to kiosks in this same block`);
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
    if (!originId || originId === targetRoomId || State.pendingLink) return;
    const originRoom = getRoomMeta(originId);
    const targetRoom = getRoomMeta(targetRoomId);
    if (!originRoom || !targetRoom || originRoom.block !== targetRoom.block) {
      toast(`BLOCK MISMATCH: Use CANCEL LINK or return to Block ${originRoom?.block || '?'}`);
      return;
    }
    if (isBlockNetworkFull(targetRoom.block)) {
      toast(`BLOCK ${targetRoom.block} NETWORK COMPLETE — LINKING LOCKED`);
      State.linkOriginRoomId = null;
      redrawAllKiosks();
      return;
    }
    if (areRoomsLinked(originId, targetRoomId)) {
      toast('ALREADY LINKED — SELECT ANOTHER KIOSK OR CANCEL');
      redrawAllKiosks();
      return;
    }
    State.pendingLink = {
      fromId: originId,
      toId: targetRoomId,
      finishAtMs: performance.now() + CFG.linkProcessMs
    };
    toast('PROCESSING SAME-BLOCK SUPPLY LINE...');
    redrawAllKiosks();
  }

  function completePendingLink() {
    const pending = State.pendingLink;
    if (!pending) return;
    const key = pairKey(pending.fromId, pending.toId);
    if (!State.linkPairs.includes(key)) State.linkPairs.push(key);
    State.linkOriginRoomId = null;
    State.pendingLink = null;

    if (isMaxOutputReached() && !State.maxOutputAnnounced) {
      State.maxOutputAnnounced = true;
      toast('MAX OUTPUT REACHED — ALL 3 BLOCK NETWORKS OVERCHARGED');
    } else {
      toast('SUPPLY LINE CONNECTED — COMPONENT POOL EXPANDED');
    }
    saveBankToStorage();
    redrawAllKiosks();
    renderPipBoy();
  }

  function buildInitialStockForRoom(room, rIdx) {
    const meta = BLOCK_META[room.block] || BLOCK_META[1];
    const collectedSet = new Set(State.collectedLootIds);
    const stock = [];
    for (let i = 0; i < meta.baseSlots; i++) {
      const slotId = `${room.id}::slot_${i}`;
      if (collectedSet.has(slotId)) continue;
      const base = JUNK_CATALOG[(rIdx * 2 + i + room.block) % JUNK_CATALOG.length];
      stock.push({ ...base, slotId });
    }
    return stock;
  }

  function processLinkedBlockRestocks(now) {
    let anyRestocked = false;
    const overcharge = isMaxOutputReached();

    for (const blockId of [1, 2, 3]) {
      const meta = BLOCK_META[blockId];
      const stats = getBlockLinkStats(blockId);
      if (stats.restockBatch <= 0) continue;

      const interval = overcharge ? Math.round(meta.restockIntervalMs * 0.75) : meta.restockIntervalMs;
      const last = State.blockLastRestockMs[blockId] || 0;
      if (now - last < interval) continue;
      State.blockLastRestockMs[blockId] = now;

      const connectedKiosks = State.kiosks.filter((k) => k.block === blockId && stats.supplyIds.has(k.roomId));
      if (!connectedKiosks.length) continue;

      for (const [part, amt] of Object.entries(meta.scrapBonus || {})) {
        State.components[part] = (State.components[part] || 0) + amt * (overcharge ? 2 : 1);
      }

      for (let b = 0; b < stats.restockBatch; b++) {
        const target = connectedKiosks[(b + Math.floor(now / interval)) % connectedKiosks.length];
        if (target.stock.length >= meta.maxStockCap) continue;
        const catalogItem = JUNK_CATALOG[(blockId * 3 + target.stock.length + b) % JUNK_CATALOG.length];
        const slotId = `${target.roomId}::net_${Date.now()}_${b}_${Math.random().toString(36).slice(2, 5)}`;
        target.stock.push({ ...catalogItem, slotId });
        anyRestocked = true;
      }
      saveBankToStorage();
    }
    if (anyRestocked) redrawAllKiosks();
  }

  function getNextZoneTarget(blockId) {
    const meta = BLOCK_META[blockId] || BLOCK_META[1];
    const nextRooms = CFG.storageRooms.filter((r) => r.block === meta.nextBlock);
    if (!nextRooms.length) return null;
    const avgX = nextRooms.reduce((s, r) => s + r.x, 0) / nextRooms.length;
    const avgZ = nextRooms.reduce((s, r) => s + r.z, 0) / nextRooms.length;
    return { block: meta.nextBlock, label: meta.nextLabel, x: avgX, z: avgZ };
  }

  function drawKioskNetworkMap(ctx, kiosk, bodyTop, w, h, now) {
    const mapBox = { x: 38, y: bodyTop + 12, w: w - 76, h: h - bodyTop - 98 };
    const blockId = kiosk.block || 1;
    const meta = BLOCK_META[blockId] || BLOCK_META[1];
    const zoneRooms = CFG.storageRooms.filter((r) => r.block === blockId);
    const zoneIds = new Set(zoneRooms.map((r) => r.id));
    const S = GTA7.State;
    const pPos = getPlayerXZ(S) || { x: kiosk.x, z: kiosk.z };
    const viewRadius = blockId === 3 ? 950 : 480;
    const cx = mapBox.x + mapBox.w / 2;
    const cy = mapBox.y + mapBox.h / 2;
    const maxR = Math.min(mapBox.w, mapBox.h) * 0.45;
    const scale = maxR / viewRadius;
    const phase = (now * 0.0024) % 1;
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);

    ctx.save();
    ctx.beginPath();
    ctx.rect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    ctx.clip();

    ctx.fillStyle = '#030b16';
    ctx.fillRect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);

    // Scrolling road / sector grid centered on player
    const gridStep = 120 * scale;
    const offX = ((-pPos.x * scale) % gridStep + gridStep) % gridStep;
    const offY = ((-pPos.z * scale) % gridStep + gridStep) % gridStep;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1.5;
    for (let gx = mapBox.x + offX; gx < mapBox.x + mapBox.w; gx += gridStep) {
      ctx.beginPath(); ctx.moveTo(gx, mapBox.y); ctx.lineTo(gx, mapBox.y + mapBox.h); ctx.stroke();
    }
    for (let gy = mapBox.y + offY; gy < mapBox.y + mapBox.h; gy += gridStep) {
      ctx.beginPath(); ctx.moveTo(mapBox.x, gy); ctx.lineTo(mapBox.x + mapBox.w, gy); ctx.stroke();
    }

    // Major avenue crosshairs every 360m
    const majorStep = 360 * scale;
    const mOffX = ((-pPos.x * scale) % majorStep + majorStep) % majorStep;
    const mOffY = ((-pPos.z * scale) % majorStep + majorStep) % majorStep;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 3;
    for (let gx = mapBox.x + mOffX; gx < mapBox.x + mapBox.w; gx += majorStep) {
      ctx.beginPath(); ctx.moveTo(gx, mapBox.y); ctx.lineTo(gx, mapBox.y + mapBox.h); ctx.stroke();
    }
    for (let gy = mapBox.y + mOffY; gy < mapBox.y + mapBox.h; gy += majorStep) {
      ctx.beginPath(); ctx.moveTo(mapBox.x, gy); ctx.lineTo(mapBox.x + mapBox.w, gy); ctx.stroke();
    }

    const toScreen = (wx, wz) => ({
      x: cx + (wx - pPos.x) * scale,
      y: cy + (wz - pPos.z) * scale
    });

    // Placed base structures & turret range rings
    for (const st of State.placedStructures) {
      if (st.hp <= 0) continue;
      const pt = toScreen(st.x, st.z);
      if (st.type === 'turret') {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, CFG.turretRange * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(pt.x - 4, pt.y - 4, 8, 8);
      } else {
        ctx.fillStyle = st.type === 'shelter' ? '#60a5fa' : '#94a3b8';
        ctx.fillRect(pt.x - 5, pt.y - 5, 10, 10);
      }
    }

    // Zone supply lines & pulses
    for (const key of State.linkPairs) {
      const [aId, bId] = key.split('::');
      if (!zoneIds.has(aId) || !zoneIds.has(bId)) continue;
      const aRoom = getRoomMeta(aId);
      const bRoom = getRoomMeta(bId);
      if (!aRoom || !bRoom) continue;
      const a = toScreen(aRoom.x, aRoom.z);
      const b = toScreen(bRoom.x, bRoom.z);

      ctx.strokeStyle = meta.css;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(a.x + (b.x - a.x) * phase, a.y + (b.y - a.y) * phase, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pedestrians & night zombies
    let zombieCount = 0;
    const peds = Array.isArray(S?.pedestrians) ? S.pedestrians : [];
    for (const ped of peds) {
      if (!ped || (ped.mesh && ped.mesh.visible === false)) continue;
      const pos = extractEntityXZ(ped);
      if (!pos) continue;
      const pt = toScreen(pos.x, pos.z);
      if (pt.x < mapBox.x || pt.x > mapBox.x + mapBox.w || pt.y < mapBox.y || pt.y > mapBox.y + mapBox.h) continue;
      if (ped.isZombie && (ped.zombieHp || 0) > 0) {
        zombieCount++;
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      }
    }

    // Live traffic & vehicles driving past
    const vehicles = collectLiveVehicles(S);
    for (const v of vehicles) {
      const pt = toScreen(v.x, v.z);
      if (pt.x < mapBox.x || pt.x > mapBox.x + mapBox.w || pt.y < mapBox.y || pt.y > mapBox.y + mapBox.h) continue;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(-v.rotY);
      ctx.fillStyle = v.isCurrent ? '#ffffff' : v.isPolice ? '#60a5fa' : '#f97316';
      ctx.strokeStyle = '#030b16';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-6, -3.5, 12, 7);
      ctx.strokeRect(-6, -3.5, 12, 7);
      ctx.restore();
    }

    // Zone kiosks (clamped to radar edge when outside viewRadius)
    const supplyIds = getSupplyLineNodeIds(blockId);
    for (const room of zoneRooms) {
      const pt = toScreen(room.x, room.z);
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const distPx = Math.hypot(dx, dy);
      const clamped = distPx > maxR ? { x: cx + (dx / distPx) * maxR, y: cy + (dy / distPx) * maxR } : pt;
      const live = State.kiosks.find((k) => k.roomId === room.id);
      const slotsLeft = live ? live.stock.length : 0;

      if (supplyIds.has(room.id) || State.linkOriginRoomId === room.id) {
        ctx.strokeStyle = State.linkOriginRoomId === room.id ? '#facc15' : meta.css;
        ctx.globalAlpha = 0.35 + pulse * 0.4;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(clamped.x, clamped.y, 19 + pulse * 5, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = slotsLeft === 0 ? '#052e16' : '#0f172a';
      ctx.strokeStyle = room.id === kiosk.roomId ? '#ffffff' : meta.css;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(clamped.x, clamped.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = slotsLeft === 0 ? '#4ade80' : '#f8fafc';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`${room.name.split(' ')[0]} (${slotsLeft}/${meta.maxStockCap})`, clamped.x + 18, clamped.y + 5);
    }

    // Centered live player reticle
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = meta.css;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);

    const nextZone = getNextZoneTarget(blockId);
    const completedNets = getCompletedNetworksCount();
    const turretCount = State.placedStructures.filter((s) => s.type === 'turret' && s.hp > 0).length;
    const ly = mapBox.y + mapBox.h + 46;
    ctx.font = 'bold 17px monospace';
    ctx.fillStyle = meta.css;
    ctx.fillText(
      nextZone
        ? `NEXT: ${nextZone.label} (${Math.round(Math.hypot(nextZone.x - pPos.x, nextZone.z - pPos.z))}m)`
        : `ZONE ${blockId}`,
      38,
      ly
    );
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`VEH:${vehicles.length} ZMB:${zombieCount} TUR:${turretCount}`, 435, ly);
    ctx.fillStyle = completedNets === 3 ? '#4ade80' : '#facc15';
    ctx.fillText(completedNets === 3 ? 'MAX OUTPUT (3/3)' : `GRIDS: ${completedNets}/3`, w - 235, ly);
  }

  function findMinimapCanvases() {
    const ids = ['radar-canvas', 'world-map-canvas', 'map-canvas', 'minimap-canvas'];
    const found = new Set(ids.map((id) => document.getElementById(id)).filter(Boolean));
    for (const c of document.querySelectorAll('canvas')) {
      if (c.closest && (c.closest('#gta7-pc-dash-icons') || c.closest('#gta7-mobile-dash-icons'))) continue;
      const r = c.getBoundingClientRect();
      if (r.width >= 90 && r.width <= 260 && r.height >= 90 && r.height <= 260 && r.left < 320 && r.bottom > window.innerHeight - 320) {
        found.add(c);
      }
    }
    return [...found];
  }

  function syncMapMarkers() {
    const S = GTA7.State;
    if (!S) return;
    S.mapPins = S.mapPins || [];
    for (const room of CFG.storageRooms) {
      const meta = BLOCK_META[room.block] || BLOCK_META[1];
      if (!S.mapPins.some((pin) => pin.id === room.id)) {
        S.mapPins.push({
          id: room.id,
          label: `[B${room.block}] ${room.name}`,
          x: room.x,
          z: room.z,
          icon: room.icon || 'scroll',
          category: 'storage',
          color: meta.css,
          block: room.block
        });
      }
    }

    const pPos = getPlayerXZ(S);
    for (const c of findMinimapCanvases()) {
      if (!c.getContext) continue;
      const ctx = c.getContext('2d');
      const cx = c.width / 2;
      const cy = c.height / 2;
      const scale = Math.min(c.width, c.height) / 3600;
      for (const room of CFG.storageRooms) {
        const meta = BLOCK_META[room.block] || BLOCK_META[1];
        const dx = (room.x - (pPos ? pPos.x : 0)) * scale;
        const dz = (room.z - (pPos ? pPos.z : 0)) * scale;
        const rx = Math.max(6, Math.min(c.width - 6, cx + dx));
        const ry = Math.max(6, Math.min(c.height - 6, cy + dz));
        ctx.fillStyle = meta.css;
        ctx.beginPath();
        ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function redrawKioskScreen(kiosk) {
    if (!kiosk || !kiosk.canvas || !kiosk.texture) return;
    const ctx = kiosk.canvas.getContext('2d');
    const w = kiosk.canvas.width;
    const h = kiosk.canvas.height;
    const now = performance.now();
    const meta = BLOCK_META[kiosk.block] || BLOCK_META[1];
    const stats = getBlockLinkStats(kiosk.block);
    const blockFull = isBlockNetworkFull(kiosk.block);

    ctx.fillStyle = '#05101f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = meta.css;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    const isProcessing = Boolean(
      State.pendingLink &&
        (State.pendingLink.fromId === kiosk.roomId || State.pendingLink.toId === kiosk.roomId)
    );

    ctx.fillStyle = meta.css;
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${meta.name} // ${kiosk.name}`, 38, 66);

    ctx.fillStyle = isProcessing ? '#facc15' : blockFull ? '#4ade80' : '#94a3b8';
    ctx.font = 'bold 21px monospace';
    const maxTag = isMaxOutputReached() ? 'MAX OUTPUT REACHED' : blockFull ? 'NETWORK LOCKED' : stats.rateLabel;
    ctx.fillText(
      `GRID: ${stats.linkedCount}/${stats.total} (${maxTag})  |  GRIDS DONE: ${getCompletedNetworksCount()}/3`,
      38,
      104
    );

    kiosk.hitRegions = { tabs: [], collectAll: null, rows: [], linkPrimary: null, linkSecondary: null, scrapAll: null };
    const tabGap = 12;
    const tabW = (w - 76 - tabGap * (KIOSK_TABS.length - 1)) / KIOSK_TABS.length;
    const tabY = 124;
    const tabH = 56;

    KIOSK_TABS.forEach((tab, i) => {
      const tx = 38 + i * (tabW + tabGap);
      const active = State.activeTab === tab;
      ctx.fillStyle = active ? meta.css : '#0f172a';
      ctx.fillRect(tx, tabY, tabW, tabH);
      ctx.strokeStyle = active ? '#ffffff' : '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(tx, tabY, tabW, tabH);
      ctx.fillStyle = active ? '#05101f' : '#94a3b8';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(tab, tx + tabW * 0.22, tabY + 37);
      kiosk.hitRegions.tabs.push({ tab, x: tx, y: tabY, bw: tabW, bh: tabH });
    });

    const bodyTop = 204;

    if (State.activeTab === 'MAP') {
      drawKioskNetworkMap(ctx, kiosk, bodyTop, w, h, now);
    } else if (State.activeTab === 'LOOT') {
      const allBtn = { x: w - 300, y: bodyTop, bw: 262, bh: 62 };
      kiosk.hitRegions.collectAll = allBtn;
      ctx.fillStyle = kiosk.stock.length ? '#22c55e' : '#1e293b';
      ctx.fillRect(allBtn.x, allBtn.y, allBtn.bw, allBtn.bh);
      ctx.fillStyle = kiosk.stock.length ? '#052e16' : '#64748b';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('COLLECT ALL', allBtn.x + 34, allBtn.y + 41);

      ctx.fillStyle = meta.css;
      ctx.font = 'bold 24px monospace';
      ctx.fillText('AVAILABLE SALVAGE (SUPPLY-LINE RESTOCK)', 38, bodyTop + 40);

      if (!kiosk.stock.length) {
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 30px monospace';
        ctx.fillText('DONE — WIRE 2+ BLOCK NODES FOR TRICKLE', 38, bodyTop + 130);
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

          const bx = w - 245, by = ry + 10, bw = 190, bh = 52;
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 24px monospace';
          ctx.fillText('COLLECT', bx + 36, by + 35);
          kiosk.hitRegions.rows.push({ action: 'collect', index: idx, x: bx, y: by, bw, bh });
        });
      }
    } else if (State.activeTab === 'LINK') {
      const originRoom = getRoomMeta(State.linkOriginRoomId);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(`${meta.outlayLabel} — SAME-BLOCK ONLY`, 38, bodyTop + 36);

      if (State.pendingLink) {
        const rem = Math.max(0, (State.pendingLink.finishAtMs - now) / CFG.linkProcessMs);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 34px monospace';
        ctx.fillText('PROCESSING LINK...', 38, bodyTop + 115);
        ctx.fillRect(42, bodyTop + 149, (w - 84) * (1 - rem), 38);
      } else if (blockFull) {
        const btn = { x: 38, y: bodyTop + 72, bw: 440, bh: 74 };
        ctx.fillStyle = '#334155';
        ctx.fillRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.strokeRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('LINK LOCKED (NETWORK FULL)', btn.x + 28, btn.y + 48);
      } else if (!State.linkOriginRoomId) {
        const btn = { x: 38, y: bodyTop + 72, bw: 330, bh: 74 };
        kiosk.hitRegions.linkPrimary = { action: 'start', ...btn };
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 30px monospace';
        ctx.fillText('START LINK', btn.x + 68, btn.y + 48);
      } else if (State.linkOriginRoomId === kiosk.roomId) {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(`STARTED HERE — GO TO ANOTHER BLOCK ${kiosk.block} KIOSK`, 38, bodyTop + 98);
        const cancelBtn = { x: 38, y: bodyTop + 132, bw: 310, bh: 68 };
        kiosk.hitRegions.linkSecondary = { action: 'cancel', ...cancelBtn };
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(cancelBtn.x, cancelBtn.y, cancelBtn.bw, cancelBtn.bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('CANCEL LINK', cancelBtn.x + 56, cancelBtn.y + 44);
      } else if (originRoom && originRoom.block !== kiosk.block) {
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(`WRONG WORLD: ORIGIN IS BLOCK ${originRoom.block}`, 38, bodyTop + 95);
        const cancelBtn = { x: 38, y: bodyTop + 132, bw: 320, bh: 70 };
        kiosk.hitRegions.linkSecondary = { action: 'cancel', ...cancelBtn };
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(cancelBtn.x, cancelBtn.y, cancelBtn.bw, cancelBtn.bh);
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 3;
        ctx.strokeRect(cancelBtn.x, cancelBtn.y, cancelBtn.bw, cancelBtn.bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('CANCEL LINK', cancelBtn.x + 56, cancelBtn.y + 45);
      } else if (areRoomsLinked(State.linkOriginRoomId, kiosk.roomId)) {
        const btn = { x: 38, y: bodyTop + 72, bw: 380, bh: 74 };
        ctx.fillStyle = '#334155';
        ctx.fillRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.strokeRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('ALREADY LINKED', btn.x + 76, btn.y + 48);

        const cancelBtn = { x: 440, y: bodyTop + 72, bw: 260, bh: 74 };
        kiosk.hitRegions.linkSecondary = { action: 'cancel', ...cancelBtn };
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(cancelBtn.x, cancelBtn.y, cancelBtn.bw, cancelBtn.bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('CANCEL', cancelBtn.x + 80, cancelBtn.y + 48);
      } else {
        const btn = { x: 38, y: bodyTop + 72, bw: 380, bh: 74 };
        kiosk.hitRegions.linkPrimary = { action: 'finish', ...btn };
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(btn.x, btn.y, btn.bw, btn.bh);
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('FINISH LINK', btn.x + 82, btn.y + 48);
        const cancelBtn = { x: 440, y: bodyTop + 72, bw: 260, bh: 74 };
        kiosk.hitRegions.linkSecondary = { action: 'cancel', ...cancelBtn };
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(cancelBtn.x, cancelBtn.y, cancelBtn.bw, cancelBtn.bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('CANCEL', cancelBtn.x + 80, cancelBtn.y + 48);
      }

      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(`BLOCK ${kiosk.block} TIER: ${stats.rateLabel}`, 38, bodyTop + 340);
    } else if (State.activeTab === 'BANK') {
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(`SHARED SAVED BANK (${State.savedBank.length} ITEMS)`, 38, bodyTop + 36);
      State.savedBank.slice(0, 6).forEach((item, idx) => {
        const ry = bodyTop + 68 + idx * 72;
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.fillRect(38, ry, w - 76, 60);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(`${item.name} (${item.weight} WT)`, 54, ry + 40);
      });
    } else if (State.activeTab === 'SCRAP') {
      const scrapBtn = { x: w - 340, y: bodyTop, bw: 302, bh: 60 };
      kiosk.hitRegions.scrapAll = scrapBtn;
      ctx.fillStyle = State.savedBank.length ? '#22c55e' : '#1e293b';
      ctx.fillRect(scrapBtn.x, scrapBtn.y, scrapBtn.bw, scrapBtn.bh);
      ctx.fillStyle = State.savedBank.length ? '#052e16' : '#64748b';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('SCRAP ALL BANK', scrapBtn.x + 42, scrapBtn.y + 39);

      State.savedBank.slice(0, 5).forEach((item, idx) => {
        const ry = bodyTop + 82 + idx * 80;
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.fillRect(38, ry, w - 76, 68);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(item.name, 54, ry + 44);
        const bx = w - 235, by = ry + 9, bw = 180, bh = 50;
        ctx.fillStyle = '#14532d';
        ctx.fillRect(bx, by, bw, bh);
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

  function markSlotCollected(slotId) {
    if (!slotId) return;
    if (!State.collectedLootIds.includes(slotId)) {
      State.collectedLootIds.push(slotId);
    }
  }

  function collectKioskItem(roomId, index) {
    const kiosk = State.kiosks.find((k) => k.roomId === roomId);
    if (!kiosk || !kiosk.stock[index]) return;
    const [picked] = kiosk.stock.splice(index, 1);
    markSlotCollected(picked.slotId);
    depositItemToBank(picked);
    toast(`BANKED +${picked.name} (PERMANENTLY CLAIMED)`);
    redrawAllKiosks();
    renderPipBoy();
  }

  function collectAllFromKiosk(roomId) {
    const kiosk = State.kiosks.find((k) => k.roomId === roomId);
    if (!kiosk || !kiosk.stock.length) return;
    let count = 0;
    while (kiosk.stock.length) {
      const picked = kiosk.stock.shift();
      markSlotCollected(picked.slotId);
      depositItemToBank(picked);
      count++;
    }
    toast(`COLLECTED ALL (${count}) — NO AUTO-RESTOCK`);
    redrawAllKiosks();
    renderPipBoy();
  }

  function dropBankItemAt(bankIdx) {
    const item = State.savedBank[bankIdx];
    if (!item) return;
    State.savedBank.splice(bankIdx, 1);
    saveBankToStorage();
    toast(`DROPPED ${item.name.toUpperCase()}`);
    redrawAllKiosks();
    renderPipBoy();
  }

  function scrapBankItemAt(bankIdx) {
    const item = State.savedBank[bankIdx];
    if (!item) return;
    State.savedBank.splice(bankIdx, 1);
    const parts = item.parts || {};
    for (const [k, v] of Object.entries(parts)) {
      if (k === 'nails_steel') State.components.steel = (State.components.steel || 0) + v;
      else State.components[k] = (State.components[k] || 0) + v;
    }
    saveBankToStorage();
    toast(`SCRAPPED ${item.name.toUpperCase()}`);
    redrawAllKiosks();
    renderPipBoy();
  }

  function scrapAllBankItems() {
    while (State.savedBank.length) scrapBankItemAt(0);
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => (State.components[k] || 0) >= v);
  }

  function spendCost(cost) {
    if (!canAfford(cost)) return false;
    for (const [k, v] of Object.entries(cost)) State.components[k] -= v;
    saveBankToStorage();
    return true;
  }

  function createLargeKiosk(room, stock) {
    const meta = BLOCK_META[room.block] || BLOCK_META[1];
    const g = new THREE.Group();
    g.name = `lootKiosk_${room.id}`;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(6.5, 8.4, 36),
      new THREE.MeshBasicMaterial({ color: meta.colorHex, side: THREE.DoubleSide })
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
      new THREE.MeshBasicMaterial({ color: meta.colorHex })
    );
    beacon.position.y = 9.9;
    beacon.raycast = () => {};
    g.userData.beacon = beacon;
    g.add(beacon);

    g.position.set(room.x, 0, room.z);

    const kiosk = {
      roomId: room.id, block: room.block, name: room.name, x: room.x, z: room.z,
      group: g, screenMesh, canvas, texture, stock,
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
    const staleTextBtn = document.getElementById('bank-hud-btn');
    if (staleTextBtn) staleTextBtn.remove();

    CFG.storageRooms.forEach((room, rIdx) => {
      const stock = buildInitialStockForRoom(room, rIdx);
      const kiosk = createLargeKiosk(room, stock);
      scene.add(kiosk.group);
      State.kiosks.push(kiosk);
    });
    syncMapMarkers();
  }

  function findPcDashBounds() {
    const candidates = document.querySelectorAll('#radar-canvas, #speedo-dash, .speedo-dash, [class*="radar"], [class*="dash"]');
    for (const el of candidates) {
      if (el.closest && (el.closest('#gta7-pc-dash-icons') || el.closest('#gta7-mobile-dash-icons'))) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 90 && r.width <= 260 && r.height >= 90 && r.height <= 260 && r.right > window.innerWidth - 280 && r.bottom > window.innerHeight - 280) {
        return r;
      }
    }
    return null;
  }

  function findPcRingGeometry() {
    const pills = [...document.querySelectorAll('button, div, span')].filter((el) => {
      if (el.closest && (el.closest('#gta7-pc-dash-icons') || el.closest('#gta7-mobile-dash-icons'))) return false;
      const t = (el.textContent || '').trim();
      if (t !== 'W' && t !== 'A' && t !== 'S' && t !== 'D') return false;
      const r = el.getBoundingClientRect();
      return (
        r.width > 16 && r.width < 80 && r.height > 16 && r.height < 80 &&
        r.left > window.innerWidth * 0.65 && r.top > window.innerHeight * 0.55
      );
    });

    const wEl = pills.find((el) => el.textContent.trim() === 'W');
    const aEl = pills.find((el) => el.textContent.trim() === 'A');
    const sEl = pills.find((el) => el.textContent.trim() === 'S');
    const dEl = pills.find((el) => el.textContent.trim() === 'D');

    if (wEl && aEl) {
      const wr = wEl.getBoundingClientRect();
      const ar = aEl.getBoundingClientRect();
      const wcx = wr.left + wr.width / 2;
      const wcy = wr.top + wr.height / 2;
      const acx = ar.left + ar.width / 2;
      const acy = ar.top + ar.height / 2;
      const scy = sEl ? sEl.getBoundingClientRect().top + sEl.getBoundingClientRect().height / 2 : acy + (acy - wcy);
      const dcx = dEl ? dEl.getBoundingClientRect().left + dEl.getBoundingClientRect().width / 2 : wcx + (wcx - acx);
      return { cx: (acx + dcx) / 2, cy: (wcy + scy) / 2, radius: ((wcx - acx) + (scy - wcy)) / 4 || 76 };
    }

    const r = findPcDashBounds();
    return {
      cx: r ? r.left + r.width / 2 : window.innerWidth - 102,
      cy: r ? r.top + r.height / 2 : window.innerHeight - 102,
      radius: r ? Math.max(r.width, r.height) * 0.5 + 28 : 92
    };
  }

  function placeAtPolar(el, cx, cy, radius, deg, size, offsetX = 0, offsetY = 0) {
    const rad = (deg * Math.PI) / 180;
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.left = `${Math.round(cx + Math.cos(rad) * radius + offsetX - size / 2)}px`;
    el.style.top = `${Math.round(cy + Math.sin(rad) * radius + offsetY - size / 2)}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  }

  function positionPcArcIcons(inCar) {
    if (!State.pcClusterEl) return;
    const { pipBtn, penBtn, sirenBtn } = State.pcClusterEl;
    const { cx, cy, radius } = findPcRingGeometry();
    const size = 28;
    if (sirenBtn) sirenBtn.style.display = 'none';
    if (inCar) {
      placeAtPolar(penBtn, cx, cy, radius, -180, size, 12, 0);
      return;
    }
    placeAtPolar(pipBtn, cx, cy, radius, -90, size, 0, 12);
    placeAtPolar(penBtn, cx, cy, radius, -180, size, 12, 0);
  }

  function findMobileRecycleButton() {
    const candidates = document.querySelectorAll('button, [role="button"], .mobile-btn, .touch-btn');
    for (const el of candidates) {
      if (el.id === 'mobile-pipboy-icon-btn' || el.id === 'mobile-penumbra-icon-btn') continue;
      const hint = `${el.id} ${el.className} ${el.title} ${el.getAttribute('aria-label') || ''} ${el.textContent || ''}`.toLowerCase();
      if (hint.includes('recycle') || hint.includes('reset') || (el.textContent || '').includes('♻')) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 12 && rect.height > 12 && rect.width < 140) return el;
      }
    }
    return null;
  }

  function positionMobileWheelIcons() {
    if (!State.mobileClusterEl) return;
    const { mPip, mPen } = State.mobileClusterEl;
    const recycleBtn = findMobileRecycleButton();
    const size = 28;
    const gap = 6;
    if (recycleBtn) {
      const r = recycleBtn.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      mPip.style.cssText += `;width:${size}px;height:${size}px;left:${Math.round(r.left - size - gap)}px;top:${Math.round(cy - size / 2)}px;right:auto;bottom:auto;`;
      mPen.style.cssText += `;width:${size}px;height:${size}px;left:${Math.round(r.right + gap)}px;top:${Math.round(cy - size / 2)}px;right:auto;bottom:auto;`;
      return;
    }
    mPip.style.cssText += `;width:${size}px;height:${size}px;right:126px;bottom:82px;left:auto;top:auto;`;
    mPen.style.cssText += `;width:${size}px;height:${size}px;right:34px;bottom:82px;left:auto;top:auto;`;
  }

  function isMobileViewport() {
    const mobileUi = document.querySelector('#mobile-controls, .mobile-controls, [data-mobile-controls]');
    const uiVisible = mobileUi && getComputedStyle(mobileUi).display !== 'none';
    return Boolean(uiVisible || window.matchMedia('(max-width: 900px), (pointer: coarse)').matches);
  }

  function ensureDashIconClusters() {
    const root = document.body;
    if (!State.pcClusterEl) {
      const wrap = document.createElement('div');
      wrap.id = 'gta7-pc-dash-icons';
      wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:950;';
      const baseStyle = 'position:fixed;width:28px;height:28px;border-radius:999px;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;padding:0;visibility:visible;opacity:1;';
      const pipBtn = document.createElement('button');
      pipBtn.id = 'pc-pipboy-icon-btn';
      pipBtn.type = 'button';
      pipBtn.innerHTML = PIPBOY_ICON_SVG;
      pipBtn.style.cssText = `${baseStyle}background:rgba(4,24,14,0.92);border:1.5px solid #4ade80;color:#4ade80;`;
      pipBtn.onclick = () => { State.pipBoyOpen = !State.pipBoyOpen; renderPipBoy(); };
      const penBtn = document.createElement('button');
      penBtn.id = 'pc-penumbra-icon-btn';
      penBtn.type = 'button';
      penBtn.innerHTML = PENUMBRA_ICON_SVG;
      penBtn.style.cssText = `${baseStyle}background:rgba(8,20,38,0.92);border:1.5px solid #38bdf8;color:#38bdf8;`;
      penBtn.onclick = openPenumbraDash;
      const sirenBtn = document.createElement('button');
      sirenBtn.id = 'pc-siren-icon-btn';
      sirenBtn.type = 'button';
      sirenBtn.innerHTML = SIREN_ICON_SVG;
      sirenBtn.style.cssText = `${baseStyle}display:none;`;
      wrap.append(pipBtn, penBtn, sirenBtn);
      root.appendChild(wrap);
      State.pcClusterEl = { wrap, pipBtn, penBtn, sirenBtn };
    }

    if (!State.mobileClusterEl) {
      const mWrap = document.createElement('div');
      mWrap.id = 'gta7-mobile-dash-icons';
      mWrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:950;';
      const mPip = document.createElement('button');
      mPip.id = 'mobile-pipboy-icon-btn';
      mPip.type = 'button';
      mPip.innerHTML = PIPBOY_ICON_SVG;
      mPip.style.cssText = 'position:fixed;width:28px;height:28px;border-radius:999px;background:rgba(4,24,14,0.92);border:1.5px solid #4ade80;color:#4ade80;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;padding:0;';
      mPip.onclick = () => { State.pipBoyOpen = !State.pipBoyOpen; renderPipBoy(); };
      const mPen = document.createElement('button');
      mPen.id = 'mobile-penumbra-icon-btn';
      mPen.type = 'button';
      mPen.innerHTML = PENUMBRA_ICON_SVG;
      mPen.style.cssText = 'position:fixed;width:28px;height:28px;border-radius:999px;background:rgba(8,20,38,0.92);border:1.5px solid #38bdf8;color:#38bdf8;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;padding:0;';
      mPen.onclick = openPenumbraDash;
      mWrap.append(mPip, mPen);
      root.appendChild(mWrap);
      State.mobileClusterEl = { mWrap, mPip, mPen };
    }
  }

  function syncDashIconVisibility(S) {
    ensureDashIconClusters();
    const inCar = isPlayerInVehicle(S);
    const mobile = isMobileViewport();
    if (State.pcClusterEl) {
      State.pcClusterEl.wrap.style.display = mobile ? 'none' : 'block';
      State.pcClusterEl.pipBtn.style.display = inCar ? 'none' : 'flex';
      State.pcClusterEl.penBtn.style.display = 'flex';
      State.pcClusterEl.sirenBtn.style.display = 'none';
      positionPcArcIcons(inCar);
    }
    if (State.mobileClusterEl) {
      State.mobileClusterEl.mWrap.style.display = mobile ? 'block' : 'none';
      State.mobileClusterEl.mPip.style.display = inCar ? 'none' : 'flex';
      State.mobileClusterEl.mPen.style.display = 'flex';
      positionMobileWheelIcons();
    }
  }

  function ensurePipBoyUi() {
    if (State.pipBoyEl) return State.pipBoyEl;
    const el = document.createElement('aside');
    el.id = 'gta7-pipboy-dash';
    el.style.cssText = 'position:fixed;left:14px;top:138px;width:min(440px,92vw);max-height:calc(100vh - 170px);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:rgba(4,24,14,0.94);border:2px solid #4ade80;box-shadow:0 0 28px rgba(74,222,128,0.28);color:#86efac;font-family:monospace;border-radius:12px;padding:12px;z-index:960;pointer-events:auto;display:none;';
    document.body.appendChild(el);
    State.pipBoyEl = el;
    return el;
  }

  function renderPipBoy() {
    const el = ensurePipBoyUi();
    if (!State.pipBoyOpen) { el.style.display = 'none'; return; }
    el.style.display = 'block';

    const S = GTA7.State;
    const inPlot = isAtPipBoyPlot(S);
    const plotDist = Math.round(getDistanceToPipBoyPlot(S));
    const totalScrap = getTotalScrapCount();
    const completedNets = getCompletedNetworksCount();
    const blockLines = [1, 2, 3].map((b) => {
      const st = getBlockLinkStats(b);
      const m = BLOCK_META[b];
      return `<span style="color:${m.css};font-size:10px;">B${b}:${st.linkedCount}/${st.total}(${st.tier})</span>`;
    }).join(' • ');

    const partsHtml = Object.entries(State.components)
      .map(([k, v]) => `<span style="padding:2px 6px;border:1px solid #22c55e;border-radius:6px;font-size:10px;">${k.toUpperCase()}: <b>${v}</b></span>`)
      .join(' ');

    const bankHtml = State.savedBank.length
      ? State.savedBank.map((it, idx) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 0;border-bottom:1px solid rgba(74,222,128,0.2);font-size:11px;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.name} (${it.weight} WT)</span><div style="display:flex;gap:5px;flex-shrink:0;"><button data-bank-drop="${idx}" style="background:#3f1d1d;color:#fecaca;border:1px solid #f87171;border-radius:6px;padding:3px 7px;cursor:pointer;font-weight:800;">DROP</button><button data-scrap-idx="${idx}" style="background:#14532d;color:#dcfce7;border:1px solid #4ade80;border-radius:6px;padding:3px 8px;cursor:pointer;font-weight:800;">SCRAP</button></div></div>`).join('')
      : '<div style="font-size:11px;opacity:0.75;">No banked items.</div>';

    const buildHtml = inPlot
      ? Object.entries(BUILD_BLUEPRINTS).map(([key, bp]) => {
          const unlocked = isBlueprintUnlocked(bp);
          const ok = unlocked && canAfford(bp.cost);
          const reqLabel = unlocked ? '' : ` • Wire 2+ Block ${bp.unlockBlock} kiosks`;
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(74,222,128,0.2);font-size:11px;"><div><b>${bp.label}</b><span style="opacity:0.75;">${reqLabel}</span></div><button data-build-key="${key}" ${ok ? '' : 'disabled'} style="background:${ok ? '#22c55e' : '#1e293b'};color:${ok ? '#052e16' : '#64748b'};border:none;border-radius:6px;padding:4px 10px;cursor:pointer;font-weight:900;">${unlocked ? 'PLACE' : 'LOCKED'}</button></div>`;
        }).join('')
      : `<div style="padding:8px;border:1px dashed #4ade80;border-radius:8px;font-size:11px;"><b>BASE BUILDER LOCKED</b><br>Stand inside the Pip-Boy kiosk plot (${CFG.pipBoySquare.x}, ${CFG.pipBoySquare.z}). ${Number.isFinite(plotDist) ? `Distance: ${plotDist}m` : ''}</div>`;

    el.innerHTML = `<div style="position:sticky;top:-12px;background:rgba(4,24,14,0.98);padding:4px 0 8px;border-bottom:1px solid #4ade80;margin-bottom:8px;z-index:2;"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><strong style="font-size:11px;">PIP-BOY • GRIDS ${completedNets}/3 • ${isMaxOutputReached() ? 'MAX OUTPUT' : `SCRAP ${totalScrap}`}</strong><div style="display:flex;gap:5px;"><button data-pb-tab="SCRAP" style="padding:3px 7px;cursor:pointer;background:${State.pipBoyTab === 'SCRAP' ? '#22c55e' : '#14532d'};color:${State.pipBoyTab === 'SCRAP' ? '#052e16' : '#fff'};border:1px solid #4ade80;border-radius:6px;font-size:10px;">BANK</button><button data-pb-tab="BUILD" style="padding:3px 7px;cursor:pointer;background:${State.pipBoyTab === 'BUILD' ? '#22c55e' : '#14532d'};color:${State.pipBoyTab === 'BUILD' ? '#052e16' : '#fff'};border:1px solid #4ade80;border-radius:6px;font-size:10px;">BUILD</button><button data-pb-close="1" style="padding:3px 7px;cursor:pointer;background:#7f1d1d;color:#fff;border:1px solid #f87171;border-radius:6px;font-size:10px;">✕</button></div></div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">${blockLines}</div><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">${partsHtml}</div></div>${State.pipBoyTab === 'BUILD' ? buildHtml : `<div style="margin-bottom:6px;"><button id="pb-scrap-all" style="padding:5px 9px;background:#22c55e;color:#052e16;border:none;border-radius:6px;font-weight:900;cursor:pointer;font-size:10px;">SCRAP ALL BANKED</button></div>${bankHtml}`}`;

    el.querySelectorAll('[data-pb-tab]').forEach((b) => { b.onclick = () => { State.pipBoyTab = b.getAttribute('data-pb-tab'); renderPipBoy(); }; });
    el.querySelectorAll('[data-bank-drop]').forEach((b) => { b.onclick = () => dropBankItemAt(parseInt(b.getAttribute('data-bank-drop'), 10)); });
    el.querySelectorAll('[data-scrap-idx]').forEach((b) => { b.onclick = () => scrapBankItemAt(parseInt(b.getAttribute('data-scrap-idx'), 10)); });
    const scrapAllBtn = el.querySelector('#pb-scrap-all');
    if (scrapAllBtn) scrapAllBtn.onclick = scrapAllBankItems;
    el.querySelectorAll('[data-build-key]').forEach((b) => {
      b.onclick = () => {
        const key = b.getAttribute('data-build-key');
        const bp = BUILD_BLUEPRINTS[key];
        if (!isAtPipBoyPlot(GTA7.State)) { toast('Stand inside the Pip-Boy kiosk plot to place structures'); return; }
        if (!isBlueprintUnlocked(bp)) { toast(`Wire 2+ Block ${bp.unlockBlock} kiosks to unlock ${bp.label}`); return; }
        State.buildMode = key;
        toast(`Tap/Click inside the plot to place ${bp.label}`);
      };
    });
    const closeBtn = el.querySelector('[data-pb-close]');
    if (closeBtn) closeBtn.onclick = () => { State.pipBoyOpen = false; renderPipBoy(); };
  }

  function placeStructureAt(scene, type, x, z) {
    const bp = BUILD_BLUEPRINTS[type];
    if (!bp || !isAtPipBoyPlot(GTA7.State) || !isBlueprintUnlocked(bp)) return;
    if (!scene || !window.THREE || !spendCost(bp.cost)) return;
    const mat = type === 'turret'
      ? new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 })
      : type === 'shelter' ? new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 })
      : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bp.w, bp.h, bp.d), mat);
    mesh.position.set(x, bp.h / 2, z);
    scene.add(mesh);
    State.placedStructures.push({ type, x, z, hp: bp.hp, maxHp: bp.hp, cooldown: 0, mesh });
    State.buildMode = null;
    toast(`Built ${bp.label}`);
    renderPipBoy();
  }

  function updateZombieNightCycle(S, p) {
    const tod = S && typeof S.timeOfDay === 'number' ? S.timeOfDay : 12;
    const shouldBeZombieNight = State.cataclysmTriggered && (tod >= 20 || tod < 6);
    if (shouldBeZombieNight !== State.zombieNightActive) {
      State.zombieNightActive = shouldBeZombieNight;
      for (const ped of (S && S.pedestrians) || []) {
        if (!ped || !ped.mesh) continue;
        ped.isZombie = shouldBeZombieNight;
        ped.zombieHp = shouldBeZombieNight ? 90 : 0;
        ped.mesh.traverse((child) => {
          if (child.isMesh && child.material && child.material.color) {
            if (!child.userData._origHex) child.userData._origHex = child.material.color.getHex();
            child.material.color.setHex(shouldBeZombieNight ? 0x4d7c0f : child.userData._origHex);
          }
        });
      }
    }
    if (!State.zombieNightActive || !S || !Array.isArray(S.pedestrians)) return;
    for (const ped of S.pedestrians) {
      if (!ped || !ped.isZombie || (ped.zombieHp || 0) <= 0) continue;
      const dx = (p.x || 0) - ped.x, dz = (p.z || 0) - ped.z, d = Math.hypot(dx, dz) || 1;
      if (d > 3.5) {
        ped.x += (dx / d) * 0.24;
        ped.z += (dz / d) * 0.24;
        if (ped.mesh) { ped.mesh.position.x = ped.x; ped.mesh.position.z = ped.z; }
      }
    }
  }

  function updateTurretsAgainstZombies(S) {
    if (!State.zombieNightActive || !S || !Array.isArray(S.pedestrians)) return;
    const dmg = isMaxOutputReached() ? 45 : 30;
    for (const st of State.placedStructures) {
      if (st.type !== 'turret' || st.hp <= 0) continue;
      if (st.cooldown > 0) { st.cooldown--; continue; }
      const target = S.pedestrians.find((ped) => ped && ped.isZombie && (ped.zombieHp || 0) > 0 && Math.hypot((ped.x || 0) - st.x, (ped.z || 0) - st.z) <= CFG.turretRange);
      if (!target) continue;
      target.zombieHp = Math.max(0, target.zombieHp - dmg);
      st.cooldown = CFG.turretCooldown;
      if (target.zombieHp === 0 && target.mesh) target.mesh.visible = false;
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
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    S.camera.updateMatrixWorld();
    for (const m of State.screenMeshes) m.updateWorldMatrix(true, false);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, S.camera);
    const hits = ray.intersectObjects(State.screenMeshes, false);
    if (!hits.length) return false;
    const hit = hits[0];
    const kiosk = hit.object && hit.object.userData && hit.object.userData.kiosk;
    if (!kiosk || !hit.uv) return false;
    const cx = hit.uv.x * kiosk.canvas.width;
    const cy = (1 - hit.uv.y) * kiosk.canvas.height;
    const hr = kiosk.hitRegions || {};

    for (const tabBox of hr.tabs || []) {
      if (inBox(cx, cy, tabBox)) { State.activeTab = tabBox.tab; redrawAllKiosks(); return true; }
    }
    if (inBox(cx, cy, hr.collectAll)) { collectAllFromKiosk(kiosk.roomId); return true; }
    if (inBox(cx, cy, hr.scrapAll)) { scrapAllBankItems(); return true; }
    if (inBox(cx, cy, hr.linkPrimary)) {
      if (hr.linkPrimary.action === 'start') startKioskLink(kiosk.roomId);
      else if (hr.linkPrimary.action === 'finish') finishKioskLink(kiosk.roomId);
      return true;
    }
    if (inBox(cx, cy, hr.linkSecondary) && hr.linkSecondary.action === 'cancel') { cancelKioskLink(); return true; }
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

    window.addEventListener('resize', () => {
      positionPcArcIcons(isPlayerInVehicle(GTA7.State));
      positionMobileWheelIcons();
    });

    window.addEventListener('pointerdown', (e) => {
      const S = GTA7.State;
      if (!S) return;
      if (e.target && e.target.closest && (
        e.target.closest('#gta7-pipboy-dash') ||
        e.target.closest('#gta7-pc-dash-icons') ||
        e.target.closest('#gta7-mobile-dash-icons')
      )) return;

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
          const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
          const ray = new THREE.Raycaster();
          ray.setFromCamera(ndc, S.camera);
          const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
          const pt = new THREE.Vector3();
          if (ray.ray.intersectPlane(plane, pt)) placeStructureAt(S.scene, State.buildMode, pt.x, pt.z);
        }
      }
    }, { capture: true });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (k === 'b' && !isPlayerInVehicle(GTA7.State)) {
        State.pipBoyOpen = !State.pipBoyOpen;
        renderPipBoy();
      } else if (k === 'p') {
        openPenumbraDash();
      }
    });
  }

  function clearFogFromMaps(S) {
    if (S && S.scene) S.scene.fog = null;
    for (const id of ['radar-canvas', 'world-map-canvas', 'map-canvas']) {
      const c = document.getElementById(id);
      if (c && c.getContext) c.getContext('2d').clearRect(0, 0, c.width, c.height);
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
        return;
      }
    } else {
      clearFogFromMaps(S);
    }
  }

  function tick() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;
    const now = performance.now();
    State.lastTickMs = now;

    bindUiAndControls();
    syncDashIconVisibility(S);
    if (S.scene) buildLocationKiosks(S.scene);
    syncMapMarkers();

    if (State.pendingLink && now >= State.pendingLink.finishAtMs) completePendingLink();
    else if (State.pendingLink && State.activeTab === 'LINK') redrawAllKiosks();

    if (State.activeTab === 'MAP' && now - State.lastMapRedrawMs > 120) {
      State.lastMapRedrawMs = now;
      redrawAllKiosks();
    }

    processLinkedBlockRestocks(now);

    const t = now * 0.004;
    for (const k of State.kiosks) {
      const meta = BLOCK_META[k.block] || BLOCK_META[1];
      if (k.group && k.group.userData && k.group.userData.beacon) {
        k.group.userData.beacon.rotation.y += 0.04;
        k.group.userData.beacon.position.y = 9.9 + Math.sin(t) * 0.45;
        k.group.userData.beacon.material.color.setHex(State.linkOriginRoomId === k.roomId ? 0xffffff : meta.colorHex);
      }
      if (k.group && S.camera) {
        k.group.rotation.y = Math.atan2(S.camera.position.x - k.x, S.camera.position.z - k.z);
      }
    }

    drawFogOnMaps();
    updateZombieNightCycle(S, p);
    updateTurretsAgainstZombies(S);
  }

  GTA7.FalloutSurvival = {
    config: CFG,
    blocks: BLOCK_META,
    state: State,
    catalog: JUNK_CATALOG,
    blueprints: BUILD_BLUEPRINTS,
    getBlockConnectedComponents,
    getSupplyLineNodeIds,
    getBlockLinkStats,
    isBlockNetworkFull,
    getCompletedNetworksCount,
    isMaxOutputReached,
    collectLiveVehicles,
    findMinimapCanvases,
    syncMapMarkers,
    redrawAllKiosks,
    startKioskLink,
    cancelKioskLink,
    finishKioskLink,
    areRoomsLinked,
    collectKioskItem,
    collectAllFromKiosk,
    dropBankItemAt,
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
        syncMapMarkers();
        return res;
      };
    }
  }

  wrapStreetLife();
  setInterval(() => {
    wrapStreetLife();
    if (performance.now() - State.lastTickMs > 250) tick();
  }, 150);
})();
