createWalkInBuilding(spec) {
    const { x, z, w, h, d, color, sky, neon, interiorType } = spec;
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const tex = this.createWindowTexture(color, '#fef08a');
    const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.5 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.4 });
    const neonHex = neon || (sky ? 0xff2a85 : 0x38bdf8);

    const lobbyH = 11;
    const doorW = 14;
    const wallThick = 1.6;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.25, d - 0.5), floorMat);
    floor.position.y = 0.14;
    floor.receiveShadow = true;
    group.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, lobbyH, d), wallMat);
    backWall.position.set(-w / 2 + wallThick / 2, lobbyH / 2, 0);
    backWall.castShadow = true;
    group.add(backWall);

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(w, lobbyH, wallThick), wallMat);
    northWall.position.set(0, lobbyH / 2, -d / 2 + wallThick / 2);
    northWall.castShadow = true;
    group.add(northWall);

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(w, lobbyH, wallThick), wallMat);
    southWall.position.set(0, lobbyH / 2, d / 2 - wallThick / 2);
    southWall.castShadow = true;
    group.add(southWall);

    const segD = Math.max(0, (d - doorW) / 2);
    if (segD > 1.5) {
      const frontN = new THREE.Mesh(new THREE.BoxGeometry(wallThick, lobbyH, segD), wallMat);
      frontN.position.set(w / 2 - wallThick / 2, lobbyH / 2, -d / 2 + segD / 2);
      const frontS = new THREE.Mesh(new THREE.BoxGeometry(wallThick, lobbyH, segD), wallMat);
      frontS.position.set(w / 2 - wallThick / 2, lobbyH / 2, d / 2 - segD / 2);
      group.add(frontN, frontS);
    }

    const archMat = new THREE.MeshBasicMaterial({ color: neonHex });
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, doorW + 1.5), archMat);
    archTop.position.set(w / 2, lobbyH - 0.4, 0);
    group.add(archTop);

    const roofBottomY = h > lobbyH ? lobbyH : lobbyH;
    const roofTopY = h > lobbyH ? h : lobbyH + 1.2;

    if (h > lobbyH) {
      const upperH = h - lobbyH;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), wallMat);
      upper.position.y = lobbyH + upperH / 2;
      upper.castShadow = true;
      upper.receiveShadow = true;
      group.add(upper);
    } else {
      const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), wallMat);
      ceilingSlab.position.y = lobbyH + 0.6;
      ceilingSlab.castShadow = true;
      ceilingSlab.receiveShadow = true;
      group.add(ceilingSlab);
    }

    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 1.1, d + 1.4), archMat);
    trim.position.y = roofTopY - 1.5;
    group.add(trim);

    if (sky) {
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.9, 14, 8),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 })
      );
      spire.position.y = roofTopY + 7;
      group.add(spire);
    }

    const counterMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.7 });
    const propAccent = new THREE.MeshStandardMaterial({ color: neonHex, roughness: 0.3, metalness: 0.5 });

    const colliders = [
      { x: x - w / 2 + wallThick / 2, z, halfW: wallThick / 2 + 0.4, halfD: d / 2 },
      { x, z: z - d / 2 + wallThick / 2, halfW: w / 2, halfD: wallThick / 2 + 0.4 },
      { x, z: z + d / 2 - wallThick / 2, halfW: w / 2, halfD: wallThick / 2 + 0.4 }
    ];
    if (segD > 1.5) {
      colliders.push(
        { x: x + w / 2 - wallThick / 2, z: z - d / 2 + segD / 2, halfW: wallThick / 2 + 0.4, halfD: segD / 2 },
        { x: x + w / 2 - wallThick / 2, z: z + d / 2 - segD / 2, halfW: wallThick / 2 + 0.4, halfD: segD / 2 }
      );
    }

    // Solid Main Counter
    const counterDepth = Math.min(d * 0.45, 14);
    const counterX = x - w * 0.2;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, counterDepth), counterMat);
    counter.position.set(-w * 0.2, 1.2, 0);
    counter.castShadow = true;
    group.add(counter);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.25, counterDepth + 0.4), propAccent);
    counterTop.position.set(-w * 0.2, 2.45, 0);
    group.add(counterTop);

    colliders.push({ x: counterX, z, halfW: 1.7, halfD: counterDepth / 2 });

    const ceilLight = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.5, 0.3, d * 0.5),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    ceilLight.position.set(0, lobbyH - 0.3, 0);
    group.add(ceilLight);

    // Solid Interior Furniture Props
    if (interiorType === 'gunstore') {
      for (let rz = -10; rz <= 10; rz += 5) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.5, 3.2), counterMat);
        rack.position.set(-w / 2 + 2.5, 2.8, rz);
        const gunDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 2.4), propAccent);
        gunDisplay.position.set(-w / 2 + 3.2, 3.5, rz);
        group.add(rack, gunDisplay);
        colliders.push({ x: x - w / 2 + 2.5, z: z + rz, halfW: 0.8, halfD: 1.6 });
      }
    } else if (interiorType === 'style') {
      [-7, 0, 7].forEach((cz) => {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), propAccent);
        chair.position.set(-w / 2 + 5.5, 1.1, cz);
        const mirror = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 4.5, 2.8),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
        );
        mirror.position.set(-w / 2 + 2.0, 3.6, cz);
        group.add(chair, mirror);
        colliders.push({ x: x - w / 2 + 5.5, z: z + cz, halfW: 1.15, halfD: 1.15 });
      });
    } else if (interiorType === 'hospital') {
      [-12, 0, 12].forEach((bz) => {
        const bed = new THREE.Mesh(
          new THREE.BoxGeometry(5.5, 1.6, 3.0),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc })
        );
        bed.position.set(-w / 2 + 7, 0.8, bz);
        group.add(bed);
        colliders.push({ x: x - w / 2 + 7, z: z + bz, halfW: 2.8, halfD: 1.55 });
      });
    } else {
      [-d * 0.25, d * 0.25].forEach((az) => {
        const shelfW = w * 0.32;
        const shelfX = x + w * 0.1;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(shelfW, 3.4, 2.2), counterMat);
        shelf.position.set(w * 0.1, 1.7, az);
        group.add(shelf);
        colliders.push({ x: shelfX, z: z + az, halfW: shelfW / 2, halfD: 1.15 });
      });
    }

    const roof = {
      x,
      z,
      halfW: w / 2,
      halfD: d / 2,
      topY: roofTopY,
      bottomY: roofBottomY
    };

    return { group, colliders, roof };
  },
