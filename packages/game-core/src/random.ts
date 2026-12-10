export function nextInt(random: number, upper: number): [value: number, random: number] {
  const next = (Math.imul(1664525, random) + 1013904223) >>> 0
  return [Math.floor((next / 0x100000000) * upper), next]
}

export function shopSeed(seed: number): number {
  return (seed ^ 0x27d4eb2d) >>> 0
}

export function battleSeed(seed: number, round: number, left: number, right: number, playerCount: number): number {
  return (seed ^ Math.imul(round, 0x9e3779b1) ^ Math.imul(left * playerCount + right + 1, 0x27d4eb2d)) >>> 0
}
