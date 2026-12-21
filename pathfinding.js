/**
 * 4-directional A* grid pathfinding for click/tap-to-walk inside Brick Club.
 * Pure ES module with zero DOM dependencies so it can be unit-tested in Node.
 */

export function isWalkable(grid, col, row) {
  if (!grid || !Array.isArray(grid.blocked)) return false
  if (col < 0 || row < 0 || col >= grid.width || row >= grid.height) return false
  return !grid.blocked[row * grid.width + col]
}

export function findNearestWalkable(grid, goalCol, goalRow, maxRadius = 4) {
  const startC = Math.max(0, Math.min(grid.width - 1, Math.floor(goalCol)))
  const startR = Math.max(0, Math.min(grid.height - 1, Math.floor(goalRow)))
  if (isWalkable(grid, startC, startR)) {
    return { col: startC, row: startR }
  }
  for (let r = 1; r <= maxRadius; r++) {
    let best = null
    let bestScore = Infinity
    // Prefer south (in front of desks/kiosks) over horizontal over north on equal distance
    for (let dy = r; dy >= -r; dy--) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
        const c = startC + dx
        const row = startR + dy
        if (!isWalkable(grid, c, row)) continue
        const dirBias = dy > 0 ? 0 : dy === 0 ? 0.01 : 0.02
        const score = Math.hypot(dx, dy) + dirBias
        if (score < bestScore) {
          bestScore = score
          best = { col: c, row }
        }
      }
    }
    if (best) return best
  }
  return null
}

/**
 * Returns an array of `{ col, row }` steps excluding the start tile.
 * Returns `[]` if already at the destination or if no path exists.
 */
export function findGridPath(grid, startCol, startRow, goalCol, goalRow) {
  const sc = Math.max(0, Math.min(grid.width - 1, Math.floor(startCol)))
  const sr = Math.max(0, Math.min(grid.height - 1, Math.floor(startRow)))
  const target = findNearestWalkable(grid, goalCol, goalRow)
  if (!target) return []
  const gc = target.col
  const gr = target.row
  if (sc === gc && sr === gr) return []

  const key = (c, r) => r * grid.width + c
  const startKey = key(sc, sr)
  const goalKey = key(gc, gr)

  const open = [startKey]
  const inOpen = new Set([startKey])
  const closed = new Set()
  const cameFrom = new Map()
  const gScore = new Map([[startKey, 0]])
  const fScore = new Map([[startKey, Math.abs(gc - sc) + Math.abs(gr - sr)]])

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]

  while (open.length > 0) {
    let bestIdx = 0
    let bestF = fScore.get(open[0]) ?? Infinity
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]) ?? Infinity
      if (f < bestF) {
        bestF = f
        bestIdx = i
      }
    }

    const current = open.splice(bestIdx, 1)[0]
    inOpen.delete(current)

    if (current === goalKey) {
      const path = []
      let node = current
      while (node !== startKey) {
        const col = node % grid.width
        const row = Math.floor(node / grid.width)
        path.push({ col, row })
        node = cameFrom.get(node)
      }
      path.reverse()
      return path
    }

    closed.add(current)
    const cx = current % grid.width
    const cy = Math.floor(current / grid.width)
    const curG = gScore.get(current) ?? Infinity

    for (const [dx, dy] of dirs) {
      const nx = cx + dx
      const ny = cy + dy
      if (!isWalkable(grid, nx, ny)) continue
      const nk = key(nx, ny)
      if (closed.has(nk)) continue

      const tentativeG = curG + 1
      if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, current)
        gScore.set(nk, tentativeG)
        fScore.set(nk, tentativeG + Math.abs(gc - nx) + Math.abs(gr - ny))
        if (!inOpen.has(nk)) {
          open.push(nk)
          inOpen.add(nk)
        }
      }
    }
  }

  return []
}
