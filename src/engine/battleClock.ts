// Simulation frames and combat ticks share one clock, independent of display Hz.
export const FRAME_MS = 1000 / 60;
export const TICK_MS = 310;

export class BattleClock {
  frame = 0;
  private remainder = 0;

  advance(deltaMs: number, speed: number, paused: boolean, singleStep = false) {
    if (paused) return singleStep ? 1 : 0;
    // A background tab should not fast-forward an entire fight on return.
    this.remainder += Math.max(0, Math.min(deltaMs, 100)) * speed;
    const frames = Math.floor(this.remainder / FRAME_MS + 1e-8);
    this.remainder -= frames * FRAME_MS;
    return frames;
  }

  step() {
    const previous = Math.floor(this.frame * FRAME_MS / TICK_MS);
    this.frame++;
    return Math.floor(this.frame * FRAME_MS / TICK_MS) !== previous;
  }
}

// Anticipate, close the gap, hold through contact, then recover.
export function dashOffset(age: number) {
  if (age < 0 || age >= 18) return 0;
  if (age < 3) return -12 * age / 3;
  if (age < 7) return -12 + 342 * ((age - 3) / 4) ** 2;
  if (age < 10) return 330;
  const t = (age - 10) / 8;
  return 330 * (1 - t * t * (3 - 2 * t));
}

export function isMeleeEffect(vfx?: string) {
  return vfx === 'slash' || vfx === 'taijutsu' || vfx === 'scalpel' || vfx === 'ambush'
    || vfx === 'boltThrust' || vfx === 'ice' || vfx === 'sealPalm';
}

export function isProjectileEffect(vfx?: string) {
  return vfx === 'flashStrike' || vfx === 'fire' || vfx === 'wind' || vfx === 'thrownBomb'
    || vfx === 'soulBind' || vfx === 'poisonDart';
}

// Preserve engine event order when one turn includes reactions or a relay.
// All cues must finish before the next tick (at least 18 frames away).
export function contactFrames(events: readonly { type: string; vfx?: string; interceptedFrom?: string }[]) {
  let frame = 0;
  return events.map(({ type, vfx, interceptedFrom }) => {
    // Both opening strikes fit before the next tick, including zero-loss casts.
    if (vfx === 'flashStrike') frame = Math.min(16, frame + 6);
    else if (type === 'damage' || type === 'dodge' || interceptedFrom) {
      const projectile = isProjectileEffect(vfx);
      const travel = isMeleeEffect(vfx) ? 7
        : projectile ? 13 : 0;
      // Counters and follow-ups need a visible flight after the triggering hit.
      // Leave frame 17 for a possible relay, even after a long-range opener.
      // Give the pet a separate impact when there is room. Its chakra
      // change and KO inherit this frame, even in a crowded combo.
      const gap = vfx === 'pet' && type === 'damage' ? 6
        : projectile || vfx === 'thunderfall' ? 3 : 0;
      const earliest = Math.min(16, frame + gap);
      frame = Math.max(frame, travel, earliest);
    }
    if (type === 'relay') frame = 17;
    return frame;
  });
}

// Relative to contact. Duck out of reach, hold briefly, then ease back.
export function dodgeOffset(age: number) {
  if (age <= -5 || age >= 9) return 0;
  const t = age < 0 ? (age + 5) / 5 : age <= 2 ? 1 : (9 - age) / 7;
  return 66 * t * t * (3 - 2 * t);
}
