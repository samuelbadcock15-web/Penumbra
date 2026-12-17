window.GTA7 = window.GTA7 || {};

GTA7.Block2Life = {
  built: false,
  monorail: null,
  metroBus: null,
  monorailIndex: 0,
  metroBusIndex: 0,
  traffic: [],

  init() {
    if (this.built || !GTA7.scene || !GTA7.Block2) return;
    this.built = true;

    const B2 = GTA7.Block2;

    // 1. Elevated Monorail train
    const monoMesh =
      GTA7.Models && typeof GTA7.Models.createVehicleMesh === 'function'
        ? GTA7.Models.createVehicleMesh('tram', 0x0284c7)
        : new THREE.Mesh(
            new THREE.BoxGeometry(5, 4.5, 28),
            new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.5 })
          );

    const startM = B2.monorailRoute[0];
    monoMesh.position.set(startM.x, B2.MONORAIL_Y + 0.2, startM.z);
    GTA7.scene.add(monoMesh);
    this.monorail = { mesh: monoMesh, speed: 58, x: startM.x, z: startM.z };

    // 2. Metro Bus loop
    const busMesh =
      GTA7.Models && typeof GTA7.Models.createVehicleMesh === 'function'
        ? GTA7.Models.createVehicleMesh('bus', 0xf59e0b)
        : new THREE.Mesh(
            new THREE.BoxGeometry(4.8, 4.2, 19),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.4 })
          );

    const startB = B2.metroBusRoute[0];
    busMesh.position.set(startB.x, 0, startB.z);
    GTA7.scene.add(busMesh);
    this.metroBus = { mesh: busMesh, speed: 24, x: startB.x, z: startB.z };

    // 3. Ambient Block 2 vehicles cruising the North-South roads
    const colors = [0xff2a85, 0x38bdf8, 0xfacc15, 0x4ade80, 0xc084fc, 0xf97316];
    B2.roadX.forEach((rx, idx) => {
      const zPos = B2.BOUNDS.minZ + 300 + idx * 420;
      const color = colors[idx % colors.length];
      const vMesh =
        GTA7.Models && typeof GTA7.Models.createVehicleMesh === 'function'
          ? GTA7.Models.createVehicleMesh('sedan', color)
          : new THREE.Mesh(
              new THREE.BoxGeometry(3.6, 2.1, 7.8),
              new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.6 })
            );

      const dir = idx % 2 === 0 ? 1 : -1;
      vMesh.position.set(rx + dir * 5.5, 0, zPos);
      vMesh.rotation.y = dir === 1 ? 0 : Math.PI;
      GTA7.scene.add(vMesh);

      this.traffic.push({
        mesh: vMesh,
        x: rx + dir * 5.5,
        z: zPos,
        dir,
        speed: 18 + (idx % 3) * 6,
        minZ: B2.BOUNDS.minZ + 80,
        maxZ: B2.BOUNDS.maxZ - 80
      });
    });
  },

  update(dt) {
    if (!this.built || !GTA7.Block2) return;
    const B2 = GTA7.Block2;

    // Update Monorail along route
    if (this.monorail) {
      const target = B2.monorailRoute[this.monorailIndex];
      const dx = target.x - this.monorail.x;
      const dz = target.z - this.monorail.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 12) {
        this.monorailIndex = (this.monorailIndex + 1) % B2.monorailRoute.length;
      } else {
        const step = this.monorail.speed * dt;
        this.monorail.x += (dx / dist) * step;
        this.monorail.z += (dz / dist) * step;
        this.monorail.mesh.position.set(this.monorail.x, B2.MONORAIL_Y + 0.2, this.monorail.z);
        this.monorail.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }

    // Update Metro Bus along route
    if (this.metroBus) {
      const target = B2.metroBusRoute[this.metroBusIndex];
      const dx = target.x - this.metroBus.x;
      const dz = target.z - this.metroBus.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 10) {
        this.metroBusIndex = (this.metroBusIndex + 1) % B2.metroBusRoute.length;
      } else {
        const step = this.metroBus.speed * dt;
        this.metroBus.x += (dx / dist) * step;
        this.metroBus.z += (dz / dist) * step;
        this.metroBus.mesh.position.set(this.metroBus.x, 0, this.metroBus.z);
        this.metroBus.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }

    // Update ambient Block 2 road traffic
    for (let i = 0; i < this.traffic.length; i++) {
      const car = this.traffic[i];
      car.z += car.dir * car.speed * dt;
      if (car.z > car.maxZ) car.z = car.minZ;
      if (car.z < car.minZ) car.z = car.maxZ;
      car.mesh.position.z = car.z;
    }

    // Sync jurisdiction stars when crossing BORDER_X
    if (typeof B2.syncJurisdiction === 'function') {
      B2.syncJurisdiction(GTA7.playerState);
    }
  }
};
