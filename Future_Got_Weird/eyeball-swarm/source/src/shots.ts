// Shot boundaries and every timed motion, derived from the measured narration (data/timeline.json). The picture, the
// sound cues (tools/export_cues.ts) all read these, so they cannot drift apart.
import {clamp, DUR, FPS, ss, ss5, word} from './lib';

/** hard cuts, on caption changes (frame-exact) */
/** a cut lands on the frame nearest 40 ms before its first word (the picture leads the voice by a hair) */
const cutAt = (w: string) => Math.round((word(w).start - 0.04) * FPS) / FPS;
export const CUT2 = cutAt('but'); // "But watch the bare one": the bare comparison
export const CUT3 = cutAt('so'); // "So the team borrowed a trick": the pitcher plant
export const CUT4 = cutAt('give'); // "Give the corkscrew": the coated comparison
export const SHOTS = {s1: 0, s2: CUT2, s3: CUT3, s4: CUT4};

/** the rotating field: one period (the indicator and every driven helix turn at this rate; the real field turns at
 *  70 Hz, the time-lapse in the study's Fig. 3A at 6 Hz: this is a readable, slowed rate) */
export const PER = 0.6;
export const W0 = (2 * Math.PI) / PER;
const RAMP = 0.22;
/** integral of a smoothstep ramp from t0 over dur: the field's angle (rad / W0) after switching on at t0 */
const rampInt = (t: number, t0: number, dur: number) => {
  if (t <= t0) return 0;
  const x = (t - t0) / dur;
  if (x < 1) return dur * (x * x * x - (x * x * x * x) / 2);
  return dur * 0.5 + (t - t0 - dur);
};
/** the field switches on: shot 2 on "magnetic", shot 4 on "and (the same field)" */
export const FIELD2 = word('magnetic').start;
export const FIELD4 = word('and', 1).start;
/** field angle (rad) for the current shot; 0 before it switches on */
export const fieldAngle = (t: number) => {
  if (t >= CUT2 && t < CUT3) return W0 * rampInt(t, FIELD2, RAMP);
  if (t >= CUT4) return W0 * rampInt(t, FIELD4, RAMP);
  return 0;
};
export const fieldOn = (t: number) => (t >= CUT2 && t < CUT3 ? t >= FIELD2 : t >= CUT4 ? t >= FIELD4 : false);

// ------------------------------------------------------------------ the bare helix (shot 2): it only wobbles
export const PHI0 = 0.55;
/** the two stick-slip jerks on "wobbles": uneven spacing and size (each gets one soft tick in the mix) */
export const TICKS: [number, number][] = [
  [word('wobbles').start + 0.07, 1.0],
  [word('wobbles').start + 0.45, 0.62],
];
const ringf = (t: number, t0: number, f: number, dec: number) => (t < t0 ? 0 : Math.exp(-(t - t0) / dec) * Math.sin(2 * Math.PI * f * (t - t0)));
export const bareState = (t: number) => {
  const psi = fieldAngle(t);
  const env = ss(t, FIELD2, FIELD2 + 0.45);
  // rocking about the long axis: it follows the field part way, then is pulled back (never a full turn)
  let phi = PHI0 + env * (0.78 * Math.sin(psi) + 0.16 * Math.sin(2 * psi + 0.9));
  let jx = env * 0.09 * Math.sin(psi + 1.1);
  let tilt = env * 0.11; // the axis wobbles round a small cone (the study: "a wobbling motion")
  for (const [tk, a] of TICKS) {
    phi -= a * 0.42 * ringf(t, tk, 6.5, 0.09);
    jx -= a * 0.1 * ringf(t, tk, 6.5, 0.07);
    tilt += a * 0.05 * Math.exp(-Math.max(0, t - tk) / 0.12) * (t > tk ? 1 : 0);
  }
  const ax: [number, number, number] = [Math.cos(tilt), Math.sin(tilt) * Math.cos(psi * 0.5 + 0.4), Math.sin(tilt) * Math.sin(psi * 0.5 + 0.4)];
  return {phi, x: jx, ax};
};

// ------------------------------------------------------------------ the coated helix (shots 4-5): it screws forward
/** advance per field turn (u); the helix is locked to the field */
export const ADV = 3.0;
export const T_COMPRESS = word('within').start; // "Within half an hour": the journey compresses
export const VMAX = 58;
export const T_LAND = word('swarm').end + 0.02; // the hero helix touches the retina
const T_FAST = T_COMPRESS + 0.6;
const T_SLOW = T_LAND - 0.55;
/** forward speed (u/s): locked to the field, then the time-lapse, then a soft arrival */
export const heroSpeed = (t: number) => {
  if (t < FIELD4) return 0;
  const base = (ADV / PER) * ss(t, FIELD4, FIELD4 + RAMP);
  const boost = (VMAX - ADV / PER) * ss5(t, T_COMPRESS, T_FAST);
  const stop = 1 - ss5(t, T_SLOW, T_LAND);
  return Math.max(0, (base + boost) * stop);
};
const DT = 1 / 240;
const XT: number[] = [];
(() => {
  let x = 0;
  for (let i = 0; i <= Math.ceil((DUR + 1) / DT); i++) {
    XT.push(x);
    x += heroSpeed(i * DT) * DT;
  }
})();
/** the hero's axial position (centre x) at t */
export const heroX = (t: number) => {
  const u = clamp(t, 0, DUR + 0.9) / DT;
  const i = Math.floor(u);
  return XT[i] + (XT[Math.min(XT.length - 1, i + 1)] - XT[i]) * (u - i);
};
/** spin: locked to the field while it screws through the gel; the visible spin is held at the field rate through the
 *  time-lapse (a faster spin would strobe), and it keeps turning slowly once it rests against the retina */
export const heroPhi = (t: number) => {
  if (t < CUT4) return PHI0;
  const a = fieldAngle(t);
  const rest = ss(t, T_SLOW, T_LAND + 0.3);
  return PHI0 + a - rest * W0 * 0.65 * rampInt(t, T_SLOW, 0.5);
};
export const X_LAND = heroX(T_LAND + 0.5);

/** the coated helix carries its film from the cut (its wet highlight matches the rim's glint); on "a coating like
 *  that" a shimmer runs along the film from head to tip */
export const T_COAT = word('coating').start - 0.05;
export const shimmer = (t: number) => clamp((t - T_COAT) / 0.7, -1, 2);
