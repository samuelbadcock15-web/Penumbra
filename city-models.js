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
      const chain = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.045, 8, 18),
        makeMat({ color: 0xfacc15, metalness: 0.95, roughness: 0.15 })
      );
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
        const barrel = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.24, 0.95),
          makeMat({ color: 0x0f172a, metalness: 0.9, roughness: 0.2 })
        );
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
