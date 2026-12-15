window.GTA7 = window.GTA7 || {};

GTA7.Block3Models = {
  createBoatMesh(hullHex = 0x38bdf8) {
    const group = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({
      color: hullHex,
      roughness: 0.35,
      metalness: 0.25
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.5
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.6
    });

    // Main hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 8.8), hullMat);
    hull.position.set(0, 0.55, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // Tapered bow nose
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.8, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(0.95, 0.8, 0.75);
    bow.position.set(0, 0.65, 5.2);
    bow.castShadow = true;
    group.add(bow);

    // White deck & cabin windshield
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.25, 7.6), deckMat);
    deck.position.set(0, 1.25, -0.2);
    group.add(deck);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 2.4), deckMat);
    cabin.position.set(0, 1.8, -0.4);
    cabin.castShadow = true;
    group.add(cabin);

    // Outboard motor at stern
    const motor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.1), trimMat);
    motor.position.set(0, 0.85, -4.75);
    group.add(motor);

    return group;
  },

  createBoardwalkBuildingMesh(w, h, d, wallHex, trimHex) {
    const group = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({
      color: wallHex,
      roughness: 0.68,
      metalness: 0.1
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.45,
      metalness: 0.2
    });

    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mainBody.position.y = h / 2;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    const roofBand = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 1.1, d + 1.0), trimMat);
    roofBand.position.y = h + 0.45;
    group.add(roofBand);

    return group;
  }
};
