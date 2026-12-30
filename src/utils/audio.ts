class AquaAudioEngine {
  private ctx: AudioContext | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private enabled = false;
  private activeCry: HTMLAudioElement | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (enabled) {
      this.startAmbient();
    } else {
      this.stopAmbient();
    }
  }

  public startAmbient() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || this.ambientSource) return;

    try {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        output[i] = (b0 + b1 + b2 + white * 0.02) * 0.3;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 300;
      filter.Q.value = 0.8;

      const gain = ctx.createGain();
      gain.gain.value = 0.045;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.ambientSource = source;
      this.ambientGain = gain;
    } catch {
      // ignore
    }
  }

  public stopAmbient() {
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
        this.ambientSource.disconnect();
      } catch {
        // ignore
      }
      this.ambientSource = null;
    }
    if (this.ambientGain) {
      try {
        this.ambientGain.disconnect();
      } catch {
        // ignore
      }
      this.ambientGain = null;
    }
  }

  /**
   * Plays authentic Pokémon cry from PokéAPI cries CDN (latest → legacy fallback → Web Audio bloop).
   */
  public playPokemonCry(dexId?: number) {
    if (!this.enabled) return;
    if (!dexId) {
      this.playBubblePop(1.3);
      return;
    }

    try {
      if (this.activeCry) {
        this.activeCry.pause();
        this.activeCry = null;
      }
      const latestUrl = `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${dexId}.ogg`;
      const legacyUrl = `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/legacy/${dexId}.ogg`;

      const audio = new Audio(latestUrl);
      audio.volume = 0.38;
      this.activeCry = audio;

      audio.play().catch(() => {
        const fallback = new Audio(legacyUrl);
        fallback.volume = 0.35;
        this.activeCry = fallback;
        fallback.play().catch(() => {
          // Safari older versions may not decode OGG — play cute synth chirp instead
          this.playCreatureStartle();
        });
      });
    } catch {
      this.playCreatureStartle();
    }
  }

  public playBubblePop(pitchShift = 1) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const startFreq = (320 + Math.random() * 140) * pitchShift;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 2.1, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playCreatureStartle() {
    if (!this.enabled) return;
    this.playBubblePop(1.0);
    setTimeout(() => this.playBubblePop(1.28), 65);
    setTimeout(() => this.playBubblePop(1.52), 130);
  }

  public playSplash(intensity = 1) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dur = Math.min(0.55, 0.28 + intensity * 0.14);
      const bufferSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + dur);
      filter.Q.value = 1.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(Math.min(0.22, 0.12 * intensity), now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.08);
      oscGain.gain.setValueAtTime(0.09, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {
      // ignore
    }
  }

  public playGlassKnock() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.1);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playGlassCrack(level: 1 | 2 | 3 = 1) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const bursts = level === 3 ? 5 : level === 2 ? 3 : 2;

      // Crisp high-frequency fracture noise bursts
      for (let b = 0; b < bursts; b++) {
        const start = now + b * (0.022 + Math.random() * 0.018);
        const dur = 0.055 + level * 0.025;
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1800 + b * 420;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(Math.min(0.32, 0.14 + level * 0.055), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(start);
      }

      // Sharp crystalline glass ping harmonic
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200 + level * 320, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
      og.gain.setValueAtTime(0.07 + level * 0.02, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(og);
      og.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // ignore
    }
  }

  public playFoodDrop() {
    if (!this.enabled) return;
    this.playBubblePop(1.35);
    setTimeout(() => this.playBubblePop(1.65), 80);
  }

  public playEatFood() {
    if (!this.enabled) return;
    this.playBubblePop(1.85);
  }

  public playFindSuccess() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    });
  }

  public playWaterfallBurst(durationSec = 1.9, boost = 1) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680 * boost, now);
      filter.frequency.linearRampToValueAtTime(980 * boost, now + durationSec * 0.35);
      filter.frequency.exponentialRampToValueAtTime(420, now + durationSec);
      filter.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(Math.min(0.16, 0.095 * boost), now + 0.16);
      gain.gain.setValueAtTime(Math.min(0.15, 0.085 * boost), now + durationSec * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    } catch {
      // ignore
    }
  }

  public playSplashWelcome() {
    if (!this.enabled) return;
    this.playSplash(1.25);
    [0.9, 1.15, 1.4].forEach((p, idx) => {
      setTimeout(() => this.playBubblePop(p), 90 + idx * 80);
    });
  }
}

export const aquaAudio = new AquaAudioEngine();
