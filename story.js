window.GTA7 = window.GTA7 || {};

GTA7.initStoryTab = function () {
  if (document.getElementById('story-tab-btn')) return;

  // 1. Inject Story Modal & HUD Tab Styles
  const style = document.createElement('style');
  style.textContent = `
    #story-tab-btn {
      position: fixed;
      top: 18px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 25;
      pointer-events: auto;
      background: rgba(9, 15, 34, 0.88);
      border: 2px solid #38bdf8;
      color: #38bdf8;
      padding: 8px 18px;
      border-radius: 999px;
      font-family: 'Segoe UI', sans-serif;
      font-size: 12px;
      font-weight: 900;
      letter-spacing: 1.5px;
      cursor: pointer;
      box-shadow: 0 0 20px rgba(56, 189, 248, 0.35);
      transition: all 0.15s ease;
    }
    #story-tab-btn:hover {
      background: #38bdf8;
      color: #020308;
      transform: translateX(-50%) scale(1.05);
    }

    #story-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(2, 4, 12, 0.94);
      backdrop-filter: blur(10px);
      z-index: 75;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      pointer-events: auto;
      user-select: text;
    }
    #story-modal-overlay.open {
      display: flex;
    }
    .penumbra-story-card {
      background: #090e1c;
      border: 2px solid #38bdf8;
      border-radius: 12px;
      width: min(860px, 95vw);
      max-height: 85vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.95), 0 0 35px rgba(56, 189, 248, 0.25);
    }
    .penumbra-story-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      padding: 18px 26px;
      border-bottom: 1px solid #1e293b;
      background: #050812;
      border-radius: 10px 10px 0 0;
    }
    .penumbra-story-header h2 {
      font-family: 'Impact', 'Arial Black', sans-serif;
      font-size: 22px;
      letter-spacing: 2px;
      background: linear-gradient(90deg, #f43f5e, #38bdf8, #facc15);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .penumbra-story-actions {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .penumbra-listen-btn {
      background: #0284c7;
      color: #fff;
      border: none;
      padding: 7px 14px;
      border-radius: 5px;
      font-weight: 900;
      font-size: 12px;
      letter-spacing: 1px;
      cursor: pointer;
    }
    .penumbra-listen-btn:hover { background: #0369a1; }
    .penumbra-listen-btn.speaking {
      background: #facc15;
      color: #020308;
    }
    .penumbra-close-story {
      background: #f43f5e;
      color: #fff;
      border: none;
      padding: 7px 14px;
      border-radius: 5px;
      font-weight: 900;
      font-size: 12px;
      letter-spacing: 1px;
      cursor: pointer;
    }
    .penumbra-close-story:hover { background: #e11d48; }

    .penumbra-story-body {
      padding: 24px 28px;
      overflow-y: auto;
      line-height: 1.65;
      color: #cbd5e1;
      font-size: 15px;
    }
    .penumbra-story-body::-webkit-scrollbar { width: 8px; }
    .penumbra-story-body::-webkit-scrollbar-track { background: #050812; }
    .penumbra-story-body::-webkit-scrollbar-thumb { background: #334155; border-radius: 4px; }
    .penumbra-story-body h3 {
      font-family: 'Impact', 'Arial Black', sans-serif;
      font-size: 20px;
      letter-spacing: 1.5px;
      color: #facc15;
      margin: 24px 0 8px 0;
      border-bottom: 1px solid rgba(250, 204, 21, 0.25);
      padding-bottom: 4px;
      border-radius: 4px;
    }
    .penumbra-story-body h3:first-child { margin-top: 0; }
    .penumbra-story-body p {
      margin-bottom: 14px;
      padding: 4px 8px;
      border-radius: 4px;
      transition: background 0.2s ease;
    }
    .penumbra-story-body .hook-question {
      font-size: 18px;
      font-weight: 800;
      color: #38bdf8;
      margin: 22px 0 14px 0;
      padding: 12px 16px;
      background: rgba(56, 189, 248, 0.1);
      border-left: 4px solid #38bdf8;
      border-radius: 4px;
    }
    .penumbra-story-body ul {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 10px;
      margin-top: 10px;
    }
    .penumbra-story-body li {
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid #1e293b;
      border-left: 3px solid #f43f5e;
      padding: 10px 14px;
      border-radius: 6px;
      font-weight: 600;
      color: #f8fafc;
      font-size: 14px;
      cursor: pointer;
      transition: border-color 0.15s ease, transform 0.1s ease, background 0.15s ease;
    }
    .penumbra-story-body li:hover {
      border-color: #38bdf8;
      background: rgba(30, 41, 59, 0.95);
      transform: translateX(3px);
    }
  `;
  document.head.appendChild(style);

  // 2. Add the "STORY" Tab Button on the Main HUD
  const tabBtn = document.createElement('button');
  tabBtn.id = 'story-tab-btn';
  tabBtn.textContent = '📖';
  const hud = document.getElementById('hud');
  (hud || document.body).appendChild(tabBtn);

  // 3. Build the Full Story & Dossier Modal
  const overlay = document.createElement('div');
  overlay.id = 'story-modal-overlay';
  overlay.innerHTML = `
    <div class="penumbra-story-card">
      <div class="penumbra-story-header">
        <h2>KALEAN VEX: ALL IN — FULL STORY &amp; DOSSIER</h2>
        <div class="penumbra-story-actions">
          <button class="penumbra-listen-btn" id="btn-penumbra-read-story">🔊 LISTEN TO STORY</button>
          <button class="penumbra-close-story" id="btn-penumbra-close-story">✕ CLOSE [ESC]</button>
        </div>
      </div>
      <div class="penumbra-story-body" id="penumbra-story-body">
        <h3>PROLOGUE: THE NIGHT SHIFT</h3>
        <p>Officer Kalean Vex (Badge #412) and his partner and best friend, Officer Marcus Vance, are two hours from the end of a quiet graveyard shift cruising through the neon-lit rain of Vice-Neo Downtown. Marcus is trying to talk Kalean into placing a fifty-dollar bet on a mudder at Leonida Downs, while Kalean rolls a tarnished silver poker chip—his only lucky charm—across his knuckles, insisting he wants to get home before his wife, Maya, falls asleep.</p>
        <p>The cruiser's radio erupts with a priority 10-34 dispatch: armed terrorists led by Viktor Kane have breached Starlight Plaza Tower and strapped a titanium explosive charge to the lobby's central support column. Kalean hits the sirens, fishtails through the wet streets, and arrives three minutes ahead of SWAT. Outgunned on the marble concourse, Kalean vaults over the cruiser hood, cuts through Kane's shooters, and tackles Kane beside the ticking bomb. Kane strikes Kalean across the temple with an SMG and retreats into the stairwell. With two seconds left on the clock, Kalean grabs the briefcase, hurls it down the reinforced stairwell shaft, and dives behind the reception desk.</p>
        <p>The blast blows out the lobby windows and brings a steel ceiling girder crashing down across Kalean's leg. Bleeding on the marble floor as Marcus kneels beside him, Kalean watches SWAT drag a handcuffed Viktor Kane past him through the smoke. Kane locks eyes with Kalean and promises they will be in touch.</p>

        <h3>ACT I: HOUSE MONEY &amp; THE ULTIMATUM</h3>
        <p><strong>Four Years Later.</strong><br/>
        Kalean is hailed as a city hero, but the blast shattered his knee, ending his SWAT career and forcing him into a quiet desk role. Suffering from chronic pain and missing the adrenaline of the street, Kalean develops a severe underground gambling addiction—chasing high-stakes poker and off-track markers in the basement parlors beneath The Royal Mirage Casino.</p>
        <p>One rainy night, Kalean loses his final stack—including his silver LSPD lucky chip—to a ruthless local loan shark named Vinny "The Clock" Moretti, leaving Kalean $85,000 in debt with forty-eight hours to pay before Vinny comes after Maya, who has moved into a separate apartment due to Kalean's spiral.</p>
        <p>Before Kalean can react, a burner phone rings on the bar. On the line is Viktor Kane, calling from inside Tartarus Supermax Penitentiary—an inescapable, storm-lashed island fortress. Kane's outside cell has kidnapped Maya. Their demand is simple: infiltrate Tartarus during tonight's midnight prisoner transfer and break Kane out, or Maya dies.</p>

        <h3>ACT II: THE BOTCHED BREAKOUT &amp; THE VERDICT</h3>
        <p>Kalean goes off-grid. Using a stolen SWAT keycard, a suppressed rifle, and bolt cutters, he crushes his ringing phone—ignoring an incoming call from Marcus, now a decorated detective—and smashes a stolen black sedan straight through the perimeter gates of Tartarus Supermax.</p>
        <p>Fighting a desperate three-way battle through darkened cell blocks—using non-lethal takedowns and flashbangs to avoid killing fellow officers while fending off rioting general-population inmates—Kalean reaches Cell Block D and frees Viktor Kane.</p>
        <p>As they reach the extraction dock, Kane springs a trap. Triggering an emergency bulkhead lockdown, Kane slips away onto a waiting speedboat into the fog, leaving Kalean trapped alone in a smoke-filled corridor holding a smoking weapon. Seconds later, SWAT breaches the room—led by Detective Marcus Vance. Shocked and heartbroken at what looks like pure treason, Marcus slaps the cuffs on his best friend personally.</p>
        <p><strong>The Trial:</strong> In a packed Vice-Neo courtroom, Kalean faces life without parole for aiding a terrorist escape and assaulting federal officers. Because Kane's crew threatened to execute Maya the second the police or press learned of the kidnapping, Kalean is forced to sit in complete silence on the stand. The prosecution delivers the knockout blow: bank records and markers exposing Kalean's $85,000 gambling debt to Vinny Moretti. To the judge, the jury, and a devastated Marcus, the motive is airtight—a decorated cop sold out his badge to pay off bookies. Kalean is sentenced to life in Tartarus Supermax.</p>

        <h3>ACT III: HARD TIME &amp; THE SELF-BREAKOUT</h3>
        <p>Thrown into the maximum-security wing of Tartarus as a disgraced cop, Kalean has a target on his back from both sides: the guards treat him as a traitor to the badge, and the inmates want to kill a former officer.</p>
        <p>After surviving brutal yard ambushes, shakedowns, and solitary confinement, Kalean forms an uneasy alliance with Dante "Jacks" Mercer, a sharp-tongued convicted safecracker and former bookie who knows Viktor Kane's underworld network. When a smuggled message reveals that Kane is preparing to move—and execute—Maya once his crew finishes a retaliatory strike in Vice-Neo, Kalean and Dante engineer a second, impossible breakout: using prison maintenance shafts, a staged boiler overload, and stolen guard uniforms to break themselves out into the freezing bay.</p>

        <h3>ACT IV: THE MANHUNT</h3>
        <p>Back on the neon streets of Vice-Neo as Public Enemy Number One, Kalean is hunted relentlessly by Marcus Vance's task force. Because they trained together for a decade, Marcus predicts Kalean's standard police safehouses and habits—forcing Kalean to go underground, shaking down his old gambling dens and Vinny Moretti's backroom parlors for untraceable weapons, fake credentials, and the location of Kane's stronghold.</p>
        <p>When Marcus raids a betting parlor minutes after Kalean leaves and realizes Kalean took intel instead of the $100,000 sitting open in the safe, the first crack forms in Marcus's certainty that Kalean did this for money.</p>
        <p>Kalean tracks Viktor Kane and Maya to the top floors of the newly rebuilt Starlight Plaza Tower—now locked down by Kane's mercenaries with signal jammers and perimeter explosives, sealing SWAT out. Injured, limping on his bad knee, and armed only with scavenged gear, Kalean goes full <em>"House rules just changed, motherf***er."</em>—crawling through HVAC shafts, rigging improvised traps, and dismantling Kane's mercenaries floor by floor while Marcus's SWAT choppers circle outside with shoot-to-kill orders.</p>

        <div class="hook-question">Will Kalean rescue Maya and save not only Vice-Neo but himself?</div>

        <h3>POSSIBLE THINGS HE MAY SAY... (CLICK TO HEAR)</h3>
        <ul>
          <li>"House rules just changed, motherf***er."</li>
          <li>"No backup. No chips. All in."</li>
          <li>"You shouldn't have dealt me in, Viktor."</li>
          <li>"Time to cash out."</li>
          <li>"Read 'em and bleed."</li>
          <li>"Tell SWAT to stay outside, Marcus—the table's full."</li>
          <li>"Put fifty bucks on me walking out the front door."</li>
          <li>"I'm not running from you, brother. I'm running out of time."</li>
          <li>"Check the safe at Moretti's, Marcus. Tell me if I took a single dime."</li>
          <li>"Bad knees, worse temper."</li>
          <li>"House always wins? Not tonight."</li>
          <li>"That's a bad beat."</li>
          <li>"Should've folded."</li>
          <li>"Never bet against a guy with nothing left to lose."</li>
          <li>"I spent four years losing everything at the tables, Maya. I'm not losing you."</li>
          <li>"Keep the chip. I'm done playing."</li>
        </ul>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const readBtn = document.getElementById('btn-penumbra-read-story');
  const closeBtn = document.getElementById('btn-penumbra-close-story');
  const storyBody = document.getElementById('penumbra-story-body');
  let isReading = false;

  function stopNarration() {
    isReading = false;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    readBtn.textContent = '🔊 LISTEN TO STORY';
    readBtn.classList.remove('speaking');
    storyBody.querySelectorAll('p, h3, .hook-question').forEach((el) => {
      el.style.background = '';
    });
  }

  function readAloud() {
    if (!('speechSynthesis' in window)) return;
    if (isReading) {
      stopNarration();
      return;
    }

    isReading = true;
    readBtn.textContent = '⏹ STOP READING';
    readBtn.classList.add('speaking');

    const blocks = Array.from(
      storyBody.querySelectorAll('h3:not(:last-of-type), p, .hook-question')
    );
    let idx = 0;

    function speakNext() {
      if (!isReading || idx >= blocks.length) {
        stopNarration();
        return;
      }

      blocks.forEach((b) => (b.style.background = ''));
      const el = blocks[idx];
      el.style.background = 'rgba(56, 189, 248, 0.16)';
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      const clean = el.textContent.replace(/motherf\*\*\*er/gi, 'motherfucker');
      const u = new SpeechSynthesisUtterance(clean);
      u.pitch = el.tagName === 'H3' ? 0.68 : 0.82;
      u.rate = 0.98;
      u.onend = () => {
        idx++;
        speakNext();
      };
      u.onerror = () => stopNarration();

      window.speechSynthesis.cancel();
      speakNext();
    }

    window.speechSynthesis.cancel();
    speakNext();
  }

  function toggleStoryModal(forceState) {
    const isOpen = typeof forceState === 'boolean' ? forceState : !overlay.classList.contains('open');
    overlay.classList.toggle('open', isOpen);
    if (GTA7.State && GTA7.State.player) {
      GTA7.State.player.activeModal = isOpen ? 'story' : null;
    }
    if (!isOpen) stopNarration();
  }

  tabBtn.addEventListener('click', () => toggleStoryModal(true));
  closeBtn.addEventListener('click', () => toggleStoryModal(false));
  readBtn.addEventListener('click', readAloud);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) toggleStoryModal(false);
  });

  // Click any catchphrase to hear Kalean say it
  storyBody.querySelectorAll('li').forEach((item) => {
    item.title = 'Click to hear line';
    item.addEventListener('click', () => {
      if (!('speechSynthesis' in window)) return;
      stopNarration();
      window.speechSynthesis.cancel();
      const line = item.textContent.replace(/motherf\*\*\*er/gi, 'motherfucker');
      const u = new SpeechSynthesisUtterance(line);
      u.pitch = 0.75;
      u.rate = 0.96;
      window.speechSynthesis.speak(u);
    });
  });

  // Keyboard shortcut: [J] to toggle Story, [ESC] to close
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'j') {
      const p = GTA7.State && GTA7.State.player;
      if (!p || !p.activeModal || p.activeModal === 'story') {
        toggleStoryModal();
      }
    } else if (e.key === 'Escape' && overlay.classList.contains('open')) {
      toggleStoryModal(false);
    }
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', GTA7.initStoryTab);
} else {
  GTA7.initStoryTab();
}
