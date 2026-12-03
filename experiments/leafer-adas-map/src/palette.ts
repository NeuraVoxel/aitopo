/** nuBoard-ish tokens for the spike only (no demo/ import). */

export const BRAND = {
  navy: '#030A14',
  mediumAsphalt: '#828791',
  lightAsphalt: '#D2DCDC',
  darkAsphalt: '#40444A',
  /** Spike canvas ground (gray; official Map uses black NUPLAN tile). */
  background: '#D2DCDC',
} as const

export const MAP = {
  lane: { fill: '#4D6680', stroke: '#2d3ea7' },
  walkway: { fill: '#7e772e', stroke: '#7e772e' },
  carpark: { fill: '#ff7f00', stroke: '#ff7f00' },
  pudo: { fill: '#AF75A7', stroke: '#AF75A7' },
  intersection: { fill: '#7C8691', stroke: '#2d3ea7' },
  stopLine: { fill: '#FF0101', stroke: '#FF0101' },
  crosswalk: { fill: '#B5B5B5', stroke: '#B5B5B5' },
  roadblock: { fill: '#0000C0', stroke: '#0000C0' },
  baseline: '#CBCBCB',
} as const

export const AGENT = {
  ego: { fill: '#FFFFFF', stroke: '#808080' },
  trafficCone: { fill: '#FF9D4D', stroke: '#FF9D4D' },
  barrier: { fill: '#FFCC4D', stroke: '#FFCC4D' },
  vehicle: { fill: '#84E573', stroke: '#84E573' },
} as const

/** Trajectory ink — ego cyan (matches `ADAS_TRAJECTORY.ego`). */
export const TRAJECTORY = {
  ego: '#00C8C8',
  expert: '#FF7F00',
} as const

export const SIGNAL = {
  green: AGENT.vehicle,
  amber: AGENT.barrier,
  red: MAP.stopLine,
} as const
