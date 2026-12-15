window.GTA7 = window.GTA7 || {};

GTA7.initBlock2Life = function (scene) {
  const S = GTA7.State;
  const B2 = GTA7.Block2;
  if (!B2) return;

  // Spawn NCPD patrol cruisers in New Leonida County
  const patrolSpawns = [
    { x: -800, z: -300, yaw: 0 },
    { x: -1400, z: 300, yaw: Math.PI / 2 },
    { x: -2000, z: 0, yaw: Math.PI },
    { x: -2600, z: -600, yaw: -Math.PI / 2 }
  ];

  patrolSpawns.forEach((sp, idx) => {
    const mesh = GTA7.Models.createVehicleMesh('police', 0x0f172a);
    mesh.position.set(sp.x, 0, sp.z);
    mesh.rotation.y = sp.yaw;
    scene.add(mesh);

    const cruiser = {
      name: `NCPD Cruiser #${idx + 1}`,
      type: 'police',
      jurisdiction: 'NCPD',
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
        jacketHex: 0x1e3a8a,
        accentHex: 0x38bdf8,
        skinHex: 0xe0ac69,
        hairHex: 0x0f172a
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

  // Spawn Leonida Metro Transit Buses
  for (let i = 0; i < 2; i++) {
    const startWp = B2.metroBusRoute[i * 2];
    const busMesh = GTA7.Models.createVehicleMesh('bus', 0x0284c7);
    busMesh.position.set(startWp.x, 0, startWp.z);
    scene.add(busMesh);

    S.vehicles.push({
      name: `Leonida Metro Bus #${i + 1}`,
      type: 'bus',
      jurisdiction: 'NCPD',
      x: startWp.x,
      y: 0,
      z: startWp.z,
      yaw: 0,
      speed: 0.72,
      maxSpeed: 1.25,
      hp: 260,
      maxHp: 260,
      waypointIdx: (i * 2 + 1) % B2.metroBusRoute.length,
      stopTimer: 0,
      mesh: busMesh
    });
  }

  // Spawn civilian sedans and quads across New Leonida roads
  const sedanColors = [0xf43f5e, 0x38bdf8, 0xfacc15, 0x10b981, 0xa855f7, 0xf97316];
  for (let i = 0; i < 16; i++) {
    const rx = B2.roadX[i % B2.roadX.length];
    const rz = B2.roadZ[Math.floor(i / B2.roadX.length) % B2.roadZ.length] + (i % 2 === 0 ? 60 : -60);
    const isQuad = i % 5 === 0;
    const vType = isQuad ? 'quad' : 'sedan';
    const mesh = GTA7.Models.createVehicleMesh(vType, sedanColors[i % sedanColors.length]);
    mesh.position.set(rx + 6.5, 0, rz);
    scene.add(mesh);

    S.vehicles.push({
      name: isQuad ? 'Leonida Outland Quad' : 'Leonida Cruiser Sedan',
      type: vType,
      x: rx + 6.5,
      y: 0,
      z: rz,
      yaw: i % 2 === 0 ? 0 : Math.PI,
      speed: isQuad ? 0 : 0.55,
      maxSpeed: isQuad ? 1.55 : 1.75,
      hp: isQuad ? 95 : 130,
      maxHp: isQuad ? 95 : 130,
      mesh
    });
  }

  // Spawn Block 2 pedestrians
  const jacketPalette = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x10b981, 0xc084fc, 0xfb923c];
  for (let i = 0; i < 24; i++) {
    const px = -780 - (i % 6) * 420 + (Math.random() - 0.5) * 40;
    const pz = -1100 + Math.floor(i / 6) * 650 + (Math.random() - 0.5) * 40;
    const pedMesh = GTA7.Models.createHumanMesh({
      isPlayer: false,
      jacketHex: jacketPalette[i % jacketPalette.length],
      accentHex: 0xffffff,
      skinHex: i % 2 === 0 ? 0xf1c27d : 0x8d5524,
      hairHex: 0x0f172a
    });
    pedMesh.position.set(px, 0, pz);
    scene.add(pedMesh);
    if (S.aimTargets) S.aimTargets.push(pedMesh);

    S.pedestrians.push({
      x: px,
      z: pz,
      yaw: Math.random() * Math.PI * 2,
      speed: 0.14 + Math.random() * 0.06,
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

GTA7.updateBlock2Life = function () {
  // Block 2 vehicles & pedestrians are ticked by the main street-life loops;
  // keep quad bikes idling cleanly when unmanned
  const S = GTA7.State;
  if (!S || !S.vehicles) return;
  for (const v of S.vehicles) {
    if (v.type === 'quad' && v !== S.player.inVehicle && !v.exploded) {
      v.speed *= 0.92;
    }
  }
};
