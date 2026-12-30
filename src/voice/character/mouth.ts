/** Turns the sound that is being played into the shape of a mouth. */

export interface MouthShape {
  /** How far the jaw is down: 0 closed, 1 wide open ("aa"). */
  open: number;
  /** Lips pulled apart, as in "ee" and "s": 0 to 1. */
  wide: number;
  /** Lips pushed forward, as in "oo" and "w": 0 to 1. */
  round: number;
}

export const closedMouth: MouthShape = { open: 0, wide: 0, round: 0 };

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** Average level (0 to 1) of the bins between two frequencies. */
function band(bins: Uint8Array, hzPerBin: number, from: number, to: number): number {
  const first = Math.max(1, Math.round(from / hzPerBin));
  const last = Math.min(bins.length - 1, Math.round(to / hzPerBin));
  let sum = 0;
  for (let i = first; i <= last; i += 1) sum += bins[i] ?? 0;
  return sum / Math.max(1, last - first + 1) / 255;
}

/**
 * Loudness opens the mouth. Where the sound sits decides its shape: a vowel said with the
 * jaw down is strong between 600 and 1100 Hz, "ee" is strong above 1900 Hz, "oo" has almost
 * nothing above 1000 Hz, and "s" and "sh" are hiss above 4500 Hz with the teeth together.
 */
export function mouthFrom(loudness: number, bins: Uint8Array, hzPerBin: number): MouthShape {
  // Under this it is the quiet between two words, not a voice.
  if (loudness < 0.012) return closedMouth;
  const deep = band(bins, hzPerBin, 180, 480);
  const jaw = band(bins, hzPerBin, 600, 1150);
  const front = band(bins, hzPerBin, 1900, 3200);
  const hiss = band(bins, hzPerBin, 4500, 9500);
  const total = deep + jaw + front + 0.0001;
  // The limits below are where ordinary speech lies: half of it on each side of the middle.
  const strength = clamp(Math.pow(loudness / 0.21, 0.66));
  const hissing = clamp((hiss - 0.15) * 5);
  const open = strength * (0.3 + 0.75 * clamp((jaw / total - 0.2) / 0.2)) * (1 - hissing * 0.65);
  const wide = clamp((front / total - 0.235) / 0.11 + hissing * 0.6);
  const round = clamp((deep / total - 0.44) / 0.13) * (1 - wide);
  return { open: clamp(open), wide, round };
}
