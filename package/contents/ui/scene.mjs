// The source of this file is scenes/smoky-mountain/scene.js in the claude-plugins
// repository. Copies in other places are made from it unchanged: edit it there.
//
// A pixel-art Smoky Mountains scene on a 534 by 150 grid (32:9), built once as a string.
// A window shows as much of its width as fits: the middle 240 at 16:10, all of it at 32:9.
// The land is built once from one seed; the sky, the light, the sun or moon and the
// season are worked out for a moment. Each picture is still, but one minute's differs
// from the last: clouds and mist drift, the stars turn with the moon, smoke rises,
// fireflies come and go, and snow, leaves or petals fall.
//
// It is one file with nothing to import and no need of a page or of Node, so that any
// host with a JavaScript engine and something that draws SVG can show it. A host calls
// `frame(Date.now())` each minute and shows the `svg` it gets; `create(options)` makes
// a scene with its own seed, hemisphere or way of writing colors.

/** This file's version, the same wherever it has been copied. */
export const VERSION = '0.10.2'

const W = 534
/** The picture's size in its own units: hosts scale it up without smoothing. */
export const WIDTH = W
const H = 150
export const HEIGHT = H

// The middle 240 columns are what a 16:10 window shows, and where the scene's main
// parts are laid out: positions in that stretch are written as OFF plus their place in
// it. Terrain keeps the same roll across the whole width.
const CORE = 240
const OFF = (W - CORE) / 2

// The app's sidebars cover the picture's edges and the chat column covers its middle.
// About a fifth of the way into a 16:10 window from the left is the one strip that
// shows in every layout, so the cabin sits there. Wider windows only give it more room.
const CABIN = OFF + 48

// How far either side of center the sun and moon rise and set: the same strip on the
// left, and its mirror on the right.
const ARC = 80

function rng(seed) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
}

// One filled pixel block as a subpath.
function block(x, y, w, h) {
  return `M${x} ${y}h${w}v${h}h${-w}z`
}

// The same pixels as a path of blocks, written shorter: runs of pixels that overlap
// from one row to the next are joined into one outline, down its right side and back
// up its left, and each outline starts relative to the one before. A path that is not
// all plain blocks comes back as it was.
function pack(d) {
  const rows = new Map()
  let seen = 0
  const blocks = /M(-?\d+) (-?\d+)h(\d+)v(\d+)h-\d+z/g
  for (let m = blocks.exec(d); m; m = blocks.exec(d)) {
    seen += m[0].length
    const x = +m[1]
    const y = +m[2]
    for (let r = y; r < y + +m[4]; r++) {
      let row = rows.get(r)
      if (!row) {
        rows.set(r, (row = new Set()))
      }
      for (let c = x; c < x + +m[3]; c++) {
        row.add(c)
      }
    }
  }
  if (seen !== d.length) {
    return d
  }
  const chains = []
  let open = []
  let prevY = null
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    const xs = [...rows.get(y)].sort((a, b) => a - b)
    const free = prevY === y - 1 ? open : []
    const next = []
    for (let i = 0; i < xs.length; ) {
      let j = i
      while (j + 1 < xs.length && xs[j + 1] === xs[j] + 1) {
        j++
      }
      const run = [xs[i], xs[j] + 1]
      i = j + 1
      const k = free.findIndex(c => c && c.last[0] < run[1] && run[0] < c.last[1])
      let chain
      if (k >= 0) {
        chain = free[k]
        free[k] = null
        chain.runs.push(run)
      } else {
        chain = { y, runs: [run] }
        chains.push(chain)
      }
      chain.last = run
      next.push(chain)
    }
    open = next
    prevY = y
  }
  let out = ''
  let px = 0
  let py = 0
  chains.forEach((c, i) => {
    const runs = c.runs
    const n = runs.length - 1
    const dy = c.y - py
    out += i ? `m${runs[0][0] - px}${dy < 0 ? dy : ' ' + dy}` : `M${runs[0][0]} ${c.y}`
    px = runs[0][0]
    py = c.y
    out += `h${runs[0][1] - runs[0][0]}`
    let v = 0
    for (let k = 1; k <= n; k++) {
      v++
      const dx = runs[k][1] - runs[k - 1][1]
      if (dx) {
        out += `v${v}h${dx}`
        v = 0
      }
    }
    out += `v${v + 1}h${runs[n][0] - runs[n][1]}`
    v = 0
    for (let k = n; k >= 1; k--) {
      v++
      const dx = runs[k - 1][0] - runs[k][0]
      if (dx) {
        out += `v${-v}h${dx}`
        v = 0
      }
    }
    out += 'z'
  })
  return out
}

// How high a ridge's rolling line stands at a column.
function swell(base, amp, phase, x) {
  const t = ((x - OFF) / CORE) * Math.PI * 2
  return (
    base -
    amp * (0.55 * Math.sin(t * 1.3 + phase) + 0.3 * Math.sin(t * 2.9 + phase * 2.1) + 0.15 * Math.sin(t * 6.1 + phase * 3.3))
  )
}

// A rolling ridgeline, stepped every two pixels, filled down to the bottom.
function ridge(base, amp, phase, jag, seed) {
  const rand = rng(seed)
  let d = `M0 ${H}`
  let last = -999
  for (let x = 0; x < W; x += 2) {
    let y = swell(base, amp, phase, x)
    if (jag > 0) {
      y -= rand() * jag
    }
    const yi = Math.round(y)
    if (yi !== last) {
      d += x === 0 ? `V${yi}` : `H${x}V${yi}`
      last = yi
    }
  }
  return `${d}H${W}V${H}Z`
}

// Pixels of a shape as row runs, from an inside test.
function shape(cx, cy, r, inside) {
  let d = ''
  for (let dy = -r; dy <= r; dy++) {
    let start = null
    for (let dx = -r; dx <= r + 1; dx++) {
      const isIn = dx <= r && inside(dx, dy)
      if (isIn && start === null) {
        start = dx
      } else if (!isIn && start !== null) {
        d += block(cx + start, cy + dy, dx - start, 1)
        start = null
      }
    }
  }
  return d
}

function disc(cx, cy, r) {
  const rr = (r + 0.5) * (r + 0.5)
  return shape(cx, cy, r, (dx, dy) => dx * dx + dy * dy <= rr)
}

// The lit part of the moon at a phase from 0 to 1 (0 new, 0.25 first quarter, 0.5 full,
// 0.75 last quarter), as seen from the northern half of the world: lit on the right
// while it grows, on the left while it shrinks. On each pixel row the lit run goes
// from the edge of the shadow to the rim.
function moon(cx, cy, r, phase) {
  const rr = (r + 0.5) * (r + 0.5)
  const turn = Math.cos(2 * Math.PI * phase)
  const growing = phase < 0.5
  return shape(cx, cy, r, (dx, dy) => {
    const inner = rr - dy * dy
    if (dx * dx > inner) {
      return false
    }
    const edge = Math.sqrt(inner) * turn
    return growing ? dx >= edge : dx <= -edge
  })
}

const LUNAR_MONTH_MS = 29.530588853 * 86400000
// A new moon: 6 January 2000, 18:14 UTC.
const NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14)

/** How far through the lunar month a moment is, from 0 (new) through 0.5 (full) to 1. */
export function moonPhase(epochMs) {
  const turns = (epochMs - NEW_MOON_MS) / LUNAR_MONTH_MS
  return turns - Math.floor(turns)
}

function groundY(x) {
  const t = ((x - OFF) / CORE) * Math.PI * 2
  return Math.round(131 + 3 * Math.cos(t) - 1.5 * Math.sin(t * 3 + 1))
}

function ground() {
  let d = `M0 ${H}`
  let last = -999
  for (let x = 0; x < W; x += 2) {
    const y = groundY(x)
    if (y !== last) {
      d += x === 0 ? `V${y}` : `H${x}V${y}`
      last = y
    }
  }
  return `${d}H${W}V${H}Z`
}

// A tiered pine: the sunlit half and the shaded half as two paths, and the snow that
// lies on its tip and along the tops of its boughs in winter.
function pine(x, h) {
  const base = groundY(x) + 1
  // its pixels: [x, y, 1 sunlit or 2 shaded, whether snow lies there in winter]
  const pixels = []
  for (let r = 0; r < h; r++) {
    const hw = (r % 4) + Math.floor(r / 4)
    const y = base - 2 - h + r
    const tips = r % 4 === 1 || r % 4 === 3
    for (let px = x - hw; px <= x + hw; px++) {
      const snowy =
        r === 0 || (tips && (px === x - hw || px === x + hw || (r % 4 === 3 && px === x - hw + 1)))
      pixels.push([px, y, px <= x ? 1 : 2, snowy])
    }
  }
  return { pixels, trunk: block(x, base - 2, 1, 3) }
}

