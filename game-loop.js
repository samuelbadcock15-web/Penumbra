/* ==========================================================================
   game-loop.js — Mobile/PC Input, Camera Look, Update & Render Loop
   ========================================================================== */

const input = {
  forward: false,
  backward: false,
  turnLeft: false,
  turnRight: false
};

let camYawOffset = 0;
let camPitch = 0.24;

function bindHold(id, key) {
  const el = document.getElementById(id);
  if (!el) return;

  const on = (e) => {
    e.preventDefault();
    input[key] = true;
    el.classList.add('pressed');
  };

  const off = (e) => {
    e.preventDefault();
    input[key] = false;
    el.classList.remove('pressed');
  };

  el.addEventListener('touchstart', on, { passive: false });
  el.addEventListener('touchend', off, { passive: false });
  el.addEventListener('touchcancel', off, { passive: false });
  el.addEventListener('mousedown', on);
  window.addEventListener('mouseup', off);
}

bindHold('btnUp', 'forward');
bindHold('btnDown', 'backward');
bindHold('btnLeft', 'turnLeft');
bindHold('btnRight', 'turnRight');

window.addEventListener('keydown', (e) => {
  const modalOpen = Boolean(document.getElementById('modalBackdrop')?.classList.contains('open'));
  const rpgOpen = Boolean(
    document.getElementById('rpgDialogueBackdrop')?.classList.contains('open') ||
    document.getElementById('rpgDialogueBox')?.classList.contains('visible')
  );

  if (modalOpen) return;
  if (rpgOpen) {
    if (e.key === 'Escape' && typeof closeRpgDialogue === 'function') {
      closeRpgDialogue();
    }
    return;
  }

  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.forward = true;
  if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.backward = true;
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.turnLeft = true;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.turnRight = true;
  if ((e.key === 'e' || e.key === 'E' || e.key === 'Enter') && typeof triggerNearestInteraction === 'function') {
    triggerNearestInteraction();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.forward = false;
  if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.backward = false;
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.turnLeft = false;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.turnRight = false;
});

/* ==========================================================================
   MOBILE RIGHT LOOK PAD & CANVAS DRAG / TAP
   ========================================================================== */
const lookPad = document.getElementById('lookPad');
const lookKnob = document.getElementById('lookKnob');
let lookTouchId = null;
let lastLookX = 0;
let lastLookY = 0;

if (lookPad) {
  lookPad.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lastLookX = t.clientX;
    lastLookY = t.clientY;
  }, { passive: false });

  lookPad.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        camYawOffset -= (t.clientX - lastLookX) * 0.008;
        camPitch = Math.max(0.05, Math.min(0.75, camPitch + (t.clientY - lastLookY) * 0.006));
        lastLookX = t.clientX;
        lastLookY = t.clientY;

        if (lookKnob) {
          const rect = lookPad.getBoundingClientRect();
          const rx = Math.max(-22, Math.min(22, t.clientX - (rect.left + rect.width / 2)));
          const ry = Math.max(-22, Math.min(22, t.clientY - (rect.top + rect.height / 2)));
          lookKnob.style.transform = `translate(${rx}px, ${ry}px)`;
        }
      }
    }
  }, { passive: false });

  const endLook = () => {
    lookTouchId = null;
    if (lookKnob) lookKnob.style.transform = 'translate(0, 0)';
  };
  lookPad.addEventListener('touchend', endLook);
  lookPad.addEventListener('touchcancel', endLook);
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let dragging = false;
let dragDist = 0;
let pmX = 0;
let pmY = 0;

canvas.addEventListener('mousedown', (e) => {
  dragging = true;
  dragDist = 0;
  pmX = e.clientX;
  pmY = e.clientY;
});

window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - pmX;
  const dy = e.clientY - pmY;
  dragDist += Math.hypot(dx, dy);
  pmX = e.clientX;
  pmY = e.clientY;
  camYawOffset -= dx * 0.0065;
  camPitch = Math.max(0.05, Math.min(0.75, camPitch + dy * 0.005));
});

window.addEventListener('mouseup', (e) => {
  if (dragging && dragDist < 8 && typeof tapSelect3D === 'function') {
    tapSelect3D(e.clientX, e.clientY);
  }
  dragging = false;
});

let tapStart = { x: 0, y: 0 };
canvas.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  tapStart = { x: t.clientX, y: t.clientY };
}, { passive: true });

