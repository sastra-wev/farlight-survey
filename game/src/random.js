// A small seeded random number generator: the same seed always gives the same star
// system, which is what makes the screenshot scenes repeatable. Mulberry32, written
// here in my own words from the well-known public-domain recipe.

export function createRandom(seed) {
  let state = (seed | 0) >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded random function. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one element of an array from a seeded random function. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
