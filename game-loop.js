/* ==========================================================================
14. MINIMAP RADAR & MAIN ANIMATION LOOP
   ========================================================================== */
const mmCanvas = document.getElementById('minimapCanvas');
const mmCtx = mmCanvas.getContext('2d');

function drawMinimap() {
  mmCtx.clearRect(0, 0, 130, 120);
  mmCtx.fillStyle = '#080e1c';
  mmCtx.fillRect(0, 0, 130, 120);

  const mapX = (wx) => 65 + wx * 1.95;
  const mapZ = (wz) => 56 + wz * 1.58;

  mmCtx.strokeStyle = '#10b981';
  mmCtx.lineWidth = 1.5;
  mmCtx.strokeRect(mapX(-17), mapZ(-30), 34 * 1.95, 30 * 1.58);

  mmCtx.fillStyle = '#1e293b';
  mmCtx.fillRect(0, mapZ(8.5), 130, 8.5 * 1.58);

  mmCtx.fillStyle = '#0284c7';
  mmCtx.fillRect(mapX(-27), mapZ(20.5), 12 * 1.95, 11 * 1.58);
  mmCtx.fillStyle = '#a855f7';
  mmCtx.fillRect(mapX(-13), mapZ(20.5), 12 * 1.95, 11 * 1.58);
  mmCtx.fillStyle = '#ef4444';
  mmCtx.fillRect(mapX(1), mapZ(20.5), 12 * 1.95, 11 * 1.58);
  mmCtx.fillStyle = '#f59e0b';
  mmCtx.fillRect(mapX(15), mapZ(20.5), 12 * 1.95, 11 * 1.58);

  mmCtx.fillStyle = '#f59e0b';
  mmCtx.fillRect(mapX(COFFEE_X) - 2, mapZ(COFFEE_Z) - 2, 4, 4);

  mmCtx.fillStyle = '#fbbf24';
  mmCtx.beginPath();
  mmCtx.arc(mapX(venueStaffNpc.position.x), mapZ(venueStaffNpc.position.z), 3, 0, Math.PI * 2);
  mmCtx.fill();

  if (buddyNpc.visible) {
    mmCtx.fillStyle = '#10b981';
    mmCtx.beginPath();
    mmCtx.arc(mapX(buddyNpc.position.x), mapZ(buddyNpc.position.z), 3.5, 0, Math.PI * 2);
    mmCtx.fill();
  }

  const px = mapX(player.position.x);
  const pz = mapZ(player.position.z);
  mmCtx.fillStyle = state.mode === 'staff' ? '#f59e0b' : '#38bdf8';
  mmCtx.beginPath();
  mmCtx.arc(px, pz, 4, 0, Math.PI * 2);
  mmCtx.fill();
}

const clock = new THREE.Clock();
let walkPhase = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const modalOpen = document.getElementById('modalBackdrop').classList.contains('open');
  const dialogueOpen = document.getElementById('rpgDialogueBackdrop').classList.contains('open');
  const cameraLockedMode = state.kioskStage === 'lookLeft' || state.kioskStage === 'lookRight';
  const selfieLockedMode = state.selfieStage === 'lookLeft' || state.selfieStage === 'lookRight' || state.selfieStage === 'checking';

  let moving = false;

  if (!modalOpen && !dialogueOpen) {
    if (selfieLockedMode) {
      playerRig.rArmP.rotation.x = THREE.MathUtils.lerp(playerRig.rArmP.rotation.x, 2.35, dt * 10);
      playerRig.rArmP.rotation.z = THREE.MathUtils.lerp(playerRig.rArmP.rotation.z, 0.25, dt * 10);
      playerRig.phoneHolder.rotation.x = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.x, -0.35, dt * 10);
      playerRig.phoneHolder.rotation.y = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.y, 0.45, dt * 10);
      playerRig.phoneHolder.scale.setScalar(THREE.MathUtils.lerp(playerRig.phoneHolder.scale.x, 1.9, dt * 10));
      playerRig.headPivot.rotation.y = THREE.MathUtils.lerp(
        playerRig.headPivot.rotation.y,
        state.selfieStage === 'lookLeft' ? -0.38 : (state.selfieStage === 'lookRight' ? 0.38 : 0),
        dt * 8
      );
      drawHandsetPhoneScreen();
      advanceSelfieCapture(dt);
    } else if (cameraLockedMode) {
      advanceKioskFaceCheck(dt);
    } else {
      playerRig.rArmP.rotation.x = THREE.MathUtils.lerp(playerRig.rArmP.rotation.x, 0.55, dt * 10);
      playerRig.rArmP.rotation.z = THREE.MathUtils.lerp(playerRig.rArmP.rotation.z, 0, dt * 10);
      playerRig.phoneHolder.rotation.x = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.x, -0.5, dt * 10);
      playerRig.phoneHolder.rotation.y = THREE.MathUtils.lerp(playerRig.phoneHolder.rotation.y, 0, dt * 10);
      playerRig.phoneHolder.scale.setScalar(THREE.MathUtils.lerp(playerRig.phoneHolder.scale.x, 1.0, dt * 10));
      playerRig.headPivot.rotation.y = THREE.MathUtils.lerp(playerRig.headPivot.rotation.y, 0, dt * 10);

      const turnSpeed = 2.35;
      if (input.turnLeft) player.rotation.y += turnSpeed * dt;
      if (input.turnRight) player.rotation.y -= turnSpeed * dt;

      const moveDir = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      if (moveDir !== 0) {
        moving = true;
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
        const hittingDesk = Math.abs(nx - REC_X) < 2.8 && Math.abs(nz - REC_Z) < 1.15;

        if (!hittingNorthWall && !hittingSouthFront && !hittingSouthDividers && !hittingDesk) {
          player.position.x = nx;
          player.position.z = nz;
        }
      }
    }
  }

  if (state.kioskStage === 'checking' && !cameraLockedMode) {
    advanceKioskFaceCheck(dt);
  }
  advanceDeskPcCamera(dt);
  updateStaffNpcDelivery(dt);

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

  updateBuddyNpcAndRelock(dt);
  update3DSlotCabinets(dt);
  updateCoffeeMachine(dt);

  const nearDoor = Math.abs(player.position.x) < 3.4 && Math.abs(player.position.z) < 3.6;
  const targetDoor = (state.doorsOpen || nearDoor) ? 1 : 0;
  state.doorProgress += (targetDoor - state.doorProgress) * Math.min(1, dt * 6);
  doorLeft.position.x = -1.45 - state.doorProgress * 2.35;
  doorRight.position.x = 1.45 + state.doorProgress * 2.35;

  const totalYaw = player.rotation.y + camYawOffset;
  const camDist = 5.4;
  const targetCamPos = new THREE.Vector3(
    player.position.x + Math.sin(totalYaw) * camDist,
    2.6 + Math.sin(camPitch) * 2.4,
    player.position.z + Math.cos(totalYaw) * camDist
  );
  camera.position.lerp(targetCamPos, Math.min(1, dt * 10));
  camera.lookAt(player.position.x, 1.65, player.position.z);

  updateProximity();
  drawMinimap();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateHud();
animate();
