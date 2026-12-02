window.GTA7 = window.GTA7 || {};

(function () {
  const AudioEngine = {
    ctx: null,
    masterGain: null,
    sfxGain: null,
    reverbSend: null,
    reverbNode: null,
    ambientGain: null,
    radioGain: null,
    radioFilter: null,
    unlocked: false,
    muted: false,

    // Continuous nodes
    engineOsc: null,
    engineSubOsc: null,
    engineGain: null,
    tireGain: null,
    windGain: null,
    sirenOsc: null,
    sirenGain: null,
    ambienceFilter: null,

    // Tracking state
    prevSpeed: 0,
    prevInVehicle: null,
    prevParachute: false,
    prevWeapon: 'fists',
    lastStepTick: 0,
    lastWantedLevel: 0,
    lastMoney: null,
    npcShoutCooldown: 0,
    copShoutCooldown: 0,

    // Radio state
    stations: [
      { id: 'off', name: 'RADIO OFF', bpm: 0, style: 'off' },
      { id: 'synth', name: '98.4 VICE-NEO SYNTH FM', bpm: 118, style: 'synth' },
      { id: 'talk', name: '102.7 WCTR-7 TALK & CHAOS', bpm: 0, style: 'talk' },
      { id: 'pirate', name: '108.4 BASSLINE PIRATE UK', bpm: 134, style: 'pirate' },
      { id: 'club', name: '105.9 LEONIDA NIGHTCLUB', bpm: 126, style: 'club' }
    ],
    stationIdx: 1,
    beatStep: 0,
    nextBeatTime: 0,
    talkTimer: 0,

    djLines: {
      synth: [
        "You're locked into ninety-eight point four Vice-Neo Synth FM! Where the neon never flickers and the downtown reverb bounces off every skyscraper.",
        "This next track goes out to whoever just borrowed an LSPD Interceptor outside headquarters. Bold move, bruv. Bold move.",
        "Sponsor break! Tired of losing your life savings at Vice-Neo Slots? Try our centralized self-exclusion portal—still in regulatory sandbox testing!",
        "Traffic report: Avoid the airport runway unless you enjoy dodging Rhino battle tanks doing ninety miles an hour.",
        "Vice-Neo Fashion Week is here! Remember, changing your haircut at Vice Style legally erases one felony star. Science!"
      ],
      talk: [
        "Welcome back to WCTR-7! Caller, you're on the air—why are there fighter jets parked on downtown skyscrapers?",
        "I'm telling you, the mayor spent the entire pothole budget on glowing palm trees and rocket fuel!",
        "Breaking news from All Saints Medical: paramedics have once again revived three pedestrians in four seconds flat.",
        "Public service announcement: If you see someone in a pink supercar throwing smoke grenades at the FIB building, mind your business and keep walking.",
        "Why does a single snack at Twenty-Four-Seven heal bullet wounds? Big Noodle doesn't want you asking questions!"
      ],
      pirate: [
        "Yo yo yo, locked in live on one-oh-eight point four Bassline Pirate! Big up all drivers sliding sideways past LSPD!",
        "Reload! Spin that back! If you're cruising Vice-Neo at two in the morning with your headlights blazing, turn the subs all the way up!",
        "Shout out to the madman flying a stolen Buzzard chopper five feet above the tram tracks—respect!",
        "No long ting, pure bassline pressure across Vice-Neo Downtown and Westside Oceanfront!"
      ],
      club: [
        "Bienvenidos to one-oh-five point nine Leonida Nightclub! Non-stop rooftop basslines till sunrise!",
        "From Ocean View safehouses to the airbase tarmac, keep your turbo spooled and your neon glowing!",
        "VIP bottle service at Starlight Plaza is half off—provided you survive the five-star police blockade outside!"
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
      this.masterGain.gain.value = 0.6;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.75;
      this.sfxGain.connect(this.masterGain);

      // Urban Skyscraper Reverb
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(1.4, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.35;
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGain);

      // Radio bus
      this.radioFilter = this.ctx.createBiquadFilter();
      this.radioFilter.type = 'lowpass';
      this.radioFilter.frequency.value = 18000;
      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = 0.42;
      this.radioFilter.connect(this.radioGain);
      this.radioGain.connect(this.masterGain);

      // 1. Multi-harmonic vehicle engine
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 50;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 25;

      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc.connect(engineFilter);
      this.engineSubOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // 2. Continuous Tire Screech loop
      const tireNoise = this.ctx.createBufferSource();
      tireNoise.buffer = this.noiseBuffer(2.0);
      tireNoise.loop = true;
      const tireFilter = this.ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1450;
      tireFilter.Q.value = 6.5;
      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0.0;
      tireNoise.connect(tireFilter);
      tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.sfxGain);
      this.tireGain.connect(this.reverbSend);
      tireNoise.start();

      // 3. Freefall / High-Speed Wind loop
      const windNoise = this.ctx.createBufferSource();
      windNoise.buffer = this.noiseBuffer(2.0);
      windNoise.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 1.4;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.0;
      windNoise.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.sfxGain);
      windNoise.start();

      // 4. City Ambience Bed
      const ambNoise = this.ctx.createBufferSource();
      ambNoise.buffer = this.noiseBuffer(3.0);
      ambNoise.loop = true;
      this.ambienceFilter = this.ctx.createBiquadFilter();
      this.ambienceFilter.type = 'lowpass';
      this.ambienceFilter.frequency.value = 180;
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.04;
      ambNoise.connect(this.ambienceFilter);
      this.ambienceFilter.connect(this.ambientGain);
      this.ambientGain.connect(this.masterGain);
      ambNoise.start();

      // 5. Police / EMS Siren
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 680;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0.0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxGain);
      this.sirenGain.connect(this.reverbSend);
      this.sirenOsc.start();

      this.unlocked = true;
      this.nextBeatTime = this.ctx.currentTime + 0.1;
    },

    createImpulseResponse(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      return impulse;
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
        pistol: { dur: 0.16, freq: 950, endFreq: 130, gain: 0.5, punch: 160 },
        shotgun: { dur: 0.32, freq: 640, endFreq: 75, gain: 0.78, punch: 110 },
        rifle: { dur: 0.13, freq: 1180, endFreq: 175, gain: 0.48, punch: 190 },
        sniper: { dur: 0.38, freq: 1650, endFreq: 90, gain: 0.85, punch: 140 },
        rpg: { dur: 0.52, freq: 440, endFreq: 55, gain: 0.72, punch: 95 },
        tank: { dur: 0.65, freq: 240, endFreq: 34, gain: 0.98, punch: 75 }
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
      g.connect(this.reverbSend);
      noise.start(t);
      noise.stop(t + cfg.dur);

      const punch = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(cfg.punch, t);
      punch.frequency.exponentialRampToValueAtTime(32, t + 0.09);
      pg.gain.setValueAtTime(cfg.gain * 0.7, t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      punch.connect(pg);
      pg.connect(this.sfxGain);
      punch.start(t);
      punch.stop(t + 0.1);

      this.triggerNearbyNpcPanic();
    },

    playExplosion() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer(1.15);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(580, t);
      filter.frequency.exponentialRampToValueAtTime(38, t + 1.15);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(1.0, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);

      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      noise.start(t);
      noise.stop(t + 1.15);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(95, t);
      sub.frequency.exponentialRampToValueAtTime(22, t + 0.65);
      sg.gain.setValueAtTime(0.95, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      sub.connect(sg);
      sg.connect(this.sfxGain);
      sub.start(t);
      sub.stop(t + 0.65);

      this.triggerNearbyNpcPanic();
    },

    playMelee() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(44, t + 0.15);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    },

    playCarDoor(closing = false) {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(closing ? 135 : 185, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.38, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.13);
    },

    playCrash(intensity = 0.5) {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const vol = Math.min(0.85, Math.max(0.15, intensity));

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer(0.26);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340, t);
      filter.Q.value = 2.0;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      noise.start(t);
      noise.stop(t + 0.26);
    },

    playTurboBlowoff() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer(0.24);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2400, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      noise.start(t);
      noise.stop(t + 0.24);
    },

    playParachuteSnap() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer(0.35);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t);
      filter.frequency.exponentialRampToValueAtTime(140, t + 0.35);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      noise.start(t);
      noise.stop(t + 0.35);
    },

    playGrenadeThrow() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1850, t);
      osc.frequency.exponentialRampToValueAtTime(2600, t + 0.06);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.07);
    },

    playHorn() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const v = GTA7.State.player.inVehicle;
      const freqs = v && (v.type === 'bus' || v.type === 'tram' || v.type === 'tank') ? [165, 208] : [340, 425];
      freqs.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(g);
        g.connect(this.sfxGain);
        g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    },

    playFootstep() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.05);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.05);
    },

    playCashRegister() {
      if (!this.unlocked) return;
      const t = this.ctx.currentTime;
      [987.77, 1318.51].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.07);
        g.gain.setValueAtTime(0.22, t + idx * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.25);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + idx * 0.07);
        osc.stop(t + idx * 0.07 + 0.25);
      });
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

    playPoliceIntercom() {
      if (!this.unlocked || this.muted || !('speechSynthesis' in window)) return;
      if (window.speechSynthesis.speaking) return;

      const S = GTA7.State;
      const p = S.player;
      const t = this.ctx.currentTime;

      // Walkie-talkie squelch static burst
      const squelch = this.ctx.createBufferSource();
      squelch.buffer = this.noiseBuffer(0.2);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2150;
      bp.Q.value = 3.8;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.26, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      squelch.connect(bp);
      bp.connect(sg);
      sg.connect(this.sfxGain);
      squelch.start(t);
      squelch.stop(t + 0.2);

      // Dual-tone LSPD radio chirp
      const chirp = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chirp.type = 'sine';
      chirp.frequency.setValueAtTime(1320, t + 0.14);
      chirp.frequency.setValueAtTime(1760, t + 0.2);
      cg.gain.setValueAtTime(0.18, t + 0.14);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
      chirp.connect(cg);
      cg.connect(this.sfxGain);
      chirp.start(t + 0.14);
      chirp.stop(t + 0.27);

      const district = typeof GTA7.getDistrictName === 'function' ? GTA7.getDistrictName(p.x, p.z) : 'DOWNTOWN';
      const vehDesc = p.inVehicle ? `a ${p.inVehicle.name}` : 'foot';
      const starAlerts = [
        `Dispatch to all units: ten-thirty-four in ${district}, suspect fleeing on ${vehDesc}.`,
        `LSPD Megaphone: Pull the vehicle over immediately! Do not attempt to flee ${district}!`,
        `Central Command: Suspect is ${p.wantedLevel} stars, armed with ${p.currentWeapon}, all interceptors converge!`,
        `Air-One tracking suspect on ${vehDesc} near ${district}. Roadblocks and spike strips authorized!`,
        `Officer needs assistance in ${district}! Suspect has hijacked ${vehDesc}!`
      ];

      const u = new SpeechSynthesisUtterance(starAlerts[Math.floor(Math.random() * starAlerts.length)]);
      u.rate = 1.12;
      u.pitch = 0.88;
      u.volume = 0.82;

      u.onend = () => {
        if (!this.unlocked || this.muted) return;
        const endT = this.ctx.currentTime;
        const outSquelch = this.ctx.createBufferSource();
        outSquelch.buffer = this.noiseBuffer(0.12);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.18, endT);
        og.gain.exponentialRampToValueAtTime(0.001, endT + 0.12);
        outSquelch.connect(og);
        og.connect(this.sfxGain);
        outSquelch.start(endT);
        outSquelch.stop(endT + 0.12);
      };

      window.speechSynthesis.speak(u);
    },

    triggerNearbyNpcPanic() {
      if (this.npcShoutCooldown > 0 || !('speechSynthesis' in window)) return;
      const S = GTA7.State;
      const p = S.player;
      const nearPed = S.pedestrians.some(
        (ped) => ped.state === 'walking' && Math.hypot(ped.x - p.x, ped.z - p.z) < 38
      );
      if (!nearPed || window.speechSynthesis.speaking) return;

      this.npcShoutCooldown = 280;
      const shouts = [
        "Whoa, watch where you're shooting!",
        "Are you crazy?! Call LSPD!",
        "Not again! I just got out of All Saints Hospital!",
        "Run! He's got a gun!"
      ];
      const u = new SpeechSynthesisUtterance(shouts[Math.floor(Math.random() * shouts.length)]);
      u.rate = 1.22;
      u.pitch = 1.15;
      u.volume = 0.65;
      window.speechSynthesis.speak(u);
    },

    toggleMute() {
      this.init();
      this.muted = !this.muted;
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.6, this.ctx.currentTime, 0.05);
      if (this.muted && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      this.updateRadioHud();
    },

    cycleRadioStation() {
      this.init();
      this.stationIdx = (this.stationIdx + 1) % this.stations.length;
      const st = this.stations[this.stationIdx];
      this.playUiChime(st.id !== 'off');
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      this.talkTimer = 140;
      this.updateRadioHud();
      if (st.id !== 'off' && !this.muted) {
        this.speakRadioSegment(st.id, true);
      }
    },

    speakRadioSegment(style, isIntro = false) {
      if (this.muted || !('speechSynthesis' in window)) return;
      if (window.speechSynthesis.speaking) return;

      const S = GTA7.State;
      let line = '';
      if (isIntro) {
        const st = this.stations[this.stationIdx];
        line = `Tuned to ${st.name}.`;
      } else if (style === 'talk' && S.player.wantedLevel >= 3) {
        line = `Urgent LSPD dispatch bulletin: a ${S.player.wantedLevel}-star suspect is currently tear-assing through ${GTA7.getDistrictName(S.player.x, S.player.z)}!`;
      } else {
        const pool = this.djLines[style] || this.djLines.synth;
        line = pool[Math.floor(Math.random() * pool.length)];
      }

      const utter = new SpeechSynthesisUtterance(line);
      utter.rate = style === 'pirate' ? 1.14 : 1.02;
      utter.pitch = style === 'talk' ? 0.92 : 1.05;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    },

    scheduleRadioBeat() {
      const S = GTA7.State;
      const p = S.player;
      const st = this.stations[this.stationIdx];

      if (!p.inVehicle || p.activeModal || st.id === 'off' || this.muted) {
        if ('speechSynthesis' in window && window.speechSynthesis.speaking && !p.inVehicle && p.wantedLevel === 0) {
          window.speechSynthesis.cancel();
        }
        return;
      }

      this.talkTimer++;
      if (this.talkTimer > 650) {
        this.talkTimer = 0;
        this.speakRadioSegment(st.style, false);
      }

      if (st.bpm <= 0) return;

      const stepDur = 60 / st.bpm / 2;
      const ducked = 'speechSynthesis' in window && window.speechSynthesis.speaking ? 0.25 : 1.0;

      while (this.nextBeatTime < this.ctx.currentTime + 0.12) {
        const t = this.nextBeatTime;
        const step = this.beatStep % 16;

        if (step % 4 === 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(st.style === 'pirate' ? 148 : 122, t);
          osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
          g.gain.setValueAtTime(0.42 * ducked, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
          osc.connect(g);
          g.connect(this.radioGain);
          osc.start(t);
          osc.stop(t + 0.15);
        }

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

        const synthNotes = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98];
        const pirateNotes = [73.42, 73.42, 87.31, 73.42, 98.0, 87.31, 65.41, 73.42];
        const clubNotes = [130.81, 155.56, 174.61, 196.0, 174.61, 155.56, 130.81, 116.54];
        const notePool =
          st.style === 'pirate' ? pirateNotes : st.style === 'club' ? clubNotes : synthNotes;
        const freq = notePool[step % notePool.length] * (step % 8 === 7 ? 2 : 1);

        const bass = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const bg = this.ctx.createGain();
        bass.type = st.style === 'pirate' ? 'square' : 'sawtooth';
        bass.frequency.setValueAtTime(freq, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(st.style === 'pirate' ? 480 : 820, t);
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
          'position:fixed;bottom:54px;right:20px;background:rgba(15,23,42,0.88);border:1px solid #38bdf8;color:#38bdf8;padding:6px 12px;border-radius:8px;font-family:monospace;font-size:12px;font-weight:bold;z-index:20;pointer-events:none;';
        hud.appendChild(badge);
      }

      const p = GTA7.State.player;
      if (this.muted) {
        badge.textContent = '🔇 AUDIO MUTED [M: UNMUTE]';
        badge.style.display = 'block';
      } else if (p && p.inVehicle) {
        const st = this.stations[this.stationIdx];
        badge.textContent = `📻 ${st.name} [V: TUNE • H: HORN • M: MUTE]`;
        badge.style.display = 'block';
      } else {
        badge.style.display = 'none';
      }
    },

    tick() {
      if (!this.unlocked || !this.ctx) return;
      const S = GTA7.State;
      const p = S.player;
      const k = S.keys || {};

      if (this.npcShoutCooldown > 0) this.npcShoutCooldown--;
      if (this.copShoutCooldown > 0) this.copShoutCooldown--;

      // Dynamic Skyscraper Reverb by District
      const district = typeof GTA7.getDistrictName === 'function' ? GTA7.getDistrictName(p.x, p.z) : '';
      const targetReverb = district === 'VICE-NEO DOWNTOWN' ? 0.38 : 0.1;
      this.reverbSend.gain.setTargetAtTime(targetReverb, this.ctx.currentTime, 0.2);

      // Day/Night Ambience + 24/7 Supermarket Fridge Hum
      const isNight = S.timeOfDay < 6 || S.timeOfDay >= 20;
      const nearSupermarket = Math.hypot(p.x - 0, p.z - -66) < 28;
      this.ambienceFilter.frequency.setTargetAtTime(nearSupermarket ? 120 : isNight ? 320 : 190, this.ctx.currentTime, 0.2);
      this.ambientGain.gain.setTargetAtTime(nearSupermarket ? 0.08 : 0.035, this.ctx.currentTime, 0.2);

      // Car door enter/exit sound
      if (p.inVehicle !== this.prevInVehicle) {
        this.playCarDoor(Boolean(p.inVehicle));
        this.prevInVehicle = p.inVehicle;
      }

      // Parachute open snap
      if (p.parachuteOpen && !this.prevParachute) {
        this.playParachuteSnap();
      }
      this.prevParachute = p.parachuteOpen;

      // Weapon switch click
      if (p.currentWeapon !== this.prevWeapon) {
        this.playUiChime(true);
        this.prevWeapon = p.currentWeapon;
      }

      // Money spent/earned chime
      if (this.lastMoney !== null && p.money !== this.lastMoney) {
        this.playCashRegister();
      }
      this.lastMoney = p.money;

      // Engine, Turbo Blow-off, Crash & Tire Screech
      if (p.inVehicle && !p.activeModal) {
        const v = p.inVehicle;
        const absSpeed = Math.abs(v.speed);
        const speedRatio = Math.min(1, absSpeed / (v.maxSpeed || 1.5));
        const isAir = ['plane', 'jet', 'helicopter'].includes(v.type);
        const baseFreq = v.type === 'helicopter' ? 68 : isAir ? 92 : 46;

        this.engineOsc.frequency.setTargetAtTime(baseFreq + speedRatio * 155, this.ctx.currentTime, 0.05);
        this.engineSubOsc.frequency.setTargetAtTime((baseFreq + speedRatio * 155) * 0.5, this.ctx.currentTime, 0.05);
        this.engineGain.gain.setTargetAtTime(0.14 + speedRatio * 0.15, this.ctx.currentTime, 0.05);

        if (this.prevSpeed > 0.55 && absSpeed < this.prevSpeed * 0.45) {
          this.playCrash(this.prevSpeed);
        }

        if (this.prevSpeed > 1.15 && !k['w'] && !k['arrowup'] && absSpeed < this.prevSpeed) {
          if (Math.random() < 0.08) this.playTurboBlowoff();
        }

        const braking = !isAir && k[' '] && absSpeed > 0.35;
        const hardTurn = !isAir && (k['a'] || k['d'] || k['arrowleft'] || k['arrowright']) && absSpeed > 0.95;
        this.tireGain.gain.setTargetAtTime(braking || hardTurn ? 0.14 : 0.0, this.ctx.currentTime, 0.04);

        this.prevSpeed = absSpeed;
      } else {
        this.engineGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
        this.tireGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.05);
        this.prevSpeed = 0;
      }

      // Freefall wind rush
      if (p.isFreefalling && !p.activeModal) {
        const windVol = p.parachuteOpen ? 0.06 : Math.min(0.24, Math.abs(p.vy) * 0.12);
        this.windGain.gain.setTargetAtTime(windVol, this.ctx.currentTime, 0.08);
      } else {
        this.windGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
      }

      // Siren sound & LSPD radio intercom callouts
      let activeSiren = p.inVehicle && p.inVehicle.sirenOn;
      if (!activeSiren && p.wantedLevel > 0) {
        for (const v of S.vehicles) {
          if (v.sirenOn && !v.exploded && Math.hypot(v.x - p.x, v.z - p.z) < 130) {
            activeSiren = true;
            break;
          }
        }
      }

      if (activeSiren && !p.activeModal) {
        const wail = Math.sin(this.ctx.currentTime * 6.8) > 0 ? 790 : 550;
        this.sirenOsc.frequency.setTargetAtTime(wail, this.ctx.currentTime, 0.05);
        this.sirenGain.gain.setTargetAtTime(0.095, this.ctx.currentTime, 0.05);

        if (this.copShoutCooldown <= 0) {
          this.copShoutCooldown = 420;
          this.playPoliceIntercom();
        }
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

      // Wanted level chime + immediate dispatch callout on star increase
      if (p.wantedLevel !== this.lastWantedLevel) {
        this.playUiChime(p.wantedLevel > this.lastWantedLevel);
        if (p.wantedLevel > this.lastWantedLevel && p.wantedLevel > 0) {
          this.copShoutCooldown = 380;
          this.playPoliceIntercom();
        }
        this.lastWantedLevel = p.wantedLevel;
      }

      this.scheduleRadioBeat();
      this.updateRadioHud();
    }
  };

  GTA7.Audio = AudioEngine;

  ['keydown', 'mousedown', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, () => AudioEngine.init(), { passive: true });
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    const p = GTA7.State && GTA7.State.player;
    if (!p) return;

    if (k === 'm') {
      AudioEngine.toggleMute();
      return;
    }

    if (p.activeModal) return;

    if (k === 'v' && p.inVehicle) {
      AudioEngine.cycleRadioStation();
    } else if (k === 'h' && p.inVehicle) {
      AudioEngine.playHorn();
    }
  });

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

    if (typeof GTA7.throwGrenade === 'function') {
      const origThrow = GTA7.throwGrenade;
      GTA7.throwGrenade = function () {
        const p = GTA7.State.player;
        const before = p.throwables[p.currentThrowable] || 0;
        origThrow.apply(this, arguments);
        const after = p.throwables[p.currentThrowable] || 0;
        if (after < before) AudioEngine.playGrenadeThrow();
      };
    }

    setInterval(() => AudioEngine.tick(), 33);
  });
})();
