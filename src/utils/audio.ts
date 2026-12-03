import { MEDIA } from '../assets';

export type SoundName =
  | 'tick'
  | 'select'
  | 'confirm'
  | 'back'
  | 'impact'
  | 'crash'
  | 'shatter'
  | 'slash'
  | 'whoosh'
  | 'swipe'
  | 'stamp'
  | 'step'
  | 'drone'
  | 'chime'
  | 'pulse'
  | 'bloom'
  | 'notify'
  | 'reveal'
  | 'error';
type SampleName = 'impact' | 'glass' | 'bgm';

const SAMPLES: Record<SampleName, string> = {
  impact: MEDIA.uiSfx,
  glass: MEDIA.glassBreak,
  bgm: MEDIA.bgm,
};

/* Which cues are cut from a file rather than synthesized, and from which file. Everything absent
   here is made from tone() and noise() at play time and asks for zero bytes -- ten of the thirteen
   transition cues, plus every UI tick. Each sampled case in the switch below also has a written
   fallback, so a cue heard before its file lands is not silence, it is the synthesized version.
   e2e item 23 reconciles this map against the switch bodies so neither can drift. */
const CUE_SAMPLE: Partial<Record<SoundName, SampleName>> = {
  impact: 'impact',
  crash: 'impact',
  shatter: 'glass',
};

const IMPACT_OFFSET = 0.86;

