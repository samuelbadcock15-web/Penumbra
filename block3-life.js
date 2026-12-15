window.GTA7 = window.GTA7 || {};

GTA7.initBlock3Life = function (scene) {
  const S = GTA7.State;
  const B3 = GTA7.Block3;
  if (!B3) return;

  // Spawn speedboats moored along Apex Bay & Marina
  if (B3.boatSpawns) {
    B3.boatSpawns.forEach((bs, idx) => {
      const boatMesh =
        GTA7.Block3Models && typeof GTA7.Block3Models.createBoatMesh === 'function'
          ? GTA7.Block3Models.createBoatMesh(idx === 2 ? 0x0f172a : 0x38bdf8)
          : GTA7.Models.createVehicleMesh('boat', 0x38bdf8);
      boatMesh.position.set(bs.x, 0.2, bs.z);
      boatMesh.rotation.y = bs.yaw;
      scene.add(boatMesh);

      S.vehicles.push({
        name: bs.name,
        type: 'boat',
        x: bs.x,
        y: 0.2,
        z: bs.z,
        yaw: bs.yaw,
        speed: 0,
        maxSpeed: 1.95,
        hp: 160,
        maxHp: 160,
        mesh: boatMesh
      });
    });
  }

  // Spawn Apex Coast Police Cruisers
  const coastPatrols = [
    { x: -5400, z: 100, yaw: 0 },
    { x: -4600, z: -400, yaw: Math.PI / 2 },
    { x: -3800, z: 800, yaw: Math.PI }
  ];

  coastPatrols.forEach((sp, idx) => {
    const mesh = GTA7.Models.createVehicleMesh('police', 0x0f172a);
    mesh.position.set(sp.x, 0, sp.z);
    mesh.rotation.y = sp.yaw;
    scene.add(mesh);

    const cruiser = {
      name: `Apex Coast Patrol #${idx + 1}`,
      type: 'police',
      jurisdiction: 'ACPD',
      x: sp.x,
      y: 0,
      z: sp.z,
      yaw: sp.yaw,
      speed: 0,
      maxSpeed: 1.85,
      hp: 160,
      maxHp: 160,
      sirenOn: false,
      doorsOpen: false,
      officers: [],
      mesh
    };

    [-1, 1].forEach((side) => {
      const offMesh = GTA7.Models.createHumanMesh({
        isPlayer: false,
        jacketHex: 0x0369a1,
        accentHex: 0xfacc15,
        skinHex: 0xf1c27d,
        hairHex: 0x090d16
      });
      offMesh.visible = false;
      scene.add(offMesh);
      if (S.aimTargets) S.aimTargets.push(offMesh);

      const officer = {
        x: sp.x,
        z: sp.z,
        yaw: sp.yaw,
        side,
        state: 'in_car',
        health: 100,
        stunTimer: 0,
        fireCooldown: 30,
        walkCycle: 0,
        deathTimer: 1080,
        fadeAlpha: 1,
        cruiser,
        mesh: offMesh
      };
      cruiser.officers.push(officer);
      S.cops.push(officer);
    });

    S.vehicles.push(cruiser);
  });

  // Spawn coastal sedans and beach quads
  const coastalColors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x2dd4bf, 0xfb923c];
  for (let i = 0; i < 12; i++) {
    const rx = B3.roadX[i % B3.roadX.length];
    const rz = B3.roadZ[i % B3.roadZ.length] + (i % 2 === 0 ? 90 : -90);
    const isQuad = i % 3 === 0;
    const vType = isQuad ? 'quad' : 'sedan';
    const mesh = GTA7.Models.createVehicleMesh(vType, coastalColors[i % coastalColors.length]);
    mesh.position.set(rx + 6.5, 0, rz);
    scene.add(mesh);

    S.vehicles.push({
      name: isQuad ? 'Apex Beach Quad' : 'Apex Coast Convertible',
      type: vType,
      x: rx + 6.5,
      y: 0,
      z: rz,
      yaw: i % 2 === 0 ? 0 : Math.PI,
      speed: isQuad ? 0 : 0.55,
      maxSpeed: isQuad ? 1.55 : 1.8,
      hp: isQuad ? 95 : 130,
      maxHp: isQuad ? 95 : 130,
      mesh
    });
  }

  // Spawn boardwalk & coastal pedestrians
  const beachJackets = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x34d399, 0xf472b6];
  for (let i = 0; i < 18; i++) {
    const px = -5550 + (i % 6) * 320 + (Math.random() - 0.5) * 30;
    const pz = -1400 + Math.floor(i / 6) * 1100 + (Math.random() - 0.5) * 30;
    const pedMesh = GTA7.Models.createHumanMesh({
      isPlayer: false,
      jacketHex: beachJackets[i % beachJackets.length],
      accentHex: 0xffffff,
      skinHex: i % 2 === 0 ? 0xe0ac69 : 0xf1c27d,
      hairHex: 0x1e293b
    });
    pedMesh.position.set(px, 0, pz);
    scene.add(pedMesh);
    if (S.aimTargets) S.aimTargets.push(pedMesh);

    S.pedestrians.push({
      x: px,
      z: pz,
      yaw: Math.random() * Math.PI * 2,
      speed: 0.14 + Math.random() * 0.05,
      state: 'walking',
      health: 100,
      deathTimer: 1080,
      fadeAlpha: 1,
      stunTimer: 0,
      walkCycle: Math.random() * 6,
      turnTimer: 60 + Math.floor(Math.random() * 120),
      mesh: pedMesh
    });
  }
};

GTA7.updateBlock3Life = function () {
  const S = GTA7.State;
  if (!S || !S.vehicles) return;

  // Gentle ocean bobbing & water drag for boats
  for (const v of S.vehicles) {
    if (v.type === 'boat' && !v.exploded) {
      v.y = 0.22 + Math.sin(S.sirenTick * 0.08 + v.x * 0.05) * 0.18;
      if (v !== S.player.inVehicle) {
        v.speed *= 0.94;
        v.x += Math.sin(v.yaw) * v.speed;
        v.z += Math.cos(v.yaw) * v.speed;
      }
      v.mesh.position.set(v.x, v.y, v.z);
    }
  }
};
