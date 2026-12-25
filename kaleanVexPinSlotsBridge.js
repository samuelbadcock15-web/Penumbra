// kaleanVexPinSlotsBridge.js
// Drop-in integration layer for GTA 7 (Kalean Vex + Pin-Protected Slots)
window.GTA7 = window.GTA7 || {};

class KaleanVexPinSlotsBridge {
  constructor(options = {}) {
    this.onHudUpdate = options.onHudUpdate || (() => {});
    this.onToast = options.onToast || (() => {});
    this.onLockdown = options.onLockdown || (() => {});
    this.onMatAlert = options.onMatAlert || (() => {});

    this.state = {
      character: {
        name: 'Kalean Vex',
        dob: '1996-04-18',
        handle: 'kaleanvex',
        email: 'k.vance@penumbra-recon.qnt',
        hasHat: false,
        hasGlasses: false
      },
      wallet: {
        cash: 100,
        bank: 450,
        ewallet: 0,
        monthlyLimit28d: 100,
        monthlyDeposited28d: 0,
        limitLocked28d: false,
        guestVoucher: null
      },
      exclusion: {
        isExcluded: false,
        identityLocked: false,
        duration: '1 Year',
        expiryStr: '',
        localVenues: {
          currentSystem: false,
          luckyStar: false
        }
      },
      pinSession: {
        checkedIn: false,
        asMember: false,
        issuedPin: null,
        consumedOnce: false,
        expired: false,
        reentrySeconds: 0,
        boundSlot: null,
        unlocked: false,
        matPausedSlot: null,
        seatedSlot: null,
        secondsRemaining: 0,
        credits: 0
      },
      buddyDave: {
        phase: 'idle', // idle | comingOutside | waitingOutside | goingToKiosk | unlockingSlot | leaving
        saidNo: false,
        agreed: false,
        pendingTimer: 0
      },
      auditLog: []
    };
  }

  log(tag, detail, level = 'info') {
    this.state.auditLog.unshift({
      ts: new Date().toISOString().slice(11, 19),
      tag,
      detail,
      level
    });
  }

  // Call this from your GTA 7 scanner / kiosk / door triggers
  canPassScanner(source = 'Scanner') {
    const { hasHat, hasGlasses } = this.state.character;
    if (hasHat || hasGlasses) {
      this.onToast(`🚫 ${source}: Remove hat/sunglasses before biometric check.`);
      return false;
    }
    return true;
  }

  // Issue a fresh single-use PIN (30m timer starts on machine unlock, not check-in)
  checkIn(asMember = false, source = 'Kiosk') {
    if (!this.canPassScanner(source)) return { ok: false, reason: 'HEADWEAR' };

    if (this.state.exclusion.isExcluded || this.state.exclusion.identityLocked) {
      this.log('EXCLUDED_MATCH', `${source} blocked ${this.state.character.name}`, 'red');
      this.onLockdown(this.state.exclusion);
      return { ok: false, reason: 'EXCLUDED' };
    }

    const pin = String(Math.floor(1000 + Math.random() * 9000));
    this.state.pinSession = {
      checkedIn: true,
      asMember,
      issuedPin: pin,
      consumedOnce: false,
      expired: false,
      reentrySeconds: 0,
      boundSlot: null,
      unlocked: false,
      matPausedSlot: null,
      seatedSlot: null,
      secondsRemaining: 0,
      credits: this.state.pinSession.credits
    };

    this.log('PIN_ISSUED', `${source} issued ${pin} for ${this.state.character.name}`, 'green');
    this.onHudUpdate(this.getHudSnapshot());
    return { ok: true, pin };
  }

  unlockSlot(slotNumber, enteredPin) {
    const p = this.state.pinSession;
    if (p.expired || !p.issuedPin) return { ok: false, reason: 'EXPIRED' };
    if (p.consumedOnce && p.reentrySeconds <= 0) return { ok: false, reason: 'ALREADY_USED' };
    if (enteredPin !== p.issuedPin) return { ok: false, reason: 'BAD_PIN' };

    const wasReentry = p.consumedOnce && p.reentrySeconds > 0;
    p.boundSlot = slotNumber;
    p.unlocked = true;
    p.matPausedSlot = null;
    p.consumedOnce = true;
    p.reentrySeconds = 0;
    p.secondsRemaining = 30 * 60;

    if (wasReentry) {
      p.expired = true;
      p.issuedPin = null;
    }

    this.onHudUpdate(this.getHudSnapshot());
    return { ok: true, wasReentry };
  }

  // Activate S.A.S.E / Front-Desk self-exclusion across Kalean Vex's linked profile
  activateGlobalExclusion(duration = '1 Year', source = 'S.A.S.E') {
    const ex = this.state.exclusion;
    ex.isExcluded = true;
    ex.identityLocked = true;
    ex.duration = duration;

    // Refund member eWallet to cash if your game rules allow, or keep frozen
    if (this.state.wallet.ewallet > 0) {
      this.state.wallet.cash += this.state.wallet.ewallet;
      this.state.wallet.ewallet = 0;
    }

    this.state.pinSession.checkedIn = false;
    this.state.pinSession.unlocked = false;
    this.state.pinSession.issuedPin = null;
    this.state.pinSession.secondsRemaining = 0;

    this.log('SELF_EXCLUDED', `${source} (${duration}) for ${this.state.character.name}`, 'red');
    this.onLockdown(ex);
    this.onHudUpdate(this.getHudSnapshot());
  }

  // Call every frame from your GTA 7 tick loop (dt in seconds)
  tick(dt, playerOnMatSlotId = null) {
    const p = this.state.pinSession;

    // Weighted-mat pause & reception PC alert
    if (p.unlocked && p.boundSlot && playerOnMatSlotId !== p.boundSlot && p.seatedSlot !== p.boundSlot) {
      p.matPausedSlot = p.boundSlot;
      p.unlocked = false;
      this.onMatAlert({ slotNumber: p.boundSlot, profile: this.state.character });
      this.onHudUpdate(this.getHudSnapshot());
    } else if (p.matPausedSlot && playerOnMatSlotId === p.matPausedSlot) {
      p.matPausedSlot = null;
      p.unlocked = true;
      this.onHudUpdate(this.getHudSnapshot());
    }

    // 30-minute session countdown -> 120s re-entry window -> expiry
    if (p.unlocked && p.secondsRemaining > 0) {
      p.secondsRemaining = Math.max(0, p.secondsRemaining - dt);
      if (p.secondsRemaining === 0) {
        p.unlocked = false;
        p.reentrySeconds = 120;
        this.onToast('🔒 30-minute PIN session locked. Re-enter once within 2m.');
        this.onHudUpdate(this.getHudSnapshot());
      }
    } else if (!p.unlocked && p.reentrySeconds > 0) {
      p.reentrySeconds = Math.max(0, p.reentrySeconds - dt);
      if (p.reentrySeconds === 0) {
        p.expired = true;
        p.issuedPin = null;
        this.onHudUpdate(this.getHudSnapshot());
      }
    }
  }

  getHudSnapshot() {
    const p = this.state.pinSession;
    return {
      character: this.state.character.name,
      excluded: this.state.exclusion.isExcluded,
      unlocked: p.unlocked,
      matPausedSlot: p.matPausedSlot,
      secondsRemaining: p.secondsRemaining,
      issuedPin: p.issuedPin,
      expired: p.expired
    };
  }
}

window.GTA7.KaleanVexPinSlotsBridge = KaleanVexPinSlotsBridge;
