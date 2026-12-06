/**
 * Plays a pleasant Web Audio notification chime (like a payment soundbox)
 * without requiring any external audio files.
 */
export function playNotificationChime(type: 'SUCCESS' | 'REQUEST' = 'SUCCESS') {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';

    if (type === 'SUCCESS') {
      // Ascending two-tone success chime (C5 -> G5)
      osc1.frequency.setValueAtTime(523.25, now);
      osc1.frequency.setValueAtTime(783.99, now + 0.12);
      osc2.frequency.setValueAtTime(659.25, now);
      osc2.frequency.setValueAtTime(1046.5, now + 0.12);
    } else {
      // Gentle alert ping (E5 -> A5)
      osc1.frequency.setValueAtTime(659.25, now);
      osc1.frequency.setValueAtTime(880, now + 0.1);
      osc2.frequency.setValueAtTime(329.63, now);
      osc2.frequency.setValueAtTime(440, now + 0.1);
    }

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.43);
    osc2.stop(now + 0.43);
  } catch {
    // Ignore if audio context is blocked before user gesture
  }
}