// A broadleaf tree: a trunk that forks into bare, twiggy limbs, and over them a lumpy
// canopy of a few overlapping rounds, in a sunlit and a shaded part. Also the blossom
// scattered on it in spring, and the snow on its limbs and trunk in winter. `flip` mirrors
// the lumps, and `chance` gives the next random number.
function hardwood(x, size, flip, chance) {
  const base = groundY(x) + 1
  const fork = base - size - 3
  const cy = fork - Math.round(size * 0.55)
  const side = flip ? -1 : 1

  // The canopy's rounds: [across, up, radius], as parts of the size. `leaf` says what
  // is at a pixel: 0 nothing, 1 sunlit leaf, 2 shaded leaf.
  const lumps = [
    [0, 0, 1],
    [-0.75 * side, 0.3, 0.62],
    [0.8 * side, 0.15, 0.6],
    [0.25 * side, -0.7, 0.62],
    [-0.45 * side, -0.45, 0.5],
  ]
  const leaf = (px, py) => {
    const dx = px - x
    const dy = py - cy
    for (let n = 0; n < lumps.length; n++) {
      const ex = dx - lumps[n][0] * size
      const ey = (dy - lumps[n][1] * size) * 1.15
      const r = lumps[n][2] * size + 0.4
      if (ex * ex + ey * ey <= r * r) {
        return dx + dy * 0.7 > size * 0.3 ? 2 : 1
      }
    }
    return 0
  }

  // the trunk, which always shows, and the snow that clings to its windward side
  const wood = block(x, fork, 1, base - fork + 1) + block(x - 1, base - 1, 3, 1)
  let snow = ''
  for (let y = fork + 1; y < base - 1; y++) {
    if (y % 3 !== 0) {
      snow += block(x - 1, y, 1, 1)
    }
  }

  // The limbs, which show once the leaves are down: a leader straight up, a main
  // branch to each side, a few twigs off those, some upward and some sideways, and a
  // lower pair of branches off the trunk. Each stops where it would leave the canopy's
  // outline, so the bare tree keeps the shape of the leafy one. A limb that starts
  // `below` the canopy may run outside it until it gets in, and is dropped if it never
  // does, so every tip ends among the leaves.
  const pixels = new Map()
  const grow = (px, py, stepX, stepY, length, below) => {
    const run = []
    let entered = !below
    for (let n = 1; n <= length; n++) {
      const qx = px + Math.round(stepX * n)
      const qy = py + Math.round(stepY * n)
      const within = leaf(qx, qy) && leaf(qx, qy - 1)
      if (within) {
        entered = true
      } else if (entered) {
        break
      }
      run.push([qx, qy])
    }
    if (entered) {
      for (const q of run) {
        pixels.set(q[0] + ',' + q[1], q)
      }
    }
  }
  const reach = size - 1
  const twig = Math.max(2, Math.round(size * 0.45))
  grow(x, fork, 0, -1, size + 2)
  for (const out of [-1, 1]) {
    grow(x, fork, out, -1, reach)
    const low = Math.max(2, Math.round(reach * 0.4))
    const high = Math.max(3, Math.round(reach * 0.75))
    // one twig up and one sideways on each branch, the other way about on the far side
    const upAt = out === side ? low : high
    const outAt = out === side ? high : low
    grow(x + out * upAt, fork - upAt, 0, -1, twig)
    grow(x + out * outAt, fork - outAt, out, -0.25, twig + 1)
  }
  // and one sideways twig off the leader
  const half = Math.round(size * 0.6)
  grow(x, fork - half, -side, -0.34, twig)
  // The lower pair, off the trunk under the canopy: one steep, with a twig sideways,
  // and one shallow on the other side, with a twig upward.
  const steepY = fork + Math.max(2, Math.round(size * 0.45))
  const shallowY = fork + Math.max(3, Math.round(size * 0.3) + 1)
  const along = Math.max(2, Math.round(size * 0.55))
  grow(x, steepY, side, -1, size, true)
  grow(x + side * along, steepY - along, side, -0.25, twig + 1, true)
  grow(x, shallowY, -side, -0.5, size, true)
  grow(x - side * along, shallowY + Math.round(-0.5 * along), 0, -1, twig, true)

  // snow lies along the top of nearly every limb
  let limbs = ''
  const capped = new Set()
  for (const [px, py] of pixels.values()) {
    limbs += block(px, py, 1, 1)
    const above = px + ',' + (py - 1)
    if (!pixels.has(above) && !capped.has(above) && (px * 7 + py * 3) % 6 !== 0) {
      capped.add(above)
      snow += block(px, py - 1, 1, 1)
    }
  }

  const ext = Math.ceil(size * 1.5)
  let lit = ''
  let shade = ''
  let bloom = ''
  for (let dy = -ext; dy <= ext; dy++) {
    let kind = 0
    let start = 0
    for (let dx = -ext; dx <= ext + 1; dx++) {
      const now = dx <= ext ? leaf(x + dx, cy + dy) : 0
      if (now !== kind) {
        if (kind === 1) {
          lit += block(x + start, cy + dy, dx - start, 1)
        } else if (kind === 2) {
          shade += block(x + start, cy + dy, dx - start, 1)
        }
        kind = now
        start = dx
      }
      // a light, uneven scatter of blossom
      if (now && chance() < 0.06) {
        bloom += block(x + dx, cy + dy, 1, 1)
      }
    }
  }
  return { wood, limbs, snow, lit, shade, bloom }
}

function cloud(x, y, s) {
  return (
    block(x + 4 * s, y, 8 * s, 2) +
    block(x + 1 * s, y + 2, 15 * s, 2) +
    block(x, y + 4, 20 * s, 2) +
    block(x + 3 * s, y + 6, 13 * s, 1)
  )
}

// ---- the light: five looks, blended by the clock ----

// Each look: the fill of every class, then cloud opacity, mist opacity, how dark it is
// (1 shows the stars, the fireflies and the lamp in the window), and how much red,
// green and blue light falls on the land, which tints the season's colors.
const KEYS = [
  'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7',
  'r1', 'r2', 'r3', 'r4', 'r5', 'gr', 'g2', 'tl', 'ts', 'tk',
  'cb', 'rf', 'ch', 'dr', 'wn', 'cd', 'mi', 'sm',
]

function colors(list) {
  return list.split(' ').map(c => [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ])
}

function look(list, cloudOpacity, mistOpacity, dark, light) {
  return { rgb: colors(list), nums: [cloudOpacity, mistOpacity, dark, light[0], light[1], light[2]] }
}

const NIGHT = look(
  '070b24 0a1030 0e163c 131d48 1a2554 222e5e 2a3766 ' +
    '2a3462 222b54 192145 121935 0c1328 080e1c 060a15 0d1a2a 070f1b 0a0c12 ' +
    '1d1612 120d0c 251c1a 0c0806 ffc65c 4a5488 9aa6d8 8088a8',
  0.45, 0.13, 1, [0.22, 0.25, 0.42],
)
const TWILIGHT = look(
  '141a40 1d2250 2b2a5e 40336a 5d3f72 855070 b0666a ' +
    '4a4470 383862 292c50 1b2540 131c30 0c1422 090f1a 121f2c 0a141e 0d0e14 ' +
    '2a1f18 1a1210 33272a 110b08 ffc65c 7a6a98 b0a6d0 9088a8',
  0.6, 0.2, 0.6, [0.4, 0.38, 0.55],
)
// The look at 6:00 and at 18:00.
const SUNRISE = look(
  '3d4a8a 6a5a9c a06a9a d8808a f09a70 f8b860 fcd480 ' +
    'b08aa0 8a7090 645a80 3e5258 2c4238 1e3628 182c20 264a34 163022 3a281e ' +
    '68452c 40281e 7a5a4c 2e1e12 ffd080 ffc0a0 ffd8c0 e8d8d0',
  0.85, 0.35, 0.15, [0.85, 0.7, 0.65],
)
const GOLDEN = look(
  '5a9ad8 78b0e0 9cc4e4 c0d4e0 e4dcc8 f6dca8 fcd890 ' +
    'b0bcd0 8ea4bc 6a88a0 4c7860 386040 284a2e 203e26 30603a 1c3c26 483222 ' +
    '7c5634 4c3022 8a6a58 382414 e8e0c8 fff0dc fff4e4 f4ece0',
  0.9, 0.4, 0, [1, 0.96, 0.88],
)
const DAY = look(
  '5fa8dc 77b8e4 93c8ea b0d7ee cde4ee e6ead9 f3e6c4 ' +
    'a9c4d8 86a9c2 5f8aa3 4a7a64 35613f 274c2e 1f3f26 2f6238 1b3d25 4a3323 ' +
    '7a5433 4d3023 8a6a58 3a2616 cfe8f2 ffffff ffffff f4f1ea',
  0.9, 0.4, 0, [1, 1, 1],
)

