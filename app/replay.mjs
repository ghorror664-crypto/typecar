export const replayKey = "typecar.replay.v1";

export function correctPrefix(value, target) {
  let i = 0;
  while (i < value.length && value[i] === target[i]) i++;
  return i;
}

export function replayPosition(samples, elapsed) {
  let a = 0, b = samples.length;
  while (a < b) {
    const mid = (a + b) >>> 1;
    if (samples[mid][0] <= elapsed) a = mid + 1;
    else b = mid;
  }
  return a ? samples[a - 1][1] : 0;
}

export function readReplay(raw, courseText) {
  try {
    const r = JSON.parse(raw || "null");
    if (!r || ![15,30,60].includes(r.length) || !Number.isSafeInteger(r.seed) || r.seed < 0 ||
        !Number.isFinite(r.duration) || r.duration < 0 || !Number.isInteger(r.accuracy) ||
        r.accuracy < 0 || r.accuracy > 100 || !Array.isArray(r.samples) ||
        !r.samples.length || r.samples.length > 12000) return null;
    const size = courseText(r.length,r.seed).length;
    let last = -1;
    for (const item of r.samples) {
      if (!Array.isArray(item) || item.length !== 2) return null;
      const [t,p] = item;
      if (!Number.isFinite(t) || t < 0 || t < last || t > r.duration ||
          !Number.isInteger(p) || p < 0 || p > size) return null;
      last = t;
    }
    const finish = r.samples.at(-1);
    return finish[1] === size && finish[0] === r.duration ? r : null;
  } catch { return null; }
}
