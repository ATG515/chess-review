/**
 * The knock of a wooden piece on a wooden board. It is worked out here instead
 * of being a recording, so there is nothing to download and nobody else's
 * rights to mind.
 */

type Knock = "move" | "capture";
/** What the move does to the other king. */
type Attack = "check" | "checkmate";

interface Hit {
  /** Seconds after the start. */
  at: number;
  loudness: number;
  /** 1 is a piece on the board. Higher is smaller and harder. */
  pitch: number;
}

/** How wood rings: each tone in hertz, how strong it is, and how fast it fades. */
const WOOD = [
  { tone: 190, strength: 0.55, fade: 0.03 },
  { tone: 540, strength: 1, fade: 0.018 },
  { tone: 1290, strength: 0.5, fade: 0.01 },
  { tone: 2450, strength: 0.28, fade: 0.006 },
  { tone: 4100, strength: 0.12, fade: 0.003 },
];
/** The scrape of felt and wood at the very start. */
const CONTACT = { strength: 0.35, fade: 0.0015 };
/** A softened start, so that it doesn't tick. */
const RISE = 0.0006;

const HITS: Record<Knock, Hit[]> = {
  move: [{ at: 0, loudness: 1, pitch: 1 }],
  // The two pieces touch, then the taker lands.
  capture: [
    { at: 0, loudness: 0.75, pitch: 1.55 },
    { at: 0.045, loudness: 1, pitch: 0.92 },
  ],
};

/**
 * Check is the same knock with a second, harder one right behind it, like a
 * piece put down to threaten. It rises, where a capture falls.
 */
const STRIKE = { after: 0.08, loudness: 1.15, pitch: 1.3 };

const hitsFor = (kind: Knock, attack?: Attack): Hit[] => {
  const hits = HITS[kind];
  if (attack !== "check") return hits;
  const { after, ...strike } = STRIKE;
  return [...hits, { ...strike, at: hits[hits.length - 1].at + after }];
};

/** A small chime over the knock. */
interface Note {
  at: number;
  loudness: number;
  /** In hertz. */
  tone: number;
  fade: number;
}

/** Softer than the knock's own start, so that it rings and doesn't hit. */
const CHIME_RISE = 0.004;
/** Three notes down to a low one that rings on: the game is over. */
const CHECKMATE: Note[] = [
  { at: 0.04, loudness: 0.5, tone: 784, fade: 0.12 },
  { at: 0.17, loudness: 0.5, tone: 587, fade: 0.14 },
  { at: 0.32, loudness: 0.7, tone: 392, fade: 0.28 },
  { at: 0.32, loudness: 0.35, tone: 196, fade: 0.32 },
];
const LENGTH = { quiet: 0.22, check: 0.34, checkmate: 2 };
const PEAK = 0.8;

/** The sound as numbers from -1 to 1, `rate` of them a second. */
export function knock(
  kind: Knock,
  rate: number,
  attack?: Attack
): Float32Array<ArrayBuffer> {
  const sound = new Float32Array(Math.ceil(LENGTH[attack ?? "quiet"] * rate));
  // The same scrape every time, so that the sound never varies by accident.
  let seed = 7;
  const noise = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  for (const { at, loudness, pitch } of hitsFor(kind, attack)) {
    for (let i = Math.round(at * rate); i < sound.length; i++) {
      const t = i / rate - at;
      let value = CONTACT.strength * noise() * Math.exp(-t / CONTACT.fade);
      for (const { tone, strength, fade } of WOOD) {
        value +=
          strength *
          Math.sin(2 * Math.PI * tone * pitch * t) *
          Math.exp((-t * pitch) / fade);
      }
      sound[i] += loudness * value * Math.min(1, Math.max(0, t / RISE));
    }
  }
  for (const { at, loudness, tone, fade } of attack === "checkmate"
    ? CHECKMATE
    : []) {
    for (let i = Math.ceil(at * rate); i < sound.length; i++) {
      const t = i / rate - at;
      const ring =
        Math.sin(2 * Math.PI * tone * t) * Math.exp(-t / fade) +
        // The bar of a chime also rings about four times higher, for a moment.
        0.25 *
          Math.sin(2 * Math.PI * tone * 3.9 * t) *
          Math.exp((-t * 4) / fade);
      sound[i] += loudness * ring * Math.min(1, t / CHIME_RISE);
    }
  }
  const loudest = sound.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  return sound.map((v) => (v / loudest) * PEAK);
}

const VOLUME = 0.5;
let isOn = true;
let context: AudioContext | undefined;
const buffers = new Map<string, AudioBuffer>();

export const setMoveSounds = (on: boolean) => {
  isOn = on;
};

export function playMoveSound(kind: Knock, attack?: Attack) {
  // Browsers stay silent until the first press. Without this check, the sounds
  // from before it would all come at once.
  if (!isOn || navigator.userActivation?.hasBeenActive === false) return;
  try {
    context ??= new AudioContext({ latencyHint: "interactive" });
    if (context.state !== "running") void context.resume().catch(() => {});
    const name = `${kind} ${attack}`;
    let buffer = buffers.get(name);
    if (!buffer) {
      const samples = knock(kind, context.sampleRate, attack);
      buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.copyToChannel(samples, 0);
      buffers.set(name, buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    // No two knocks on a real board are quite the same. Notes stay in tune.
    if (attack !== "checkmate") {
      source.playbackRate.value = 0.97 + Math.random() * 0.06;
    }
    const volume = context.createGain();
    volume.gain.value = VOLUME;
    source.connect(volume).connect(context.destination);
    source.start();
  } catch {
    // A device without sound still has a board.
  }
}

const countPieces = (fen: string) =>
  fen.split(" ")[0].replace(/[^a-z]/gi, "").length;

/** One piece fewer means that something was taken. */
export const soundBetween = (before: string, after: string): Knock =>
  countPieces(before) - countPieces(after) === 1 ? "capture" : "move";
