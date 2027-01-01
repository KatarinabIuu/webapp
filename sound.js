// Each ground contact layers a short surface sound over the monster's low thud.
// Columns: existing effect, source offset (s), playback rate, output length (s), gain.
const stepLayers = {
  basement:   [['pageFlip', .662, .54, .280, .54], ['nttWalking', 2.105, 1.65, .215, .40]],
  library:    [['walking',  .134, 1.1, .140, .90], ['nttWalking',  .114, 2.65, .138, .26]],
  restaurant: [['pageFlip', .665, .93, .158, .57], ['nttWalking', 3.105, 2.20, .172, .38]],
  exit:       [['walking',  .682, .72, .225, .95], ['nttWalking',  .114, 1.86, .235, .53]]
};

// Seek past the quiet lead-in before a trap is clicked. Values are in seconds.
const screamStart = { b_scream: .080, library_scream: .072, restaurant_scream: .155, exit_scream: .115 };

// Leave headroom for the strike. Two nearly in-phase hum tones can otherwise
// engage the compressor before the creature even appears.
const humLevel = .033;

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.muted = false;
    this.bgmNodes = [];
    this.effects = new Set();
    this.screams = {};
    this.sampleBuffers = {};
    this.stepSources = new Set();
    this.activeJumpscareAudio = null;
    this.screamSource = null;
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
    this.bgmGain.gain.setValueAtTime(humLevel, this.ctx.currentTime);
    this.bgmGain.connect(this.masterGain);
  }

  startBGM() {
    this.init();
    this.primeSamples();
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

  primeSamples() {
    // Opening index.html directly blocks fetch for local files. Use media elements there.
    if (this.samplesPrimed) return;
    this.samplesPrimed = true;
    this.localAudio = !this.ctx || location.protocol === 'file:';
    const names = new Set(Object.values(stepLayers).flat().map(([key]) => key));
    for (const key of Object.keys(screamStart)) names.add(key);
    for (const key of names) {
      const path = this.sfxPaths[key];
      if (this.localAudio) {
        if (key in screamStart) {
          const media = new Audio(path);
          media.preload = 'auto';
          media.currentTime = screamStart[key];
          this.screams[key] = media;
          continue;
        }
        // Keep two decoded players per surface so adjacent strikes can overlap.
        this.sampleBuffers[key] = [new Audio(path), new Audio(path)];
        continue;
      }
      fetch(path).then(response => {
        if (!response.ok) throw new Error(response.statusText);
        return response.arrayBuffer();
      }).then(data => this.ctx.decodeAudioData(data))
        .then(buffer => { this.sampleBuffers[key] = buffer; })
        .catch(() => {}); // A missing layer should not delay any other cue.
    }
  }

  playFootstep(kind, pan = 0, intensity = 1) {
    if (this.muted || document.hidden || !(intensity > 0)) return;
    for (const [key, offset, rate, length, level] of stepLayers[kind] || []) {
      const sample = this.sampleBuffers[key];
      if (!sample) continue;
      const volume = level * Math.min(1, intensity);
      if (this.localAudio) {
        const media = sample.find(track => !this.effects.has(track));
        if (!media || media.error) continue;
        clearTimeout(media.stepEnd);
        media.preservesPitch = false;
        media.playbackRate = rate;
        media.currentTime = offset;
        this.play(media, volume);
        media.stepEnd = setTimeout(() => {
          media.pause();
          this.effects.delete(media);
        }, length * 1000);
        continue;
      }
      const ctx = this.ctx, t = ctx.currentTime;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = sample;
      source.playbackRate.value = rate;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + .003);
      gain.gain.setValueAtTime(volume, t + length * .55);
      gain.gain.linearRampToValueAtTime(0, t + length);
      source.connect(gain);
      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        gain.connect(panner).connect(this.masterGain);
      } else gain.connect(this.masterGain);
      this.stepSources.add(source);
      source.onended = () => this.stepSources.delete(source);
      source.start(t, offset, length * rate);
    }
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
    for (const effect of this.effects) {
      if (effect.stepEnd) clearTimeout(effect.stepEnd);
      effect.pause();
    }
    this.effects.clear();
    for (const source of this.stepSources) source.stop();
    this.stepSources.clear();
  }

  // Drop the electrical hum on contact and recover under the return to the room.
  duckAmbience(duration) {
    if (!this.bgmGain) return;
    const gain = this.bgmGain.gain, t = this.ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(.002, t, .018);
    gain.setTargetAtTime(humLevel, t + duration/1000 - .26, .115);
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

  playEntityJumpscare(roomName, duration) {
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
    this.screamOffset = screamStart[soundKey];
    this.screamLevel = soundKey === 'restaurant_scream' ? .65 : .78;
    const buffer = this.sampleBuffers[soundKey];
    if (buffer) {
      // Decoded samples start at the transient even on servers without range requests.
      const ctx = this.ctx, t = ctx.currentTime, end = t + duration/1000;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(this.screamLevel,t+.003);
      gain.gain.setValueAtTime(this.screamLevel,end-.13);
      gain.gain.linearRampToValueAtTime(0,end);
      source.connect(gain).connect(this.masterGain);
      source.start(t,this.screamOffset,duration/1000);
      this.screamSource = source;
      return;
    }
    try {
      const audioEl = this.screams[soundKey] || new Audio(path);
      this.activeJumpscareAudio = audioEl;
      if (!this.screams[soundKey]) audioEl.currentTime = this.screamOffset;
      this.play(audioEl, this.screamLevel);
    } catch (e) {}
  }

  fadeJumpscare(remaining) {
    if (this.activeJumpscareAudio && remaining < 130) {
      this.activeJumpscareAudio.volume = this.screamLevel * Math.max(0,remaining/130);
    }
  }

  stopJumpscare() {
    if (this.screamSource) {
      this.screamSource.stop();
      this.screamSource = null;
    }
    if (this.activeJumpscareAudio) {
      try {
        this.activeJumpscareAudio.pause();
        this.activeJumpscareAudio.currentTime = this.screamOffset;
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