canvas.addEventListener('touchend', (e) => {
  const t = e.changedTouches[0];
  if (Math.hypot(t.clientX - tapStart.x, t.clientY - tapStart.y) < 14 && typeof tapSelect3D === 'function') {
    tapSelect3D(t.clientX, t.clientY);
  }
}, { passive: true });

/* ==========================================================================
   MAIN THREE.JS ANIMATION LOOP
   ========================================================================== */
const clock = new THREE.Clock();
let walkPhase = 0;

function updatePlayerMovementAndPose(dt) {
  const modalOpen = Boolean(document.getElementById('modalBackdrop')?.classList.contains('open'));
  const dialogueOpen = Boolean(
    document.getElementById('rpgDialogueBackdrop')?.classList.contains('open') ||
    document.getElementById('rpgDialogueBox')?.classList.contains('visible')
  );

  const cameraLockedMode = state.kioskStage === 'lookLeft' || state.kioskStage === 'lookRight';
  const selfieLockedMode =
    state.selfieStage === 'lookLeft' ||
    state.selfieStage === 'lookRight' ||
    state.selfieStage === 'checking';

  let moving = false;

  if (!modalOpen && !dialogueOpen) {
    if (selfieLockedMode) {
      playerRig.phoneHolder.visible = true;
      playerRig.rArmP.rotation.x = THREE.MathUtils.lerp(playerRig.rArmP.rotation.x, 1.85, dt * 10);
      playerRig.rArmP.rotation.z = THREE.MathUtils.lerp(playerRig.rArmP.rotation.z, 0.12, dt * 10);
      playerRig.phoneHolder.position.set(0, -0.66, -0.14);
      playerRig.phoneHolder.rotation.x = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.x, -1.55, dt * 10);
      playerRig.phoneHolder.rotation.y = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.y, 0.25, dt * 10);
      playerRig.phoneHolder.scale.setScalar(THREE.MathUtils.lerp(playerRig.phoneHolder.scale.x, 1.85, dt * 10));

      const targetHeadYaw =
        state.selfieStage === 'lookLeft' ? -0.45 :
        state.selfieStage === 'lookRight' ? 0.45 : 0;
      playerRig.headPivot.rotation.y = THREE.MathUtils.lerp(playerRig.headPivot.rotation.y, targetHeadYaw, dt * 9);

      if (typeof drawHandsetPhoneScreen === 'function') drawHandsetPhoneScreen();
      if (typeof advanceSelfieCapture === 'function') advanceSelfieCapture(dt);
    } else if (!cameraLockedMode) {
      if (state.qrCodeActive) {
        playerRig.phoneHolder.visible = true;
        playerRig.rArmP.rotation.x = THREE.MathUtils.lerp(playerRig.rArmP.rotation.x, 1.55, dt * 10);
        playerRig.rArmP.rotation.z = THREE.MathUtils.lerp(playerRig.rArmP.rotation.z, 0.14, dt * 10);
        playerRig.phoneHolder.position.set(0, -0.64, -0.14);
        playerRig.phoneHolder.rotation.x = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.x, -1.35, dt * 10);
        if (state.qrSpinTimer <= 0) {
          playerRig.phoneHolder.rotation.y = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.y, 0.2, dt * 10);
        }
        playerRig.phoneHolder.scale.setScalar(THREE.MathUtils.lerp(playerRig.phoneHolder.scale.x, 1.45, dt * 10));
      } else {
        playerRig.phoneHolder.visible = true;
        playerRig.rArmP.rotation.x = THREE.MathUtils.lerp(playerRig.rArmP.rotation.x, 0.55, dt * 10);
        playerRig.rArmP.rotation.z = THREE.MathUtils.lerp(playerRig.rArmP.rotation.z, 0, dt * 10);
        playerRig.phoneHolder.position.set(0, -0.68, -0.1);
        playerRig.phoneHolder.rotation.x = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.x, -0.5, dt * 10);
        playerRig.phoneHolder.rotation.y = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.y, 0, dt * 10);
        playerRig.phoneHolder.scale.setScalar(THREE.MathUtils.lerp(playerRig.phoneHolder.scale.x, 1.0, dt * 10));
      }

      playerRig.headPivot.rotation.y = THREE.MathUtils.lerp(playerRig.headPivot.rotation.y, 0, dt * 10);

      const turnSpeed = 2.35;
      if (input.turnLeft) player.rotation.y += turnSpeed * dt;
      if (input.turnRight) player.rotation.y -= turnSpeed * dt;

      const moveDir = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      if (moveDir !== 0 && (state.hatGlassesLockoutTimer || 0) <= 0) {
        moving = true;
        if (state.seatedAtSlot) {
          state.seatedAtSlot = null;
          player.position.y = 0;
        }

        const speed = 6.2;
        const totalYaw = player.rotation.y + camYawOffset;
        const fwdX = -Math.sin(totalYaw);
        const fwdZ = -Math.cos(totalYaw);

        let nx = player.position.x + fwdX * moveDir * speed * dt;
        let nz = player.position.z + fwdZ * moveDir * speed * dt;

        nx = Math.max(-26.5, Math.min(26.5, nx));
        nz = Math.max(-27.0, Math.min(31.2, nz));

        const hittingNorthWall = (nz < 0.7 && nz > -0.7) && Math.abs(nx) > 2.55;
        const hittingSouthFront = (nz > 19.8 && nz < 21.2) && !(
          Math.abs(nx - (-21)) < 1.5 ||
          Math.abs(nx - (-7)) < 1.5 ||
          Math.abs(nx - 7) < 1.5 ||
          Math.abs(nx - 21) < 1.5
        );
        const hittingSouthDividers = (nz >= 20.5) && (
          Math.abs(nx - (-14)) < 0.65 ||
          Math.abs(nx - 0) < 0.65 ||
          Math.abs(nx - 14) < 0.65
        );
        const hittingDesk = typeof REC_X !== 'undefined' && typeof REC_Z !== 'undefined' &&
          Math.abs(nx - REC_X) < 2.8 && Math.abs(nz - REC_Z) < 1.15;

        if (!hittingNorthWall && !hittingSouthFront && !hittingSouthDividers && !hittingDesk) {
          player.position.x = nx;
          player.position.z = nz;
        }
      }
    }
  }

  if (moving) {
    walkPhase += dt * 11;
    const swing = Math.sin(walkPhase) * 0.58;
    playerRig.lLegP.rotation.x = swing;
    playerRig.rLegP.rotation.x = -swing;
    playerRig.lArmP.rotation.x = -swing * 0.5;
  } else {
    playerRig.lLegP.rotation.x *= 0.82;
    playerRig.rLegP.rotation.x *= 0.82;
    playerRig.lArmP.rotation.x *= 0.82;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if ((state.hatGlassesLockoutTimer || 0) > 0) {
    state.hatGlassesLockoutTimer = Math.max(0, state.hatGlassesLockoutTimer - dt);
  }

  updatePlayerMovementAndPose(dt);

  if (typeof advanceMachineQrScan === 'function') advanceMachineQrScan(dt);
  if (typeof advanceKioskFaceCheck === 'function') advanceKioskFaceCheck(dt);
  if (typeof advanceDeskPcCamera === 'function') advanceDeskPcCamera(dt);
  if (typeof updateStaffNpcDelivery === 'function') updateStaffNpcDelivery(dt);
  if (typeof updateBuddyNpcAndRelock === 'function') updateBuddyNpcAndRelock(dt);
  if (typeof updateWeightedMatSession === 'function') updateWeightedMatSession();
  if (typeof update3DSlotCabinets === 'function') update3DSlotCabinets(dt);
  if (typeof updateCoffeeMachine === 'function') updateCoffeeMachine(dt);

  if (typeof doorLeft !== 'undefined' && typeof doorRight !== 'undefined') {
    const nearDoor = Math.abs(player.position.x) < 3.4 && Math.abs(player.position.z) < 3.6;
    const targetDoor = (state.doorsOpen || nearDoor) ? 1 : 0;
    state.doorProgress += (targetDoor - state.doorProgress) * Math.min(1, dt * 6);
    doorLeft.position.x = -1.45 - state.doorProgress * 2.35;
    doorRight.position.x = 1.45 + state.doorProgress * 2.35;
  }

  const totalYaw = player.rotation.y + camYawOffset;
  const camDist = 5.4;
  const targetCamPos = new THREE.Vector3(
    player.position.x + Math.sin(totalYaw) * camDist,
    2.6 + Math.sin(camPitch) * 2.4,
    player.position.z + Math.cos(totalYaw) * camDist
  );
  camera.position.lerp(targetCamPos, Math.min(1, dt * 10));
  camera.lookAt(player.position.x, 1.65, player.position.z);

  if (typeof updateProximity === 'function') updateProximity();
  if (typeof drawMinimap === 'function') drawMinimap();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

if (typeof updateHud === 'function') updateHud();
animate();
