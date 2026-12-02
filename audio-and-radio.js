window.GTA7 = window.GTA7 || {};

(function () {
  const AudioEngine = {
    ctx: null,
    masterGain: null,
    sfxGain: null,
    radioGain: null,
    unlocked: false,

    // Continuous oscillators
    engineOsc: null,
    engineGain: null,
    sirenOsc: null,
    sirenGain: null,

    // Radio state
    stations: [
      { id: 'off', name: 'RADIO OFF', bpm: 0, style: 'off' },
      { id: 'synth', name: '98.4 VICE-NEO SYNTH FM', bpm: 118, style: 'synth' },
      { id: 'talk', name: '102.7 WCTR-7 TALK & CHAOS', bpm: 0, style: 'talk' },
      { id: 'pirate', name: '108.4 BASSLINE PIRATE UK', bpm: 134, style: 'pirate' }
    ],
    stationIdx: 1,
    beatStep: 0,
    nextBeatTime: 0,
    talkTimer: 0,
    lastStepTick: 0,
    lastWantedLevel: 0,

    djLines: {
      synth: [
        "You're locked into ninety-eight point four Vice-Neo Synth FM! Where the neon never flickers and the city buses only occasionally lock bumpers at downtown intersections.",
        "This next track goes out to whoever just borrowed an LSPD Interceptor outside headquarters. Bold move, bruv. Bold move.",
        "Sponsor break! Tired of losing your life savings at Vice-Neo Slots? Try our new centralized self-exclusion portal—currently stuck in regulatory consultation until 2029!",
        "Traffic report: Avoid the airport runway unless you enjoy dodging Rhino battle tanks doing ninety miles an hour.",
        "Vice-Neo Fashion Week is here! Remember, changing your haircut at Vice Style legally erases one felony star. Science!"
      ],
      talk: [
        "Welcome back to WCTR-7! Caller, you're on the air—why are there fighter jets parked on downtown skyscrapers?",
        "I'm telling you, the mayor spent the entire pothole budget on glowing palm trees and rocket fuel!",
        "Breaking news from All Saints Medical: paramedics have once again revived three pedestrians in four seconds flat using nothing but aggressive defibrillation.",
        "Public service announcement: If you see a guy in a pink supercar throwing smoke grenades at the FIB building, mind your business and keep walking.",
        "Why does a single bowl of ramen at Twenty-Four-Seven heal bullet wounds? Big Noodle doesn't want you asking questions!"
      ],
      pirate: [
        "Yo yo yo, locked in live on one-oh-eight point four Bassline Pirate! Big up all drivers sliding sideways past LSPD!",
        "Reload! Spin that back! If you're cruising Vice-Neo at two in the morning with your headlights blazing, turn the subs all the way up!",
        "Shout out to the madman flying a stolen Buzzard chopper five feet above the tram tracks—respect!",
        "No long ting, pure bassline pressure across Vice-Neo Downtown and Palm Residential!"
      ]
    },

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.masterGain);

      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = 0.42;
      this.radioGain.connect(this.masterGain);

      // Continuous vehicle engine hum
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 240;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOsc.start();

      // Continuous siren oscillator
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 680;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0.0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxGain);
      this.sirenOsc.start();

      this.unlocked = true;
      this.nextBeatTime = this.ctx.currentTime + 0.1;
    },

    noiseBuffer(duration = 0.3) {
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * duration);
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    },

    playGunshot(weapon = 'pistol') {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;

      const specs = {
        pistol: { dur: 0.14, freq: 900, endFreq: 140, gain: 0.45 },
        shotgun: { dur: 0.28, freq: 650, endFreq: 80, gain: 0.7 },
        rifle: { dur: 0.12, freq: 1100, endFreq: 180, gain: 0.42 },
        sniper: { dur: 0.32, freq: 1500, endFreq: 95, gain: 0.75 },
        rpg: { dur: 0.45, freq: 420, endFreq: 60, gain: 0.65 },
        tank: { dur: 0.55, freq: 260, endFreq: 38, gain: 0.9 }
      };
      const cfg = specs[weapon] || specs.pistol;

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer(cfg.dur);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cfg.freq, t);
      filter.frequency.exponentialRampToValueAtTime(cfg.endFreq, t + cfg.dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(cfg.gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + cfg.dur);

      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      noise.start(t);
      noise.stop(t + cfg.dur);
    },

    playExplosion() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer(0.95);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, t);
      filter.frequency.exponentialRampToValueAtTime(45, t + 0.95);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.95, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);

      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      noise.start(t);
      noise.stop(t + 0.95);
    },

    playMelee() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.14);
    },

    playHorn() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      [340, 425].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.35);
      });
    },

    playFootstep() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.05);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.05);
    },

    playUiChime(high = true) {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(high ? 660 : 320, t);
      osc.frequency.setValueAtTime(high ? 880 : 240, t + 0.08);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.22);
    },

    cycleRadioStation() {
      this.init();
      this.stationIdx = (this.stationIdx + 1) % this.stations.length;
      const st = this.stations[this.stationIdx];
      this.playUiChime(st.id !== 'off');
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      this.talkTimer = 140;
      this.updateRadioHud();
      if (st.id !== 'off') {
        this.speakRadioSegment(st.id, true);
      }
    },

    speakRadioSegment(style, isIntro = false) {
      if (!('speechSynthesis' in window)) return;
      if (window.speechSynthesis.speaking) return;

      const S = GTA7.State;
      let line = '';
      if (isIntro) {
        const st = this.stations[this.stationIdx];
        line = `Tuned to ${st.name}.`;
      } else if (style === 'talk' && S.player.wantedLevel >= 3) {
        line = `We interrupt this broadcast with an urgent LSPD bulletin: a ${S.player.wantedLevel}-star suspect is currently tear-assing through ${GTA7.getDistrictName(S.player.x, S.player.z)}!`;
      } else {
        const pool = this.djLines[style] || this.djLines.synth;
        line = pool[Math.floor(Math.random() * pool.length)];
      }

      const utter = new SpeechSynthesisUtterance(line);
      utter.rate = style === 'pirate' ? 1.12 : 1.02;
      utter.pitch = style === 'talk' ? 0.92 : 1.05;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    },

    scheduleRadioBeat() {
      const S = GTA7.State;
      const p = S.player;
      const st = this.stations[this.stationIdx];

      if (!p.inVehicle || p.activeModal || st.id === 'off') {
        if ('speechSynthesis' in window && window.speechSynthesis.speaking && !p.inVehicle) {
          window.speechSynthesis.cancel();
        }
        return;
      }

      this.talkTimer++;
      if (this.talkTimer > 680) {
        this.talkTimer = 0;
        this.speakRadioSegment(st.style, false);
      }

      if (st.bpm <= 0) return;

      const stepDur = 60 / st.bpm / 2; // 8th notes
      const ducked = 'speechSynthesis' in window && window.speechSynthesis.speaking ? 0.28 : 1.0;

      while (this.nextBeatTime < this.ctx.currentTime + 0.12) {
        const t = this.nextBeatTime;
        const step = this.beatStep % 16;

        // Kick on 0, 4, 8, 12
        if (step % 4 === 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(st.style === 'pirate' ? 145 : 120, t);
          osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
          g.gain.setValueAtTime(0.42 * ducked, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
          osc.connect(g);
          g.connect(this.radioGain);
          osc.start(t);
          osc.stop(t + 0.15);
        }

        // Snare / hat on off-beats
        if (step % 4 === 2) {
          const noise = this.ctx.createBufferSource();
          noise.buffer = this.noiseBuffer(0.09);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.18 * ducked, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
          noise.connect(g);
          g.connect(this.radioGain);
          noise.start(t);
          noise.stop(t + 0.09);
        }

        // Bassline / Synth Arp
        const synthNotes = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98];
        const pirateNotes = [73.42, 73.42, 87.31, 73.42, 98.0, 87.31, 65.41, 73.42];
        const notePool = st.style === 'pirate' ? pirateNotes : synthNotes;
        const freq = notePool[step % notePool.length] * (step % 8 === 7 ? 2 : 1);

        const bass = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const bg = this.ctx.createGain();
        bass.type = st.style === 'pirate' ? 'square' : 'sawtooth';
        bass.frequency.setValueAtTime(freq, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(st.style === 'pirate' ? 480 : 780, t);
        bg.gain.setValueAtTime(0.17 * ducked, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 0.9);

        bass.connect(filter);
        filter.connect(bg);
        bg.connect(this.radioGain);
        bass.start(t);
        bass.stop(t + stepDur * 0.92);

        this.beatStep++;
        this.nextBeatTime += stepDur;
      }
    },

    updateRadioHud() {
      let badge = document.getElementById('radio-hud-badge');
      if (!badge) {
        const hud = document.getElementById('hud');
        if (!hud) return;
        badge = document.createElement('div');
        badge.id = 'radio-hud-badge';
        badge.style.cssText =
          'position:fixed;bottom:54px;right:20px;background:rgba(15,23,42,0.85);border:1px solid #38bdf8;color:#38bdf8;padding:6px 12px;border-radius:8px;font-family:monospace;font-size:12px;font-weight:bold;z-index:20;pointer-events:none;';
        hud.appendChild(badge);
      }

      const p = GTA7.State.player;
      if (p && p.inVehicle) {
        const st = this.stations[this.stationIdx];
        badge.textContent = `📻 ${st.name} [V: TUNE • H: HORN]`;
        badge.style.display = 'block';
      } else {
        badge.style.display = 'none';
      }
    },

    tick() {
      if (!this.unlocked || !this.ctx) return;
      const S = GTA7.State;
      const p = S.player;

      // Engine sound when inside a vehicle
      if (p.inVehicle && !p.activeModal) {
        const speedRatio = Math.min(1, Math.abs(p.inVehicle.speed) / (p.inVehicle.maxSpeed || 1.5));
        const isAir = ['plane', 'jet', 'helicopter'].includes(p.inVehicle.type);
        const baseFreq = isAir ? 82 : 48;
        this.engineOsc.frequency.setTargetAtTime(baseFreq + speedRatio * 145, this.ctx.currentTime, 0.06);
        this.engineGain.gain.setTargetAtTime(0.14 + speedRatio * 0.14, this.ctx.currentTime, 0.06);
      } else {
        this.engineGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
      }

      // Siren sound if player is in a siren-active vehicle or police are chasing nearby
      let activeSiren = p.inVehicle && p.inVehicle.sirenOn;
      if (!activeSiren && p.wantedLevel > 0) {
        for (const v of S.vehicles) {
          if (v.sirenOn && !v.exploded && Math.hypot(v.x - p.x, v.z - p.z) < 120) {
            activeSiren = true;
            break;
          }
        }
      }

      if (activeSiren && !p.activeModal) {
        const wail = Math.sin(this.ctx.currentTime * 6.5) > 0 ? 780 : 560;
        this.sirenOsc.frequency.setTargetAtTime(wail, this.ctx.currentTime, 0.05);
        this.sirenGain.gain.setTargetAtTime(0.09, this.ctx.currentTime, 0.05);
      } else {
        this.sirenGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
      }

      // Footsteps on ground
      if (!p.inVehicle && !p.isFreefalling && !p.activeModal && p.walkCycle > 0) {
        const stepPhase = Math.floor(p.walkCycle / Math.PI);
        if (stepPhase !== this.lastStepTick) {
          this.lastStepTick = stepPhase;
          this.playFootstep();
        }
      }

      // Wanted level chime
      if (p.wantedLevel !== this.lastWantedLevel) {
        this.playUiChime(p.wantedLevel > this.lastWantedLevel);
        this.lastWantedLevel = p.wantedLevel;
      }

      this.scheduleRadioBeat();
      this.updateRadioHud();
    }
  };

  GTA7.Audio = AudioEngine;

  // Unlock audio on first user gesture + handle Radio [V] & Horn [H]
  ['keydown', 'mousedown', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, () => AudioEngine.init(), { passive: true });
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    const p = GTA7.State && GTA7.State.player;
    if (!p || p.activeModal) return;

    if (k === 'v' && p.inVehicle) {
      AudioEngine.cycleRadioStation();
    } else if (k === 'h' && p.inVehicle) {
      AudioEngine.playHorn();
    }
  });

  // Wrap existing combat/explosion/melee functions once world-and-entities.js has loaded
  window.addEventListener('load', () => {
    if (typeof GTA7.firePlayerWeapon === 'function') {
      const origFire = GTA7.firePlayerWeapon;
      GTA7.firePlayerWeapon = function (aimNDC) {
        const p = GTA7.State.player;
        const prevCd = p.fireCooldown;
        origFire.apply(this, arguments);
        if (p.inVehicle && p.inVehicle.type === 'tank') {
          AudioEngine.playGunshot('tank');
        } else if (!p.inVehicle && p.currentWeapon !== 'fists' && prevCd <= 0 && p.fireCooldown > 0) {
          AudioEngine.playGunshot(p.currentWeapon);
        }
      };
    }

    if (typeof GTA7.triggerExplosion === 'function') {
      const origBoom = GTA7.triggerExplosion;
      GTA7.triggerExplosion = function () {
        AudioEngine.playExplosion();
        return origBoom.apply(this, arguments);
      };
    }

    if (typeof GTA7.triggerMelee === 'function') {
      const origMelee = GTA7.triggerMelee;
      GTA7.triggerMelee = function () {
        AudioEngine.playMelee();
        return origMelee.apply(this, arguments);
      };
    }

    // Run audio tick loop synced at 30fps
    setInterval(() => AudioEngine.tick(), 33);
  });
})();
