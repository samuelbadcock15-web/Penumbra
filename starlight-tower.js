window.GTA7 = window.GTA7 || {};

(function () {
  // Default midpoint slot between Tartarus Prison (x: 630, z: -457) and the bridge corridor.
  // Call GTA7.NewStarlightBunker.setBetweenPrisonAndBridge(bridgeX, bridgeZ, 0.5) to lock exact midpoint.
  const BUNKER_CONFIG = {
    name: 'STARLIGHT BUNKER',
    x: 240,
    z: -457,
    w: 220,
    d: 180,
    wallH: 14,
    roofY: 14,
    gateW: 48,
    rampWidth: 24,
    rampLength: 62
  };

  const Bunker = {
    built: false,
    group: null,
    collidersAdded: false,
    beaconLight: null,
    animClock: 0,
    onRoof: false
  };

  function getS() {
    return window.GTA7 && GTA7.State;
  }

  function getPrisonAnchor() {
    const S = getS();
    if (S && S.prisonConfig && typeof S.prisonConfig.x === 'number' && typeof S.prisonConfig.z === 'number') {
      return { x: S.prisonConfig.x, z: S.prisonConfig.z };
    }
    const vp = window.GTA7 && GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.getPrisonGateCoords;
    if (typeof vp === 'function') {
      const g = vp();
      if (g && typeof g.x === 'number' && typeof g.z === 'number') {
        return { x: g.x, z: g.z - 147 };
      }
    }
    return { x: 630, z: -457 };
  }

  function addBox(parent, w, h, d, x, y, z, mat, name) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (name) m.name = name;
    parent.add(m);
    return m;
  }

  function syncStateAndColliders() {
    const S = getS();
    if (!S) return;
    const { x: bx, z: bz, w, d, roofY, gateW } = BUNKER_CONFIG;
    const wallT = 6;
    const segW = (w - gateW) / 2;

    S.starlightTower = {
      name: BUNKER_CONFIG.name,
      x: bx,
      z: bz + d / 2 + 8,
      roofY
    };

    if (Array.isArray(S.colliders)) {
      S.colliders = S.colliders.filter((c) => !c || !c.isBunkerWall);
      S.colliders.push(
        { x: bx, z: bz - d / 2, halfW: w / 2, halfD: wallT / 2, isBunkerWall: true },
        { x: bx - w / 2, z: bz, halfW: wallT / 2, halfD: d / 2, isBunkerWall: true },
        { x: bx + w / 2, z: bz, halfW: wallT / 2, halfD: d / 2, isBunkerWall: true },
        { x: bx - (w / 2 - segW / 2), z: bz + d / 2, halfW: segW / 2, halfD: wallT / 2, isBunkerWall: true },
        { x: bx + (w / 2 - segW / 2), z: bz + d / 2, halfW: segW / 2, halfD: wallT / 2, isBunkerWall: true }
      );
      Bunker.collidersAdded = true;
    }
  }

  function buildBunker(scene) {
    if (!scene || !window.THREE || Bunker.built) return;
    Bunker.built = true;

    const { x: bx, z: bz, w, d, wallH, roofY, gateW, rampWidth, rampLength } = BUNKER_CONFIG;

    const grp = new THREE.Group();
    grp.name = 'starlightFinalBossBunker';
    grp.position.set(bx, 0, bz);
    scene.add(grp);
    Bunker.group = grp;

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.94 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86, metalness: 0.15 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.75 });
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const alertMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // 1. Huge Flat Apron & Interior Floor
    const floor = addBox(grp, w + 40, 0.4, d + 40, 0, 0.2, 0, floorMat, 'bunkerFloor');
    floor.raycast = () => {};

    // Perimeter glowing tactical strips
    addBox(grp, w + 32, 0.25, 1.5, 0, 0.45, d / 2 + 16, cyanMat);
    addBox(grp, w + 32, 0.25, 1.5, 0, 0.45, -d / 2 - 16, alertMat);

    // 2. Outer Reinforced Blast Walls (South face has wide open breach gate)
    const wallT = 6;
    const segW = (w - gateW) / 2;

    addBox(grp, w, wallH, wallT, 0, wallH / 2, -d / 2, wallMat, 'bunkerNorthWall');
    addBox(grp, wallT, wallH, d, -w / 2, wallH / 2, 0, wallMat, 'bunkerWestWall');
    addBox(grp, wallT, wallH, d, w / 2, wallH / 2, 0, wallMat, 'bunkerEastWall');

    addBox(grp, segW, wallH, wallT, -(w / 2 - segW / 2), wallH / 2, d / 2, wallMat, 'bunkerSouthLeft');
    addBox(grp, segW, wallH, wallT, w / 2 - segW / 2, wallH / 2, d / 2, wallMat, 'bunkerSouthRight');

    // Entrance Blast Archway
    addBox(grp, gateW + 10, 4.5, wallT + 4, 0, wallH + 2.25, d / 2, darkMat, 'bunkerGateLintel');
    addBox(grp, gateW, 1.2, 1.4, 0, wallH + 2.25, d / 2 + 5.2, alertMat);
    addBox(grp, 4, wallH, 4, -gateW / 2, wallH / 2, d / 2 + 2, hazardMat);
    addBox(grp, 4, wallH, 4, gateW / 2, wallH / 2, d / 2 + 2, hazardMat);

    // 3. Single-Floor Interior Bunker Layout (Complex cover & rooms)
    addBox(grp, 56, 10, 4, -48, 5, 24, darkMat);
    addBox(grp, 56, 10, 4, 48, 5, 24, darkMat);
    addBox(grp, 4, 10, 44, -68, 5, -18, darkMat);
    addBox(grp, 4, 10, 44, 68, 5, -18, darkMat);
    addBox(grp, 44, 5, 8, 0, 2.5, -52, steelMat, 'bossBarricade');
    addBox(grp, 44, 0.8, 1.2, 0, 5.2, -48, alertMat);

    [
      [-26, 52], [26, 52],
      [-86, 48], [86, 48],
      [-34, 0],  [34, 0],
      [-84, -48], [84, -48],
      [-22, -28], [22, -28]
    ].forEach(([cx, cz]) => {
      addBox(grp, 10, 4.5, 7, cx, 2.25, cz, steelMat);
      addBox(grp, 10.2, 0.6, 0.6, cx, 4.2, cz + 3.5, hazardMat);
    });

    // 4. Flat Bunker Roof Over Rear Half (supports the Helipad)
    const roofW = w;
    const roofD = 104;
    const roofCenterZ = -d / 2 + roofD / 2;
    addBox(grp, roofW, 2.2, roofD, 0, roofY - 1.1, roofCenterZ, wallMat, 'bunkerRoofSlab');

    addBox(grp, roofW, 2.4, 1.6, 0, roofY + 1.2, -d / 2 + 0.8, steelMat);
    addBox(grp, 1.6, 2.4, roofD, -w / 2 + 0.8, roofY + 1.2, roofCenterZ, steelMat);
    addBox(grp, 1.6, 2.4, roofD, w / 2 - 0.8, roofY + 1.2, roofCenterZ, steelMat);

    // 5. Walkable / Driveable Concrete Ramp up to the Roof Helipad (East side)
    const rampX = w / 2 - rampWidth / 2 - 4;
    const rampStartZ = roofCenterZ + roofD / 2 + rampLength / 2;
    const rampLen3D = Math.hypot(rampLength, roofY);
    const rampAngle = Math.atan2(roofY, rampLength);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampWidth, 2, rampLen3D), floorMat);
    ramp.position.set(rampX, roofY / 2 - 0.5, rampStartZ);
    ramp.rotation.x = -rampAngle;
    ramp.name = 'bunkerRoofRamp';
    grp.add(ramp);

    const railStripe = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, rampLen3D), hazardMat);
    railStripe.position.set(rampX - rampWidth / 2 + 1, roofY / 2 + 0.8, rampStartZ);
    railStripe.rotation.x = -rampAngle;
    grp.add(railStripe);

    // 6. Roof Helipad (Huge Painted Yellow Circle + H)
    const padX = 0;
    const padZ = roofCenterZ;
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(24, 28, 40),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(padX, roofY + 0.2, padZ);
    padRing.raycast = () => {};
    grp.add(padRing);

    addBox(grp, 3.6, 0.25, 24, padX - 8, roofY + 0.22, padZ, hazardMat);
    addBox(grp, 3.6, 0.25, 24, padX + 8, roofY + 0.22, padZ, hazardMat);
    addBox(grp, 18, 0.25, 3.6, padX, roofY + 0.22, padZ, hazardMat);

    // 7. Tall Corner Beacon Lights
    [
      [-w / 2 + 3, -d / 2 + 3],
      [w / 2 - 3, -d / 2 + 3],
      [-w / 2 + 3, d / 2 - 3],
      [w / 2 - 3, d / 2 - 3]
    ].forEach(([lx, lz]) => {
      addBox(grp, 3, 22, 3, lx, 11, lz, steelMat);
      addBox(grp, 4.2, 2.2, 4.2, lx, 22.5, lz, alertMat);
    });

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 2.8, 120, 16),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.16 })
    );
    beacon.position.set(padX, roofY + 60, padZ);
    beacon.raycast = () => {};
    grp.add(beacon);
    Bunker.beaconLight = beacon;

    syncStateAndColliders();
  }

  function setLocation(x, z) {
    if (typeof x !== 'number' || typeof z !== 'number') return;
    BUNKER_CONFIG.x = x;
    BUNKER_CONFIG.z = z;
    if (Bunker.group) {
      Bunker.group.position.set(x, 0, z);
    }
    syncStateAndColliders();
  }

  function setBetweenPrisonAndBridge(bridgeX, bridgeZ, ratio = 0.5) {
    const prison = getPrisonAnchor();
    const t = Math.max(0.1, Math.min(0.9, ratio));
    const midX = prison.x + (bridgeX - prison.x) * t;
    const midZ = prison.z + (bridgeZ - prison.z) * t;
    setLocation(midX, midZ);
  }

  function update() {
    const S = getS();
    const p = S && S.player;
    if (!S || !S.scene || !p) return;

    buildBunker(S.scene);

    Bunker.animClock += 0.04;
    if (Bunker.beaconLight && Bunker.beaconLight.material) {
      Bunker.beaconLight.material.opacity = 0.1 + Math.sin(Bunker.animClock) * 0.06;
    }

    const ent = p.inVehicle || p;
    const lx = (ent.x || 0) - BUNKER_CONFIG.x;
    const lz = (ent.z || 0) - BUNKER_CONFIG.z;
    const { w, d, roofY, rampWidth, rampLength } = BUNKER_CONFIG;
    const roofD = 104;
    const roofCenterZ = -d / 2 + roofD / 2;
    const rampX = w / 2 - rampWidth / 2 - 4;
    const rampMinZ = roofCenterZ + roofD / 2;
    const rampMaxZ = rampMinZ + rampLength;

    let targetY = null;
    if (Math.abs(lx - rampX) <= rampWidth / 2 + 1 && lz >= rampMinZ && lz <= rampMaxZ) {
      const t = 1 - (lz - rampMinZ) / rampLength;
      targetY = Math.max(0, Math.min(roofY, t * roofY));
      Bunker.onRoof = t > 0.85;
    } else if (Math.abs(lx) <= w / 2 && lz >= -d / 2 && lz <= roofCenterZ + roofD / 2 && (ent.y || 0) >= roofY - 4) {
      targetY = roofY;
      Bunker.onRoof = true;
    } else if (Math.abs(lx) <= w / 2 + 20 && Math.abs(lz) <= d / 2 + 20 && (ent.y || 0) < 3) {
      targetY = 0;
      Bunker.onRoof = false;
    }

    if (targetY !== null) {
      ent.y = targetY;
      if (ent.mesh) ent.mesh.position.y = ent.y;
      if (p.inVehicle) {
        p.y = targetY;
      }
    }
  }

  if (typeof GTA7.updateStreetLife === 'function' && !GTA7._starlightBunkerWrapped) {
    GTA7._starlightBunkerWrapped = true;
    const origLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = origLife.apply(this, arguments);
      update();
      return res;
    };
  }

  GTA7.NewStarlightBunker = {
    config: BUNKER_CONFIG,
    state: Bunker,
    setLocation,
    setBetweenPrisonAndBridge,
    update
  };
})();
