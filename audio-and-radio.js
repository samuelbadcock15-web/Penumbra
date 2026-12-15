window.GTA7 = window.GTA7 || {};

(function () {
  const STATIONS = [
    { name: '98.4 VICE-NEO SYNTH FM', bpm: 118, notes: [220, 261.63, 329.63, 392, 329.63, 261.63], wave: 'sawtooth' },
    { name: '102.9 LEONIDA BASS & HIP-HOP', bpm: 94, notes: [110, 110, 130.81, 146.83, 98, 110], wave: 'triangle' },
    { name: '106.5 APEX COAST CHILLWAVE', bpm: 105, notes: [293.66, 349.23, 440, 523.25, 440, 349.23], wave: 'sine' },
    { name: '91.1 DOWNTOWN ROCK & METAL', bpm: 132, notes: [146.83, 146.83, 174.61, 196, 164.81, 146.83], wave: 'square' },
    { name: 'RADIO OFF', bpm: 0, notes: [], wave: 'sine' }
  ];

  let audioCtx = null;
  let stationIdx = 0;
  let muted = false;
  let stepIdx = 0;
  let nextNoteTime = 0;
  let sirenPhase = 0;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function updateRadioDisplay() {
    const el = document.getElementById('radio-station');
    if (!el) return;
    const st = STATIONS[stationIdx];
    const muteTag = muted ? ' [MUTED]' : '';
    el.textContent = `📻 ${st.name}${muteTag} [V: TUNE • H: HORN • M: MUTE]`;
  }

  GTA7.Audio = {
    cycleStation() {
      ensureAudio();
      stationIdx = (stationIdx + 1) % STATIONS.length;
      stepIdx = 0;
      updateRadioDisplay();
    },
    toggleMute() {
      ensureAudio();
      muted = !muted;
      updateRadioDisplay();
    },
    playHorn(isPolice = false) {
      const ctx = ensureAudio();
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (isPolice) {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.linearRampToValueAtTime(840, now + 0.14);
        osc.frequency.linearRampToValueAtTime(620, now + 0.28);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.33);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.27);
      }
    },
    playGunshot(weapon = 'pistol') {
      const ctx = ensureAudio();
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = weapon === 'rpg' || weapon === 'cannon' ? 'sawtooth' : 'square';
      const startFreq = weapon === 'sniper' ? 520 : weapon === 'rpg' || weapon === 'cannon' ? 180 : 380;
      const dur = weapon === 'rpg' || weapon === 'cannon' ? 0.35 : 0.11;

      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + dur);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    },
    playExplosion() {
      const ctx = ensureAudio();
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 0.55);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.16));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
    }
  };

  function tickRadio() {
    requestAnimationFrame(tickRadio);
    if (!audioCtx || audioCtx.state !== 'running' || muted) return;

    const S = GTA7.State;
    const p = S && S.player;
    const st = STATIONS[stationIdx];

    if (p && p.inVehicle && st.bpm > 0 && st.notes.length > 0) {
      const now = audioCtx.currentTime;
      if (now >= nextNoteTime) {
        const beatDur = 60 / st.bpm / 2;
        nextNoteTime = now + beatDur;
        const freq = st.notes[stepIdx % st.notes.length];
        stepIdx++;

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = st.wave;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.032, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + beatDur * 0.9);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + beatDur * 0.92);
      }
    }

    if (p && p.wantedLevel > 0 && S.sirenTick % 18 === 0) {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(sirenPhase % 2 === 0 ? 740 : 560, now);
      sirenPhase++;
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  }

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (GTA7.State && GTA7.State.player && GTA7.State.player.activeModal) return;
    if (key === 'v') {
      GTA7.Audio.cycleStation();
    } else if (key === 'm') {
      GTA7.Audio.toggleMute();
    } else if (key === 'h') {
      const v = GTA7.State && GTA7.State.player && GTA7.State.player.inVehicle;
      if (v) {
        if (v.type === 'police' || v.type === 'ambulance') {
          v.sirenOn = !v.sirenOn;
          GTA7.Audio.playHorn(true);
        } else {
          GTA7.Audio.playHorn(false);
        }
      }
    }
  });

  updateRadioDisplay();
  tickRadio();
})();
