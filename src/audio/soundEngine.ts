import type { SimSoundEvent } from '../engine/types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private noteIdx = 0;
  private lastPlayed: Record<string, number> = {};

  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.syncMusicLoop();
    } catch {
      // Ignore Web Audio errors in headless environments
    }
  }

  setPreferences(soundEnabled: boolean, musicEnabled: boolean): void {
    this.soundEnabled = soundEnabled;
    this.musicEnabled = musicEnabled;
    this.syncMusicLoop();
  }

  private syncMusicLoop(): void {
    if (!this.musicEnabled || !this.soundEnabled || !this.ctx) {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }
    if (this.musicTimer !== null) return;

    // Gentle medieval Dorian lute melody
    const melody = [293.66, 349.23, 440.0, 392.0, 329.63, 349.23, 293.66, 261.63];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.soundEnabled || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const freq = melody[this.noteIdx % melody.length];
      this.noteIdx++;
      this.playTone(freq, 0.35, 'triangle', 0.025);
    }, 850);
  }

  private throttle(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayed[key] ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    endFreq?: number
  ): void {
    if (!this.soundEnabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  playUiClick(): void {
    this.unlock();
    if (!this.throttle('ui', 40)) return;
    this.playTone(520, 0.06, 'triangle', 0.06, 380);
  }

  playSelectUnit(isVillager: boolean): void {
    this.unlock();
    if (!this.throttle('select', 90)) return;
    if (isVillager) {
      // Friendly medieval "Ready!" two-note chime
      this.playTone(392, 0.08, 'triangle', 0.07);
      window.setTimeout(() => this.playTone(523.25, 0.1, 'triangle', 0.07), 65);
    } else {
      // Crisp martial brass fifth
      this.playTone(330, 0.09, 'sawtooth', 0.05);
      window.setTimeout(() => this.playTone(493.88, 0.12, 'triangle', 0.06), 60);
    }
  }

  playCommandAck(aggressive = false): void {
    this.unlock();
    if (!this.throttle('cmd', 80)) return;
    if (aggressive) {
      this.playTone(260, 0.12, 'sawtooth', 0.06, 180);
    } else {
      this.playTone(440, 0.07, 'sine', 0.05, 520);
    }
  }

  playSimEvent(ev: SimSoundEvent): void {
    if (!this.soundEnabled || !this.ctx) return;
    switch (ev) {
      case 'chop':
        if (this.throttle('chop', 320)) this.playTone(150, 0.06, 'square', 0.035, 85);
        break;
      case 'mine':
        if (this.throttle('mine', 320)) this.playTone(980, 0.07, 'triangle', 0.04, 620);
        break;
      case 'sword':
        if (this.throttle('sword', 180)) this.playTone(720, 0.06, 'sawtooth', 0.045, 310);
        break;
      case 'arrow':
        if (this.throttle('arrow', 180)) this.playTone(620, 0.08, 'sine', 0.035, 240);
        break;
      case 'siege':
        if (this.throttle('siege', 280)) this.playTone(115, 0.24, 'sawtooth', 0.08, 42);
        break;
      case 'heal':
        if (this.throttle('heal', 400)) {
          this.playTone(587.33, 0.18, 'sine', 0.045, 880);
        }
        break;
      case 'unit_ready':
        if (this.throttle('unit_ready', 250)) {
          this.playTone(440, 0.09, 'triangle', 0.06);
          window.setTimeout(() => this.playTone(587.33, 0.14, 'triangle', 0.06), 80);
        }
        break;
      case 'build_complete':
        if (this.throttle('build_complete', 300)) {
          this.playTone(349.23, 0.1, 'triangle', 0.065);
          window.setTimeout(() => this.playTone(440, 0.1, 'triangle', 0.065), 85);
          window.setTimeout(() => this.playTone(523.25, 0.16, 'triangle', 0.07), 170);
        }
        break;
      case 'age_advance':
        if (this.throttle('age_advance', 1000)) {
          const notes = [293.66, 369.99, 440, 587.33];
          notes.forEach((n, idx) => {
            window.setTimeout(() => this.playTone(n, 0.25, 'sawtooth', 0.065), idx * 120);
          });
        }
        break;
      case 'under_attack':
        if (this.throttle('under_attack', 6000)) {
          this.playTone(220, 0.35, 'sawtooth', 0.08, 196);
          window.setTimeout(() => this.playTone(196, 0.4, 'sawtooth', 0.08, 165), 320);
        }
        break;
      case 'victory':
        [392, 493.88, 587.33, 783.99].forEach((n, idx) => {
          window.setTimeout(() => this.playTone(n, 0.32, 'triangle', 0.08), idx * 140);
        });
        break;
      case 'defeat':
        [329.63, 293.66, 261.63, 196].forEach((n, idx) => {
          window.setTimeout(() => this.playTone(n, 0.32, 'sawtooth', 0.065), idx * 160);
        });
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
