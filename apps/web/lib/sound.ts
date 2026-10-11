'use client';

// Web Audio API Synthesizer for DirectDish Alerts
// 100% self-contained, works offline, no external audio file dependencies

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export const SOUND_STORAGE_KEY = 'directdish_staff_sound_enabled';

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = localStorage.getItem(SOUND_STORAGE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent('directdish_sound_change', { detail: enabled }));
  } catch {}
}

/**
 * Synthesizes a culinary bell chime (e.g. for incoming orders or test chime)
 */
export function playNotificationChime(volume = 0.4): void {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Tone 1: High E6 (1318.5 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1318.5, now);
    gain1.gain.setValueAtTime(volume, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.5);

    // Tone 2: A6 (1760 Hz) slightly delayed
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1760, now + 0.12);
    gain2.gain.setValueAtTime(0, now);
    gain2.gain.setValueAtTime(volume * 0.9, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.8);
  } catch (err) {
    console.debug('Failed to play audio chime:', err);
  }
}

/**
 * soundManager singleton for backward compatibility across kitchen, orders and dashboard
 */
class SoundManager {
  private repeatTimer: NodeJS.Timeout | null = null;

  async unlockAudio(): Promise<boolean> {
    try {
      const ctx = getAudioContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      playNotificationChime(0.1);
      return true;
    } catch {
      return false;
    }
  }

  playKitchenChime(): void {
    playNotificationChime(0.5);
  }

  startRepeatingOrderAlert(): void {
    if (this.repeatTimer) return;
    playNotificationChime(0.45);
    this.repeatTimer = setInterval(() => {
      playNotificationChime(0.45);
    }, 12000); // Repeat chime every 12 seconds if pending orders
  }

  stopRepeatingOrderAlert(): void {
    if (this.repeatTimer) {
      clearInterval(this.repeatTimer);
      this.repeatTimer = null;
    }
  }

  isMuted(): boolean {
    return !isSoundEnabled();
  }

  setMuted(muted: boolean): void {
    setSoundEnabled(!muted);
  }

  toggleMute(): boolean {
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    return !next;
  }
}

export const soundManager = new SoundManager();
