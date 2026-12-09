import { Easing } from 'react-native';

/**
 * Motion System Tokens & Spring Presets
 * GPU-composited properties only (transform, opacity) for locked 60/120fps.
 */

export const TIMING_TOKENS = {
  instant: 100,
  fast: 180,
  standard: 280,
  slow: 400, // Doherty threshold ceiling
  staggerStep: 38, // 30-50ms per item
  staggerCap: 300, // capped at 300ms total
} as const;

export const EASING_CURVES = {
  // Decelerate: fast start, gentle landing
  entrance: Easing.bezier(0.05, 0.7, 0.1, 1),
  // Accelerate: gentle start, fast departure
  exit: Easing.bezier(0.3, 0, 1, 1),
  // Standard on-screen transition
  standard: Easing.bezier(0.2, 0, 0, 1),
  // Apple HIG curve
  apple: Easing.bezier(0.25, 0.1, 0.25, 1),
} as const;

export interface SpringPreset {
  stiffness: number;
  damping: number;
  mass: number;
}

export const SPRING_PRESETS: Record<'snappy' | 'elastic' | 'gentle' | 'squash' | 'fling', SpringPreset> = {
  // Interruptible tab/pill & micro-interactions
  snappy: { stiffness: 320, damping: 26, mass: 0.9 },
  // Underdamped overshoot for celebratory feedback (Exaggeration)
  elastic: { stiffness: 260, damping: 14, mass: 0.85 },
  // Modals, sheets, and shared transitions
  gentle: { stiffness: 210, damping: 24, mass: 1.0 },
  // Press-down squash & elastic recovery
  squash: { stiffness: 420, damping: 20, mass: 0.75 },
  // Momentum-driven fling settle
  fling: { stiffness: 240, damping: 28, mass: 1.0 },
};

/**
 * Progressive logarithmic resistance for rubber-banding past boundaries
 */
export function rubberBand(offset: number, maxOvershoot = 90): number {
  const sign = offset < 0 ? -1 : 1;
  const abs = Math.abs(offset);
  return sign * maxOvershoot * (1 - Math.exp(-abs / (maxOvershoot * 1.8)));
}
