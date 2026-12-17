window.GTA7 = window.GTA7 || {};

(function () {
  const MAX_GARAGE_LEVEL = 5;

  const CUSTOMS_CATALOG = [
    { id: 'paint_magenta', label: 'Respray: Hot Magenta', cost: 300, kind: 'paint', hex: 0xff2a85, color: 0xff2a85, len: 1.0, h: 1.1 },
    { id: 'paint_cyan', label: 'Respray: Electric Cyan', cost: 300, kind: 'paint', hex: 0x38bdf8, color: 0x38bdf8, len: 1.0, h: 1.1 },
    { id: 'paint_gold', label: 'Respray: Solar Gold', cost: 300, kind: 'paint', hex: 0xfacc15, color: 0xfacc15, len: 1.0, h: 1.1 },
    { id: 'paint_stealth', label: 'Respray: Midnight Stealth', cost: 300, kind: 'paint', hex: 0x0f172a, color: 0x64748b, len: 1.0, h: 1.1 },
    { id: 'spoiler', label: 'Carbon GT Wing Spoiler', cost: 650, kind: 'mod', modKey: 'spoiler', color: 0x38bdf8, len: 1.8, h: 0.75 },
    { id: 'neon', label: 'Neon Underglow Kit', cost: 500, kind: 'mod', modKey: 'neon', color: 0x22d3ee, len: 1.5, h: 0.7 },
    { id: 'turbo', label: 'Twin Turbo Tuning', baseCost: 1200, kind: 'mod', modKey: 'turbo', color: 0xf97316, len: 1.4, h: 1.1 },
    { id: 'nitro', label: 'Nitrous (N2O) Kit', baseCost: 1100, kind: 'mod', modKey: 'nitro', color: 0xf97316, len: 1.4, h: 1.0 },
    { id: 'repair', label: 'Full Chassis Repair', cost: 250, kind: 'mod', modKey: 'repair', color: 0x4ade80, len: 1.3, h: 1.0 },
    { id: 'tier_up', label: 'Upgrade Garage Level', baseCost: 1500, kind: 'tier', color: 0xfacc15, len: 1.6, h: 1.1 }
  ];

  const GARAGE_UPGRADE_COSTS = {
    1: 1500,
    2: 4500,
    3: 10000,
    4: 22000
  };

  const GARAGE_SPOTS = [
    { name: 'VICE CUSTOMS TUNING BAY', x: 60, z: -145, w: 34, d: 32, h: 14 },
    { name: 'OUTLAW CUSTOMS & LIFT KITS', x: -1100, z: -900, w: 58, d: 54, h: 22 },
    { name: 'DUNE RUNNER QUAD OUTPOST', x: -5320, z: 720, w: 64, d: 58, h: 22 }
  ];

  const CustomsWalls = {
    displays: [],
    nearest: null,
    hovered: null,
    lastPointer: null,
    activePreviewEntry: null,
    previewVeh: null,
    prevBodyHex: null,
    prevCabinHex: null,
    prevSpoilerVis: null,
    prevSpoilerMats: null,
    prevNeonVis: null,
    ghostSpoiler: null,
    ghostNeon: null,
    toastEl: null,
    toastTimer: 0,
    initialized: false
  };

  function getGarageLevel() {
    const S = GTA7.State || {};
    if (typeof S.garageLevel !== 'number' || S.garageLevel < 1) {
      S.garageLevel = (S.player && typeof S.player.customsTier === 'number' && S.player.customsTier >= 1)
        ? Math.min(MAX_GARAGE_LEVEL, S.player.customsTier)
        : 1;
    }
    return S.garageLevel;
  }

  function setGarageLevel(nextLevel) {
    const S = GTA7.State || {};
    const clamped = Math.max(1, Math.min(MAX_GARAGE_LEVEL, nextLevel));
    S.garageLevel = clamped;
    if (S.player) S.player.customsTier = clamped;
    return clamped;
  }

  function ensureVehPerfState(veh) {
    if (!veh) return null;
    if (typeof veh.baseMaxSpeed !== 'number') veh.baseMaxSpeed = veh.maxSpeed || 1.1;
    if (typeof veh.engineTier !== 'number') veh.engineTier = 0;
    if (typeof veh.turboTier !== 'number') veh.turboTier = 0;
    if (typeof veh.n2oTier !== 'number') veh.n2oTier = veh.hasNitro ? 1 : 0;
    veh.n2oLevel = veh.n2oTier;

    if (veh.n2oTier > 0) {
      veh.hasNitro = true;
      veh.maxNitro = veh.n2oTier * 100;
      veh.nitroMax = veh.maxNitro;
      if (typeof veh.nitro !== 'number') veh.nitro = veh.maxNitro;
      if (veh.nitro > veh.maxNitro) veh.nitro = veh.maxNitro;
    } else {
      veh.hasNitro = false;
      veh.maxNitro = 0;
      veh.nitroMax = 0;
      veh.nitro = 0;
    }
    return veh;
  }

  function applySpeedStats(veh) {
    ensureVehPerfState(veh);
    if (!veh) return;
    // Balanced speed curve up to Garage Lv 5 (~1.76x base speed)
    const mult = 1 + (veh.engineTier || 0) * 0.10 + (veh.turboTier || 0) * 0.045;
    veh.maxSpeed = Math.min(4.2, veh.baseMaxSpeed * mult);
  }

  function getMissingSpeedUpgrades(veh, garageLevel) {
    if (!veh) return ['Get inside a vehicle'];
    ensureVehPerfState(veh);
    const missing = [];
    if ((veh.engineTier || 0) < garageLevel) {
      missing.push(`Engine (${veh.engineTier || 0}/${garageLevel})`);
    }
    if ((veh.turboTier || 0) < garageLevel) {
      missing.push(`Turbo (${veh.turboTier || 0}/${garageLevel})`);
    }
    if ((veh.n2oTier || 0) < garageLevel) {
      missing.push(`N2O (${veh.n2oTier || 0}/${garageLevel})`);
    }
    return missing;
  }

  function blockPopups() {
    const S = GTA7.State;
    if (Array.isArray(S && S.interactiveSpots)) {
      for (let i = S.interactiveSpots.length - 1; i >= 0; i--) {
        if (S.interactiveSpots[i].modal === 'customs' || S.interactiveSpots[i].modal === 'gas') {
          S.interactiveSpots.splice(i, 1);
        }
      }
    }
    ['customs-modal', 'gas-modal'].forEach((id) => {
      const modal = document.getElementById(id);
      if (modal) modal.classList.add('hidden');
    });
    if (S && S.player && (S.player.activeModal === 'customs' || S.player.activeModal === 'gas')) {
      S.player.activeModal = null;
    }
  }

  function ensureToast() {
    if (CustomsWalls.toastEl) return CustomsWalls.toastEl;
    const hud = document.getElementById('hud');
    if (!hud) return null;

    const el = document.createElement('div');
    el.id = 'customs-wall-toast';
    el.style.cssText = [
      'position:fixed',
      'bottom:92px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(9,15,34,0.92)',
      'border:2px solid #facc15',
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
    CustomsWalls.toastEl = el;
    return el;
  }

  function showToast(msg, border = '#facc15') {
    const el = ensureToast();
    if (!el) return;
    el.style.borderColor = border;
    el.textContent = msg;
    el.style.display = 'block';
    CustomsWalls.toastTimer = 150;
  }

  function getItemCost(item, player, veh) {
    const gLv = getGarageLevel();
    if (item.kind === 'tier') {
      return GARAGE_UPGRADE_COSTS[gLv] || 25000;
    }
    if (item.modKey === 'turbo') {
      const nextT = Math.min(MAX_GARAGE_LEVEL, ((veh && veh.turboTier) || 0) + 1);
      return Math.round((item.baseCost || 1200) * Math.pow(1.65, nextT - 1));
    }
    if (item.modKey === 'nitro') {
      const nextT = Math.min(MAX_GARAGE_LEVEL, ((veh && veh.n2oTier) || 0) + 1);
      return Math.round((item.baseCost || 1100) * Math.pow(1.65, nextT - 1));
    }
    return item.cost || 0;
  }

  function getTargetVehicle() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return null;
    if (p.inVehicle && !p.inVehicle.exploded) return ensureVehPerfState(p.inVehicle);
    if (Array.isArray(S.vehicles)) {
      const near = S.vehicles.find((veh) => !veh.exploded && Math.hypot(veh.x - p.x, veh.z - p.z) < 14);
      return near ? ensureVehPerfState(near) : null;
    }
    return null;
  }

  function setSpoilerGhostState(veh, enabled) {
    if (!veh || !veh.mesh || !veh.mesh.userData || !veh.mesh.userData.spoiler) return null;
    const sp = veh.mesh.userData.spoiler;
    if (enabled) {
      const saved = [];
      sp.traverse((child) => {
        if (child.isMesh && child.material) {
          saved.push({
            mat: child.material,
            transparent: child.material.transparent,
            opacity: child.material.opacity
          });
          child.material.transparent = true;
          child.material.opacity = 0.45;
        }
      });
      sp.visible = true;
      return saved;
    }
    return null;
  }

  function restoreSpoilerState(veh, savedMats, prevVis) {
    if (!veh || !veh.mesh || !veh.mesh.userData || !veh.mesh.userData.spoiler) return;
    const sp = veh.mesh.userData.spoiler;
    if (Array.isArray(savedMats)) {
      savedMats.forEach((entry) => {
        if (entry && entry.mat) {
          entry.mat.transparent = entry.transparent;
          entry.mat.opacity = entry.opacity;
        }
      });
    }
    if (prevVis !== null && prevVis !== undefined) {
      sp.visible = prevVis;
    }
  }

  function ensurePreviewMeshes(veh) {
    if (!veh || !veh.mesh || !window.THREE) return;

    if (!CustomsWalls.ghostSpoiler) {
      const spGroup = new THREE.Group();
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.48
      });
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 0.95), ghostMat);
      wing.position.set(0, 2.55, -4.15);
      const sL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.42), ghostMat);
      sL.position.set(-1.15, 2.15, -4.15);
      const sR = sL.clone();
      sR.position.x = 1.15;
      spGroup.add(wing, sL, sR);
      spGroup.visible = false;
      CustomsWalls.ghostSpoiler = spGroup;
    }

    if (!CustomsWalls.ghostNeon) {
      const nMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide
      });
      const nMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.2), nMat);
      nMesh.rotation.x = -Math.PI / 2;
      nMesh.position.y = 0.16;
      nMesh.visible = false;
      CustomsWalls.ghostNeon = nMesh;
    }

    if (CustomsWalls.ghostSpoiler.parent !== veh.mesh) {
      if (CustomsWalls.ghostSpoiler.parent) CustomsWalls.ghostSpoiler.parent.remove(CustomsWalls.ghostSpoiler);
      veh.mesh.add(CustomsWalls.ghostSpoiler);
    }
    if (CustomsWalls.ghostNeon.parent !== veh.mesh) {
      if (CustomsWalls.ghostNeon.parent) CustomsWalls.ghostNeon.parent.remove(CustomsWalls.ghostNeon);
      veh.mesh.add(CustomsWalls.ghostNeon);
    }
  }

  function clearTransparentPreview(commitCurrent = false) {
    const veh = CustomsWalls.previewVeh;
    if (veh && veh.mesh && veh.mesh.userData) {
      restoreSpoilerState(veh, CustomsWalls.prevSpoilerMats, commitCurrent ? true : CustomsWalls.prevSpoilerVis);
      if (!commitCurrent) {
        if (CustomsWalls.prevBodyHex !== null && veh.mesh.userData.bodyMat) {
          veh.mesh.userData.bodyMat.color.setHex(CustomsWalls.prevBodyHex);
        }
        if (CustomsWalls.prevCabinHex !== null && veh.mesh.userData.cabinMat) {
          veh.mesh.userData.cabinMat.color.setHex(CustomsWalls.prevCabinHex);
        }
        if (CustomsWalls.prevNeonVis !== null && veh.mesh.userData.neonGlow) {
          veh.mesh.userData.neonGlow.visible = CustomsWalls.prevNeonVis;
        }
      }
    }

    if (CustomsWalls.ghostSpoiler) CustomsWalls.ghostSpoiler.visible = false;
    if (CustomsWalls.ghostNeon) CustomsWalls.ghostNeon.visible = false;

    CustomsWalls.activePreviewEntry = null;
    CustomsWalls.previewVeh = null;
    CustomsWalls.prevBodyHex = null;
    CustomsWalls.prevCabinHex = null;
    CustomsWalls.prevSpoilerVis = null;
    CustomsWalls.prevSpoilerMats = null;
    CustomsWalls.prevNeonVis = null;
  }

  function syncTransparentPreview(entry) {
    const veh = getTargetVehicle();
    if (!entry || !veh || !veh.mesh) {
      clearTransparentPreview(false);
      return;
    }

    if (CustomsWalls.activePreviewEntry !== entry || CustomsWalls.previewVeh !== veh) {
      clearTransparentPreview(false);
      CustomsWalls.activePreviewEntry = entry;
      CustomsWalls.previewVeh = veh;

      const ud = veh.mesh.userData || {};
      CustomsWalls.prevBodyHex = ud.bodyMat && ud.bodyMat.color ? ud.bodyMat.color.getHex() : null;
      CustomsWalls.prevCabinHex = ud.cabinMat && ud.cabinMat.color ? ud.cabinMat.color.getHex() : null;
      CustomsWalls.prevSpoilerVis = ud.spoiler ? ud.spoiler.visible : null;
      CustomsWalls.prevNeonVis = ud.neonGlow ? ud.neonGlow.visible : null;
    }

    ensurePreviewMeshes(veh);
    const ud = veh.mesh.userData || {};
    const item = entry.item;

    if (CustomsWalls.ghostSpoiler) CustomsWalls.ghostSpoiler.visible = false;
    if (CustomsWalls.ghostNeon) CustomsWalls.ghostNeon.visible = false;

    if (item.kind === 'paint') {
      if (ud.bodyMat) ud.bodyMat.color.setHex(item.hex);
      if (ud.cabinMat) ud.cabinMat.color.setHex(item.hex);
    } else if (item.modKey === 'spoiler') {
      if (ud.spoiler) {
        if (!CustomsWalls.prevSpoilerMats) {
          CustomsWalls.prevSpoilerMats = setSpoilerGhostState(veh, true);
        }
        ud.spoiler.visible = true;
      } else if (CustomsWalls.ghostSpoiler) {
        CustomsWalls.ghostSpoiler.visible = true;
      }
    } else if (item.modKey === 'neon') {
      if (CustomsWalls.ghostNeon) {
        CustomsWalls.ghostNeon.material.color.setHex(item.color);
        CustomsWalls.ghostNeon.visible = true;
      }
    }
  }

  function decorateViceNeoGarages() {
    const S = GTA7.State;
    if (!S || !S.scene) return;

    GARAGE_SPOTS.forEach((gs) => {
      const deco = new THREE.Group();
      deco.position.set(gs.x, 0, gs.z);

      const neonPink = new THREE.MeshBasicMaterial({ color: 0xff2a85 });
      const darkSteel = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(gs.w + 0.8, 0.55, gs.d + 0.8), neonPink);
      topBar.position.y = Math.min(gs.h, 14) + 0.35;
      topBar.raycast = () => {};

      [-gs.d * 0.44, gs.d * 0.44].forEach((pz) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.5, 1.1), darkSteel);
        pillar.position.set(gs.w * 0.46, 4.25, pz);
        pillar.raycast = () => {};
        deco.add(pillar);
      });

      deco.add(topBar);
      S.scene.add(deco);
    });
  }

  function buildWallPart(item, worldX, worldY, worldZ, rotY, facingX, facingZ) {
    const S = GTA7.State;
    const group = new THREE.Group();
    group.position.set(worldX, worldY, worldZ);
    group.rotation.y = rotY;

    const plateMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3, metalness: 0.8 });
    const trimMat = new THREE.MeshBasicMaterial({ color: item.color });
    const partMat = new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.25, metalness: 0.75 });

    const board = new THREE.Mesh(new THREE.BoxGeometry(item.len + 0.85, item.h + 0.7, 0.26), plateMat);
    board.castShadow = true;
    group.add(board);

    const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(item.len + 1.0, 0.14, 0.32), trimMat);
    accentStrip.position.y = -(item.h + 0.7) / 2 - 0.06;
    group.add(accentStrip);

    if (item.kind === 'paint') {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 12), partMat);
      can.position.set(0, 0, 0.22);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 12), plateMat);
      lid.position.set(0, 0.42, 0.22);
      group.add(can, lid);
    } else if (item.modKey === 'spoiler') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(item.len * 0.85, 0.16, 0.45), partMat);
      wing.position.set(0, 0.22, 0.26);
      const sL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.22), plateMat);
      sL.position.set(-item.len * 0.28, 0.04, 0.24);
      const sR = sL.clone();
      sR.position.x = item.len * 0.28;
      group.add(wing, sL, sR);
    } else if (item.modKey === 'turbo' || item.modKey === 'nitro') {
      const snail = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.36, 14), partMat);
      snail.rotation.x = Math.PI / 2;
      snail.position.set(-0.18, 0, 0.24);
      const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.28), plateMat);
      intercooler.position.set(0.28, -0.05, 0.22);
      group.add(snail, intercooler);
    } else {
      const core = new THREE.Mesh(new THREE.BoxGeometry(item.len * 0.65, item.h * 0.5, 0.32), partMat);
      core.position.set(0, 0, 0.22);
      group.add(core);
    }

    const spotX = worldX + facingX * 2.2;
    const spotZ = worldZ + facingZ * 2.2;
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.05, 24),
      new THREE.MeshBasicMaterial({ color: item.color, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(spotX, 0.28, spotZ);
    pad.raycast = () => {};

    S.scene.add(group);
    S.scene.add(pad);
    if (Array.isArray(S.aimTargets)) {
      S.aimTargets.push(group);
    }

    const entry = {
      item,
      mesh: group,
      pad,
      spotX,
      spotZ,
      wallX: worldX,
      wallZ: worldZ,
      radius: 3.4
    };
    group.userData.customsWallItem = entry;
    CustomsWalls.displays.push(entry);
  }

  function populateCustomsWalls() {
    const S = GTA7.State;
    if (!S || !S.scene || CustomsWalls.initialized) return;
    CustomsWalls.initialized = true;

    blockPopups();
    decorateViceNeoGarages();

    const wallThick = 1.6;
    GARAGE_SPOTS.forEach((gs) => {
      const halfD = gs.d / 2;
      const wallY = 4.5;
      const split = Math.ceil(CUSTOMS_CATALOG.length / 2);
      const northItems = CUSTOMS_CATALOG.slice(0, split);
      const southItems = CUSTOMS_CATALOG.slice(split);

      northItems.forEach((item, idx) => {
        const span = gs.w - 8;
        const offsetX =
          northItems.length > 1 ? -span / 2 + (span / (northItems.length - 1)) * idx : 0;
        buildWallPart(item, gs.x + offsetX, wallY, gs.z - halfD + wallThick + 0.16, 0, 0, 1);
      });

      southItems.forEach((item, idx) => {
        const span = gs.w - 8;
        const offsetX =
          southItems.length > 1 ? -span / 2 + (span / (southItems.length - 1)) * idx : 0;
        buildWallPart(item, gs.x + offsetX, wallY, gs.z + halfD - wallThick - 0.16, Math.PI, 0, -1);
      });
    });
  }

  function protectGaragesFromAiAmbulances() {
    const S = GTA7.State;
    if (!S || !Array.isArray(S.vehicles)) return;
    const p = S.player;

    for (const v of S.vehicles) {
      if (v.type !== 'ambulance' || v.exploded || v === p?.inVehicle) continue;
      for (const gs of GARAGE_SPOTS) {
        const halfW = gs.w / 2 + 4;
        const halfD = gs.d / 2 + 4;
        if (Math.abs(v.x - gs.x) < halfW && Math.abs(v.z - gs.z) < halfD) {
          const awayAngle = Math.atan2(v.x - gs.x, v.z - gs.z) || Math.PI / 2;
          v.yaw = awayAngle;
          v.speed = 0.85;
          v.x += Math.sin(awayAngle) * 1.4;
          v.z += Math.cos(awayAngle) * 1.4;
          v.targetPed = null;
          if (v.mesh) {
            v.mesh.position.set(v.x, v.y || 0, v.z);
            v.mesh.rotation.y = v.yaw;
          }
        }
      }
    }
  }

  function lockInWallPart(entry) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !entry || !entry.item) return false;

    const gLv = getGarageLevel();
    const item = entry.item;
    const v = getTargetVehicle();

    if (item.kind === 'tier') {
      if (gLv >= MAX_GARAGE_LEVEL) {
        showToast(`Garage is already MAX Level ${MAX_GARAGE_LEVEL}!`, '#38bdf8');
        return true;
      }
      if (!v) {
        showToast('Get inside a vehicle so speed upgrades can be checked before upgrading Garage!', '#f97316');
        return true;
      }
      const missing = getMissingSpeedUpgrades(v, gLv);
      if (missing.length > 0) {
        showToast(`Max all Lv ${gLv} speed upgrades first: ${missing.join(', ')}`, '#f43f5e');
        if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
          GTA7.Audio.playUiChime(false);
        }
        return true;
      }

      const cost = getItemCost(item, p, v);
      if (p.money < cost) {
        showToast(`Need $${cost.toLocaleString()} to upgrade Garage to Lv ${gLv + 1} (Cash: $${p.money.toLocaleString()})`, '#f43f5e');
        if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
          GTA7.Audio.playUiChime(false);
        }
        return true;
      }

      p.money -= cost;
      const nextLv = setGarageLevel(gLv + 1);
      clearTransparentPreview(true);
      showToast(`Garage upgraded to Level ${nextLv}! Tier ${nextLv} speed upgrades unlocked (-$${cost.toLocaleString()})`);
      if (GTA7.GarageProgression && typeof GTA7.GarageProgression.refreshUI === 'function') {
        GTA7.GarageProgression.refreshUI();
      }
      if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
        GTA7.Audio.playUiChime(true);
      }
      return true;
    }

    if (!v) {
      showToast('Pull a vehicle near the bay to lock in garage parts!', '#f97316');
      return true;
    }

    // Prevent double-purchasing turbo or nitro tiers already owned for current Garage Level
    if (item.modKey === 'turbo') {
      const curT = v.turboTier || 0;
      if (curT >= MAX_GARAGE_LEVEL) {
        showToast(`Twin Turbo is already MAX Tier ${MAX_GARAGE_LEVEL}!`, '#38bdf8');
        return true;
      }
      if (curT >= gLv) {
        showToast(`Twin Turbo T${curT} is already installed! Upgrade Garage to Lv ${gLv + 1} first.`, '#f97316');
        return true;
      }
    }

    if (item.modKey === 'nitro') {
      const curN = v.n2oTier || 0;
      if (curN >= MAX_GARAGE_LEVEL) {
        showToast(`N2O Kit is already MAX Tier ${MAX_GARAGE_LEVEL}!`, '#38bdf8');
        return true;
      }
      if (curN >= gLv) {
        showToast(`N2O Kit T${curN} is already installed! Upgrade Garage to Lv ${gLv + 1} first.`, '#f97316');
        return true;
      }
    }

    const cost = getItemCost(item, p, v);
    if (p.money < cost) {
      showToast(`Need $${cost.toLocaleString()} to lock in ${item.label} (Cash: $${p.money.toLocaleString()})`, '#f43f5e');
      if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
        GTA7.Audio.playUiChime(false);
      }
      return true;
    }

    p.money -= cost;

    if (item.kind === 'paint') {
      if (v.mesh && v.mesh.userData) {
        if (v.mesh.userData.bodyMat) v.mesh.userData.bodyMat.color.setHex(item.hex);
        if (v.mesh.userData.cabinMat) v.mesh.userData.cabinMat.color.setHex(item.hex);
      }
      p.wantedLevel = 0;
      S.pendingDispatch = null;
      showToast(`Locked in ${item.label} & Cleared Wanted — $${cost.toLocaleString()}`);
    } else if (item.modKey === 'spoiler') {
      if (v.mesh && v.mesh.userData && v.mesh.userData.spoiler) {
        v.mesh.userData.spoiler.visible = true;
      }
      showToast(`Locked in Carbon GT Wing Spoiler on ${v.name} — $${cost.toLocaleString()}`);
    } else if (item.modKey === 'neon') {
      if (v.mesh && v.mesh.userData && v.mesh.userData.neonGlow) {
        v.mesh.userData.neonGlow.visible = true;
      }
      showToast(`Locked in Neon Underglow on ${v.name} — $${cost.toLocaleString()}`);
    } else if (item.modKey === 'turbo') {
      const nextT = (v.turboTier || 0) + 1;
      v.turboTier = nextT;
      // Also bump engineTier if not yet at nextT when tuned at the wall, or keep separate
      if ((v.engineTier || 0) < nextT) v.engineTier = nextT;
      applySpeedStats(v);
      showToast(`Locked in Twin Turbo T${nextT} on ${v.name} — $${cost.toLocaleString()}`);
    } else if (item.modKey === 'nitro') {
      const nextN = (v.n2oTier || 0) + 1;
      v.n2oTier = nextN;
      v.n2oLevel = nextN;
      v.hasNitro = true;
      v.maxNitro = nextN * 100;
      v.nitroMax = v.maxNitro;
      v.nitro = v.maxNitro;
      showToast(`Locked in N2O Kit T${nextN} on ${v.name} (Hold SPACE to Boost) — $${cost.toLocaleString()}`);
    } else if (item.modKey === 'repair') {
      p.health = p.maxHealth;
      v.hp = v.maxHp;
      if (v.hasNitro) v.nitro = v.maxNitro || 100;
      v.onFire = false;
      if (v.fireMesh && S.scene) {
        S.scene.remove(v.fireMesh);
        v.fireMesh = null;
      }
      showToast(`Locked in Full Repair on ${v.name} & HP — $${cost.toLocaleString()}`);
    }

    clearTransparentPreview(true);
    if (GTA7.GarageProgression && typeof GTA7.GarageProgression.refreshUI === 'function') {
      GTA7.GarageProgression.refreshUI();
    }

    if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
      GTA7.Audio.playUiChime(true);
    }
    return true;
  }

  function findNearestCustomsDisplay() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.isFreefalling || p.activeModal) return null;

    const refX = p.inVehicle ? p.inVehicle.x : p.x;
    const refZ = p.inVehicle ? p.inVehicle.z : p.z;
    const maxDist = p.inVehicle ? 3.5 : 2.5;

    let best = null;
    let bestDist = Infinity;

    for (const d of CustomsWalls.displays) {
      const dist = Math.hypot(refX - d.spotX, refZ - d.spotZ);
      if (dist <= maxDist && dist < bestDist) {
        best = d;
        bestDist = dist;
      }
    }

    return best;
  }

  function raycastCustomsEntry(clientX, clientY) {
    const S = GTA7.State;
    const cam = S && S.camera;
    const p = S && S.player;
    if (!cam || !p || !window.THREE || CustomsWalls.displays.length === 0) return null;

    const wrap = document.getElementById('canvas-container');
    const canvas = wrap ? wrap.querySelector('canvas') : null;
    const rect = canvas ? canvas.getBoundingClientRect() : null;
    if (!rect || rect.width === 0 || rect.height === 0) return null;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cam);

    const roots = CustomsWalls.displays.map((d) => d.mesh);
    const hits = raycaster.intersectObjects(roots, true);
    const refX = p.inVehicle ? p.inVehicle.x : p.x;
    const refZ = p.inVehicle ? p.inVehicle.z : p.z;
    const maxHoverRange = p.inVehicle ? 9.5 : 8.0;

    for (const h of hits) {
      let obj = h.object;
      while (obj && !obj.userData?.customsWallItem) {
        obj = obj.parent;
      }
      if (obj && obj.userData.customsWallItem) {
        const entry = obj.userData.customsWallItem;
        if (Math.hypot(refX - entry.spotX, refZ - entry.spotZ) <= maxHoverRange) {
          return entry;
        }
      }
    }
    return null;
  }

  function updateCustomsHighlights() {
    const S = GTA7.State;
    const p = S && S.player;
    blockPopups();
    protectGaragesFromAiAmbulances();

    if (CustomsWalls.lastPointer && p && !p.isFreefalling && !p.activeModal) {
      CustomsWalls.hovered = raycastCustomsEntry(CustomsWalls.lastPointer.x, CustomsWalls.lastPointer.y);
    } else {
      CustomsWalls.hovered = null;
    }

    CustomsWalls.nearest = findNearestCustomsDisplay();

    if (CustomsWalls.toastTimer > 0) {
      CustomsWalls.toastTimer--;
      if (CustomsWalls.toastTimer === 0 && CustomsWalls.toastEl) {
        CustomsWalls.toastEl.style.display = 'none';
      }
    }

    const previewTarget = CustomsWalls.hovered || CustomsWalls.nearest;
    syncTransparentPreview(previewTarget);

    for (const d of CustomsWalls.displays) {
      const isFocused = d === previewTarget;
      const pulse = isFocused ? 1.15 + Math.sin(performance.now() * 0.01) * 0.12 : 1.0;
      d.mesh.scale.setScalar(pulse);
    }

    const banner = document.getElementById('prompt-banner');
    if (banner && previewTarget && p && !p.activeModal && !p.isFreefalling) {
      const veh = getTargetVehicle();
      const cost = getItemCost(previewTarget.item, p, veh);
      const gLv = getGarageLevel();
      let suffix = '';
      if (previewTarget.item.modKey === 'turbo' && veh && (veh.turboTier || 0) >= gLv) {
        suffix = ' [OWNED FOR LV ' + gLv + ']';
      } else if (previewTarget.item.modKey === 'nitro' && veh && (veh.n2oTier || 0) >= gLv) {
        suffix = ' [OWNED FOR LV ' + gLv + ']';
      } else if (previewTarget.item.kind === 'tier' && veh) {
        const missing = getMissingSpeedUpgrades(veh, gLv);
        if (missing.length > 0) suffix = ' [NEED: ' + missing.join(', ') + ']';
      }
      banner.textContent = `PREVIEW: ${previewTarget.item.label} ($${cost.toLocaleString()})${suffix} — Click or [R] to Lock In`;
      banner.classList.remove('hidden');
    }
  }

  window.addEventListener('pointermove', (e) => {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.isFreefalling || p.activeModal) {
      CustomsWalls.lastPointer = null;
      CustomsWalls.hovered = null;
      return;
    }
    CustomsWalls.lastPointer = { x: e.clientX, y: e.clientY };
    CustomsWalls.hovered = raycastCustomsEntry(e.clientX, e.clientY);
  });

  window.addEventListener('pointerdown', (e) => {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.isFreefalling || p.activeModal) return;

    CustomsWalls.lastPointer = { x: e.clientX, y: e.clientY };
    const entry = raycastCustomsEntry(e.clientX, e.clientY);
    if (!entry) return;

    const refX = p.inVehicle ? p.inVehicle.x : p.x;
    const refZ = p.inVehicle ? p.inVehicle.z : p.z;
    const maxRange = p.inVehicle ? 9.5 : 8.0;

    if (Math.hypot(refX - entry.spotX, refZ - entry.spotZ) <= maxRange) {
      lockInWallPart(entry);
    } else {
      const veh = getTargetVehicle();
      const cost = getItemCost(entry.item, p, veh);
      showToast(`Previewing ${entry.item.label} — pull closer to lock in ($${cost.toLocaleString()})`);
    }
  });

  if (typeof GTA7.initWorld === 'function') {
    const origInitWorld = GTA7.initWorld;
    GTA7.initWorld = function () {
      const res = origInitWorld.apply(this, arguments);
      populateCustomsWalls();
      return res;
    };
  }

  if (typeof GTA7.handleInteract === 'function') {
    const origHandleInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      blockPopups();
      const target = CustomsWalls.hovered || findNearestCustomsDisplay();
      if (target) {
        lockInWallPart(target);
        return;
      }
      return origHandleInteract.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origUpdateStreetLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origUpdateStreetLife.apply(this, arguments);
      if (!CustomsWalls.initialized && GTA7.State && GTA7.State.scene) {
        populateCustomsWalls();
      }
      updateCustomsHighlights();
      return res;
    };
  }
})();
