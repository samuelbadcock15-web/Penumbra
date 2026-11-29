// =========================================================================
// ACT 2+: DEEP SPACE & THE COLOSSAL DREADNOUGHT "USCSS PENUMBRA"
// =========================================================================
window.PENUMBRA_SHIP = {
  active: false,
  dreadnoughtGroup: null,
  hangarDoor: null,
  hangarOpen: false,

  enterOrbit() {
    if (this.active) return;
    this.active = true;

    // Clear High Street world & switch to Deep Space around the Colossal USCSS Penumbra
    while (scene.children.length > 0) scene.remove(scene.children[0]);
    scene.fog = new THREE.FogExp2(0x010205, 0.0004);
    scene.background = new THREE.Color(0x010206);

    // 3,000 Deep Space Stars
    const starGeo = new THREE.BufferGeometry();
    const coords = [];
    for (let i = 0; i < 3000; i++) {
      coords.push((Math.random() - 0.5) * 4000, (Math.random() - 0.5) * 4000, (Math.random() - 0.5) * 4000);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8 })));

    // Construct the City-Sized Derelict Dreadnought USCSS Penumbra
    this.dreadnoughtGroup = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x161b20, roughness: 0.8, metalness: 0.75 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x0d1014, roughness: 0.9, metalness: 0.6 });

    // Colossal Multi-Deck Spine (600 units long!)
    const spine = new THREE.Mesh(new THREE.BoxGeometry(110, 75, 620), hullMat);
    const upperCitadel = new THREE.Mesh(new THREE.BoxGeometry(68, 45, 240), armorMat);
    upperCitadel.position.set(0, 58, 90);

    // Glowing Cyan & Red Docking Hangar Bay Mouth
    const bayBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(36, 18, 24),
      new THREE.MeshBasicMaterial({ color: 0x00FFFF })
    );
    bayBeacon.position.set(0, -18, -305);

    this.dreadnoughtGroup.add(spine, upperCitadel, bayBeacon);
    this.dreadnoughtGroup.position.set(0, 40, -480);
    scene.add(this.dreadnoughtGroup);

    const starLight = new THREE.DirectionalLight(0x6688bb, 0.9);
    starLight.position.set(120, 200, 150);
    scene.add(starLight, new THREE.AmbientLight(0x222833));

    // Place Player's Orbital Rocket in Space facing the Colossal Dreadnought
    orbitalRocketGroup.position.set(0, 0, 140);
    orbitalRocketGroup.rotation.set(-Math.PI / 2, 0, 0);
    scene.add(orbitalRocketGroup);
    attachCameraToRig(orbitalRocketGroup, 0, 24, -46, -0.05);

    document.getElementById("vessel-label").innerText = "Craft: 𝙊𝙍𝘽𝙄𝙏𝘼𝙇_𝙎𝙃𝙐𝙏𝙏𝙇𝙀 [DEEP_SPACE_APPROACH]";
    document.getElementById("threat-level").innerText =
      "OBJECTIVE: FLY INTO THE CYAN DOCKING BAY OF THE COLOSSAL USCSS PENUMBRA [W/S/A/D]";
    showEntryBanner(
      "ORBITAL INSERTION COMPLETE",
      "VISUAL CONFIRMED: THE COLOSSAL ARK DREADNOUGHT USCSS PENUMBRA DEAD AHEAD",
      "#00FFFF"
    );
  },

  dockInsideHangar() {
    // Transition on-foot inside Hangar Deck 01 of the USCSS Penumbra
    while (scene.children.length > 0) scene.remove(scene.children[0]);
    scene.fog = new THREE.FogExp2(0x04070a, 0.004);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.7, metalness: 0.6 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.85, metalness: 0.75 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 140), deckMat);
    floor.rotation.x = -Math.PI / 2;
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(90, 140), wallMat);
    ceiling.rotation.x = Math.PI / 2; ceiling.position.y = 22;

    const wallL = new THREE.Mesh(new THREE.BoxGeometry(2, 22, 140), wallMat); wallL.position.set(-45, 11, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(2, 22, 140), wallMat); wallR.position.set(45, 11, 0);
    const bulkN = new THREE.Mesh(new THREE.BoxGeometry(90, 22, 2), wallMat); bulkN.position.set(0, 11, -70);

    const hangarSign = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 5),
      new THREE.MeshBasicMaterial({ map: createVenueSignTexture("USCSS PENUMBRA", "HANGAR DECK 01 // CREW ACCESS", "#00FFFF") })
    );
    hangarSign.position.set(0, 14, -68.8);

    scene.add(floor, ceiling, wallL, wallR, bulkN, hangarSign, new THREE.AmbientLight(0x28323c));
    scene.add(spotLight, spotLight.target);

    soldierGroup.position.set(0, 0, 45);
    soldierGroup.rotation.set(0, 0, 0);
    soldierGroup.visible = true;
    scene.add(soldierGroup);
    attachCameraToRig(soldierGroup, 0, 2.55, 3.4, -0.1);
    controlMode = "soldier";

    document.getElementById("vessel-label").innerText = "Deck: 𝙐𝙎𝘾𝙎𝙎_𝙋𝙀𝙉𝙐𝙈𝘽𝙍𝘼 [HANGAR_DECK_01]";
    document.getElementById("threat-level").innerText =
      "ACT 2 REACHED: ABOARD THE USCSS PENUMBRA — READY TO BUILD DECKS, MYSTERY CLUES & ALIENS!";
    showEntryBanner(
      "DOCKED ABOARD USCSS PENUMBRA",
      "WELCOME TO THE ARK DREADNOUGHT — READY TO BUILD THE SHIP DECKS NEXT",
      "#20C20E"
    );
  }
};
