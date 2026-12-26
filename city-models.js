window.GTA7 = window.GTA7 || {};

GTA7.Models = {
  createAsphaltTextures() {
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = 512;
    colorCanvas.height = 512;
    const cCtx = colorCanvas.getContext('2d');

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = 512;
    roughCanvas.height = 512;
    const rCtx = roughCanvas.getContext('2d');

    cCtx.fillStyle = '#181e29';
    cCtx.fillRect(0, 0, 512, 512);

    rCtx.fillStyle = '#888888';
    rCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 18 + Math.floor(Math.random() * 24);
      cCtx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      cCtx.fillRect(x, y, 2, 2);

      const rv = 70 + Math.floor(Math.random() * 120);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, 3, 3);
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(16, 16);

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(16, 16);

    return { map, roughnessMap };
  },

  createTerrainTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#15251c';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 3800; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const g = 34 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(18,${g},25)`;
      ctx.fillRect(x, y, 2, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(48, 48);
    return tex;
  },

  createWindowTexture(baseHex, litHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 512);

    for (let y = 12; y < 498; y += 22) {
      for (let x = 10; x < 244; x += 24) {
        const lit = Math.random() > 0.32;
        ctx.fillStyle = lit ? (Math.random() > 0.85 ? '#38bdf8' : litHex) : '#090e1a';
        ctx.fillRect(x, y, 14, 13);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  },

  createSkyDome() {
    const geo = new THREE.SphereGeometry(1350, 32, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x1e1b4b,
      side: THREE.BackSide,
      fog: false
    });
    return new THREE.Mesh(geo, mat);
  },

  createStreetLamp(x, z) {
    const group = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 11, 8), poleMat);
    pole.position.y = 5.5;
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.25), poleMat);
    arm.position.set(1.1, 11, 0);
    group.add(arm);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 0.5), bulbMat);
    bulb.position.set(2.1, 10.8, 0);
    group.add(bulb);

    group.position.set(x, 0, z);
    group.userData.bulb = bulb;
    return group;
  },

  createWalkInBuilding(spec) {
    const { x, z, w, h, d, color, sky, neon, interiorType, rotate180, yaw, rotationY } = spec;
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

    const roofBottomY = lobbyH;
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

    const totalYaw = (typeof yaw === 'number' ? yaw : typeof rotationY === 'number' ? rotationY : 0) +
      (rotate180 ? Math.PI : 0);

    if (totalYaw !== 0) {
      group.rotation.y += totalYaw;
      const cosY = Math.cos(totalYaw);
      const sinY = Math.sin(totalYaw);
      for (const c of colliders) {
        const dx = c.x - x;
        const dz = c.z - z;
        c.x = x + dx * cosY + dz * sinY;
        c.z = z - dx * sinY + dz * cosY;
        const rotW = Math.abs(c.halfW * cosY) + Math.abs(c.halfD * sinY);
        const rotD = Math.abs(c.halfW * sinY) + Math.abs(c.halfD * cosY);
        c.halfW = rotW;
        c.halfD = rotD;
      }
    }

    const roofCos = Math.cos(totalYaw);
    const roofSin = Math.sin(totalYaw);
    const roof = {
      x,
      z,
      halfW: Math.abs((w / 2) * roofCos) + Math.abs((d / 2) * roofSin),
      halfD: Math.abs((w / 2) * roofSin) + Math.abs((d / 2) * roofCos),
      topY: roofTopY,
      bottomY: roofBottomY
    };

    return { group, colliders, roof };
  },

  createSolidTowerColliders(towerObj, padding = 0) {
    if (!towerObj) return [];
    towerObj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(towerObj);
    const minX = box.min.x - padding;
    const maxX = box.max.x + padding;
    const minZ = box.min.z - padding;
    const maxZ = box.max.z + padding;
    return [
      {
        x: (minX + maxX) * 0.5,
        z: (minZ + maxZ) * 0.5,
        halfW: (maxX - minX) * 0.5,
        halfD: (maxZ - minZ) * 0.5,
        minY: box.min.y,
        maxY: box.max.y,
        box3: box
      }
    ];
  },

  createParachuteMesh() {
    const group = new THREE.Group();
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.25, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    pack.position.set(0, 2.85, -0.48);
    group.add(pack);

    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(0, 8.6, 0);

    const wingColors = [0xff2a85, 0x38bdf8, 0xfacc15, 0x38bdf8, 0xff2a85];
    for (let i = -2; i <= 2; i++) {
      const cellMat = new THREE.MeshStandardMaterial({
        color: wingColors[i + 2],
        roughness: 0.35,
        metalness: 0.15,
        side: THREE.DoubleSide
      });
      const cell = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 4.4), cellMat);
      cell.position.set(i * 2.15, -Math.abs(i) * 0.35, 0);
      cell.rotation.z = -i * 0.16;
      cell.castShadow = true;
      canopyGroup.add(cell);
    }

    const lineMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0 });
    [
      [-4.6, -0.6, 1.8],
      [4.6, -0.6, 1.8],
      [-4.6, -0.6, -1.8],
      [4.6, -0.6, -1.8]
    ].forEach(([cx, cy, cz]) => {
      const pts = [new THREE.Vector3(cx < 0 ? -0.45 : 0.45, -5.2, 0), new THREE.Vector3(cx, cy, cz)];
      canopyGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    });

    group.add(canopyGroup);
    return group;
  },

  createVehicleMesh(type, colorHex, options = {}) {
    const group = new THREE.Group();
    const scale = typeof options.scale === 'number' && options.scale > 0 ? options.scale : 1;

    const addWheels = (len, wid, radius = 0.85) => {
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.75, metalness: 0.2 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
      [
        [-wid * 0.48, radius, len * 0.3],
        [wid * 0.48, radius, len * 0.3],
        [-wid * 0.48, radius, -len * 0.3],
        [wid * 0.48, radius, -len * 0.3]
      ].forEach(([wx, wy, wz]) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.55, 14), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, wy, wz);
        wheel.castShadow = true;

        const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.6, 10), rimMat);
        rim.rotation.z = Math.PI / 2;
        rim.position.set(wx, wy, wz);
        group.add(wheel, rim);
      });
    };

    if (type === 'tank') {
      const armorMat = new THREE.MeshStandardMaterial({ color: 0x3f4e3c, roughness: 0.55, metalness: 0.45 });
      const treadMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.3 });
      const leftTread = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 10.5), treadMat);
      leftTread.position.set(-2.3, 0.75, 0);
      const rightTread = leftTread.clone();
      rightTread.position.x = 2.3;
      group.add(leftTread, rightTread);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.7, 9.6), armorMat);
      hull.position.set(0, 1.45, 0);
      hull.castShadow = true;
      group.add(hull);
      const turretGroup = new THREE.Group();
      turretGroup.position.set(0, 2.75, -0.4);
      const turret = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 4.4), armorMat);
      turret.castShadow = true;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 6.8, 12), armorMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.1, 4.8);
      turretGroup.add(turret, barrel);
      group.add(turretGroup);
      group.userData.turret = turretGroup;
      if (scale !== 1) group.scale.setScalar(scale);
      return group;
    }

    if (type === 'helicopter') {
      const hullMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.75 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x071324, roughness: 0.08, metalness: 0.95 });
      const skidMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
      [-1.8, 1.8].forEach((sx) => {
        const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 8.5, 8), skidMat);
        skid.rotation.x = Math.PI / 2;
        skid.position.set(sx, 0.3, 0.5);
        group.add(skid);
      });
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.9, 7.2), hullMat);
      cabin.position.set(0, 2.6, 0.5);
      cabin.castShadow = true;
      group.add(cabin);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.85, 16, 12), glassMat);
      canopy.scale.set(0.95, 0.85, 1.35);
      canopy.position.set(0, 2.5, 3.6);
      group.add(canopy);
      const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 8.5, 10), hullMat);
      tailBoom.rotation.x = Math.PI / 2;
      tailBoom.position.set(0, 2.9, -6.8);
      group.add(tailBoom);
      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 4.95, 0.5);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.8 });
      mainRotor.add(
        new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.12, 0.55), bladeMat),
        new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 17.5), bladeMat)
      );
      group.add(mainRotor);
      group.userData.mainRotor = mainRotor;
      const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.8, 0.35), bladeMat);
      tailRotor.position.set(0.35, 3.5, -10.6);
      group.add(tailRotor);
      group.userData.tailRotor = tailRotor;
      if (scale !== 1) group.scale.setScalar(scale);
      return group;
    }

    if (type === 'jet') {
      const hullMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.78 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.85 });
      const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.1, metalness: 0.95 });
      const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.65, 18, 14), hullMat);
      fuselage.rotation.x = Math.PI / 2;
      fuselage.position.set(0, 2.5, 0);
      group.add(fuselage);
      const noseCone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.5, 14), darkMat);
      noseCone.rotation.x = Math.PI / 2;
      noseCone.position.set(0, 2.5, 11.2);
      group.add(noseCone);
      const deltaWings = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.32, 6.2), hullMat);
      deltaWings.position.set(0, 2.4, -1.5);
      group.add(deltaWings);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), canopyMat);
      canopy.scale.set(0.85, 0.75, 2.4);
      canopy.position.set(0, 3.55, 4.2);
      group.add(canopy);
      if (scale !== 1) group.scale.setScalar(scale);
      return group;
    }

    if (type === 'plane') {
      const fuselageMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.65 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.5 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.2, 38), fuselageMat);
      body.position.y = 5.2;
      group.add(body);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(42, 0.85, 8.5), accentMat);
      wings.position.set(0, 4.9, 2);
      group.add(wings);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 9, 6.5), accentMat);
      tail.position.set(0, 9.5, -15);
      group.add(tail);
      if (scale !== 1) group.scale.setScalar(scale);
      return group;
    }

    if (type === 'tram' || type === 'bus') {
      const isTram = type === 'tram';
      const len = isTram ? 28 : 19;
      const bodyMat = new THREE.MeshStandardMaterial({ color: isTram ? 0x0284c7 : 0xf59e0b, roughness: 0.25, metalness: 0.45 });
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.5, len), bodyMat);
      chassis.position.y = 3.1;
      group.add(chassis);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.85, len - 2.2), new THREE.MeshStandardMaterial({ color: 0x091326, roughness: 0.1, metalness: 0.85 }));
      glass.position.y = 3.7;
      group.add(glass);
      addWheels(len, 4.6, 0.95);
      if (scale !== 1) group.scale.setScalar(scale);
      return group;
    }

    const isEmergency = type === 'police' || type === 'ambulance';
    const width = type === 'ambulance' ? 4.3 : 3.7;
    const height = type === 'ambulance' ? 3.7 : 2.15;
    const length = type === 'ambulance' ? 9.8 : 8.0;
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.18, metalness: 0.72 });
    group.userData.bodyMat = bodyMat;
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.62, length), bodyMat);
    lowerBody.position.y = height * 0.48 + 0.4;
    lowerBody.castShadow = true;
    group.add(lowerBody);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85, height * 0.52, length * 0.54), new THREE.MeshStandardMaterial({ color: type === 'police' ? 0xf8fafc : colorHex, roughness: 0.15, metalness: 0.65 }));
    cabin.position.set(0, height * 0.98 + 0.4, -0.35);
    cabin.castShadow = true;
    group.add(cabin);
    if (!isEmergency) group.userData.cabinMat = cabin.material;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, height * 0.34, length * 0.56), new THREE.MeshStandardMaterial({ color: 0x070d19, roughness: 0.08, metalness: 0.95 }));
    visor.position.set(0, height * 0.96 + 0.4, -0.35);
    group.add(visor);
    const spoiler = new THREE.Group();
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.95, 0.18, 0.85), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.2 }));
    wing.position.set(0, height * 1.15 + 0.6, -length * 0.45);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.4), wing.material);
    strutL.position.set(-width * 0.3, height * 0.9 + 0.5, -length * 0.45);
    const strutR = strutL.clone();
    strutR.position.x = width * 0.3;
    spoiler.add(wing, strutL, strutR);
    spoiler.visible = false;
    group.add(spoiler);
    group.userData.spoiler = spoiler;
    const neonGlow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.15, length * 1.05), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
    neonGlow.rotation.x = -Math.PI / 2;
    neonGlow.position.y = 0.22;
    neonGlow.visible = false;
    group.add(neonGlow);
    group.userData.neonGlow = neonGlow;
    if (type === 'police') {
      const doorMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.6 });
      const leftDoorPivot = new THREE.Group();
      leftDoorPivot.position.set(-width * 0.51, height * 0.5 + 0.4, 1.4);
      const leftDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, height * 0.55, 2.8), doorMat);
      leftDoorMesh.position.z = -1.4;
      leftDoorPivot.add(leftDoorMesh);
      const rightDoorPivot = new THREE.Group();
      rightDoorPivot.position.set(width * 0.51, height * 0.5 + 0.4, 1.4);
      const rightDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, height * 0.55, 2.8), doorMat);
      rightDoorMesh.position.z = -1.4;
      rightDoorPivot.add(rightDoorMesh);
      group.add(leftDoorPivot, rightDoorPivot);
      group.userData.leftDoor = leftDoorPivot;
      group.userData.rightDoor = rightDoorPivot;
    }
    const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.25), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    hl1.position.set(-width * 0.33, height * 0.48 + 0.4, length / 2 + 0.05);
    const hl2 = hl1.clone();
    hl2.position.x = width * 0.33;
    const tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.25), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
    tl1.position.set(-width * 0.33, height * 0.48 + 0.4, -length / 2 - 0.05);
    const tl2 = tl1.clone();
    tl2.position.x = width * 0.33;
    group.add(hl1, hl2, tl1, tl2);
    group.userData.tailLights = [tl1, tl2];
    if (isEmergency) {
      const redBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 0.5, 0.75), new THREE.MeshBasicMaterial({ color: 0xff1111 }));
      redBar.position.set(-width * 0.2, height * 1.28 + 0.4, -0.2);
      const blueBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 0.5, 0.75), new THREE.MeshBasicMaterial({ color: 0x2288ff }));
      blueBar.position.set(width * 0.2, height * 1.28 + 0.4, -0.2);
      group.add(redBar, blueBar);
      group.userData.sirenRed = redBar;
      group.userData.sirenBlue = blueBar;
    }
    addWheels(length, width, 0.82);
    if (scale !== 1) group.scale.setScalar(scale);
    return group;
  },

  createHumanMesh(options = {}) {
    const isPlayer = !!options.isPlayer;
    const isCop = !!options.isCop;
    const jacketHex = options.jacketHex || (isCop ? 0x1e3a8a : isPlayer ? 0x0f172a : 0x38bdf8);
    const accentHex = options.accentHex || (isCop ? 0xfacc15 : isPlayer ? 0xff2a85 : 0xfbbf24);
    const pantsHex = options.pantsHex || (isCop ? 0x172554 : isPlayer ? 0x111827 : 0x1e293b);
    const skinHex = options.skinHex || 0xf1c27d;
    const hairHex = options.hairHex || 0x1c1917;
    const root = new THREE.Group();
    const materials = [];
    const makeMat = (params) => {
      const m = new THREE.MeshStandardMaterial(params);
      materials.push(m);
      return m;
    };
    const skinMat = makeMat({ color: skinHex, roughness: 0.42, metalness: 0.05 });
    const jacketMat = makeMat({ color: jacketHex, roughness: 0.32, metalness: 0.28 });
    const accentMat = makeMat({ color: accentHex, roughness: 0.25, metalness: 0.55 });
    const pantsMat = makeMat({ color: pantsHex, roughness: 0.65, metalness: 0.1 });
    const shoeMat = makeMat({ color: isCop ? 0x090d16 : 0xf8fafc, roughness: 0.3, metalness: 0.2 });
    const soleMat = makeMat({ color: accentHex, roughness: 0.4 });
    const hairMat = makeMat({ color: hairHex, roughness: 0.6 });
    const shadeMat = makeMat({ color: 0x050811, roughness: 0.08, metalness: 0.95 });
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.45, 0.68), pantsMat);
    pelvis.position.y = 1.75;
    pelvis.castShadow = true;
    root.add(pelvis);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 0.72), makeMat({ color: 0x090d16 }));
    belt.position.y = 1.98;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.76), accentMat);
    buckle.position.y = 1.98;
    root.add(belt, buckle);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.55, 0.76), jacketMat);
    torso.position.y = 2.75;
    torso.castShadow = true;
    root.add(torso);
    const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(isCop ? 0.28 : 0.52, 1.48, 0.8), accentMat);
    chestPanel.position.set(isCop ? 0.32 : 0, 2.75, 0);
    root.add(chestPanel);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.28, 12), jacketMat);
    collar.position.y = 3.55;
    root.add(collar);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.32, 10), skinMat);
    neck.position.y = 3.68;
    root.add(neck);
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 4.18, 0);
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.92, 0.86), skinMat);
    cranium.castShadow = true;
    headGroup.add(cranium);
    if (isCop) {
      const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.46, 0.26, 14), jacketMat);
      capCrown.position.set(0, 0.52, 0);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.42), shadeMat);
      visor.position.set(0, 0.4, 0.48);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.08), accentMat);
      badge.position.set(0, 0.52, 0.48);
      headGroup.add(capCrown, visor, badge);
    } else {
      const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.32, 0.92), hairMat);
      hairTop.position.set(0, 0.42, -0.02);
      const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.58, 0.24), hairMat);
      hairBack.position.set(0, 0.14, -0.36);
      headGroup.add(hairTop, hairBack);
    }
    if (isPlayer || isCop || Math.random() > 0.55) {
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 0.14), shadeMat);
      shades.position.set(0, 0.08, 0.44);
      const frameRim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.15), accentMat);
      frameRim.position.set(0, 0.2, 0.44);
      headGroup.add(shades, frameRim);
    } else {
      const eyeWhite = makeMat({ color: 0xffffff });
      const pupilMat = makeMat({ color: 0x0f172a });
      [-0.2, 0.2].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.06), eyeWhite);
        eye.position.set(ex, 0.08, 0.43);
        const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.07), pupilMat);
        pupil.position.set(ex, 0.08, 0.44);
        headGroup.add(eye, pupil);
      });
    }
    if (isPlayer) {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 18), makeMat({ color: 0xfacc15, metalness: 0.95, roughness: 0.15 }));
      chain.rotation.x = Math.PI / 2.3;
      chain.position.set(0, 3.45, 0.16);
      root.add(chain);
    }
    root.add(headGroup);
    const buildArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.88, 3.38, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), jacketMat);
      pivot.add(shoulder);
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.4), jacketMat);
      upperArm.position.y = -0.36;
      upperArm.castShadow = true;
      pivot.add(upperArm);
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.34), skinMat);
      forearm.position.y = -1.02;
      forearm.castShadow = true;
      pivot.add(forearm);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.37), accentMat);
      cuff.position.y = -1.32;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.36), skinMat);
      fist.position.y = -1.5;
      pivot.add(cuff, fist);
      if (side === 1) {
        const gunMesh = new THREE.Group();
        const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.95), makeMat({ color: 0x0f172a, metalness: 0.9, roughness: 0.2 }));
        barrel.position.set(0, -1.5, 0.35);
        gunMesh.add(barrel);
        gunMesh.visible = !!isCop;
        pivot.add(gunMesh);
        pivot.userData.gunMesh = gunMesh;
      }
      root.add(pivot);
      return pivot;
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    const buildLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.34, 1.62, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.5), pantsMat);
      thigh.position.y = -0.4;
      thigh.castShadow = true;
      pivot.add(thigh);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.78, 0.44), pantsMat);
      shin.position.y = -1.16;
      shin.castShadow = true;
      pivot.add(shin);
      const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.74), shoeMat);
      sneaker.position.set(0, -1.52, 0.12);
      sneaker.castShadow = true;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.76), soleMat);
      sole.position.set(0, -1.62, 0.12);
      pivot.add(sneaker, sole);
      root.add(pivot);
      return pivot;
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    root.userData.rig = { headGroup, leftArm, rightArm, leftLeg, rightLeg };
    root.userData.materials = materials;
    return root;
  }
};
