import type { Group } from 'three'
import type { Finish, Point, Sculpt } from '../sculpt.ts'

export const sides = [-1, 1] as const
export const bone = 0xe8ce9e
export const brass = 0xbe935d
export const ink = 0x251c31
export const horizontal = [Math.PI / 2, 0, 0] as const

// Elbow and wrist coordinates are local to the shoulder. Props follow the attack pose.
export function posedArm(s: Sculpt, body: Group, side: number, color: number, shoulder: Point,
  elbow: Point, wrist: Point, radius: number, finish: Finish = 'hide'): Group {
  const arm = s.joint(body, 'arm', shoulder, side)
  s.tube(arm, color, [[0, 0, 0], elbow, wrist], [radius, radius * 0.7, radius * 0.53], finish)
  const hand = s.group(arm, wrist)
  s.ellipsoid(hand, color, [0, 0, 0.025], [radius * 0.83, radius * 0.78, radius * 0.88], undefined, finish)
  return hand
}

export function haft(s: Sculpt, parent: Group, bottom: number, top: number, radius: number, wood = 0x6c4840): void {
  s.tube(parent, wood, [[0, bottom, 0], [0, top, 0]], [radius * 0.82, radius])
  for (const y of [-0.049, 0.061]) {
    s.disc(parent, brass, [0, y, 0], [radius * 1.24, radius * 1.24, 0.036], undefined, 'trim')
  }
}
