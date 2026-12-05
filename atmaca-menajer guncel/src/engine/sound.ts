const MUTE_KEY = 'atmaca_sfx_muted';

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delay = 0,
    endFreq?: number,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (!this.muted) this.click();
    return this.muted;
  }

  click() {
    this.tone(520, 0.055, 'triangle', 0.045, 0, 340);
  }

  coin() {
    this.tone(987.77, 0.09, 'sine', 0.07, 0);
    this.tone(1318.5, 0.18, 'sine', 0.08, 0.065);
  }

  merge() {
    this.tone(440, 0.12, 'triangle', 0.07, 0);
    this.tone(554.37, 0.12, 'triangle', 0.07, 0.07);
    this.tone(659.25, 0.15, 'triangle', 0.08, 0.14);
    this.tone(880, 0.3, 'sine', 0.09, 0.21);
  }

  kick() {
    this.tone(160, 0.12, 'triangle', 0.12, 0, 48);
  }

  goal() {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.14, 'triangle', 0.09, 0.08);
    this.tone(783.99, 0.16, 'triangle', 0.1, 0.16);
    this.tone(1046.5, 0.36, 'sine', 0.11, 0.24);
  }

  save() {
    this.tone(240, 0.15, 'sawtooth', 0.05, 0, 120);
  }

  wishStart() {
    this.tone(280, 0.45, 'sine', 0.06, 0, 740);
    this.tone(420, 0.4, 'triangle', 0.04, 0.12, 980);
  }

  wishReveal(maxRarity: number) {
    if (maxRarity >= 3) {
      this.tone(587.33, 0.16, 'sine', 0.08, 0);
      this.tone(880, 0.18, 'sine', 0.09, 0.09);
      this.tone(1174.66, 0.35, 'triangle', 0.09, 0.18);
    } else if (maxRarity === 2) {
      this.tone(523.25, 0.15, 'sine', 0.07, 0);
      this.tone(783.99, 0.25, 'sine', 0.08, 0.09);
    } else {
      this.tone(440, 0.14, 'sine', 0.06, 0);
      this.tone(587.33, 0.2, 'sine', 0.06, 0.07);
    }
  }
}

export const sfx = new GameAudio();
