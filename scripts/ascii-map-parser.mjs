// Parser for ADOM-like ASCII clubroom maps in `maps/clubrooms.md`.
//
// Reads fenced code blocks of the form:
//   ```ascii room:<roomId>
//   ...
//   ```
// and validates that every room grid is rectangular with non-zero dimensions.

const BLOCK_RE = /```ascii\s+room:([a-z0-9-]+)\r?\n([\s\S]*?)```/g

/**
 * Extract all `room:<id>` ASCII grids from a Markdown document.
 * Returns a Map from roomId -> `{ width, height, rows }`.
 */
export function parseClubroomsMarkdown(markdown) {
  const rooms = new Map()
  for (const match of markdown.matchAll(BLOCK_RE)) {
    const roomId = match[1].trim()
    const rawLines = match[2]
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trimEnd())
      .filter((line) => line.length > 0)

    if (rawLines.length === 0) {
      throw new Error(`ASCII map for room "${roomId}" is empty`)
    }
    const width = rawLines[0].length
    for (let r = 0; r < rawLines.length; r++) {
      if (rawLines[r].length !== width) {
        throw new Error(
          `ASCII map for room "${roomId}" row ${r} has width ${rawLines[r].length}, expected ${width}`,
        )
      }
    }
    if (rooms.has(roomId)) {
      throw new Error(`Duplicate ASCII map block for room "${roomId}"`)
    }
    rooms.set(roomId, {
      roomId,
      width,
      height: rawLines.length,
      rows: rawLines,
    })
  }
  return rooms
}

/**
 * Find all `(x, y)` coordinates where `predicate(ch, x, y)` is true.
 */
export function findGlyphCells(grid, predicate) {
  const cells = []
  for (let y = 0; y < grid.height; y++) {
    const row = grid.rows[y]
    for (let x = 0; x < grid.width; x++) {
      if (predicate(row[x], x, y)) {
        cells.push([x, y])
      }
    }
  }
  return cells
}

/**
 * Group contiguous horizontal or rectangular runs of a specific glyph into
 * bounding boxes `{ x, y, w, h }`. Useful for multi-tile props (`DD`, `BB`, `UU`)
 * and doorway exit strips (`+`).
 */
export function findGlyphBlocks(grid, glyph) {
  const visited = new Set()
  const blocks = []
  const key = (x, y) => `${x},${y}`

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (grid.rows[y][x] !== glyph || visited.has(key(x, y))) continue

      // BFS connected component of matching glyphs (4-connected)
      const queue = [[x, y]]
      visited.add(key(x, y))
      let minX = x
      let maxX = x
      let minY = y
      let maxY = y
      const cells = []

      while (queue.length > 0) {
        const [cx, cy] = queue.shift()
        cells.push([cx, cy])
        if (cx < minX) minX = cx
        if (cx > maxX) maxX = cx
        if (cy < minY) minY = cy
        if (cy > maxY) maxY = cy

        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cx + dx
          const ny = cy + dy
          if (
            nx >= 0 &&
            ny >= 0 &&
            nx < grid.width &&
            ny < grid.height &&
            grid.rows[ny][nx] === glyph &&
            !visited.has(key(nx, ny))
          ) {
            visited.add(key(nx, ny))
            queue.push([nx, ny])
          }
        }
      }

      blocks.push({
        x: minX,
        y: minY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        cells,
      })
    }
  }

  return blocks
}

/**
 * Derive a station's WorkAdventure `floorLayer` interaction box from the
 * bounding box of its digit glyph (`1`..`7`) on the ASCII map:
 * - Standard desk-front stations (`surround: false`): padded 1 tile left/right
 *   and 1 tile south (e.g. `4x2` in front of a desk).
 * - Surround building-table stations (`surround: true`): padded 1 tile on ALL
 *   4 sides around the solid table footprint (`.... / .xx. / ....` -> `4x3`).
 */
export function deriveStationZone(grid, digit, { surround = false } = {}) {
  const cells = findGlyphCells(grid, (ch) => ch === String(digit))
  if (cells.length === 0) {
    throw new Error(`Missing station digit "${digit}" in room "${grid.roomId}"`)
  }
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [x, y] of cells) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const tx = Math.max(1, minX - 1)
  const right = Math.min(grid.width - 2, maxX + 1)
  const ty = Math.max(2, surround ? minY - 1 : minY)
  const bottom = Math.min(grid.height - 2, maxY + 1)
  return {
    tx,
    ty,
    tw: right - tx + 1,
    th: bottom - ty + 1,
    tableMinX: minX,
    tableMaxX: maxX,
    tableMinY: minY,
    tableMaxY: maxY,
    padCells: cells,
  }
}
