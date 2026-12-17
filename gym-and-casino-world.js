window.GTA7 = window.GTA7 || {};

(function () {
  const GYM_POS = { x: -1100, z: 300, w: 68, d: 62 };
  const CASINO_POS = { x: -1700, z: -300, w: 130, d: 120 };

  const WorldVenues = {
    initialized: false,
    spots: [],
    toastEl: null,
    toastTimer: 0,
    liftAnimTimer: 0,
    liftBarMesh: null
  };

  function ensureToast() {
    if (WorldVenues.toastEl) return WorldVenues.toastEl;
    const hud = document.getElementById('hud');
    if (!hud) return null;

    const el = document.createElement('div');
    el.id = 'venue-world-toast';
    el.style.cssText = [
      'position:fixed',
      'bottom:92px',
      'left:50%',
      'transform:translateX(-50%)',
      'background:rgba(9,15,34,0.94)',
      'border:2px solid #38bdf8',
      'color:#f8fafc',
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
    WorldVenues.toastEl = el;
    return el;
  }

  function showToast(msg, borderColor = '#38bdf8') {
    const el = ensureToast();
    if (!el) return;
    el.style.borderColor = borderColor;
    el.textContent = msg;
    el.style.display = 'block';
    WorldVenues.toastTimer = 165;
  }

  function stripGymAndCasinoPopups() {
    const S = GTA7.State;
    if (Array.isArray(S && S.interactiveSpots)) {
      for (let i = S.interactiveSpots.length - 1; i >= 0; i--) {
        const m = S.interactiveSpots[i].modal;
        if (m === 'gym' || m === 'casino') {
          S.interactiveSpots.splice(i, 1);
        }
      }
    }
    ['gym-modal', 'casino-modal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.add('hidden');
        el.style.display = 'none';
      }
    });
    if (S && S.player && (S.player.activeModal === 'gym' || S.player.activeModal === 'casino')) {
      S.player.activeModal = null;
    }
  }

  function createStaffMember(scene, x, z, yaw, shirtHex, accentHex, roleLabel) {
    const S = GTA7.State;
    const mesh =
      GTA7.Models && typeof GTA7.Models.createHumanMesh === 'function'
        ? GTA7.Models.createHumanMesh({
            isPlayer: false,
            jacketHex: shirtHex,
            accentHex: accentHex,
            pantsHex: 0x090d16,
            skinHex: 0xe0ac69,
            hairHex: 0x18181b
          })
        : new THREE.Group();

    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    mesh.userData.staffRole = roleLabel;
    scene.add(mesh);
    if (Array.isArray(S.aimTargets)) {
      S.aimTargets.push(mesh);
    }
    return mesh;
  }

  function registerSpot(spot) {
    WorldVenues.spots.push(spot);
  }

  function buildGymInteriorAndWeights(scene) {
    const S = GTA7.State;
    const { x: gx, z: gz } = GYM_POS;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 });
    const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matGreen = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });

    // 1. Bench Press + Barbell Rack (lift weights for +20 Max HP)
    const benchGroup = new THREE.Group();
    benchGroup.position.set(gx - 12, 0, gz - 8);

    const gymMat = new THREE.Mesh(new THREE.BoxGeometry(7, 0.2, 6), matGreen);
    gymMat.position.y = 0.1;
    const benchPad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 4.2), plateMat);
    benchPad.position.set(0, 0.45, 0);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 10), steelMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 2.3, 0.8);

    [-2.2, 2.2].forEach((wx) => {
      const weightPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.28, 18), accentMat);
      weightPlate.rotation.z = Math.PI / 2;
      weightPlate.position.set(wx, 2.3, 0.8);
      benchGroup.add(weightPlate);
    });

    benchGroup.add(gymMat, benchPad, bar);
    scene.add(benchGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(benchGroup);

    const benchRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    benchRing.rotation.x = -Math.PI / 2;
    benchRing.position.set(gx - 12, 0.26, gz - 5.2);
    benchRing.raycast = () => {};
    scene.add(benchRing);

    registerSpot({
  id: 'casino_slots',
  label: 'Mega Slots ($1,000 Spin)',
  cost: 1000,
  x: cx - 34.8,
  z: cz - 2,
  radius: 4.2,
  requiresVehicle: false,
  action(p) {
    const roll = Math.random();
    if (roll < 0.04) {
      p.money += 15000;
      showToast('💎 TRIPLE DIAMOND JACKPOT! Won $15,000!', '#4ade80');
    } else if (roll < 0.20) {
      p.money += 1800;
      showToast('Bar / 7s hit! Won $1,800!', '#4ade80');
    } else {
      showToast('No match on the reels (-$1,000)', '#f43f5e');
    }
  }
});

    // 2. Dumbbell Rack & Sparring Bag (+15% Sprint Speed)
    const rackGroup = new THREE.Group();
    rackGroup.position.set(gx - 12, 0, gz + 9);

    const rackStand = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.5, 1.2), steelMat);
    rackStand.position.y = 0.75;
    const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 4.2, 14), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 }));
    bag.position.set(3.8, 3.2, 0);

    [-1.8, 0, 1.8].forEach((dx) => {
      const db = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 0.45), accentMat);
      db.position.set(dx, 1.65, 0);
      rackGroup.add(db);
    });

    rackGroup.add(rackStand, bag);
    scene.add(rackGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(rackGroup);

    const bagRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    bagRing.rotation.x = -Math.PI / 2;
    bagRing.position.set(gx - 10.2, 0.26, gz + 9);
    bagRing.raycast = () => {};
    scene.add(bagRing);

    registerSpot({
      id: 'casino_valet',
      label: 'Valet Park Vehicle ($25 • Park & Step Inside)',
      cost: 25,
      x: valetX,
      z: valetZ,
      radius: 9.5,
      requiresVehicle: true,
      action(p) {
        // ...existing valet action...
      }
    });

    // Paste the low-stakes spot right here, inside buildCasinoInteriorAndValet(scene):
    // Low-stakes dice table + pair of dice prop at (cx - 12, cz - 8)
    const diceGroup = new THREE.Group();
    diceGroup.position.set(cx - 14.5, 0, cz - 8);

    const diceTable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 5.2), feltGreen);
    diceTable.position.y = 0.58;
    const diceRail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 5.4), goldMat);
    diceRail.position.y = 1.18;

    const dieMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const pipMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });

    const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), dieMat);
    die1.position.set(0.35, 1.48, -0.55);
    die1.rotation.set(0.3, 0.5, 0.2);

    const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), dieMat);
    die2.position.set(0.55, 1.48, 0.45);
    die2.rotation.set(-0.25, 0.8, 0.4);

    const pip1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.48), pipMat);
    pip1.position.copy(die1.position);
    const pip2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.48), pipMat);
    pip2.position.copy(die2.position);

    diceGroup.add(diceTable, diceRail, die1, die2, pip1, pip2);
    scene.add(diceGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(diceGroup);

    const lowPad = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
    );
    lowPad.rotation.x = -Math.PI / 2;
    lowPad.position.set(cx - 12, 0.26, cz - 8);
    lowPad.raycast = () => {};
    scene.add(lowPad);

    registerSpot({
      id: 'casino_low_stakes',
      label: 'Side-Parlor Dice / Low Bet ($50 Bet)',
      cost: 50,
      x: cx - 12,
      z: cz - 8,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.49) {
          p.money += 100;
          showToast('Nice roll! Won $100 back-room payout!', '#4ade80');
        } else {
          showToast('Came up short (-$50)', '#f43f5e');
        }
      }
    });
    const lowPad = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
    );
    lowPad.rotation.x = -Math.PI / 2;
    lowPad.position.set(cx - 12, 0.26, cz - 8);
    lowPad.raycast = () => {};
    scene.add(lowPad);

    registerSpot({
      id: 'casino_low_stakes',
      label: 'Side-Parlor Dice / Low Bet ($50 Bet)',
      cost: 50,
      x: cx - 12,
      z: cz - 8,
      radius: 3.6,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.49) {
          p.money += 100;
          showToast('Nice roll! Won $100 back-room payout!', '#4ade80');
        } else {
          showToast('Came up short (-$50)', '#f43f5e');
        }
      }
    });
  }

    // 3. Protein Shake Station (Full Heal)
    const shakeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    shakeRing.rotation.x = -Math.PI / 2;
    shakeRing.position.set(gx - 16, 0.26, gz + 1.5);
    shakeRing.raycast = () => {};
    scene.add(shakeRing);

    registerSpot({
      id: 'gym_shake',
      label: 'Protein Shake ($60 • Full HP)',
      cost: 60,
      x: gx - 16,
      z: gz + 1.5,
      radius: 3.4,
      requiresVehicle: false,
      action(p) {
        p.health = p.maxHealth;
        showToast('Protein Shake downed! Health restored to 100% (-$60)', '#facc15');
      }
    });

    createStaffMember(scene, gx - 21, gz + 1.5, Math.PI / 2, 0x0284c7, 0xfacc15, 'Gym Trainer');
  }

  function buildCasinoInteriorAndValet(scene) {
    const S = GTA7.State;
    const { x: cx, z: cz, w: cw } = CASINO_POS;

    const feltGreen = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.7 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });

    // 1. Roulette Table + Dealer
    const rouletteGroup = new THREE.Group();
    rouletteGroup.position.set(cx - 24, 0, cz - 18);
    const rTable = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.3, 11), feltGreen);
    rTable.position.y = 0.65;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.45, 24), goldMat);
    wheel.position.set(0, 1.45, -3.2);
    rouletteGroup.add(rTable, wheel);
    scene.add(rouletteGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(rouletteGroup);

    createStaffMember(scene, cx - 28.5, cz - 18, Math.PI / 2, 0x0f172a, 0xfacc15, 'Roulette Croupier');

    const rPad = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
    );
    rPad.rotation.x = -Math.PI / 2;
    rPad.position.set(cx - 20.2, 0.26, cz - 18);
    rPad.raycast = () => {};
    scene.add(rPad);

    registerSpot({
      id: 'casino_roulette',
      label: 'Roulette Table ($500 Bet)',
      cost: 500,
      x: cx - 20.2,
      z: cz - 18,
      radius: 3.8,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.48) {
          p.money += 1000;
          showToast('Roulette landed RED! Won $1,000 payout!', '#4ade80');
        } else {
          showToast('House wins on BLACK (-$500)', '#f43f5e');
        }
      }
    });

    // 2. VIP Blackjack Table + Dealer
    const bjGroup = new THREE.Group();
    bjGroup.position.set(cx - 24, 0, cz + 14);
    const bjTable = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.8, 1.3, 20), feltGreen);
    bjTable.position.y = 0.65;
    const bjRail = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.25, 10, 24), velvetMat);
    bjRail.rotation.x = Math.PI / 2;
    bjRail.position.y = 1.32;
    bjGroup.add(bjTable, bjRail);
    scene.add(bjGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(bjGroup);

    createStaffMember(scene, cx - 29.5, cz + 14, Math.PI / 2, 0x0f172a, 0x38bdf8, 'VIP Blackjack Dealer');

    const bjPad = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    bjPad.rotation.x = -Math.PI / 2;
    bjPad.position.set(cx - 19.2, 0.26, cz + 14);
    bjPad.raycast = () => {};
    scene.add(bjPad);

    registerSpot({
      id: 'casino_blackjack',
      label: 'VIP Blackjack ($2,500 Bet)',
      cost: 2500,
      x: cx - 19.2,
      z: cz + 14,
      radius: 4.0,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.46) {
          p.money += 5250;
          showToast('BLACKJACK! Won $5,250!', '#4ade80');
        } else {
          showToast('Dealer drew 21! House takes -$2,500', '#f43f5e');
        }
      }
    });

    // 3. Row of Slot Machines + Floor Host
    const slotGroup = new THREE.Group();
    slotGroup.position.set(cx - 38, 0, cz - 2);
    for (let i = -2; i <= 2; i++) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 2.0), slotMat);
      cab.position.set(0, 2.1, i * 3.6);
      const topLight = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.5), goldMat);
      topLight.position.set(0, 4.35, i * 3.6);
      slotGroup.add(cab, topLight);
    }
    scene.add(slotGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(slotGroup);

    createStaffMember(scene, cx - 42, cz - 10, Math.PI / 2, 0xbe123c, 0xfacc15, 'Casino Floor Host');

    const slotPad = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    slotPad.rotation.x = -Math.PI / 2;
    slotPad.position.set(cx - 34.8, 0.26, cz - 2);
    slotPad.raycast = () => {};
    scene.add(slotPad);

    registerSpot({
      id: 'casino_slots',
      label: 'Mega Slots ($1,000 Spin)',
      cost: 1000,
      x: cx - 34.8,
      z: cz - 2,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        const roll = Math.random();
        if (roll < 0.12) {
          p.money += 15000;
          showToast('TRIPLE DIAMOND JACKPOT! Won $15,000!', '#4ade80');
        } else if (roll < 0.42) {
          p.money += 2000;
          showToast('Cherry win! Won $2,000!', '#4ade80');
        } else {
          showToast('No match on the reels (-$1,000)', '#f43f5e');
        }
      }
    });

    // 4. Outdoor Valet Parking Lane + Bays + Valet Attendant outside the +X casino entrance
    const valetX = cx + cw / 2 + 12;
    const valetZ = cz;
    const valetLane = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.18, 34),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    valetLane.position.set(valetX, 0.09, valetZ);
    valetLane.raycast = () => {};
    scene.add(valetLane);

    [-10, 0, 10].forEach((oz) => {
      const bayStripe = new THREE.Mesh(new THREE.BoxGeometry(11, 0.22, 0.45), goldMat);
      bayStripe.position.set(valetX, 0.11, valetZ + oz);
      bayStripe.raycast = () => {};
      scene.add(bayStripe);
    });

    const valetRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    valetRing.rotation.x = -Math.PI / 2;
    valetRing.position.set(valetX, 0.25, valetZ);
    valetRing.raycast = () => {};
    scene.add(valetRing);

    createStaffMember(scene, valetX + 6.5, valetZ - 14, -Math.PI / 2, 0x991b1b, 0xfacc15, 'Royal Valet Attendant');

    registerSpot({
      id: 'casino_valet',
      label: 'Valet Park Vehicle ($25 • Park & Step Inside)',
      cost: 25,
      x: valetX,
      z: valetZ,
      radius: 9.5,
      requiresVehicle: true,
      action(p) {
        const v = p.inVehicle;
        if (!v) return;
        v.speed = 0;
        v.aiState = 'parked';
        v.x = valetX;
        v.z = valetZ;
        v.yaw = 0;
        if (v.mesh) {
          v.mesh.position.set(v.x, v.y || 0, v.z);
          v.mesh.rotation.y = v.yaw;
        }
        p.inVehicle = null;
        p.x = cx + cw / 2 + 3.5;
        p.z = cz;
        p.y = 0;
        p.mesh.visible = true;
        p.mesh.position.set(p.x, p.y, p.z);
        showToast('Valet parked your ride! Walk through the casino entrance (-$25)', '#facc15');
      }
    });
  }

  function populateVenues() {
    const S = GTA7.State;
    if (!S || !S.scene || WorldVenues.initialized) return;
    WorldVenues.initialized = true;

    stripGymAndCasinoPopups();
    buildGymInteriorAndWeights(S.scene);
    buildCasinoInteriorAndValet(S.scene);
  }

  function findNearestVenueSpot() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || p.isFreefalling || p.activeModal) return null;

    for (const spot of WorldVenues.spots) {
      if (spot.requiresVehicle) {
        if (p.inVehicle && Math.hypot(p.inVehicle.x - spot.x, p.inVehicle.z - spot.z) < spot.radius) {
          return spot;
        }
      } else if (!p.inVehicle) {
        if (Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius) {
          return spot;
        }
      }
    }
    return null;
  }

  function triggerVenueSpot(spot) {
    const S = GTA7.State;
    const p = S && S.player;
    if (!p || !spot) return false;

    if (p.money < spot.cost) {
      showToast(`Need $${spot.cost.toLocaleString()} for ${spot.label}`, '#f43f5e');
      if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
        GTA7.Audio.playUiChime(false);
      }
      return true;
    }

    p.money -= spot.cost;
    spot.action(p);
    if (GTA7.Audio && typeof GTA7.Audio.playUiChime === 'function') {
      GTA7.Audio.playUiChime(true);
    }
    return true;
  }

  function updateVenueTick() {
    const S = GTA7.State;
    const p = S && S.player;
    stripGymAndCasinoPopups();

    if (WorldVenues.toastTimer > 0) {
      WorldVenues.toastTimer--;
      if (WorldVenues.toastTimer === 0 && WorldVenues.toastEl) {
        WorldVenues.toastEl.style.display = 'none';
      }
    }

    if (WorldVenues.liftAnimTimer > 0) {
      WorldVenues.liftAnimTimer--;
      const rig = p && p.mesh && p.mesh.userData && p.mesh.userData.rig;
      if (rig) {
        const press = Math.abs(Math.sin(WorldVenues.liftAnimTimer * 0.25)) * 1.65;
        rig.leftArm.rotation.x = -2.2 - press * 0.35;
        rig.rightArm.rotation.x = -2.2 - press * 0.35;
      }
    }
// 5. Low-Stakes Dice Table + Dice Prop closer to the +X casino entrance
    const diceGroup = new THREE.Group();
    diceGroup.position.set(cx + 35.5, 0, cz - 8);

    const diceTable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 5.2), feltGreen);
    diceTable.position.y = 0.58;
    const diceRail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 5.4), goldMat);
    diceRail.position.y = 1.18;

    const dieMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const pipMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });

    const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), dieMat);
    die1.position.set(0.35, 1.48, -0.55);
    die1.rotation.set(0.3, 0.5, 0.2);

    const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), dieMat);
    die2.position.set(0.55, 1.48, 0.45);
    die2.rotation.set(-0.25, 0.8, 0.4);

    const pip1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.48), pipMat);
    pip1.position.copy(die1.position);
    const pip2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.48), pipMat);
    pip2.position.copy(die2.position);

    diceGroup.add(diceTable, diceRail, die1, die2, pip1, pip2);
    scene.add(diceGroup);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(diceGroup);

    const lowDicePad = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
    );
    lowDicePad.rotation.x = -Math.PI / 2;
    lowDicePad.position.set(cx + 38, 0.26, cz - 8);
    lowDicePad.raycast = () => {};
    scene.add(lowDicePad);

    registerSpot({
      id: 'casino_low_stakes',
      label: 'Entrance Dice / Low Bet ($50 Bet)',
      cost: 50,
      x: cx + 38,
      z: cz - 8,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        if (Math.random() < 0.49) {
          p.money += 100;
          showToast('Nice roll! Won $100 entrance dice payout!', '#4ade80');
        } else {
          showToast('Came up short (-$50)', '#f43f5e');
        }
      }
    });

    // 6. Low-Stakes Slot Machine ($50 Spin) near the entrance
    const lowSlotCab = new THREE.Group();
    lowSlotCab.position.set(cx + 41, 0, cz + 8);

    const lowCabBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 2.0), slotMat);
    lowCabBody.position.y = 2.1;
    const lowCabTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.5), goldMat);
    lowCabTop.position.y = 4.35;
    const lowCabScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.1, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    lowCabScreen.position.set(-1.12, 2.55, 0);

    lowSlotCab.add(lowCabBody, lowCabTop, lowCabScreen);
    scene.add(lowSlotCab);
    if (Array.isArray(S.aimTargets)) S.aimTargets.push(lowSlotCab);

    const lowSlotPad = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
    );
    lowSlotPad.rotation.x = -Math.PI / 2;
    lowSlotPad.position.set(cx + 38, 0.26, cz + 8);
    lowSlotPad.raycast = () => {};
    scene.add(lowSlotPad);

    registerSpot({
      id: 'casino_low_slot',
      label: 'Quick-Hit Slot ($50 Spin)',
      cost: 50,
      x: cx + 38,
      z: cz + 8,
      radius: 4.2,
      requiresVehicle: false,
      action(p) {
        const roll = Math.random();
        if (roll < 0.05) {
          p.money += 500;
          showToast('🍀 Lucky 7s! Won $500 on the $50 slot!', '#4ade80');
        } else if (roll < 0.32) {
          p.money += 120;
          showToast('Nice line hit! Won $120!', '#4ade80');
        } else {
          showToast('No match on the reels (-$50)', '#f43f5e');
        }
      }
    });
    const near = findNearestVenueSpot();
    const banner = document.getElementById('prompt-banner');
    if (banner && near && p && !p.activeModal && !p.isFreefalling) {
      banner.textContent = `Press [R]: ${near.label}`;
      banner.classList.remove('hidden');
    }
  }

  if (typeof GTA7.initWorld === 'function') {
    const origInit = GTA7.initWorld;
    GTA7.initWorld = function () {
      const res = origInit.apply(this, arguments);
      populateVenues();
      return res;
    };
  }

  if (typeof GTA7.handleInteract === 'function') {
    const origInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      stripGymAndCasinoPopups();
      const near = findNearestVenueSpot();
      if (near) {
        triggerVenueSpot(near);
        return;
      }
      return origInteract.apply(this, arguments);
    };
  }

  if (typeof GTA7.updateStreetLife === 'function') {
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      if (!WorldVenues.initialized && GTA7.State && GTA7.State.scene) {
        populateVenues();
      }
      updateVenueTick();
      return res;
    };
  }
})();
