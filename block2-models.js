window.GTA7 = window.GTA7 || {};

GTA7.Block2Models = {
  _sharedMats: null,

  getMats() {
    if (this._sharedMats) return this._sharedMats;
    this._sharedMats = {
      bridgeSteel: new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.72, roughness: 0.3 }),
      cableMat: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      riverWater: new THREE.MeshStandardMaterial({
        color: 0x0369a1,
        roughness: 0.18,
        metalness: 0.65,
        transparent: true,
        opacity: 0.88
      }),
      stoneWall: new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.65 }),
      hedgeMat: new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 }),
      goldTrim: new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 }),
      monorailRail: new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.25 }),
      concretePillar: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 })
    };
    return this._sharedMats;
  },

  // River channel + twin Golden Bay Suspension Bridges at z = 0 and z = -600
  createCountyRiverAndBridges(scene) {
    const mats = this.getMats();
    const river = new THREE.Mesh(new THREE.PlaneGeometry(160, 3200), mats.riverWater);
    river.rotation.x = -Math.PI / 2;
    river.position.set(-400, 0.03, 0);
    river.raycast = () => {};
    scene.add(river);

    [0, -600].forEach((bridgeZ) => {
      const bridge = new THREE.Group();
      bridge.position.set(-400, 0, bridgeZ);

      // Road deck spanning x = -500 to x = -300
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(220, 1.4, 30),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
      );
      deck.position.set(0, 0.7, 0);
      deck.receiveShadow = true;
      bridge.add(deck);

      // Twin suspension towers & cables
      [-65, 65].forEach((tx) => {
        [-14, 14].forEach((tz) => {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(4, 68, 4), mats.bridgeSteel);
          pylon.position.set(tx, 34, tz);
          pylon.castShadow = true;
          bridge.add(pylon);

          // Main suspension cables sloping down to deck ends
          const cableL = new THREE.Mesh(new THREE.BoxGeometry(58, 0.55, 0.55), mats.cableMat);
          cableL.position.set(tx - 26, 42, tz);
          cableL.rotation.z = 0.72;
          bridge.add(cableL);

          const cableR = new THREE.Mesh(new THREE.BoxGeometry(58, 0.55, 0.55), mats.cableMat);
          cableR.position.set(tx + 26, 42, tz);
          cableR.rotation.z = -0.72;
          bridge.add(cableR);
        });

        const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4, 3.5, 32), mats.bridgeSteel);
        crossBeam.position.set(tx, 54, 0);
        bridge.add(crossBeam);
      });

      scene.add(bridge);
    });
  },

  // Elevated Monorail Track + Support Pylons
  createElevatedMonorailTrack(scene, route) {
    const mats = this.getMats();
    const trackGroup = new THREE.Group();

    for (let i = 0; i < route.length; i++) {
      const a = route[i];
      const b = route[(i + 1) % route.length];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const isX = a.z === b.z;

      const beam = new THREE.Mesh(
        isX ? new THREE.BoxGeometry(len, 2.2, 4.2) : new THREE.BoxGeometry(4.2, 2.2, len),
        mats.monorailRail
      );
      beam.position.set((a.x + b.x) / 2, 16, (a.z + b.z) / 2);
      beam.raycast = () => {};
      trackGroup.add(beam);

      const steps = Math.floor(len / 150);
      for (let s = 0; s <= steps; s++) {
        const px = a.x + ((b.x - a.x) * s) / steps;
        const pz = a.z + ((b.z - a.z) * s) / steps;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.1, 16, 10), mats.concretePillar);
        pillar.position.set(px, 8, pz);
        pillar.raycast = () => {};
        trackGroup.add(pillar);
      }
    }

    scene.add(trackGroup);
  },

  // Croft-Style Luxury Mansion Courtyard, Fountain & Hedge Maze
  createCroftManorProps(scene, x, z) {
    const mats = this.getMats();
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Grand Marble Fountain in front of manor
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 1.8, 24), mats.stoneWall);
    basin.position.set(0, 0.9, 78);
    group.add(basin);

    const water = new THREE.Mesh(new THREE.CylinderGeometry(12.8, 12.8, 1.9, 24), mats.riverWater);
    water.position.set(0, 0.95, 78);
    group.add(water);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 3.2, 9, 16), mats.goldTrim);
    spire.position.set(0, 4.5, 78);
    group.add(spire);

    // Hedge Maze (East Wing)
    const mazeWalls = [
      { ox: 95, oz: -20, w: 48, d: 3 },
      { ox: 95, oz: 20, w: 48, d: 3 },
      { ox: 72, oz: 0, w: 3, d: 40 },
      { ox: 118, oz: 0, w: 3, d: 40 },
      { ox: 95, oz: -8, w: 30, d: 2.5 },
      { ox: 95, oz: 8, w: 30, d: 2.5 }
    ];
    mazeWalls.forEach((mw) => {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(mw.w, 4.5, mw.d), mats.hedgeMat);
      hedge.position.set(mw.ox, 2.25, mw.oz);
      hedge.castShadow = true;
      group.add(hedge);
    });

    scene.add(group);
  },

  // Ron Oil Gas Station Canopy & Explosive Fuel Pumps
  createGasStationProps(scene, x, z) {
    const mats = this.getMats();
    const group = new THREE.Group();
    group.position.set(x, 0, z + 42);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(44, 1.8, 22),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 })
    );
    canopy.position.set(0, 9.5, 0);
    group.add(canopy);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(44.4, 0.7, 22.4), mats.goldTrim);
    stripe.position.set(0, 9.5, 0);
    group.add(stripe);

    [-14, 14].forEach((px) => {
      [-6, 6].forEach((pz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 9.5, 10), mats.stoneWall);
        col.position.set(px, 4.75, pz);
        group.add(col);
      });

      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 3.6, 1.6),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
      );
      pump.position.set(px, 1.8, 0);
      group.add(pump);
    });

    scene.add(group);
    return [
      { x: x - 14, z: z + 42 },
      { x: x + 14, z: z + 42 }
    ];
  },

  // Distinct NCPD County Sheriff Cruiser (White & Forest Green)
  createNcpdCruiserMesh() {
    const mesh = GTA7.Models.createVehicleMesh('police', 0x065f46);
    if (mesh.userData && mesh.userData.bodyMat) {
      mesh.userData.bodyMat.color.setHex(0xf8fafc); // Crisp white body
    }
    if (mesh.userData && mesh.userData.cabinMat) {
      mesh.userData.cabinMat.color.setHex(0x065f46); // Forest green sheriff roof/doors
    }
    if (mesh.userData && mesh.userData.sirenRed) {
      mesh.userData.sirenRed.material.color.setHex(0x10b981); // Emerald sheriff strobe
    }
    if (mesh.userData && mesh.userData.sirenBlue) {
      mesh.userData.sirenBlue.material.color.setHex(0xf59e0b); // Amber strobe
    }
    return mesh;
  },

  // Distinct NCPD County Deputy Uniform (Tan Shirt + Green Vest + Sheriff Hat)
  createNcpdDeputyMesh() {
    const mesh = GTA7.Models.createHumanMesh({
      isPlayer: false,
      jacketHex: 0xd6b370, // Tan deputy shirt
      accentHex: 0x065f46, // Forest green tactical vest
      pantsHex: 0x14532d,  // Dark green uniform trousers
      skinHex: 0xe0ac69,
      hairHex: 0x1c1917
    });

    const rig = mesh.userData && mesh.userData.rig;
    if (rig && rig.headGroup) {
      const hatMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 16), hatMat);
      brim.position.set(0, 0.52, 0);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.36, 16), hatMat);
      crown.position.set(0, 0.72, 0);
      rig.headGroup.add(brim, crown);
    }
    return mesh;
  },

  // Elevated Monorail Sky-Train Mesh
  createMonorailTrainMesh() {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.65, roughness: 0.2 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.8, 26), bodyMat);
    hull.position.y = 2.4;
    group.add(hull);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.55, 26.2), stripeMat);
    stripe.position.y = 1.6;
    group.add(stripe);

    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(4.7, 1.2, 22), glassMat);
    windowBand.position.y = 2.9;
    group.add(windowBand);

    return group;
  }
};
