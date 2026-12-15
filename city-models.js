window.GTA7 = window.GTA7 || {};

GTA7.Models = {
  createWindowTexture(baseHex, litHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 256);

    for (let y = 10; y < 246; y += 18) {
      for (let x = 10; x < 118; x += 18) {
        ctx.fillStyle = Math.random() > 0.35 ? litHex : '#0f172a';
        ctx.fillRect(x, y, 10, 12);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  },

  createBuildingMesh(w, h, d, colorHex, isSkyscraper) {
    const group = new THREE.Group();
    const tex = isSkyscraper
      ? this.createWindowTexture(colorHex, '#fef08a')
      : this.createWindowTexture(colorHex, '#38bdf8');

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.35,
      metalness: 0.4
    });

    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Neon rooftop trim for GTA 6/7 Vice-Neo aesthetic
    if (isSkyscraper) {
      const trimGeo = new THREE.BoxGeometry(w + 0.6, 1.2, d + 0.6);
      const trimMat = new THREE.MeshBasicMaterial({ color: Math.random() > 0.5 ? 0xff2a85 : 0x38bdf8 });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = h - 1;
      group.add(trim);
    }

    return group;
  },

  createVehicleMesh(type, colorHex) {
    const group = new THREE.Group();

    if (type === 'plane') {
      // 3D Commercial Jumbo Jet
      const fuselageMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.5 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(7, 6, 36), fuselageMat);
      body.position.y = 4.5;
      body.castShadow = true;
      group.add(body);

      const wings = new THREE.Mesh(new THREE.BoxGeometry(38, 0.8, 8), accentMat);
      wings.position.set(0, 4.2, 2);
      wings.castShadow = true;
      group.add(wings);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8, 6), accentMat);
      tail.position.set(0, 8.5, -14);
      group.add(tail);

      const cockpit = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 2.5, 5),
        new THREE.MeshBasicMaterial({ color: 0x0f172a })
      );
      cockpit.position.set(0, 5.5, 16);
      group.add(cockpit);

      return group;
    }

    if (type === 'tram' || type === 'bus') {
      const isTram = type === 'tram';
      const len = isTram ? 26 : 18;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: isTram ? 0x0284c7 : 0xf59e0b,
        roughness: 0.3,
        metalness: 0.3
      });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.4, len), bodyMat);
      chassis.position.y = 2.6;
      chassis.castShadow = true;
      group.add(chassis);

      // Panoramic tinted windows
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 1.8, len - 2),
        new THREE.MeshBasicMaterial({ color: 0x0f172a })
      );
      glass.position.y = 3.2;
      group.add(glass);

      // Tram Pantograph roof connector
      if (isTram) {
        const panto = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 1.4, 4),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
        );
        panto.position.y = 5.4;
        group.add(panto);
      }

      return group;
    }

    // Standard Car / Police / Ambulance
    const isEmergency = type === 'police' || type === 'ambulance';
    const width = type === 'ambulance' ? 4.2 : 3.6;
    const height = type === 'ambulance' ? 3.6 : 2.1;
    const length = type === 'ambulance' ? 9.5 : 7.8;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.25,
      metalness: 0.55
    });

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.65, length), bodyMat);
    lowerBody.position.y = height * 0.45;
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.86, height * 0.55, length * 0.55),
      new THREE.MeshStandardMaterial({ color: type === 'police' ? 0xffffff : colorHex, roughness: 0.2 })
    );
    cabin.position.set(0, height * 0.95, -0.3);
    cabin.castShadow = true;
    group.add(cabin);

    // Headlights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.2), headMat);
    hl1.position.set(-width * 0.32, height * 0.45, length / 2 + 0.05);
    const hl2 = hl1.clone();
    hl2.position.x = width * 0.32;
    group.add(hl1, hl2);

    // Emergency Siren Lightbar
    if (isEmergency) {
      const redBar = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.38, 0.45, 0.7),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      redBar.position.set(-width * 0.2, height * 1.28, -0.2);

      const blueBar = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.38, 0.45, 0.7),
        new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
      );
      blueBar.position.set(width * 0.2, height * 1.28, -0.2);

      group.add(redBar, blueBar);
      group.userData.sirenRed = redBar;
      group.userData.sirenBlue = blueBar;
    }

    return group;
  },

  createHumanMesh(shirtHex) {
    const group = new THREE.Group();

    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.6, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    legs.position.y = 0.8;
    group.add(legs);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.7, 0.9),
      new THREE.MeshStandardMaterial({ color: shirtHex })
    );
    torso.position.y = 2.4;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.9, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xfdba74 })
    );
    head.position.y = 3.75;
    group.add(head);

    return group;
  }
};
