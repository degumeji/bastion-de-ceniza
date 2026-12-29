(() => {
  'use strict';

  const W = 960;
  const H = 540;
  const FIXED_DT = 1 / 60;

  // Optional gothic painted backdrops (browser-only; graceful procedural fallback while loading)
  const BACKDROPS = { castle: null, storm: null, eclipse: null };
  if (typeof Image !== 'undefined') {
    for (const [key, src] of [['castle', 'bg_castle.jpg'], ['storm', 'bg_storm.jpg'], ['eclipse', 'bg_eclipse.jpg']]) {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      BACKDROPS[key] = img;
    }
  }

  const RECORD_KEY = 'bastion_ceniza_best_v1';
  function loadBestRecord() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(RECORD_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.bestTime === 'number' ? parsed : null;
    } catch (_) {
      return null;
    }
  }
  function saveBestRecord(rec) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(RECORD_KEY, JSON.stringify(rec));
    } catch (_) {}
  }
  function formatRunTime(sec) {
    const t = Math.max(0, sec || 0);
    const mins = Math.floor(t / 60);
    const rem = t - mins * 60;
    const whole = Math.floor(rem);
    const tenths = Math.floor((rem - whole) * 10);
    return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
  }
  function computeFinalRank(run) {
    if (run.hitsTaken === 0 && run.time <= 180) return { rank: 'SSS', color: '#ff4252', label: 'LEYENDA INTOCABLE' };
    if (run.hitsTaken === 0) return { rank: 'SS', color: '#ff7038', label: 'SIN RECIBIR DAÑO' };
    if (run.hitsTaken <= 1 && run.time <= 210) return { rank: 'S', color: '#ffae38', label: 'CABALLERO SUPREMO' };
    if (run.hitsTaken <= 1 || run.time <= 220) return { rank: 'A', color: '#f2df74', label: 'MAESTRO DE LA LUZ' };
    return { rank: 'B', color: '#9be8ff', label: 'SUPERVIVIENTE DEL BASTIÓN' };
  }

  const ROOMS = [
    // Room 0: Antesala del Castillo (short onboarding hall: small lava jump + 2 skeletal guards)
    {
      name: 'ANTESALA DEL CASTILLO',
      theme: 'castle',
      bossKind: null,
      solids: [
        { x: 0, y: 390, w: 325, h: 150, kind: 'stone' },
        { x: 445, y: 390, w: 515, h: 150, kind: 'stone' },
        { x: 325, y: 472, w: 120, h: 68, kind: 'pit' },
        { x: 560, y: 292, w: 130, h: 18, kind: 'ledge' },
        { x: -24, y: 0, w: 24, h: H, kind: 'wall' },
        { x: W, y: 0, w: 24, h: H, kind: 'wall' },
        { x: 0, y: -24, w: W, h: 24, kind: 'wall' },
      ],
      lava: { x: 325, y: 448, w: 120, h: 92 },
      door: { x: 892, y: 266, w: 46, h: 124 },
      torches: [{ x: 74, y: 248 }, { x: 248, y: 274 }, { x: 520, y: 248 }, { x: 806, y: 248 }],
    },
    // Room 1: Salón de Ceniza (Boss 1 — Caballero de las Cenizas -> Fakeout -> Berserker)
    {
      name: 'SALÓN DE CENIZA',
      theme: 'castle',
      bossKind: 'ash',
      solids: [
        { x: 0, y: 390, w: 365, h: 150, kind: 'stone' },
        { x: 555, y: 390, w: 405, h: 150, kind: 'stone' },
        { x: 365, y: 472, w: 190, h: 68, kind: 'pit' },
        { x: 90, y: 292, w: 115, h: 18, kind: 'ledge' },
        { x: 725, y: 292, w: 105, h: 18, kind: 'ledge' },
        { x: -24, y: 0, w: 24, h: H, kind: 'wall' },
        { x: W, y: 0, w: 24, h: H, kind: 'wall' },
        { x: 0, y: -24, w: W, h: 24, kind: 'wall' },
      ],
      lava: { x: 365, y: 448, w: 190, h: 92 },
      door: { x: 892, y: 266, w: 46, h: 124 },
      torches: [{ x: 64, y: 248 }, { x: 236, y: 282 }, { x: 608, y: 242 }, { x: 806, y: 248 }],
    },
    // Room 2: Almenas de la Tormenta (climb gothic stone stairs onto storm rooftop -> 2-phase Lightning Boss!)
    {
      name: 'ALMENAS DE LA TORMENTA',
      theme: 'storm',
      bossKind: 'storm',
      solids: [
        // Castle stairwell rising from lower stone landing onto the stormy rooftop
        { x: 0, y: 444, w: 92, h: 96, kind: 'stair' },
        { x: 92, y: 426, w: 42, h: 114, kind: 'stair' },
        { x: 134, y: 408, w: 42, h: 132, kind: 'stair' },
        { x: 176, y: 390, w: 784, h: 150, kind: 'stone' },
        { x: 240, y: 288, w: 125, h: 18, kind: 'ledge' },
        { x: 675, y: 288, w: 125, h: 18, kind: 'ledge' },
        { x: -24, y: 0, w: 24, h: H, kind: 'wall' },
        { x: W, y: 0, w: 24, h: H, kind: 'wall' },
        { x: 0, y: -24, w: W, h: 24, kind: 'wall' },
      ],
      lava: null,
      door: { x: 892, y: 266, w: 46, h: 124 },
      torches: [{ x: 204, y: 256 }, { x: 836, y: 256 }],
    },
    // Room 3: Catacumbas de Obsidiana (multi-tier lava gauntlet with Shield Knights & Elevated Archers!)
    {
      name: 'CATACUMBAS DE OBSIDIANA',
      theme: 'catacombs',
      bossKind: null,
      solids: [
        { x: 0, y: 390, w: 235, h: 150, kind: 'stone' },
        { x: 235, y: 472, w: 120, h: 68, kind: 'pit' },
        { x: 355, y: 390, w: 220, h: 150, kind: 'stone' },
        { x: 575, y: 472, w: 115, h: 68, kind: 'pit' },
        { x: 690, y: 390, w: 270, h: 150, kind: 'stone' },
        { x: 255, y: 288, w: 120, h: 18, kind: 'ledge' },
        { x: 615, y: 268, w: 130, h: 18, kind: 'ledge' },
        { x: -24, y: 0, w: 24, h: H, kind: 'wall' },
        { x: W, y: 0, w: 24, h: H, kind: 'wall' },
        { x: 0, y: -24, w: W, h: 24, kind: 'wall' },
      ],
      lava: { x: 235, y: 448, w: 120, h: 92 },
      lavas: [
        { x: 235, y: 448, w: 120, h: 92 },
        { x: 575, y: 448, w: 115, h: 92 },
      ],
      door: { x: 892, y: 266, w: 46, h: 124 },
      torches: [{ x: 76, y: 248 }, { x: 465, y: 248 }, { x: 816, y: 248 }],
    },
    // Room 4: Santuario del Eclipse (Boss 3 — Soberano del Vacío: teleporting shadow blade sovereign!)
    {
      name: 'SANTUARIO DEL ECLIPSE',
      theme: 'eclipse',
      bossKind: 'void',
      solids: [
        { x: 0, y: 390, w: 960, h: 150, kind: 'stone' },
        { x: 125, y: 288, w: 125, h: 18, kind: 'ledge' },
        { x: 705, y: 288, w: 125, h: 18, kind: 'ledge' },
        { x: -24, y: 0, w: 24, h: H, kind: 'wall' },
        { x: W, y: 0, w: 24, h: H, kind: 'wall' },
        { x: 0, y: -24, w: W, h: 24, kind: 'wall' },
      ],
      lava: null,
      door: { x: 892, y: 266, w: 46, h: 124 },
      torches: [{ x: 120, y: 244 }, { x: 480, y: 236 }, { x: 840, y: 244 }],
    },
  ];
  const ROOM = ROOMS[1];

  function getRoom(state) {
    return ROOMS[state.roomIndex] || ROOMS[1];
  }

  function getLavas(room) {
    if (room.lavas) return room.lavas;
    return room.lava ? [room.lava] : [];
  }

  const CFG = {
    gravity: 1480,
    maxFall: 760,
    runSpeed: 285,
    jumpVel: -545,
    pogoVel: -475,
    jumpCut: 0.48,
    coyoteTime: 0.1,
    jumpBuffer: 0.12,
    rollSpeed: 425,
    rollDuration: 0.26,
    rollCooldown: 0.48,
    stormRollCooldown: 0.28,
    slashDuration: 0.17,
    slashCooldown: 0.18,
    comboWindow: 0.48,
    slashDamage: 2,
    slashFinisherBonus: 1,
    slashFireBonus: 1,
    arrowSpeed: 640,
    arrowLift: -42,
    arrowGravity: 155,
    arrowDamage: 1,
    arrowFireBonus: 1,
    bowDrawTime: 0.28,
    bowReleaseVisual: 0.14,
    arrowCooldown: 0.22,
    fireDuration: 3.0,
    fireCooldown: 3.0,
    ascendDuration: 2.1,
    transformBlastRadius: 165,
    invulnTime: 0.65,
    leftLedgeMinX: 22,
    leftLedgeMaxX: 296,
    rightLedgeMinX: 560,
    rightLedgeMaxX: 830,
  };

  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Gothic Boss Music Sequencer + Tactile Web Audio SFX (zero external audio files)
  function createAudio() {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let muted = false;
    let mode = 'none'; // 'none' | 'menu' | 'boss1' | 'berserk'
    let stepIdx = 0;
    let nextTime = 0;
    let timerId = null;

    // Local MP3 tracks beside index.html (falls back to built-in synth if a file is missing)
    const tracks = {};
    if (typeof Audio !== 'undefined') {
      const files = { menu: 'menu.mp3', boss1: 'boss1.mp3', berserk: 'berserk.mp3' };
      for (const [key, src] of Object.entries(files)) {
        const el = new Audio(src);
        el.loop = true;
        el.preload = 'auto';
        el.volume = key === 'menu' ? 0.42 : 0.5;
        const entry = { el, failed: false, playing: false };
        el.addEventListener('error', () => { entry.failed = true; entry.playing = false; });
        tracks[key] = entry;
      }
    }

    function stopAllTracks(exceptKey = null) {
      for (const [key, tr] of Object.entries(tracks)) {
        if (key === exceptKey) continue;
        tr.el.pause();
        tr.el.currentTime = 0;
        tr.playing = false;
      }
    }

    // D Phrygian / Harmonic Minor boss theme (Castlevania / Dark Souls gothic feel)
    const HZ = {
      A1: 55.0, Bb1: 58.27, C2: 65.41, Cs2: 69.3, D2: 73.42, Eb2: 77.78, F2: 87.31, G2: 98.0, A2: 110.0,
      D3: 146.83, Eb3: 155.56, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, Cs4: 277.18,
      D4: 293.66, Eb4: 311.13, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, Cs5: 554.37, D5: 587.33,
    };

    const BASS_1 = [
      'D2', 'D2', 'D2', 'Eb2', 'D2', 'D2', 'C2', 'D2',
      'Bb1', 'Bb1', 'Bb1', 'C2', 'A1', 'A1', 'Cs2', 'A1',
    ];
    const LEAD_1 = [
      'D4', null, 'F4', 'A4', 'Bb4', null, 'A4', 'G4',
      'F4', null, 'Eb4', 'D4', 'Cs4', null, 'A3', null,
    ];
    const BASS_2 = [
      'D2', 'D2', 'F2', 'D2', 'Eb2', 'D2', 'G2', 'F2',
      'Bb1', 'D2', 'C2', 'Eb2', 'A1', 'Cs2', 'A2', 'G2',
    ];
    const LEAD_2 = [
      'D5', 'Bb4', 'A4', 'G4', 'F4', 'A4', 'Bb4', 'D5',
      'Cs5', 'A4', 'Bb4', 'G4', 'A4', 'F4', 'Eb4', 'Cs4',
    ];

    function unlock() {
      if (ctx || typeof window === 'undefined') return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.45;
      master.connect(ctx.destination);

      // Small noise buffer for war drums, stone footsteps & lava crackle
      const len = Math.floor(ctx.sampleRate * 0.25);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      nextTime = ctx.currentTime + 0.05;
      timerId = setInterval(scheduleMusic, 55);
    }

    function playNote(freq, start, dur, type, vol, cutoff = 1800) {
      if (!ctx || !master || !freq) return;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(master);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }

    function playDrum(start, isKick, vol) {
      if (!ctx || !master) return;
      if (isKick) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, start);
        osc.frequency.exponentialRampToValueAtTime(34, start + 0.14);
        g.gain.setValueAtTime(vol, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 0.17);
      } else if (noiseBuf) {
        const src = ctx.createBufferSource();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        src.buffer = noiseBuf;
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(1400, start);
        g.gain.setValueAtTime(vol, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
        src.connect(flt);
        flt.connect(g);
        g.connect(master);
        src.start(start);
        src.stop(start + 0.12);
      }
    }

    function scheduleMusic() {
      if (!ctx || mode === 'none' || mode === 'menu') return;
      const tr = tracks[mode];
      if (tr && !tr.failed && tr.playing) return; // local MP3 is active for this mode
      if (ctx.state === 'suspended') return;
      const isBerserk = mode === 'berserk';
      const stepDur = isBerserk ? (60 / 166) / 2 : (60 / 132) / 2; // driving 8th notes
      if (nextTime < ctx.currentTime - 0.15) nextTime = ctx.currentTime + 0.03;

      while (nextTime < ctx.currentTime + 0.14) {
        const idx = stepIdx % 16;
        const bassNote = HZ[(isBerserk ? BASS_2 : BASS_1)[idx]];
        const leadNote = HZ[(isBerserk ? LEAD_2 : LEAD_1)[idx]];

        // Cathedral organ bass ostinato (deep saw + sub triangle)
        playNote(bassNote, nextTime, stepDur * 0.92, 'sawtooth', isBerserk ? 0.14 : 0.12, isBerserk ? 760 : 520);
        playNote(bassNote * 0.5, nextTime, stepDur * 0.95, 'triangle', 0.11, 320);

        // Gothic organ / choir lead
        if (leadNote) {
          const leadDur = isBerserk ? stepDur * 0.95 : stepDur * 1.7;
          playNote(leadNote, nextTime, leadDur, 'sawtooth', isBerserk ? 0.095 : 0.075, isBerserk ? 2400 : 1500);
          playNote(leadNote * 1.004, nextTime, leadDur, 'triangle', 0.055, 1900);
        }

        // War drums (heavier double-kick in Berserker mode)
        if (idx % 4 === 0 || (isBerserk && (idx === 2 || idx === 10 || idx === 14))) {
          playDrum(nextTime, true, isBerserk ? 0.28 : 0.22);
        }
        if (idx % 4 === 2 || (isBerserk && idx % 2 === 1)) {
          playDrum(nextTime, false, idx % 4 === 2 ? 0.12 : 0.045);
        }

        nextTime += stepDur;
        stepIdx = (stepIdx + 1) % 16;
      }
    }

    function setMusic(nextMode, forceRestart = false) {
      if (!forceRestart && mode === nextMode) {
        const cur = tracks[mode];
        if (cur && !cur.failed && cur.el.paused && !muted) {
          cur.el.play().then(() => { cur.playing = true; }).catch(() => {});
        }
        return;
      }
      mode = nextMode;
      stepIdx = 0;
      if (ctx) nextTime = ctx.currentTime + 0.04;
      stopAllTracks(mode);

      const tr = tracks[mode];
      if (tr && !tr.failed) {
        tr.el.muted = muted;
        tr.el.currentTime = 0;
        tr.playing = true;
        tr.el.play().catch(() => { tr.playing = false; });
      }
    }

    function toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.45;
      for (const tr of Object.values(tracks)) tr.el.muted = muted;
      return muted;
    }

    function tone(freq, endFreq, dur, type, vol) {
      if (!ctx || !master) return;
      try {
        if (ctx.state === 'suspended') ctx.resume();
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + dur);
      } catch (_) {}
    }

    function noiseBurst(dur, freq, vol) {
      if (!ctx || !master || !noiseBuf) return;
      try {
        if (ctx.state === 'suspended') ctx.resume();
        const t = ctx.currentTime;
        const src = ctx.createBufferSource();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        src.buffer = noiseBuf;
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(master);
        src.start(t);
        src.stop(t + dur + 0.01);
      } catch (_) {}
    }

    return {
      unlock,
      setMusic,
      toggleMute,
      isMuted: () => muted,
      slash: () => { tone(520, 170, 0.09, 'sawtooth', 0.14); noiseBurst(0.07, 1900, 0.09); },
      slashHeavy: () => { tone(360, 95, 0.17, 'sawtooth', 0.2); noiseBurst(0.14, 1200, 0.14); },
      clash: () => { tone(1480, 820, 0.16, 'triangle', 0.24); tone(2120, 1240, 0.12, 'sine', 0.14); },
      pogo: () => tone(740, 1120, 0.09, 'triangle', 0.16),
      bowDraw: () => tone(190, 310, 0.12, 'triangle', 0.08),
      bow: () => tone(290, 620, 0.09, 'triangle', 0.15),
      fire: () => { tone(210, 68, 0.22, 'sawtooth', 0.16); noiseBurst(0.18, 650, 0.12); },
      hit: () => { tone(190, 52, 0.13, 'sawtooth', 0.22); noiseBurst(0.08, 900, 0.12); },
      hurt: () => tone(160, 46, 0.24, 'sawtooth', 0.24),
      dash: () => { tone(280, 110, 0.1, 'triangle', 0.11); noiseBurst(0.08, 900, 0.07); },
      step: () => noiseBurst(0.04, 520, 0.045),
      lavaPop: () => tone(150, 80, 0.09, 'sine', 0.04),
      powerup: () => { tone(330, 660, 0.35, 'triangle', 0.18); tone(440, 880, 0.42, 'sine', 0.14); },
      denied: () => tone(150, 115, 0.09, 'triangle', 0.1),
      unlockDoor: () => tone(95, 220, 0.5, 'sawtooth', 0.16),
      victory: () => {
        if (!ctx || !master) return;
        const t = ctx.currentTime;
        [293.66, 369.99, 440.0, 587.33].forEach((f, i) => playNote(f, t + i * 0.1, 0.9, 'triangle', 0.12, 2200));
      },
      dread: () => {
        tone(110, 82, 0.85, 'sawtooth', 0.16);
        tone(155, 116, 0.85, 'triangle', 0.13);
      },
      roar: () => {
        tone(145, 38, 0.72, 'sawtooth', 0.26);
        tone(92, 34, 0.65, 'square', 0.14);
        noiseBurst(0.24, 480, 0.16);
      },
      thunder: () => {
        tone(880, 120, 0.14, 'sawtooth', 0.18);
        tone(95, 34, 0.48, 'triangle', 0.22);
        noiseBurst(0.22, 950, 0.2);
      },
      laugh: () => {
        if (!ctx || !master) return;
        try {
          if (ctx.state === 'suspended') ctx.resume();
          const t0 = ctx.currentTime + 0.15;
          const notes = [230, 195, 165, 130];
          notes.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            const st = t0 + idx * 0.16;
            const dur = idx === 3 ? 0.3 : 0.12;
            osc.frequency.setValueAtTime(f, st);
            osc.frequency.exponentialRampToValueAtTime(f * 0.72, st + dur);
            g.gain.setValueAtTime(0.16, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + dur);
            osc.connect(g);
            g.connect(master);
            osc.start(st);
            osc.stop(st + dur);
          });
        } catch (_) {}
      },
    };
  }

  function makeMinion(x, dir = -1, kind = 'guard', opts = null) {
    const isShield = kind === 'shield';
    const isArcher = kind === 'archer';
    const y = opts && typeof opts.y === 'number' ? opts.y : 342;
    const minX = opts && typeof opts.minX === 'number' ? opts.minX : 456;
    const maxX = opts && typeof opts.maxX === 'number' ? opts.maxX : 855;
    const maxHp = isShield ? 9 : isArcher ? 5 : 6;
    return {
      alive: true,
      kind, // 'guard' | 'shield' | 'archer'
      shielded: isShield,
      x, y, w: isShield ? 32 : 28, h: 48,
      vx: 0, vy: 0,
      facing: dir,
      patrolDir: dir,
      minX, maxX,
      grounded: true,
      hp: maxHp, maxHp,
      state: 'idle', // 'idle' | 'windup' | 'attack' | 'recover'
      timer: isArcher ? 0.9 : 0.45,
      flash: 0,
      hitPlayer: false,
    };
  }

  function createState(roomIndex = 1, carry = null) {
    const room = ROOMS[roomIndex] || ROOMS[1];
    const embers = [];
    for (let i = 0; i < 36; i++) {
      embers.push({
        x: (i * 97) % W,
        y: (i * 53) % 440,
        r: 1 + (i % 3) * 0.6,
        vx: 5 + (i % 5) * 2,
        vy: -5 - (i % 6) * 1.4,
        a: 0.2 + (i % 5) * 0.09,
        warm: i % 3 === 0,
      });
    }
    const rain = [];
    for (let i = 0; i < 48; i++) {
      rain.push({
        x: (i * 73) % W,
        y: (i * 41) % H,
        len: 14 + (i % 4) * 5,
        spd: 520 + (i % 5) * 45,
      });
    }

    const isStorm = room.bossKind === 'storm';
    const isVoid = room.bossKind === 'void';
    const hasBoss = room.bossKind !== null;
    const startX = roomIndex === 2 ? 32 : roomIndex === 1 ? 190 : 48;
    const startY = roomIndex === 2 ? 404 : 350;

    const initialMinions = roomIndex === 0
      ? [makeMinion(565, -1, 'guard'), makeMinion(775, 1, 'guard')]
      : roomIndex === 3
        ? [
            makeMinion(455, -1, 'shield', { minX: 365, maxX: 540 }),
            makeMinion(295, -1, 'archer', { y: 240, minX: 260, maxX: 345 }),
            makeMinion(660, -1, 'archer', { y: 220, minX: 620, maxX: 715 }),
            makeMinion(770, -1, 'shield', { minX: 700, maxX: 855 }),
          ]
        : [];

    return {
      time: 0,
      roomIndex,
      roomFade: 0.55,
      flashSky: 0,
      paused: false,
      practice: !!(carry && carry.practice),
      practiceBoss: carry && carry.practiceBoss ? carry.practiceBoss : null,
      status: 'playing', // 'title' | 'playing' | 'victory' | 'defeat'
      hitstop: 0,
      shake: 0,
      defeatTimer: 0,
      doorOpen: false,
      doorOpenAmt: 0,
      swordPickup: { active: roomIndex === 0, x: 192, y: 350, w: 28, h: 40 },
      relic: { active: false, descending: false, kind: isVoid ? 'eclipse' : isStorm ? 'storm' : 'fire', x: 0, y: 0, targetY: 354, w: 26, h: 26 },
      soul: { active: false, x: 0, y: 0, t: 0 },
      debris: [],
      afterimages: [],
      shockwaves: [], // expanding visual AOE rings on Berserker explosions
      strikes: [],    // Room 2 sky lightning strikes
      minions: initialMinions,
      minionQueue: roomIndex === 0 ? 3 : roomIndex === 3 ? 1 : 0,
      minionSpawnTimer: 2.7,
      notice: {
        text: roomIndex === 0
          ? 'TOMA LA ESPADA SAGRADA PARA FORJAR TU ARMADURA'
          : roomIndex === 3
            ? 'CATACUMBAS · ATRAVIESA ESCUDOS CON PASO (D) O QUÉMALOS CON FUEGO (E)'
            : room.name,
        color: isVoid ? '#e39bff' : isStorm ? '#9be8ff' : '#f5de9e',
        timer: 2.1,
      },
      style: { hits: 0, score: 0, timer: 0, pop: 0 },
      run: carry && carry.run
        ? { ...carry.run }
        : { time: 0, hitsTaken: 0, maxStyle: 0, finalRank: null, newRecord: false },
      btnFlash: { slash: 0, bow: 0, dash: 0, fire: 0 },
      player: {
        x: startX, y: startY, w: 22, h: 40,
        vx: 0, vy: 0,
        facing: 1,
        capeFlow: 0,
        stepSoundCd: 0,
        grounded: true,
        safeX: startX, safeY: startY,
        coyote: 0,
        jumpBuf: 0,
        hp: carry && typeof carry.hp === 'number' ? carry.hp : 3,
        maxHp: 3,
        hasSword: roomIndex !== 0, // Must grab the sword in Room 0 to unlock armor & combat!
        armorTier: carry ? carry.armorTier : 0,
        hasFireRelic: carry ? carry.hasFireRelic : false,
        hasStormRelic: carry ? !!carry.hasStormRelic : false,
        fireTimer: 0,
        fireCd: 0,
        ascendTimer: 0,
        ascendBaseY: 350,
        ascendBurst: false,
        ascendKind: 'fire',
        invuln: 0,
        rollTimer: 0,
        rollCd: 0,
        rollHitEnemy: false,
        canAirRoll: true,
        slashTimer: 0,
        slashDur: 0.17,
        slashCd: 0,
        slashDir: 'right',
        comboStep: 0,
        comboWindow: 0,
        slashHitEnemy: false,
        bowCd: 0,
        bowDraw: 0,
        bowRelease: 0,
      },
      sentinel: {
        alive: hasBoss,
        kind: room.bossKind || 'ash', // 'ash' | 'storm' | 'void'
        phase: 1,
        berserk: false,
        x: isVoid ? 715 : isStorm ? 710 : 700,
        y: isVoid ? 284 : isStorm ? 286 : 288,
        w: isVoid ? 64 : isStorm ? 64 : 62,
        h: isVoid ? 106 : isStorm ? 104 : 102,
        vx: 0, vy: 0,
        facing: -1,
        grounded: true,
        hp: isVoid ? 24 : isStorm ? 20 : 22,
        maxHp: isVoid ? 24 : isStorm ? 20 : 22,
        damageStage: 0,
        state: 'idle',
        attackType: 'combo',
        timer: 0.7,
        attackDur: 0.22,
        comboStep: 0,
        leapCount: 0,
        airborne: false,
        blinkTargetX: 0,
        blinkHidden: false,
        eyesLit: false,
        tauntTime: 0,
        flash: 0,
        hitPlayer: false,
      },
      projectiles: [],
      particles: [],
      embers,
      rain,
    };
  }

  function createPracticeState(bossNum) {
    if (bossNum === 2) {
      return createState(2, { hp: 3, armorTier: 1, hasFireRelic: true, hasStormRelic: false, practice: true, practiceBoss: 2 });
    }
    if (bossNum === 3) {
      return createState(4, { hp: 3, armorTier: 2, hasFireRelic: true, hasStormRelic: true, practice: true, practiceBoss: 3 });
    }
    return createState(1, { hp: 3, armorTier: 0, hasFireRelic: false, hasStormRelic: false, practice: true, practiceBoss: 1 });
  }

  const PRACTICE_BTNS = [
    { boss: 1, x: 145, y: 438, w: 210, h: 36, label: '[1] JEFE 1 · CENIZAS', accent: '#ff9642' },
    { boss: 2, x: 375, y: 438, w: 210, h: 36, label: '[2] JEFE 2 · RAYO', accent: '#7ef7ff' },
    { boss: 3, x: 605, y: 438, w: 210, h: 36, label: '[3] JEFE 3 · VACÍO', accent: '#e08cff' },
  ];

  function advanceToRoom(state, nextIndex, audio) {
    // Hardcore rule: remaining HP carries over without refilling between rooms!
    const carry = {
      hp: state.player.hp,
      armorTier: state.player.armorTier,
      hasFireRelic: state.player.hasFireRelic,
      hasStormRelic: state.player.hasStormRelic,
      run: { ...state.run },
    };
    const next = createState(nextIndex, carry);
    Object.assign(state, next);
    if (audio) {
      if (nextIndex === 1) audio.setMusic('boss1', true);
      else if (nextIndex === 2 || nextIndex === 4) audio.setMusic('berserk', true);
      else audio.setMusic('none');
      audio.clash();
    }
  }

  function showNotice(state, text, color = '#f5de9e') {
    state.notice.text = text;
    state.notice.color = color;
    state.notice.timer = 0.95;
  }

  function spawnArmorDebris(state, x, y, pieces, explosive) {
    for (const pc of pieces) {
      const spreadVx = explosive ? (pc.vx || 0) : (pc.vx || 0) * 0.38;
      const spreadVy = explosive ? (pc.vy || -260) : (pc.vy || -95) * 0.45;
      state.debris.push({
        x: x + (pc.ox || 0),
        y: y + (pc.oy || 0),
        vx: spreadVx,
        vy: spreadVy,
        w: pc.w,
        h: pc.h,
        rot: pc.rot || 0,
        vrot: (Math.random() - 0.5) * (explosive ? 13 : 6),
        color: pc.color,
        trim: pc.trim,
        shape: pc.shape || 'plate',
        fire: !!pc.fire,
      });
    }
  }

  function spawnParticles(state, x, y, count, color, speed, spread = Math.PI * 2, baseAngle = 0) {
    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (Math.random() - 0.5) * spread;
      const spd = speed * (0.35 + Math.random() * 0.75);
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.18 + Math.random() * 0.25,
        maxLife: 0.43,
        size: 2 + Math.random() * 2.5,
        color,
      });
    }
  }

  function addStyle(state, points, countHit = true) {
    if (countHit) state.style.hits += 1;
    state.style.score = Math.min(700, state.style.score + points);
    state.style.timer = 2.8;
    state.style.pop = 0.22;
  }

  function getStyleRank(score) {
    if (score >= 560) return { rank: 'SSS', label: 'SMOKIN\' SEXY STYLE', color: '#ff5e2b' };
    if (score >= 440) return { rank: 'SS', label: 'SAVAGE!', color: '#ff8a2b' };
    if (score >= 330) return { rank: 'S', label: 'STYLISH!', color: '#ffbd3b' };
    if (score >= 230) return { rank: 'A', label: 'APOCALYPTIC', color: '#ffe078' };
    if (score >= 145) return { rank: 'B', label: 'BRUTAL', color: '#e8d8b0' };
    if (score >= 75) return { rank: 'C', label: 'CRUEL', color: '#c4b8a5' };
    return { rank: 'D', label: 'DISMAL', color: '#948a7c' };
  }

  function getSlashBox(p) {
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.48;
    const bonus = p.comboStep === 3 ? 22 : p.comboStep === 2 ? 10 : 0;
    if (p.slashDir === 'up') return { x: cx - 34, y: p.y - 44, w: 68, h: 48 };
    if (p.slashDir === 'down') return { x: cx - 32, y: p.y + p.h - 4, w: 64, h: 46 };
    if (p.slashDir === 'left') return { x: p.x - 56 - bonus, y: cy - 28, w: 60 + bonus, h: 56 };
    return { x: p.x + p.w - 4, y: cy - 28, w: 60 + bonus, h: 56 };
  }

  function getSentinelAttackBox(s) {
    if (s.attackType === 'combo') {
      const reach = s.comboStep === 3 ? 106 : 86;
      return {
        x: s.facing < 0 ? s.x - reach + 12 : s.x + s.w - 12,
        y: s.y + 30,
        w: reach,
        h: 70,
      };
    }
    return {
      x: s.facing < 0 ? s.x - 50 : s.x + s.w - 12,
      y: s.y + 36,
      w: 62,
      h: 62,
    };
  }

  function damagePlayer(state, amount, knockDir, audio, lethalHazard = false) {
    const p = state.player;
    if ((!lethalHazard && (p.invuln > 0 || p.rollTimer > 0)) || state.status !== 'playing') return false;
    p.hp = lethalHazard ? 0 : Math.max(0, p.hp - amount);
    if (state.run) state.run.hitsTaken += 1;
    p.invuln = CFG.invulnTime;
    p.rollTimer = 0;
    p.bowDraw = 0;
    state.style.hits = 0;
    state.style.score = Math.max(0, state.style.score - 180);
    state.hitstop = 0.065;
    state.shake = lethalHazard ? 11 : 7;
    if (audio) (lethalHazard ? audio.fire() : audio.hurt());
    spawnParticles(state, p.x + p.w / 2, p.y + p.h / 2, lethalHazard ? 28 : 14, lethalHazard ? '#ff7a1f' : '#ff6e3b', lethalHazard ? 260 : 220);

    if (p.hp <= 0) {
      state.status = 'defeat';
      state.defeatTimer = 0;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      // Armor collapses to the ground (or bursts out of lava)
      spawnArmorDebris(state, cx, cy, [
        { ox: 0, oy: -16, w: 14, h: 13, vx: -55, vy: lethalHazard ? -220 : -120, color: '#2b3142', trim: '#e5c470', shape: 'helm', fire: lethalHazard },
        { ox: 0, oy: 0, w: 16, h: 16, vx: 25, vy: lethalHazard ? -180 : -80, color: '#212633', trim: '#c9b37c', shape: 'plate', fire: lethalHazard },
        { ox: -8, oy: -4, w: 9, h: 8, vx: -115, vy: lethalHazard ? -210 : -135, color: '#363c4d', trim: '#e5c470', shape: 'plate', fire: lethalHazard },
        { ox: 8, oy: -4, w: 9, h: 8, vx: 110, vy: lethalHazard ? -205 : -130, color: '#363c4d', trim: '#e5c470', shape: 'plate', fire: lethalHazard },
        { ox: 6, oy: 4, w: 26, h: 5, vx: 130, vy: lethalHazard ? -250 : -165, color: '#dce6f2', trim: '#dfc074', shape: 'sword', fire: lethalHazard },
      ], false);
      // Hero's luminous soul ascends from the fallen armor / lava
      state.soul.active = true;
      state.soul.x = cx;
      state.soul.y = cy - 4;
      state.soul.t = 0;
      // Boss celebrates and laughs maniacally if still alive!
      if (state.sentinel.alive) {
        state.sentinel.tauntTime = 0;
        state.sentinel.vx = 0;
        state.sentinel.facing = cx < state.sentinel.x + state.sentinel.w / 2 ? -1 : 1;
        if (audio) {
          audio.setMusic('none');
          audio.laugh();
        }
      } else if (audio) {
        audio.setMusic('none');
      }
      spawnParticles(state, cx, cy, 22, '#fff4c4', 160);
      return true;
    }

    p.vx = knockDir * 240;
    p.vy = -260;
    return true;
  }

  function damageMinion(state, m, amount, knockDir, audio, opts = null) {
    if (!m.alive) return false;
    // Shield Knight blocks normal frontal hits; Electric Roll, Fire, or Backstab shatters the shield!
    if (m.shielded) {
      const breaksShield = !!(opts && (opts.electric || opts.fire)) || (knockDir === m.facing);
      if (!breaksShield) {
        m.vx = knockDir * 60;
        state.shake = 2.5;
        if (audio) audio.clash();
        spawnParticles(state, m.x + (m.facing > 0 ? m.w : 0), m.y + 22, 10, '#c8d4e3', 190);
        showNotice(state, '¡ESCUDO! ATRAVIESA CON PASO (D) Y ATACA DETRÁS, O USA FUEGO (E)', '#9be8ff');
        return false;
      }
      m.shielded = false;
      state.shake = 6;
      if (audio) (opts && opts.electric ? audio.thunder() : audio.fire());
      spawnArmorDebris(state, m.x + m.w / 2, m.y + 24, [
        { ox: m.facing * 12, oy: 0, w: 12, h: 24, vx: knockDir * 210, vy: -240, color: '#39414f', trim: '#8ef7ff', shape: 'plate' },
      ], true);
      showNotice(state, '¡ESCUDO DESTROZADO!', opts && opts.electric ? '#8ef7ff' : '#ffae42');
    }
    m.hp = Math.max(0, m.hp - amount);
    m.flash = 0.12;
    m.vx = knockDir * 140;
    state.hitstop = 0.04;
    state.shake = 3.5;
    if (audio) audio.hit();
    spawnParticles(state, m.x + m.w / 2, m.y + m.h * 0.45, 10, '#e8dfc8', 190);
    if (m.hp <= 0) {
      m.alive = false;
      spawnArmorDebris(state, m.x + m.w / 2, m.y + m.h / 2, [
        { ox: 0, oy: -12, w: 12, h: 11, vx: -70, vy: -190, color: '#cfc4ad', trim: '#52493f', shape: 'helm' },
        { ox: 4, oy: 0, w: 14, h: 14, vx: 90, vy: -150, color: '#2b2521', trim: '#706253', shape: 'plate' },
        { ox: -4, oy: 6, w: 22, h: 4, vx: -130, vy: -210, color: '#9ca8b8', trim: '#6e583b', shape: 'sword' },
      ], true);
      if (state.minionQueue <= 0 && state.minions.every((x) => !x.alive)) {
        state.doorOpen = true;
        if (audio) audio.unlockDoor();
        showNotice(state, '¡GUARDIAS CAÍDOS! CRUZA EL RASTRILLO →', '#f5d993');
      }
    }
    return true;
  }

  function damageSentinel(state, amount, knockDir, isMelee, audio) {
    const s = state.sentinel;
    const p = state.player;
    if (!s.alive || s.state === 'transform' || s.state === 'fakeout' || s.blinkHidden) return false;
    s.hp = Math.max(0, s.hp - amount);
    s.flash = 0.14;
    s.vx = knockDir * (isMelee ? 110 : 50);
    state.hitstop = isMelee ? 0.055 : 0.025;
    state.shake = isMelee ? 5 : 2.5;
    if (audio) audio.hit();
    const isStorm = s.kind === 'storm';
    const isVoid = s.kind === 'void';
    const hitCol = isVoid ? '#d68cff' : isStorm ? '#8ef4ff' : (s.phase === 2 || s.damageStage >= 1 ? '#b01820' : (isMelee ? '#f2ebd9' : '#ffcf7d'));
    spawnParticles(state, s.x + s.w / 2, s.y + s.h * 0.45, 11, hitCol, 220);

    const bx = s.x + s.w / 2;
    const by = s.y + s.h / 2;

    // Phase 1 progressive armor crack at <= 55% HP
    if (s.phase === 1 && s.hp > 0 && s.damageStage < 1 && s.hp <= Math.ceil(s.maxHp * 0.55)) {
      s.damageStage = 1;
      state.shake = 8;
      spawnArmorDebris(state, bx, by, [
        { ox: -16, oy: -18, w: 16, h: 14, vx: -220, vy: -260, color: isVoid ? '#231330' : isStorm ? '#1b283d' : '#241c1a', trim: isVoid ? '#d678ff' : isStorm ? '#7ef7ff' : '#784e38', shape: 'plate' },
        { ox: 4, oy: -4, w: 18, h: 14, vx: 150, vy: -210, color: isVoid ? '#170c22' : isStorm ? '#131d2e' : '#151111', trim: isVoid ? '#ff4d88' : isStorm ? '#5ce1ff' : '#573a2d', shape: 'plate' },
      ], true);
      spawnParticles(state, bx, by - 6, 18, isVoid ? '#d678ff' : isStorm ? '#7ef7ff' : '#9e131b', 220);
      showNotice(state, '¡ARMADURA QUEBRADA!', isVoid ? '#e39bff' : isStorm ? '#8ef7ff' : '#e85d5d');
    }

    if (s.hp <= 0) {
      const maxPhase = isStorm ? 4 : 2;
      if (s.phase < maxPhase) {
        // FAKE-OUT VICTORY: Ash & Void revive once (Phase 2); Storm Boss revives 3 times (Phases 2, 3, 4)!
        s.damageStage = 2;
        s.state = 'fakeout';
        s.blinkHidden = false;
        s.timer = s.phase === 1 ? 2.65 : 1.95;
        s.eyesLit = false;
        s.vx = 0;
        s.vy = 0;
        s.comboStep = 0;
        state.strikes.length = 0;
        state.shake = 11;
        state.hitstop = 0.12;
        if (audio) {
          audio.setMusic('none');
          audio.hit();
        }
        spawnParticles(state, bx, by, 38, isVoid ? '#b44dff' : isStorm ? '#5ce8ff' : '#a6111b', 280);
        spawnParticles(state, bx, by, 24, isVoid ? '#ff4d7a' : isStorm ? '#ffffff' : '#ff6b2b', 240);
        if (s.phase === 1) {
          spawnArmorDebris(state, bx, by, isStorm ? [
            { ox: 0, oy: -28, w: 20, h: 20, vx: -110, vy: -420, color: '#1b283d', trim: '#7ef7ff', shape: 'crown' },
            { ox: 0, oy: -4, w: 26, h: 24, vx: 70, vy: -310, color: '#131d2e', trim: '#6ad8ff', shape: 'plate' },
            { ox: -16, oy: -12, w: 16, h: 14, vx: -280, vy: -340, color: '#243550', trim: '#8ef9ff', shape: 'plate' },
            { ox: 16, oy: -12, w: 16, h: 14, vx: 290, vy: -350, color: '#243550', trim: '#8ef9ff', shape: 'plate' },
            { ox: -10, oy: 18, w: 12, h: 18, vx: -210, vy: -220, color: '#192438', trim: '#6ad8ff', shape: 'plate' },
            { ox: 10, oy: 18, w: 12, h: 18, vx: 220, vy: -230, color: '#192438', trim: '#6ad8ff', shape: 'plate' },
            { ox: 14, oy: -8, w: 48, h: 7, vx: 190, vy: -430, color: '#9eefff', trim: '#ffffff', shape: 'sword' },
          ] : isVoid ? [
            { ox: 0, oy: -28, w: 22, h: 20, vx: -110, vy: -420, color: '#241233', trim: '#ff4d82', shape: 'crown' },
            { ox: 0, oy: -4, w: 26, h: 24, vx: 70, vy: -310, color: '#180c24', trim: '#c26bff', shape: 'plate' },
            { ox: -16, oy: -12, w: 16, h: 14, vx: -280, vy: -340, color: '#2b163d', trim: '#e28fff', shape: 'plate' },
            { ox: 16, oy: -12, w: 16, h: 14, vx: 290, vy: -350, color: '#2b163d', trim: '#e28fff', shape: 'plate' },
            { ox: 14, oy: -8, w: 50, h: 7, vx: 190, vy: -430, color: '#d28aff', trim: '#ff4d7a', shape: 'sword' },
          ] : [
            { ox: 0, oy: -28, w: 20, h: 18, vx: -110, vy: -420, color: '#201a19', trim: '#ff7a22', shape: 'crown', fire: true },
            { ox: 0, oy: -4, w: 26, h: 24, vx: 70, vy: -310, color: '#1a1514', trim: '#b56c3a', shape: 'plate', fire: true },
            { ox: -16, oy: -12, w: 16, h: 14, vx: -280, vy: -340, color: '#2e2422', trim: '#ff8a2b', shape: 'plate', fire: true },
            { ox: 16, oy: -12, w: 16, h: 14, vx: 290, vy: -350, color: '#2e2422', trim: '#ff8a2b', shape: 'plate', fire: true },
            { ox: -10, oy: 18, w: 12, h: 18, vx: -210, vy: -220, color: '#241e1d', trim: '#b56c3a', shape: 'plate', fire: false },
            { ox: 10, oy: 18, w: 12, h: 18, vx: 220, vy: -230, color: '#241e1d', trim: '#b56c3a', shape: 'plate', fire: false },
            { ox: 14, oy: -8, w: 46, h: 8, vx: 190, vy: -430, color: '#3b3330', trim: '#ff9830', shape: 'sword', fire: true },
          ], true);
        }
        return true;
      }

      // TRUE BOSS DEATH: explodes & drops sky relic!
      s.alive = false;
      s.blinkHidden = false;
      state.strikes.length = 0;
      state.shake = 14;
      state.hitstop = 0.14;
      if (audio) {
        audio.setMusic('none');
        if (isStorm) audio.thunder();
        else if (isVoid) audio.roar();
        else audio.fire();
      }
      spawnParticles(state, bx, by, 54, isVoid ? '#c45cff' : isStorm ? '#6bf4ff' : '#ff6b2b', 360);
      spawnParticles(state, bx, by, 32, isVoid ? '#ff4d7a' : isStorm ? '#ffffff' : '#9e131b', 300);
      spawnParticles(state, bx, by, 26, '#ffe594', 260);
      spawnArmorDebris(state, bx, by, isStorm ? [
        { ox: 0, oy: -28, w: 18, h: 20, vx: -105, vy: -400, color: '#1b2638', trim: '#7ef7ff', shape: 'helm' },
        { ox: -18, oy: -6, w: 18, h: 14, vx: -250, vy: -310, color: '#23324a', trim: '#8ef9ff', shape: 'plate' },
        { ox: 18, oy: -6, w: 18, h: 14, vx: 260, vy: -320, color: '#23324a', trim: '#8ef9ff', shape: 'plate' },
        { ox: 12, oy: -8, w: 54, h: 7, vx: 190, vy: -430, color: '#c4e8ff', trim: '#6bf4ff', shape: 'sword' },
      ] : isVoid ? [
        { ox: 0, oy: -28, w: 20, h: 20, vx: -105, vy: -410, color: '#241233', trim: '#ff4d82', shape: 'crown' },
        { ox: -18, oy: -6, w: 18, h: 14, vx: -250, vy: -310, color: '#2c1740', trim: '#d678ff', shape: 'plate' },
        { ox: 18, oy: -6, w: 18, h: 14, vx: 260, vy: -320, color: '#2c1740', trim: '#d678ff', shape: 'plate' },
        { ox: 12, oy: -8, w: 54, h: 7, vx: 190, vy: -430, color: '#e2a3ff', trim: '#ff4d7a', shape: 'sword' },
      ] : [
        { ox: 0, oy: -28, w: 22, h: 18, vx: -95, vy: -410, color: '#d6cab2', trim: '#8c2020', shape: 'crown', fire: true },
        { ox: -18, oy: -6, w: 18, h: 12, vx: -260, vy: -320, color: '#cfc1a7', trim: '#6e161d', shape: 'plate', fire: true },
        { ox: 18, oy: -6, w: 18, h: 12, vx: 270, vy: -330, color: '#cfc1a7', trim: '#6e161d', shape: 'plate', fire: true },
        { ox: 12, oy: -8, w: 50, h: 9, vx: 200, vy: -440, color: '#d4c4a8', trim: '#ff7a22', shape: 'sword', fire: true },
      ], true);
      const room = getRoom(state);
      const onLeft = room.lava && bx < 460;
      state.relic.active = true;
      state.relic.descending = true;
      state.relic.kind = isVoid ? 'eclipse' : isStorm ? 'storm' : 'fire';
      state.relic.x = room.lava
        ? (onLeft ? clamp(s.x + 10, 50, 315) : clamp(s.x + 10, 585, 845))
        : clamp(s.x + 16, 120, 780);
      state.relic.y = -32;
      state.relic.targetY = 354;
      showNotice(
        state,
        isVoid ? '¡LA RELIQUIA DEL ECLIPSE DESCIENDE!' : isStorm ? '¡LA RELIQUIA DE TORMENTA DESCIENDE!' : '¡LA LLAMA DESCIENDE DEL CIELO!',
        isVoid ? '#e39bff' : isStorm ? '#9be8ff' : '#ffbe55'
      );
    }
    return true;
  }

  function moveAndCollide(ent, dt, room) {
    const solids = room ? room.solids : ROOM.solids;
    ent.x += ent.vx * dt;
    for (const solid of solids) {
      if (solid.kind === 'ledge') continue;
      if (aabb(ent, solid)) {
        // Auto-step smoothly up castle stairs (and onto the top rooftop lip) while walking
        if (ent.grounded && solid.kind !== 'wall' && ent.y + ent.h - solid.y <= 22 && ent.y + ent.h > solid.y) {
          ent.y = solid.y - ent.h;
          continue;
        }
        if (ent.vx > 0) ent.x = solid.x - ent.w;
        else if (ent.vx < 0) ent.x = solid.x + solid.w;
        ent.vx = 0;
      }
    }

    const prevBottom = ent.y + ent.h;
    ent.y += ent.vy * dt;
    ent.grounded = false;
    for (const solid of solids) {
      if (solid.kind === 'ledge') {
        if (ent.vy >= 0 && prevBottom <= solid.y + 6 && aabb(ent, solid)) {
          ent.y = solid.y - ent.h;
          ent.vy = 0;
          ent.grounded = true;
        }
        continue;
      }
      if (aabb(ent, solid)) {
        if (ent.vy > 0) {
          ent.y = solid.y - ent.h;
          ent.vy = 0;
          ent.grounded = true;
        } else if (ent.vy < 0) {
          ent.y = solid.y + solid.h;
          ent.vy = 0;
        }
      }
    }
  }

  function step(state, input, dt, audio) {
    const room = getRoom(state);
    state.time += dt;
    if (state.roomFade > 0) state.roomFade = Math.max(0, state.roomFade - dt * 1.4);
    if (state.flashSky > 0) state.flashSky = Math.max(0, state.flashSky - dt * 2.2);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.notice.timer > 0) state.notice.timer = Math.max(0, state.notice.timer - dt);
    if (state.style.pop > 0) state.style.pop = Math.max(0, state.style.pop - dt);
    if (state.style.timer > 0) {
      state.style.timer = Math.max(0, state.style.timer - dt);
      if (state.style.timer === 0) {
        state.style.hits = 0;
        state.style.score = 0;
      }
    }
    for (const k of ['slash', 'bow', 'dash', 'fire']) {
      if (state.btnFlash[k] > 0) state.btnFlash[k] = Math.max(0, state.btnFlash[k] - dt);
    }
    if (state.doorOpen && state.doorOpenAmt < 1) {
      state.doorOpenAmt = Math.min(1, state.doorOpenAmt + dt * 1.2);
    }

    for (const e of state.embers) {
      e.x = (e.x + e.vx * dt + W) % W;
      e.y = (e.y + e.vy * dt + 440) % 440;
    }

    if (room.theme === 'storm') {
      for (const r of state.rain) {
        r.x = (r.x - 140 * dt + W) % W;
        r.y = (r.y + r.spd * dt) % H;
      }
      if (Math.random() < 0.004) state.flashSky = 0.28;
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.r += sw.spd * dt;
      sw.life -= dt;
      if (sw.life <= 0) state.shockwaves.splice(i, 1);
    }

    for (let i = state.afterimages.length - 1; i >= 0; i--) {
      state.afterimages[i].life -= dt;
      if (state.afterimages[i].life <= 0) state.afterimages.splice(i, 1);
    }

    // Animate falling/exploding armor shards even on defeat/victory screens
    for (const d of state.debris) {
      d.vy = Math.min(CFG.maxFall, d.vy + CFG.gravity * 0.85 * dt);
      d.x = clamp(d.x + d.vx * dt, 10, W - 10);
      const prevY = d.y + d.h / 2;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      if (d.fire && Math.abs(d.vy) + Math.abs(d.vx) > 60 && Math.random() < 0.45) {
        spawnParticles(state, d.x, d.y, 1, '#ff7d24', 75);
      }
      for (const solid of room.solids) {
        if (solid.kind === 'wall' || solid.kind === 'ledge') continue;
        if (d.x >= solid.x && d.x <= solid.x + solid.w && prevY <= solid.y + 8 && d.y + d.h / 2 >= solid.y) {
          d.y = solid.y - d.h / 2;
          d.vy = Math.abs(d.vy) > 95 ? -d.vy * 0.34 : 0;
          d.vx *= 0.62;
          d.vrot *= 0.55;
        }
      }
    }

    // Animate hero's ascending soul after death
    if (state.soul.active) {
      state.soul.t += dt;
      state.soul.y -= 52 * dt;
      state.soul.x += Math.sin(state.soul.t * 4) * 18 * dt;
      if (Math.random() < 0.55) {
        spawnParticles(state, state.soul.x, state.soul.y + 8, 1, '#fff2bd', 45, 1.2, Math.PI / 2);
      }
    }

    // Ambient molten lava sparks & occasional bubble pop sound (when room has lava)
    for (const lv of getLavas(room)) {
      if (Math.random() < 0.22) {
        state.particles.push({
          x: lv.x + 8 + Math.random() * (lv.w - 16),
          y: lv.y + 4,
          vx: (Math.random() - 0.5) * 26,
          vy: -55 - Math.random() * 55,
          life: 0.45 + Math.random() * 0.4,
          maxLife: 0.85,
          size: 2 + Math.random() * 2,
          color: Math.random() < 0.5 ? '#ff9d2e' : '#ffe27a',
        });
        if (audio && state.status === 'playing' && Math.random() < 0.08) audio.lavaPop();
      }
    }

    if (state.status === 'defeat') {
      state.defeatTimer += dt;
      // Boss taunts and laughs triumphantly over your fallen armor
      if (state.sentinel.alive) {
        const s = state.sentinel;
        s.tauntTime += dt;
        if (Math.random() < 0.3) {
          spawnParticles(state, s.x + s.w / 2, s.y + 18, 1, s.berserk ? '#ff3b1f' : '#ff7b24', 110, 1.4, -Math.PI / 2);
        }
      }
      return;
    }
    if (state.status !== 'playing') return;
    if (state.run) {
      state.run.time += dt;
      if (state.style.score > state.run.maxStyle) state.run.maxStyle = state.style.score;
    }

    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return;
    }

    const p = state.player;
    const s = state.sentinel;

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.rollCd > 0) p.rollCd = Math.max(0, p.rollCd - dt);
    if (p.slashCd > 0) p.slashCd = Math.max(0, p.slashCd - dt);
    if (p.slashTimer > 0) p.slashTimer = Math.max(0, p.slashTimer - dt);
    if (p.comboWindow > 0) {
      p.comboWindow = Math.max(0, p.comboWindow - dt);
      if (p.comboWindow === 0) p.comboStep = 0;
    }
    if (p.bowCd > 0) p.bowCd = Math.max(0, p.bowCd - dt);
    if (p.bowRelease > 0) p.bowRelease = Math.max(0, p.bowRelease - dt);
    if (p.stepSoundCd > 0) p.stepSoundCd = Math.max(0, p.stepSoundCd - dt);

    // Sync dynamic gothic boss music to live combat state
    if (audio) {
      if (!s.alive || s.state === 'fakeout') audio.setMusic('none');
      else if (s.berserk || s.kind === 'storm' || s.kind === 'void') audio.setMusic('berserk');
      else audio.setMusic('boss1');
    }

    // Cinematic Power-Up Ascension (2.1s): rise -> hover & recharge -> fiery nova -> slow majestic descent
    if (p.ascendTimer > 0) {
      p.ascendTimer = Math.max(0, p.ascendTimer - dt);
      const prog = 1 - p.ascendTimer / CFG.ascendDuration;
      p.vx = 0;
      p.vy = 0;

      // 3-beat height profile: 0..0.28 rise, 0.28..0.72 hover & charge, 0.72..1.0 slow descent
      let lift = 0;
      if (prog < 0.28) {
        const t = prog / 0.28;
        lift = Math.sin(t * Math.PI * 0.5) * 72;
      } else if (prog < 0.72) {
        const hoverT = (prog - 0.28) / 0.44;
        lift = 72 + Math.sin(hoverT * Math.PI * 3) * 4;
      } else {
        const t = (prog - 0.72) / 0.28;
        const smooth = 0.5 * (1 + Math.cos(t * Math.PI)); // slow ease-in-out landing
        lift = smooth * 72;
      }
      p.y = p.ascendBaseY - lift;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;

      if (prog < 0.62) {
        // Absorbing mid-air: fiery & golden sparks pulled straight into the knight's chest
        if (prog > 0.25) state.shake = Math.max(state.shake, 1.4);
        for (let k = 0; k < 2; k++) {
          const ang = Math.random() * Math.PI * 2;
          const r = 64 - prog * 16 + Math.random() * 14;
          const spd = 210 + prog * 90;
          state.particles.push({
            x: cx + Math.cos(ang) * r,
            y: cy + Math.sin(ang) * r,
            vx: -Math.cos(ang) * spd,
            vy: -Math.sin(ang) * spd - 45,
            life: 0.26,
            maxLife: 0.26,
            size: 2 + Math.random() * 2,
            color: Math.random() < 0.55 ? '#ff8b24' : '#ffeaa0',
          });
        }
      } else {
        if (!p.ascendBurst) {
          p.ascendBurst = true;
          p.armorTier += 1;
          const isStormRelic = p.ascendKind === 'storm';
          const isEclipseRelic = p.ascendKind === 'eclipse';
          if (isStormRelic) p.hasStormRelic = true;
          else if (!isEclipseRelic) p.hasFireRelic = true;
          state.doorOpen = true;
          state.shake = 10;
          if (audio) {
            if (isStormRelic) audio.thunder();
            else audio.powerup();
            audio.unlockDoor();
          }
          showNotice(
            state,
            isEclipseRelic
              ? '¡ARMADURA DIVINA DEL ECLIPSE (NIV. 4)! CRUZA EL RASTRILLO →'
              : isStormRelic
                ? '¡PASO RELÁMPAGO (D)! +VELOCIDAD Y RECARGA RÁPIDA'
                : '¡ARMADURA DE LUZ NIV. 2 + FUEGO (E)!',
            isEclipseRelic ? '#f0b8ff' : isStormRelic ? '#a6f4ff' : '#ffe694'
          );
          spawnParticles(state, cx, cy, 40, isEclipseRelic ? '#d678ff' : isStormRelic ? '#6bf4ff' : '#ff7722', 310);
          spawnParticles(state, cx, cy, 26, '#fff2b0', 230);
          spawnParticles(state, room.door.x + 20, room.door.y + 62, 18, '#f5d487', 160);
        }
        // Engulfed in blazing fire while slowly descending back to earth
        if (Math.random() < 0.92) {
          spawnParticles(state, cx + (Math.random() - 0.5) * 20, cy + (Math.random() - 0.5) * 28, 1, Math.random() < 0.5 ? '#ff6a18' : '#ffe285', 95, 1.4, -Math.PI / 2);
        }
      }

      if (p.ascendTimer === 0) {
        p.y = p.ascendBaseY;
        p.grounded = true;
        if (p.hasFireRelic) {
          p.fireTimer = CFG.fireDuration;
          p.fireCd = 0;
        }
        state.shake = 6;
        if (audio) audio.hit();
        spawnParticles(state, cx, p.y + p.h, 24, p.ascendKind === 'storm' ? '#7ef7ff' : '#ff9d2e', 220, 1.8, -Math.PI / 2);
      }
      return;
    }

    // Timed Fire Power: 3s active -> 3s cooldown -> press E to reactivate
    if (p.fireTimer > 0) {
      p.fireTimer = Math.max(0, p.fireTimer - dt);
      if (p.fireTimer === 0) {
        p.fireCd = CFG.fireCooldown;
      }
    } else if (p.fireCd > 0) {
      p.fireCd = Math.max(0, p.fireCd - dt);
    }

    if (input.firePressed && p.hasFireRelic) {
      state.btnFlash.fire = 0.2;
      if (p.fireTimer > 0) {
        // Already burning
      } else if (p.fireCd > 0) {
        showNotice(state, `FUEGO EN ${p.fireCd.toFixed(1)}s`, '#ff9966');
        if (audio) audio.denied();
      } else {
        p.fireTimer = CFG.fireDuration;
        showNotice(state, '¡FUEGO ACTIVO (3s)!', '#ffae42');
        if (audio) audio.powerup();
        spawnParticles(state, p.x + p.w / 2, p.y + p.h / 2, 20, '#ff8524', 210);
      }
    }
    const fireActive = p.fireTimer > 0;

    if (input.jumpPressed) p.jumpBuf = CFG.jumpBuffer;
    else if (p.jumpBuf > 0) p.jumpBuf = Math.max(0, p.jumpBuf - dt);

    if (p.grounded) {
      p.coyote = CFG.coyoteTime;
      p.canAirRoll = true;
      if (p.y + p.h <= 392) {
        if (p.x + p.w <= 345) { p.safeX = clamp(p.x, 30, 315); p.safeY = 350; }
        else if (p.x >= 575) { p.safeX = clamp(p.x, 580, 845); p.safeY = 350; }
      }
    } else if (p.coyote > 0) {
      p.coyote = Math.max(0, p.coyote - dt);
    }

    // Smooth medieval cloak flow: hangs straight when still, billows behind when moving/airborne
    const targetFlow = Math.abs(p.vx) > 14
      ? clamp(-p.vx / CFG.runSpeed, -1, 1)
      : (p.grounded ? 0 : -p.facing * 0.45);
    p.capeFlow += (targetFlow - p.capeFlow) * Math.min(1, dt * 10);

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0 && p.rollTimer <= 0) p.facing = moveDir;

    // Subtle stone footsteps when running across the castle bridge
    if (p.grounded && Math.abs(p.vx) > 120 && p.rollTimer <= 0 && p.stepSoundCd <= 0) {
      p.stepSoundCd = 0.24;
      if (audio) audio.step();
    }

    // Ethereal Phase-Shift (D — pure invulnerable light displacement, zero attack damage; faster & shorter CD with Storm Relic!)
    if (input.dashPressed && p.rollCd <= 0 && (p.grounded || p.canAirRoll)) {
      state.btnFlash.dash = 0.2;
      p.rollTimer = CFG.rollDuration;
      p.rollCd = p.hasStormRelic ? CFG.stormRollCooldown : CFG.rollCooldown;
      p.bowDraw = 0;
      if (!p.grounded) p.canAirRoll = false;
      p.vy = 0;
      p.vx = p.facing * CFG.rollSpeed * (p.hasStormRelic ? 1.2 : 1);
      if (audio) audio.dash();
      state.afterimages.push({ x: p.x, y: p.y, facing: p.facing, storm: p.hasStormRelic, life: 0.22, maxLife: 0.22 });
      spawnParticles(
        state,
        p.x + p.w / 2,
        p.y + p.h * 0.5,
        p.hasStormRelic ? 14 : 10,
        p.hasStormRelic ? '#8ef7ff' : '#fff0bd',
        p.hasStormRelic ? 185 : 135,
        1.4,
        p.facing > 0 ? Math.PI : 0
      );
    }

    if (p.rollTimer > 0) {
      p.rollTimer = Math.max(0, p.rollTimer - dt);
      const t = 1 - p.rollTimer / CFG.rollDuration;
      p.vx = p.facing * CFG.rollSpeed * (p.hasStormRelic ? 1.2 : 1) * (1 - t * 0.22);
      p.vy = 0;
      if (Math.random() < 0.72) {
        state.afterimages.push({ x: p.x, y: p.y, facing: p.facing, storm: p.hasStormRelic, life: 0.18, maxLife: 0.18 });
      }
      if (Math.random() < 0.7) {
        spawnParticles(
          state,
          p.x + p.w / 2,
          p.y + p.h * 0.5,
          1,
          p.hasStormRelic ? (Math.random() < 0.5 ? '#8ef7ff' : '#ffffff') : '#fff3c4',
          105
        );
      }
    } else {
      const drawSlow = p.bowDraw > 0 && p.grounded ? 0.55 : 1;
      const stormSpeed = p.hasStormRelic ? 1.22 : 1;
      const targetVx = moveDir * CFG.runSpeed * drawSlow * stormSpeed;
      if (p.hasStormRelic && p.grounded && Math.abs(p.vx) > 160 && Math.random() < 0.35) {
        spawnParticles(state, p.x + p.w / 2, p.y + p.h - 3, 1, '#8ef7ff', 70, 1.0, -Math.PI / 2);
      }
      const accel = p.grounded ? 2600 : 1850;
      if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
      else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

      if (p.jumpBuf > 0 && p.coyote > 0) {
        p.vy = CFG.jumpVel;
        p.grounded = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        spawnParticles(state, p.x + p.w / 2, p.y + p.h, 6, '#9c8f7d', 110, 1.4, -Math.PI / 2);
      }

      if (input.jumpReleased && p.vy < -120) {
        p.vy *= CFG.jumpCut;
      }

      p.vy = Math.min(CFG.maxFall, p.vy + CFG.gravity * dt);
    }

    moveAndCollide(p, dt, room);

    // Room 0 Sword-in-Stone Pickup: taking the Sacred Sword forges your Knight Armor & arms you!
    if (state.swordPickup.active) {
      if (Math.random() < 0.35) {
        spawnParticles(state, state.swordPickup.x + 14, state.swordPickup.y + 14, 1, '#fff0b2', 65, 1.2, -Math.PI / 2);
      }
      if (aabb(p, state.swordPickup)) {
        state.swordPickup.active = false;
        p.hasSword = true;
        state.shake = 6;
        if (audio) {
          audio.powerup();
          audio.clash();
        }
        spawnParticles(state, p.x + p.w / 2, p.y + p.h / 2, 26, '#ffe89c', 220);
        showNotice(state, '¡ESPADA Y ARMADURA FORJADAS! (A: espada · S: arco)', '#ffe89c');
      }
    }

    // 3-hit Devil May Cry Sword Combo (requires having picked up the Sacred Sword in Room 0)
    if (input.slashPressed && p.slashCd <= 0) {
      if (!p.hasSword) {
        showNotice(state, '¡TOMA LA ESPADA PRIMERO!', '#ffe082');
        if (audio) audio.denied();
      } else {
        state.btnFlash.slash = 0.18;
        p.bowDraw = 0;
        p.slashHitEnemy = false;

        if (input.up) {
          p.slashDir = 'up';
          p.comboStep = 1;
        } else if (input.down && !p.grounded) {
          p.slashDir = 'down';
          p.comboStep = 1;
        } else {
          p.slashDir = p.facing > 0 ? 'right' : 'left';
          p.comboStep = p.comboWindow > 0 ? (p.comboStep % 3) + 1 : 1;
        }

        const isFinisher = p.comboStep === 3;
        p.slashDur = isFinisher ? 0.23 : CFG.slashDuration;
        p.slashTimer = p.slashDur;
        p.slashCd = isFinisher ? 0.28 : CFG.slashCooldown;
        p.comboWindow = isFinisher ? 0 : CFG.comboWindow;

        if (p.slashDir === 'left' || p.slashDir === 'right') {
          const dir = p.slashDir === 'right' ? 1 : -1;
          const stepSpeed = isFinisher ? 220 : p.comboStep === 2 ? 120 : 75;
          if (p.grounded) p.vx = dir * stepSpeed;
        }
        if (audio) (isFinisher ? audio.slashHeavy() : audio.slash());
      }
    }

    // Ranger Bow: pull arrow from back quiver -> draw string -> release (unlocked with sword/armor)
    if (input.bowPressed && p.bowCd <= 0 && p.bowDraw <= 0 && p.rollTimer <= 0 && p.slashTimer <= 0) {
      if (!p.hasSword) {
        showNotice(state, '¡TOMA LA ESPADA PRIMERO!', '#ffe082');
        if (audio) audio.denied();
      } else {
        state.btnFlash.bow = 0.18;
        p.bowDraw = CFG.bowDrawTime;
        if (audio) audio.bowDraw();
      }
    }
    if (p.bowDraw > 0) {
      p.bowDraw = Math.max(0, p.bowDraw - dt);
      if (p.bowDraw === 0) {
        p.bowCd = CFG.arrowCooldown;
        p.bowRelease = CFG.bowReleaseVisual;
        const ax = p.facing > 0 ? p.x + p.w + 2 : p.x - 24;
        const ay = p.y + 15;
        state.projectiles.push({
          owner: 'player',
          kind: 'arrow',
          fire: fireActive,
          x: ax, y: ay, w: 22, h: 6,
          vx: p.facing * CFG.arrowSpeed,
          vy: CFG.arrowLift,
          life: 2.0,
        });
        if (audio) audio.bow();
        spawnParticles(
          state,
          ax + (p.facing > 0 ? 4 : 18),
          ay + 3,
          fireActive ? 9 : 5,
          fireActive ? '#ff7d26' : '#e8dcc4',
          fireActive ? 150 : 110,
          0.9,
          p.facing > 0 ? 0 : Math.PI
        );
      }
    }

    // Active slash collision (enemy + spike pogo + fire embers when imbued)
    if (p.slashTimer > 0) {
      const box = getSlashBox(p);
      if (fireActive && Math.random() < 0.6) {
        spawnParticles(state, box.x + Math.random() * box.w, box.y + Math.random() * box.h, 1, '#ff7d24', 90);
      }
      if (s.alive && !p.slashHitEnemy && aabb(box, s)) {
        p.slashHitEnemy = true;
        const kDir = p.x + p.w / 2 < s.x + s.w / 2 ? 1 : -1;
        const isFinisher = p.comboStep === 3;
        const dmg = CFG.slashDamage + (isFinisher ? CFG.slashFinisherBonus : 0) + (fireActive ? CFG.slashFireBonus : 0);
        damageSentinel(state, dmg, kDir, true, audio);
        addStyle(state, isFinisher ? 95 : 55, true);
        if (isFinisher) {
          state.hitstop = 0.08;
          state.shake = 7;
          spawnParticles(state, s.x + s.w / 2, s.y + s.h * 0.4, 18, fireActive ? '#ff8524' : '#ffe89c', 280);
        } else if (fireActive) {
          spawnParticles(state, s.x + s.w / 2, s.y + s.h * 0.4, 14, '#ff7722', 240);
        }
        if (p.slashDir === 'down') {
          p.vy = CFG.pogoVel;
          p.canAirRoll = true;
          addStyle(state, 35, false);
          if (audio) audio.pogo();
        } else if (p.slashDir === 'left' || p.slashDir === 'right') {
          p.vx = -kDir * (isFinisher ? 90 : 120);
        }
      }
      // Hit minions with hero sword combo (Fire breaks Shield Knights!)
      for (const m of state.minions) {
        if (m.alive && !p.slashHitEnemy && aabb(box, m)) {
          p.slashHitEnemy = true;
          const kDir = p.x + p.w / 2 < m.x + m.w / 2 ? 1 : -1;
          const isFinisher = p.comboStep === 3;
          const dmg = CFG.slashDamage + (isFinisher ? CFG.slashFinisherBonus : 0) + (fireActive ? CFG.slashFireBonus : 0);
          damageMinion(state, m, dmg, kDir, audio, { fire: fireActive });
          addStyle(state, isFinisher ? 80 : 45, true);
          if (p.slashDir === 'down') {
            p.vy = CFG.pogoVel;
            p.canAirRoll = true;
            if (audio) audio.pogo();
          }
          break;
        }
      }
    }

    // Molten lava pits — instant death on contact!
    for (const lv of getLavas(room)) {
      if (aabb(p, lv)) {
        damagePlayer(state, p.hp, 0, audio, true);
        break;
      }
    }

    // Timed minion reinforcements (Room 0 Antesala & Room 3 Catacombs)
    if ((state.roomIndex === 0 || state.roomIndex === 3) && state.minionQueue > 0 && p.hasSword) {
      state.minionSpawnTimer -= dt;
      const aliveCount = state.minions.filter((m) => m.alive).length;
      if (state.minionSpawnTimer <= 0 && aliveCount < (state.roomIndex === 3 ? 4 : 3)) {
        state.minionQueue -= 1;
        state.minionSpawnTimer = 2.7;
        const spawnX = state.roomIndex === 3 ? 815 : (state.minionQueue % 2 === 0 ? 810 : 520);
        const spawnOpts = state.roomIndex === 3 ? { minX: 700, maxX: 860 } : null;
        state.minions.push(makeMinion(spawnX, -1, 'guard', spawnOpts));
        spawnParticles(state, spawnX + 14, 366, 16, '#ff7a24', 180);
        if (audio) audio.fire();
        showNotice(state, '¡REFUERZO ENEMIGO APARECE!', '#ff8c52');
      }
    }

    for (const m of state.minions) {
      if (!m.alive) continue;
      if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
      const dx = (p.x + p.w / 2) - (m.x + m.w / 2);
      const dist = Math.abs(dx);
      const dy = Math.abs((p.y + p.h / 2) - (m.y + m.h / 2));
      m.timer -= dt;

      if (m.kind === 'archer') {
        // Elevated skeletal archer: stays on ledge, aims & fires bone arrows at player
        m.facing = dx < 0 ? -1 : 1;
        m.vx = 0;
        if (m.state === 'idle') {
          if (m.timer <= 0 && dist < 560) {
            m.state = 'windup';
            m.timer = 0.45;
            if (audio) audio.bowDraw();
          }
        } else if (m.state === 'windup') {
          if (m.timer <= 0) {
            m.state = 'recover';
            m.timer = 1.45;
            const aimX = (p.x + p.w / 2) - (m.x + m.w / 2);
            const aimY = (p.y + p.h * 0.4) - (m.y + 18);
            const len = Math.max(1, Math.hypot(aimX, aimY));
            state.projectiles.push({
              owner: 'enemy',
              kind: 'arrow',
              x: m.x + m.w / 2 + m.facing * 12,
              y: m.y + 16,
              w: 18, h: 6,
              vx: (aimX / len) * 380,
              vy: (aimY / len) * 380 - 35,
              life: 2.0,
            });
            if (audio) audio.bow();
          }
        } else if (m.state === 'recover') {
          if (m.timer <= 0) {
            m.state = 'idle';
            m.timer = 0.55;
          }
        }
        m.x = clamp(m.x, m.minX, m.maxX);
        if (p.rollTimer <= 0 && aabb(p, m)) {
          damagePlayer(state, 1, p.x < m.x ? -1 : 1, audio, false);
        }
        continue;
      }

      const playerInZone = p.x + p.w > m.minX - 40 && p.x < m.maxX + 40 && dy < 95;
      if (m.turnCd > 0) m.turnCd = Math.max(0, m.turnCd - dt);
      if (m.state === 'idle') {
        if (playerInZone) {
          const desiredFacing = dx < 0 ? -1 : 1;
          if (m.kind === 'shield' && m.shielded && desiredFacing !== m.facing) {
            if (!m.turning) {
              m.turning = true;
              m.turnCd = 0.48; // Heavy shield takes 0.48s to turn after hero phases behind!
            } else if (m.turnCd <= 0) {
              m.facing = desiredFacing;
              m.turning = false;
            }
          } else {
            m.facing = desiredFacing;
            m.turning = false;
            m.turnCd = 0;
          }
          const speed = m.kind === 'shield' ? 115 : 145;
          if (dist > 46 && !m.turning) m.vx = m.facing * speed;
          else m.vx *= 0.8;
          if (dist < 84 && !m.turning && m.timer <= 0) {
            m.vx = 0;
            m.state = 'windup';
            m.hitPlayer = false;
            m.timer = m.kind === 'shield' ? 0.34 : 0.28;
          }
        } else {
          if (m.x <= m.minX + 10) m.patrolDir = 1;
          else if (m.x >= m.maxX - 10) m.patrolDir = -1;
          m.facing = m.patrolDir;
          m.vx = m.patrolDir * (m.kind === 'shield' ? 78 : 95);
        }
      } else if (m.state === 'windup') {
        m.vx *= 0.8;
        if (m.timer <= 0) {
          m.state = 'attack';
          m.timer = 0.2;
          m.vx = m.facing * (m.kind === 'shield' ? 190 : 215);
          if (audio) audio.slash();
        }
      } else if (m.state === 'attack') {
        const mBox = { x: m.facing < 0 ? m.x - 38 : m.x + m.w - 4, y: m.y + 8, w: 42, h: 32 };
        if (!m.hitPlayer) {
          if (p.slashTimer > 0 && aabb(getSlashBox(p), mBox)) {
            m.hitPlayer = true;
            p.invuln = Math.max(p.invuln, 0.2);
            m.vx = -m.facing * 160;
            addStyle(state, 70, true);
            if (audio) audio.clash();
            spawnParticles(state, m.x + m.w / 2, m.y + 18, 12, '#fff5c2', 220);
          } else if (p.rollTimer <= 0 && aabb(mBox, p)) {
            m.hitPlayer = true;
            damagePlayer(state, 1, m.facing, audio, false);
          }
        }
        if (m.timer <= 0) {
          m.state = 'recover';
          m.vx = 0;
          m.timer = 0.45;
        }
      } else if (m.state === 'recover') {
        m.vx *= 0.85;
        if (m.timer <= 0) {
          m.state = 'idle';
          m.timer = 0.28;
        }
      }

      m.vy = Math.min(CFG.maxFall, m.vy + CFG.gravity * dt);
      moveAndCollide(m, dt, room);
      m.x = clamp(m.x, m.minX, m.maxX);
      if (p.rollTimer <= 0 && aabb(p, m)) {
        damagePlayer(state, 1, p.x < m.x ? -1 : 1, audio, false);
      }
    }

    // Room 2 Sky Lightning Strikes update (telegraph -> lethal vertical bolt)
    for (let i = state.strikes.length - 1; i >= 0; i--) {
      const st = state.strikes[i];
      st.timer -= dt;
      if (!st.active && st.timer <= 0) {
        st.active = true;
        st.timer = 0.18;
        state.shake = 8;
        state.flashSky = 0.45;
        if (audio) audio.thunder();
        spawnParticles(state, st.x + st.w / 2, 386, 18, '#8ef7ff', 240, 1.7, -Math.PI / 2);
      } else if (st.active) {
        if (!st.hitPlayer && p.rollTimer <= 0 && aabb({ x: st.x, y: 0, w: st.w, h: 392 }, p)) {
          st.hitPlayer = true;
          damagePlayer(state, st.dmg || 1, p.x + p.w / 2 < st.x + st.w / 2 ? -1 : 1, audio, false);
        }
        if (st.timer <= 0) state.strikes.splice(i, 1);
      }
    }

    // Boss AI: Room 1 (Ash) OR Room 2 (Storm) OR Room 4 (Void Sovereign)
    if (s.alive) {
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);
      const isStorm = s.kind === 'storm';
      const isVoid = s.kind === 'void';

      if (isVoid) {
        if (!s.blinkHidden && Math.random() < (s.berserk ? 0.65 : 0.35)) {
          state.particles.push({
            x: s.x + 10 + Math.random() * (s.w - 20),
            y: s.y + 14 + Math.random() * (s.h - 24),
            vx: (Math.random() - 0.5) * 40,
            vy: -45 - Math.random() * 45,
            life: 0.32 + Math.random() * 0.25,
            maxLife: 0.58,
            size: 2.5 + Math.random() * 2.5,
            color: Math.random() < 0.55 ? '#b84dff' : '#ff3d73',
          });
        }
      } else if (isStorm) {
        const sparkChance = s.phase >= 4 ? 0.85 : s.phase >= 3 ? 0.55 : 0.35;
        if (Math.random() < sparkChance) {
          state.particles.push({
            x: s.x + 8 + Math.random() * (s.w - 16),
            y: s.y + 12 + Math.random() * (s.h - 20),
            vx: (Math.random() - 0.5) * (s.phase >= 4 ? 95 : 45),
            vy: (s.phase >= 4 ? -80 : -40) - Math.random() * 45,
            life: 0.25 + Math.random() * 0.2,
            maxLife: 0.45,
            size: (s.phase >= 4 ? 2.8 : 2) + Math.random() * 2,
            color: s.phase >= 4 ? (Math.random() < 0.5 ? '#ffffff' : '#a8fbff') : (Math.random() < 0.6 ? '#7ef7ff' : '#ffffff'),
          });
        }
      } else {
        // Eerie dark smoke, embers & dripping crimson ichor as armor breaks
        if (Math.random() < 0.28) {
          state.particles.push({
            x: s.x + 12 + Math.random() * (s.w - 24),
            y: s.y + 20 + Math.random() * (s.h - 24),
            vx: (Math.random() - 0.5) * 18,
            vy: -36 - Math.random() * 28,
            life: 0.45 + Math.random() * 0.35,
            maxLife: 0.8,
            size: 3 + Math.random() * 3,
            color: Math.random() < 0.72 ? '#120e0f' : '#ff6b22',
          });
        }
        if (s.berserk && Math.random() < 0.55) {
          state.particles.push({
            x: s.x + 8 + Math.random() * (s.w - 16),
            y: s.y + 12 + Math.random() * (s.h - 20),
            vx: (Math.random() - 0.5) * 48,
            vy: -75 - Math.random() * 65,
            life: 0.3 + Math.random() * 0.25,
            maxLife: 0.55,
            size: 2.5 + Math.random() * 2.5,
            color: Math.random() < 0.55 ? '#ff3b14' : '#ffaa2b',
          });
        }
        if (s.damageStage >= 1 && Math.random() < (s.damageStage === 2 ? 0.35 : 0.16)) {
          state.particles.push({
            x: s.x + 18 + Math.random() * (s.w - 36),
            y: s.y + 26 + Math.random() * 28,
            vx: (Math.random() - 0.5) * 16,
            vy: 25,
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6,
            size: 2.2 + Math.random() * 1.5,
            color: Math.random() < 0.7 ? '#8f1018' : '#c92228',
          });
        }
      }

      const dx = (p.x + p.w / 2) - (s.x + s.w / 2);
      const dist = Math.abs(dx);
      const bossOnLeft = s.x + s.w / 2 < 460;
      const playerOnLeft = p.x + p.w / 2 < 460;
      const sameSide = !room.lava || bossOnLeft === playerOnLeft;
      const p2 = s.phase >= 2;
      const p3 = isStorm && s.phase >= 3;
      const p4 = isStorm && s.phase >= 4;
      const stormDmg = p4 ? 2 : 1;

      s.timer -= dt;
      // SHARED Fake-Out -> Eyes Ignite ("¡ALÉJATE!") -> BERSERKER AOE BLAST & Revival (Ash: 1 revive; Storm: 3 revives!)
      if (s.state === 'fakeout') {
        s.vx = 0;
        const eyeTrigger = s.phase === 1 ? 1.1 : 0.9;
        if (!s.eyesLit && s.timer <= eyeTrigger) {
          s.eyesLit = true;
          state.shake = s.phase >= 3 ? 6 : 4;
          if (audio) audio.dread();
          spawnParticles(state, s.x + s.w / 2, s.y + s.h - 26, 16, isStorm ? '#7ef7ff' : '#ff3814', 150);
          const warnMsg = isVoid
            ? '¡ALÉJATE! ¡EL ECLIPSE DESPIERTA SU FORMA FINAL!'
            : isStorm
              ? (s.phase === 3 ? '¡ALÉJATE! ¡ÚLTIMA REVIVIDA: SOBRECARGA MORTAL!' : s.phase === 2 ? '¡ALÉJATE! ¡REVIVE CON MÁS FURIA!' : '¡ALÉJATE! ¡DESPIERTA SU FASE BERSERKER!')
              : '¡ALÉJATE! ¡DESPIERTA SU FASE BERSERKER!';
          showNotice(state, warnMsg, isVoid ? '#e39bff' : isStorm ? '#8ef7ff' : '#ff4d4d');
        }
        if (s.eyesLit) {
          state.shake = Math.max(state.shake, s.phase >= 3 ? 3 : 1.8);
          if (Math.random() < 0.7) {
            spawnParticles(state, s.x + s.w / 2, s.y + s.h - 24, 1, isVoid ? '#c45cff' : isStorm ? '#6bf4ff' : (Math.random() < 0.5 ? '#ff3b14' : '#9e131b'), 130, 1.4, -Math.PI / 2);
          }
        }
        if (s.timer <= 0) {
          const bx = s.x + s.w / 2;
          const prevBottom = s.y + s.h;
          s.phase += 1;
          s.berserk = true;
          s.state = 'transform';
          s.timer = s.phase >= 3 ? 0.95 : 1.2;
          const isFinalStorm = isStorm && s.phase === 4;
          // Final Storm revival (3rd revive = Phase 4): glass cannon (12 HP, hits twice as hard & ultra-fast!)
          s.maxHp = isVoid ? 26 : isStorm ? (s.phase === 2 ? 22 : s.phase === 3 ? 20 : 12) : 26;
          s.hp = 1;
          s.w = isVoid ? 76 : isStorm ? 76 : 74;
          s.h = 114;
          s.x = (isStorm || isVoid)
            ? clamp(bx - s.w / 2, isVoid ? 60 : 186, 816)
            : clamp(bx - s.w / 2, bx < 460 ? CFG.leftLedgeMinX : CFG.rightLedgeMinX, bx < 460 ? 284 : 816);
          s.y = Math.min(276, prevBottom - s.h);
          state.shake = isFinalStorm ? 18 : 14;
          if (isStorm || isVoid) state.flashSky = isFinalStorm ? 0.95 : 0.7;

          // DANGEROUS BERSERKER TRANSFORMATION SHOCKWAVE: hurts player if standing too close (< 165 px)!
          const bCx = s.x + s.w / 2;
          const bCy = s.y + s.h * 0.55;
          state.shockwaves.push({
            x: bCx, y: bCy, r: 18, spd: isFinalStorm ? 640 : 520, life: 0.34, maxLife: 0.34,
            color: isVoid ? '#d66bff' : isFinalStorm ? '#ffffff' : (isStorm ? '#7ef7ff' : '#ff4818'),
          });
          const pDist = Math.hypot((p.x + p.w / 2) - bCx, (p.y + p.h / 2) - bCy);
          if (pDist < CFG.transformBlastRadius) {
            const kDir = p.x + p.w / 2 < bCx ? -1 : 1;
            damagePlayer(state, isFinalStorm ? 2 : 1, kDir, audio, false);
          }

          if (audio) {
            audio.setMusic('berserk');
            if (isStorm) audio.thunder();
            audio.roar();
          }
          spawnParticles(state, bCx, bCy, 52, isVoid ? '#b84dff' : isStorm ? '#6bf4ff' : '#ff4818', 360);
          spawnParticles(state, bCx, bCy, 30, isVoid ? '#ff3d73' : isStorm ? '#ffffff' : '#9e111b', 280);
          const wakeMsg = isVoid
            ? '¡MODO BERSERKER: SOBERANO DEL ECLIPSE!'
            : isStorm
              ? (s.phase === 4 ? '¡REVIVIDA 3/3: COLAPSO FINAL! (DAÑO x2 · FRÁGIL)' : s.phase === 3 ? '¡REVIVIDA 2/3: TORMENTA IMPLACABLE!' : '¡REVIVIDA 1/3: TEMPESTAD DESATADA!')
              : '¡MODO BERSERKER: ABOMINACIÓN DE LAS CENIZAS!';
          showNotice(state, wakeMsg, isVoid ? '#f0b8ff' : isFinalStorm ? '#ffffff' : (isStorm ? '#9beeff' : '#ff3b3b'));
        }
        s.vy = Math.min(CFG.maxFall, s.vy + CFG.gravity * dt);
        moveAndCollide(s, dt, room);
      } else if (s.state === 'transform') {
        s.vx = 0;
        const tDur = s.phase >= 3 ? 0.95 : 1.2;
        const tProg = clamp(1 - s.timer / tDur, 0, 1);
        s.hp = Math.max(1, Math.round(tProg * s.maxHp));
        state.shake = Math.max(state.shake, 3.2);
        if (Math.random() < 0.85) {
          spawnParticles(state, s.x + s.w / 2, s.y + s.h * 0.45, 2, isStorm ? '#7ef7ff' : (Math.random() < 0.5 ? '#ff5518' : '#a8111c'), 210);
        }
        if (s.timer <= 0) {
          s.hp = s.maxHp;
          s.state = 'idle';
          s.timer = p4 ? 0.08 : 0.16; // Merciless immediate pressure after Berserker awakening!
          state.shake = 9;
          if (audio) audio.slashHeavy();
          spawnParticles(state, s.x + s.w / 2, s.y + s.h * 0.4, 32, isStorm ? '#8ef7ff' : '#ff6a1a', 300);
        }
        s.vy = Math.min(CFG.maxFall, s.vy + CFG.gravity * dt);
        moveAndCollide(s, dt, room);
      } else if (isVoid) {
        // ---- ROOM 4 VOID SOVEREIGN BOSS AI (Blink Backstab + Shadow Waves + Eclipse Combos!) ----
        if (s.state === 'idle') {
          s.facing = dx < 0 ? -1 : 1;
          if (dist > 95) s.vx = s.facing * (p2 ? 295 : 195);
          else s.vx *= 0.85;
          if (s.timer <= 0) {
            s.vx = 0;
            s.state = 'windup';
            s.hitPlayer = false;
            s.leapCount += 1;
            if (s.leapCount % 3 === 0) {
              // Shadow Blink Teleport behind/near the player!
              s.attackType = 'blink';
              s.blinkHidden = true;
              const behind = p.x + p.w / 2 - p.facing * 88;
              s.blinkTargetX = clamp(behind - s.w / 2, 52, W - s.w - 52);
              s.timer = p2 ? 0.34 : 0.48;
              spawnParticles(state, s.x + s.w / 2, s.y + s.h * 0.5, 24, '#b84dff', 240);
              if (audio) audio.dash();
            } else if (dist < (p2 ? 190 : 158)) {
              s.attackType = 'combo';
              s.comboStep = 1;
              s.timer = p2 ? 0.18 : 0.3;
            } else {
              s.attackType = 'voidWave';
              s.timer = p2 ? 0.24 : 0.36;
            }
          }
        } else if (s.state === 'windup') {
          s.vx *= 0.8;
          if (s.attackType === 'blink') {
            if (Math.random() < 0.75) {
              spawnParticles(state, s.blinkTargetX + s.w / 2, 340, 1, Math.random() < 0.5 ? '#c45cff' : '#ff3d73', 110);
            }
          } else if (Math.random() < 0.65) {
            spawnParticles(state, s.x + s.w / 2, s.y + 24, 1, '#d678ff', 100);
          }
          if (s.timer <= 0) {
            s.state = 'attack';
            s.hitPlayer = false;
            if (s.attackType === 'blink') {
              s.x = s.blinkTargetX;
              s.y = 390 - s.h;
              s.blinkHidden = false;
              s.facing = (p.x + p.w / 2) < (s.x + s.w / 2) ? -1 : 1;
              s.attackType = 'combo';
              s.comboStep = 1;
              s.attackDur = p2 ? 0.15 : 0.18;
              s.timer = s.attackDur;
              s.vx = s.facing * (p2 ? 360 : 265);
              spawnParticles(state, s.x + s.w / 2, s.y + s.h * 0.5, 22, '#ff3d73', 260);
              if (audio) audio.slashHeavy();
            } else if (s.attackType === 'combo') {
              s.facing = dx < 0 ? -1 : 1;
              s.attackDur = p2 ? (s.comboStep >= 3 ? 0.18 : 0.13) : 0.17;
              s.timer = s.attackDur;
              s.vx = s.facing * (p2 ? 355 : 230);
              if (audio) (s.comboStep >= 3 ? audio.slashHeavy() : audio.slash());
            } else {
              // Crescent Void Waves sweeping across the Eclipse Sanctuary
              s.facing = dx < 0 ? -1 : 1;
              s.timer = 0.22;
              const bx = s.facing < 0 ? s.x - 24 : s.x + s.w + 2;
              const ys = p2 ? [356, 316, 276] : [356, 312];
              for (let wi = 0; wi < ys.length; wi++) {
                state.projectiles.push({
                  owner: 'enemy',
                  kind: 'voidWave',
                  x: bx, y: ys[wi], w: 22, h: 28,
                  vx: s.facing * ((p2 ? 520 : 420) - wi * 38),
                  vy: 0,
                  life: 2.3,
                });
              }
              if (audio) audio.slashHeavy();
            }
          }
        } else if (s.state === 'attack') {
          if (s.attackType === 'combo' && !s.hitPlayer) {
            const hitBox = getSentinelAttackBox(s);
            if (p.slashTimer > 0 && aabb(getSlashBox(p), hitBox)) {
              s.hitPlayer = true;
              p.invuln = Math.max(p.invuln, 0.25);
              state.hitstop = 0.07;
              state.shake = 6;
              p.vx = -s.facing * 180;
              s.vx = -s.facing * 150;
              addStyle(state, 120, true);
              showNotice(state, '¡CHOQUE DEL VACÍO!', '#e8a8ff');
              if (audio) audio.clash();
              spawnParticles(state, (p.x + s.x + s.w / 2) / 2, p.y + 20, 22, '#e39bff', 280);
            } else if (p.rollTimer <= 0 && aabb(hitBox, p)) {
              s.hitPlayer = true;
              damagePlayer(state, 1, s.facing, audio, false);
            }
          }
          if (s.timer <= 0) {
            const maxHits = p2 ? 4 : 3;
            if (s.attackType === 'combo' && s.comboStep < maxHits && dist < (p2 ? 245 : 195)) {
              s.comboStep += 1;
              s.facing = dx < 0 ? -1 : 1;
              s.state = 'windup';
              s.vx = 0;
              s.timer = p2 ? 0.07 : 0.14;
            } else {
              s.state = 'recover';
              s.vx = 0;
              s.comboStep = 0;
              s.timer = p2 ? 0.18 : 0.38;
            }
          }
        } else if (s.state === 'recover') {
          s.vx *= 0.85;
          if (s.timer <= 0) {
            s.state = 'idle';
            s.timer = p2 ? 0.12 : 0.3;
          }
        }

        if (!s.blinkHidden) {
          s.vy = Math.min(CFG.maxFall, s.vy + CFG.gravity * dt);
          moveAndCollide(s, dt, room);
          s.x = clamp(s.x, 42, W - s.w - 42);
          if (p.rollTimer <= 0 && aabb(p, s)) {
            damagePlayer(state, 1, p.x + p.w / 2 < s.x + s.w / 2 ? -1 : 1, audio, false);
          }
        }
      } else if (isStorm) {
        // ---- ROOM 2 STORM LORD BOSS AI (Phase 1 -> 3 Revivals -> Glass-Cannon Overload Phase 4!) ----
        if (s.state === 'idle') {
          s.facing = dx < 0 ? -1 : 1;
          if (dist > 82) s.vx = s.facing * (p4 ? 340 : p3 ? 295 : p2 ? 265 : 165);
          else s.vx *= 0.85;
          if (s.timer <= 0) {
            s.vx = 0;
            s.state = 'windup';
            s.hitPlayer = false;
            s.leapCount += 1;
            if (dist < (p4 ? 205 : p2 ? 175 : 148)) {
              s.attackType = 'combo';
              s.comboStep = 1;
              s.timer = p4 ? 0.14 : p3 ? 0.18 : p2 ? 0.22 : 0.36;
            } else if (s.leapCount % 3 === 0) {
              s.attackType = 'lightning';
              s.timer = p4 ? 0.2 : p3 ? 0.24 : p2 ? 0.28 : 0.44;
            } else if (dist > 195 && s.leapCount % 2 === 0) {
              s.attackType = 'lunge';
              s.timer = p4 ? 0.15 : p3 ? 0.19 : p2 ? 0.22 : 0.36;
            } else {
              s.attackType = 'fire';
              s.timer = p4 ? 0.15 : p3 ? 0.2 : p2 ? 0.24 : 0.38;
            }
          }
        } else if (s.state === 'windup') {
          s.vx *= 0.8;
          if (Math.random() < 0.65) {
            spawnParticles(state, s.x + s.w / 2, s.y + 24, 1, p4 ? '#ffffff' : '#8ef7ff', 100);
          }
          if (s.timer <= 0) {
            s.state = 'attack';
            s.hitPlayer = false;
            if (s.attackType === 'combo') {
              s.facing = dx < 0 ? -1 : 1;
              s.attackDur = p4 ? 0.12 : p2 ? (s.comboStep === 3 ? 0.2 : 0.14) : 0.19;
              s.timer = s.attackDur;
              s.vx = s.facing * (p4 ? 410 : p3 ? 340 : p2 ? (s.comboStep === 3 ? 350 : 285) : 190);
              if (audio) (s.comboStep >= 3 ? audio.slashHeavy() : audio.slash());
            } else if (s.attackType === 'lunge') {
              s.facing = dx < 0 ? -1 : 1;
              s.attackDur = p4 ? 0.2 : 0.24;
              s.timer = s.attackDur;
              s.vx = s.facing * (p4 ? 780 : p3 ? 720 : p2 ? 680 : 510);
              if (audio) audio.dash();
              spawnParticles(state, s.x + s.w / 2, s.y + 48, 16, p4 ? '#ffffff' : '#7ef7ff', 240);
            } else if (s.attackType === 'lightning') {
              s.timer = p4 ? 0.18 : p2 ? 0.24 : 0.32;
              const targetX = clamp(p.x + p.w / 2 - 20, 185, W - 80);
              const alt1 = clamp(targetX + (targetX < W / 2 ? 140 : -140), 185, W - 80);
              const tBase = p4 ? 0.3 : p3 ? 0.36 : p2 ? 0.4 : 0.58;
              state.strikes.push({ x: targetX, w: 40, timer: tBase, active: false, hitPlayer: false, dmg: stormDmg });
              state.strikes.push({ x: alt1, w: 40, timer: tBase + 0.1, active: false, hitPlayer: false, dmg: stormDmg });
              if (p2) {
                const alt2 = clamp(targetX + (targetX < W / 2 ? 275 : -275), 185, W - 80);
                state.strikes.push({ x: alt2, w: 40, timer: tBase + 0.2, active: false, hitPlayer: false, dmg: stormDmg });
              }
              if (p4) {
                const alt3 = clamp(targetX + (targetX < W / 2 ? -110 : 110), 185, W - 80);
                state.strikes.push({ x: alt3, w: 40, timer: tBase + 0.28, active: false, hitPlayer: false, dmg: stormDmg });
              }
              if (audio) audio.bowDraw();
            } else {
              s.timer = p4 ? 0.15 : 0.2;
              const bx = s.facing < 0 ? s.x - 24 : s.x + s.w + 2;
              state.projectiles.push({
                owner: 'enemy',
                kind: 'bolt',
                dmg: stormDmg,
                x: bx, y: 356, w: 26, h: 12,
                vx: s.facing * (p4 ? 640 : p3 ? 595 : p2 ? 560 : 450), vy: 0, life: 2.2,
              });
              if (p2) {
                state.projectiles.push({
                  owner: 'enemy',
                  kind: 'bolt',
                  dmg: stormDmg,
                  x: bx, y: 316, w: 24, h: 12,
                  vx: s.facing * (p4 ? 545 : 470), vy: 0, life: 2.0,
                });
              }
              if (audio) audio.slash();
            }
          }
        } else if (s.state === 'attack') {
          if ((s.attackType === 'combo' || s.attackType === 'lunge') && !s.hitPlayer) {
            const hitBox = getSentinelAttackBox(s);
            if (p.slashTimer > 0 && aabb(getSlashBox(p), hitBox)) {
              s.hitPlayer = true;
              p.invuln = Math.max(p.invuln, 0.25);
              state.hitstop = 0.07;
              state.shake = 6;
              p.vx = -s.facing * 180;
              s.vx = -s.facing * 150;
              addStyle(state, 110, true);
              showNotice(state, '¡CHOQUE RELÁMPAGO!', '#a6f7ff');
              if (audio) audio.clash();
              spawnParticles(state, (p.x + s.x + s.w / 2) / 2, p.y + 20, 20, '#b5fbff', 280);
            } else if (p.rollTimer <= 0 && aabb(hitBox, p)) {
              s.hitPlayer = true;
              damagePlayer(state, stormDmg, s.facing, audio, false);
            }
          }
          if (s.timer <= 0) {
            const maxHits = p4 ? 4 : p2 ? 3 : 2;
            if (s.attackType === 'combo' && s.comboStep < maxHits && dist < (p4 ? 260 : p2 ? 230 : 185)) {
              s.comboStep += 1;
              s.facing = dx < 0 ? -1 : 1;
              s.state = 'windup';
              s.vx = 0;
              s.timer = p4 ? 0.05 : p3 ? 0.07 : p2 ? 0.08 : 0.16;
            } else {
              s.state = 'recover';
              s.vx = 0;
              s.comboStep = 0;
              s.timer = p4 ? 0.13 : p3 ? 0.16 : p2 ? 0.2 : 0.44;
            }
          }
        } else if (s.state === 'recover') {
          s.vx *= 0.85;
          if (s.timer <= 0) {
            s.state = 'idle';
            s.timer = p4 ? 0.08 : p3 ? 0.11 : p2 ? 0.13 : 0.36;
          }
        }

        s.vy = Math.min(CFG.maxFall, s.vy + CFG.gravity * dt);
        moveAndCollide(s, dt, room);
        s.x = clamp(s.x, 184, 832);
        if (p.rollTimer <= 0 && aabb(p, s)) {
          damagePlayer(state, stormDmg, p.x + p.w / 2 < s.x + s.w / 2 ? -1 : 1, audio, false);
        }
      } else {
      if (s.state === 'idle') {
        s.facing = dx < 0 ? -1 : 1;
        if (sameSide && dist > 78) {
          s.vx = s.facing * (p2 ? 235 : 125);
        } else if (!sameSide) {
          const edgeX = bossOnLeft ? 275 : 580;
          const toEdge = edgeX - s.x;
          s.vx = Math.abs(toEdge) > 12 ? Math.sign(toEdge) * (p2 ? 195 : 105) : 0;
        } else {
          s.vx *= 0.85;
        }

        if (s.timer <= 0) {
          s.vx = 0;
          s.state = 'windup';
          s.hitPlayer = false;
          if (!sameSide) {
            s.leapCount += 1;
            if (s.leapCount % 2 === 1) {
              s.attackType = 'leap';
              s.timer = p2 ? 0.25 : 0.42;
            } else {
              s.attackType = 'fire';
              s.timer = p2 ? 0.26 : 0.48;
            }
          } else if (dist < (p2 ? 175 : 150)) {
            s.attackType = 'combo';
            s.comboStep = 1;
            s.timer = p2 ? 0.23 : 0.42;
          } else if (dist > 180 && Math.sin(state.time * 3) > 0) {
            s.attackType = 'fire';
            s.timer = p2 ? 0.26 : 0.46;
          } else {
            s.attackType = 'lunge';
            s.timer = p2 ? 0.23 : 0.42;
          }
        }
      } else if (s.state === 'windup') {
        s.vx *= 0.8;
        if ((s.attackType === 'fire' || s.attackType === 'leap' || s.attackType === 'combo') && Math.random() < 0.6) {
          spawnParticles(state, s.x + s.w / 2, s.y + (s.attackType === 'leap' ? s.h - 4 : 26), 1, '#ff7b24', 95);
        }
        if (s.timer <= 0) {
          s.state = 'attack';
          s.hitPlayer = false;
          if (s.attackType === 'combo') {
            const isFinisher = s.comboStep === 3;
            s.facing = dx < 0 ? -1 : 1;
            s.attackDur = p2 ? (isFinisher ? 0.21 : 0.14) : (isFinisher ? 0.28 : 0.2);
            s.timer = s.attackDur;
            const mult = p2 ? 1.45 : 1;
            s.vx = s.facing * (isFinisher ? 260 : s.comboStep === 2 ? 195 : 155) * mult;
            if (isFinisher) {
              state.shake = 5;
              spawnParticles(state, s.x + s.w / 2 + s.facing * 44, s.y + s.h - 4, 16, '#ff7a22', 230, 1.5, -Math.PI / 2);
            }
            if (audio) (isFinisher ? audio.slashHeavy() : audio.slash());
          } else if (s.attackType === 'lunge') {
            s.timer = 0.23;
            s.attackDur = 0.23;
            s.vx = s.facing * (p2 ? 540 : 410);
            if (audio) audio.dash();
          } else if (s.attackType === 'leap') {
            const targetX = playerOnLeft ? clamp(p.x, 70, 275) : clamp(p.x, 580, 800);
            s.facing = targetX < s.x ? -1 : 1;
            s.vy = -660;
            s.vx = clamp((targetX - s.x) / 0.88, -520, 520);
            s.grounded = false;
            s.airborne = true;
            s.timer = 1.2;
            if (audio) audio.fire();
            spawnParticles(state, s.x + s.w / 2, s.y + s.h, 16, '#ff6e22', 200, 1.4, -Math.PI / 2);
          } else {
            s.timer = 0.24;
            const fx = s.facing < 0 ? s.x - 20 : s.x + s.w + 2;
            const fy = 358;
            state.projectiles.push({
              owner: 'enemy',
              kind: 'fire',
              x: fx,
              y: fy,
              w: 22,
              h: 22,
              vx: s.facing * (p2 ? 450 : 390),
              vy: 0,
              life: 2.5,
            });
            // Phase 2 monster hurls a second higher arching fireball
            if (p2) {
              state.projectiles.push({
                owner: 'enemy',
                kind: 'fire',
                x: fx,
                y: fy - 42,
                w: 20,
                h: 20,
                vx: s.facing * 320,
                vy: -35,
                life: 2.2,
              });
            }
            if (audio) audio.fire();
            spawnParticles(state, fx + 11, fy + 11, 14, '#ff7722', 190, 1.4, s.facing < 0 ? Math.PI : 0);
          }
        }
      } else if (s.state === 'attack') {
        if (s.attackType === 'leap') {
          if (Math.random() < 0.7) {
            spawnParticles(state, s.x + s.w / 2, s.y + s.h - 8, 1, '#ff8028', 80);
          }
        } else if (s.attackType !== 'fire' && !s.hitPlayer) {
          const hitBox = getSentinelAttackBox(s);
          if (p.slashTimer > 0 && aabb(getSlashBox(p), hitBox)) {
            s.hitPlayer = true;
            p.invuln = Math.max(p.invuln, 0.25);
            state.hitstop = 0.075;
            state.shake = 6;
            p.vx = -s.facing * 180;
            s.vx = s.facing * -140;
            addStyle(state, 110, true);
            showNotice(state, '¡CHOQUE DE ESPADAS!', '#fff2b2');
            if (audio) audio.clash();
            spawnParticles(state, (p.x + s.x + s.w / 2) / 2, p.y + 20, 20, '#fff5c2', 290);
          } else if (p.rollTimer <= 0 && aabb(hitBox, p)) {
            s.hitPlayer = true;
            damagePlayer(state, 1, s.facing, audio, false);
          }
        }
        if (s.attackType !== 'leap' && s.timer <= 0) {
          if (s.attackType === 'combo' && s.comboStep < 3 && sameSide && dist < (p2 ? 235 : 185)) {
            s.comboStep += 1;
            s.facing = dx < 0 ? -1 : 1;
            s.state = 'windup';
            s.vx = 0;
            s.timer = s.comboStep === 3 ? (p2 ? 0.13 : 0.24) : (p2 ? 0.08 : 0.16);
          } else {
            s.state = 'recover';
            s.vx = 0;
            s.comboStep = 0;
            s.timer = p2 ? 0.22 : 0.56;
          }
        }
      } else if (s.state === 'recover') {
        s.vx *= 0.85;
        if (s.timer <= 0) {
          s.state = 'idle';
          s.timer = sameSide ? (p2 ? 0.14 : 0.45) : (p2 ? 0.24 : 0.65);
        }
      }

      const wasAirborne = s.airborne;
      s.vy = Math.min(CFG.maxFall, s.vy + CFG.gravity * dt);
      moveAndCollide(s, dt, room);

      const leftMax = p2 ? 284 : CFG.leftLedgeMaxX;
      const rightMax = p2 ? 816 : CFG.rightLedgeMaxX;
      if (!(s.state === 'attack' && s.attackType === 'leap') && s.grounded) {
        if (bossOnLeft) s.x = clamp(s.x, CFG.leftLedgeMinX, leftMax);
        else s.x = clamp(s.x, CFG.rightLedgeMinX, rightMax);
      } else {
        s.x = clamp(s.x, CFG.leftLedgeMinX, rightMax);
      }

      if (s.y + s.h > 410) {
        s.vy = -640;
        s.vx = s.x + s.w / 2 < 460 ? -240 : 240;
        s.attackType = 'leap';
        s.state = 'attack';
        s.airborne = true;
      }

      if (wasAirborne && s.grounded) {
        s.airborne = false;
        s.vx = 0;
        s.state = 'recover';
        s.attackType = 'combo';
        s.comboStep = 0;
        s.timer = p2 ? 0.34 : 0.45;
        state.shake = p2 ? 9 : 6;
        if (audio) (p2 ? audio.fire() : audio.hit());
        spawnParticles(state, s.x + s.w / 2, s.y + s.h, p2 ? 28 : 18, '#ff7722', 240, 1.6, -Math.PI / 2);
        // Berserker leap slam unleashes two fiery shockwaves sweeping left & right along the stone floor!
        if (p2) {
          for (const dir of [-1, 1]) {
            state.projectiles.push({
              owner: 'enemy',
              kind: 'fire',
              x: s.x + s.w / 2 + dir * 24 - 10,
              y: 368,
              w: 20,
              h: 20,
              vx: dir * 290,
              vy: 0,
              life: 0.72,
            });
          }
        }
      }

      if (s.state !== 'transform' && s.state !== 'fakeout' && p.rollTimer <= 0 && aabb(p, s)) {
        const kDir = p.x + p.w / 2 < s.x + s.w / 2 ? -1 : 1;
        damagePlayer(state, 1, kDir, audio, false);
      }
      } // end Ash Boss branch
    }

    // Flame Relic descends from the sky beam down to the stone floor, then can be collected
    if (state.relic.active) {
      const r = state.relic;
      if (r.descending) {
        r.y += 265 * dt;
        if (Math.random() < 0.85) {
          spawnParticles(state, r.x + r.w / 2, r.y + r.h / 2, 1, Math.random() < 0.5 ? '#ffe89c' : '#ff7b24', 95, 1.4, -Math.PI / 2);
        }
        if (r.y >= r.targetY) {
          r.y = r.targetY;
          r.descending = false;
          state.shake = 5;
          if (audio) audio.powerup();
          spawnParticles(state, r.x + r.w / 2, r.y + r.h, 22, '#ffae42', 210, 1.8, -Math.PI / 2);
          showNotice(state, '¡RECOGE LA LLAMA DEL CABALLERO!', '#ffae42');
        }
      } else {
        if (Math.random() < 0.55) {
          spawnParticles(state, r.x + 13, r.y + 13, 1, Math.random() < 0.5 ? '#ff9d2e' : '#ff4d14', 85);
        }
        if (aabb(p, r)) {
          r.active = false;
          p.ascendTimer = CFG.ascendDuration;
          p.ascendBaseY = 350;
          p.ascendBurst = false;
          p.ascendKind = r.kind || 'fire';
          p.invuln = CFG.ascendDuration + 0.4;
          p.vx = 0;
          p.vy = 0;
          p.rollTimer = 0;
          p.bowDraw = 0;
          if (audio) audio.bowDraw();
          showNotice(
            state,
            p.ascendKind === 'eclipse' ? '¡ABSORBIENDO EL ECLIPSE!' : p.ascendKind === 'storm' ? '¡ABSORBIENDO LA TORMENTA!' : '¡ABSORBIENDO LA LLAMA!',
            p.ascendKind === 'eclipse' ? '#f0b8ff' : p.ascendKind === 'storm' ? '#9be8ff' : '#ffbe55'
          );
        }
      }
    }

    // Projectiles (player arrows + fire arrows + enemy fireballs)
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      if (pr.kind === 'arrow') {
        pr.vy += CFG.arrowGravity * dt;
        if (pr.fire && Math.random() < 0.7) {
          spawnParticles(state, pr.x + pr.w / 2, pr.y + pr.h / 2, 1, Math.random() < 0.5 ? '#ffaa33' : '#ff4d14', 65);
        }
      } else if (pr.kind === 'fire' && Math.random() < 0.65) {
        spawnParticles(state, pr.x + pr.w / 2, pr.y + pr.h / 2, 1, Math.random() < 0.5 ? '#ff9d2e' : '#ff4419', 70);
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      let remove = pr.life <= 0 || pr.x < -30 || pr.x > W + 30 || pr.y > H + 20;
      if (!remove && pr.owner === 'player') {
        if (s.alive && aabb(pr, s)) {
          const dmg = CFG.arrowDamage + (pr.fire ? CFG.arrowFireBonus : 0);
          damageSentinel(state, dmg, pr.vx > 0 ? 1 : -1, false, audio);
          addStyle(state, pr.fire ? 45 : 30, true);
          if (pr.fire) {
            spawnParticles(state, pr.x + pr.w / 2, pr.y + pr.h / 2, 14, '#ff7722', 200);
          }
          remove = true;
        }
        if (!remove) {
          for (const m of state.minions) {
            if (m.alive && aabb(pr, m)) {
              const dmg = CFG.arrowDamage + (pr.fire ? CFG.arrowFireBonus : 0);
              damageMinion(state, m, dmg, pr.vx > 0 ? 1 : -1, audio, { fire: !!pr.fire });
              addStyle(state, 30, true);
              remove = true;
              break;
            }
          }
        }
      } else if (!remove && pr.owner === 'enemy') {
        if (p.rollTimer <= 0 && aabb(pr, p)) {
          damagePlayer(state, pr.dmg || 1, pr.vx > 0 ? 1 : -1, audio, false);
          spawnParticles(
            state,
            pr.x + pr.w / 2,
            pr.y + pr.h / 2,
            14,
            pr.kind === 'voidWave' ? '#d678ff' : pr.kind === 'bolt' ? '#7ef7ff' : '#ff6a1a',
            200
          );
          remove = true;
        }
      }

      if (!remove) {
        for (const solid of room.solids) {
          if (solid.kind !== 'ledge' && aabb(pr, solid)) {
            const fiery = pr.kind === 'fire' || pr.fire;
            spawnParticles(
              state,
              pr.x + pr.w / 2,
              pr.y + pr.h / 2,
              fiery ? 12 : 6,
              pr.kind === 'bolt' ? '#7ef7ff' : fiery ? '#ff6a1a' : '#d4c3a3',
              140
            );
            remove = true;
            break;
          }
        }
      }

      if (remove) state.projectiles.splice(i, 1);
    }

    // Room portcullis exit: advance to next room OR Victory (Practice mode ends cleanly after defeating the chosen boss)
    if (state.doorOpen && aabb(p, room.door)) {
      if (!state.practice && state.roomIndex < ROOMS.length - 1) {
        advanceToRoom(state, state.roomIndex + 1, audio);
      } else {
        state.status = 'victory';
        if (state.run && !state.practice) {
          const rankInfo = computeFinalRank(state.run);
          state.run.finalRank = rankInfo;
          const prevBest = loadBestRecord();
          if (!prevBest || state.run.time < prevBest.bestTime) {
            state.run.newRecord = true;
            saveBestRecord({ bestTime: state.run.time, bestRank: rankInfo.rank });
          }
        }
        if (audio) {
          audio.setMusic('none');
          audio.victory();
        }
        spawnParticles(state, p.x + p.w / 2, p.y + p.h / 2, 28, '#f5de9e', 240);
      }
    }
  }

  // ---- Dark Gothic Castle & Storm Battlements Renderer ----
  function drawBackdropImage(ctx, img, state, dimAlpha) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    const parallax = -((state.player.x / W) - 0.5) * 28;
    const drawW = W + 44;
    const drawH = H + 16;
    ctx.drawImage(img, -22 + parallax, -8, drawW, drawH);
    ctx.fillStyle = `rgba(6, 7, 10, ${dimAlpha})`;
    ctx.fillRect(0, 0, W, H);
    return true;
  }

  function drawBackground(ctx, state) {
    const room = getRoom(state);

    if (room.theme === 'eclipse') {
      // Room 4: Eclipse Sanctuary — painted obsidian eclipse hall with subtle parallax & fallback
      const flash = state.flashSky;
      const hasArt = drawBackdropImage(ctx, BACKDROPS.eclipse, state, flash > 0.1 ? 0.16 : 0.3);
      if (!hasArt) {
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, flash > 0.1 ? '#361533' : '#09040d');
        bg.addColorStop(0.55, flash > 0.1 ? '#4a1b3d' : '#16091e');
        bg.addColorStop(1, '#0b050e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Giant solar eclipse in center sky (procedural fallback)
        const ex = W / 2 - ((state.player.x / W) - 0.5) * 20;
        const ey = 148;
        const ep = 0.88 + Math.sin(state.time * 3.5) * 0.12;
        const corona = ctx.createRadialGradient(ex, ey, 42, ex, ey, 165);
        corona.addColorStop(0, `rgba(255, 62, 108, ${0.72 * ep})`);
        corona.addColorStop(0.35, `rgba(168, 42, 220, ${0.34 * ep})`);
        corona.addColorStop(1, 'rgba(60, 10, 90, 0)');
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(ex, ey, 165, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#050208';
        ctx.beginPath();
        ctx.arc(ex, ey, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff6b8f';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Ruined obsidian gothic columns framing the Eclipse Sanctuary
        for (const px of [58, 225, 690, 860]) {
          ctx.fillStyle = '#110817';
          ctx.fillRect(px, 0, 44, 390);
          ctx.strokeStyle = '#2d163d';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(px, 0, 44, 390);
        }
      }

      // Drifting violet-crimson sanctuary mist
      ctx.fillStyle = 'rgba(98, 30, 132, 0.16)';
      for (let i = 0; i < 5; i++) {
        const fx = ((i * 220 + state.time * 14) % (W + 240)) - 120;
        ctx.beginPath();
        ctx.ellipse(fx, 355 + (i % 2) * 18, 155, 30, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Violet-crimson eclipse braziers
      for (const tc of room.torches) {
        const flick = Math.sin(state.time * 16 + tc.x) * 3.5;
        const glow = ctx.createRadialGradient(tc.x, tc.y, 2, tc.x, tc.y, 118 + flick);
        glow.addColorStop(0, 'rgba(225, 110, 255, 0.44)');
        glow.addColorStop(0.45, 'rgba(185, 36, 98, 0.18)');
        glow.addColorStop(1, 'rgba(80, 10, 120, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, 122, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22142b';
        ctx.fillRect(tc.x - 4, tc.y + 6, 8, 18);
        ctx.fillStyle = '#e07dff';
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, 5 + flick * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tc.x, tc.y - 1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating crimson/violet eclipse motes
      for (const e of state.embers) {
        ctx.fillStyle = e.warm
          ? `rgba(255, 84, 132, ${e.a + 0.25})`
          : `rgba(196, 122, 255, ${e.a + 0.18})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (flash > 0.02) {
        ctx.fillStyle = `rgba(220, 110, 255, ${flash * 0.3})`;
        ctx.fillRect(0, 0, W, H);
      }
      return;
    }

    if (room.theme === 'storm') {
      // Stormy midnight sky above the castle battlements
      const flash = state.flashSky;
      const hasArt = drawBackdropImage(ctx, BACKDROPS.storm, state, flash > 0.1 ? 0.14 : 0.28);
      if (!hasArt) {
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, flash > 0.1 ? '#1e324a' : '#05080f');
        bg.addColorStop(0.55, flash > 0.1 ? '#29405c' : '#0c1320');
        bg.addColorStop(1, '#070a12');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Distant jagged dark-castle spires & gothic cathedral skyline silhouetted behind battlements
        ctx.fillStyle = '#070a10';
        ctx.beginPath();
        ctx.moveTo(0, 390);
        ctx.lineTo(0, 235); ctx.lineTo(52, 235); ctx.lineTo(74, 150); ctx.lineTo(96, 235);
        ctx.lineTo(190, 235); ctx.lineTo(220, 125); ctx.lineTo(250, 235);
        ctx.lineTo(410, 255); ctx.lineTo(445, 165); ctx.lineTo(480, 255);
        ctx.lineTo(650, 240); ctx.lineTo(690, 130); ctx.lineTo(730, 240);
        ctx.lineTo(860, 250); ctx.lineTo(960, 220); ctx.lineTo(960, 390);
        ctx.closePath();
        ctx.fill();
      }

      // Drifting storm mist layers across the rooftop
      ctx.fillStyle = `rgba(28, 44, 68, ${hasArt ? 0.18 + flash * 0.18 : 0.5 + flash * 0.35})`;
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 195 + state.time * 18) % (W + 240)) - 120;
        const cy = (hasArt ? 280 : 62) + (i % 3) * 36;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 145, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Low gothic battlement crenellations (almenas) behind the rooftop walkway
      const parapetGrad = ctx.createLinearGradient(0, 324, 0, 392);
      parapetGrad.addColorStop(0, '#182130');
      parapetGrad.addColorStop(1, '#0b1018');
      ctx.fillStyle = parapetGrad;
      ctx.fillRect(0, 348, W, 44);
      for (let bx = 12; bx < W; bx += 72) {
        ctx.fillStyle = '#182130';
        ctx.fillRect(bx, 324, 38, 26);
        ctx.fillStyle = 'rgba(130, 200, 245, 0.16)';
        ctx.fillRect(bx + 1, 324, 36, 2.5);
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, 324, 38, 26);
      }

      // Flickering storm-braziers on the rooftop with wider atmospheric light bloom
      for (const tc of room.torches) {
        const flick = Math.sin(state.time * 18 + tc.x) * 3.5;
        const glow = ctx.createRadialGradient(tc.x, tc.y, 2, tc.x, tc.y, 118 + flick);
        glow.addColorStop(0, 'rgba(145, 235, 255, 0.42)');
        glow.addColorStop(0.45, 'rgba(70, 145, 215, 0.16)');
        glow.addColorStop(1, 'rgba(40, 90, 160, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, 122, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#26303d';
        ctx.fillRect(tc.x - 4, tc.y + 6, 8, 18);
        ctx.fillStyle = '#9beeff';
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, 5 + flick * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tc.x, tc.y - 1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Driving diagonal rain streaks
      ctx.strokeStyle = 'rgba(175, 218, 252, 0.34)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (const r of state.rain) {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 6, r.y + r.len);
      }
      ctx.stroke();

      if (flash > 0.02) {
        ctx.fillStyle = `rgba(210, 240, 255, ${flash * 0.35})`;
        ctx.fillRect(0, 0, W, H);
      }
      return;
    }

    // Deep nocturnal gothic castle hall (Rooms 0 & 1)
    const hasArt = drawBackdropImage(ctx, BACKDROPS.castle, state, 0.36);
    if (!hasArt) {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#050609');
      bg.addColorStop(0.55, '#0b0c10');
      bg.addColorStop(1, '#090707');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Distant gothic cathedral arches & ribbed ceiling vaults
      ctx.fillStyle = '#08090c';
      for (let i = 0; i < 4; i++) {
        const ax = 95 + i * 220;
        ctx.beginPath();
        ctx.moveTo(ax, 395);
        ctx.lineTo(ax, 130);
        ctx.quadraticCurveTo(ax + 75, 22, ax + 150, 130);
        ctx.lineTo(ax + 150, 395);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#14161c';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Tall ruined gothic lancet windows showing dark moonlit sky
      const windows = [{ x: 105, y: 66, w: 72, h: 205 }, { x: 250, y: 104, w: 56, h: 160 }];
      for (let idx = 0; idx < windows.length; idx++) {
        const win = windows[idx];
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(win.x, win.y + win.h);
        ctx.lineTo(win.x, win.y + 44);
        ctx.quadraticCurveTo(win.x + win.w / 2, win.y - 18, win.x + win.w, win.y + 44);
        ctx.lineTo(win.x + win.w, win.y + win.h);
        ctx.closePath();
        ctx.clip();
        const sky = ctx.createLinearGradient(win.x, win.y, win.x, win.y + win.h);
        sky.addColorStop(0, '#131b26');
        sky.addColorStop(1, '#1e2733');
        ctx.fillStyle = sky;
        ctx.fillRect(win.x, win.y - 10, win.w, win.h + 10);
        if (idx === 0) {
          ctx.fillStyle = 'rgba(225, 232, 238, 0.72)';
          ctx.beginPath();
          ctx.arc(win.x + 44, win.y + 58, 15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Soft volumetric moonlight shafts cutting diagonally through the castle mist
    for (const sx of [120, 290, 690]) {
      const beam = ctx.createLinearGradient(sx, 20, sx + 185, 395);
      beam.addColorStop(0, 'rgba(182, 208, 232, 0.08)');
      beam.addColorStop(1, 'rgba(182, 208, 232, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 68, 0);
      ctx.lineTo(sx + 230, 395);
      ctx.lineTo(sx + 120, 395);
      ctx.closePath();
      ctx.fill();
    }

    // Drifting low castle fog bands for depth separation between backdrop and combat
    ctx.fillStyle = 'rgba(26, 22, 24, 0.24)';
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 230 + state.time * 10) % (W + 260)) - 130;
      ctx.beginPath();
      ctx.ellipse(fx, 358 + (i % 2) * 18, 160, 28, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hanging rusted dungeon chains swaying gently from high ceiling
    ctx.strokeStyle = 'rgba(28, 24, 23, 0.9)';
    ctx.lineWidth = 2.4;
    for (const ch of [{ x: 355, h: 145 }, { x: 465, h: 185 }, { x: 760, h: 135 }]) {
      const sway = Math.sin(state.time * 1.4 + ch.x) * 3;
      ctx.beginPath();
      ctx.moveTo(ch.x, 0);
      ctx.quadraticCurveTo(ch.x + sway * 0.5, ch.h * 0.5, ch.x + sway, ch.h);
      ctx.stroke();
      for (let cy = 12; cy < ch.h; cy += 14) {
        ctx.strokeRect(ch.x + sway * (cy / ch.h) - 2, cy, 4, 7);
      }
    }

    // Flickering medieval iron wall sconces with rich dynamic amber glow
    for (const tc of room.torches) {
      const flick = Math.sin(state.time * 16 + tc.x) * 4;
      const glow = ctx.createRadialGradient(tc.x, tc.y, 2, tc.x, tc.y, 118 + flick);
      glow.addColorStop(0, 'rgba(255, 168, 62, 0.44)');
      glow.addColorStop(0.4, 'rgba(235, 90, 20, 0.16)');
      glow.addColorStop(1, 'rgba(200, 60, 10, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tc.x, tc.y, 124, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#26221f';
      ctx.fillRect(tc.x - 4, tc.y + 6, 8, 18);
      ctx.fillStyle = '#ff9829';
      ctx.beginPath();
      ctx.arc(tc.x, tc.y, 5.2 + flick * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.arc(tc.x, tc.y - 1, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fiery chasm glow rising from the dungeon abyss below lava pits
    for (const lv of getLavas(room)) {
      const lavaPulse = 0.85 + Math.sin(state.time * 5.2) * 0.15;
      const chasm = ctx.createLinearGradient(0, 325, 0, 540);
      chasm.addColorStop(0, 'rgba(255, 80, 20, 0)');
      chasm.addColorStop(0.65, `rgba(215, 62, 14, ${0.24 * lavaPulse})`);
      chasm.addColorStop(1, `rgba(255, 92, 18, ${0.44 * lavaPulse})`);
      ctx.fillStyle = chasm;
      ctx.fillRect(lv.x - 28, 325, lv.w + 56, 215);
    }

    // Floating ash & glowing embers
    for (const e of state.embers) {
      ctx.fillStyle = e.warm
        ? `rgba(255, 152, 58, ${e.a + 0.24})`
        : `rgba(192, 186, 178, ${e.a * 0.85})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGeometry(ctx, state) {
    const room = getRoom(state);
    // Rich weathered medieval castle stonework, vaulted bridge arches & hanging moss
    for (const s of room.solids) {
      if (s.kind === 'wall') continue;

      if (s.kind === 'stair') {
        // Gothic castle stone stairs rising up to the stormy rooftop
        const grad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
        grad.addColorStop(0, '#2c313b');
        grad.addColorStop(0.4, '#1b1f26');
        grad.addColorStop(1, '#0c0e12');
        ctx.fillStyle = grad;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        // Flagstone stair tread lip
        ctx.fillStyle = '#535c6b';
        ctx.fillRect(s.x, s.y, s.w, 6);
        ctx.strokeStyle = '#101318';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(s.x, s.y, s.w, s.h);
      } else if (s.kind === 'stone') {
        // Deep subterranean shadow base
        const grad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
        grad.addColorStop(0, '#272422');
        grad.addColorStop(0.35, '#191716');
        grad.addColorStop(1, '#0c0b0b');
        ctx.fillStyle = grad;
        ctx.fillRect(s.x, s.y, s.w, s.h);

        // Staggered medieval cobblestone / ashlar blocks with tonal variety
        const rowH = 26;
        for (let r = 0; r < 6; r++) {
          const by = s.y + 12 + r * rowH;
          if (by >= s.y + s.h) break;
          const off = (r % 2) * 26;
          for (let bx = s.x - off; bx < s.x + s.w; bx += 52) {
            const x0 = Math.max(s.x, bx);
            const x1 = Math.min(s.x + s.w, bx + 50);
            if (x1 - x0 < 6) continue;
            const shade = ((r * 7 + Math.floor(bx / 52) * 13) % 3);
            ctx.fillStyle = shade === 0 ? '#23201e' : shade === 1 ? '#1d1b19' : '#171514';
            ctx.fillRect(x0 + 1, by + 1, x1 - x0 - 2, rowH - 3);
            // Subtle top-edge highlight on individual bricks
            ctx.fillStyle = 'rgba(255, 240, 215, 0.05)';
            ctx.fillRect(x0 + 2, by + 1, x1 - x0 - 4, 2);
          }
        }

        // Recessed gothic support arches carved into the castle bridge underside
        ctx.fillStyle = '#090808';
        for (let ax = s.x + 34; ax < s.x + s.w - 88; ax += 116) {
          ctx.beginPath();
          ctx.moveTo(ax, s.y + s.h);
          ctx.lineTo(ax, s.y + 72);
          ctx.quadraticCurveTo(ax + 38, s.y + 34, ax + 76, s.y + 72);
          ctx.lineTo(ax + 76, s.y + s.h);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#332e2a';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Overhanging weathered stone bridge capstones (flagstones) along walkable surface
        const isStormRoom = room.theme === 'storm';
        for (let cx = s.x; cx < s.x + s.w; cx += 42) {
          const cw = Math.min(40, s.x + s.w - cx);
          const chip = (cx * 3) % 5;
          ctx.fillStyle = isStormRoom
            ? (chip % 2 === 0 ? '#323c4a' : '#29323f')
            : (chip % 2 === 0 ? '#413b35' : '#36312b');
          ctx.fillRect(cx, s.y, cw, 12);
          ctx.fillStyle = isStormRoom ? 'rgba(145, 205, 245, 0.42)' : '#695f53';
          ctx.fillRect(cx + 1, s.y, cw - 2, 3);
          ctx.strokeStyle = '#100e0d';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx, s.y, cw, 12);
          // Occasional dark moss & hanging root wisps under the lip
          if ((cx / 42) % 3 === 1) {
            ctx.fillStyle = isStormRoom ? '#1c2e2e' : '#253522';
            ctx.fillRect(cx + 6, s.y + 1, 16, 4);
            ctx.fillRect(cx + 10, s.y + 5, 6, 8);
          }
        }

        // Dynamic warm lava rim-reflection along stone walls facing molten pits
        const glowA = 0.28 + Math.sin(state.time * 5.2) * 0.08;
        for (const lv of getLavas(room)) {
          if (Math.abs((s.x + s.w) - lv.x) <= 2) {
            const rim = ctx.createLinearGradient(s.x + s.w - 34, 0, s.x + s.w, 0);
            rim.addColorStop(0, 'rgba(255, 92, 20, 0)');
            rim.addColorStop(1, `rgba(255, 118, 32, ${glowA})`);
            ctx.fillStyle = rim;
            ctx.fillRect(s.x + s.w - 34, s.y, 34, s.h);
          }
          if (Math.abs(s.x - (lv.x + lv.w)) <= 2) {
            const rim = ctx.createLinearGradient(s.x, 0, s.x + 34, 0);
            rim.addColorStop(0, `rgba(255, 118, 32, ${glowA})`);
            rim.addColorStop(1, 'rgba(255, 92, 20, 0)');
            ctx.fillStyle = rim;
            ctx.fillRect(s.x, s.y, 34, s.h);
          }
        }

        // Cracked stone edge bevel facing the chasm
        ctx.strokeStyle = '#0d0c0b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(s.x, s.y, s.w, s.h);
      } else if (s.kind === 'ledge') {
        // Broken floating gothic stone slab with iron bracket underneath
        ctx.fillStyle = '#2c2925';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#524b42';
        ctx.fillRect(s.x, s.y, s.w, 4);
        ctx.strokeStyle = '#12100f';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(s.x, s.y, s.w, s.h);
        // Stone corbel brackets supporting the ledge
        ctx.fillStyle = '#1e1c1a';
        ctx.beginPath();
        ctx.moveTo(s.x + 12, s.y + s.h); ctx.lineTo(s.x + 26, s.y + s.h); ctx.lineTo(s.x + 12, s.y + s.h + 14);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(s.x + s.w - 12, s.y + s.h); ctx.lineTo(s.x + s.w - 26, s.y + s.h); ctx.lineTo(s.x + s.w - 12, s.y + s.h + 14);
        ctx.closePath();
        ctx.fill();
      } else {
        // Chasm floor darkened with cracked stone & subtle lava ember seams
        ctx.fillStyle = '#0d0a09';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#241b17';
        ctx.fillRect(s.x, s.y, s.w, 6);
        // Glowing subterranean ember cracks below the spikes
        ctx.strokeStyle = 'rgba(255, 92, 24, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x + 24, s.y + 42); ctx.lineTo(s.x + 68, s.y + 36); ctx.lineTo(s.x + 102, s.y + 50);
        ctx.moveTo(s.x + 115, s.y + 38); ctx.lineTo(s.x + 162, s.y + 46);
        ctx.stroke();
      }
    }

    // Molten lava pits filling chasms (instant lethal hazard, supports 1 or more pits)
    for (const lv of getLavas(room)) {
      const lavaGlow = ctx.createLinearGradient(0, lv.y - 54, 0, lv.y + 18);
      lavaGlow.addColorStop(0, 'rgba(255, 92, 18, 0)');
      lavaGlow.addColorStop(1, 'rgba(255, 118, 24, 0.45)');
      ctx.fillStyle = lavaGlow;
      ctx.fillRect(lv.x, lv.y - 54, lv.w, 72);

      const magma = ctx.createLinearGradient(0, lv.y, 0, H);
      magma.addColorStop(0, '#ffae2b');
      magma.addColorStop(0.22, '#ff5914');
      magma.addColorStop(0.65, '#a81e0a');
      magma.addColorStop(1, '#4a0b05');
      ctx.fillStyle = magma;
      ctx.beginPath();
      ctx.moveTo(lv.x, H);
      for (let x = lv.x; x <= lv.x + lv.w; x += 10) {
        const wave = Math.sin(state.time * 4.5 + x * 0.08) * 3.5 + Math.cos(state.time * 2.8 - x * 0.05) * 2;
        ctx.lineTo(x, lv.y + wave);
      }
      ctx.lineTo(lv.x + lv.w, H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fff0a0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = lv.x; x <= lv.x + lv.w; x += 10) {
        const wave = Math.sin(state.time * 4.5 + x * 0.08) * 3.5 + Math.cos(state.time * 2.8 - x * 0.05) * 2;
        if (x === lv.x) ctx.moveTo(x, lv.y + wave + 1);
        else ctx.lineTo(x, lv.y + wave + 1);
      }
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const cycle = (state.time * (0.9 + i * 0.22) + i * 0.37) % 1;
        const bx = lv.x + 18 + i * ((lv.w - 36) / 3);
        const by = lv.y + 12 - cycle * 10;
        const br = Math.sin(cycle * Math.PI) * 7;
        if (br > 1.2) {
          ctx.fillStyle = '#ff9824';
          ctx.beginPath();
          ctx.arc(bx, by, br, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff2a8';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }

    // Room 0: Sacred Sword embedded in ancient stone pedestal (grants Knight Armor + Weapons!)
    if (state.swordPickup.active) {
      const sp = state.swordPickup;
      const sx = sp.x + sp.w / 2;
      const sy = sp.y + sp.h;
      const glowPulse = 0.65 + Math.sin(state.time * 4.5) * 0.35;

      // Soft warm sanctuary glow around the blade
      const gl = ctx.createRadialGradient(sx, sy - 22, 4, sx, sy - 22, 46);
      gl.addColorStop(0, `rgba(255, 240, 175, ${0.42 * glowPulse})`);
      gl.addColorStop(0.6, `rgba(220, 185, 95, ${0.14 * glowPulse})`);
      gl.addColorStop(1, 'rgba(220, 180, 90, 0)');
      ctx.fillStyle = gl;
      ctx.beginPath();
      ctx.arc(sx, sy - 22, 46, 0, Math.PI * 2);
      ctx.fill();

      // Cracked stone altar pedestal
      ctx.fillStyle = '#3b3630';
      ctx.beginPath();
      ctx.moveTo(sx - 18, sy);
      ctx.lineTo(sx - 13, sy - 13);
      ctx.lineTo(sx + 13, sy - 13);
      ctx.lineTo(sx + 18, sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#171412';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Sacred sword thrust vertically into the stone
      ctx.save();
      ctx.translate(sx, sy - 10);
      ctx.rotate(-Math.PI / 2);
      drawSwordBlade(ctx, 26, false, state.time);
      ctx.restore();
    }

    // Room 2: Gothic stairwell archway emerging onto the left side of the stormy rooftop
    if (room.theme === 'storm') {
      ctx.fillStyle = '#0b0e14';
      ctx.beginPath();
      ctx.moveTo(8, 444); ctx.lineTo(8, 376);
      ctx.quadraticCurveTo(38, 344, 68, 376);
      ctx.lineTo(68, 444);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#384354';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Medieval stone archway & iron portcullis gate
    const d = room.door;
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(d.x - 8, d.y - 10, d.w + 16, d.h + 10);
    ctx.strokeStyle = '#474038';
    ctx.lineWidth = 3;
    ctx.strokeRect(d.x - 8, d.y - 10, d.w + 16, d.h + 10);

    if (state.doorOpen) {
      const glow = ctx.createRadialGradient(d.x + d.w / 2, d.y + d.h / 2, 4, d.x + d.w / 2, d.y + d.h / 2, 76);
      glow.addColorStop(0, 'rgba(255, 222, 138, 0.85)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(d.x - 40, d.y - 24, d.w + 80, d.h + 40);

      ctx.fillStyle = '#f8dea0';
      ctx.fillRect(d.x + 3, d.y + 3, d.w - 6, d.h - 3);
    } else {
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(d.x + 2, d.y + 2, d.w - 4, d.h - 2);
    }

    const grateH = Math.round(d.h * (1 - state.doorOpenAmt));
    if (grateH > 0) {
      ctx.strokeStyle = '#5c5650';
      ctx.lineWidth = 4;
      for (let gx = d.x + 8; gx <= d.x + d.w - 8; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx, d.y);
        ctx.lineTo(gx, d.y + grateH);
        ctx.stroke();
      }
      for (let gy = d.y + 22; gy < d.y + grateH; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(d.x + 2, gy);
        ctx.lineTo(d.x + d.w - 2, gy);
        ctx.stroke();
      }
    }
  }

  // Tapered air/fire slash crescent (pointed tail -> crisp wide edge -> sharp tip; never a uniform circle)
  function drawSlashRibbon(ctx, radius, maxWidth, startAng, endAng, mainColor, edgeColor) {
    const steps = 12;
    const outer = [];
    const inner = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = startAng + (endAng - startAng) * t;
      // Taper to razor points at tail (t=0) and tip (t=1), widest near leading front (t=0.8)
      const w = maxWidth * Math.sin(Math.pow(t, 0.75) * Math.PI);
      const rOut = radius + w * 0.55;
      const rIn = radius - w * 0.45;
      outer.push([Math.cos(ang) * rOut, Math.sin(ang) * rOut]);
      inner.push([Math.cos(ang) * rIn, Math.sin(ang) * rIn]);
    }
    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.moveTo(outer[0][0], outer[0][1]);
    for (let i = 1; i <= steps; i++) ctx.lineTo(outer[i][0], outer[i][1]);
    for (let i = steps; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.closePath();
    ctx.fill();

    // Two thin displaced wind-cut air streaks
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius + maxWidth * 0.42, startAng + (endAng - startAng) * 0.22, endAng);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, radius - maxWidth * 0.3, startAng + (endAng - startAng) * 0.38, endAng - 0.08);
    ctx.stroke();
  }

  function drawSwordBlade(ctx, length, onFire = false, time = 0) {
    // Faceted diamond pommel & ribbed leather grip
    ctx.fillStyle = '#d9b563';
    ctx.beginPath();
    ctx.moveTo(-7, 0); ctx.lineTo(-4, -3); ctx.lineTo(-1, 0); ctx.lineTo(-4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4f3018';
    ctx.fillRect(-2, -2, 8, 4);
    ctx.fillStyle = '#754b28';
    ctx.fillRect(0, -2, 1.5, 4);
    ctx.fillRect(3, -2, 1.5, 4);

    // Curved gothic crossguard (quillons)
    ctx.fillStyle = onFire ? '#ffa842' : '#dfc074';
    ctx.beginPath();
    ctx.moveTo(5, -8.5);
    ctx.lineTo(8.5, -5.5);
    ctx.lineTo(8.5, 5.5);
    ctx.lineTo(5, 8.5);
    ctx.lineTo(4, 0);
    ctx.closePath();
    ctx.fill();

    // Fiery tongues hugging the blade when Fire Power is active
    if (onFire) {
      const flick = Math.sin(time * 30) * 1.8;
      ctx.fillStyle = 'rgba(255, 92, 18, 0.58)';
      ctx.beginPath();
      ctx.moveTo(8, -5.5 - flick);
      ctx.lineTo(14 + length * 0.45, -3 + flick * 0.5);
      ctx.lineTo(16 + length, 0);
      ctx.lineTo(14 + length * 0.45, 3 - flick * 0.5);
      ctx.lineTo(8, 5.5 + flick);
      ctx.closePath();
      ctx.fill();
    }

    // Broad forged steel blade with upper bevel & central fuller groove
    ctx.fillStyle = onFire ? '#ffd98c' : '#b7c7d9';
    ctx.beginPath();
    ctx.moveTo(8, -3.4);
    ctx.lineTo(8 + length, -1.6);
    ctx.lineTo(15 + length, 0);
    ctx.lineTo(8 + length, 1.6);
    ctx.lineTo(8, 3.4);
    ctx.closePath();
    ctx.fill();

    // Bright upper edge bevel
    ctx.fillStyle = onFire ? '#fff5cf' : '#eef5fc';
    ctx.beginPath();
    ctx.moveTo(8, -3.4);
    ctx.lineTo(8 + length, -1.6);
    ctx.lineTo(15 + length, 0);
    ctx.lineTo(8, 0);
    ctx.closePath();
    ctx.fill();

    // Central dark fuller line for steel depth
    ctx.strokeStyle = onFire ? '#ff8b24' : '#6f8196';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(6 + length * 0.72, 0);
    ctx.stroke();
  }

  function drawGroundShadow(ctx, cx, footY, rx, alpha = 0.55) {
    ctx.fillStyle = `rgba(4, 3, 4, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, footY + 1, rx, Math.max(3, rx * 0.24), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(ctx, state) {
    const p = state.player;
    if (state.status === 'defeat') return;

    if (p.ascendTimer <= 0 && p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;

    const cx = p.x + p.w / 2;
    const f = p.facing;
    const tier = p.armorTier;
    const fireOn = p.fireTimer > 0 || (p.ascendTimer > 0 && p.ascendBurst);
    const pulse = 0.7 + Math.sin(state.time * 5.5) * 0.3;

    // Grounded contact shadow anchoring the Knight onto the stone floor
    if (p.grounded && p.ascendTimer <= 0) {
      drawGroundShadow(ctx, cx, p.y + p.h, 15, 0.58);
    }

    // Ascension absorption & blazing fire metamorphosis VFX (vortex suction -> nova -> slow descent)
    if (p.ascendTimer > 0) {
      const prog = 1 - p.ascendTimer / CFG.ascendDuration;
      const cy = p.y + p.h / 2;
      if (prog < 0.62) {
        const chargeP = clamp((prog - 0.08) / 0.54, 0, 1);

        // Growing internal core glow as the knight absorbs the flame
        const coreGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22 + chargeP * 24);
        coreGlow.addColorStop(0, `rgba(255, 240, 178, ${0.22 + chargeP * 0.42})`);
        coreGlow.addColorStop(0.55, `rgba(255, 118, 24, ${0.12 + chargeP * 0.26})`);
        coreGlow.addColorStop(1, 'rgba(255, 80, 12, 0)');
        ctx.fillStyle = coreGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 22 + chargeP * 24, 0, Math.PI * 2);
        ctx.fill();

        // Swirling energy filaments being sucked inward from all directions into the knight
        for (let i = 0; i < 8; i++) {
          const cycle = (state.time * 2.2 + i * 0.125) % 1;
          const baseAng = i * (Math.PI / 4) + state.time * 1.4;
          const rOuter = 68 * (1 - cycle * 0.78);
          const rInner = Math.max(6, rOuter - 20);
          const aMid = baseAng + 0.28;
          ctx.strokeStyle = i % 2 === 0
            ? `rgba(255, 132, 32, ${Math.sin(cycle * Math.PI) * 0.85})`
            : `rgba(255, 234, 152, ${Math.sin(cycle * Math.PI) * 0.85})`;
          ctx.lineWidth = 2.2 * (1 - cycle * 0.4);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(baseAng) * rOuter, cy + Math.sin(baseAng) * rOuter);
          ctx.quadraticCurveTo(
            cx + Math.cos(aMid) * ((rOuter + rInner) * 0.5),
            cy + Math.sin(aMid) * ((rOuter + rInner) * 0.5),
            cx + Math.cos(baseAng + 0.45) * rInner,
            cy + Math.sin(baseAng + 0.45) * rInner
          );
          ctx.stroke();
        }

        // Contracting suction rings pulling inward into chest
        for (let k = 0; k < 2; k++) {
          const ringCycle = (state.time * 2.5 + k * 0.5) % 1;
          const r = 56 * (1 - ringCycle) + 8;
          ctx.strokeStyle = k === 0
            ? `rgba(255, 232, 145, ${ringCycle * 0.75})`
            : `rgba(255, 124, 30, ${ringCycle * 0.72})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // Blazing fire metamorphosis cocoon + shockwave ring expanding on ignition
        const fProg = (prog - 0.62) / 0.38;
        if (fProg < 0.35) {
          const novaR = 18 + (fProg / 0.35) * 76;
          ctx.strokeStyle = `rgba(255, 226, 130, ${1 - fProg / 0.35})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, novaR, 0, Math.PI * 2);
          ctx.stroke();
        }

        const glowR = 52 - fProg * 10;
        const fGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
        fGlow.addColorStop(0, 'rgba(255, 250, 200, 0.95)');
        fGlow.addColorStop(0.45, 'rgba(255, 118, 24, 0.8)');
        fGlow.addColorStop(1, 'rgba(255, 45, 0, 0)');
        ctx.fillStyle = fGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Flame teardrop tongues wrapping around the knight as he slowly descends
        const lick = Math.sin(state.time * 32) * 5;
        ctx.fillStyle = 'rgba(255, 126, 24, 0.76)';
        ctx.beginPath();
        ctx.moveTo(cx, p.y - 28 - lick);
        ctx.quadraticCurveTo(cx + 24, cy + 6, cx, p.y + p.h + 8);
        ctx.quadraticCurveTo(cx - 24, cy + 6, cx, p.y - 28 - lick);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Subtle radiant light aura (expands at Tier 1+; Divine Eclipse gold-violet aura at Tier 4!)
    const auraRadius = 22 + tier * 14 + (fireOn ? 6 : 0);
    const aura = ctx.createRadialGradient(cx, p.y + 19, 3, cx, p.y + 19, auraRadius);
    if (fireOn) {
      aura.addColorStop(0, `rgba(255, 218, 128, ${0.28 * pulse})`);
      aura.addColorStop(0.55, `rgba(255, 114, 28, ${0.18 * pulse})`);
      aura.addColorStop(1, 'rgba(255, 90, 15, 0)');
    } else if (tier >= 3) {
      aura.addColorStop(0, `rgba(255, 240, 210, ${0.34 * pulse})`);
      aura.addColorStop(0.5, `rgba(210, 112, 255, ${0.18 * pulse})`);
      aura.addColorStop(1, 'rgba(130, 42, 200, 0)');
    } else {
      aura.addColorStop(0, `rgba(255, 244, 198, ${(0.1 + tier * 0.13) * pulse})`);
      aura.addColorStop(0.6, `rgba(220, 194, 124, ${(0.04 + tier * 0.08) * pulse})`);
      aura.addColorStop(1, 'rgba(220, 190, 120, 0)');
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, p.y + 19, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // Spectral afterimages trailing behind during Paso de Luz / Paso Relámpago
    for (const af of state.afterimages) {
      const a = clamp(af.life / af.maxLife, 0, 1);
      const acx = af.x + p.w / 2;
      ctx.save();
      ctx.globalAlpha = a * 0.42;
      ctx.fillStyle = af.storm ? '#7ef7ff' : '#ffe8a3';
      ctx.beginPath();
      ctx.ellipse(acx, af.y + p.h * 0.52, 9, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(acx, af.y + 8, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Invulnerable Ethereal Phase-Shift silhouette (Paso de Luz / Paso Relámpago)
    if (p.rollTimer > 0) {
      const py = p.y + p.h * 0.5;
      const isStorm = p.hasStormRelic;
      const eg = ctx.createRadialGradient(cx, py, 3, cx, py, 30);
      eg.addColorStop(0, 'rgba(255, 255, 240, 0.92)');
      eg.addColorStop(0.5, isStorm ? 'rgba(96, 232, 255, 0.55)' : 'rgba(255, 224, 138, 0.48)');
      eg.addColorStop(1, isStorm ? 'rgba(40, 140, 255, 0)' : 'rgba(255, 180, 60, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(cx, py, 30, 0, Math.PI * 2);
      ctx.fill();

      // Translucent forward-leaning luminous knight phantom + speed streaks
      ctx.save();
      ctx.globalAlpha = 0.68;
      ctx.fillStyle = isStorm ? '#c7fbff' : '#fff4cf';
      ctx.beginPath();
      ctx.moveTo(cx + f * 12, p.y + 8);
      ctx.quadraticCurveTo(cx + f * 4, p.y + 24, cx - f * 18, p.y + p.h - 4);
      ctx.lineTo(cx - f * 8, p.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + f * 6, p.y + 9, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isStorm ? '#ffffff' : '#ffe89c';
      ctx.lineWidth = 2;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(cx - f * 6, py + k * 9);
        ctx.lineTo(cx - f * (26 + Math.abs(k) * 6), py + k * 9);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      const moving = p.grounded && Math.abs(p.vx) > 18;
      const runCycle = moving ? Math.sin(state.time * 18) : 0;
      const bob = moving ? Math.abs(Math.cos(state.time * 18)) * 1.6 : 0;
      const flow = p.capeFlow; // 0 when idle -> drapes vertically; ±1 when running -> billows behind
      const flowMag = Math.abs(flow);

      ctx.save();
      ctx.translate(cx, p.y + p.h);
      if (moving) ctx.rotate(f * 0.06);
      ctx.translate(-cx, -(p.y + p.h));

      // Back leather quiver (only once sword/armor is equipped)
      if (p.hasSword) {
        ctx.save();
        ctx.translate(cx - f * 5, p.y + 16 - bob);
        ctx.rotate(-f * 0.32);
        ctx.fillStyle = '#4a321f';
        ctx.fillRect(-2.6, -6, 5.2, 14);
        ctx.strokeStyle = '#7d5e3c';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(-2.6, -6, 5.2, 14);
        ctx.strokeStyle = '#ebe3d0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-1.4, -6); ctx.lineTo(-2, -11);
        ctx.moveTo(0.6, -6); ctx.lineTo(1, -11.5);
        ctx.stroke();
        ctx.restore();
      }

      // Authentic medieval cloak: hangs straight down behind back when still, billows only when moving
      const wave = flowMag > 0.08 ? Math.sin(state.time * 13) * 2.5 * flowMag : 0;
      const tailShift = flow * 18;
      const liftY = flowMag * 5;
      ctx.fillStyle = tier >= 1 ? '#232630' : '#191c24';
      ctx.beginPath();
      ctx.moveTo(cx - f * 2, p.y + 11 - bob);
      ctx.quadraticCurveTo(
        cx - f * 4 + tailShift * 0.55,
        p.y + 23 - bob + wave * 0.4,
        cx - f * 6 + tailShift,
        p.y + 37 - liftY + wave
      );
      ctx.lineTo(cx - f * 1 + tailShift * 0.55, p.y + 38 - liftY * 0.5);
      ctx.lineTo(cx + f * 1.5, p.y + 28 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tier >= 1 ? '#b89b5e' : '#323947';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // ---- REALISTIC ARTICULATED MEDIEVAL KNIGHT ANATOMY (legs, thighs, knees, waist, torso, neck, arms) ----
      const stride = moving ? runCycle : 0;
      const legHipY = p.y + 24 - bob;

      // Helper to draw an articulated armored leg (thigh -> knee poleyn -> shin greave -> sabaton boot)
      function drawKnightLeg(sideSign, phase) {
        const hipX = cx + sideSign * 2.5;
        const swing = phase * 5.2;
        const kneeX = hipX + swing * 0.65 + f * 1.2;
        const kneeY = legHipY + 7.5;
        const footX = hipX + swing;
        const footY = p.y + p.h - 1;

        // Dark mail thigh & steel cuisse
        ctx.strokeStyle = sideSign < 0 ? '#1b1f29' : '#2a303e';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hipX, legHipY);
        ctx.lineTo(kneeX, kneeY);
        ctx.stroke();

        // Lower steel greave
        ctx.strokeStyle = sideSign < 0 ? '#242936' : '#3a4254';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(kneeX, kneeY);
        ctx.lineTo(footX, footY - 1.5);
        ctx.stroke();

        // Knee cop (poleyn) & armored boot toe
        ctx.fillStyle = tier >= 1 ? '#c7aa66' : '#6f7b91';
        ctx.beginPath();
        ctx.arc(kneeX + f * 0.8, kneeY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e222b';
        ctx.fillRect(footX - 2.2, footY - 2.5, 5.2 + f * 1.5, 2.8);
      }

      // Back leg -> back arm -> torso -> front leg -> front arm (proper human depth!)
      drawKnightLeg(-f, -stride);

      // Back arm swinging naturally with stride
      const armShX = cx - f * 3;
      const armShY = p.y + 13 - bob;
      ctx.strokeStyle = '#1e222e';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(armShX, armShY);
      ctx.lineTo(armShX - f * 2 - stride * 3.5, armShY + 6.5);
      ctx.lineTo(armShX + f * 1 - stride * 4.5, armShY + 12);
      ctx.stroke();

      // Gorget / armored neck separating helmet from shoulders
      ctx.fillStyle = '#191d26';
      ctx.fillRect(cx - 2.4, p.y + 9 - bob, 4.8, 3.5);

      // Anatomically tapered torso: simple dark traveler tunic BEFORE taking sword -> full Knight Armor AFTER!
      if (!p.hasSword) {
        ctx.fillStyle = '#2d241e';
        ctx.beginPath();
        ctx.moveTo(cx - 5.5, p.y + 11.5 - bob);
        ctx.lineTo(cx + 5.5, p.y + 11.5 - bob);
        ctx.lineTo(cx + 4.8, p.y + 24 - bob);
        ctx.lineTo(cx - 4.8, p.y + 24 - bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#573a24';
        ctx.fillRect(cx - 4.8, p.y + 22 - bob, 9.6, 2);
        drawKnightLeg(f, stride);
        // Simple dark pilgrim hood (no steel helm until taking the sword)
        ctx.fillStyle = '#241e1a';
        ctx.beginPath();
        ctx.arc(cx, p.y + 5.5 - bob, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#120f0d';
        ctx.fillRect(f > 0 ? cx + 0.5 : cx - 4.5, p.y + 3.5 - bob, 4, 4.5);
        ctx.fillStyle = '#e8d8b0';
        ctx.fillRect(f > 0 ? cx + 2.5 : cx - 3.5, p.y + 5 - bob, 1.8, 1.5);
      } else {
      // Anatomically tapered medieval cuirass (broad chest -> narrow waist -> armored tassets/hips)
      const chestGrad = ctx.createLinearGradient(p.x + 4, 0, p.x + p.w - 4, 0);
      chestGrad.addColorStop(0, tier >= 1 ? '#232836' : '#1c202a');
      chestGrad.addColorStop(0.5, tier >= 1 ? '#3c4559' : '#303747');
      chestGrad.addColorStop(1, tier >= 1 ? '#252a38' : '#1e222d');
      ctx.fillStyle = chestGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, p.y + 11.5 - bob);
      ctx.lineTo(cx + 6.5, p.y + 11.5 - bob);
      ctx.lineTo(cx + 4.4, p.y + 23 - bob);   // realistic tapered human waist!
      ctx.lineTo(cx - 4.4, p.y + 23 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tier >= 1 ? '#bfa05c' : '#535e73';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Sacred light cross emblem on breastplate
      ctx.fillStyle = tier >= 1 ? '#f5e4ad' : '#c9b885';
      ctx.fillRect(cx - 0.7, p.y + 13 - bob, 1.4, tier >= 1 ? 8.5 : 6.5);
      ctx.fillRect(cx - (tier >= 1 ? 3 : 2.2), p.y + 15.5 - bob, tier >= 1 ? 6 : 4.4, 1.4);

      // Leather & brass waist belt + articulated steel hip tassets & cloth tabard
      ctx.fillStyle = '#573a24';
      ctx.fillRect(cx - 4.8, p.y + 22 - bob, 9.6, 2.2);
      ctx.fillStyle = '#c4a45a';
      ctx.fillRect(cx - 1.2, p.y + 22 - bob, 2.4, 2.2);
      ctx.fillStyle = tier >= 1 ? '#2e3545' : '#252a36';
      ctx.beginPath();
      ctx.moveTo(cx - 5.2, p.y + 24 - bob);
      ctx.lineTo(cx + 5.2, p.y + 24 - bob);
      ctx.lineTo(cx + 6.2, p.y + 28.5 - bob);
      ctx.lineTo(cx, p.y + 30.5 - bob);
      ctx.lineTo(cx - 6.2, p.y + 28.5 - bob);
      ctx.closePath();
      ctx.fill();

      // Front leg
      drawKnightLeg(f, stride);

      // Sculpted steel shoulders (pauldrons) + articulated front sword-arm & gauntlet
      const fShX = cx + f * 4.5;
      const fShY = p.y + 13 - bob;
      ctx.fillStyle = tier >= 1 ? '#3e475c' : '#313847';
      ctx.beginPath();
      ctx.arc(cx - f * 5.2, fShY, tier >= 1 ? 3.8 : 3.1, Math.PI * 0.7, Math.PI * 2.1);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fShX, fShY, tier >= 1 ? 4.2 : 3.4, Math.PI * 0.85, Math.PI * 2.2);
      ctx.fill();
      if (tier >= 1) {
        ctx.strokeStyle = '#c4a45c';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Front armored arm & gauntlet (visible when not overridden by bow/slash)
      if (p.slashTimer <= 0 && p.bowDraw <= 0 && p.bowRelease <= 0) {
        const handX = p.ascendTimer > 0 ? cx + f * 9 : cx + f * 6.5;
        const handY = p.ascendTimer > 0 ? p.y + 13 - bob : p.y + 21 - bob + stride * 1.4;
        ctx.strokeStyle = '#2d3342';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(fShX, fShY);
        ctx.lineTo(fShX + f * 1.5, (fShY + handY) * 0.52);
        ctx.lineTo(handX, handY);
        ctx.stroke();
        ctx.fillStyle = tier >= 1 ? '#c4a45c' : '#7b879e';
        ctx.beginPath();
        ctx.arc(handX, handY, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tier 1+: Sleek medieval horsehair crest ONLY (no floating halo ring over head!)
      if (tier >= 1) {
        ctx.strokeStyle = '#dfd8c7';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - f * 1, p.y + 1 - bob);
        ctx.quadraticCurveTo(
          cx - f * 5 + tailShift * 0.5,
          p.y + 3 - bob - flowMag * 4,
          cx - f * 6.5 + tailShift * 0.8,
          p.y + 12 - bob - flowMag * 5 + wave * 0.5
        );
        ctx.stroke();
      }

      // Realistic medieval close-helm / armet with steel shading & narrow glowing visor slit
      const helmGrad = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
      helmGrad.addColorStop(0, '#1e222c');
      helmGrad.addColorStop(0.55, tier >= 1 ? '#3e475c' : '#32394a');
      helmGrad.addColorStop(1, '#20242e');
      ctx.fillStyle = helmGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 5.2, p.y + 10.5 - bob);
      ctx.lineTo(cx - 5.8, p.y + 4 - bob);
      ctx.quadraticCurveTo(cx, p.y - 0.8 - bob, cx + 5.8, p.y + 4 - bob);
      ctx.lineTo(cx + 5.2, p.y + 10.5 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tier >= 1 ? '#bfa05c' : '#586275';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // Pointed steel visor beak
      ctx.fillStyle = '#3b4356';
      ctx.beginPath();
      ctx.moveTo(cx + f * 3, p.y + 4 - bob);
      ctx.lineTo(cx + f * 7.8, p.y + 6.5 - bob);
      ctx.lineTo(cx + f * 3.5, p.y + 10 - bob);
      ctx.closePath();
      ctx.fill();
      // Narrow glowing light eye-slit
      ctx.fillStyle = tier >= 1 ? '#fff6cc' : '#e8d492';
      ctx.fillRect(f > 0 ? cx + 0.5 : cx - 5.5, p.y + 4.8 - bob, 5, 1.7);
      ctx.fillRect(f > 0 ? cx + 2.5 : cx - 3.5, p.y + 5.5 - bob, 1.3, 3.2);

      // Held medieval longsword (raised forward-skyward while absorbing power, keeping visor visible)
      if (p.ascendTimer > 0) {
        ctx.save();
        ctx.translate(cx + f * 9, p.y + 13 - bob);
        ctx.rotate(-Math.PI / 2 + f * 0.15);
        drawSwordBlade(ctx, 22, fireOn, state.time);
        ctx.restore();
      } else if (p.slashTimer <= 0 && p.bowDraw <= 0 && p.bowRelease <= 0) {
        ctx.save();
        ctx.translate(cx + f * 5, p.y + 21 - bob);
        if (f < 0) ctx.scale(-1, 1);
        ctx.rotate(0.42 + runCycle * 0.12);
        drawSwordBlade(ctx, 20, fireOn, state.time);
        ctx.restore();
      }
      } // end p.hasSword armored knight branch

      // Bow draw animation: 0..0.45 pull arrow from back quiver; 0.45..1 nock & draw string
      if (p.bowDraw > 0 || p.bowRelease > 0) {
        const drawing = p.bowDraw > 0;
        const prog = drawing ? clamp(1 - p.bowDraw / CFG.bowDrawTime, 0, 1) : 1;
        ctx.save();
        ctx.translate(cx, p.y + 17 - bob);
        if (f < 0) ctx.scale(-1, 1);

        const bowX = 10;
        const bend = drawing && prog > 0.45 ? (prog - 0.45) / 0.55 : 0;
        ctx.strokeStyle = '#8c6134';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bowX - 3, -13);
        ctx.quadraticCurveTo(bowX + 8 - bend * 3, -7, bowX + 5 - bend * 2, 0);
        ctx.quadraticCurveTo(bowX + 8 - bend * 3, 7, bowX - 3, 13);
        ctx.stroke();
        ctx.fillStyle = '#dfd5c0';
        ctx.fillRect(bowX - 4, -14, 2.5, 2.5);
        ctx.fillRect(bowX - 4, 11.5, 2.5, 2.5);

        const stringPullX = bowX - 2 - bend * 10;
        ctx.strokeStyle = '#e8dfc8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(bowX - 2, -12.5);
        ctx.lineTo(stringPullX, 0);
        ctx.lineTo(bowX - 2, 12.5);
        ctx.stroke();

        if (drawing) {
          if (prog < 0.45) {
            const t = prog / 0.45;
            const handX = -8 + t * 10;
            const handY = -10 + t * 8;
            ctx.strokeStyle = '#2d3342';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-2, -1);
            ctx.lineTo(handX, handY);
            ctx.stroke();
            ctx.save();
            ctx.translate(handX, handY);
            ctx.rotate(-0.85 + t * 0.85);
            ctx.strokeStyle = '#cfa972';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-9, 0);
            ctx.lineTo(9, 0);
            ctx.stroke();
            ctx.fillStyle = '#eef4fa';
            ctx.beginPath();
            ctx.moveTo(12, 0); ctx.lineTo(7, -2.5); ctx.lineTo(7, 2.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          } else {
            const arrowTailX = stringPullX;
            const arrowTipX = arrowTailX + 20;
            ctx.strokeStyle = '#2d3342';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-2, -1);
            ctx.lineTo(arrowTailX, 0);
            ctx.stroke();
            ctx.strokeStyle = '#cfa972';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(arrowTailX, 0);
            ctx.lineTo(arrowTipX, 0);
            ctx.stroke();
            ctx.fillStyle = fireOn ? '#ff9d2e' : '#ffffff';
            ctx.beginPath();
            ctx.moveTo(arrowTipX + 4, 0); ctx.lineTo(arrowTipX - 2, -3); ctx.lineTo(arrowTipX - 2, 3);
            ctx.closePath();
            ctx.fill();
            if (fireOn) {
              ctx.fillStyle = 'rgba(255, 110, 20, 0.65)';
              ctx.beginPath();
              ctx.arc(arrowTipX + 2, 0, 5.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.strokeStyle = '#f2ede1';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(arrowTailX, 0); ctx.lineTo(arrowTailX - 3, -3);
            ctx.moveTo(arrowTailX, 0); ctx.lineTo(arrowTailX - 3, 3);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // Animated 3-hit DMC sword combo (1: down-chop, 2: reverse rising cut, 3: heavy double-wave cleave)
    if (p.slashTimer > 0) {
      const dur = p.slashDur || CFG.slashDuration;
      const prog = clamp(1 - p.slashTimer / dur, 0, 1);
      const ease = 1 - Math.pow(1 - prog, 2.3);
      const stepNum = p.comboStep || 1;

      let curAng = 0;
      let tailAng = 0;
      if (stepNum === 2 && (p.slashDir === 'left' || p.slashDir === 'right')) {
        const startAng = 1.35;
        curAng = startAng - ease * 2.65;
        tailAng = Math.min(startAng, curAng + 1.3);
      } else if (stepNum === 3 && (p.slashDir === 'left' || p.slashDir === 'right')) {
        const startAng = -1.75;
        curAng = startAng + ease * 3.45;
        tailAng = Math.max(startAng, curAng - 1.85);
      } else {
        const startAng = -1.35;
        curAng = startAng + ease * 2.6;
        tailAng = Math.max(startAng, curAng - 1.25);
      }

      ctx.save();
      ctx.translate(cx, p.y + p.h * 0.45);
      if (p.slashDir === 'left') ctx.scale(-1, 1);
      else if (p.slashDir === 'up') ctx.rotate(-Math.PI / 2);
      else if (p.slashDir === 'down') ctx.rotate(Math.PI / 2);

      const fade = 1 - prog * 0.68;
      const mainCol = fireOn
        ? `rgba(255, 112, 24, ${fade * 0.85})`
        : stepNum === 3
          ? `rgba(255, 224, 132, ${fade * 0.82})`
          : tier >= 1
            ? `rgba(255, 232, 156, ${fade * 0.72})`
            : `rgba(218, 234, 248, ${fade * 0.68})`;
      const edgeCol = fireOn
        ? `rgba(255, 244, 178, ${fade * 0.94})`
        : `rgba(255, 252, 235, ${fade * 0.88})`;

      const rMain = stepNum === 3 ? 48 : stepNum === 2 ? 42 : 38;
      const wMain = stepNum === 3 ? (fireOn ? 22 : 18) : (fireOn ? 16 : 12);
      ctx.save();
      ctx.translate(5, 0);
      drawSlashRibbon(ctx, rMain, wMain, tailAng, curAng, mainCol, edgeCol);
      if (stepNum === 3) {
        drawSlashRibbon(ctx, rMain - 12, 9, tailAng + 0.18, curAng, edgeCol, '#ffffff');
      }
      ctx.restore();

      ctx.rotate(curAng);
      ctx.fillStyle = '#2d3342';
      ctx.fillRect(-2, -2.5, 9, 5);
      ctx.fillStyle = tier >= 1 ? '#b89a5a' : '#657085';
      ctx.fillRect(4.5, -3, 2.5, 6);
      ctx.translate(7, 0);
      drawSwordBlade(ctx, stepNum === 3 ? 38 : 32, fireOn, state.time);
      ctx.restore();
    }
  }

  function drawBossTauntLaugh(ctx, state, x, topY) {
    if (state.status !== 'defeat' || !state.sentinel.alive) return;
    const t = state.sentinel.tauntTime;
    const laughs = ['JA...', '¡JAJA!', 'JA... JA...'];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'italic bold 16px Georgia, serif';
    for (let i = 0; i < 3; i++) {
      const cycle = (t * 0.75 + i * 0.33) % 1;
      const ly = topY - 12 - cycle * 44;
      const lx = x + (i - 1) * 32 + Math.sin(t * 7 + i) * 6;
      ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.95;
      ctx.fillStyle = state.sentinel.berserk ? '#ff4d4d' : '#ff9d3b';
      ctx.fillText(laughs[i], lx, ly);
    }
    ctx.restore();
  }

  function drawMonsterBoss(ctx, state) {
    const s = state.sentinel;
    const cx = s.x + s.w / 2;
    const f = s.facing;
    const windup = s.state === 'windup';
    const transforming = s.state === 'transform';
    const taunting = state.status === 'defeat';
    const walking = !taunting && s.grounded && Math.abs(s.vx) > 20;
    const stride = walking ? Math.sin(state.time * 10) * 7 : 0;
    const pulse = 0.7 + Math.sin(state.time * 11) * 0.3;
    const throb = Math.sin(state.time * 16) * 2.5;
    const laughBob = taunting ? Math.abs(Math.sin(s.tauntTime * 16)) * 5 : 0;
    const shudder = transforming ? (Math.random() - 0.5) * 6 : (s.berserk ? (Math.random() - 0.5) * 2.2 : 0);
    const ox = cx + shudder;

    // Towering hellish blood-fire aura around the Abomination
    const aura = ctx.createRadialGradient(ox, s.y + 58, 12, ox, s.y + 58, 92);
    aura.addColorStop(0, `rgba(255, 72, 18, ${0.42 * pulse})`);
    aura.addColorStop(0.5, `rgba(145, 14, 18, ${0.28 * pulse})`);
    aura.addColorStop(1, 'rgba(90, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ox, s.y + 58, 92, 0, Math.PI * 2);
    ctx.fill();

    // Jagged skeletal spine-wings / bone spikes jutting from his hunched back
    ctx.fillStyle = '#1f080b';
    ctx.strokeStyle = '#d4c4a8';
    ctx.lineWidth = 2.4;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ox + dir * 10, s.y + 34);
      ctx.lineTo(ox + dir * 46, s.y + 8 + Math.sin(state.time * 6 + dir) * 5);
      ctx.lineTo(ox + dir * 34, s.y + 52);
      ctx.lineTo(ox + dir * 14, s.y + 62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Gnarled muscular demon-beast legs with digitigrade joints & iron shackles
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#3a1116';
    ctx.fillRect(ox - 20 + stride, s.y + 76, 13, 38);
    ctx.fillRect(ox + 7 - stride, s.y + 76, 13, 38);
    // Bone claws & ankle chains
    ctx.fillStyle = '#d6cab2';
    ctx.fillRect(ox - 22 + stride, s.y + 109, 17, 5);
    ctx.fillRect(ox + 5 - stride, s.y + 109, 17, 5);
    ctx.fillStyle = '#5c544e';
    ctx.fillRect(ox - 21 + stride, s.y + 98, 15, 4);
    ctx.fillRect(ox + 6 - stride, s.y + 98, 15, 4);

    // Hulking flayed-flesh & charred sinew monster torso
    ctx.fillStyle = s.flash > 0 ? '#ffe8cf' : '#4a0d14';
    ctx.beginPath();
    ctx.moveTo(ox - 26, s.y + 30);
    ctx.lineTo(ox + 26, s.y + 30);
    ctx.lineTo(ox + 19, s.y + 82);
    ctx.lineTo(ox, s.y + 90);
    ctx.lineTo(ox - 19, s.y + 82);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a1b24';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Burst-open ribcage exposing blazing molten sun-heart!
    ctx.fillStyle = '#240407';
    ctx.beginPath();
    ctx.ellipse(ox, s.y + 56, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 96, 18, ${0.9 * pulse})`;
    ctx.beginPath();
    ctx.arc(ox, s.y + 54, 11 + throb * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(ox, s.y + 54, 5.5 + throb * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Jagged pale-bone ribs bursting outward around the furnace heart
    ctx.strokeStyle = '#ded2ba';
    ctx.lineWidth = 3;
    for (let r = 0; r < 4; r++) {
      const ry = s.y + 40 + r * 9;
      ctx.beginPath();
      ctx.moveTo(ox - 22, ry - 4);
      ctx.quadraticCurveTo(ox - 10, ry + 4, ox - 4, ry + 1);
      ctx.moveTo(ox + 22, ry - 4);
      ctx.quadraticCurveTo(ox + 10, ry + 4, ox + 4, ry + 1);
      ctx.stroke();
    }

    // Off-hand monstrous clawed limb reaching out aggressively
    ctx.strokeStyle = '#521118';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox - f * 20, s.y + 38);
    ctx.lineTo(ox - f * 32, s.y + 58);
    ctx.lineTo(ox - f * 24, s.y + 74);
    ctx.stroke();
    ctx.strokeStyle = '#e0d4bc';
    ctx.lineWidth = 2;
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(ox - f * 24, s.y + 74);
      ctx.lineTo(ox - f * (28 + c * 4), s.y + 84);
      ctx.stroke();
    }

    // Grotesque horned penitent demon-skull with huge curved horns & screaming fiery maw
    const hx = ox + f * 6;
    const hy = s.y + 18;
    // Two massive curved black-bone demon horns
    ctx.strokeStyle = '#c4b49a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy - 6);
    ctx.quadraticCurveTo(hx - 32, hy - 14, hx - 22, hy - 36);
    ctx.moveTo(hx + 10, hy - 6);
    ctx.quadraticCurveTo(hx + 32, hy - 14, hx + 22, hy - 36);
    ctx.stroke();

    // Split bleached skull cranium
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#dfd2ba';
    ctx.beginPath();
    ctx.arc(hx, hy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e161d';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Wide unhinged screaming/laughing furnace jaw pouring flames
    const jawDrop = taunting ? 6 + laughBob * 1.4 : (windup || transforming ? 9 : 4 + Math.abs(throb));
    ctx.fillStyle = '#290306';
    ctx.fillRect(hx - 9, hy + 6, 18, 10 + jawDrop);
    ctx.fillStyle = `rgba(255, 118, 22, ${0.92 * pulse})`;
    ctx.fillRect(hx - 6, hy + 7, 12, 7 + jawDrop * 0.7);
    ctx.fillStyle = '#d4c4a8';
    ctx.fillRect(hx - 9, hy + 14 + jawDrop, 18, 4.5);
    ctx.fillStyle = '#fff5dc';
    for (let t = -6; t <= 6; t += 4) {
      ctx.fillRect(hx + t - 1, hy + 6, 2, 4);
      ctx.fillRect(hx + t - 1, hy + 11 + jawDrop, 2, 3.5);
    }

    // Three blazing hollow eyes weeping crimson blood
    ctx.fillStyle = '#120304';
    ctx.beginPath();
    ctx.arc(hx - 5 + f * 2, hy - 2, 3.8, 0, Math.PI * 2);
    ctx.arc(hx + 5 + f * 2, hy - 2, 3.8, 0, Math.PI * 2);
    ctx.arc(hx + f * 2, hy - 8, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8111b';
    ctx.fillRect(hx - 5.5 + f * 2, hy + 2, 2.2, 8);
    ctx.fillRect(hx + 4.5 + f * 2, hy + 2, 2.2, 8);
    ctx.fillStyle = windup || transforming ? '#fff4a8' : '#ff5518';
    ctx.fillRect(hx - 5.8 + f * 2, hy - 2.8, 2.4, 2.4);
    ctx.fillRect(hx + 4.2 + f * 2, hy - 2.8, 2.4, 2.4);
    ctx.fillRect(hx - 1 + f * 2, hy - 8.8, 2, 2);

    // Transformation eruption ring
    if (transforming) {
      const r = ((state.time * 180) % 90) + 18;
      ctx.strokeStyle = 'rgba(255, 92, 24, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ox, s.y + 52, r, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    // Colossal Spine-Bone Flame Cleaver fused to his monstrous right arm
    const atkProg = s.state === 'attack' ? clamp(1 - s.timer / (s.attackDur || 0.22), 0, 1) : 0;
    const atkEase = 1 - Math.pow(1 - atkProg, 2.1);
    ctx.save();
    ctx.translate(ox + f * 10, s.y + 52);
    if (f < 0) ctx.scale(-1, 1);
    let ang = 0.25;
    if (taunting) ang = -0.15 + Math.sin(s.tauntTime * 12) * 0.22; // Pumps bone blade triumphantly to the sky!
    else if (windup) ang = s.attackType === 'combo' && s.comboStep === 2 ? 1.45 : -1.25;
    else if (s.state === 'attack') {
      if (s.attackType === 'combo') {
        if (s.comboStep === 2) ang = 1.45 - atkEase * 2.8;
        else if (s.comboStep === 3) ang = -1.7 + atkEase * 3.45;
        else ang = -1.25 + atkEase * 2.6;
      } else if (s.attackType === 'lunge') ang = 1.54;
      else if (s.attackType === 'leap') ang = -0.7;
      else ang = 0.9;
    }
    ctx.rotate(ang);

    // Blazing crimson-fire blade aura
    ctx.fillStyle = windup || s.state === 'attack' ? 'rgba(255, 72, 16, 0.72)' : 'rgba(220, 40, 14, 0.36)';
    ctx.beginPath();
    ctx.moveTo(-11, 4);
    ctx.lineTo(-9, -74);
    ctx.lineTo(0, -104);
    ctx.lineTo(9, -74);
    ctx.lineTo(11, 4);
    ctx.closePath();
    ctx.fill();

    // Jagged vertebral bone-cleaver blade with molten fire veins
    ctx.fillStyle = '#d6c7ad';
    ctx.beginPath();
    ctx.moveTo(-6.5, 4);
    ctx.lineTo(-8, -32); ctx.lineTo(-4, -38); ctx.lineTo(-7, -68);
    ctx.lineTo(0, -96);
    ctx.lineTo(7, -68); ctx.lineTo(4, -38); ctx.lineTo(8, -32);
    ctx.lineTo(6.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a141c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ff9824';
    ctx.fillRect(-1.8, -74, 3.6, 70);
    ctx.restore();

    // Colossal crimson-fire crescents on monstrous combo
    if (s.state === 'attack' && s.attackType === 'combo') {
      const fade = 1 - atkProg * 0.65;
      let curA = 0;
      let tailA = 0;
      if (s.comboStep === 2) {
        curA = 1.3 - atkEase * 2.65;
        tailA = Math.min(1.3, curA + 1.4);
      } else if (s.comboStep === 3) {
        curA = -1.7 + atkEase * 3.35;
        tailA = Math.max(-1.7, curA - 1.85);
      } else {
        curA = -1.3 + atkEase * 2.6;
        tailA = Math.max(-1.3, curA - 1.35);
      }
      ctx.save();
      ctx.translate(ox + f * 10, s.y + 52);
      if (f < 0) ctx.scale(-1, 1);
      const rBoss = s.comboStep === 3 ? 98 : 82;
      const wBoss = s.comboStep === 3 ? 38 : 26;
      drawSlashRibbon(ctx, rBoss, wBoss, tailA, curA, `rgba(225, 36, 20, ${fade * 0.85})`, `rgba(255, 224, 130, ${fade * 0.94})`);
      if (s.comboStep === 3) {
        drawSlashRibbon(ctx, rBoss - 20, 14, tailA + 0.2, curA, `rgba(255, 140, 28, ${fade * 0.85})`, '#ffffff');
      }
      ctx.restore();
    } else if (s.state === 'attack' && s.attackType === 'lunge') {
      const fade = 1 - atkProg * 0.55;
      ctx.save();
      ctx.translate(ox + f * 30, s.y + 54);
      if (f < 0) ctx.scale(-1, 1);
      ctx.fillStyle = `rgba(230, 42, 22, ${fade * 0.68})`;
      ctx.beginPath();
      ctx.moveTo(-12, -18); ctx.lineTo(74, 0); ctx.lineTo(-12, 18); ctx.lineTo(8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 232, 150, ${fade * 0.9})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -10); ctx.lineTo(66, 0); ctx.lineTo(-6, 10);
      ctx.stroke();
      ctx.restore();
    }
    drawBossTauntLaugh(ctx, state, ox, s.y - 16);
  }

  function drawMinions(ctx, state) {
    for (const m of state.minions) {
      if (!m.alive) continue;
      const cx = m.x + m.w / 2;
      const f = m.facing;
      const step = Math.abs(m.vx) > 15 ? Math.sin(state.time * 14) * 3.5 : 0;

      // Grounded shadow + tattered cloak giving minions gothic depth
      drawGroundShadow(ctx, cx, m.y + m.h, m.kind === 'shield' ? 17 : 14, 0.56);
      ctx.fillStyle = m.kind === 'archer' ? '#24142b' : m.kind === 'shield' ? '#181e29' : '#261513';
      ctx.beginPath();
      ctx.moveTo(cx - f * 4, m.y + 16);
      ctx.lineTo(cx - f * (13 + Math.abs(step)), m.y + 42);
      ctx.lineTo(cx - f * 2, m.y + 39);
      ctx.closePath();
      ctx.fill();

      // Armored torso with crisp dark outline & metallic rim
      ctx.fillStyle = m.flash > 0 ? '#ffffff' : (m.kind === 'shield' ? '#202838' : m.kind === 'archer' ? '#2a1d30' : '#29221e');
      ctx.fillRect(m.x + 6, m.y + 16, m.w - 12, 20);
      ctx.strokeStyle = m.kind === 'shield' ? '#586882' : m.kind === 'archer' ? '#6d4580' : '#4a3f37';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(m.x + 6, m.y + 16, m.w - 12, 20);

      // Articulated legs
      ctx.fillStyle = m.kind === 'shield' ? '#2f3a4f' : '#3d332c';
      ctx.fillRect(m.x + 7 + step, m.y + 35, 5, 13);
      ctx.fillRect(m.x + m.w - 12 - step, m.y + 35, 5, 13);

      // Hooded / helmeted skull with glowing eyes
      ctx.fillStyle = m.flash > 0 ? '#ffffff' : (m.kind === 'archer' ? '#2c1c34' : m.kind === 'shield' ? '#252e3f' : '#322b26');
      ctx.beginPath();
      ctx.arc(cx, m.y + 11, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090809';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#d8cbb2';
      ctx.fillRect(f < 0 ? cx - 6 : cx, m.y + 8, 6, 6);
      ctx.fillStyle = m.state === 'windup' ? '#ff552b' : (m.kind === 'archer' ? '#e38cff' : '#d63e28');
      ctx.fillRect(f < 0 ? cx - 5 : cx + 2, m.y + 10, 3.2, 2.2);

      if (m.kind === 'archer') {
        // Quiver + curved medieval shortbow drawn during windup
        ctx.fillStyle = '#4f3622';
        ctx.fillRect(cx - f * 8 - 2, m.y + 14, 4, 12);
        ctx.save();
        ctx.translate(cx + f * 9, m.y + 22);
        if (f < 0) ctx.scale(-1, 1);
        ctx.strokeStyle = '#a87b46';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-2, -11);
        ctx.quadraticCurveTo(8, 0, -2, 11);
        ctx.stroke();
        ctx.strokeStyle = m.state === 'windup' ? '#ff7a52' : '#d6cbb5';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-2, -11);
        ctx.lineTo(m.state === 'windup' ? -9 : -2, 0);
        ctx.lineTo(-2, 11);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(cx + f * 6, m.y + 24);
        if (f < 0) ctx.scale(-1, 1);
        const ang = m.state === 'windup' ? -1.1 : m.state === 'attack' ? 1.15 : 0.35;
        ctx.rotate(ang);
        ctx.fillStyle = '#9ea9b8';
        ctx.fillRect(0, -2, 22, 3.5);
        ctx.fillStyle = '#dce6f2';
        ctx.fillRect(2, -2, 18, 1.2);
        ctx.fillStyle = '#7a5c3c';
        ctx.fillRect(-3, -5, 3, 10);
        ctx.restore();
      }

      // Heavy iron tower shield with metallic bevel & electric-hint trim (until shattered!)
      if (m.shielded) {
        const sx = f > 0 ? m.x + m.w - 4 : m.x - 5;
        const shGrad = ctx.createLinearGradient(sx, m.y + 11, sx + 9, m.y + 40);
        shGrad.addColorStop(0, '#5a6b85');
        shGrad.addColorStop(0.5, '#2b3444');
        shGrad.addColorStop(1, '#191f29');
        ctx.fillStyle = shGrad;
        ctx.fillRect(sx, m.y + 11, 9, 30);
        ctx.strokeStyle = '#8ef7ff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx, m.y + 11, 9, 30);
        ctx.fillStyle = '#c2f6ff';
        ctx.fillRect(sx + 3.5, m.y + 18, 2, 16);
      }

      if (m.hp < m.maxHp) {
        ctx.fillStyle = '#14100f';
        ctx.fillRect(m.x, m.y - 8, m.w, 4);
        ctx.fillStyle = '#d44830';
        ctx.fillRect(m.x, m.y - 8, m.w * (m.hp / m.maxHp), 4);
      }
    }
  }

  function drawStrikes(ctx, state) {
    for (const st of state.strikes) {
      const cx = st.x + st.w / 2;
      if (!st.active) {
        const flick = 0.45 + Math.sin(state.time * 36) * 0.35;
        ctx.fillStyle = `rgba(110, 235, 255, ${flick * 0.22})`;
        ctx.fillRect(st.x, 0, st.w, 390);
        ctx.strokeStyle = `rgba(170, 248, 255, ${flick})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, 390);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(130, 245, 255, 0.52)';
        ctx.fillRect(st.x - 6, 0, st.w + 12, 392);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        for (let y = 30; y <= 390; y += 36) {
          ctx.lineTo(cx + ((y * 7 + Math.floor(state.time * 60)) % 24) - 12, y);
        }
        ctx.stroke();
      }
    }
  }

  function drawStormMonster(ctx, state) {
    const s = state.sentinel;
    const cx = s.x + s.w / 2;
    const f = s.facing;
    const windup = s.state === 'windup';
    const transforming = s.state === 'transform';
    const taunting = state.status === 'defeat';
    const walking = !taunting && s.grounded && Math.abs(s.vx) > 20;
    const stride = walking ? Math.sin(state.time * 12) * 7 : 0;
    const pulse = 0.72 + Math.sin(state.time * 13) * 0.28;
    const laughBob = taunting ? Math.abs(Math.sin(s.tauntTime * 16)) * 5 : 0;
    const ox = cx + (transforming ? (Math.random() - 0.5) * 6 : (Math.random() - 0.5) * 2.5);

    // Furious electric storm-tempest aura
    const aura = ctx.createRadialGradient(ox, s.y + 56, 10, ox, s.y + 56, 94);
    aura.addColorStop(0, `rgba(145, 245, 255, ${0.42 * pulse})`);
    aura.addColorStop(0.5, `rgba(38, 125, 230, ${0.28 * pulse})`);
    aura.addColorStop(1, 'rgba(10, 30, 90, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ox, s.y + 56, 94, 0, Math.PI * 2);
    ctx.fill();

    // Jagged crackling pure-lightning wings bursting from his back!
    ctx.strokeStyle = '#9bf6ff';
    ctx.lineWidth = 3;
    for (const dir of [-1, 1]) {
      const flap = Math.sin(state.time * 10 + dir) * 7;
      ctx.beginPath();
      ctx.moveTo(ox + dir * 10, s.y + 38);
      ctx.lineTo(ox + dir * 32, s.y + 18 + flap);
      ctx.lineTo(ox + dir * 56, s.y + 2 + flap);
      ctx.lineTo(ox + dir * 42, s.y + 34);
      ctx.lineTo(ox + dir * 52, s.y + 52 - flap * 0.5);
      ctx.lineTo(ox + dir * 16, s.y + 60);
      ctx.stroke();
    }

    // Charred storm-flesh beast legs with electric arcs
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#142033';
    ctx.fillRect(ox - 20 + stride, s.y + 76, 13, 38);
    ctx.fillRect(ox + 7 - stride, s.y + 76, 13, 38);
    ctx.fillStyle = '#9beeff';
    ctx.fillRect(ox - 22 + stride, s.y + 109, 17, 5);
    ctx.fillRect(ox + 5 - stride, s.y + 109, 17, 5);

    // Fractured tempest ribcage with blazing cyan plasma storm-core!
    ctx.fillStyle = s.flash > 0 ? '#e8fbff' : '#111b2b';
    ctx.beginPath();
    ctx.moveTo(ox - 26, s.y + 30); ctx.lineTo(ox + 26, s.y + 30);
    ctx.lineTo(ox + 19, s.y + 82); ctx.lineTo(ox, s.y + 90); ctx.lineTo(ox - 19, s.y + 82);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6ad8ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#071324';
    ctx.beginPath();
    ctx.ellipse(ox, s.y + 56, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(92, 232, 255, ${0.95 * pulse})`;
    ctx.beginPath();
    ctx.arc(ox, s.y + 54, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox, s.y + 54, 6, 0, Math.PI * 2);
    ctx.fill();

    // Pale storm-bleached ribs curving around the plasma core
    ctx.strokeStyle = '#c9e8f5';
    ctx.lineWidth = 2.6;
    for (let r = 0; r < 4; r++) {
      const ry = s.y + 40 + r * 9;
      ctx.beginPath();
      ctx.moveTo(ox - 21, ry - 4); ctx.quadraticCurveTo(ox - 10, ry + 4, ox - 4, ry + 1);
      ctx.moveTo(ox + 21, ry - 4); ctx.quadraticCurveTo(ox + 10, ry + 4, ox + 4, ry + 1);
      ctx.stroke();
    }

    // Horned split lightning-skull with crackling arc between horns & roaring plasma jaw
    const hx = ox + f * 6;
    const hy = s.y + 18;
    ctx.strokeStyle = '#7ad4ff';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy - 6); ctx.quadraticCurveTo(hx - 32, hy - 14, hx - 20, hy - 38);
    ctx.moveTo(hx + 10, hy - 6); ctx.quadraticCurveTo(hx + 32, hy - 14, hx + 20, hy - 38);
    ctx.stroke();
    // Live lightning bolt arcing between his horns!
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(hx - 20, hy - 34);
    ctx.lineTo(hx - 6, hy - 26 + Math.sin(state.time * 40) * 4);
    ctx.lineTo(hx + 6, hy - 34 - Math.sin(state.time * 40) * 4);
    ctx.lineTo(hx + 20, hy - 34);
    ctx.stroke();

    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#d2e6f2';
    ctx.beginPath();
    ctx.arc(hx, hy, 13.5, 0, Math.PI * 2);
    ctx.fill();
    const jawDrop = taunting ? 6 + laughBob * 1.4 : (windup || transforming ? 9 : 4);
    ctx.fillStyle = '#071629';
    ctx.fillRect(hx - 8, hy + 6, 16, 10 + jawDrop);
    ctx.fillStyle = '#9beeff';
    ctx.fillRect(hx - 5, hy + 7, 10, 6 + jawDrop * 0.6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx - 6 + f * 2, hy - 3, 4, 2.5);
    ctx.fillRect(hx + 2 + f * 2, hy - 3, 4, 2.5);
    ctx.fillRect(hx - 1.5 + f * 2, hy - 9, 3, 2);

    if (transforming) {
      const r = ((state.time * 180) % 90) + 18;
      ctx.strokeStyle = 'rgba(120, 242, 255, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ox, s.y + 52, r, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    // Colossal Pure-Lightning Greatsword-Lance
    const atkProg = s.state === 'attack' ? clamp(1 - s.timer / (s.attackDur || 0.22), 0, 1) : 0;
    const atkEase = 1 - Math.pow(1 - atkProg, 2.1);
    ctx.save();
    ctx.translate(ox + f * 8, s.y + 52);
    if (f < 0) ctx.scale(-1, 1);
    let ang = 0.25;
    if (taunting || (s.attackType === 'lightning' && (windup || s.state === 'attack'))) ang = 0;
    else if (windup) ang = s.attackType === 'combo' && s.comboStep === 2 ? 1.45 : -1.25;
    else if (s.state === 'attack') {
      if (s.attackType === 'combo') {
        if (s.comboStep === 2) ang = 1.45 - atkEase * 2.8;
        else if (s.comboStep === 3) ang = -1.7 + atkEase * 3.45;
        else ang = -1.25 + atkEase * 2.6;
      } else if (s.attackType === 'lunge') ang = 1.54;
    }
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(85, 228, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-10, 4); ctx.lineTo(-8, -74); ctx.lineTo(0, -104); ctx.lineTo(8, -74); ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e3fbff';
    ctx.beginPath();
    ctx.moveTo(-5, 4); ctx.lineTo(-3, -72); ctx.lineTo(0, -98); ctx.lineTo(3, -72); ctx.lineTo(5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (s.state === 'attack' && s.attackType === 'combo') {
      const fade = 1 - atkProg * 0.65;
      const curA = s.comboStep === 2 ? 1.3 - atkEase * 2.65 : (s.comboStep === 3 ? -1.7 + atkEase * 3.35 : -1.3 + atkEase * 2.6);
      const tailA = s.comboStep === 2 ? Math.min(1.3, curA + 1.4) : Math.max(-1.7, curA - (s.comboStep === 3 ? 1.85 : 1.35));
      ctx.save();
      ctx.translate(ox + f * 10, s.y + 52);
      if (f < 0) ctx.scale(-1, 1);
      const rB = s.comboStep === 3 ? 98 : 82;
      drawSlashRibbon(ctx, rB, s.comboStep === 3 ? 36 : 26, tailA, curA, `rgba(72, 224, 255, ${fade * 0.85})`, '#ffffff');
      ctx.restore();
    } else if (s.state === 'attack' && s.attackType === 'lunge') {
      const fade = 1 - atkProg * 0.55;
      ctx.save();
      ctx.translate(ox + f * 28, s.y + 54);
      if (f < 0) ctx.scale(-1, 1);
      ctx.fillStyle = `rgba(92, 235, 255, ${fade * 0.72})`;
      ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(74, 0); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    drawBossTauntLaugh(ctx, state, ox, s.y - 18);
  }

  function drawStormBoss(ctx, state) {
    const s = state.sentinel;
    if (s.phase >= 2) {
      drawStormMonster(ctx, state);
      return;
    }
    const cx = s.x + s.w / 2;
    const f = s.facing;
    const windup = s.state === 'windup';
    const taunting = state.status === 'defeat';
    const walking = !taunting && s.grounded && Math.abs(s.vx) > 20;
    const stride = walking ? Math.sin(state.time * 11) * 6 : 0;
    const pulse = 0.72 + Math.sin(state.time * 10) * 0.28;
    const dmg = s.damageStage;

    // Electric storm-blue aura crackling around the Storm Lord
    const aura = ctx.createRadialGradient(cx, s.y + 50, 10, cx, s.y + 50, 74);
    aura.addColorStop(0, `rgba(110, 232, 255, ${0.34 * pulse})`);
    aura.addColorStop(0.55, `rgba(38, 108, 205, ${0.18 * pulse})`);
    aura.addColorStop(1, 'rgba(10, 30, 80, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, s.y + 50, 74, 0, Math.PI * 2);
    ctx.fill();

    // Multi-layered tattered indigo-cobalt storm cloak whipping violently in the gale
    const wind = Math.sin(state.time * 14) * 9 - s.vx * 0.06;
    ctx.fillStyle = '#0e192b';
    ctx.beginPath();
    ctx.moveTo(cx - f * 6, s.y + 22);
    ctx.quadraticCurveTo(cx - f * 28, s.y + 48, cx - f * (42 + Math.abs(wind)), s.y + 92 + wind * 0.35);
    ctx.lineTo(cx - f * 22, s.y + 82);
    ctx.lineTo(cx - f * 10, s.y + 98);
    ctx.lineTo(cx + f * 6, s.y + 84);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6ad8ff';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Articulated dark-titanium greaves, shin ridges & silver knee guards
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#192538';
    ctx.fillRect(s.x + 13 + stride, s.y + 72, 12, 32);
    ctx.fillRect(s.x + 39 - stride, s.y + 72, 12, 32);
    ctx.fillStyle = '#48668a';
    ctx.fillRect(s.x + 15 + stride, s.y + 74, 3, 24);
    ctx.fillRect(s.x + 41 - stride, s.y + 74, 3, 24);
    ctx.fillStyle = '#8ef4ff';
    ctx.fillRect(s.x + 13 + stride, s.y + 79, 12, 3.5);
    ctx.fillRect(s.x + 39 - stride, s.y + 79, 12, 3.5);

    // Sculpted storm-forged gothic breastplate + spinning plasma storm core (cracks open at dmg >= 1)
    ctx.fillStyle = s.flash > 0 ? '#e8fbff' : '#141e2e';
    ctx.beginPath();
    ctx.moveTo(s.x + 8, s.y + 28); ctx.lineTo(s.x + s.w - 8, s.y + 28);
    ctx.lineTo(s.x + s.w - 13, s.y + 72); ctx.lineTo(cx, s.y + 80); ctx.lineTo(s.x + 13, s.y + 72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7cdfff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Ribbed cobalt plates & crackling storm-vortex emblem on chest
    ctx.fillStyle = '#253854';
    ctx.fillRect(s.x + 15, s.y + 36, 34, 4);
    ctx.fillRect(s.x + 17, s.y + 46, 30, 4);
    ctx.fillRect(s.x + 18, s.y + 56, 28, 3.5);
    if (dmg >= 1) {
      // Cracked open storm-flesh cavity leaking raw lightning
      ctx.fillStyle = '#08182e';
      ctx.beginPath();
      ctx.ellipse(cx, s.y + 50, 14, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(120, 245, 255, ${0.85 * pulse})`;
    ctx.beginPath();
    ctx.arc(cx, s.y + 49, dmg >= 1 ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, s.y + 49, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Layered horned lightning-rod pauldrons (left shatters at dmg >= 1)
    if (dmg < 1) {
      ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#1e2e47';
      ctx.beginPath();
      ctx.moveTo(s.x - 4, s.y + 46); ctx.lineTo(s.x - 13, s.y + 18); ctx.lineTo(s.x + 4, s.y + 26);
      ctx.lineTo(s.x + 18, s.y + 25); ctx.lineTo(s.x + 18, s.y + 44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7cdfff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#1e2e47';
    ctx.beginPath();
    ctx.moveTo(s.x + s.w + 4, s.y + 46); ctx.lineTo(s.x + s.w + 13, s.y + 18); ctx.lineTo(s.x + s.w - 4, s.y + 26);
    ctx.lineTo(s.x + s.w - 18, s.y + 25); ctx.lineTo(s.x + s.w - 18, s.y + 44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7cdfff';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Tall horned lightning-conductor crown-helm with live crackling electricity arcing between the horns!
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#1c2b42';
    ctx.beginPath();
    ctx.moveTo(cx - 13, s.y + 28); ctx.lineTo(cx - 13, s.y + 7); ctx.lineTo(cx, s.y - 8);
    ctx.lineTo(cx + 13, s.y + 7); ctx.lineTo(cx + 13, s.y + 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8ef4ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Twin lightning-rod iron horns + snapping arc overhead
    ctx.strokeStyle = '#8aa8c7';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 10, s.y + 6); ctx.lineTo(cx - 20, s.y - 20);
    ctx.moveTo(cx + 10, s.y + 6); ctx.lineTo(cx + 20, s.y - 20);
    ctx.stroke();
    ctx.strokeStyle = '#b8fbff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 19, s.y - 16);
    ctx.lineTo(cx - 4, s.y - 11 + Math.sin(state.time * 36) * 4);
    ctx.lineTo(cx + 6, s.y - 18 - Math.sin(state.time * 36) * 4);
    ctx.lineTo(cx + 19, s.y - 16);
    ctx.stroke();

    // Blinding cyan-white T-visor slit
    const eyeX = cx + f * 4;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(eyeX - 6, s.y + 12, 12, 3);
    ctx.fillRect(eyeX - 1.5, s.y + 13, 3, 9);
    if (windup) {
      const flare = ctx.createRadialGradient(eyeX, s.y + 14, 2, eyeX, s.y + 14, 44);
      flare.addColorStop(0, 'rgba(210, 252, 255, 0.96)');
      flare.addColorStop(1, 'rgba(60, 190, 255, 0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(eyeX, s.y + 14, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ornate Twin-Pronged Thunder Halberd / Lightning Trident-Spear
    const atkProg = s.state === 'attack' ? clamp(1 - s.timer / (s.attackDur || 0.22), 0, 1) : 0;
    const atkEase = 1 - Math.pow(1 - atkProg, 2.1);
    ctx.save();
    ctx.translate(cx + f * 4, s.y + 48);
    if (f < 0) ctx.scale(-1, 1);
    let ang = 0.24;
    if (taunting || (s.attackType === 'lightning' && (windup || s.state === 'attack'))) ang = 0;
    else if (windup) ang = s.comboStep === 2 ? 1.35 : -1.15;
    else if (s.state === 'attack') {
      if (s.attackType === 'combo') ang = s.comboStep === 2 ? 1.35 - atkEase * 2.7 : -1.15 + atkEase * 2.5;
      else if (s.attackType === 'lunge') ang = 1.54;
    }
    ctx.rotate(ang);
    ctx.strokeStyle = '#6c85a6';
    ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(0, -68); ctx.stroke();
    // Conductive trident side prongs + central lightning spear tip
    ctx.strokeStyle = '#9ef6ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-11, -56); ctx.lineTo(-14, -76);
    ctx.moveTo(11, -56); ctx.lineTo(14, -76);
    ctx.moveTo(-11, -56); ctx.lineTo(11, -56);
    ctx.stroke();
    ctx.fillStyle = '#e0fbff';
    ctx.beginPath();
    ctx.moveTo(-6, -60); ctx.lineTo(0, -96); ctx.lineTo(6, -60); ctx.lineTo(0, -52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (s.state === 'attack' && s.attackType === 'combo') {
      const fade = 1 - atkProg * 0.65;
      const curA = s.comboStep === 2 ? 1.25 - atkEase * 2.55 : -1.2 + atkEase * 2.5;
      const tailA = s.comboStep === 2 ? Math.min(1.25, curA + 1.3) : Math.max(-1.2, curA - 1.3);
      ctx.save();
      ctx.translate(cx + f * 8, s.y + 48);
      if (f < 0) ctx.scale(-1, 1);
      drawSlashRibbon(ctx, 80, 25, tailA, curA, `rgba(96, 232, 255, ${fade * 0.84})`, `rgba(240, 252, 255, ${fade * 0.95})`);
      ctx.restore();
    } else if (s.state === 'attack' && s.attackType === 'lunge') {
      const fade = 1 - atkProg * 0.55;
      ctx.save();
      ctx.translate(cx + f * 24, s.y + 50);
      if (f < 0) ctx.scale(-1, 1);
      ctx.fillStyle = `rgba(105, 238, 255, ${fade * 0.68})`;
      ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(72, 0); ctx.lineTo(-10, 14); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    drawBossTauntLaugh(ctx, state, cx, s.y - 20);
  }

  function drawVoidBoss(ctx, state) {
    const s = state.sentinel;
    const p2 = s.phase >= 2;
    if (s.blinkHidden) {
      // Telegraph portal ring where the Void Sovereign is about to materialize for backstab!
      const tx = s.blinkTargetX + s.w / 2;
      const ty = 342;
      const pulse = 0.5 + Math.sin(state.time * 32) * 0.4;
      ctx.save();
      ctx.strokeStyle = `rgba(225, 118, 255, ${pulse + 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(tx, ty, 24, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(175, 42, 215, ${0.22 * pulse})`;
      ctx.fill();
      ctx.restore();
      return;
    }

    const cx = s.x + s.w / 2;
    const f = s.facing;
    const windup = s.state === 'windup';
    const taunting = state.status === 'defeat';
    const hover = Math.sin(state.time * (p2 ? 9 : 5)) * 4;
    const pulse = 0.72 + Math.sin(state.time * 10) * 0.28;

    // Crimson-violet eclipse aura
    const aura = ctx.createRadialGradient(cx, s.y + 52, 10, cx, s.y + 52, p2 ? 96 : 74);
    aura.addColorStop(0, p2 ? `rgba(255, 68, 128, ${0.42 * pulse})` : `rgba(178, 86, 255, ${0.34 * pulse})`);
    aura.addColorStop(0.55, 'rgba(98, 24, 155, 0.16)');
    aura.addColorStop(1, 'rgba(30, 6, 48, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, s.y + 52, p2 ? 96 : 74, 0, Math.PI * 2);
    ctx.fill();

    // Shadowy Eclipse Wings in Phase 2 Berserker
    if (p2) {
      const flap = Math.sin(state.time * 11) * 10;
      ctx.fillStyle = 'rgba(28, 10, 42, 0.9)';
      ctx.strokeStyle = '#ff4d82';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, s.y + 38 + hover);
        ctx.lineTo(cx + side * 62, s.y + 6 + flap);
        ctx.lineTo(cx + side * 46, s.y + 56 + flap * 0.4);
        ctx.lineTo(cx + side * 14, s.y + 64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Floating tattered obsidian-violet sovereign robe & armored torso
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#14091d';
    ctx.beginPath();
    ctx.moveTo(cx - 24, s.y + 26 + hover);
    ctx.lineTo(cx + 24, s.y + 26 + hover);
    ctx.lineTo(cx + 30, s.y + s.h - 4);
    ctx.lineTo(cx + 8, s.y + s.h - 14);
    ctx.lineTo(cx - 8, s.y + s.h - 4);
    ctx.lineTo(cx - 30, s.y + s.h - 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p2 ? '#ff4d82' : '#9c52d9';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing eclipse sigil on chest
    ctx.strokeStyle = p2 ? '#ff5c8a' : '#d68cff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, s.y + 50 + hover, 9, 0, Math.PI * 2);
    ctx.stroke();

    // Horned obsidian helm & eclipse halo crown
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#1b0d26';
    ctx.beginPath();
    ctx.arc(cx, s.y + 18 + hover, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff4d82';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 12, s.y + 10 + hover); ctx.lineTo(cx - 20, s.y - 10 + hover);
    ctx.moveTo(cx + 12, s.y + 10 + hover); ctx.lineTo(cx + 20, s.y - 10 + hover);
    ctx.stroke();
    ctx.fillStyle = p2 ? '#ff3868' : '#e39bff';
    ctx.fillRect(cx + f * 3 - 5, s.y + 16 + hover, 4, 3);
    ctx.fillRect(cx + f * 3 + 2, s.y + 16 + hover, 4, 3);

    // Shadow-forged Eclipse Greatsword + crescent slash ribbon
    const atkProg = s.state === 'attack' ? clamp(1 - s.timer / (s.attackDur || 0.18), 0, 1) : 0;
    const atkEase = 1 - Math.pow(1 - atkProg, 2.2);
    ctx.save();
    ctx.translate(cx + f * 6, s.y + 48 + hover);
    if (f < 0) ctx.scale(-1, 1);
    let ang = 0.25;
    if (taunting) ang = 0;
    else if (windup) ang = s.comboStep === 2 ? 1.3 : -1.2;
    else if (s.state === 'attack') ang = s.comboStep === 2 ? 1.3 - atkEase * 2.6 : -1.2 + atkEase * 2.55;
    ctx.rotate(ang);
    ctx.fillStyle = '#200f2e';
    ctx.fillRect(-3.5, -72, 7, 78);
    ctx.strokeStyle = p2 ? '#ff4d82' : '#d68cff';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-3.5, -72, 7, 78);
    ctx.fillStyle = '#ff6b98';
    ctx.fillRect(-10, -2, 20, 4);
    ctx.restore();

    if (s.state === 'attack' && s.attackType === 'combo') {
      const fade = 1 - atkProg * 0.65;
      const curA = s.comboStep === 2 ? 1.25 - atkEase * 2.55 : -1.2 + atkEase * 2.5;
      const tailA = s.comboStep === 2 ? Math.min(1.25, curA + 1.3) : Math.max(-1.2, curA - 1.3);
      ctx.save();
      ctx.translate(cx + f * 8, s.y + 48 + hover);
      if (f < 0) ctx.scale(-1, 1);
      drawSlashRibbon(ctx, 84, 26, tailA, curA, `rgba(195, 72, 255, ${fade * 0.85})`, `rgba(255, 118, 165, ${fade * 0.95})`);
      ctx.restore();
    }
    drawBossTauntLaugh(ctx, state, cx, s.y - 20);
  }

  function drawSentinel(ctx, state) {
    const s = state.sentinel;
    if (!s.alive) return;
    if (!s.blinkHidden && s.grounded) {
      drawGroundShadow(ctx, s.x + s.w / 2, s.y + s.h, s.berserk ? 44 : 36, 0.64);
    }
    if (s.state === 'fakeout') {
      // Collapsed motionless silhouette for ALL bosses -> eyes ignite + pulsing DANGER BLAST RING ("¡ALÉJATE!")!
      const isStorm = s.kind === 'storm';
      const isVoid = s.kind === 'void';
      const cx = s.x + s.w / 2;
      const baseY = s.y + s.h;
      const shakeX = s.eyesLit ? (Math.random() - 0.5) * 4.5 : 0;
      const ox = cx + shakeX;

      if (s.eyesLit) {
        // Pulsing danger blast-radius ring warning the player to back away before Berserker explosion!
        const warnP = clamp(1 - s.timer / 1.1, 0, 1);
        const pulseA = 0.35 + Math.sin(state.time * 28) * 0.25;
        ctx.fillStyle = isStorm ? `rgba(72, 224, 255, ${0.14 * warnP})` : `rgba(255, 58, 22, ${0.16 * warnP})`;
        ctx.beginPath();
        ctx.arc(cx, baseY - 36, CFG.transformBlastRadius * warnP, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isStorm ? `rgba(145, 248, 255, ${pulseA + 0.3})` : `rgba(255, 86, 42, ${pulseA + 0.3})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(cx, baseY - 36, CFG.transformBlastRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = isStorm ? '#0d1829' : '#140b0c';
      ctx.beginPath();
      ctx.moveTo(ox - 34, baseY);
      ctx.quadraticCurveTo(ox - 28, baseY - 40, ox, baseY - 44);
      ctx.quadraticCurveTo(ox + 28, baseY - 40, ox + 34, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = s.eyesLit ? (isStorm ? '#6ad8ff' : '#7a1919') : '#2d1c1b';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const hx = ox + s.facing * 8;
      const hy = baseY - 26;
      ctx.fillStyle = isStorm ? '#192940' : '#241818';
      ctx.beginPath();
      ctx.arc(hx, hy, 12, 0, Math.PI * 2);
      ctx.fill();

      if (s.eyesLit) {
        const glow = ctx.createRadialGradient(hx, hy, 2, hx, hy, 46);
        glow.addColorStop(0, isStorm ? 'rgba(225, 252, 255, 0.96)' : 'rgba(255, 190, 64, 0.92)');
        glow.addColorStop(0.45, isStorm ? 'rgba(56, 200, 255, 0.6)' : 'rgba(235, 36, 18, 0.55)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(hx, hy, 46, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isStorm ? 'rgba(130, 245, 255, 0.9)' : 'rgba(255, 110, 36, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx - 26, hy - 1);
        ctx.lineTo(hx + 26, hy - 1);
        ctx.stroke();

        ctx.fillStyle = isStorm ? '#ffffff' : '#fff5b8';
        ctx.fillRect(hx - 6, hy - 2.5, 4, 3);
        ctx.fillRect(hx + 2, hy - 2.5, 4, 3);
        ctx.fillRect(hx - 1.5, hy - 8, 3, 2.5);
      }
      return;
    }
    if (s.kind === 'void') {
      drawVoidBoss(ctx, state);
      return;
    }
    if (s.kind === 'storm') {
      drawStormBoss(ctx, state);
      return;
    }
    if (s.phase === 2) {
      drawMonsterBoss(ctx, state);
      return;
    }
    const cx = s.x + s.w / 2;
    const f = s.facing;
    const windup = s.state === 'windup';
    const taunting = state.status === 'defeat';
    const laughBob = taunting ? Math.abs(Math.sin(s.tauntTime * 15)) * 4 : 0;
    const walking = !taunting && s.grounded && Math.abs(s.vx) > 20;
    const stride = walking ? Math.sin(state.time * 9) * 6 : 0;
    const firePulse = 0.68 + Math.sin(state.time * 6) * 0.32;
    const sway = Math.sin(state.time * 3.5) * 4;

    // Pooling abyssal shadow mist + ominous smoldering fire aura behind the towering Boss
    const shadow = ctx.createRadialGradient(cx, s.y + 58, 12, cx, s.y + 58, 78);
    shadow.addColorStop(0, 'rgba(6, 4, 5, 0.72)');
    shadow.addColorStop(0.55, `rgba(175, 42, 10, ${0.24 * firePulse})`);
    shadow.addColorStop(1, 'rgba(120, 14, 0, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(cx, s.y + 58, 78, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow mist pooling darkly beneath his shroud
    const groundMist = ctx.createRadialGradient(cx, s.y + s.h - 2, 4, cx, s.y + s.h - 2, 54);
    groundMist.addColorStop(0, 'rgba(4, 3, 4, 0.82)');
    groundMist.addColorStop(1, 'rgba(4, 3, 4, 0)');
    ctx.fillStyle = groundMist;
    ctx.fillRect(cx - 56, s.y + s.h - 16, 112, 22);

    // Towering tattered spectral-medieval war shroud (drapes heavy to ground, billows when moving)
    const capeDrag = -s.vx * 0.08;
    ctx.fillStyle = '#120c0d';
    ctx.beginPath();
    ctx.moveTo(cx - f * 8, s.y + 24);
    ctx.quadraticCurveTo(cx - f * 26 + capeDrag, s.y + 58, cx - f * 36 + capeDrag * 1.4, s.y + s.h - 2 + sway * 0.3);
    ctx.lineTo(cx - f * 22 + capeDrag, s.y + s.h - 14);
    ctx.lineTo(cx - f * 10 + capeDrag * 0.6, s.y + s.h - 1);
    ctx.lineTo(cx + f * 14, s.y + s.h - 10);
    ctx.lineTo(cx + f * 24, s.y + s.h - 2);
    ctx.lineTo(cx + f * 18, s.y + 34);
    ctx.closePath();
    ctx.fill();
    // Burnt ember-crimson tattered mantle lining
    ctx.strokeStyle = '#5e1c14';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Heavy iron greaves peeking from beneath tattered robe
    ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#1b1716';
    ctx.fillRect(s.x + 14 + stride, s.y + 74, 12, 28);
    ctx.fillRect(s.x + 36 - stride, s.y + 74, 12, 28);
    ctx.fillStyle = '#523b30';
    ctx.fillRect(s.x + 15 + stride, s.y + 82, 10, 4);
    ctx.fillRect(s.x + 37 - stride, s.y + 82, 10, 4);

    const dmg = s.damageStage;
    const throb = Math.sin(state.time * 12) * 1.8;

    // Towering ribbed blackened-steel gothic cuirass (breaks open into Blasphemous gore/ribs at stage 1 & 2)
    ctx.fillStyle = s.flash > 0 ? '#fff0cf' : (dmg >= 2 ? '#290d10' : '#151111');
    ctx.beginPath();
    ctx.moveTo(s.x + 9, s.y + 28);
    ctx.lineTo(s.x + s.w - 9, s.y + 28);
    ctx.lineTo(s.x + s.w - 13, s.y + 72);
    ctx.lineTo(cx, s.y + 80);
    ctx.lineTo(s.x + 13, s.y + 72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dmg >= 2 ? '#6e161d' : '#573a2d';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (dmg === 0) {
      // Intact dark cathedral iron plates + mysterious dim furnace crack
      ctx.fillStyle = '#2d2320';
      ctx.fillRect(s.x + 15, s.y + 36, 32, 4);
      ctx.fillRect(s.x + 17, s.y + 46, 28, 4);
      ctx.fillRect(s.x + 18, s.y + 56, 26, 3.5);
      ctx.fillStyle = `rgba(255, 92, 18, ${0.75 * firePulse})`;
      ctx.beginPath();
      ctx.moveTo(cx, s.y + 32);
      ctx.lineTo(cx + 5, s.y + 47);
      ctx.lineTo(cx, s.y + 62);
      ctx.lineTo(cx - 5, s.y + 47);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffda85';
      ctx.fillRect(cx - 1.2, s.y + 41, 2.4, 12);
    } else {
      // Grotesque Blasphemous exposed flesh, bleached bone ribs & throbbing furnace heart!
      // Raw flayed crimson cavity inside shattered cuirass
      ctx.fillStyle = '#5e0b12';
      ctx.beginPath();
      ctx.ellipse(cx, s.y + 49, dmg === 2 ? 17 : 13, dmg === 2 ? 20 : 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Throbbing grotesque burning heart & sinew inside ribcage
      ctx.fillStyle = '#9e141c';
      ctx.beginPath();
      ctx.arc(cx, s.y + 47, (dmg === 2 ? 8 : 5.5) + throb * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 112, 24, ${0.8 * firePulse})`;
      ctx.beginPath();
      ctx.arc(cx, s.y + 47, (dmg === 2 ? 4.5 : 3) + throb * 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Bleached pale bone ribs curving out from spine over the raw cavity
      ctx.strokeStyle = '#d4c8b0';
      ctx.lineWidth = 2.4;
      for (let r = 0; r < (dmg === 2 ? 4 : 3); r++) {
        const ry = s.y + 36 + r * 8;
        ctx.beginPath();
        ctx.moveTo(cx - 14, ry - 2);
        ctx.quadraticCurveTo(cx - 6, ry + 3, cx - 2, ry + 1);
        ctx.moveTo(cx + 14, ry - 2);
        ctx.quadraticCurveTo(cx + 6, ry + 3, cx + 2, ry + 1);
        ctx.stroke();
      }
      // Central bone sternum & barbed iron penitent wire piercing chest
      ctx.strokeStyle = '#b5a892';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, s.y + 32);
      ctx.lineTo(cx, s.y + 62);
      ctx.stroke();

      // Jagged remaining broken armor fragments clinging to edges
      ctx.fillStyle = '#241c1a';
      ctx.beginPath();
      ctx.moveTo(s.x + 9, s.y + 28); ctx.lineTo(s.x + 22, s.y + 28); ctx.lineTo(s.x + 15, s.y + 42); ctx.lineTo(s.x + 10, s.y + 38);
      ctx.closePath();
      ctx.fill();
      if (dmg === 1) {
        ctx.beginPath();
        ctx.moveTo(s.x + s.w - 9, s.y + 28); ctx.lineTo(s.x + s.w - 22, s.y + 28); ctx.lineTo(s.x + s.w - 14, s.y + 48); ctx.lineTo(s.x + s.w - 11, s.y + 44);
        ctx.closePath();
        ctx.fill();
      } else {
        // Stage 2: Barbed iron nails/hooks driven across the torn torso
        ctx.strokeStyle = '#6e6660';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x + 10, s.y + 38); ctx.lineTo(s.x + s.w - 10, s.y + 58);
        ctx.moveTo(s.x + s.w - 10, s.y + 36); ctx.lineTo(s.x + 12, s.y + 56);
        ctx.stroke();
      }
    }

    // Heavy iron waist chain & torn dark-ash tabard (blood-stained at stage 1+)
    ctx.fillStyle = '#734a31';
    ctx.fillRect(s.x + 12, s.y + 68, 38, 4);
    ctx.fillStyle = dmg >= 1 ? '#2b0d10' : '#1c1515';
    ctx.beginPath();
    ctx.moveTo(cx - 11, s.y + 72);
    ctx.lineTo(cx + 11, s.y + 72);
    ctx.lineTo(cx + 14, s.y + 96);
    ctx.lineTo(cx + 2, s.y + 88);
    ctx.lineTo(cx - 8, s.y + 98);
    ctx.closePath();
    ctx.fill();

    // Towering spiked gothic iron pauldrons (left shatters at stage 1; right shatters at stage 2 revealing spiked flesh!)
    if (dmg < 1) {
      ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#241c1a';
      ctx.beginPath();
      ctx.moveTo(s.x - 4, s.y + 46); ctx.lineTo(s.x - 12, s.y + 18); ctx.lineTo(s.x + 3, s.y + 27);
      ctx.lineTo(s.x + 18, s.y + 25); ctx.lineTo(s.x + 18, s.y + 45);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#784e38';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      // Exposed grotesque scarred shoulder with embedded rusted iron spike
      ctx.fillStyle = '#5c1419';
      ctx.beginPath();
      ctx.arc(s.x + 10, s.y + 33, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a89f94';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x + 8, s.y + 32); ctx.lineTo(s.x - 6, s.y + 20);
      ctx.stroke();
    }

    if (dmg < 2) {
      ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#241c1a';
      ctx.beginPath();
      ctx.moveTo(s.x + s.w + 4, s.y + 46); ctx.lineTo(s.x + s.w + 12, s.y + 18); ctx.lineTo(s.x + s.w - 3, s.y + 27);
      ctx.lineTo(s.x + s.w - 18, s.y + 25); ctx.lineTo(s.x + s.w - 18, s.y + 45);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#784e38';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      // Exposed right shoulder pierced with penitent iron spike
      ctx.fillStyle = '#5c1419';
      ctx.beginPath();
      ctx.arc(s.x + s.w - 10, s.y + 33, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a89f94';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x + s.w - 8, s.y + 32); ctx.lineTo(s.x + s.w + 6, s.y + 20);
      ctx.stroke();
    }

    // Head: Stage 0-1 mysterious hooded Witch-King crown (cracked at stage 1) -> Stage 2 grotesque Blasphemous skull!
    if (dmg < 2) {
      ctx.fillStyle = '#110c0c';
      ctx.beginPath();
      ctx.moveTo(cx - 17, s.y + 30);
      ctx.quadraticCurveTo(cx - 18, s.y + 4, cx, s.y - 2);
      ctx.quadraticCurveTo(cx + 18, s.y + 4, cx + 17, s.y + 30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3d2824';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#241d1b';
      ctx.beginPath();
      ctx.moveTo(cx - 14, s.y + 11); ctx.lineTo(cx - 19, s.y - 16); ctx.lineTo(cx - 9, s.y + 2);
      ctx.lineTo(cx - 5, s.y - 22); ctx.lineTo(cx, s.y - 3);
      ctx.lineTo(cx + 5, s.y - 22); ctx.lineTo(cx + 9, s.y + 2);
      ctx.lineTo(cx + 19, s.y - 16); ctx.lineTo(cx + 14, s.y + 11);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#73503e';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#040303';
      ctx.beginPath();
      ctx.ellipse(cx + f * 3, s.y + 18, 9, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stage 1: pale bone jaw/crack peeking through torn lower hood
      if (dmg === 1) {
        ctx.fillStyle = '#cfc3ab';
        ctx.fillRect(cx + f * 3 - 4, s.y + 23, 8, 4);
        ctx.fillStyle = '#7a1016';
        ctx.fillRect(cx + f * 3 - 2, s.y + 24, 1.5, 5);
      }

      const eyeX = cx + f * 5;
      ctx.fillStyle = windup ? '#ffe066' : '#ff4d1a';
      ctx.fillRect(eyeX - 5, s.y + 15, 4, 2.2);
      ctx.fillRect(eyeX + 1, s.y + 15, 4, 2.2);
      if (windup) {
        const flare = ctx.createRadialGradient(eyeX, s.y + 16, 2, eyeX, s.y + 16, 44);
        flare.addColorStop(0, 'rgba(255, 168, 42, 0.94)');
        flare.addColorStop(1, 'rgba(255, 45, 10, 0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(eyeX, s.y + 16, 44, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // STAGE 2: Grotesque Blasphemous penitent skull crowned in rusted barbed thorns with unhinged fiery screaming jaw!
      const hx = cx + f * 2;
      const hy = s.y + 13;

      // Torn shred of hood behind skull
      ctx.fillStyle = '#140b0c';
      ctx.beginPath();
      ctx.moveTo(cx - 15, s.y + 30);
      ctx.lineTo(cx - 12, s.y + 12);
      ctx.lineTo(cx + 12, s.y + 12);
      ctx.lineTo(cx + 15, s.y + 30);
      ctx.closePath();
      ctx.fill();

      // Bleached weathered bone cranium
      ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#d6cab2';
      ctx.beginPath();
      ctx.arc(hx, hy, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e5e4d';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Unhinged screaming skeletal jaw pouring fiery abyssal light & crimson ichor
      const jawDrop = windup ? 5 : 2.5 + Math.abs(throb);
      ctx.fillStyle = '#330609';
      ctx.fillRect(hx - 6, hy + 6, 12, 8 + jawDrop);
      ctx.fillStyle = `rgba(255, 112, 24, ${0.85 * firePulse})`;
      ctx.fillRect(hx - 4, hy + 7, 8, 5 + jawDrop * 0.6);
      // Lower jaw bone & jagged teeth
      ctx.fillStyle = '#cfc1a7';
      ctx.fillRect(hx - 6, hy + 12 + jawDrop, 12, 4);
      ctx.fillStyle = '#f0e6d0';
      for (let t = -4; t <= 4; t += 3) {
        ctx.fillRect(hx + t - 0.8, hy + 6, 1.6, 3);
        ctx.fillRect(hx + t - 0.8, hy + 10 + jawDrop, 1.6, 2.5);
      }

      // Hollow dark eye sockets weeping crimson blood with blazing pinhole pupils
      ctx.fillStyle = '#120405';
      ctx.beginPath();
      ctx.arc(hx - 4 + f * 1.5, hy - 1, 3.2, 0, Math.PI * 2);
      ctx.arc(hx + 4 + f * 1.5, hy - 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Weeping crimson tears
      ctx.fillStyle = '#9e111b';
      ctx.fillRect(hx - 4.5 + f * 1.5, hy + 2, 1.8, 7);
      ctx.fillRect(hx + 3.5 + f * 1.5, hy + 2, 1.8, 6);
      // Burning pinholes inside hollow sockets
      ctx.fillStyle = windup ? '#fff099' : '#ff521a';
      ctx.fillRect(hx - 4.5 + f * 1.5, hy - 1.5, 1.8, 1.8);
      ctx.fillRect(hx + 3.5 + f * 1.5, hy - 1.5, 1.8, 1.8);

      // Crown of rusted barbed iron thorns piercing the skull
      ctx.strokeStyle = '#4a322a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hx - 13, hy - 5);
      ctx.quadraticCurveTo(hx, hy - 11, hx + 13, hy - 5);
      ctx.stroke();
      ctx.strokeStyle = '#8c2020';
      ctx.lineWidth = 1.6;
      for (const tx of [-10, -4, 3, 9]) {
        ctx.beginPath();
        ctx.moveTo(hx + tx, hy - 7);
        ctx.lineTo(hx + tx * 1.35, hy - 16);
        ctx.stroke();
      }
      if (windup) {
        const flare = ctx.createRadialGradient(hx + f * 2, hy + 2, 2, hx + f * 2, hy + 2, 48);
        flare.addColorStop(0, 'rgba(255, 148, 32, 0.92)');
        flare.addColorStop(1, 'rgba(200, 20, 12, 0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(hx + f * 2, hy + 2, 48, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Colossal Charred-Iron Zweihander Greatsword (Boss 3-hit DMC sword combo)
    const atkProg = s.state === 'attack' ? clamp(1 - s.timer / (s.attackDur || 0.22), 0, 1) : 0;
    const atkEase = 1 - Math.pow(1 - atkProg, 2.1);
    ctx.save();
    ctx.translate(cx + f * 4, s.y + 52);
    if (f < 0) ctx.scale(-1, 1);
    let ang = 0.22;
    if (taunting) {
      ang = -0.12 + Math.sin(s.tauntTime * 11) * 0.2; // Raises flaming greatsword mocking the fallen knight
    } else if (windup) {
      ang = s.attackType === 'combo' && s.comboStep === 2 ? 1.4 : -1.2;
    } else if (s.state === 'attack') {
      if (s.attackType === 'combo') {
        if (s.comboStep === 2) ang = 1.4 - atkEase * 2.75;
        else if (s.comboStep === 3) ang = -1.65 + atkEase * 3.35;
        else ang = -1.2 + atkEase * 2.55;
      } else if (s.attackType === 'lunge') ang = 1.52;
      else if (s.attackType === 'leap') ang = -0.7;
      else ang = 0.9;
    }
    ctx.rotate(ang);

    // Ornate dark-iron pommel, long two-handed grip & horned crossguard
    ctx.fillStyle = '#b56e35';
    ctx.beginPath();
    ctx.moveTo(0, 30); ctx.lineTo(-4.5, 24); ctx.lineTo(0, 18); ctx.lineTo(4.5, 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#331d16';
    ctx.fillRect(-3.2, 2, 6.4, 18);
    ctx.fillStyle = '#7d492d';
    ctx.beginPath();
    ctx.moveTo(-18, -4); ctx.lineTo(-12, 4); ctx.lineTo(12, 4); ctx.lineTo(18, -4); ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Molten flame envelope around colossal blade
    const bladeFlame = windup || s.state === 'attack' ? 0.65 : 0.26;
    ctx.fillStyle = `rgba(255, 86, 16, ${bladeFlame})`;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-7, -68);
    ctx.lineTo(0, -94);
    ctx.lineTo(7, -68);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();

    // Colossal notched dark-steel Zweihander blade + smoldering fuller
    ctx.fillStyle = '#302927';
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-5, -68);
    ctx.lineTo(0, -88);
    ctx.lineTo(5, -68);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ff922b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = windup || s.state === 'attack' ? '#fff4b8' : '#ff6f1c';
    ctx.fillRect(-1.5, -66, 3, 64);
    ctx.restore();

    // Dynamic boss 3-hit fire-wind crescents
    if (s.state === 'attack' && s.attackType === 'combo') {
      const fade = 1 - atkProg * 0.65;
      let curA = 0;
      let tailA = 0;
      if (s.comboStep === 2) {
        curA = 1.25 - atkEase * 2.6;
        tailA = Math.min(1.25, curA + 1.35);
      } else if (s.comboStep === 3) {
        curA = -1.65 + atkEase * 3.25;
        tailA = Math.max(-1.65, curA - 1.75);
      } else {
        curA = -1.25 + atkEase * 2.55;
        tailA = Math.max(-1.25, curA - 1.3);
      }
      ctx.save();
      ctx.translate(cx + f * 8, s.y + 52);
      if (f < 0) ctx.scale(-1, 1);
      const rBoss = s.comboStep === 3 ? 90 : 76;
      const wBoss = s.comboStep === 3 ? 34 : 24;
      drawSlashRibbon(
        ctx,
        rBoss,
        wBoss,
        tailA,
        curA,
        `rgba(255, 78, 16, ${fade * 0.82})`,
        `rgba(255, 236, 152, ${fade * 0.92})`
      );
      if (s.comboStep === 3) {
        drawSlashRibbon(ctx, rBoss - 18, 13, tailA + 0.2, curA, `rgba(255, 224, 120, ${fade * 0.8})`, '#ffffff');
      }
      ctx.restore();
    } else if (s.state === 'attack' && s.attackType === 'lunge') {
      const fade = 1 - atkProg * 0.55;
      ctx.save();
      ctx.translate(cx + f * 28, s.y + 54);
      if (f < 0) ctx.scale(-1, 1);
      ctx.fillStyle = `rgba(255, 98, 22, ${fade * 0.64})`;
      ctx.beginPath();
      ctx.moveTo(-12, -16);
      ctx.lineTo(66, 0);
      ctx.lineTo(-12, 16);
      ctx.lineTo(6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 240, 165, ${fade * 0.88})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -9); ctx.lineTo(60, 0); ctx.lineTo(-6, 9);
      ctx.stroke();
      ctx.restore();
    }
    drawBossTauntLaugh(ctx, state, cx, s.y - 16 - laughBob);
  }

  function drawDebrisAndSoul(ctx, state) {
    // Fallen hero armor pieces & exploded boss armor shards
    for (const d of state.debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      ctx.strokeStyle = d.trim;
      ctx.lineWidth = 1.4;

      if (d.shape === 'helm') {
        ctx.beginPath();
        ctx.moveTo(-7, 6); ctx.lineTo(-7, -3); ctx.lineTo(0, -8); ctx.lineTo(7, -3); ctx.lineTo(7, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (d.shape === 'crown') {
        ctx.beginPath();
        ctx.moveTo(-9, 7); ctx.lineTo(-11, -7); ctx.lineTo(-5, 0); ctx.lineTo(0, -9);
        ctx.lineTo(5, 0); ctx.lineTo(11, -7); ctx.lineTo(9, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (d.shape === 'sword') {
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.fillStyle = d.trim;
        ctx.fillRect(-d.w / 2 + 4, -d.h, 3, d.h * 2);
      } else {
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);
      }
      ctx.restore();
    }

    // Hero's luminous spirit rising to the heavens on death
    if (state.soul.active) {
      const sl = state.soul;
      const alpha = clamp(1.15 - sl.t * 0.25, 0.15, 0.95);
      const glow = ctx.createRadialGradient(sl.x, sl.y, 4, sl.x, sl.y, 40);
      glow.addColorStop(0, `rgba(255, 250, 215, ${alpha})`);
      glow.addColorStop(0.5, `rgba(240, 218, 140, ${alpha * 0.45})`);
      glow.addColorStop(1, 'rgba(240, 210, 120, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sl.x, sl.y, 40, 0, Math.PI * 2);
      ctx.fill();

      // Ethereal knight spirit silhouette + wispy tail
      ctx.fillStyle = `rgba(255, 248, 220, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sl.x, sl.y - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sl.x - 9, sl.y - 2);
      ctx.quadraticCurveTo(sl.x - 6, sl.y + 16, sl.x + Math.sin(sl.t * 8) * 5, sl.y + 28);
      ctx.quadraticCurveTo(sl.x + 6, sl.y + 16, sl.x + 9, sl.y - 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawRelic(ctx, state) {
    const r = state.relic;
    if (!r.active) return;
    const isStorm = r.kind === 'storm';
    const isEclipse = r.kind === 'eclipse';
    const bob = r.descending ? 0 : Math.sin(state.time * 5) * 5;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2 + bob;

    const beamAlpha = r.descending ? 0.42 : 0.16;
    const beamW = r.descending ? 44 : 26;
    const beam = ctx.createLinearGradient(cx - beamW / 2, 0, cx + beamW / 2, 0);
    beam.addColorStop(0, isEclipse ? 'rgba(195, 72, 255, 0)' : isStorm ? 'rgba(90, 220, 255, 0)' : 'rgba(255, 168, 52, 0)');
    beam.addColorStop(0.5, isEclipse ? `rgba(232, 138, 255, ${beamAlpha})` : isStorm ? `rgba(175, 245, 255, ${beamAlpha})` : `rgba(255, 224, 128, ${beamAlpha})`);
    beam.addColorStop(1, isEclipse ? 'rgba(195, 72, 255, 0)' : isStorm ? 'rgba(90, 220, 255, 0)' : 'rgba(255, 168, 52, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(cx - beamW / 2, 0, beamW, r.targetY + r.h + 10);

    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, r.descending ? 44 : 34);
    glow.addColorStop(0, isEclipse ? 'rgba(255, 225, 255, 0.96)' : isStorm ? 'rgba(235, 252, 255, 0.96)' : 'rgba(255, 244, 175, 0.95)');
    glow.addColorStop(0.45, isEclipse ? 'rgba(205, 68, 255, 0.82)' : isStorm ? 'rgba(82, 220, 255, 0.8)' : 'rgba(255, 118, 24, 0.78)');
    glow.addColorStop(1, isEclipse ? 'rgba(120, 18, 185, 0)' : isStorm ? 'rgba(20, 120, 255, 0)' : 'rgba(255, 50, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r.descending ? 44 : 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isEclipse ? '#d66bff' : isStorm ? '#5ce8ff' : '#ff6a1a';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.quadraticCurveTo(cx + 12, cy + 2, cx, cy + 12);
    ctx.quadraticCurveTo(cx - 12, cy + 2, cx, cy - 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = (isStorm || isEclipse) ? '#ffffff' : '#fff3b0';
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawProjectiles(ctx, state) {
    for (const pr of state.projectiles) {
      if (pr.kind === 'arrow') {
        const ang = Math.atan2(pr.vy, pr.vx);
        const cx = pr.x + pr.w / 2;
        const cy = pr.y + pr.h / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);

        ctx.strokeStyle = '#cfa972';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(9, 0);
        ctx.stroke();

        // Steel or blazing fire arrowhead
        if (pr.fire) {
          const glow = ctx.createRadialGradient(11, 0, 1, 11, 0, 12);
          glow.addColorStop(0, 'rgba(255, 244, 165, 0.95)');
          glow.addColorStop(0.5, 'rgba(255, 115, 20, 0.85)');
          glow.addColorStop(1, 'rgba(255, 45, 0, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(11, 0, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = pr.fire ? '#fff0a8' : '#eef4fa';
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(6, -4);
        ctx.lineTo(6, 4);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#f2ede1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-11, 0); ctx.lineTo(-14, -4);
        ctx.moveTo(-11, 0); ctx.lineTo(-14, 4);
        ctx.stroke();
        ctx.restore();
      } else if (pr.kind === 'voidWave') {
        const cx = pr.x + pr.w / 2;
        const cy = pr.y + pr.h / 2;
        const dir = pr.vx >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(cx, cy);
        if (dir < 0) ctx.scale(-1, 1);
        ctx.fillStyle = 'rgba(186, 66, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(-6, -16);
        ctx.quadraticCurveTo(14, 0, -6, 16);
        ctx.quadraticCurveTo(4, 0, -6, -16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ff7da8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (pr.kind === 'bolt') {
        const cx = pr.x + pr.w / 2;
        const cy = pr.y + pr.h / 2;
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
        glow.addColorStop(0, 'rgba(225, 252, 255, 0.95)');
        glow.addColorStop(0.5, 'rgba(72, 220, 255, 0.75)');
        glow.addColorStop(1, 'rgba(20, 110, 255, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pr.x, cy);
        ctx.lineTo(pr.x + 8, cy - 4);
        ctx.lineTo(pr.x + 16, cy + 4);
        ctx.lineTo(pr.x + pr.w, cy);
        ctx.stroke();
      } else {
        const cx = pr.x + pr.w / 2;
        const cy = pr.y + pr.h / 2;
        const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 24);
        glow.addColorStop(0, 'rgba(255, 244, 170, 0.95)');
        glow.addColorStop(0.45, 'rgba(255, 118, 24, 0.85)');
        glow.addColorStop(1, 'rgba(255, 42, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.fill();

        const dir = pr.vx >= 0 ? -1 : 1;
        ctx.fillStyle = '#ff5e14';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx + dir * 22, cy);
        ctx.lineTo(cx, cy + 10);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fff2a6';
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawActionBadges(ctx, state, audio) {
    const p = state.player;
    const fireOn = p.fireTimer > 0;
    const items = [
      { key: 'A', label: fireOn ? 'Espada🔥' : 'Espada', ready: p.slashCd <= 0, flash: state.btnFlash.slash, accent: fireOn ? '#ff9d3b' : '#e8eef5' },
      { key: 'S', label: fireOn ? 'Flecha🔥' : 'Flecha', ready: p.bowCd <= 0 && p.bowDraw <= 0, flash: state.btnFlash.bow, accent: fireOn ? '#ff9d3b' : '#e8c98e' },
      { key: 'D', label: p.hasStormRelic ? 'Paso⚡' : 'Paso', ready: p.rollCd <= 0 && (p.grounded || p.canAirRoll), flash: state.btnFlash.dash, accent: p.hasStormRelic ? '#8ef7ff' : '#ffe8a8' },
    ];
    if (p.hasFireRelic) {
      const fireLabel = fireOn
        ? `🔥 ${p.fireTimer.toFixed(1)}s`
        : p.fireCd > 0
          ? `⏳ ${p.fireCd.toFixed(1)}s`
          : 'Fuego';
      items.push({
        key: 'E',
        label: fireLabel,
        ready: fireOn || p.fireCd <= 0,
        flash: fireOn ? 0.2 : state.btnFlash.fire,
        accent: '#ff9d3b',
      });
    }
    const isMuted = audio && audio.isMuted();
    items.push({
      key: 'M',
      label: isMuted ? 'Audio OFF' : 'Audio ON',
      ready: !isMuted,
      flash: 0,
      accent: '#b5a894',
    });

    const bw = 76;
    const bh = 38;
    const gap = 8;
    const startX = W - 20 - (bw * items.length + gap * (items.length - 1));
    const y = 18;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const x = startX + i * (bw + gap);
      ctx.fillStyle = it.flash > 0 ? 'rgba(245, 214, 138, 0.28)' : 'rgba(18, 15, 13, 0.78)';
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = it.flash > 0 ? '#fff0b8' : it.ready ? it.accent : '#3e362e';
      ctx.lineWidth = it.flash > 0 ? 2 : 1.2;
      ctx.strokeRect(x, y, bw, bh);

      ctx.textAlign = 'center';
      ctx.fillStyle = it.ready ? it.accent : '#6e6459';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText(it.key, x + bw / 2, y + 15);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = it.ready ? '#e6dccb' : '#6e6459';
      ctx.fillText(it.label, x + bw / 2, y + 30);
    }
  }

  function drawHud(ctx, state, audio) {
    if (state.status === 'title') {
      ctx.fillStyle = 'rgba(6, 5, 6, 0.62)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';

      // Gothic decorative divider above title
      ctx.strokeStyle = 'rgba(205, 172, 102, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 170, H / 2 - 74);
      ctx.lineTo(W / 2 + 170, H / 2 - 74);
      ctx.stroke();

      ctx.fillStyle = '#f2deb0';
      ctx.font = 'bold 50px Georgia, serif';
      ctx.fillText('BASTIÓN DE CENIZA', W / 2, H / 2 - 22);

      ctx.fillStyle = '#c49d56';
      ctx.font = 'italic 16px Georgia, serif';
      ctx.fillText('CABALLERO DE LA LUZ  ·  3 GOLPES  ·  SIN CURACIÓN', W / 2, H / 2 + 10);

      const blink = 0.55 + Math.sin(state.time * 4) * 0.45;
      ctx.fillStyle = `rgba(255, 232, 170, ${blink})`;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText('PULSA ESPACIO, ENTER O HAZ CLIC PARA COMENZAR', W / 2, H / 2 + 66);

      const best = loadBestRecord();
      if (best) {
        ctx.fillStyle = 'rgba(235, 210, 148, 0.85)';
        ctx.font = 'bold 13px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(`★ RÉCORD PERSONAL: ${formatRunTime(best.bestTime)}  ·  RANGO ${best.bestRank}`, W / 2, H / 2 + 104);
      }

      // Boss Practice Mode selector pills (clickable/tappable or press 1 / 2 / 3)
      ctx.fillStyle = '#a89a84';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('MODO PRÁCTICA DE JEFES (TECLAS 1 · 2 · 3 O CLIC)', W / 2, 424);
      for (const b of PRACTICE_BTNS) {
        ctx.fillStyle = 'rgba(20, 16, 15, 0.86)';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = b.accent;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = b.accent;
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + 22);
      }
      return;
    }

    const p = state.player;
    // Health shields (top-left, strict 3 HP — no recharge!)
    for (let i = 0; i < p.maxHp; i++) {
      const hx = 24 + i * 26;
      const hy = 20;
      ctx.fillStyle = i < p.hp ? '#e8d8b0' : '#241f1b';
      ctx.strokeStyle = '#7a684e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + 16, hy);
      ctx.lineTo(hx + 15, hy + 11);
      ctx.lineTo(hx + 8, hy + 18);
      ctx.lineTo(hx + 1, hy + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8d8b0';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      formatRunTime(state.run ? state.run.time : 0) + (state.practice ? '  [PRÁCTICA]' : ''),
      112,
      34
    );

    ctx.fillStyle = '#b8aa95';
    ctx.font = '11px system-ui, sans-serif';
    const room = getRoom(state);
    ctx.fillText(`ARMADURA NIV. ${p.armorTier + 1} · SALA ${state.roomIndex + 1}/${ROOMS.length} (${room.name})`, 24, 54);

    drawActionBadges(ctx, state, audio);

    // DMC Style Rank meter (right side when chaining combos)
    if (state.style.hits > 0 && state.style.timer > 0) {
      const info = getStyleRank(state.style.score);
      const scale = 1 + state.style.pop * 1.1;
      ctx.save();
      ctx.translate(W - 64, 106);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.font = 'italic bold 36px Georgia, serif';
      ctx.fillStyle = info.color;
      ctx.fillText(info.rank, 0, 0);
      ctx.restore();

      ctx.textAlign = 'right';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = '#e8dcc6';
      ctx.fillText(`${state.style.hits} HITS · ${info.label}`, W - 24, 124);
      const decayW = 110 * (state.style.timer / 2.8);
      ctx.fillStyle = '#241e1a';
      ctx.fillRect(W - 134, 130, 110, 4);
      ctx.fillStyle = info.color;
      ctx.fillRect(W - 134, 130, decayW, 4);
    }

    // Floating status notice above player (+1 VIDA / VIDA LLENA / FALTA VIGOR)
    if (state.notice.timer > 0) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = state.notice.color;
      ctx.fillText(state.notice.text, p.x + p.w / 2, p.y - 16 - (0.95 - state.notice.timer) * 18);
    }

    const s = state.sentinel;
    if (s.alive && s.state === 'fakeout') {
      // Deceptive victory banner during the first 1.5s before eyes ignite!
      if (!s.eyesLit) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = s.kind === 'void' ? 'rgba(232, 160, 255, 0.94)' : s.kind === 'storm' ? 'rgba(165, 240, 255, 0.92)' : 'rgba(245, 224, 162, 0.9)';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText(
          s.kind === 'void'
            ? 'SOBERANO DEL VACÍO DERROTADO'
            : s.kind === 'storm'
              ? (s.phase === 3 ? '¿POR FIN HA CAÍDO...?' : s.phase === 2 ? 'TEMPESTAD DERROTADA...' : 'SEÑOR DEL RAYO DERROTADO')
              : 'CABALLERO DERROTADO',
          W / 2,
          H / 2 - 48
        );
        ctx.restore();
      }
    } else if (s.alive) {
      const bw = 340;
      const bx = (W - bw) / 2;
      const by = H - 30;
      const isStorm = s.kind === 'storm';
      const isVoid = s.kind === 'void';
      const isFinalStorm = isStorm && s.phase === 4;
      ctx.fillStyle = 'rgba(14, 11, 10, 0.8)';
      ctx.fillRect(bx - 4, by - 4, bw + 8, 18);
      ctx.fillStyle = isVoid
        ? (s.berserk ? '#ff3d73' : '#b852ff')
        : isStorm
          ? (isFinalStorm ? (Math.sin(state.time * 24) > 0 ? '#ffffff' : '#7ef7ff') : s.berserk ? '#6bf4ff' : '#38c8ff')
          : (s.berserk ? '#ff2a2a' : '#c43e1b');
      ctx.fillRect(bx, by, bw * (s.hp / s.maxHp), 10);
      ctx.strokeStyle = isVoid ? '#592075' : isFinalStorm ? '#ffffff' : (isStorm ? '#295d7a' : (s.berserk ? '#992020' : '#573628'));
      ctx.strokeRect(bx, by, bw, 10);
      ctx.fillStyle = isVoid ? '#f2ccff' : isFinalStorm ? '#ffffff' : (isStorm ? '#ccf5ff' : (s.berserk ? '#ffcccc' : '#e5d4be'));
      ctx.font = '12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isVoid
          ? (s.berserk ? 'SOBERANO DEL ECLIPSE — BERSERKER' : 'SOBERANO DEL VACÍO — FASE I')
          : isStorm
            ? (s.phase === 4
                ? 'COLAPSO DEL RAYO — REVIVIDA 3/3 (DAÑO x2)'
                : s.phase === 3
                  ? 'TORMENTA IMPLACABLE — REVIVIDA 2/3'
                  : s.phase === 2
                    ? 'TEMPESTAD DEL RAYO — REVIVIDA 1/3'
                    : 'SEÑOR DEL RAYO — FASE I')
            : (s.berserk ? 'ABOMINACIÓN DE LAS CENIZAS — BERSERKER' : 'CABALLERO DE LAS CENIZAS — FASE I'),
        W / 2,
        by - 8
      );
    } else if (state.status === 'playing') {
      const remGuards = state.minions.filter((m) => m.alive).length + state.minionQueue;
      ctx.fillStyle = state.relic.active
        ? (state.relic.kind === 'eclipse' ? '#e39bff' : state.relic.kind === 'storm' ? '#9be8ff' : '#ffae42')
        : '#f5d993';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        state.swordPickup.active
          ? 'AVANZA Y TOMA LA ESPADA EN LA PIEDRA PARA EQUIPAR TU ARMADURA'
          : remGuards > 0
            ? `${room.name} · ENEMIGOS RESTANTES (${remGuards})`
            : state.relic.active
              ? (state.relic.kind === 'eclipse' ? 'RECOGE LA RELIQUIA DEL ECLIPSE' : state.relic.kind === 'storm' ? 'RECOGE LA RELIQUIA DE TORMENTA' : 'RECOGE LA LLAMA DEL CABALLERO')
              : (state.roomIndex < ROOMS.length - 1 ? 'RASTRILLO ABIERTO → AVANZA A LA SIGUIENTE SALA' : 'RASTRILLO FINAL ABIERTO → CRUZA PARA LA VICTORIA'),
        W / 2,
        34
      );
    }

    if (state.roomFade > 0) {
      ctx.fillStyle = `rgba(4, 4, 6, ${state.roomFade})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (state.paused && state.status === 'playing') {
      ctx.fillStyle = 'rgba(8, 7, 7, 0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3dfa8';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.fillText('PAUSA', W / 2, H / 2 - 44);
      ctx.fillStyle = '#d6cab8';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('Mover: ← →  ·  Saltar: Espacio  ·  Espada: A  ·  Arco: S  ·  Paso de Luz: D  ·  Fuego: E', W / 2, H / 2 - 4);
      ctx.fillStyle = '#e8c47a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('Pulsa ESC / P o toca la pantalla para continuar', W / 2, H / 2 + 34);
    }

    if (state.status !== 'playing') {
      const fade = state.status === 'defeat' ? clamp((state.defeatTimer - 0.55) / 0.75, 0, 1) : 1;
      if (fade > 0) {
        ctx.fillStyle = `rgba(10, 8, 7, ${0.72 * fade})`;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = fade;
        ctx.textAlign = 'center';
        if (state.status === 'victory') {
          const run = state.run || { time: 0, hitsTaken: 0, finalRank: { rank: 'A', color: '#f5d993', label: 'MAESTRO DE LA LUZ' } };
          const rankInfo = run.finalRank || computeFinalRank(run);
          const best = loadBestRecord();

          ctx.fillStyle = '#f5d993';
          ctx.font = 'bold 38px Georgia, serif';
          ctx.fillText(state.practice ? '¡JEFE SUPERADO EN PRÁCTICA!' : 'BASTIÓN CONQUISTADO', W / 2, H / 2 - 92);

          // Summary card
          const cw = 430;
          const ch = 152;
          const cx = (W - cw) / 2;
          const cy = H / 2 - 64;
          ctx.fillStyle = 'rgba(18, 15, 13, 0.88)';
          ctx.fillRect(cx, cy, cw, ch);
          ctx.strokeStyle = 'rgba(225, 190, 118, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx, cy, cw, ch);

          ctx.fillStyle = rankInfo.color;
          ctx.font = 'italic bold 44px Georgia, serif';
          ctx.fillText(`RANGO ${rankInfo.rank}`, W / 2, cy + 50);

          ctx.fillStyle = '#d6cab8';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.fillText(state.practice ? 'MODO PRÁCTICA · NO GUARDA RÉCORD DE CAMPAÑA' : rankInfo.label, W / 2, cy + 72);

          ctx.fillStyle = '#f2e6cf';
          ctx.font = 'bold 15px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(`TIEMPO: ${formatRunTime(run.time)}   ·   GOLPES RECIBIDOS: ${run.hitsTaken}`, W / 2, cy + 106);

          if (!state.practice && run.newRecord) {
            ctx.fillStyle = '#ffd56b';
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.fillText('★ ¡NUEVO RÉCORD PERSONAL GUARDADO!', W / 2, cy + 134);
          } else if (!state.practice && best) {
            ctx.fillStyle = '#b5a690';
            ctx.font = '12px ui-monospace, SFMono-Regular, monospace';
            ctx.fillText(`RÉCORD PERSONAL: ${formatRunTime(best.bestTime)} (RANGO ${best.bestRank})`, W / 2, cy + 134);
          }

          ctx.fillStyle = '#d6cab8';
          ctx.font = '15px system-ui, sans-serif';
          ctx.fillText(
            state.practice
              ? 'Espacio / R: repetir jefe  ·  Esc: menú principal'
              : 'Pulsa R, Espacio o toca para volver al inicio',
            W / 2,
            cy + ch + 34
          );
        } else {
          ctx.fillStyle = '#e8532c';
          ctx.font = 'bold 38px Georgia, serif';
          ctx.fillText('HAS CAÍDO EN LAS RUINAS', W / 2, H / 2 - 24);
          ctx.fillStyle = '#d6cab8';
          ctx.font = '16px system-ui, sans-serif';
          ctx.fillText(
            state.practice
              ? 'Pulsa R / Espacio para reintentar este jefe  ·  Esc para menú'
              : `Tiempo sobrevivido: ${formatRunTime(state.run ? state.run.time : 0)}  ·  Pulsa R o Espacio para volver al inicio`,
            W / 2,
            H / 2 + 16
          );
          ctx.fillStyle = '#a89a84';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.fillText('O PRACTICA DIRECTO UN JEFE (1 · 2 · 3 O CLIC)', W / 2, 424);
          for (const b of PRACTICE_BTNS) {
            ctx.fillStyle = 'rgba(20, 16, 15, 0.88)';
            ctx.fillRect(b.x, b.y, b.w, b.h);
            ctx.strokeStyle = b.accent;
            ctx.lineWidth = 1.4;
            ctx.strokeRect(b.x, b.y, b.w, b.h);
            ctx.fillStyle = b.accent;
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.fillText(b.label, b.x + b.w / 2, b.y + 22);
          }
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  function render(ctx, state, audio) {
    ctx.save();
    if (state.shake > 0) {
      const ox = (Math.random() - 0.5) * state.shake * 2;
      const oy = (Math.random() - 0.5) * state.shake * 2;
      ctx.translate(ox, oy);
    }

    drawBackground(ctx, state);
    drawGeometry(ctx, state);
    drawStrikes(ctx, state);
    drawRelic(ctx, state);
    drawDebrisAndSoul(ctx, state);
    drawMinions(ctx, state);
    drawSentinel(ctx, state);
    drawPlayer(ctx, state);
    drawProjectiles(ctx, state);

    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Expanding Berserker transformation shockwave blast rings
    for (const sw of state.shockwaves) {
      const a = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 6 * a;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Dark atmospheric castle vignette framing the edges
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.65);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    ctx.restore();
    drawHud(ctx, state, audio);
  }

  // ---- Browser bootstrap ----
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const canvas = document.getElementById('game');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const audio = createAudio();
      let state = createState(0);
      state.status = 'title'; // Show dramatic medieval title screen on first load
      audio.setMusic('menu');

      const keys = new Set();
      const justPressed = new Set();
      const justReleased = new Set();

      const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

      function startGame() {
        audio.unlock();
        if (state.status === 'title') {
          state = createState(0);
          audio.setMusic('none');
          audio.clash();
        }
      }

      function startPractice(bossNum) {
        audio.unlock();
        clearTouch();
        state = createPracticeState(bossNum);
        audio.setMusic(bossNum === 1 ? 'boss1' : 'berserk', true);
        audio.clash();
      }

      function hitPracticeButton(e) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        const gx = ((e.clientX - rect.left) / rect.width) * W;
        const gy = ((e.clientY - rect.top) / rect.height) * H;
        for (const b of PRACTICE_BTNS) {
          if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) return b.boss;
        }
        return null;
      }

      function practiceDigit(code) {
        if (code === 'Digit1' || code === 'Numpad1') return 1;
        if (code === 'Digit2' || code === 'Numpad2') return 2;
        if (code === 'Digit3' || code === 'Numpad3') return 3;
        return 0;
      }

      function togglePause() {
        if (state.status !== 'playing') return;
        state.paused = !state.paused;
        keys.clear();
        justPressed.clear();
        justReleased.clear();
        clearTouch();
      }

      window.addEventListener('keydown', (e) => {
        audio.unlock();
        if (PREVENT.has(e.code)) e.preventDefault();
        if (e.code === 'KeyM') {
          audio.toggleMute();
          return;
        }
        if ((e.code === 'Escape' || e.code === 'KeyP') && state.status === 'playing') {
          togglePause();
          return;
        }
        if (state.paused) return;
        if (state.status === 'title') {
          const pBoss = practiceDigit(e.code);
          if (pBoss) {
            startPractice(pBoss);
          } else if (e.code === 'Space' || e.code === 'Enter') {
            startGame();
          } else {
            audio.setMusic('menu');
          }
          return;
        }
        if (state.status === 'defeat' || state.status === 'victory') {
          const pBoss = practiceDigit(e.code);
          if (pBoss && state.status === 'defeat') {
            startPractice(pBoss);
            return;
          }
          if (e.code === 'Escape' && state.practice) {
            state = createState(0);
            state.status = 'title';
            audio.setMusic('menu', true);
            return;
          }
          if (e.code === 'KeyR' || e.code === 'Space' || e.code === 'Enter') {
            if (state.practice && state.practiceBoss) {
              startPractice(state.practiceBoss);
            } else {
              state = createState(0);
              state.status = 'title';
              audio.setMusic('menu', true);
            }
          }
          return;
        }
        if (!keys.has(e.code)) justPressed.add(e.code);
        keys.add(e.code);
        if (e.code === 'KeyR') {
          if (state.practice && state.practiceBoss) {
            startPractice(state.practiceBoss);
          } else {
            state = createState(0);
            state.status = 'title';
            audio.setMusic('menu', true);
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        keys.delete(e.code);
        justReleased.add(e.code);
      });

      window.addEventListener('blur', () => {
        keys.clear();
        justPressed.clear();
        justReleased.clear();
        clearTouch();
      });

      canvas.addEventListener('pointerdown', (e) => {
        audio.unlock();
        if (state.status === 'title') {
          const pBoss = hitPracticeButton(e);
          if (pBoss) startPractice(pBoss);
          else startGame();
          return;
        }
        if (state.paused && state.status === 'playing') {
          togglePause();
          return;
        }
        if (state.status === 'defeat' || state.status === 'victory') {
          if (state.status === 'defeat') {
            const pBoss = hitPracticeButton(e);
            if (pBoss) {
              startPractice(pBoss);
              return;
            }
          }
          if (state.practice && state.practiceBoss) {
            startPractice(state.practiceBoss);
          } else {
            state = createState(0);
            state.status = 'title';
            audio.setMusic('menu', true);
          }
          return;
        }
        if (e.pointerType !== 'touch') {
          if (e.button === 0) justPressed.add('MouseLeft');
          else if (e.button === 2) justPressed.add('MouseRight');
        }
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // Multi-touch controls for mobile browsers (continuous horizontal thumb joystick + action buttons)
      const touchPointers = new Map();
      const touchBtns = Array.from(document.querySelectorAll('[data-key]'));
      const fireBtnEl = document.querySelector('[data-fire-btn]');
      const rollBtnEl = document.querySelector('[data-roll-btn]');
      const muteBtnEl = document.querySelector('[data-mute-btn]');
      const stickEl = document.querySelector('[data-stick]');
      const knobEl = document.querySelector('[data-knob]');
      let stickPointerId = null;
      let stickCenterX = 0;
      let stickDir = null;

      function setStickDir(nextDir, dx) {
        if (stickDir && stickDir !== nextDir) {
          keys.delete(stickDir);
          justReleased.add(stickDir);
        }
        if (nextDir && nextDir !== stickDir) {
          if (!keys.has(nextDir)) justPressed.add(nextDir);
          keys.add(nextDir);
        }
        stickDir = nextDir;
        if (stickEl) {
          stickEl.classList.toggle('active', stickPointerId !== null);
          stickEl.classList.toggle('dir-left', nextDir === 'ArrowLeft');
          stickEl.classList.toggle('dir-right', nextDir === 'ArrowRight');
        }
        if (knobEl) {
          const maxShift = stickEl ? Math.max(24, stickEl.clientWidth * 0.28) : 36;
          const shift = stickPointerId !== null ? clamp(dx, -maxShift, maxShift) : 0;
          knobEl.style.transform = `translateX(${shift}px)`;
        }
      }

      if (stickEl) {
        stickEl.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          audio.unlock();
          if (state.status === 'title') {
            startGame();
            return;
          }
          if (state.status === 'defeat' || state.status === 'victory') {
            clearTouch();
            state = createState(0);
            state.status = 'title';
            audio.setMusic('menu', true);
            return;
          }
          const rect = stickEl.getBoundingClientRect();
          stickPointerId = e.pointerId;
          stickCenterX = rect.left + rect.width / 2;
          const dx = e.clientX - stickCenterX;
          const dir = dx < -8 ? 'ArrowLeft' : dx > 8 ? 'ArrowRight' : null;
          setStickDir(dir, dx);
        });
      }

      function syncMobileHudState() {
        const p = state.player;
        if (fireBtnEl) {
          fireBtnEl.classList.toggle('unlocked', !!p.hasFireRelic);
          fireBtnEl.classList.toggle('burning', p.fireTimer > 0);
          fireBtnEl.classList.toggle('cooling', p.hasFireRelic && p.fireTimer <= 0 && p.fireCd > 0);
        }
        if (rollBtnEl) rollBtnEl.classList.toggle('storm', !!p.hasStormRelic);
        if (muteBtnEl) muteBtnEl.classList.toggle('muted', audio.isMuted());
      }

      for (const fsBtn of document.querySelectorAll('[data-fs]')) {
        fsBtn.addEventListener('click', () => {
          audio.unlock();
          const el = document.documentElement;
          const req = el.requestFullscreen || el.webkitRequestFullscreen;
          if (!document.fullscreenElement && req) {
            Promise.resolve(req.call(el)).then(() => {
              if (screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('landscape').catch(() => {});
              }
            }).catch(() => {});
          } else if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        });
      }

      function syncTouchKeys(prevCodes) {
        const nextCodes = new Set();
        const activeBtns = new Set();
        for (const entry of touchPointers.values()) {
          nextCodes.add(entry.code);
          activeBtns.add(entry.btn);
        }
        for (const btn of touchBtns) btn.classList.toggle('active', activeBtns.has(btn));
        for (const c of nextCodes) {
          if (!prevCodes.has(c)) {
            if (!keys.has(c)) justPressed.add(c);
            keys.add(c);
          }
        }
        for (const c of prevCodes) {
          if (!nextCodes.has(c)) {
            keys.delete(c);
            justReleased.add(c);
          }
        }
      }

      function clearTouch() {
        if (stickPointerId !== null || stickDir) {
          stickPointerId = null;
          setStickDir(null, 0);
        }
        if (!touchPointers.size) return;
        const prev = new Set(Array.from(touchPointers.values(), (x) => x.code));
        touchPointers.clear();
        syncTouchKeys(prev);
      }

      for (const btn of touchBtns) {
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          audio.unlock();
          const code = btn.dataset.key;
          if (code === 'KeyM') {
            audio.toggleMute();
            return;
          }
          if (code === 'KeyP') {
            togglePause();
            return;
          }
          if (state.paused) {
            togglePause();
            return;
          }
          if (code === 'KeyR') {
            clearTouch();
            state = createState(0);
            state.status = 'title';
            audio.setMusic('menu', true);
            return;
          }
          if (state.status === 'title') {
            startGame();
            return;
          }
          if (state.status === 'defeat' || state.status === 'victory') {
            clearTouch();
            state = createState(0);
            state.status = 'title';
            audio.setMusic('menu', true);
            return;
          }
          const prev = new Set(Array.from(touchPointers.values(), (x) => x.code));
          touchPointers.set(e.pointerId, { code, btn, isDir: btn.hasAttribute('data-dir') });
          if (navigator.vibrate && !btn.hasAttribute('data-dir')) navigator.vibrate(10);
          syncTouchKeys(prev);
        });
      }

      window.addEventListener('pointermove', (e) => {
        if (e.pointerId === stickPointerId) {
          const dx = e.clientX - stickCenterX;
          const dir = dx < -10 ? 'ArrowLeft' : dx > 10 ? 'ArrowRight' : null;
          setStickDir(dir, dx);
          return;
        }
        const cur = touchPointers.get(e.pointerId);
        if (!cur || !cur.isDir) return;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const target = el && el.closest ? el.closest('[data-dir]') : null;
        if (target && target !== cur.btn) {
          const prev = new Set(Array.from(touchPointers.values(), (x) => x.code));
          touchPointers.set(e.pointerId, { code: target.dataset.key, btn: target, isDir: true });
          syncTouchKeys(prev);
        }
      });

      const releasePointer = (e) => {
        if (e.pointerId === stickPointerId) {
          stickPointerId = null;
          setStickDir(null, 0);
          return;
        }
        if (!touchPointers.has(e.pointerId)) return;
        const prev = new Set(Array.from(touchPointers.values(), (x) => x.code));
        touchPointers.delete(e.pointerId);
        syncTouchKeys(prev);
      };
      window.addEventListener('pointerup', releasePointer);
      window.addEventListener('pointercancel', releasePointer);
      document.addEventListener('visibilitychange', () => { if (document.hidden) clearTouch(); });

      const has = (codes) => codes.some((c) => keys.has(c));
      const pressed = (codes) => codes.some((c) => justPressed.has(c));
      const released = (codes) => codes.some((c) => justReleased.has(c));

      // Standard Web Gamepad API support (Xbox / PlayStation controllers)
      const prevPad = new Map();
      function readGamepad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        let gp = null;
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
        }
        if (!gp) return null;
        const btn = (idx) => !!(gp.buttons[idx] && gp.buttons[idx].pressed);
        const edge = (id, down) => {
          const was = !!prevPad.get(id);
          prevPad.set(id, down);
          return down && !was;
        };
        const rel = (id, down) => {
          const was = !!prevPad.get(id + '_r');
          prevPad.set(id + '_r', down);
          return !down && was;
        };
        const axX = gp.axes[0] || 0;
        const axY = gp.axes[1] || 0;
        const jumpDown = btn(0);
        const startDown = btn(9);
        const startPressed = edge('start', startDown);
        const jumpPressed = edge('jump', jumpDown);
        if (state.status === 'title' && (startPressed || jumpPressed)) {
          startGame();
        } else if (state.status === 'playing' && startPressed) {
          togglePause();
        } else if ((state.status === 'defeat' || state.status === 'victory') && (startPressed || jumpPressed)) {
          state = createState(0);
          state.status = 'title';
          audio.setMusic('menu', true);
        }
        return {
          left: axX < -0.35 || btn(14),
          right: axX > 0.35 || btn(15),
          up: axY < -0.45 || btn(12),
          down: axY > 0.45 || btn(13),
          jumpPressed,
          jumpReleased: rel('jump', jumpDown),
          slashPressed: edge('slash', btn(2)),               // X / Square
          bowPressed: edge('bow', btn(3)),                   // Y / Triangle
          dashPressed: edge('dash', btn(1) || btn(5)),       // B / Circle / RB
          firePressed: edge('fire', btn(4) || btn(7)),       // LB / RT
        };
      }

      let last = performance.now();
      let acc = 0;

      function loop(now) {
        const elapsed = Math.min(0.05, (now - last) / 1000);
        last = now;
        acc += elapsed;

        while (acc >= FIXED_DT) {
          const pad = readGamepad();
          if (!state.paused) {
            const input = {
              left: has(['ArrowLeft']) || !!(pad && pad.left),
              right: has(['ArrowRight']) || !!(pad && pad.right),
              up: has(['ArrowUp']) || !!(pad && pad.up),
              down: has(['ArrowDown']) || !!(pad && pad.down),
              jumpPressed: pressed(['Space']) || !!(pad && pad.jumpPressed),
              jumpReleased: released(['Space']) || !!(pad && pad.jumpReleased),
              slashPressed: pressed(['KeyA', 'MouseLeft']) || !!(pad && pad.slashPressed),
              bowPressed: pressed(['KeyS', 'MouseRight']) || !!(pad && pad.bowPressed),
              dashPressed: pressed(['KeyD']) || !!(pad && pad.dashPressed),
              firePressed: pressed(['KeyE']) || !!(pad && pad.firePressed),
            };
            step(state, input, FIXED_DT, audio);
          }
          justPressed.clear();
          justReleased.clear();
          acc -= FIXED_DT;
        }

        render(ctx, state, audio);
        syncMobileHudState();
        requestAnimationFrame(loop);
      }

      requestAnimationFrame(loop);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createState, createPracticeState, step, ROOM, ROOMS, CFG, FIXED_DT };
  }
})();
