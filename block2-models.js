window.GTA7 = window.GTA7 || {};

GTA7.Block2Models = {
  createPineTreeMesh(scale = 1) {
    const group = new THREE.Group();

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 5.5, 8), trunkMat);
    trunk.position.y = 2.75;
    trunk.castShadow = true;
    group.add(trunk);

    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
    const tiers = [
      { r: 4.4, h: 7.0, y: 7.5 },
      { r: 3.4, h: 6.2, y: 11.5 },
      { r: 2.3, h: 5.2, y: 15.0 }
    ];

    tiers.forEach((t) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), foliageMat);
      cone.position.y = t.y;
      cone.castShadow = true;
      group.add(cone);
    });

    group.scale.setScalar(scale);
    return group;
  },

  createLeonidaBuildingMesh(w, h, d, wallHex, trimHex) {
    const group = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({
      color: wallHex,
      roughness: 0.72,
      metalness: 0.12
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.55,
      metalness: 0.25
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 1.4, d + 1.2), trimMat);
    cornice.position.y = h + 0.5;
    group.add(cornice);

    return group;
  }
};
