type Landscape = 'grassland' | 'desert'

export const terrainGrid = { width: 72, depth: 56, centerZ: -8, spacing: 0.5 } as const
export const riverLevel = -0.38
export const riverHalfWidth = 2.28

const { width, depth, centerZ, spacing } = terrainGrid
const minX = -width / 2
const minZ = centerZ - depth / 2
const columns = width / spacing + 1
const rows = depth / spacing + 1
const cells = columns * rows

export function riverCenter(x: number): number {
  return -8.9 + 1.25 * Math.sin(x * 0.25 + 0.8) + 0.42 * Math.sin(x * 0.62)
}

function smoothstep(value: number, low: number, high: number): number {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

function deckDistance(x: number, z: number): number {
  return Math.hypot(Math.max(Math.abs(x) - 8.6, 0), Math.max(Math.abs(z) - 3.9, 0))
}

function heroDistance(x: number, z: number): number {
  return Math.min(Math.hypot(x + 7.15, z - 5.38), Math.hypot(x - 7.15, z + 5.64))
}

function baseHeight(id: Landscape, x: number, z: number, fromDeck: number, fromHero: number): number {
  // Keep the vertices immediately outside the deck flat for off-grid queries on its rim.
  const relief = smoothstep(fromDeck, spacing, 5.8) * smoothstep(fromHero, 1.12, 2.4)
  if (id === 'desert') {
    const wind = 0.68 * z + 0.23 * x + Math.sin(0.30 * x) * 1.25
    const crest = 0.5 + Math.sin(wind) * 0.5
    const rise = 0.52 + 0.36 * Math.sin(0.29 * z - 0.17 * x)
    return -0.40 + relief * (0.21 * Math.sin(0.46 * x + 0.22 * z) + rise * crest ** 3 * 2.6)
  }

  const hills = 0.25 + 0.35 * Math.sin(z * 0.45 + x * 0.23) + 0.16 * Math.cos(x * 0.91 - z * 0.28)
  const bank = smoothstep(Math.abs(z - riverCenter(x)), 0.46, 1.98)
  return -0.90 + (0.78 + relief * hills) * bank
}

function erodeCreek(height: Float32Array, mobility: Float32Array): Float32Array {
  const rain = new Float32Array(cells)
  const water = new Float32Array(cells)
  const sediment = new Float32Array(cells)
  const waterChange = new Float32Array(cells)
  const sedimentChange = new Float32Array(cells)
  const head = new Float32Array(cells)
  const bedrock = new Float32Array(cells)
  const fillLimit = new Float32Array(cells)
  const settled = new Float32Array(cells)
  const creekCells: number[] = []
  const radius = 3.6

  for (let column = 1; column < columns - 1; column += 1) {
    const x = minX + column * spacing
    const creek = riverCenter(x)
    const firstRow = Math.ceil((creek - radius - minZ) / spacing)
    const lastRow = Math.floor((creek + radius - minZ) / spacing)
    for (let row = firstRow; row <= lastRow; row += 1) {
      const offset = minZ + row * spacing - creek
      const distance = Math.abs(offset)
      const i = row * columns + column
      const runoff = 1 - smoothstep(Math.abs(distance - 2.3), 0.12, 1.3)
      const showers = 0.7 + 0.19 * Math.sin(x * 1.47 + offset * 1.8) + 0.11 * Math.cos(x * 3.1 - offset)
      rain[i] = 0.006 + runoff * showers * 0.058
      water[i] = 0.19 * (1 - smoothstep(distance, 0.40, 1.24))
      const strength = mobility[i] * (1 - smoothstep(distance, 2.45, radius))
      // Keep the outer shoulder above the water plane and limit shoaling in the deep bed.
      const cut = (0.096 + showers * 0.09) * strength
      const dryCut = Math.min(cut, Math.max(0, height[i] - riverLevel - 0.055))
      bedrock[i] = height[i] - (cut + (dryCut - cut) * smoothstep(distance, 1.34, 1.85))
      fillLimit[i] = height[i] + 0.14 * strength
      creekCells.push(i)
    }
  }

  const neighbors = [-1, 1, -columns, columns]
  const drops = new Float32Array(neighbors.length)
  for (let pass = 0; pass < 20; pass += 1) {
    for (const i of creekCells) {
      water[i] += rain[i]
      head[i] = height[i] + water[i]
    }
    for (const i of creekCells) {
      let totalDrop = 0
      let steepestDrop = 0
      for (let direction = 0; direction < neighbors.length; direction += 1) {
        const next = i + neighbors[direction]
        // A gentle downstream head keeps water moving along the shallow, flat creek bed.
        const grade = direction < 2 ? neighbors[direction] * 0.006 : 0
        const drop = rain[next] > 0 ? Math.max(0, head[i] - head[next] + grade) : 0
        drops[direction] = drop
        totalDrop += drop
        steepestDrop = Math.max(steepestDrop, drop)
      }

      const discharge = Math.min(water[i] * 0.60, totalDrop * 0.27)
      // Faster water scours the bed. Slowing water drops part of its suspended load.
      const capacity = discharge * steepestDrop / spacing * 4.1
      const exchange = (capacity - sediment[i]) * 0.34
      const eroded = Math.max(height[i] - fillLimit[i], Math.min(height[i] - bedrock[i], exchange))
      height[i] -= eroded
      sediment[i] += eroded
      settled[i] = Math.max(0, settled[i] - eroded)

      if (discharge === 0) continue
      const waterPerDrop = discharge / totalDrop
      const sedimentPerDrop = sediment[i] * waterPerDrop / water[i]
      waterChange[i] -= discharge
      sedimentChange[i] -= sedimentPerDrop * totalDrop
      for (let direction = 0; direction < neighbors.length; direction += 1) {
        const next = i + neighbors[direction]
        waterChange[next] += drops[direction] * waterPerDrop
        sedimentChange[next] += drops[direction] * sedimentPerDrop
      }
    }
    for (const i of creekCells) {
      water[i] = (water[i] + waterChange[i]) * 0.84
      sediment[i] = Math.max(0, sediment[i] + sedimentChange[i])
      waterChange[i] = 0
      sedimentChange[i] = 0
    }
  }

  // Settle the remaining load and retain the silt that still coats scoured cells.
  for (const i of creekCells) {
    const deposit = Math.max(0, Math.min(fillLimit[i] - height[i], sediment[i]))
    height[i] += deposit
    settled[i] += deposit
  }
  return settled
}

function erodeDunes(height: Float32Array, mobility: Float32Array): void {
  const neighbors = [1, columns, columns + 1, columns - 1]
  const repose = 0.56 * spacing
  const talus = [repose, repose, repose * Math.SQRT2, repose * Math.SQRT2]
  const change = new Float32Array(cells)

  for (let pass = 0; pass < 8; pass += 1) {
    for (let i = columns + 1; i < cells - columns; i += 1) {
      if (mobility[i] === 0) continue
      // Each pair exchanges loose sand when its slope exceeds the angle of repose.
      for (let direction = 0; direction < neighbors.length; direction += 1) {
        const next = i + neighbors[direction]
        const difference = height[i] - height[next]
        const excess = Math.abs(difference) - talus[direction]
        if (excess <= 0) continue
        const transfer = Math.sign(difference) * Math.min(mobility[i], mobility[next]) * Math.min(0.041, excess * 0.16)
        change[i] -= transfer
        change[next] += transfer
      }

      // Wind lifts more sand on exposed slopes. Each hop lands downwind, where it can be picked up again.
      const windward = (height[i] - height[i - 1]) * 0.30 + (height[i] - height[i - columns]) * 0.70
      const pickup = 0.007 + 0.041 * smoothstep(windward / spacing, 0.015, 0.47)
      const alongX = pickup * 0.30 * Math.min(mobility[i], mobility[i + 1])
      const alongZ = pickup * 0.70 * Math.min(mobility[i], mobility[i + columns])
      change[i] -= alongX + alongZ
      change[i + 1] += alongX
      change[i + columns] += alongZ
    }
    for (let i = 0; i < cells; i += 1) height[i] += change[i]
    change.fill(0)
  }
}

export function bakeArenaErosion(id: Landscape) {
  const height = new Float32Array(cells)
  const mobility = new Float32Array(cells)
  for (let row = 0; row < rows; row += 1) {
    const z = minZ + row * spacing
    for (let column = 0; column < columns; column += 1) {
      const x = minX + column * spacing
      const i = row * columns + column
      const fromDeck = deckDistance(x, z)
      const fromHero = heroDistance(x, z)
      height[i] = baseHeight(id, x, z, fromDeck, fromHero)
      const border = Math.min(column, columns - 1 - column, row, rows - 1 - row) * spacing
      // Include the neighboring vertices of triangles under the 1.25-unit hero foundations.
      mobility[i] = smoothstep(border, 0, 1.5) * smoothstep(fromDeck, 0.75, 4.2) * smoothstep(fromHero, 2.0, 3.0)
    }
  }
  const elevationChange = height.slice()
  const settledSediment = id === 'grassland' ? erodeCreek(height, mobility) : undefined
  if (id === 'desert') erodeDunes(height, mobility)
  for (let i = 0; i < cells; i += 1) elevationChange[i] = height[i] - elevationChange[i]

  return {
    elevationChange,
    settledSediment,
    heightAt(x: number, z: number): number {
      const gridX = (x - minX) / spacing
      const gridZ = (z - minZ) / spacing
      if (gridX < 0 || gridZ < 0 || gridX > columns - 1 || gridZ > rows - 1) {
        return baseHeight(id, x, z, deckDistance(x, z), heroDistance(x, z))
      }
      const column = Math.min(Math.floor(gridX), columns - 2)
      const row = Math.min(Math.floor(gridZ), rows - 2)
      const dx = gridX - column
      const dz = gridZ - row
      const i = row * columns + column
      // Use the plane mesh's triangle diagonal so off-grid props sit on the rendered surface.
      return dx + dz <= 1
        ? height[i] * (1 - dx - dz) + height[i + 1] * dx + height[i + columns] * dz
        : height[i + columns + 1] * (dx + dz - 1) + height[i + columns] * (1 - dx) + height[i + 1] * (1 - dz)
    },
  }
}
