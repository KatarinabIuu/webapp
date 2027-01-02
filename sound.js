// Each ground contact layers a short surface sound over the monster's low thud.
// Columns: existing effect, source offset (s), playback rate, output length (s), gain.
const stepLayers = {
  ceramic:    [['tile',0,1,.457,.72]],
  collapse:   [['fall',0,1,1.055,.67]],
  brace:      [['nttWalking',2.09,1.18,.29,.47],['walking',.127,.84,.21,.56],['grit',0,1.34,.135,.27]],
  unbrace:    [['walking',.67,.73,.27,.71],['pageFlip',.638,.68,.28,.46],['grit',.065,.84,.32,.22]],
  slam:       [['nttWalking',2.07,.81,.46,.68],['door',.065,.73,.32,.43]],
  rake:       [['pageFlip',.52,1.45,.22,.51],['walking',.12,1.75,.12,.24]],
  strain:     [['door',.16,.52,.54,.44],['pageFlip',.58,.45,.37,.35]],
  drop:       [['door',.046,1.45,.29,.51],['nttWalking',.12,1.65,.21,.31]],
  latch:      [['door',.025,1.12,.33,.38],['pageFlip',.64,.59,.22,.28]],
  shuffle:    [['pageFlip',.61,.78,.30,.38],['walking',.12,.65,.19,.24]],
  wrench:     [['door',.06,.72,.48,.54],['nttWalking',2.08,1.55,.31,.39]],
  gulp:       [['nttWalking',.22,.56,.61,.52],['pageFlip',.54,.45,.45,.42]],
  walkLeft: [['walking',.134,1,.178,.39]],
  walkRight: [['walking',.682,1,.182,.40]],
  basement:   [['pageFlip', .662, .54, .280, .54], ['nttWalking', 2.105, 1.65, .215, .40]],
  library:    [['walking',  .134, 1.1, .140, .90], ['nttWalking',  .114, 2.65, .138, .26]],
  restaurant: [['pageFlip', .665, .93, .158, .57], ['nttWalking', 3.105, 2.20, .172, .38]],
  exit:       [['walking',  .682, .72, .225, .95], ['nttWalking',  .114, 1.86, .235, .53]]
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.muted = false;
    this.bgmNodes = [];
    this.effects = new Set();
    this.screams = {};
    this.stepBuffers = {};
    this.finalSounds = {};
    this.finalTrack = null;
    this.stepSources = new Set();
    this.relayUntil = 0;
    this.activeJumpscareAudio = null;
    this.activeSadAudio = null;
    this.sadTimer = null;

    this.sfxPaths = {
      fall: './effects/collapse.mp3',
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

    if(typeof CreatureAudio!=='undefined' && typeof fieldClips!=='undefined') {
      this.creature=new CreatureAudio(this.ctx,this.masterGain);
      this.creature.prime();
    }

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.setValueAtTime(0.039, this.ctx.currentTime);
    this.bgmGain.connect(this.masterGain);
  }

  startBGM() {
    for (const key of ['b_scream', 'library_scream', 'restaurant_scream', 'exit_scream']) {
      this.screams[key] ??= new Audio(this.sfxPaths[key]);
    }
    this.init();
    this.primeFootsteps();
    this.primeFinals();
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
    // Only the roaming creature gives chase cues in exploration mode.
  }

  // A short heel scrape. Leave the direction-bearing transient in Web
  // Audio even when local files must play through unpanned media elements.
  makeScuff() {
    const rate=this.ctx.sampleRate;
    const buffer=this.ctx.createBuffer(1,Math.ceil(rate*.36),rate);
    const data=buffer.getChannelData(0);
    let seed=8401,rough=0,low=0;
    const midCut=1-Math.exp(-2*Math.PI*1010/rate);
    const lowCut=1-Math.exp(-2*Math.PI*241/rate);
    for(let i=0;i<data.length;i++) {
      const t=i/rate;
      seed=Math.imul(seed,16807)>>>0;
      rough+=midCut*(seed/2147483648-1-rough);
      low+=lowCut*(rough-low);
      const heel=Math.exp(-t*43);
      const drag=Math.sin(Math.PI*t/.36)**2*(.72+.28*Math.cos(87*t));
      data[i]=Math.tanh(low*5.9*heel+(rough-low)*(.95*heel+1.15*drag));
    }
    return buffer;
  }

  // Several short, damped cracks and a few lighter chips landing. The
  // existing final track supplies the heavy impact. Roll off the highs.
  makeTileCrack() {
    const rate=this.ctx.sampleRate;
    const buffer=this.ctx.createBuffer(1,Math.ceil(rate*.46),rate);
    const data=buffer.getChannelData(0);
    let seed=83629;
    const noise=()=>((seed=Math.imul(16807,seed)>>>0)/2147483648-1);
    const cutoff=1-Math.exp(-2*Math.PI*2820/rate);
    for(const [delay,amp] of [[.006,1],[.017,.71],[.039,.48],[.065,.47],[.105,.24],
      [.149,.21],[.223,.26],[.274,.17],[.346,.15],[.37,.08]]) {
      const start=Math.floor(delay*rate);
      let band=0,bass=0;
      const click=(800+510*noise())*Math.PI*2;
      for(let i=start;i<Math.min(data.length,start+rate*.087);i++){
        const t=(i-start)/rate;
        band+=cutoff*(noise()-band);bass+=.12*(band-bass);
        const edge=Math.min(1,t*2000)*Math.exp(-t*71)*amp;
        data[i]+=edge*((band-bass)*1.56+.35*Math.sin(click*t)+.13*Math.sin(click*1.71*t));
      }
    }
    for(let i=0;i<data.length;i++)data[i]=.83*Math.tanh(data[i]*1.4);
    return buffer;
  }

  primeFootsteps() {
    // Opening index.html directly blocks fetch for local files. Use media elements there.
    if (this.stepsPrimed) return;
    this.stepsPrimed = true;
    this.localSteps = !this.ctx || (location.protocol === 'file:' && !this.sfxPaths.walking.startsWith('data:'));
    const names = new Set(Object.values(stepLayers).flat().map(([key]) => key));
    for (const key of names) {
      if(key==='grit'||key==='tile') {
        if(this.ctx)this.stepBuffers[key]=key==='tile'?this.makeTileCrack():this.makeScuff();
        continue;
      }
      const path = this.sfxPaths[key];
      if (this.localSteps) {
        // Keep two decoded players per surface so adjacent strikes can overlap.
        this.stepBuffers[key] = [new Audio(path), new Audio(path)];
        continue;
      }
      fetch(path).then(response => {
        if (!response.ok) throw new Error(response.statusText);
        return response.arrayBuffer();
      }).then(data => this.ctx.decodeAudioData(data))
        .then(buffer => { this.stepBuffers[key] = buffer; })
        .catch(() => {}); // A missing layer should not delay any other cue.
    }
  }

  // The creature, cloth and impact recordings are mixed to the same
  // millisecond marks as the four attacks. Each track runs independently
  // of the frame rate. Preload before the chase to avoid a late first hit.
  primeFinals() {
    if(this.finalsPrimed)return;
    this.finalsPrimed=true;
    for(const kind of ['basement','library','restaurant','exit']) {
      const url=this.sfxPaths['final_'+kind]||'./effects/'+kind+'.mp3';
      const sound=this.finalSounds[kind]={url};
      const media=()=>{sound.media=new Audio(url);sound.media.preload='auto';};
      if(!this.ctx || (location.protocol==='file:' && !url.startsWith('data:')))media();
      else fetch(url).then(res=>{
        if(!res.ok)throw Error(res.statusText);
        return res.arrayBuffer();
      }).then(data=>this.ctx.decodeAudioData(data))
        .then(buffer=>{sound.buffer=buffer;}).catch(media);
    }
  }

  playFinal(kind,ms=0) {
    this.stopFinal();
    this.primeFinals();
    const sound=this.finalSounds[kind],offset=Math.max(0,ms*.001);
    if(!sound || document.hidden)return;
    const volume=({basement:.64,library:.54,restaurant:.48,exit:.46})[kind];
    if(sound.buffer && this.ctx.state!=='closed') {
      if(offset>=sound.buffer.duration)return;
      const source=this.ctx.createBufferSource(),gain=this.ctx.createGain(),t=this.ctx.currentTime;
      source.buffer=sound.buffer;
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(volume,t+.009);
      source.connect(gain).connect(this.masterGain);
      source.start(t,offset);
      this.finalTrack={source,gain};
    } else {
      const media=sound.media??=new Audio(sound.url);
      media.currentTime=offset;
      this.play(media,volume);
      this.finalTrack={media};
    }
  }

  stopFinal() {
    if(!this.finalTrack)return;
    const {source,gain,media}=this.finalTrack;
    this.finalTrack=null;
    if(media) {
      media.pause();this.effects.delete(media);
    } else {
      const t=this.ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0,t,.004);
      source.stop(t+.024);
    }
  }

  playPlayerStep(run) {
    this.stepLeft=!this.stepLeft;
    this.playFootstep(this.stepLeft?'walkLeft':'walkRight',this.stepLeft?-.11:.11,run?.9:.54);
  }

  playFootstep(kind, pan = 0, intensity = 1) {
    if (this.muted || document.hidden || !(intensity > 0)) return;
    for (const [key, offset, rate, length, level] of stepLayers[kind] || []) {
      const sample = this.stepBuffers[key];
      if (!sample) continue;
      const volume = level * Math.min(1, intensity);
      if (Array.isArray(sample)) {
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
    if(muted)this.creature?.pause(true);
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
    this.creature?.reset();
    this.stopFinal();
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

  // Drop the electrical hum just before the attack and let it recover in the dark.
  duckAmbience(duck=true) {
    if (!this.bgmGain) return;
    const gain = this.bgmGain.gain, t = this.ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(duck ? .008 : .039, t, duck ? .045 : .18);
  }

  stopBGM() {
    this.creature?.reset();
    this.bgmNodes.forEach(n => {
      try { n.stop(); n.disconnect(); } catch (e) {}
    });
    this.bgmNodes = [];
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
  playWalking() { this.playPlayerStep(false); }
  playPageFlip() { this.playSound('pageFlip', 0.75); }
  playGlassBreak() { this.playSound('glassBreak', 0.25); }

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

  // A pair of soft, low thuds. Trigger each pair from the simulation,
  // so a paused search cannot queue a loop of heartbeats.
  playPulse() {
    const ctx=this.ctx;
    if(this.muted || document.hidden || !ctx || ctx.state==='closed')return;
    for(const [delay,peak] of [[0,.076],[.147,.049]]) {
      const t=ctx.currentTime+delay;
      const osc=ctx.createOscillator(), volume=ctx.createGain();
      osc.frequency.setValueAtTime(103,t);
      osc.frequency.exponentialRampToValueAtTime(44,t+.11);
      volume.gain.setValueAtTime(0,t);
      volume.gain.linearRampToValueAtTime(peak,t+.017);
      volume.gain.exponentialRampToValueAtTime(.0001,t+.16);
      osc.connect(volume).connect(this.masterGain);
      osc.start(t);osc.stop(t+.17);
    }
  }

  // A filtered rush of air, with a shorter, sharper intake at exhaustion.
  playBreath(gasp) {
    const ctx=this.ctx;
    if(this.muted || document.hidden || !ctx || ctx.state==='closed')return;
    const duration=gasp?.43:.65;
    if(!this.airNoise) {
      this.airNoise=ctx.createBuffer(1,Math.ceil(.7*ctx.sampleRate),ctx.sampleRate);
      const data=this.airNoise.getChannelData(0);
      let seed=7193;
      for(let i=0;i<data.length;i++)data[i]=(seed=(Math.imul(seed,16807)>>>0))/2147483648-1;
    }
    const t=ctx.currentTime, air=ctx.createBufferSource();
    air.buffer=this.airNoise;
    const filter=ctx.createBiquadFilter(), level=ctx.createGain();
    filter.type='bandpass';
    filter.Q.value=1.36;
    filter.frequency.setValueAtTime(gasp?560:1040,t);
    filter.frequency.exponentialRampToValueAtTime(gasp?1590:410,t+duration);
    level.gain.setValueAtTime(0,t);
    level.gain.linearRampToValueAtTime(gasp?.19:.108,t+(gasp?.065:.14));
    level.gain.exponentialRampToValueAtTime(.0001,t+duration);
    air.connect(filter).connect(level).connect(this.masterGain);
    this.stepSources.add(air);
    air.onended=()=>this.stepSources.delete(air);
    air.start(t,0,duration);
  }

  playPowerOnSound() {
    if (this.muted || document.hidden) return;
    this.init();
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended' && !ctx.startRendering) ctx.resume().catch(() => {});
    if (ctx.currentTime < this.relayUntil) return;
    if (!this.relayBuffer) {
      // Two short, damped impacts: the lever latches and the relay settles.
      const rate = ctx.sampleRate;
      this.relayBuffer = ctx.createBuffer(1, Math.ceil(rate * .26), rate);
      const samples = this.relayBuffer.getChannelData(0);
      let seed = 417;
      for (const [delay, cutoff, decay, level] of [[0, 1080, .012, 1], [.083, 540, .023, .88]]) {
        const k = 1 - Math.exp(-2 * Math.PI * cutoff / rate);
        const bass = 1 - Math.exp(-2 * Math.PI * 165 / rate);
        let a = 0, b = 0, c = 0, low = 0;
        for (let i = Math.ceil(delay * rate); i < samples.length; i++) {
          const t = i / rate - delay;
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          // Three low-pass stages soften the edges. Remove the low rumble too.
          a += k * (seed / 2147483648 - 1 - a);
          b += k * (a - b);
          c += k * (b - c);
          low += bass * (c - low);
          samples[i] += level * (c - low) * (1 - Math.exp(-t / .002)) * Math.exp(-t / decay);
        }
      }
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      const scale = .045 / Math.max(peak, .001);
      for (let i = 0; i < samples.length; i++) samples[i] *= scale;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.relayBuffer;
    source.connect(this.masterGain);
    this.relayUntil = ctx.currentTime + this.relayBuffer.duration;
    source.start();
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

  playCollapse() {
    // Let the cry fall away before the shoulder hits the floor.
    this.stopJumpscare();
    this.playFootstep('collapse',0,1);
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
