window.GTA7 = window.GTA7 || {};

GTA7.Block3Models = {
  _mats: null,

  getMats() {
    if (this._mats) return this._mats;
    this._mats = {
      oceanWater: new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.14,
        metalness: 0.72,
        transparent: true,
        opacity: 0.9
      }),
      swampWater: new THREE.MeshStandardMaterial({
        color: 0x1a3324,
        roughness: 0.35,
        metalness: 0.3,
        transparent: true,
        opacity: 0.86
      }),
      sandDune: new THREE.MeshStandardMaterial({
        color: 0xf5d08a,
        roughness: 0.92,
        metalness: 0.02
      }),
      dirtTrail: new THREE.MeshStandardMaterial({
        color: 0x78553a,
        roughness: 0.95,
        metalness: 0.02
      }),
      cropGreen: new THREE.MeshStandardMaterial({
        color: 0x4d7c0f,
        roughness: 0.85
      }),
      reedGreen: new THREE.MeshStandardMaterial({
        color: 0x3f6212,
        roughness: 0.8
      }),
      siloSilver: new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.7,
        roughness: 0.3
      }),
      pierWood: new THREE.MeshStandardMaterial({
        color: 0x5c3a21,
        roughness: 0.85
      }),
      bankMarble: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.5,
        metalness: 0.15
      }),
      goldAccent: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.85,
        roughness: 0.2
      }),
      tireRubber: new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.9
      })
    };
    return this._mats;
  },

  createCoastlineAndPier(scene, coastX = -5750) {
    const mats = this.getMats();

    // Open ocean covering x from -6700 to coastX - 45
    const seaWidth = 950;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(seaWidth, 5000), mats.oceanWater);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(coastX - 45 - seaWidth / 2, 0.04, 0);
    sea.raycast = () => {};
    scene.add(sea);

    // Sandy shoreline strip right along coastX
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(110, 4800), mats.sandDune);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(coastX, 0.02, 0);
    beach.receiveShadow = true;
    beach.raycast = () => {};
    scene.add(beach);

    // Coastal Marina Pier at z = -400 extending into the bay
    const pier = new THREE.Mesh(new THREE.BoxGeometry(110, 1.2, 22), mats.pierWood);
    pier.position.set(coastX - 65, 0.6, -400);
    pier.castShadow = true;
    scene.add(pier);
  },

  createDuneAndSwampProps(scene, duneZones = [], swampZones = []) {
    const mats = this.getMats();

    // Sand dunes for quadbike off-roading
    duneZones.forEach((dz) => {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const dist = dz.r * (0.25 + (i % 3) * 0.22);
        const mx = dz.x + Math.cos(angle) * dist;
        const mz = dz.z + Math.sin(angle) * dist;
        const radius = 34 + (i % 3) * 14;
        const dune = new THREE.Mesh(new THREE.ConeGeometry(radius, 9 + (i % 3) * 3, 14), mats.sandDune);
        dune.position.set(mx, 2.2, mz);
        dune.scale.set(1.3, 0.65, 1.1);
        dune.raycast = () => {};
        scene.add(dune);
      }
    });

    // Marsh & swamp pools with reeds
    swampZones.forEach((sz) => {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(sz.r * 0.42, 24), mats.swampWater);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(sz.x, 0.05, sz.z);
      pool.raycast = () => {};
      scene.add(pool);

      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const d = sz.r * (0.18 + (i % 4) * 0.16);
        const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 4.5, 6), mats.reedGreen);
        reed.position.set(sz.x + Math.cos(a) * d, 2.2, sz.z + Math.sin(a) * d);
        reed.raycast = () => {};
        scene.add(reed);
      }
    });
  },

  createFarmProps(scene, farmZones = []) {
    const mats = this.getMats();

    farmZones.forEach((fz) => {
      // Crop field strips
      for (let r = -2; r <= 2; r++) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(fz.w * 0.65, 0.6, 26), mats.cropGreen);
        strip.position.set(fz.x + 55, 0.3, fz.z + r * 58);
        strip.raycast = () => {};
        scene.add(strip);
      }

      // Twin grain silos beside barn
      [-28, 28].forEach((offsetX) => {
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 34, 16), mats.siloSilver);
        silo.position.set(fz.x + offsetX, 17, fz.z - 55);
        silo.castShadow = true;
        scene.add(silo);
      });
    });
  },

  createBankFacadeProps(scene, x, z, w = 96, d = 88) {
    const mats = this.getMats();
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Classical front columns + gold banner
    const frontZ = d / 2 + 4;
    for (let i = -3; i <= 3; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 24, 12), mats.bankMarble);
      col.position.set(i * 10, 12, frontZ);
      col.castShadow = true;
      group.add(col);
    }

    const pediment = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 4.5, 8), mats.goldAccent);
    pediment.position.set(0, 25, frontZ);
    group.add(pediment);

    scene.add(group);
  },

  createBoatMesh(hullHex = 0xf8fafc, stripeHex = 0x0284c7) {
    const group = new THREE.Group();
    const mats = this.getMats();
    const hullMat = new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.25, metalness: 0.45 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: stripeHex });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.8, 12.5), hullMat);
    hull.position.set(0, 1.0, 0);
    hull.castShadow = true;
    group.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 0.45, 1);
    bow.position.set(0, 1.15, 7.6);
    group.add(bow);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.35, 12.2), stripeMat);
    trim.position.set(0, 1.45, 0);
    group.add(trim);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 4.5), glassMat);
    cabin.position.set(0, 2.5, -0.5);
    group.add(cabin);

    // Twin outboard motors at stern
    [-1.1, 1.1].forEach((ox) => {
      const motor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 1.2), mats.tireRubber);
      motor.position.set(ox, 1.3, -6.7);
      group.add(motor);
    });

    return group;
  },

  createQuadbikeMesh(bodyHex = 0xf97316) {
    const group = new THREE.Group();
    const mats = this.getMats();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.4, metalness: 0.35 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 3.6), bodyMat);
    chassis.position.set(0, 1.25, 0);
    chassis.castShadow = true;
    group.add(chassis);

    const handlebars = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.22), mats.tireRubber);
    handlebars.position.set(0, 2.0, 1.0);
    group.add(handlebars);

    // 4 chunky off-road ATV wheels
    const wheelOffsets = [
      [-1.15, 0.72, 1.25],
      [1.15, 0.72, 1.25],
      [-1.15, 0.72, -1.25],
      [1.15, 0.72, -1.25]
    ];
    wheelOffsets.forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.65, 12), mats.tireRubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      wheel.castShadow = true;
      group.add(wheel);
    });

    return group;
  }
};
