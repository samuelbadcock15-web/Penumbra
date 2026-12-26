window.GTA7 = window.GTA7 || {};

(function () {
  const CFG = {
    prisonExitHeli: { x: 140, y: 0, z: 220, radius: 18 },
    rearBarBendAngle: 1.15,
    ramSpeedThreshold: 0.04,
    parachuteMinAlt: 24,
    roofHatchRadius: 14
  };

  const PatchState = {
    doubleCrossed: false,
    barsBent: false,
    danteHeliSpawned: false,
    danteHeliGroup: null,
    barMeshes: [],
    chuteActive: false,
    chuteMesh: null,
    enteredFromRoof: false
  };

  function bendRearCellBars(scene) {
    if (PatchState.barsBent || !scene) return;
    const targets = [];

    scene.traverse((obj) => {
      const n = (obj.name || '').toLowerCase();
      if (n.includes('cell') && n.includes('bar') || n.includes('rear') && n.includes('gate')) {
        targets.push(obj);
      }
    });

    if (Array.isArray(GTA7.State && GTA7.State.prisonBars)) {
      for (const b of GTA7.State.prisonBars) {
        if (b && b.mesh) targets.push(b.mesh);
        else if (b) targets.push(b);
      }
    }

    for (const mesh of targets) {
      mesh.userData = mesh.userData || {};
      mesh.userData.noCollide = true;
      mesh.rotation.z = (mesh.rotation.z || 0) + CFG.rearBarBendAngle;
      mesh.position.x += 1.4;
      PatchState.barMeshes.push(mesh);
    }

    PatchState.barsBent = true;
  }

  function ensureDanteOutsideHeli(scene) {
    if (PatchState.danteHeliSpawned || !scene || !window.THREE) return;
    const g = new THREE.Group();
    g.name = 'dantePrisonPerimeterHeli';
    g.position.set(CFG.prisonExitHeli.x, CFG.prisonExitHeli.y, CFG.prisonExitHeli.z);

    const pad = new THREE.Mesh(
      new THREE.RingGeometry(8, 10.5, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.25;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.5, 9.6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.3 })
    );
    body.position.y = 2.4;

    const rotor = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.22, 0.6),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    rotor.position.y = 4.1;

    g.add(pad, body, rotor);
    g.userData.rotor = rotor;
    scene.add(g);

    PatchState.danteHeliGroup = g;
    PatchState.danteHeliSpawned = true;
  }

  function ensureParachuteMesh(scene) {
    if (PatchState.chuteMesh || !scene || !window.THREE) return;
    const chute = new THREE.Mesh(
      new THREE.ConeGeometry(4.5, 3.2, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    chute.rotation.x = Math.PI;
    chute.visible = false;
    scene.add(chute);
    PatchState.chuteMesh = chute;
  }

  function killUnitOnRam(u) {
    if (!u || u.state === 'dead') return;
    u.hp = 0;
    u.state = 'dead';
    u.ragdoll = true;
    if (u.mesh) {
      u.mesh.rotation.x = Math.PI / 2;
      u.mesh.position.y = Math.max(0.15, (u.mesh.position.y || 0) - 0.6);
    }
  }

  function processVehicleRamming(S, p) {
    const veh = p && p.inVehicle;
    if (!veh) return;

    const speed = Math.hypot(veh.vx || 0, veh.vz || 0, veh.speed || 0);
    if (speed <= CFG.ramSpeedThreshold) return;

    const hitRadius = (veh.radius || 2.8) + 2.4;
    const pools = [
      S.pedestrians,
      S.cops,
      S.prisonGuards,
      S.guards,
      S.k9Dogs,
      S.dogs,
      S.units
    ];

    for (const list of pools) {
      if (!Array.isArray(list)) continue;
      for (const u of list) {
        if (!u || u.state === 'dead') continue;
        const ux = u.x ?? (u.mesh && u.mesh.position.x);
        const uz = u.z ?? (u.mesh && u.mesh.position.z);
        if (typeof ux !== 'number' || typeof uz !== 'number') continue;
        if (Math.hypot(veh.x - ux, veh.z - uz) <= hitRadius) {
          killUnitOnRam(u);
          if (PatchState.doubleCrossed && !PatchState.barsBent && S.scene) {
            bendRearCellBars(S.scene);
          }
        }
      }
    }
  }

  function updateParachuteAndRoofEntry(S, p, finale) {
    if (!finale || !finale.state) return;
    const fState = finale.state;
    const groundY = typeof GTA7.getSurfaceHeightAt === 'function'
      ? GTA7.getSurfaceHeightAt(p.x || 0, p.z || 0, 0)
      : 0;

    // Disable lift usage on the final building
    fState.playerOnLift = false;
    fState.liftState = 'disabled';

    // Parachute descent when airborne above the building/ground
    const altitude = (p.y || 0) - groundY;
    if (!p.inVehicle && altitude > CFG.parachuteMinAlt && (p.vy || 0) < -2) {
      PatchState.chuteActive = true;
      p.vy = Math.max(p.vy, -6.5); // controlled glide
    } else if (altitude <= 3) {
      PatchState.chuteActive = false;
    }

    if (PatchState.chuteMesh) {
      PatchState.chuteMesh.visible = PatchState.chuteActive;
      if (PatchState.chuteActive) {
        PatchState.chuteMesh.position.set(p.x || 0, (p.y || 0) + 5.2, p.z || 0);
      }
    }

    // Roof hatch / drop-shaft straight into interior atrium (70m)
    const distToTower = Math.hypot((p.x || 0) - fState.extractX, (p.z || 0) - fState.extractZ);
    const onRoof = (p.y || 0) >= 132 && distToTower <= CFG.roofHatchRadius;
    const promptEl = document.getElementById('prompt-banner');

    if (onRoof && !PatchState.enteredFromRoof && promptEl && !p.activeModal) {
      promptEl.textContent = 'Press [E]: Drop Through Roof Hatch Into Atrium';
      promptEl.classList.remove('hidden');
    }
  }

  function tickPatch() {
    const S = GTA7.State;
    const p = S && S.player;
    if (!S || !p) return;

    if (S.scene) {
      ensureDanteOutsideHeli(S.scene);
      ensureParachuteMesh(S.scene);
      if (PatchState.danteHeliGroup && PatchState.danteHeliGroup.userData.rotor) {
        PatchState.danteHeliGroup.userData.rotor.rotation.y += 0.55;
      }
    }

    // Detect double-cross transition without disabling combat/ramming
    if (
      S.doubleCrossed ||
      S.betrayed ||
      S.prisonEscapeActive ||
      (GTA7.StarlightFinale && GTA7.StarlightFinale.state && GTA7.StarlightFinale.state.active)
    ) {
      PatchState.doubleCrossed = true;
      if (S.scene && !PatchState.barsBent) bendRearCellBars(S.scene);
    }

    processVehicleRamming(S, p);
    updateParachuteAndRoofEntry(S, p, GTA7.StarlightFinale);
  }

  // Wrap interact: remove lift boarding, keep roof hatch drop-in
  if (typeof GTA7.handleInteract === 'function' && !GTA7._escapePatchInteractWrapped) {
    GTA7._escapePatchInteractWrapped = true;
    const prevInteract = GTA7.handleInteract;
    GTA7.handleInteract = function () {
      const S = GTA7.State;
      const p = S && S.player;
      const finale = GTA7.StarlightFinale;
      if (p && finale && finale.state) {
        const fState = finale.state;
        const distToTower = Math.hypot((p.x || 0) - fState.extractX, (p.z || 0) - fState.extractZ);
        if ((p.y || 0) >= 132 && distToTower <= CFG.roofHatchRadius) {
          p.y = 71;
          p.vy = 0;
          if (p.mesh) p.mesh.position.y = p.y;
          PatchState.enteredFromRoof = true;
          fState.phase = fState.victorDefeated ? 'rescue_maya' : 'victor_boss';
          return;
        }
      }
      return prevInteract.apply(this, arguments);
    };
  }

  // Hook into existing update loop
  if (typeof GTA7.updateStreetLife === 'function' && !GTA7._escapePatchLifeWrapped) {
    GTA7._escapePatchLifeWrapped = true;
    const prevLife = GTA7.updateStreetLife;
    GTA7.updateStreetLife = function () {
      const res = prevLife.apply(this, arguments);
      tickPatch();
      return res;
    };
  }

  GTA7.PrisonEscapePatch = {
    state: PatchState,
    bendRearCellBars,
    tick: tickPatch
  };
})();
