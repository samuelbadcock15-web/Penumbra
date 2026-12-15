window.GTA7 = window.GTA7 || {};

GTA7.Models = {
  // Procedural Asphalt + Roughness + Bump Map for glossy street reflections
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

    // Fine aggregate grain + slick puddles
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

    // Smooth glossy wet patches
    for (let p = 0; p < 12; p++) {
      const px = Math.random() * 512;
      const py = Math.random() * 512;
      const rad = 28 + Math.random() * 55;
      const grad = rCtx.createRadialGradient(px, py, 4, px, py, rad);
      grad.addColorStop(0, 'rgba(20,20,20,0.85)');
      grad.addColorStop(1, 'rgba(130,130,130,0)');
      rCtx.fillStyle = grad;
      rCtx.beginPath();
      rCtx.arc(px, py, rad, 0, Math.PI * 2);
      rCtx.fill();
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(16, 16);

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(16, 16);

    return { map, roughnessMap };
  },

  // Procedural Terrain / Turf Texture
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

  // Detailed Facade Texture with warm & neon interior rooms
  createWindowTexture(baseHex, litHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle structural column bands
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 4, 512);
    }

    for (let y = 12; y < 498; y += 22) {
      for (let x = 10; x < 244; x += 24) {
        const lit = Math.random() > 0.32;
        ctx.fillStyle = lit ? (Math.random() > 0.85 ? '#38bdf8' : litHex) : '#090e1a';
        ctx.fillRect(x, y, 14, 13);

        // Window glass sheen
        if (lit) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(x, y, 14, 3);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  },

  // Gradient Sky Dome
  createSkyDome() {
    const geo = new THREE.SphereGeometry(1350, 32, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x1e1b4b,
      side: THREE.BackSide,
      fog: false
    });
    const dome = new THREE.Mesh(geo, mat);
    return dome;
  },

  // Street Lamp with glowing bulb & emissive post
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

  createBuildingMesh(w, h, d, colorHex, isSkyscraper) {
    const group = new THREE.Group();
    const tex = isSkyscraper
      ? this.createWindowTexture(colorHex, '#fef08a')
      : this.createWindowTexture(colorHex, '#fde68a');

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.28,
      metalness: 0.55
    });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Architectural ledge cap
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, 1.4, d + 1.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 })
    );
    cap.position.y = h;
    group.add(cap);

    // Neon skyline accent strips
    if (isSkyscraper) {
      const neonHex = Math.random() > 0.5 ? 0xff2a85 : 0x38bdf8;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 1.5, 1.1, d + 1.5),
        new THREE.MeshBasicMaterial({ color: neonHex })
      );
      trim.position.y = h - 2.2;
      group.add(trim);

      // Rooftop beacon / spire
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.9, 14, 8),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 })
      );
      spire.position.y = h + 7;
      group.add(spire);
    }

    return group;
  },

  createVehicleMesh(type, colorHex) {
    const group = new THREE.Group();

    const addWheels = (len, wid, radius = 0.85) => {
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.75, metalness: 0.2 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
      const offsets = [
        [-wid * 0.48, radius, len * 0.3],
        [wid * 0.48, radius, len * 0.3],
        [-wid * 0.48, radius, -len * 0.3],
        [wid * 0.48, radius, -len * 0.3]
      ];
      offsets.forEach(([wx, wy, wz]) => {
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

    if (type === 'plane') {
      const fuselageMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.65 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.5 });
      const engineMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.2, 38), fuselageMat);
      body.position.y = 5.2;
      body.castShadow = true;
      group.add(body);

      const wings = new THREE.Mesh(new THREE.BoxGeometry(42, 0.85, 8.5), accentMat);
      wings.position.set(0, 4.9, 2);
      wings.castShadow = true;
      group.add(wings);

      // Twin turbofan nacelles under wings
      [-11, 11].forEach((ex) => {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 6.5, 16), engineMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(ex, 3.2, 3.5);
        group.add(pod);
      });

      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 9, 6.5), accentMat);
      tail.position.set(0, 9.5, -15);
      tail.castShadow = true;
      group.add(tail);

      const cockpit = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 2.4, 5.5),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 })
      );
      cockpit.position.set(0, 6.3, 16.5);
      group.add(cockpit);

      return group;
    }

    if (type === 'tram' || type === 'bus') {
      const isTram = type === 'tram';
      const len = isTram ? 28 : 19;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: isTram ? 0x0284c7 : 0xf59e0b,
        roughness: 0.25,
        metalness: 0.45
      });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.5, len), bodyMat);
      chassis.position.y = 3.1;
      chassis.castShadow = true;
      group.add(chassis);

      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(4.95, 1.85, len - 2.2),
        new THREE.MeshStandardMaterial({ color: 0x091326, roughness: 0.1, metalness: 0.85 })
      );
      glass.position.y = 3.7;
      group.add(glass);

      if (isTram) {
        const panto = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 1.5, 4.2),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 })
        );
        panto.position.y = 6.0;
        group.add(panto);
      }

      addWheels(len, 4.6, 0.95);
      return group;
    }

    // Sports Sedan / Police / Ambulance with clearcoat-like metallic finish
    const isEmergency = type === 'police' || type === 'ambulance';
    const width = type === 'ambulance' ? 4.3 : 3.7;
    const height = type === 'ambulance' ? 3.7 : 2.15;
    const length = type === 'ambulance' ? 9.8 : 8.0;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.18,
      metalness: 0.72
    });

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.62, length), bodyMat);
    lowerBody.position.y = height * 0.48 + 0.4;
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.85, height * 0.52, length * 0.54),
      new THREE.MeshStandardMaterial({
        color: type === 'police' ? 0xf8fafc : colorHex,
        roughness: 0.15,
        metalness: 0.65
      })
    );
    cabin.position.set(0, height * 0.98 + 0.4, -0.35);
    cabin.castShadow = true;
    group.add(cabin);

    // Tinted glass strip
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.88, height * 0.34, length * 0.56),
      new THREE.MeshStandardMaterial({ color: 0x070d19, roughness: 0.08, metalness: 0.95 })
    );
    visor.position.set(0, height * 0.96 + 0.4, -0.35);
    group.add(visor);

    // Bright Headlights + Red Taillights
    const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.25), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    hl1.position.set(-width * 0.33, height * 0.48 + 0.4, length / 2 + 0.05);
    const hl2 = hl1.clone();
    hl2.position.x = width * 0.33;

    const tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.25), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
    tl1.position.set(-width * 0.33, height * 0.48 + 0.4, -length / 2 - 0.05);
    const tl2 = tl1.clone();
    tl2.position.x = width * 0.33;

    group.add(hl1, hl2, tl1, tl2);

    if (isEmergency) {
      const redBar = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.38, 0.5, 0.75),
        new THREE.MeshBasicMaterial({ color: 0xff1111 })
      );
      redBar.position.set(-width * 0.2, height * 1.28 + 0.4, -0.2);

      const blueBar = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.38, 0.5, 0.75),
        new THREE.MeshBasicMaterial({ color: 0x2288ff })
      );
      blueBar.position.set(width * 0.2, height * 1.28 + 0.4, -0.2);

      group.add(redBar, blueBar);
      group.userData.sirenRed = redBar;
      group.userData.sirenBlue = blueBar;
    }

    addWheels(length, width, 0.82);
    return group;
  },

  createHumanMesh(shirtHex) {
    const group = new THREE.Group();

    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.6, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
    );
    legs.position.y = 0.8;
    legs.castShadow = true;
    group.add(legs);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 1.75, 0.9),
      new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.45 })
    );
    torso.position.y = 2.45;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.9, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.5 })
    );
    head.position.y = 3.8;
    head.castShadow = true;
    group.add(head);

    return group;
  }
};
