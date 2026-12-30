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
    radioMusicGain: null,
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
    lastDistrict: '',
    lastExplosionAt: 0,
    lastStorySnapshot: '',
    npcShoutCooldown: 0,
    copShoutCooldown: 0,

    // One-way story radio tracking (prevents repeating mudder-bet / silver-chip loop)
    playedStages: {
      four_years: false,
      vinny_mission: false,
      prison_escape: false,
      post_credits: false
    },

    // Radio state
    stations: [
      { id: 'synth', name: '98.4 VICE-NEO SYNTH FM', bpm: 122, style: 'synth' },
      { id: 'pirate', name: '108.4 BASSLINE PIRATE UK', bpm: 136, style: 'pirate' },
      { id: 'club', name: '105.9 LEONIDA NIGHTCLUB', bpm: 128, style: 'club' },
      { id: 'story', name: '100.1 STORYLINE CHRONICLES', bpm: 112, style: 'story' },
      { id: 'news', name: '106.7 VICE-LEONIDA LIVE NEWS', bpm: 116, style: 'news' },
      { id: 'off', name: 'RADIO OFF', bpm: 0, style: 'off' }
    ],
    stationIdx: 0,
    beatStep: 0,
    nextBeatTime: 0,
    talkTimer: 0,
    lastSpokeAt: 0,
    djCooldownMs: 32000,
    djDecks: {},
    recentNewsKeys: [],
    recapOrder: [],
    recapPos: 0,

    customSegments: {
      vinnyPickupUpdate:
        'Storyline Chronicles: Kalean Vex is heading out to deal with Vinny The Clock Moretti and settle the debt at the Royal Mirage.',
      prisonEscapeUpdate:
        'Live update on one-oh-six point seven: Kalean Vex has been double-crossed by Vinny. Victor has escaped custody, taken Maya captive as collateral, and seized control of Starlight Plaza.',
      prisonEscapeBreaking:
        'Breaking news: Kalean Vex just made a daring escape from Tartarus Supermax, stealing a used project car and tearing straight toward Starlight Plaza.',
      policeDispatchPlaza:
        'All police radios, be advised: suspect Kalean Vex is en route to Starlight Plaza. All units converge on the plaza immediately.',
      postCreditsHero:
        'Special bulletin from Vice-Leonida Live News: Kalean Vex is hailed a hero once again. Maya has been saved, and both Victor and Vinny are right where they belong—locked away on the offshore Supermax Island Prison.'
    },

    tunes: {
      synth: {
        bass: [
          55, 55, 55, 55, 55, 55, 82.41, 55,
          43.65, 43.65, 43.65, 43.65, 43.65, 43.65, 65.41, 43.65,
          65.41, 65.41, 65.41, 65.41, 65.41, 65.41, 98.0, 65.41,
          49.0, 49.0, 49.0, 49.0, 49.0, 49.0, 73.42, 49.0
        ],
        lead: [
          440, 523.25, 659.25, 783.99, 659.25, 523.25, 440, 392.0,
          349.23, 440, 523.25, 698.46, 659.25, 523.25, 440, 392.0,
          523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33,
          392.0, 493.88, 587.33, 783.99, 739.99, 587.33, 493.88, 440
        ],
        chordFreqs: [220, 261.63, 329.63],
        leadType: 'sawtooth',
        bassType: 'sawtooth',
        kickFreq: 125
      },
      pirate: {
        bass: [
          73.42, 0, 73.42, 87.31, 0, 98.0, 87.31, 73.42,
          73.42, 0, 110.0, 98.0, 87.31, 0, 65.41, 73.42,
          65.41, 0, 65.41, 73.42, 0, 87.31, 73.42, 65.41,
          55.0, 0, 73.42, 87.31, 98.0, 87.31, 73.42, 65.41
        ],
        lead: [
          0, 587.33, 0, 698.46, 587.33, 0, 783.99, 0,
          0, 659.25, 0, 783.99, 880.0, 0, 783.99, 587.33,
          0, 523.25, 0, 659.25, 523.25, 0, 587.33, 0,
          0, 493.88, 0, 587.33, 659.25, 587.33, 523.25, 440
        ],
        chordFreqs: [146.83, 174.61, 220.0],
        leadType: 'square',
        bassType: 'square',
        kickFreq: 148
      },
      club: {
        bass: [
          65.41, 98.0, 130.81, 98.0, 65.41, 98.0, 130.81, 146.83,
          58.27, 87.31, 116.54, 87.31, 58.27, 87.31, 116.54, 130.81,
          49.0, 73.42, 98.0, 73.42, 49.0, 73.42, 98.0, 110.0,
          55.0, 82.41, 110.0, 82.41, 55.0, 82.41, 110.0, 123.47
        ],
        lead: [
          523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 523.25,
          466.16, 0, 587.33, 698.46, 0, 587.33, 523.25, 466.16,
          392.0, 0, 493.88, 587.33, 0, 493.88, 440.0, 392.0,
          440.0, 0, 523.25, 659.25, 0, 587.33, 523.25, 493.88
        ],
        chordFreqs: [261.63, 329.63, 392.0],
        leadType: 'triangle',
        bassType: 'sawtooth',
        kickFreq: 132
      },
      story: {
        bass: [
          65.41, 65.41, 0, 65.41, 77.78, 77.78, 0, 87.31,
          58.27, 58.27, 0, 58.27, 65.41, 65.41, 0, 73.42,
          51.91, 51.91, 0, 51.91, 58.27, 58.27, 0, 65.41,
          55.0, 55.0, 0, 65.41, 73.42, 0, 82.41, 0
        ],
        lead: [
          392.0, 0, 466.16, 523.25, 0, 587.33, 523.25, 466.16,
          349.23, 0, 440.0, 523.25, 0, 587.33, 523.25, 440.0,
          311.13, 0, 392.0, 466.16, 0, 523.25, 466.16, 392.0,
          329.63, 0, 392.0, 493.88, 0, 587.33, 523.25, 493.88
        ],
        chordFreqs: [196.0, 233.08, 293.66],
        leadType: 'triangle',
        bassType: 'sine',
        kickFreq: 115
      },
      news: {
        bass: [
          82.41, 82.41, 82.41, 0, 82.41, 110.0, 82.41, 98.0,
          73.42, 73.42, 73.42, 0, 73.42, 98.0, 73.42, 87.31,
          65.41, 65.41, 65.41, 0, 65.41, 98.0, 65.41, 82.41,
          73.42, 0, 82.41, 0, 98.0, 0, 110.0, 0
        ],
        lead: [
          659.25, 659.25, 0, 659.25, 783.99, 0, 659.25, 587.33,
          587.33, 587.33, 0, 587.33, 698.46, 0, 587.33, 523.25,
          523.25, 523.25, 0, 523.25, 659.25, 0, 587.33, 523.25,
          587.33, 0, 659.25, 0, 783.99, 0, 880.0, 0
        ],
        chordFreqs: [164.81, 246.94, 329.63],
        leadType: 'square',
        bassType: 'sawtooth',
        kickFreq: 140
      }
    },

    selfExclusionLines: [
      "Did the house just eat your rent, your luck, and your dignity? Try National Self-Exclusion—because the only way to beat the Royal Mirage is to stop giving it your wallet.",
      "Lost all your winnings at the casino and telling yourself 'one last spin' is an investment? Sign up for National Self-Exclusion before the pit boss starts recognizing your shoes.",
      "PSA from 106.7: National Self-Exclusion locks the casino doors after a bad beat—though rumors in Vice-Neo whisper someone wants to wipe those bans clean."
    ],

    fourYearsLines: [
      "Previously on Kalean Vex: Badge four-twelve and Marcus Vance were two hours from clocking out in the neon rain—rolling a silver poker chip, dodging a fifty-dollar mudder bet—until Starlight Plaza lit up with a ten-thirty-four.",
      "On the marble concourse, Kalean vaulted the hood, cut through Viktor Kane's shooters, tackled him beside the titanium charge, took an SMG to the temple, and launched the briefcase down the shaft with two seconds to spare.",
      "The blast blew the glass out, dropped a steel girder across Kalean's leg, and left Kane cuffed in the smoke locking eyes with him—promising they'd be in touch.",
      "Four years later: Vice-Neo calls him a hero. His knee calls him an idiot. And Vinny 'The Clock' Moretti is calling about eighty-five grand, a lost silver chip, and Maya—with forty-eight hours on the meter."
    ],

    djLines: {
      synth: [
        "DJ Kairo on ninety-eight point four Vice-Neo Synth FM! Neon towers lit up and the synth arps running hot.",
        "This one goes out to anyone putting a supercar sideways through downtown traffic without a scratch.",
        "Mid-cruise reminder from DJ Kairo: keep your eyes on the apex and your turbo spooling clean.",
        "Late-night or bright afternoon, ninety-eight point four keeps the city skyline moving.",
        "DJ Kairo spinning fresh synth waves across Vice-Neo—no repeats, straight momentum."
      ],
      pirate: [
        "MC Vex live on one-oh-eight point four Bassline Pirate! Heavy sub pressure across the whole map!",
        "Wheel it up! MC Vex in the booth with non-stop UK bassline heat for every driver on the road.",
        "Big energy from MC Vex—whether you're on the avenue, the bridge, or the open tarmac.",
        "One-oh-eight point four Bassline Pirate—full deck of fresh selections, zero recycled chatter."
      ],
      club: [
        "DJ Solis on one-oh-five point nine Leonida Nightclub! Floor-filling club grooves all drive long.",
        "From resort strips to late-night boulevards, DJ Solis keeps the club tempo locked in.",
        "Hands up for the night-shift drivers—one-oh-five point nine Leonida Nightclub is wide awake."
      ],
      story: [
        "Narrator Mara on one-oh-oh point one Storyline Chronicles: every street, safehouse, and deal writes another chapter.",
        "Storyline Chronicles here—in a city this big, your choices and close calls shape what happens next.",
        "Chapter update from Narrator Mara: stay sharp out there, because every move leaves a trail.",
        "One-oh-oh point one Storyline Chronicles—following the arc across Vice-Neo and New Leonida."
      ],
      news: [
        "Anchor Tess on one-oh-six point seven Vice-Leonida Live News—tracking real-time developments across the map.",
        "Live News desk here: our field units are monitoring activity across every district as events unfold.",
        "Tess Ward reporting on one-oh-six point seven: stay tuned for live bulletins tied to what's happening right now."
      ]
    },

    // Determine exact current story stage (never falls back to four_years once progressed)
    getCurrentStoryStage() {
      const S = GTA7.State || {};
      const f = GTA7.StarlightFinale && GTA7.StarlightFinale.state;
      const v = GTA7.VinnyPrisonMission && GTA7.VinnyPrisonMission.state;
      const p = S.player || {};

      if (S.creditsFinished || S.endCreditsDone || S.postCredits || (f && f.completed)) {
        return 'post_credits';
      }
      if (
        (S.prisonGate && S.prisonGate.broken) ||
        (GTA7.PrisonPoliceOverhaul && GTA7.PrisonPoliceOverhaul.state && GTA7.PrisonPoliceOverhaul.state.pursuitActive) ||
        (f && f.active)
      ) {
        return 'prison_escape';
      }
      if (v && v.phase && v.phase !== 'inactive') {
        return 'vinny_mission';
      }
      if (
        S.timeskipYears === 4 ||
        S.fourYearsLaterStory ||
        S.currentMission === 'four_years_later_royal_mirage' ||
        p.debtToVinny
      ) {
        return 'four_years';
      }
      return 'start';
    },

    isFourYearsLaterActive() {
      return this.getCurrentStoryStage() === 'four_years';
    },

    sanitizeSpeechText(text) {
      if (!text) return '';
      return String(text)
        .replace(/\bGTA\s*7\s*AIRBASE\s*TERMINAL\b/gi, 'Airfield Terminal')
        .replace(/\bGTA\s*7\s*AIRBASE\b/gi, 'Vice-Neo Airfield')
        .replace(/\bGTA\s*7\b/gi, 'Vice-Neo');
    },

    formatDistrictForSpeech(rawDistrict) {
      const cleaned = this.sanitizeSpeechText(rawDistrict || 'DOWNTOWN').trim();
      if (!cleaned || /^airbase$/i.test(cleaned)) return 'Vice-Neo Airfield';
      return cleaned;
    },

    ensureRunning() {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.75;
      this.sfxGain.connect(this.masterGain);

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(1.4, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.35;
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGain);

      this.radioFilter = this.ctx.createBiquadFilter();
      this.radioFilter.type = 'lowpass';
      this.radioFilter.frequency.value = 18000;
      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = 0.75;
      this.radioFilter.connect(this.radioGain);
      this.radioGain.connect(this.masterGain);

      this.radioMusicGain = this.ctx.createGain();
      this.radioMusicGain.gain.value = 1.0;
      this.radioMusicGain.connect(this.radioFilter);
      this.radioMusicGain.connect(this.reverbSend);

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
      this.nextBeatTime = this.ctx.currentTime + 0.05;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
      const t = this.ctx.currentTime;
      this.lastExplosionAt = Date.now();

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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx) return;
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
      this.ensureRunning();
      if (!this.unlocked || !this.ctx || this.muted || !('speechSynthesis' in window)) return;
      if (window.speechSynthesis.speaking) return;

      const S = GTA7.State;
      const p = S.player;
      const t = this.ctx.currentTime;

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

      const rawDistrict = typeof GTA7.getDistrictName === 'function' ? GTA7.getDistrictName(p.x, p.z) : 'DOWNTOWN';
      const district = this.formatDistrictForSpeech(rawDistrict);
      const vehDesc = p.inVehicle ? `a ${this.sanitizeSpeechText(p.inVehicle.name)}` : 'foot';
      const starAlerts = [
        `Dispatch to all units: ten-thirty-four in ${district}, suspect fleeing on ${vehDesc}.`,
        `LSPD Megaphone: Pull the vehicle over immediately! Do not attempt to flee ${district}!`,
        `Central Command: Suspect is ${p.wantedLevel} stars, armed with ${p.currentWeapon}, all interceptors converge!`,
        `Air-One tracking suspect on ${vehDesc} near ${district}. Roadblocks and spike strips authorized!`,
        `Officer needs assistance in ${district}! Suspect has hijacked ${vehDesc}!`
      ];

      const chosen = this.sanitizeSpeechText(starAlerts[Math.floor(Math.random() * starAlerts.length)]);
      const u = new SpeechSynthesisUtterance(chosen);
      u.rate = 1.12;
      u.pitch = 0.88;
      u.volume = 0.82;

      u.onend = () => {
        if (!this.unlocked || !this.ctx || this.muted) return;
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
      this.ensureRunning();
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
      }
      if (this.muted && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      this.updateRadioHud();
    },

    cycleRadioStation() {
      this.ensureRunning();
      this.stationIdx = (this.stationIdx + 1) % this.stations.length;
      const st = this.stations[this.stationIdx];
      this.beatStep = 0;
      this.talkTimer = 0;
      if (this.ctx) {
        this.nextBeatTime = this.ctx.currentTime + 0.02;
      }
      this.playUiChime(st.id !== 'off');
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      this.updateRadioHud();
      if (st.id !== 'off' && !this.muted) {
        this.speakRadioSegment(st.style, true);
      }
    },

    buildShuffledDeck(length) {
      const arr = Array.from({ length }, (_, i) => i);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },

    pickNonRepeatingDjLine(style) {
      let pool;
      if (style === 'fourYears' || style === 'recap') {
        pool = this.fourYearsLines;
      } else if (style === 'selfExclusion') {
        pool = this.selfExclusionLines;
      } else {
        pool = this.djLines[style] || this.djLines.synth;
      }
      if (!pool || pool.length === 0) return '';
      if (pool.length === 1) return pool[0];

      let entry = this.djDecks[style];
      if (!entry || entry.poolRef !== pool || entry.pos >= entry.order.length) {
        const lastIdx = entry && entry.order.length > 0 ? entry.order[entry.order.length - 1] : -1;
        let nextOrder = this.buildShuffledDeck(pool.length);
        if (nextOrder.length > 1 && nextOrder[0] === lastIdx) {
          const swapIdx = 1 + Math.floor(Math.random() * (nextOrder.length - 1));
          [nextOrder[0], nextOrder[swapIdx]] = [nextOrder[swapIdx], nextOrder[0]];
        }
        entry = { poolRef: pool, order: nextOrder, pos: 0 };
        this.djDecks[style] = entry;
      }

      const idx = entry.order[entry.pos++];
      return pool[idx];
    },

    getStoryLine() {
      const S = GTA7.State || {};
      const p = S.player || {};
      const stage = this.getCurrentStoryStage();

      if (stage === 'post_credits') {
        return this.customSegments.postCreditsHero;
      }
      if (stage === 'prison_escape') {
        return this.customSegments.prisonEscapeBreaking;
      }
      if (stage === 'vinny_mission') {
        return this.customSegments.vinnyPickupUpdate;
      }

      const district = this.formatDistrictForSpeech(
        typeof GTA7.getDistrictName === 'function' ? GTA7.getDistrictName(p.x || 0, p.z || 0) : 'Downtown'
      );
      const storyObj = GTA7.Story;
      if (storyObj) {
        const activeText =
          storyObj.currentMissionText ||
          storyObj.activeMissionTitle ||
          (storyObj.currentMission && (storyObj.currentMission.title || storyObj.currentMission.summary)) ||
          (Array.isArray(storyObj.missions) && storyObj.missions.find((m) => m && !m.completed)?.title);
        if (activeText) {
          return this.sanitizeSpeechText(
            `Storyline Chronicles: Current objective in focus—${activeText}. Every move in ${district} raises the stakes.`
          );
        }
      }

      if (p.wantedLevel >= 4) {
        return `Storyline Chronicles: Heat is at ${p.wantedLevel} stars across ${district}—lying low or changing cover could turn the tide.`;
      }
      if ((p.money || 0) >= 50000) {
        return `Storyline Chronicles: Bankroll up to $${Number(p.money).toLocaleString()}—big money draws bigger eyes across the county.`;
      }
      return this.pickNonRepeatingDjLine('story');
    },

    getLiveNewsBulletin() {
      const S = GTA7.State || {};
      const p = S.player || {};
      const rawDistrict = typeof GTA7.getDistrictName === 'function' ? GTA7.getDistrictName(p.x || 0, p.z || 0) : 'Downtown';
      const district = this.formatDistrictForSpeech(rawDistrict);
      const v = p.inVehicle;
      const fireCar = Array.isArray(S.vehicles) ? S.vehicles.find((veh) => veh && veh.onFire && !veh.exploded) : null;
      const recentBoom = Date.now() - this.lastExplosionAt < 25000;
      const stage = this.getCurrentStoryStage();

      const candidates = [];

      if (stage === 'post_credits') {
        candidates.push({
          key: `post-credits-hero-${district}`,
          text: this.customSegments.postCreditsHero
        });
      } else if (stage === 'prison_escape') {
        candidates.push({
          key: `prison-escape-breaking-${district}`,
          text: this.customSegments.prisonEscapeBreaking
        });
      } else if (stage === 'vinny_mission') {
        candidates.push({
          key: `vinny-update-${district}`,
          text: this.customSegments.vinnyPickupUpdate
        });
      } else if (stage === 'start') {
        const weight = (p.money || 0) < 1000 ? 2 : 1;
        for (let i = 0; i < weight; i++) {
          candidates.push({
            key: `self-exclusion-ad-${district}-${i}`,
            text: this.pickNonRepeatingDjLine('selfExclusion')
          });
        }
      }

      if (recentBoom || fireCar) {
        candidates.push({
          key: `fire-${district}`,
          text: `Breaking News on one-oh-six point seven: Emergency crews are responding to a blaze and blast near ${district}.`
        });
      }

      if (p.wantedLevel >= 3) {
        candidates.push({
          key: `wanted-${p.wantedLevel}-${district}`,
          text: `Live News Alert: Law enforcement has escalated response to ${p.wantedLevel} stars around ${district}—drivers are urged to clear the lanes.`
        });
      } else if (p.wantedLevel > 0) {
        candidates.push({
          key: `wanted-${p.wantedLevel}-${district}`,
          text: `News Desk update: Active pursuit reported in ${district} with units on high alert.`
        });
      }

      if (v) {
        const isAir = ['plane', 'jet', 'helicopter'].includes(v.type);
        const vehName = this.sanitizeSpeechText(v.name || v.type);
        candidates.push({
          key: `veh-${v.type}-${district}`,
          text: isAir
            ? `Airspace Bulletin: Aircraft activity spotted above ${district}—control towers advise watching altitude over tall structures.`
            : `Road Report: High-speed movement logged in a ${vehName} through ${district}.`
        });
      }

      candidates.push({
        key: `dist-${district}`,
        text: `News from one-oh-six point seven: Activity in ${district} remains steady as local traffic and patrols roll through the sector.`
      });

      const fresh = candidates.filter((c) => !this.recentNewsKeys.includes(c.key));
      const pool = fresh.length > 0 ? fresh : candidates;
      const picked = pool[Math.floor(Math.random() * pool.length)];

      this.recentNewsKeys.push(picked.key);
      while (this.recentNewsKeys.length > 4) this.recentNewsKeys.shift();

      return this.sanitizeSpeechText(picked.text);
    },

    _speechQueueId: 0,

    speakQueuedLines(lines, rate = 1.02, pitch = 0.94, volume = 0.85) {
      if (this.muted || !('speechSynthesis' in window) || !Array.isArray(lines) || lines.length === 0) {
        return;
      }

      const queueId = ++this._speechQueueId;
      window.speechSynthesis.cancel();

      const speakAt = (idx) => {
        if (queueId !== this._speechQueueId || this.muted || idx >= lines.length) return;
        const text = this.sanitizeSpeechText(lines[idx]);
        if (!text) {
          speakAt(idx + 1);
          return;
        }

        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = rate;
        utter.pitch = pitch;
        utter.volume = volume;
        utter.onend = () => {
          if (queueId === this._speechQueueId) {
            speakAt(idx + 1);
          }
        };
        utter.onerror = () => {
          if (queueId === this._speechQueueId) {
            speakAt(idx + 1);
          }
        };
        window.speechSynthesis.speak(utter);
      };

      speakAt(0);
    },

    speakRadioSegment(style, isIntro = false, forceOnce = false) {
      if (this.muted || !('speechSynthesis' in window)) return;
      const isCustomSegment = Boolean(this.customSegments && this.customSegments[style]);

      if (window.speechSynthesis.speaking && !forceOnce && !isCustomSegment) return;
      if ((forceOnce || isCustomSegment) && window.speechSynthesis.speaking) {
        this._speechQueueId = (this._speechQueueId || 0) + 1;
        window.speechSynthesis.cancel();
      }

      const now = Date.now();
      if (!isIntro && !forceOnce && !isCustomSegment && now - this.lastSpokeAt < this.djCooldownMs) return;

      // Only play the 4-year recap ONCE
      if (style === 'fourYears') {
        if (this.playedStages.four_years) return;
        this.playedStages.four_years = true;
        this.lastSpokeAt = now;
        this.speakQueuedLines(this.fourYearsLines, 1.02, 0.94, 0.85);
        return;
      }

      const st = this.stations[this.stationIdx];
      let line = '';
      if (isCustomSegment) {
        line = this.customSegments[style];
      } else if (isIntro && st) {
        line = `Tuned to ${st.name}.`;
      } else if (style === 'story') {
        line = this.getStoryLine();
      } else if (style === 'news') {
        line = this.getLiveNewsBulletin();
      } else {
        line = this.pickNonRepeatingDjLine(style);
      }

      line = this.sanitizeSpeechText(line);
      if (!line) return;
      this.lastSpokeAt = now;
      const utter = new SpeechSynthesisUtterance(line);
      utter.rate = style === 'pirate' ? 1.14 : style === 'news' || isCustomSegment ? 1.08 : 1.02;
      utter.pitch = style === 'news' || isCustomSegment ? 0.96 : style === 'story' ? 0.94 : 1.05;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    },

    triggerTuneNote(t, stepDur, tune, step, ducked) {
      if (!this.ctx || !this.radioMusicGain) return;

      if (step % 8 === 0 || (tune.bassType === 'square' && step % 8 === 6)) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(tune.kickFreq, t);
        kick.frequency.exponentialRampToValueAtTime(36, t + 0.14);
        kg.gain.setValueAtTime(0.5 * ducked, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        kick.connect(kg);
        kg.connect(this.radioMusicGain);
        kick.start(t);
        kick.stop(t + 0.16);
      }

      if (step % 8 === 4) {
        const snr = this.ctx.createBufferSource();
        snr.buffer = this.noiseBuffer(0.11);
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(1650, t);
        const sg = this.ctx.createGain();
        sg.gain.setValueAtTime(0.24 * ducked, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        snr.connect(hp);
        hp.connect(sg);
        sg.connect(this.radioMusicGain);
        snr.start(t);
        snr.stop(t + 0.12);
      }

      if (step % 2 === 1) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer(0.045);
        const hpf = this.ctx.createBiquadFilter();
        hpf.type = 'highpass';
        hpf.frequency.setValueAtTime(5200, t);
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime((step % 4 === 3 ? 0.13 : 0.08) * ducked, t);
        hg.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        hat.connect(hpf);
        hpf.connect(hg);
        hg.connect(this.radioMusicGain);
        hat.start(t);
        hat.stop(t + 0.05);
      }

      const bassFreq = tune.bass[step % tune.bass.length];
      if (bassFreq > 0) {
        const bass = this.ctx.createOscillator();
        const bFilter = this.ctx.createBiquadFilter();
        const bg = this.ctx.createGain();
        bass.type = tune.bassType;
        bass.frequency.setValueAtTime(bassFreq, t);
        bFilter.type = 'lowpass';
        bFilter.frequency.setValueAtTime(bassFreq * 5.5, t);
        bFilter.frequency.exponentialRampToValueAtTime(bassFreq * 1.8, t + stepDur * 0.85);
        bg.gain.setValueAtTime(0.28 * ducked, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 0.92);
        bass.connect(bFilter);
        bFilter.connect(bg);
        bg.connect(this.radioMusicGain);
        bass.start(t);
        bass.stop(t + stepDur * 0.94);
      }

      const leadFreq = tune.lead[step % tune.lead.length];
      if (leadFreq > 0) {
        const lead = this.ctx.createOscillator();
        const lFilter = this.ctx.createBiquadFilter();
        const lg = this.ctx.createGain();
        lead.type = tune.leadType;
        lead.frequency.setValueAtTime(leadFreq, t);
        lFilter.type = 'lowpass';
        lFilter.frequency.setValueAtTime(3000, t);
        lg.gain.setValueAtTime(0.18 * ducked, t);
        lg.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 0.85);
        lead.connect(lFilter);
        lFilter.connect(lg);
        lg.connect(this.radioMusicGain);
        lead.start(t);
        lead.stop(t + stepDur * 0.88);
      }

      if (step % 8 === 0 && Array.isArray(tune.chordFreqs)) {
        const barShift = Math.floor(step / 8);
        const mult = barShift === 1 ? 0.7937 : barShift === 2 ? 1.1892 : barShift === 3 ? 0.8909 : 1.0;
        tune.chordFreqs.forEach((cf) => {
          const pad = this.ctx.createOscillator();
          const pg = this.ctx.createGain();
          pad.type = 'sine';
          pad.frequency.setValueAtTime(cf * mult, t);
          pg.gain.setValueAtTime(0.06 * ducked, t);
          pg.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 7.5);
          pad.connect(pg);
          pg.connect(this.radioMusicGain);
          pad.start(t);
          pad.stop(t + stepDur * 7.6);
        });
      }
    },

    checkLiveStoryOrNewsTrigger(p, district) {
      const st = this.stations[this.stationIdx];
      if (!st || !p.inVehicle || p.activeModal || this.muted) return;

      const storyObj = GTA7.Story;
      const storySnap = storyObj
        ? String(storyObj.currentMissionText || storyObj.activeMissionTitle || storyObj.currentStep || '')
        : '';

      if (storySnap && storySnap !== this.lastStorySnapshot) {
        this.lastStorySnapshot = storySnap;
        if (st.style === 'story' || st.style === 'news') {
          this.speakRadioSegment(st.style, false);
        }
      }

      if (district && district !== this.lastDistrict) {
        this.lastDistrict = district;
        if (st.style === 'news') {
          this.speakRadioSegment('news', false);
        }
      }
    },

    scheduleRadioBeat() {
      const S = GTA7.State;
      const p = S.player;
      const st = this.stations[this.stationIdx];

      if (!p.inVehicle || p.activeModal || !st || st.id === 'off' || this.muted) {
        if ('speechSynthesis' in window && window.speechSynthesis.speaking && !p.inVehicle && p.wantedLevel === 0) {
          this._speechQueueId = (this._speechQueueId || 0) + 1;
          window.speechSynthesis.cancel();
        }
        if (this.ctx) {
          this.nextBeatTime = this.ctx.currentTime + 0.04;
        }
        return;
      }

      if (!this.unlocked || !this.ctx) {
        this.init();
      }
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      if (this.nextBeatTime < this.ctx.currentTime - 0.05) {
        this.nextBeatTime = this.ctx.currentTime + 0.02;
      }

      this.talkTimer++;
      if (this.talkTimer > 950) {
        this.talkTimer = 0;
        this.speakRadioSegment(st.style, false);
      }

      const tune = this.tunes[st.style] || this.tunes.synth;
      if (!tune || st.bpm <= 0) return;

      const stepDur = 60 / st.bpm / 2;
      const ducked = 'speechSynthesis' in window && window.speechSynthesis.speaking ? 0.25 : 1.0;

      while (this.nextBeatTime < this.ctx.currentTime + 0.16) {
        const step = this.beatStep % 32;
        this.triggerTuneNote(this.nextBeatTime, stepDur, tune, step, ducked);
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
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const S = GTA7.State;
      const p = S.player;
      const k = S.keys || {};

      if (this.npcShoutCooldown > 0) this.npcShoutCooldown--;
      if (this.copShoutCooldown > 0) this.copShoutCooldown--;

      const district = typeof GTA7.getDistrictName === 'function' ? GTA7.getDistrictName(p.x, p.z) : '';
      const targetReverb = district === 'VICE-NEO DOWNTOWN' ? 0.38 : 0.1;
      this.reverbSend.gain.setTargetAtTime(targetReverb, this.ctx.currentTime, 0.2);

      const isNight = S.timeOfDay < 6 || S.timeOfDay >= 20;
      const nearSupermarket = Math.hypot(p.x - 0, p.z - -66) < 28;
      this.ambienceFilter.frequency.setTargetAtTime(nearSupermarket ? 120 : isNight ? 320 : 190, this.ctx.currentTime, 0.2);
      this.ambientGain.gain.setTargetAtTime(nearSupermarket ? 0.08 : 0.035, this.ctx.currentTime, 0.2);

      let enteredVehicleThisTick = false;
      if (p.inVehicle !== this.prevInVehicle) {
        this.playCarDoor(Boolean(p.inVehicle));
        if (p.inVehicle) {
          this.nextBeatTime = this.ctx.currentTime + 0.02;
          enteredVehicleThisTick = true;
        }
        this.prevInVehicle = p.inVehicle;
      }

      // Trigger each story radio beat ONCE when entering a car at that stage
      if (enteredVehicleThisTick && !p.activeModal) {
        const stage = this.getCurrentStoryStage();
        if (stage === 'four_years' && !this.playedStages.four_years) {
          const storyIdx = this.stations.findIndex((s) => s.id === 'story');
          if (storyIdx !== -1) this.stationIdx = storyIdx;
          this.updateRadioHud();
          this.speakRadioSegment('fourYears', false, true);
        } else if (stage === 'vinny_mission' && !this.playedStages.vinny_mission) {
          this.playedStages.vinny_mission = true;
          const storyIdx = this.stations.findIndex((s) => s.id === 'story');
          if (storyIdx !== -1) this.stationIdx = storyIdx;
          this.updateRadioHud();
          this.speakRadioSegment('vinnyPickupUpdate', false, true);
        } else if (stage === 'post_credits' && !this.playedStages.post_credits) {
          this.playedStages.post_credits = true;
          const newsIdx = this.stations.findIndex((s) => s.id === 'news');
          if (newsIdx !== -1) this.stationIdx = newsIdx;
          this.updateRadioHud();
          this.speakRadioSegment('postCreditsHero', false, true);
        }
      }

      if (p.parachuteOpen && !this.prevParachute) {
        this.playParachuteSnap();
      }
      this.prevParachute = p.parachuteOpen;

      if (p.currentWeapon !== this.prevWeapon) {
        this.playUiChime(true);
        this.prevWeapon = p.currentWeapon;
      }

      if (this.lastMoney !== null && p.money !== this.lastMoney) {
        this.playCashRegister();
      }
      this.lastMoney = p.money;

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

      if (p.isFreefalling && !p.activeModal) {
        const windVol = p.parachuteOpen ? 0.06 : Math.min(0.24, Math.abs(p.vy) * 0.12);
        this.windGain.gain.setTargetAtTime(windVol, this.ctx.currentTime, 0.08);
      } else {
        this.windGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
      }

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

      if (!p.inVehicle && !p.isFreefalling && !p.activeModal && p.walkCycle > 0) {
        const stepPhase = Math.floor(p.walkCycle / Math.PI);
        if (stepPhase !== this.lastStepTick) {
          this.lastStepTick = stepPhase;
          this.playFootstep();
        }
      }

      if (p.wantedLevel !== this.lastWantedLevel) {
        this.playUiChime(p.wantedLevel > this.lastWantedLevel);
        if (p.wantedLevel > this.lastWantedLevel && p.wantedLevel > 0) {
          this.copShoutCooldown = 380;
          this.playPoliceIntercom();
        }
        this.lastWantedLevel = p.wantedLevel;
      }

      this.checkLiveStoryOrNewsTrigger(p, district);
      this.scheduleRadioBeat();
      this.updateRadioHud();
    }
  };

  GTA7.Audio = AudioEngine;

  ['keydown', 'mousedown', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, () => AudioEngine.ensureRunning(), { passive: true });
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    const p = GTA7.State && GTA7.State.player;
    if (!p) return;

    if (k === 'm') {
      AudioEngine._speechQueueId = (AudioEngine._speechQueueId || 0) + 1;
      AudioEngine.toggleMute();
      return;
    }

    if (p.activeModal) return;

    if (k === 'v' && p.inVehicle) {
      AudioEngine._speechQueueId = (AudioEngine._speechQueueId || 0) + 1;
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
