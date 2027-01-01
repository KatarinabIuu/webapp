class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.muted = false;
    this.bgmNodes = [];
    this.effects = new Set();
    this.screams = {};
    this.activeJumpscareAudio = null;
    this.activeSadAudio = null;
    this.sadTimer = null;
    this.randomScreamInterval = null;

    this.sfxPaths = {
      click: './mouseClick.wav',
      door: './SFX_Player_DoorOpening.wav',
      item: './SFX_Player_ItemPickup.wav',
      skibidi: './뿌직.mp3',
      girlSad: './girl_sad.mp3',
      walking: './walking.m4a',
      nttWalking: './ntt_walking.mp3',
      darkSoulsDeath: './다크소울 죽음.m4a',
      pageFlip: './page-flip-6.wav',
      glassBreak: './쨍그랑.mp3',
      randomScream: './ntt_scream.mp3',
      b_scream: './b_nttscream.mp3',
      restaurant_scream: './restaurant_nttscream.m4a',
      exit_scream: './EXIT_nttscream.mp3',
      library_scream: './library_nttscream.m4a'
    };
  }

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.ctx = new AudioContextClass();

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, this.ctx.currentTime);
    compressor.knee.setValueAtTime(24, this.ctx.currentTime);
    compressor.ratio.setValueAtTime(8, this.ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
    compressor.release.setValueAtTime(0.25, this.ctx.currentTime);
    compressor.connect(this.ctx.destination);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.9;
    this.masterGain.connect(compressor);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    this.bgmGain.connect(this.masterGain);
  }

  startBGM() {
    for (const key of ['b_scream', 'library_scream', 'restaurant_scream', 'exit_scream']) {
      this.screams[key] ??= new Audio(this.sfxPaths[key]);
    }
    this.init();
    if (!this.ctx || this.bgmNodes.length > 0) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(78.0, this.ctx.currentTime);
    osc2.frequency.setValueAtTime(78.06, this.ctx.currentTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, this.ctx.currentTime);

    const filterLfo = this.ctx.createOscillator();
    const filterLfoGain = this.ctx.createGain();
    filterLfo.frequency.setValueAtTime(0.055, this.ctx.currentTime);
    filterLfoGain.gain.setValueAtTime(75, this.ctx.currentTime);
    filterLfo.connect(filterLfoGain);
    filterLfoGain.connect(filter.frequency);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(this.bgmGain);

    osc1.start();
    osc2.start();
    filterLfo.start();

    this.bgmNodes = [osc1, osc2, filterLfo];
    this.startRandomAmbientScreams();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(muted ? 0 : .9, this.ctx.currentTime, .012);
    for (const media of this.effects) media.muted = muted;
  }

  play(media, volume) {
    this.effects.add(media);
    media.onended = media.onerror = () => this.effects.delete(media);
    media.muted = this.muted;
    media.volume = volume;
    media.play().catch(() => this.effects.delete(media));
  }

  stopSad() {
    clearTimeout(this.sadTimer);
    this.activeSadAudio?.pause();
    this.effects.delete(this.activeSadAudio);
    this.activeSadAudio = null;
  }

  resetEffects() {
    this.stopSad();
    this.stopJumpscare();
    for (const effect of this.effects) effect.pause();
    this.effects.clear();
  }

  // Drop the electrical hum just before the attack and let it recover in the dark.
  duckAmbience() {
    if (!this.bgmGain) return;
    const gain = this.bgmGain.gain, t = this.ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(.008, t, .045);
    gain.setTargetAtTime(.18, t + 2.48, .18);
  }

  stopBGM() {
    this.bgmNodes.forEach(n => {
      try { n.stop(); n.disconnect(); } catch (e) {}
    });
    this.bgmNodes = [];
    this.stopRandomAmbientScreams();
  }

  startRandomAmbientScreams() {
    this.stopRandomAmbientScreams();
    this.randomScreamInterval = setInterval(() => {
      if (document.hidden || window.gameState.isGameOver || window.gameState.isGameClear || window.gameState.isJumpscarePlaying) return;
      if (Math.random() < 0.35) {
        this.playSound('randomScream', 0.16);
      }
    }, 14000);
  }

  stopRandomAmbientScreams() {
    if (this.randomScreamInterval) {
      clearInterval(this.randomScreamInterval);
      this.randomScreamInterval = null;
    }
  }

  playSound(name, volume = 0.7) {
    if (this.muted) return;
    const path = this.sfxPaths[name];
    if (!path) return;
    try {
      this.play(new Audio(path), Math.max(0, Math.min(1, volume)));
    } catch (e) {}
  }

  playClick() { this.playSound('click', 0.5); }
  playItemPickup() { this.playSound('item', 0.7); }
  playDoorOpen() { this.playSound('door', 0.75); }
  playWalking() { this.playSound('walking', 0.65); }
  playPageFlip() { this.playSound('pageFlip', 0.75); }
  playGlassBreak() { this.playSound('glassBreak', 0.25); }
  playNttWalking() { this.playSound('nttWalking', 0.6); }

  playGirlSad() {
    if (this.muted) return;
    try {
      this.stopSad();
      const audioEl = new Audio(this.sfxPaths.girlSad);
      this.activeSadAudio = audioEl;
      this.play(audioEl, .18);
      this.sadTimer = setTimeout(() => this.stopSad(), 27000);
    } catch (e) {}
  }

  playPowerOnSound() {
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(60, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, this.ctx.currentTime + 0.35);

      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.18, this.ctx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.45);
    } catch (e) {}
  }

  playSkibidiFlush() {
    if (this.muted) return;
    try {
      const sfx = new Audio(this.sfxPaths.skibidi);
      sfx.volume = 0.85;
      sfx.play().catch(() => {});
    } catch (e) {}
  }

  playEntityJumpscare(roomName) {
    if (this.muted) return;
    this.stopJumpscare();

    let soundKey = 'b_scream';
    if (roomName === 'library' || roomName === 'library_boss') {
      soundKey = 'library_scream';
    } else if (roomName === 'restaurant' || roomName === 'restaurant_toilet' || roomName === 'toilet') {
      soundKey = 'restaurant_scream';
    } else if (roomName === 'EXIT') {
      soundKey = 'exit_scream';
    }

    const path = this.sfxPaths[soundKey];
    if (!path) return;
    try {
      const audioEl = this.screams[soundKey] || new Audio(path);
      this.activeJumpscareAudio = audioEl;
      this.play(audioEl, .78);
    } catch (e) {}
  }

  stopJumpscare() {
    if (this.activeJumpscareAudio) {
      try {
        this.activeJumpscareAudio.pause();
        this.activeJumpscareAudio.currentTime = 0;
      } catch (e) {}
      this.effects.delete(this.activeJumpscareAudio);
      this.activeJumpscareAudio = null;
    }
  }

  playGameOver() {
    if (this.muted) return;
    this.stopBGM();
    if (this.activeSadAudio) {
      try { this.activeSadAudio.pause(); } catch(e) {}
    }
    this.playSound('darkSoulsDeath', 0.45);
  }
}

const audio = new SoundEngine();
window.audio = audio;