// Minutes since midnight, and the look reached at that minute.
const TIMELINE = [
  [0, NIGHT], [270, NIGHT], [315, TWILIGHT], [360, SUNRISE], [420, GOLDEN], [480, DAY],
  [960, DAY], [1020, GOLDEN], [1080, SUNRISE], [1125, TWILIGHT], [1170, NIGHT], [1440, NIGHT],
]

const SUNRISE_MIN = 360
const SUNSET_MIN = 1080

// ---- the seasons ----

// A season is a number from 0 to 4: 0 winter, 1 spring, 2 summer, 3 autumn, and a
// fraction is that far through the change to the next one (3.5 is half way from autumn
// to winter). These are the seasons of the northern half of the world.
const WINTER = 0
const SPRING = 1
const SUMMER = 2
const AUTUMN = 3

// Each season starts on the 1st of these months (0 is January)...
const SEASON_STARTS = [[11, WINTER], [2, SPRING], [5, SUMMER], [8, AUTUMN]]
// ...and blends in over two weeks, one week either side of that day.
const BLEND_DAYS = 14

/**
 * The season at a moment by the local calendar, from 0 to 4: see above. In the
 * `'south'` it is the opposite one.
 */
export function seasonAt(epochMs, hemisphere) {
  if (hemisphere === 'south') {
    return (seasonAt(epochMs) + 2) % 4
  }
  const date = new Date(epochMs)
  const year = date.getFullYear()
  for (let y = year - 1; y <= year + 1; y++) {
    for (const [month, season] of SEASON_STARTS) {
      const days = (epochMs - new Date(y, month, 1).getTime()) / 86400000
      if (Math.abs(days) < BLEND_DAYS / 2) {
        return (((season + 3) % 4) + (days + BLEND_DAYS / 2) / BLEND_DAYS) % 4
      }
    }
  }
  const month = date.getMonth()
  return month === 11 || month < 2 ? WINTER : month < 5 ? SPRING : month < 8 ? SUMMER : AUTUMN
}

// The classes a season recolors, by daylight: the two near ridges, the ground and its
// front strip, the two halves of the pines, and the two ridges behind, which only
// autumn changes, through the haze. Summer is the look above.
const SEASON_KEYS = ['r4', 'r5', 'gr', 'g2', 'tl', 'ts', 'r2', 'r3']
const SEASON_AT = SEASON_KEYS.map(k => KEYS.indexOf(k))
const SUMMER_LAND = SEASON_AT.map(i => DAY.rgb[i])
const LANDS = [
  colors('9aa6b0 c4ccd4 e8eef2 cfd8e0 2a5440 183628 86a9c2 5f8aa3'), // winter: snow
  colors('6aa070 5a9a54 4a8a40 3c7434 3a7040 1f4428 86a9c2 5f8aa3'), // spring: fresh green
  SUMMER_LAND,
  colors('b8763a a8502c 6a5a2a 54461f 2f5c36 1b3a24 9c94a6 a8745e'), // autumn: turning leaves
]
// Bare hills, passed through on the way into and out of winter, so that red leaves do
// not fade straight to white, nor snow straight to green.
const BARE = colors('8a8478 7a6e5c 6b6048 554c38 2c5638 1a3826 86a9c2 6f8c9c')
const SNOW_RGB = [232, 238, 242]

// The land colors for a season number, and how strongly each season's own details show.
function seasonLook(season) {
  const v = ((season % 4) + 4) % 4
  const i = Math.floor(v)
  const j = (i + 1) % 4
  const t = v - i
  const weights = [0, 0, 0, 0]
  let from = LANDS[i]
  let to = LANDS[j]
  let u = t
  if (i === AUTUMN || i === WINTER) {
    weights[i] = Math.max(0, 1 - 2 * t)
    weights[j] = Math.max(0, 2 * t - 1)
    if (t < 0.5) {
      to = BARE
      u = t * 2
    } else {
      from = BARE
      u = t * 2 - 1
    }
  } else {
    weights[i] = 1 - t
    weights[j] = t
  }
  const land = from.map((c, k) => [
    c[0] + (to[k][0] - c[0]) * u,
    c[1] + (to[k][1] - c[1]) * u,
    c[2] + (to[k][2] - c[2]) * u,
  ])
  return { land, weights }
}

function hex(n) {
  const v = Math.max(0, Math.min(255, Math.round(n)))
  return (v < 16 ? '0' : '') + v.toString(16)
}

function tone(c) {
  return `#${hex(c[0])}${hex(c[1])}${hex(c[2])}`
}