class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private volume = 0.45;
  private bgmOn = false;
  private unlocked = false;
  private samples = new Map<SampleName, AudioBuffer>();
  private loading = new Map<SampleName, Promise<AudioBuffer | null>>();
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;

  configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(
        enabled ? volume * 0.3 : 0,
        this.context.currentTime,
        0.03,
      );
    }
  }

  unlock(): void {
    if (this.unlocked) return;
    const context = this.ensureContext();
    if (!context) return;
    this.unlocked = true;
    if (context.state === 'suspended') void context.resume();
    if (this.bgmOn) this.startBgm();
  }

  /** The idle call: build the graph, fetch nothing. The bytes are asked for by warmCue. */
  warm(): void {
    if (!this.enabled) return;
    this.ensureContext();
  }

  /**
   * Ask for the one file a cue is about to need, from the moment we know that cue is coming --
   * the pointer coming to rest on the row whose cover runs it. A cue with no row in CUE_SAMPLE is
   * synthesized and asks for nothing, which is nine of the thirteen hovers. Missing this is not
   * silence: playSample still fires the fetch and the switch plays its written fallback, so the
   * worst a cold cue can cost is one sound's texture, not a dead frame.
   */
  warmCue(name: SoundName): void {
    if (!this.enabled) return;
    const sample = CUE_SAMPLE[name];
    if (!sample) return;
    void this.loadSample(sample);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.context) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = this.enabled ? this.volume * 0.3 : 0;
      this.master.connect(this.context.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.context);
    }
    return this.context;
  }

  private loadSample(name: SampleName): Promise<AudioBuffer | null> {
    const cached = this.samples.get(name);
    if (cached) return Promise.resolve(cached);
    const pending = this.loading.get(name);
    if (pending) return pending;
    const context = this.ensureContext();
    if (!context) return Promise.resolve(null);
    const promise = fetch(SAMPLES[name])
      .then((response) => {
        if (!response.ok) throw new Error(`sample ${name} unavailable`);
        return response.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data))
      .then((buffer) => {
        this.samples.set(name, buffer);
        return buffer;
      })
      .catch(() => null)
      .finally(() => {
        this.loading.delete(name);
      });
    this.loading.set(name, promise);
    return promise;
  }

  private playSample(
    name: SampleName,
    { offset = 0, duration, gain = 1 }: { offset?: number; duration?: number; gain?: number },
  ): boolean {
    const context = this.ensureContext();
    if (!context || !this.master) return false;
    const buffer = this.samples.get(name);
    if (!buffer) {
      void this.loadSample(name);
      return false;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const level = context.createGain();
    level.gain.value = gain;
    source.connect(level);
    level.connect(this.master);
    source.start(context.currentTime, Math.min(offset, Math.max(0, buffer.duration - 0.02)), duration);
    return true;
  }

  private createNoiseBuffer(context: AudioContext): AudioBuffer {
    const length = Math.floor(context.sampleRate * 1.2);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = 0.97 * last + 0.03 * white;
      data[i] = white * 0.55 + last * 1.8;
    }
    return buffer;
  }

  private env(
    context: AudioContext,
    destination: AudioNode,
    attack: number,
    decay: number,
    peak: number,
    start: number,
  ): GainNode {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
    gain.connect(destination);
    return gain;
  }

  private tone(
    frequency: number,
    toFrequency: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    delay = 0,
    attack = 0.006,
  ): void {
    const context = this.ensureContext();
    if (!context || !this.enabled || !this.master) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFrequency), start + duration);
    const gain = this.env(context, this.master, attack, duration, peak, start);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + duration + attack + 0.08);
  }

  /** sweepTo leaves the band where it started when it is 0. */
  private noise(
    duration: number,
    peak: number,
    cutoff: number,
    delay = 0,
    sweepTo = 0,
    attack = 0.008,
  ): void {
    const context = this.ensureContext();
    if (!context || !this.enabled || !this.master || !this.noiseBuffer) return;
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, start);
    if (sweepTo > 0) {
      filter.frequency.exponentialRampToValueAtTime(sweepTo, start + duration);
    }
    filter.Q.value = 0.8;
    const gain = this.env(context, this.master, attack, duration, peak, start);
    source.connect(filter);
    filter.connect(gain);
    source.start(start);
    source.stop(start + duration + attack + 0.05);
  }

  play(name: SoundName): void {
    if (!this.enabled) return;
    if (typeof window === 'undefined') return;
    if (!this.unlocked) {
      this.unlock();
      if (!this.enabled) return;
    }
    const context = this.context;
    if (context && context.state === 'suspended') void context.resume();
    switch (name) {
      case 'tick':
        this.tone(640, 880, 0.045, 'triangle', 0.045);
        break;
      case 'select':
        this.tone(300, 520, 0.075, 'square', 0.04);
        this.noise(0.04, 0.02, 2400);
        break;
      case 'confirm':
        this.tone(220, 330, 0.09, 'sawtooth', 0.045);
        this.tone(440, 660, 0.16, 'triangle', 0.05, 0.06);
        break;
      case 'back':
        this.tone(420, 210, 0.13, 'triangle', 0.04);
        break;
      case 'impact':
        if (!this.playSample('impact', { offset: IMPACT_OFFSET, duration: 1.9, gain: 0.95 })) {
          this.tone(120, 38, 0.28, 'sine', 0.18);
          this.noise(0.36, 0.13, 900);
          this.tone(660, 220, 0.12, 'square', 0.03, 0.02);
        }
        break;
      case 'shatter':
        if (!this.playSample('glass', { duration: 3.2, gain: 0.82 })) {
          this.noise(0.42, 0.14, 2800);
          this.tone(90, 30, 0.26, 'sine', 0.16);
          for (let index = 0; index < 4; index++) {
            this.tone(1200 + index * 340, 700, 0.09, 'square', 0.022, 0.04 + index * 0.035);
          }
        }
        break;
      case 'crash':
        // battle: the same sample as IMPACT but caught later, so the hit lands
        // under a longer tail, with a sub-drop and a struck-metal ring on top
        if (!this.playSample('impact', { offset: IMPACT_OFFSET + 0.3, duration: 1.5, gain: 0.88 })) {
          this.tone(92, 26, 0.44, 'sine', 0.2);
        }
        this.noise(0.5, 0.1, 1500, 0, 320);
        this.tone(1320, 660, 0.52, 'triangle', 0.022, 0.06);
        break;
      case 'slash':
        // redcut: the streak arrives before the edge it is dragging
        this.noise(0.13, 0.11, 5200, 0, 900);
        this.noise(0.1, 0.055, 1400, 0.09, 5200);
        this.tone(210, 70, 0.16, 'square', 0.05, 0.07);
        break;
      case 'whoosh':
        // diagonal: air crossing the whole frame, so the band travels up then falls
        this.noise(0.34, 0.075, 380, 0, 2600);
        this.noise(0.2, 0.05, 2600, 0.17, 420);
        this.tone(150, 92, 0.24, 'sine', 0.05, 0.02);
        break;
      case 'swipe':
        // slide: a shorter, brighter pass that ends on a paper edge
        this.noise(0.19, 0.07, 900, 0, 3400);
        this.noise(0.07, 0.045, 4200, 0.17, 1200);
        break;
      case 'stamp':
        // crowd: a blunt press, then the sheet coming off the ink
        this.tone(140, 62, 0.11, 'square', 0.09);
        this.noise(0.06, 0.055, 1800, 0.08, 6200);
        break;
      case 'step':
        // walk: two taps on concrete, the second one further away
        this.tone(96, 54, 0.09, 'sine', 0.09);
        this.noise(0.05, 0.04, 1500, 0.02, 900);
        this.tone(112, 60, 0.08, 'sine', 0.055, 0.15);
        this.noise(0.04, 0.03, 1900, 0.17, 1100);
        break;
      case 'drone':
        // think: a held breath that sags while it is still sounding
        this.tone(84, 62, 0.7, 'sine', 0.07, 0, 0.22);
        this.tone(126, 96, 0.62, 'triangle', 0.03, 0.05, 0.2);
        break;
      case 'chime':
        // curtain: a struck bell, its third ringing in just behind
        this.tone(880, 872, 0.62, 'sine', 0.05, 0, 0.012);
        this.tone(1108, 1100, 0.5, 'sine', 0.03, 0.02, 0.012);
        this.noise(0.05, 0.025, 6200, 0, 3000);
        break;
      case 'pulse':
        // ripple: the wave is heard widening, not arriving
        this.tone(320, 620, 0.2, 'sine', 0.05, 0, 0.03);
        this.tone(640, 900, 0.3, 'sine', 0.022, 0.05, 0.05);
        break;
      case 'bloom':
        // bleed: a wash that opens slowly and is still closing when the cut lands
        this.noise(0.55, 0.06, 260, 0, 1900, 0.2);
        this.tone(70, 48, 0.6, 'sine', 0.06, 0, 0.2);
        break;
      case 'notify':
        this.tone(784, 784, 0.07, 'sine', 0.055);
        this.tone(1046, 1046, 0.12, 'sine', 0.05, 0.09);
        this.tone(1568, 1568, 0.18, 'sine', 0.022, 0.2);
        break;
      case 'reveal':
        this.tone(180, 360, 0.12, 'triangle', 0.04);
        this.tone(540, 810, 0.2, 'sine', 0.04, 0.05);
        break;
      case 'error':
        this.tone(150, 110, 0.09, 'square', 0.04);
        this.tone(110, 90, 0.12, 'square', 0.04, 0.1);
        break;
    }
  }

  setBgm(on: boolean): void {
    this.bgmOn = on;
    if (!on) {
      this.stopBgm();
      return;
    }
    if (this.unlocked) {
      this.startBgm();
    }
  }

  private startBgm(): void {
    if (this.bgmSource || !this.unlocked) return;
    const context = this.ensureContext();
    if (!context || !this.master) return;
    const buffer = this.samples.get('bgm');
    if (!buffer) {
      void this.loadSample('bgm').then((loaded) => {
        if (loaded && this.bgmOn && this.unlocked && !this.bgmSource) this.startBgm();
      });
      return;
    }
    if (context.state === 'suspended') void context.resume();
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.52, now + 1.4);
    source.connect(gain);
    gain.connect(this.master);
    source.start(now);
    source.onended = () => {
      if (this.bgmSource === source) {
        this.bgmSource = null;
        this.bgmGain = null;
      }
    };
    this.bgmSource = source;
    this.bgmGain = gain;
  }

  private stopBgm(): void {
    if (!this.bgmSource || !this.bgmGain || !this.context) return;
    const source = this.bgmSource;
    const gain = this.bgmGain;
    const now = this.context.currentTime;
    this.bgmSource = null;
    this.bgmGain = null;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.12);
    window.setTimeout(() => {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }, 900);
  }
}

export const audioEngine = new AudioEngine();
