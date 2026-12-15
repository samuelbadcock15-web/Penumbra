window.GTA7 = window.GTA7 || {};

GTA7.Models = {
  createHumanMesh(opts = {}) {
    const {
      isPlayer = false,
      jacketHex = 0x38bdf8,
      accentHex = 0xf43f5e,
      skinHex = 0xf1c27d,
      hairHex = 0x1e293b
    } = opts;

    const group = new THREE.Group();
    const materials = [];

    function trackMat(mat) {
      materials.push(mat);
      return mat;
    }

    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72 }));
    const jacketMat = trackMat(new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.6 }));
    const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 }));
    const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }));
    const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }));
    const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.85 }));

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.45, 0.65), jacketMat);
    torso.position.set(0, 1.85, 0);
    torso.castShadow = true;
    group.add(torso);

    // Accent stripe / collar
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.25, 0.68), accentMat);
    stripe.position.set(0, 2.35, 0);
    group.add(stripe);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.78), skinMat);
    head.position.set(0, 3.02, 0);
    head.castShadow = true;
    group.add(head);

    // Hair cap
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 0.82), hairMat);
    hair.position.set(0, 3.44, -0.02);
    group.add(hair);

    // Left & Right Legs
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.28, 1.12, 0);
    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.46), pantsMat);
    lLegMesh.position.y = -0.56;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.62), shoeMat);
    lShoe.position.set(0, -1.04, 0.08);
    leftLeg.add(lLegMesh, lShoe);
    group.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.28, 1.12, 0);
    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.46), pantsMat);
    rLegMesh.position.y = -0.56;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.62), shoeMat);
    rShoe.position.set(0, -1.04, 0.08);
    rightLeg.add(rLegMesh, rShoe);
    group.add(rightLeg);

    // Left & Right Arms
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.78, 2.42, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.38), jacketMat);
    lArmMesh.position.y = -0.52;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.34), skinMat);
    lHand.position.y = -1.12;
    leftArm.add(lArmMesh, lHand);
    group.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.78, 2.42, 0);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.38), jacketMat);
    rArmMesh.position.y = -0.52;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.34), skinMat);
    rHand.position.y = -1.12;
    rightArm.add(rArmMesh, rHand);

    // Weapon / firearm prop attached to right hand for combat
    const gunMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.7, roughness: 0.3 }));
    const gunMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 1.15), gunMat);
    gunMesh.position.set(0, -1.12, 0.42);
    gunMesh.visible = !isPlayer;
    rightArm.add(gunMesh);
    rightArm.userData.gunMesh = gunMesh;

    group.add(rightArm);

    group.userData.rig = {
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      head,
      torso
    };
    group.userData.materials = materials;

    return group;
  },

  createVehicleMesh(type = 'sedan', bodyHex = 0x38bdf8) {
    const group = new THREE.Group();
    const materials = [];

    function trackMat(mat) {
      materials.push(mat);
      return mat;
    }

    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bodyHex,
        roughness: 0.35,
        metalness: 0.35
      })
    );
    const darkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 }));
    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.15,
        metalness: 0.7,
        transparent: true,
        opacity: 0.65
      })
    );
    const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 }));
    const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 }));

    function addWheels(positions, radius = 0.72, width = 0.55) {
      positions.forEach(([wx, wy, wz]) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 14), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, wy, wz);
        wheel.castShadow = true;
        group.add(wheel);

        const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.04, 10), tireMat);
        rim.rotation.z = Math.PI / 2;
        rim.position.set(wx, wy, wz);
        group.add(rim);
      });
    }

    if (type === 'tank') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.65, 8.2), bodyMat);
      hull.position.set(0, 1.35, 0);
      hull.castShadow = true;
      hull.receiveShadow = true;
      group.add(hull);

      const turret = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.25, 3.6), bodyMat);
      turret.position.set(0, 2.75, -0.3);
      turret.castShadow = true;
      group.add(turret);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 5.4, 12), darkMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 2.8, 3.8);
      barrel.castShadow = true;
      group.add(barrel);

      // Left & right tread housings
      [-2.1, 2.1].forEach((tx) => {
        const tread = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 8.6), darkMat);
        tread.position.set(tx, 0.85, 0);
        tread.castShadow = true;
        group.add(tread);
      });
    } else if (type === 'helicopter') {
      const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 6.8), bodyMat);
      fuselage.position.set(0, 2.1, 0.5);
      fuselage.castShadow = true;
      group.add(fuselage);

      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.5, 2.2), glassMat);
      cockpit.position.set(0, 2.2, 3.1);
      group.add(cockpit);

      const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 5.2), bodyMat);
      tailBoom.position.set(0, 2.4, -5.2);
      tailBoom.castShadow = true;
      group.add(tailBoom);

      const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.45), darkMat);
      tailRotor.position.set(0.55, 2.5, -7.4);
      group.add(tailRotor);
      group.userData.tailRotor = tailRotor;

      // Skids
      [-1.35, 1.35].forEach((sx) => {
        const skid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 5.8), darkMat);
        skid.position.set(sx, 0.3, 0.4);
        group.add(skid);
      });

      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 3.65, 0.6);
      const bladeA = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 0.55), darkMat);
      const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 11.5), darkMat);
      mainRotor.add(bladeA, bladeB);
      group.add(mainRotor);
      group.userData.mainRotor = mainRotor;
    } else if (type === 'plane' || type === 'jet') {
      const len = type === 'jet' ? 12.5 : 10.5;
      const fuse = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, len), bodyMat);
      fuse.position.set(0, 2.1, 0);
      fuse.castShadow = true;
      group.add(fuse);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 3.2), glassMat);
      canopy.position.set(0, 3.2, 1.4);
      group.add(canopy);

      const wingSpan = type === 'jet' ? 11.5 : 15.0;
      const wings = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.25, 3.2), bodyMat);
      wings.position.set(0, 2.2, 0.4);
      wings.castShadow = true;
      group.add(wings);

      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 2.2), bodyMat);
      tailFin.position.set(0, 3.3, -len / 2 + 1.2);
      group.add(tailFin);

      addWheels([
        [-1.8, 0.65, 2.4],
        [1.8, 0.65, 2.4],
        [0, 0.55, -len / 2 + 1.8]
      ], 0.62, 0.42);
    } else if (type === 'bus' || type === 'tram') {
      const len = type === 'tram' ? 15.5 : 12.5;
      const w = type === 'tram' ? 3.4 : 3.3;
      const h = type === 'tram' ? 3.4 : 3.2;

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), bodyMat);
      chassis.position.set(0, h / 2 + 0.75, 0);
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      group.add(chassis);

      const windows = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 1.15, len - 1.4), glassMat);
      windows.position.set(0, h * 0.68 + 0.75, 0);
      group.add(windows);

      if (type === 'tram') {
        const pantograph = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.6), darkMat);
        pantograph.position.set(0, h + 1.25, 0);
        group.add(pantograph);
      }

      addWheels([
        [-w / 2 + 0.2, 0.75, len * 0.3],
        [w / 2 - 0.2, 0.75, len * 0.3],
        [-w / 2 + 0.2, 0.75, -len * 0.3],
        [w / 2 - 0.2, 0.75, -len * 0.3]
      ], 0.75, 0.55);
    } else if (type === 'quad') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 3.2), bodyMat);
      frame.position.set(0, 1.15, 0);
      frame.castShadow = true;
      group.add(frame);

      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 1.4), darkMat);
      seat.position.set(0, 1.72, -0.2);
      group.add(seat);

      addWheels([
        [-1.15, 0.65, 1.15],
        [1.15, 0.65, 1.15],
        [-1.15, 0.65, -1.15],
        [1.15, 0.65, -1.15]
      ], 0.65, 0.52);
    } else if (type === 'boat') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 8.2), bodyMat);
      hull.position.set(0, 0.55, 0);
      hull.castShadow = true;
      group.add(hull);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 7.2), darkMat);
      deck.position.set(0, 1.22, -0.2);
      group.add(deck);
    } else {
      // Sedan, police cruiser, or ambulance
      const lower = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.15, 6.2), bodyMat);
      lower.position.set(0, 1.15, 0);
      lower.castShadow = true;
      lower.receiveShadow = true;
      group.add(lower);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.95, 3.1), bodyMat);
      cabin.position.set(0, 2.1, -0.25);
      cabin.castShadow = true;
      group.add(cabin);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.78, 2.95), glassMat);
      glass.position.set(0, 2.08, -0.25);
      group.add(glass);

      // Hinged doors for police cruisers & sedans
      const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.88, 1.55), bodyMat);
      leftDoor.position.set(1.42, 1.22, 0.15);
      group.add(leftDoor);
      group.userData.leftDoor = leftDoor;

      const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.88, 1.55), bodyMat);
      rightDoor.position.set(-1.42, 1.22, 0.15);
      group.add(rightDoor);
      group.userData.rightDoor = rightDoor;

      // Lightbar on police cruisers & ambulances
      if (type === 'police' || type === 'ambulance') {
        const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 0.55), darkMat);
        barBase.position.set(0, 2.7, -0.15);
        group.add(barBase);

        const sirenRed = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.24, 0.5),
          new THREE.MeshBasicMaterial({ color: 0x450a0a })
        );
        sirenRed.position.set(-0.42, 2.74, -0.15);
        group.add(sirenRed);
        group.userData.sirenRed = sirenRed;

        const sirenBlue = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.24, 0.5),
          new THREE.MeshBasicMaterial({ color: 0x172554 })
        );
        sirenBlue.position.set(0.42, 2.74, -0.15);
        group.add(sirenBlue);
        group.userData.sirenBlue = sirenBlue;
      }

      addWheels([
        [-1.45, 0.72, 1.85],
        [1.45, 0.72, 1.85],
        [-1.45, 0.72, -1.85],
        [1.45, 0.72, -1.85]
      ], 0.72, 0.48);
    }

    group.userData.materials = materials;
    return group;
  },

  createBuildingMesh(w, h, d, wallHex, trimHex, modalType = '') {
    const group = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({
      color: wallHex,
      roughness: 0.68,
      metalness: 0.14
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.45,
      metalness: 0.25
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 1.2, d + 1.2), trimMat);
    ledge.position.y = h + 0.45;
    group.add(ledge);

    if (modalType === 'gunstore' || modalType === 'casino' || modalType === 'bank') {
      const beacon = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w * 0.6, 12), 2.2, 1.2),
        new THREE.MeshBasicMaterial({ color: trimHex })
      );
      beacon.position.set(0, h + 2.1, d / 2 + 0.4);
      group.add(beacon);
    }

    return group;
  },

  createStreetLampMesh() {
    const group = new THREE.Group();
    const materials = [];

    function trackMat(mat) {
      materials.push(mat);
      return mat;
    }

    const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 }));
    const bulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 11.5, 10), poleMat);
    pole.position.y = 5.75;
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.24), poleMat);
    arm.position.set(1.0, 11.4, 0);
    group.add(arm);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.45), bulbMat);
    bulb.position.set(1.9, 11.2, 0);
    group.add(bulb);

    group.userData.bulb = bulb;
    group.userData.materials = materials;
    return group;
  }
};