function mix(a, b, t) {
  return tone([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
}

// ---- what every host shares: the steps, the key for a moment, the words for it ----

/** The moon's phase is drawn in this many steps, about one a day. */
export const PHASE_STEPS = 30
/** Each season is drawn in this many steps, so a two-week change moves about once a day. */
export const SEASON_STEPS = 14

const two = n => ('0' + n).slice(-2)

/**
 * The key of the picture for a moment by the local clock: `HHMM-PP-SS`, the time of
 * day, the moon's phase step and the season's step. Two moments with one key look the
 * same, so a host need only redraw when the key changes.
 */
export function keyAt(epochMs, hemisphere) {
  const now = new Date(epochMs)
  const phaseStep = Math.round(moonPhase(epochMs) * PHASE_STEPS) % PHASE_STEPS
  const seasonStep = Math.round(seasonAt(epochMs, hemisphere) * SEASON_STEPS) % (SEASON_STEPS * 4)
  return `${two(now.getHours())}${two(now.getMinutes())}-${two(phaseStep)}-${two(seasonStep)}`
}

/** When the picture next changes: the start of the next minute. */
export function nextAt(epochMs) {
  return (Math.floor(epochMs / 60000) + 1) * 60000
}

const SEASON_NAMES = ['winter', 'spring', 'summer', 'autumn']

function moonName(phase) {
  if (phase < 0.034 || phase >= 0.966) {
    return 'new moon'
  }
  if (phase < 0.216) {
    return 'waxing crescent moon'
  }
  if (phase < 0.284) {
    return 'first quarter moon'
  }
  if (phase < 0.466) {
    return 'waxing gibbous moon'
  }
  if (phase < 0.534) {
    return 'full moon'
  }
  if (phase < 0.716) {
    return 'waning gibbous moon'
  }
  if (phase < 0.784) {
    return 'last quarter moon'
  }
  return 'waning crescent moon'
}

/** The picture in words, for a screen reader or a caption. */
export function describe(minutes, phase, season) {
  let view
  if (minutes >= 300 && minutes < 450) {
    view = 'at sunrise: pink and orange sky over misty ridges, pines and a small cabin'
  } else if (minutes >= 450 && minutes < 990) {
    view = 'by day: misty blue ridges, pines and a small cabin under the sun'
  } else if (minutes >= 990 && minutes < 1140) {
    view = 'at sunset: pink and orange sky over misty ridges, pines and a small cabin'
  } else {
    view = `at night: dark ridges, pines and a lit cabin under a ${moonName(phase)}`
  }
  return `A pixel-art Tennessee mountain forest ${view}, in ${SEASON_NAMES[Math.round(season) % 4]}`
}

// the step to one side and back that falling things take, one for each step they fall
const SWAY = [0, 1, 0, -1]

// A number from 0 to 1 that is fixed for a scene's seed, a step and a purpose (`salt`):
// the dice for whatever changes from one step to the next.
function dice(seed, step, salt) {
  let h = (step * 73856093) ^ (salt * 19349663) ^ seed
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

// Now and then, for one step, a shooting star: where it starts, or nothing. It keeps
// clear of the moon at `mx`, `my`.
function streak(seed, step, mx, my) {
  if (dice(seed, step, 9001) >= 1 / 180) {
    return null
  }
  const sx = Math.round(20 + dice(seed, step, 9002) * (W - 60))
  const sy = Math.round(6 + dice(seed, step, 9003) * 30)
  return Math.abs(sx - mx) > 20 || Math.abs(sy - my) > 20 ? [sx, sy] : null
}

// the stars twinkle, and the fireflies light, in this many sets, each set as one
const STAR_SETS = 12
const FLY_SETS = 8

/**
 * How a layer from `layers()` is drawn at a moment: `{ x, y, opacity }`, its top left
 * corner in the picture's units, already wrapped into its repeat, and how strongly it
 * shows. Everything that moves or flickers does so on one beat, the step of motion:
 * clouds, mist and snow stay on whole units, snow and leaves take their step to the
 * side and back, stars dim, fireflies light, the smoke climbs and the lamp wavers.
 * Pass `smooth` to slide clouds, mist and snow by fractions instead.
 */
export function place(layer, epochMs, smooth) {
  if (typeof layer.at !== 'number') {
    return { x: layer.x, y: layer.y, opacity: 1 }
  }
  const dt = (epochMs - layer.at) / 1000
  const tick = Math.floor(layer.motion + layer.pace * dt + 1e-6)
  let x = layer.x + layer.vx * dt
  let y = layer.y + layer.vy * dt
  let opacity = 1
  if (!smooth) {
    // a whole unit for each one fully travelled, whichever way it goes
    x = layer.vx < 0 ? Math.ceil(x - 1e-6) : Math.floor(x + 1e-6)
    y = layer.vy < 0 ? Math.ceil(y - 1e-6) : Math.floor(y + 1e-6)
  }
  if (layer.repeatX) {
    x = ((x % layer.width) + layer.width) % layer.width
  }
  if (layer.repeatY) {
    y = ((y % layer.height) + layer.height) % layer.height
  }
  const does = layer.does
  if (does === 'snow') {
    // a step to the side or back with each step it falls
    x += SWAY[(tick + layer.sway) % 4]
    if (!smooth) {
      y = (tick * layer.fall) % layer.height
    }
  } else if (does === 'fall') {
    // a leaf or petal: down from its tree to the ground, then from the top again
    x = layer.x + SWAY[(tick + layer.sway) % 4]
    y = layer.y + ((layer.start + tick) % layer.span)
  } else if (does === 'blink') {
    // a set of stars dimming, or of fireflies lighting: `chance` of `on`, else `off`
    opacity = dice(layer.seed, tick, layer.salt) < layer.chance ? layer.on : layer.off
  } else if (does === 'turn') {
    // one of several pictures shown in turn, as the smoke's are
    opacity = tick % layer.of === layer.turn ? 1 : 0
  } else if (does === 'waver') {
    opacity = layer.glow * (0.8 + 0.4 * dice(layer.seed, tick, layer.salt))
  } else if (does === 'streak') {
    const from = streak(layer.seed, tick, layer.mx, layer.my)
    opacity = from ? 1 : 0
    if (from) {
      x = from[0]
      y = from[1]
    }
  }
  return { x, y, opacity }
}

// ---- one scene: its seed, its land, and the pictures drawn from them ----

/**
 * Makes a scene. `options.seed` fixes where the clouds, stars and the rest fall (a new
 * one is drawn otherwise); `options.hemisphere` of `'south'` turns the seasons half a
 * year about and lights the moon from the other side; `options.styles` of `'inline'`
 * writes each color onto its shape, for renderers that read no style sheet.
 */
export function create(options = {}) {
  const SOUTH = options.hemisphere === 'south'
  const INLINE = options.styles === 'inline'
  // How often the picture changes, and how fast the drifting and falling things go
  // against the clock: 1 is their own pace, a cloud a unit a minute; `'step'` moves them
  // one unit for every change of picture instead.
  const STEP = Math.max(1, Math.round(+options.stepSeconds || 60))
  const SPEED = options.motionSpeed === 'step' ? 60 / STEP : Math.max(0, +options.motionSpeed || 1)
  const PLAIN = STEP === 60 && SPEED === 1
  const SEED =
    typeof options.seed === 'number'
      ? options.seed & 0x7fffffff
      : (Math.floor(Math.random() * 1e9) ^ Date.now()) & 0x7fffffff

  // A number from 0 to 1 that is fixed for a minute and a purpose (`salt`), and differs
  // from load to load: the dice for whatever changes from one minute to the next.
  const pick = (step, salt) => dice(SEED, step, salt)

  // ---- the parts that do not depend on the time, built once ----

  const rand = rng(SEED)

  // sky bands
  const BANDS = [0, 18, 32, 44, 54, 62, 70, H]
  let SKY = ''
  for (let i = 0; i < 7; i++) {
    SKY += `<rect class="k${i + 1}" x="0" y="${BANDS[i]}" width="${W}" height="${BANDS[i + 1] - BANDS[i]}"/>`
  }

  // Stars, three tints. They turn about the middle of the moon's arc, once a day, on
  // paths the same shape as the arc, so each keeps its place beside the moon all night.
  // Kept as a distance and an angle from that middle: a whole disc of them, of which the
  // part above the hills shows at any one time.
  const STAR_TINTS = ['#ffffff', '#dfe6ff', '#fff2c8']
  // one star for about this many square units of sky
  const STAR_EVERY = 320
  // the sky's rows: stars show above this one
  const STAR_FLOOR = 64
  // how bright a twinkling star is drawn for its minute, against 1 for the rest
  const TWINKLE = 0.75
  // how dark it still is when the last star goes out: the darkness of the 6:00 look
  const STARS_OUT = 0.15
  const ARC_TOP = 62
  const ARC_RISE = 44
  // The sun and moon rise from behind the farthest ridge and set behind it. Past either
  // end of the arc a body goes straight down for `SINK_MIN` minutes, by which time it is
  // far enough below the ridge line there that none of it, glow included, still shows.
  const FAR_RIDGE = [62, 10, 0.4]
  const GLOW = 12
  const SINK_MIN = 45
  const sinkAt = column => {
    let low = 0
    for (let x = column - GLOW; x <= column + GLOW; x++) {
      low = Math.max(low, swell(...FAR_RIDGE, x))
    }
    return Math.max(4, Math.ceil(low) + GLOW + 1 - ARC_TOP)
  }
  const SINK = [sinkAt(W / 2 - ARC), sinkAt(W / 2 + ARC)]
  // Where a body is `e` minutes after it reaches the left end of the arc: [x, y, how high
  // on the arc from 0 to 1], or nothing while it is out of sight.
  function place(e) {
    if (e < -SINK_MIN || e > 720 + SINK_MIN) {
      return null
    }
    if (e < 0) {
      return [W / 2 - ARC, Math.round(ARC_TOP + (SINK[0] * -e) / SINK_MIN), 0]
    }
    if (e > 720) {
      return [W / 2 + ARC, Math.round(ARC_TOP + (SINK[1] * (e - 720)) / SINK_MIN), 0]
    }
    const a = (Math.PI * e) / 720
    return [Math.round(W / 2 - ARC * Math.cos(a)), Math.round(ARC_TOP - ARC_RISE * Math.sin(a)), Math.sin(a)]
  }

  // The disc reaches the sky's top corners, the farthest a star in view can be from the
  // middle: half the width across, and the sky's height up, which is further on the disc
  // than it looks as the stars' paths are flattened like the arc. There are as many
  // stars as fill the disc at one for every `STAR_EVERY` square units as drawn.
  const STAR_SQUASH = ARC_RISE / ARC
  const STAR_REACH = Math.ceil(Math.sqrt((W / 2) * (W / 2) + (ARC_TOP / STAR_SQUASH) * (ARC_TOP / STAR_SQUASH))) + 1
  const STAR_COUNT = Math.round((Math.PI * STAR_REACH * STAR_REACH * STAR_SQUASH) / STAR_EVERY)
  // from dice of their own, so that how many there are moves nothing else
  const starRand = rng(SEED ^ 0x5741)
  const STARS = []
  for (let i = 0; i < STAR_COUNT; i++) {
    STARS.push([STAR_REACH * Math.sqrt(starRand()), starRand() * Math.PI * 2])
  }

  // Clouds, scattered afresh on every load along a loop longer than the picture is wide,
  // which slides past as the minutes go and comes round again.
  const CLOUD_LOOP = 720
  let FAR = ''
  let NEAR = ''
  for (let i = 0; i < CLOUD_LOOP / 80; i++) {
    FAR += cloud(Math.floor(i * 80 + rand() * 56), Math.floor(8 + rand() * 24), 1)
  }
  for (let i = 0; i < CLOUD_LOOP / 120; i++) {
    NEAR += cloud(Math.floor(i * 120 + rand() * 70), Math.floor(34 + rand() * 12), rand() < 0.5 ? 2 : 1)
  }
  // a layer of cloud, moved `dx` along its loop: drawn twice so it wraps
  const drift = (d, dx) =>
    `<path class="cd" transform="translate(${dx})" d="${d}"/>` +
    `<path class="cd" transform="translate(${dx - CLOUD_LOOP})" d="${d}"/>`

  // Mist lying in the hollows: one set of bands, repeated across the width and a little
  // beyond, so it can slide either way by up to one repeat.
  const mist = list =>
    [-2, -1, 0, 1, 2].map(o => list.map(([x, y, w, h]) => block(x + OFF + o * CORE, y, w, h)).join('')).join('')
  const MIST_A = mist([[-20, 92, 120, 2], [40, 94, 150, 1], [150, 91, 110, 2], [110, 96, 70, 1]])
  const MIST_B = mist([[-10, 106, 90, 2], [60, 108, 130, 2], [170, 105, 90, 2], [20, 110, 60, 1]])

  // pines: in the middle stretch kept to its sides, so the center stays calm, then
  // more out along each wing
  const SPOTS = [
    [OFF + 8, 28], [OFF + 20, 36],
    [OFF + 236, 30], [OFF + 224, 22], [OFF + 212, 32], [OFF + 196, 26], [OFF + 186, 20], [OFF + 150, 14], [OFF + 140, 18],
    [4, 30], [16, 22], [30, 34], [52, 26], [66, 18], [98, 30], [112, 24], [128, 16],
    [398, 24], [412, 34], [440, 20], [452, 28], [484, 32], [498, 22], [512, 36], [528, 26],
  ]
  let LIT = ''
  let SHADE = ''
  let TRUNKS = ''
  let SNOW = ''
  // Painted one over another in the order listed: where two overlap, the later one is in
  // front and covers the other, snow and all.
  const PINE_AT = new Map()
  for (const [x, h] of SPOTS) {
    const p = pine(x, h)
    TRUNKS += p.trunk
    for (const pixel of p.pixels) {
      PINE_AT.set(pixel[0] + ',' + pixel[1], pixel)
    }
  }
  for (const [px, py, kind, snowy] of PINE_AT.values()) {
    if (kind === 1) {
      LIT += block(px, py, 1, 1)
    } else {
      SHADE += block(px, py, 1, 1)
    }
    if (snowy) {
      SNOW += block(px, py, 1, 1)
    }
  }
  LIT = pack(LIT)
  SHADE = pack(SHADE)
  TRUNKS = pack(TRUNKS)
  SNOW = pack(SNOW)

  // cabin
  const CB = groundY(CABIN) + 1
  let ROOF = ''
  const ROOF_WIDTHS = [4, 6, 10, 12, 14, 16]
  for (let i = 0; i < ROOF_WIDTHS.length; i++) {
    ROOF += block(CABIN - ROOF_WIDTHS[i] / 2, CB - 14 + i, ROOF_WIDTHS[i], 1)
  }
  // Smoke: puffs four rows apart, each a row higher every minute, so after four minutes
  // each has taken the place of the one above and a new one has left the chimney. `fade`
  // is how fast they thin with height.
  function smokeAt(minute, first, last, fade) {
    const step = minute % 4
    let out = ''
    for (let i = first; i <= last; i++) {
      const up = i + step / 4
      const opacity = Math.max(0.05, 0.75 - up * fade)
      out += `<rect class="sm" opacity="${opacity.toFixed(2)}" x="${CABIN + 3 + Math.round(up) + ((i + step) % 3 === 0 ? 1 : 0)}" y="${CB - 14 - i * 4 - step}" width="2" height="2"/>`
    }
    return out
  }

  // fireflies down among the trees: the places they can be, half of them lit at a time
  const FLIES = []
  for (let i = 0; i < 45; i++) {
    // anywhere but the 40 columns at the center
    let x = Math.floor(rand() * (W - 40))
    if (x >= OFF + 90) {
      x += 40
    }
    const y = Math.floor(98 + rand() * 40)
    FLIES.push([x, y])
  }

  // Things falling through the air: snow in winter, and a few leaves in autumn or petals
  // in spring, which drop from the broadleaf trees' canopies to the ground under them.
  // Each has a column and a starting row and sways a step to and fro. The rows they fall
  // through divide evenly into a day, so nothing jumps at midnight.
  const FLAKES = []
  for (let i = 0; i < 90; i++) {
    FLAKES.push([Math.floor(rand() * W), Math.floor(rand() * 144), rand() < 0.5 ? 1 : 2])
  }
  // [column, row it starts at, rows it falls, where in the fall it begins]; filled in
  // once the broadleaf trees are placed
  const DRIFTERS = []
  const LEAF_TINTS = ['#e0a83c', '#c8452c', '#e07b2f']
  const PETAL_TINTS = ['#f6c6d8', '#ffffff', '#f0a8c0']
  function falling(minute, tints) {
    const paths = tints.map(() => '')
    for (let k = 0; k < DRIFTERS.length; k++) {
      const x = DRIFTERS[k][0] + SWAY[(minute + k) % 4]
      const y = DRIFTERS[k][1] + ((DRIFTERS[k][3] + minute) % DRIFTERS[k][2])
      paths[k % tints.length] += block(x, y, 1, 1)
    }
    return paths.map((d, i) => `<path fill="${tints[i]}" d="${d}"/>`).join('')
  }

  // snow on the cabin roof and chimney
  let SNOW_ROOF = ''
  for (let i = 0; i < 4; i++) {
    SNOW_ROOF += block(CABIN - ROOF_WIDTHS[i] / 2, CB - 14 + i, ROOF_WIDTHS[i], 1)
  }
  SNOW_ROOF += block(CABIN + 4, CB - 17, 2, 1)

  // more smoke from the chimney in the cold
  // (its two higher puffs are drawn by `smoke`, with the rest)

  // Specks of color on the near hills: turning leaves in autumn, blossom in spring. Rows
  // 123 and below are always on the nearest ridge, and the ground hides what falls lower.
  function specks(count, top, depth, tints) {
    const paths = tints.map(() => '')
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rand() * W)
      const y = Math.floor(top + rand() * depth)
      paths[i % tints.length] += block(x, y, 1, 1)
    }
    return paths.map((d, i) => `<path fill="${tints[i]}" d="${pack(d)}"/>`).join('')
  }

  const LEAVES = specks(334, 123, 10, ['#e0a83c', '#c8452c', '#e07b2f', '#8a9a3c', '#f0c850'])
  const BLOSSOM = specks(134, 123, 10, ['#f6c6d8', '#ffffff', '#f0a8c0'])
  // wildflowers in the grass, low enough to always be on the ground
  const FLOWERS = specks(100, 137, 6, ['#f4d35e', '#f6c6d8', '#ffffff'])

  // Broadleaf trees among the pines, taller than the cabin: [x, size, which autumn
  // color]. Built after everything else random, so they do not move the rest about.
  const HARDWOODS = [
    [OFF + 31, 9, 0], [OFF + 71, 9, 1], [OFF + 91, 7, 2], [OFF + 121, 8, 0], [OFF + 165, 10, 1],
    [42, 9, 1], [84, 8, 2], [140, 9, 0], [426, 9, 2], [468, 10, 0], [520, 8, 1],
  ]
  let HW_WOOD = ''
  let HW_LIMBS = ''
  let HW_SNOW = ''
  let HW_BLOOM = ''
  const HW_LIT = ['', '', '']
  const HW_SHADE = ['', '', '']
  for (const [x, size, kind] of HARDWOODS) {
    const h = hardwood(x, size, kind === 1, rand)
    HW_WOOD += h.wood
    HW_LIMBS += h.limbs
    HW_SNOW += h.snow
    HW_BLOOM += h.bloom
    HW_LIT[kind] += h.lit
    HW_SHADE[kind] += h.shade
  }
  HW_WOOD = pack(HW_WOOD)
  HW_LIMBS = pack(HW_LIMBS)
  HW_SNOW = pack(HW_SNOW)
  HW_BLOOM = pack(HW_BLOOM)
  for (let kind = 0; kind < 3; kind++) {
    HW_LIT[kind] = pack(HW_LIT[kind])
    HW_SHADE[kind] = pack(HW_SHADE[kind])
  }
  // the leaves and petals that fall from them: a couple a tree, each from inside the
  // canopy down to the tree's foot
  for (let i = 0; i < 24; i++) {
    const [x, size] = HARDWOODS[i % HARDWOODS.length]
    const base = groundY(x) + 1
    // the longest fall that starts inside the canopy and divides evenly into a day
    const span = [24, 20, 18, 16, 15, 12].find(n => n <= Math.round(size * 1.55) + 4)
    DRIFTERS.push([x + Math.round((rand() - 0.5) * 1.6 * size), base - span, span, Math.floor(rand() * span)])
  }
  // their bark, and their canopy colors by daylight, sunlit then shaded: spring, summer,
  // and three kinds for autumn
  const BARK = [92, 66, 46]
  const LEAF_SPRING = [[140, 196, 106], [94, 158, 74]]
  const LEAF_SUMMER = [[90, 154, 60], [60, 116, 48]]
  const LEAF_AUTUMN = [
    [[224, 168, 60], [184, 128, 42]],
    [[208, 88, 44], [160, 60, 32]],
    [[232, 128, 48], [184, 92, 32]],
  ]

  // Turning leaves on the second ridge too, hazier with the distance. Rows 111 and below
  // are always on it, and the nearest ridge hides what falls lower.
  const LEAVES_FAR = specks(290, 111, 12, ['#d0a060', '#c06a48', '#d88a50', '#9a9a58'])

  // the ridges, farthest first; the near clouds and the mist go between them
  const RIDGE_1 = `<path class="r1" d="${ridge(...FAR_RIDGE, 0, 1)}"/>`
  const RIDGE_23 = `<path class="r2" d="${ridge(74, 12, 2.0, 0, 2)}"/>` + `<path class="r3" d="${ridge(86, 11, 4.1, 0, 3)}"/>`
  const RIDGE_4 = `<path class="r4" d="${ridge(100, 10, 1.1, 2, 4)}"/>`
  const RIDGE_5 = `<path class="r5" d="${ridge(114, 8, 3.0, 3, 5)}"/>`

  const LAND_NEAR =
    `<path class="tk" d="${TRUNKS}"/>` +
    `<path class="tl" d="${LIT}"/>` +
    `<path class="ts" d="${SHADE}"/>`

  const CABIN_PARTS =
    `<rect class="ch" x="${CABIN + 4}" y="${CB - 16}" width="2" height="5"/>` +
    `<rect class="cb" x="${CABIN - 7}" y="${CB - 8}" width="14" height="8"/>` +
    `<path class="rf" d="${ROOF}"/>` +
    `<rect class="dr" x="${CABIN - 5}" y="${CB - 5}" width="3" height="5"/>`

  const LAND_FRONT = `<path class="gr" d="${ground()}"/>` + `<rect class="g2" x="0" y="143" width="${W}" height="7"/>`

    // the last picture made, kept in case it is asked for again
  let lastMinutes = -1
  let lastMotion = -1
  let lastCalm = false
  let lastParts = null
  let lastPhase = -1
  let lastSeason = -1
  let lastScene = ''

  // no style sheet: each shape carries its own color, for renderers without CSS
  const styled = (svg, attrs) =>
    INLINE ? svg.replace(/<style>[^<]*<\/style>/, '').replace(/class="(\w+)"/g, (all, k) => attrs[k] || all) : svg

  /**
   * The view at a time of day, `minutes` since midnight by the local clock, with the
   * moon at `phase` (0 new, 0.5 full), in a `season` (0 winter, 1 spring, 2 summer,
   * 3 autumn; a fraction is part way to the next).
   */
  function scene(minutes, phase = 0.5, season = SUMMER, motion, calm) {
    const m = ((Math.floor(minutes) % 1440) + 1440) % 1440
    const ph = phase - Math.floor(phase)
    // What moves goes by `motion`, minutes of its own that may run faster than the
    // clock's and by fractions; left out, it is the minute, in whole steps. `tick` is
    // the whole step it has reached and `part` how far it is into the next. A `calm`
    // picture keeps the smoke and the lamp on the clock's minute.
    const smooth = typeof motion === 'number'
    const u = smooth ? Math.max(0, motion) : m
    const tick = Math.floor(u)
    const part = u - tick
    const T = tick % 1440
    const slow = calm ? m : tick
    const at = n => +n.toFixed(2)
    if (m === lastMinutes && ph === lastPhase && season === lastSeason && u === lastMotion && !calm === !lastCalm) {
      return lastScene
    }

    // the two looks either side of now
    let i = 0
    while (i < TIMELINE.length - 2 && TIMELINE[i + 1][0] <= m) {
      i++
    }
    const [m0, a] = TIMELINE[i]
    const [m1, b] = TIMELINE[i + 1]
    const t = (m - m0) / (m1 - m0)

    const nums = a.nums.map((n, k) => n + (b.nums[k] - n) * t)
    const [cloudOpacity, mistOpacity, dark] = nums
    const light = [nums[3], nums[4], nums[5]]

    // The season moves the land away from its summer colors by daylight, and less so as
    // the light goes.
    const { land, weights } = seasonLook(season)

    let css = ''
    // the same colors by class, for writing onto each shape instead
    const attrs = {}
    for (let k = 0; k < KEYS.length; k++) {
      const x = a.rgb[k]
      const y = b.rgb[k]
      const c = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]
      const s = SEASON_AT.indexOf(k)
      if (s >= 0) {
        for (let n = 0; n < 3; n++) {
          c[n] += (land[s][n] - SUMMER_LAND[s][n]) * light[n]
        }
      }
      css += `.${KEYS[k]}{fill:${tone(c)}}`
      attrs[KEYS[k]] = `fill="${tone(c)}"`
    }
    css += `.cd{opacity:${cloudOpacity.toFixed(2)}}.mi{opacity:${mistOpacity.toFixed(2)}}`
    css += `.sn{fill:${tone([SNOW_RGB[0] * light[0], SNOW_RGB[1] * light[1], SNOW_RGB[2] * light[2]])}}`
    attrs.cd += ` opacity="${cloudOpacity.toFixed(2)}"`
    attrs.mi += ` opacity="${mistOpacity.toFixed(2)}"`
    attrs.sn = `fill="${tone([SNOW_RGB[0] * light[0], SNOW_RGB[1] * light[1], SNOW_RGB[2] * light[2]])}"`

    // The sun is on the arc from 6:00 to 18:00 and the moon from 18:00 to 6:00: up from
    // the left, top center half way through, down to the right. Each comes up from behind
    // the far ridge before its time and goes down behind it after, so around 6:00 and
    // 18:00 one is setting on the right while the other rises on the left.
    const since = start => {
      const e = (((m - start) % 1440) + 1440) % 1440
      return e > 1440 - SINK_MIN ? e - 1440 : e
    }
    const sunAt = place(since(SUNRISE_MIN))
    const moonAt = place(since(SUNSET_MIN))
    // where the moon is, for the stars to keep clear of
    const x = moonAt ? moonAt[0] : -999
    const y = moonAt ? moonAt[1] : -999

    let sky = ''
    if (moonAt) {
      // the whole disc faintly, so a new moon can still be found, then the lit part
      const lit = (1 - Math.cos(2 * Math.PI * ph)) / 2
      // seen from the south the moon is lit on the other side
      const face = moon(x, y, 7, SOUTH ? 1 - ph : ph)
      sky +=
        (lit > 0.05 ? `<path fill="#f0ecd0" opacity="${(0.12 * lit).toFixed(3)}" d="${disc(x, y, 11)}"/>` : '') +
        `<path fill="#f0ecd0" opacity="0.1" d="${disc(x, y, 7)}"/>` +
        (face ? `<path fill="#f0ecd0" d="${face}"/>` : '')
    }
    if (sunAt) {
      // deep orange at the horizon, pale gold high up
      const fill = mix([255, 140, 60], [255, 246, 196], Math.min(1, sunAt[2] * 2.5))
      sky +=
        `<path fill="${fill}" opacity="0.3" d="${disc(sunAt[0], sunAt[1], 12)}"/>` +
        `<path fill="${fill}" d="${disc(sunAt[0], sunAt[1], 8)}"/>`
    }

    // no star shows through the moon, lit part or dark
    // The stars fade out with the dark, and are gone by the time it is as light as at
    // 6:00 and 18:00, so none shows at sunrise or sunset.
    const starlight = Math.max(0, (dark - STARS_OUT) / (1 - STARS_OUT))
    let stars = ''
    const starSets = []
    for (let g = 0; g < STAR_SETS; g++) {
      starSets.push('')
    }
    if (starlight > 0.02) {
      const paths = ['', '', '']
      const dimmed = ['', '', '']
      const turn = (2 * Math.PI * (m - SUNSET_MIN)) / 1440
      for (let k = 0; k < STARS.length; k++) {
        const sx = Math.round(W / 2 - STARS[k][0] * Math.cos(STARS[k][1] + turn))
        const sy = Math.round(ARC_TOP - STAR_SQUASH * STARS[k][0] * Math.sin(STARS[k][1] + turn))
        if (sx < 0 || sx >= W || sy < 0 || sy >= STAR_FLOOR) {
          continue
        }
        const dx = sx - x
        const dy = sy - y
        if (!moonAt || dx * dx + dy * dy > 72) {
          starSets[k % STAR_SETS] += block(sx, sy, 1, 1)
        }
      }
      // about one set in eight is drawn fainter each step: a twinkle
      for (let g = 0; g < STAR_SETS; g++) {
        const set = pick(tick, 7000 + g) < 0.125 ? dimmed : paths
        set[g % 3] += starSets[g]
      }
      // now and then on a dark night, for one step, a shooting star
      const shot = dark > 0.9 ? streak(SEED, tick, x, y) : null
      if (shot) {
        for (let n = 0; n < 6; n++) {
          paths[0] += block(shot[0] + n, shot[1] + (n >> 1), 1, 1)
        }
      }
      stars = `<g opacity="${starlight.toFixed(2)}">` + paths.map((d, k) => `<path fill="${STAR_TINTS[k]}" d="${d}"/>`).join('') +
        `<g opacity="${TWINKLE}">` +
        dimmed.map((d, k) => `<path fill="${STAR_TINTS[k]}" d="${d}"/>`).join('') +
        `</g></g>`
    }
    const lampGlow = dark > 0.05 ? 0.3 * dark : 0
    const lampAt = opacity => `<rect fill="#ffb347" opacity="${opacity}" x="${CABIN - 1}" y="${CB - 8}" width="7" height="7"/>`
    const lamp = lampGlow ? lampAt((lampGlow * (0.8 + 0.4 * pick(slow, 9004))).toFixed(2)) : ''

    // each season's own details, as strong as the season is, dimmed by the dark
    const dim = 1 - 0.7 * dark
    const show = (weight, parts) => (weight > 0.02 ? `<g opacity="${weight.toFixed(2)}">${parts}</g>` : '')
    const leaves = show(weights[AUTUMN] * dim, LEAVES)
    const farLeaves = show(weights[AUTUMN] * dim * 0.8, LEAVES_FAR)
    const blossom = show(weights[SPRING] * dim, BLOSSOM)
    const flowers = show(weights[SPRING] * dim, FLOWERS)
    const snow = show(weights[WINTER], `<path class="sn" d="${SNOW}"/>`)
    const roofSnow = show(weights[WINTER], `<path class="sn" d="${SNOW_ROOF}"/>`)
    const smokeFor = step => smokeAt(step, 1, 4, 0.14) + show(weights[WINTER], smokeAt(step, 5, 6, 0.1))
    const smoke = smokeFor(slow % 1440)

    // what is in the air: snow, or a few leaves or petals
    // Part way into a step the flakes are slid on by that part of their fall, the fast
    // ones twice as far, and the leaves and petals likewise.
    const flakes = ['', '']
    if (weights[WINTER] > 0.02) {
      for (let k = 0; k < FLAKES.length; k++) {
        const fy = (FLAKES[k][1] + FLAKES[k][2] * T) % 144
        if (fy < 141) {
          flakes[part ? FLAKES[k][2] - 1 : 0] += block(FLAKES[k][0] + SWAY[(T + k) % 4], fy, 1, 1)
        }
      }
    }
    const slid = (down, body) => (part ? `<g transform="translate(0 ${at(down * part)})">${body}</g>` : body)
    const snowfall = show(
      weights[WINTER] * 0.9,
      slid(1, `<path class="sn" d="${flakes[0]}"/>`) + (part ? slid(2, `<path class="sn" d="${flakes[1]}"/>`) : '')
    )
    const leaffall =
      show(weights[AUTUMN] * dim, weights[AUTUMN] > 0.02 ? slid(1, falling(T, LEAF_TINTS)) : '') +
      show(weights[SPRING] * dim, weights[SPRING] > 0.02 ? slid(1, falling(T, PETAL_TINTS)) : '')
    const air = snowfall + leaffall

    // the clouds a step along each minute, the far ones at half the pace, and the mist
    // slower still, its two layers opposite ways
    const nearDx = at(u % CLOUD_LOOP)
    const farDx = smooth ? at((u / 2) % CLOUD_LOOP) : Math.floor(m / 2) % CLOUD_LOOP
    const mistDx = smooth ? at((u / 3) % CORE) : Math.floor(m / 3) % CORE

    // The broadleaf trees: green in spring and summer, turning in autumn, and bare from
    // the middle of the change into winter until the middle of the change out of it.
    const sv = ((season % 4) + 4) % 4
    const si = Math.floor(sv)
    const st = sv - si
    const leafy = si === AUTUMN ? Math.max(0, 1 - 2 * st) : si === WINTER ? Math.max(0, 2 * st - 1) : 1
    const lightOn = c => tone([c[0] * light[0], c[1] * light[1], c[2] * light[2]])
    let canopy = ''
    if (leafy > 0.02) {
      for (let kind = 0; kind < 3; kind++) {
        const from = si === SUMMER ? LEAF_SUMMER : si === AUTUMN ? LEAF_AUTUMN[kind] : LEAF_SPRING
        const to = si === SUMMER ? LEAF_AUTUMN[kind] : si === SPRING ? LEAF_SUMMER : from
        for (let half = 0; half < 2; half++) {
          const c = [0, 1, 2].map(n => from[half][n] + (to[half][n] - from[half][n]) * st)
          canopy += `<path fill="${lightOn(c)}" d="${half ? HW_SHADE[kind] : HW_LIT[kind]}"/>`
        }
      }
      canopy = `<g opacity="${leafy.toFixed(2)}">${canopy}</g>`
    }
    const hardwoods =
      `<path fill="${lightOn(BARK)}" d="${HW_WOOD}"/>` +
      show(1 - leafy, `<path fill="${lightOn(BARK)}" d="${HW_LIMBS}"/>`) +
      show(weights[WINTER], `<path class="sn" d="${HW_SNOW}"/>`) +
      canopy +
      show(weights[SPRING] * dim, `<path fill="#fbe3ec" d="${HW_BLOOM}"/>`)

    // fireflies are for warm nights: all of them in summer, some in spring, few in autumn
    const warmth = weights[SUMMER] + 0.4 * weights[SPRING] + 0.2 * weights[AUTUMN]
    // they light a set at a time, half the sets each step
    const flySets = []
    for (let g = 0; g < FLY_SETS; g++) {
      flySets.push('')
    }
    let glow = ''
    if (dark > 0.3 && warmth > 0.02) {
      for (let k = 0; k < FLIES.length; k++) {
        flySets[k % FLY_SETS] += block(FLIES[k][0], FLIES[k][1], 1, 1)
      }
      for (let g = 0; g < FLY_SETS; g++) {
        if (pick(tick, 5000 + g) < 0.5) {
          glow += flySets[g]
        }
      }
    }
    const flyLight = dark > 0.3 && dark * warmth > 0.02 ? dark * warmth : 0
    const flies = flyLight ? show(flyLight, `<path fill="#d8f26a" d="${glow}"/>`) : ''

    const window_ = `<rect class="wn" x="${CABIN + 1}" y="${CB - 6}" width="3" height="3"/>`
    // the picture back to front, in the pieces a host that animates draws apart
    lastParts = {
      css,
      attrs,
      sky: SKY + stars + sky,
      backdrop: SKY,
      orbs: sky,
      starSets,
      starlight: starlight > 0.02 ? starlight : 0,
      shooting: starlight > 0.02 && dark > 0.9,
      moon: [x, y],
      ridge1: RIDGE_1,
      ridge23: RIDGE_23,
      ridge4: RIDGE_4 + farLeaves,
      land: RIDGE_5 + leaves + blossom + LAND_NEAR + snow + hardwoods + smoke + CABIN_PARTS + roofSnow + lamp + window_ + LAND_FRONT + flowers,
      landBack: RIDGE_5 + leaves + blossom + LAND_NEAR + snow + hardwoods,
      smokeFor,
      cabin: CABIN_PARTS + roofSnow,
      lampGlow,
      lamp: lampGlow ? lampAt(1) : '',
      landFront: window_ + LAND_FRONT + flowers,
      leaffall,
      fallers: [
        [weights[AUTUMN] > 0.02 ? weights[AUTUMN] * dim : 0, LEAF_TINTS],
        [weights[SPRING] > 0.02 ? weights[SPRING] * dim : 0, PETAL_TINTS],
      ],
      flies,
      flySets,
      flyLight,
      snowing: weights[WINTER] > 0.02 ? weights[WINTER] * 0.9 : 0,
      tick,
    }
    const P = lastParts
    lastScene =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">` +
      `<style>${css}</style>` +
      P.sky +
      drift(FAR, farDx) +
      P.ridge1 +
      drift(NEAR, nearDx) +
      P.ridge23 +
      `<path class="mi" transform="translate(${mistDx})" d="${MIST_A}"/>` +
      P.ridge4 +
      `<path class="mi" transform="translate(${-mistDx})" d="${MIST_B}"/>` +
      P.land +
      air +
      flies +
      `</svg>`
    lastScene = styled(lastScene, attrs)
    lastMinutes = m
    lastMotion = u
    lastCalm = !!calm
    lastPhase = ph
    lastSeason = season

    return lastScene
  }

  // This scene's key for a moment: the shared one, with the seconds after the minute
  // when its pictures change more often than minutes do, as `HHMMSS-PP-SS`.
  const side = SOUTH ? 'south' : 'north'
  function ownKey(epochMs) {
    const from = epochMs - (epochMs % (STEP * 1000))
    const key = keyAt(from, side)
    return STEP % 60 ? key.slice(0, 4) + two(new Date(from).getSeconds()) + key.slice(4) : key
  }
  // minutes of motion reached, so many seconds after midnight
  const motionAt = seconds => (seconds / 60) * SPEED

  // The picture for a key from `keyAt`, with what it shows in words, or nothing if the
  // text is not such a key.
  function draw(key) {
    const parts = /^(\d\d)(\d\d)(\d\d)?-(\d\d)-(\d\d)$/.exec(String(key))
    if (!parts) {
      return null
    }
    const minutes = +parts[1] * 60 + +parts[2]
    const phase = +parts[4] / PHASE_STEPS
    const season = +parts[5] / SEASON_STEPS
    const motion = PLAIN ? undefined : motionAt(minutes * 60 + +(parts[3] || 0))
    return { key: parts[0], minutes, phase, season, svg: scene(minutes, phase, season, motion), description: describe(minutes, phase, season) }
  }

  // Everything a host needs for a moment: the picture, its key and description, and when
  // to ask again.
  function frame(epochMs) {
    const made = draw(ownKey(epochMs))
    made.nextAt = (Math.floor(epochMs / (STEP * 1000)) + 1) * STEP * 1000
    return made
  }

  // The same picture in layers, back to front, for a host that animates. It draws each
  // as an image scaled like the whole, and every frame asks `place(layer, now)` where a
  // layer that has an `at` is and how strongly it shows. Nothing in a layer's image
  // changes with the motion, so the layers need only be asked for again when the minute
  // changes, and an image made again when its `key` does.
  function layers(epochMs) {
    const now = new Date(epochMs)
    const seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds() + now.getMilliseconds() / 1000
    const key = keyAt(epochMs, side)
    const made = /^(\d\d)(\d\d)-(\d\d)-(\d\d)$/.exec(key)
    const minutes = +made[1] * 60 + +made[2]
    const phase = +made[3] / PHASE_STEPS
    const season = +made[4] / SEASON_STEPS
    const u = motionAt(seconds)
    scene(minutes, phase, season, Math.floor(u))
    const P = lastParts
    const pace = SPEED / 60
    const wrap = (body, w, h, box) =>
      styled(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box || `0 0 ${w} ${h}`}" shape-rendering="crispEdges"><style>${P.css}</style>${body}</svg>`,
        P.attrs
      )
    const layer = (id, body, w = W, h = H, box) => ({
      id,
      key: `${id}:${key}`,
      svg: wrap(body, w, h, box),
      width: w,
      height: h,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      repeatX: false,
      repeatY: false,
    })
    // a layer that `place` moves or lights: what it does, and what that needs
    const live = (made_, does, more) =>
      Object.assign(made_, { at: epochMs, motion: u, pace, seed: SEED, does }, more)
    const turn = (n, loop) => ((n % loop) + loop) % loop
    const sliding = (id, body, w, h, x, y, vx, vy) =>
      live(layer(id, body, w, h), 'slide', { x: +x.toFixed(3), y: +y.toFixed(3), vx, vy, repeatX: vx !== 0, repeatY: vy !== 0 })
    const faded = (opacity, body) => `<g opacity="${opacity.toFixed(2)}">${body}</g>`

    const out = [layer('sky', P.backdrop)]
    if (P.starlight) {
      for (let g = 0; g < STAR_SETS; g++) {
        if (P.starSets[g]) {
          out.push(
            live(layer(`stars-${g}`, faded(P.starlight, `<path fill="${STAR_TINTS[g % 3]}" d="${P.starSets[g]}"/>`)), 'blink', {
              salt: 7000 + g,
              chance: 0.125,
              on: TWINKLE,
              off: 1,
            })
          )
        }
      }
      if (P.shooting) {
        let d = ''
        for (let n = 0; n < 6; n++) {
          d += block(n, n >> 1, 1, 1)
        }
        out.push(live(layer('shooting-star', faded(P.starlight, `<path fill="${STAR_TINTS[0]}" d="${d}"/>`), 6, 3), 'streak', { mx: P.moon[0], my: P.moon[1] }))
      }
    }
    out.push(
      layer('sun-moon', P.orbs),
      sliding('clouds-far', drift(FAR, 0), CLOUD_LOOP, H, turn(u / 2, CLOUD_LOOP), 0, pace / 2, 0),
      layer('ridge-1', P.ridge1),
      sliding('clouds-near', drift(NEAR, 0), CLOUD_LOOP, H, turn(u, CLOUD_LOOP), 0, pace, 0),
      layer('ridge-2', P.ridge23),
      sliding('mist-far', `<path class="mi" d="${MIST_A}"/>`, CORE, H, turn(u / 3, CORE), 0, pace / 3, 0),
      layer('ridge-4', P.ridge4),
      sliding('mist-near', `<path class="mi" d="${MIST_B}"/>`, CORE, H, turn(-u / 3, CORE), 0, -pace / 3, 0),
      layer('land-back', P.landBack)
    )
    // the smoke's four pictures, shown in turn
    for (let step = 0; step < 4; step++) {
      out.push(live(layer(`smoke-${step}`, P.smokeFor(step)), 'turn', { turn: step, of: 4 }))
    }
    out.push(layer('cabin', P.cabin))
    if (P.lampGlow) {
      out.push(live(layer('lamp', P.lamp), 'waver', { glow: P.lampGlow, salt: 9004 }))
    }
    out.push(layer('land-front', P.landFront))
    if (P.snowing) {
      // the flakes by how fast they fall and by which way they are stepping, so each
      // layer sways as one
      for (let speed = 1; speed <= 2; speed++) {
        for (let sway = 0; sway < 4; sway++) {
          let d = ''
          for (let k = 0; k < FLAKES.length; k++) {
            if (FLAKES[k][2] === speed && k % 4 === sway) {
              d += block(FLAKES[k][0], FLAKES[k][1], 1, 1)
            }
          }
          const snow = sliding(`snow-${speed}-${sway}`, faded(P.snowing, `<path class="sn" d="${d}"/>`), W, 144, 0, turn(u * speed, 144), 0, pace * speed)
          out.push(Object.assign(snow, { does: 'snow', sway, fall: speed }))
        }
      }
    }
    // each leaf or petal is a layer of its own, one unit square
    for (let kind = 0; kind < P.fallers.length; kind++) {
      const [weight, tints] = P.fallers[kind]
      if (weight) {
        for (let k = 0; k < DRIFTERS.length; k++) {
          const body = `<rect fill="${tints[k % tints.length]}" opacity="${weight.toFixed(2)}" width="1" height="1"/>`
          out.push(
            live(layer(`${kind ? 'petal' : 'leaf'}-${k}`, body, 1, 1), 'fall', { x: DRIFTERS[k][0], y: DRIFTERS[k][1], span: DRIFTERS[k][2], start: DRIFTERS[k][3], sway: k })
          )
        }
      }
    }
    if (P.flyLight) {
      for (let g = 0; g < FLY_SETS; g++) {
        if (P.flySets[g]) {
          out.push(live(layer(`fireflies-${g}`, faded(P.flyLight, `<path fill="#d8f26a" d="${P.flySets[g]}"/>`)), 'blink', { salt: 5000 + g, chance: 0.5, on: 1, off: 0 }))
        }
      }
    }
    // when to ask for the layers again: the next minute, when the light and the sky move
    return { key, at: epochMs, nextAt: nextAt(epochMs), width: W, height: H, description: describe(minutes, phase, season), layers: out }
  }

  return {
    scene,
    draw,
    frame,
    layers,
    keyAt: ownKey,
    nextAt: epochMs => (Math.floor(epochMs / (STEP * 1000)) + 1) * STEP * 1000,
    stepSeconds: STEP,
    motionSpeed: SPEED,
    seed: SEED,
  }
}

// ---- the scene most hosts want: one, made on first use, with a seed of its own ----

let shared
const own = () => shared || (shared = create())

/**
 * The view at a time of day, `minutes` since midnight by the local clock, with the
 * moon at `phase` (0 new, 0.5 full), in a `season` (0 winter, 1 spring, 2 summer,
 * 3 autumn; a fraction is part way to the next).
 */
export function scene(minutes, phase, season, motion) {
  return own().scene(minutes, phase, season, motion)
}
/** The picture for a key from `keyAt`, or nothing if the text is not one. */
export function draw(key) {
  return own().draw(key)
}
/** The picture for a moment, with its key, its description and when to ask again. */
export function frame(epochMs) {
  return own().frame(epochMs)
}
/** The picture for a moment in layers, for a host that animates between pictures. */
export function layers(epochMs) {
  return own().layers(epochMs)
}
