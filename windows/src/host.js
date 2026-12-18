/*
    SPDX-License-Identifier: MIT

    The web host: asks the scene for the picture and shows it. It does what the Plasma
    host's main.qml does, a function for a function, and is the page that Lively
    Wallpaper and Wallpaper Engine show.
*/
(function () {
  'use strict'

  const Scene = window.Scene
  const stage = document.getElementById('stage')

  // The same settings as the Plasma wallpaper, with the same defaults.
  const settings = { fillMode: 0, hemisphere: 'north', animate: true, motionSpeed: 30 }

  // For looking at another moment in a plain browser: ?at= takes a time in
  // milliseconds or a date such as 2026-01-15T17:50, and the clock runs on from it.
  // ?fillMode=, ?hemisphere=, ?animate= and ?motionSpeed= set the settings.
  const query = new URLSearchParams(location.search)
  let offset = 0
  if (query.has('at')) {
    const text = query.get('at')
    const at = /^\d+$/.test(text) ? Number(text) : Date.parse(text)
    if (!isNaN(at)) {
      offset = at - Date.now()
    }
  }
  function clock() {
    return Date.now() + offset
  }

  // This wallpaper's own scene. Its seed is kept when the settings change, so the
  // clouds and stars stay where they are until the page is next loaded.
  let mine = null
  let seed = -1

  // The layers on show, by the scene's name for each.
  const sprites = new Map()

  // How many screen pixels one unit of the picture takes. Cropped to fill, a screen
  // narrower than the picture shows its middle.
  let unit = 1

  let timer = 0
  let running = false

  // The most frames a second the layers are placed on, or 0 for every frame of the
  // screen. Wallpaper Engine sets it from its own setting.
  let fps = 0
  let placedAt = 0

  // Canvases that are no longer layers of the picture, left on show until every new
  // layer's image is ready.
  let leaving = []

  function make() {
    // Colors are written onto each shape, as for Plasma: both hosts draw one picture.
    const options = { hemisphere: settings.hemisphere, styles: 'inline' }
    if (settings.animate) {
      options.motionSpeed = settings.motionSpeed
    }
    if (seed >= 0) {
      options.seed = seed
    }
    mine = Scene.create(options)
    seed = mine.seed
  }

  function restart() {
    if (!mine) {
      return
    }
    // Every layer is drawn again, but stays on show as it was until its new image
    // is ready, so the picture never goes blank.
    for (const sprite of sprites.values()) {
      sprite.key = ''
    }
    make()
    refresh()
  }

  // Animating, the scene gives the picture as a stack of layers, and on every frame
  // says where each one is and how strongly it shows. Still, it gives one whole
  // picture. Either way it says when to ask again: the start of the next minute. A
  // little slack keeps a timer that fires early on the right side of the mark.
  function refresh() {
    const at = clock()
    let stack
    let wait

    if (settings.animate) {
      const made = mine.layers(at)
      stack = made.layers
      wait = Math.max(250, made.nextAt - at + 250)
    } else {
      const made = mine.frame(at)
      stack = [{
        id: 'whole', key: made.key, svg: made.svg,
        width: Scene.WIDTH, height: Scene.HEIGHT,
        x: 0, y: 0, vx: 0, vy: 0, repeatX: false, repeatY: false,
      }]
      wait = Math.max(1000, made.nextAt - at + 1000)
    }

    show(stack)
    clearTimeout(timer)
    timer = setTimeout(refresh, wait)
    step()
  }

  // Puts a stack of layers on show, back to front. A layer's image is made again
  // only when its key changes. A layer that has left the stack stays on show until
  // the images of this stack are all ready, then goes.
  function show(stack) {
    const seen = new Set()
    for (let i = 0; i < stack.length; i++) {
      const layer = stack[i]
      let sprite = sprites.get(layer.id)
      if (!sprite) {
        sprite = { canvas: document.createElement('canvas'), key: '', record: null, load: 0, pending: false, ready: false, placed: '', opacity: -1 }
        stage.appendChild(sprite.canvas)
        sprites.set(layer.id, sprite)
      }
      seen.add(layer.id)
      sprite.canvas.style.zIndex = i
      sprite.record = layer
      if (sprite.key !== layer.key) {
        sprite.key = layer.key
        load(sprite, layer)
      }
    }
    for (const [id, sprite] of sprites) {
      if (!seen.has(id)) {
        leaving.push(sprite.canvas)
        sprites.delete(id)
      }
    }
    settle()
  }

  // Takes away the canvases that have left the picture, once no layer of it is
  // still waiting for its image. A layer may have been waiting since before the
  // stack was last put on show.
  function settle() {
    for (const sprite of sprites.values()) {
      if (sprite.pending) {
        return
      }
    }
    for (const canvas of leaving) {
      canvas.remove()
    }
    leaving = []
  }

  // Draws a layer's picture onto its canvas at the picture's own size, a pixel to a
  // unit. The old picture stays on show until the new one is decoded, and the canvas
  // changes in one go, so the layer never blinks. A repeating layer is drawn once
  // more than fits across or down: it starts one copy before the picture's edge and
  // runs past the other.
  function load(sprite, layer) {
    const mark = ++sprite.load
    sprite.pending = true
    const image = new Image()
    image.onerror = function () {
      // An image that will not load leaves the layer as it was, still awaited, so
      // what is on show stays, the layers that have left included. Forgetting its
      // key has it tried again the next time the stack is put on show: each
      // minute, or sooner if a setting changes or the page comes back into view.
      // A later load of this layer, if there is one, is the one awaited instead.
      if (mark === sprite.load) {
        sprite.key = ''
      }
    }
    image.onload = function () {
      if (mark !== sprite.load || !sprite.canvas.isConnected) {
        return
      }
      const w = layer.width
      const h = layer.height
      const across = layer.repeatX ? Math.ceil(Scene.WIDTH / w) + 1 : 1
      const down = layer.repeatY ? Math.ceil(Scene.HEIGHT / h) + 1 : 1
      const canvas = sprite.canvas
      canvas.width = w * across
      canvas.height = h * down
      const pen = canvas.getContext('2d')
      pen.imageSmoothingEnabled = false
      for (let i = 0; i < across; i++) {
        for (let j = 0; j < down; j++) {
          pen.drawImage(image, i * w, j * h, w, h)
        }
      }
      sprite.ready = true
      sprite.placed = ''
      sprite.opacity = -1
      put(sprite, clock())
      sprite.pending = false
      settle()
    }
    image.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(layer.svg)
  }

  // Every place is rounded to a whole screen pixel.
  function snap(p, size, repeats) {
    return Math.round((repeats ? p - size : p) * unit) / unit
  }

  // Puts a layer where the scene says it is now, as strongly as it says. The scene
  // keeps every layer on whole units of the picture and moves them all on one beat.
  // The whole picture, shown when not animating, is no layer of the scene's.
  function put(sprite, now) {
    if (!sprite.ready) {
      return
    }
    const layer = sprite.record
    const spot = settings.animate ? Scene.place(layer, now) : { x: 0, y: 0, opacity: 1 }
    const placed = 'translate(' + snap(spot.x, layer.width, layer.repeatX) + 'px,' +
      snap(spot.y, layer.height, layer.repeatY) + 'px)'
    const style = sprite.canvas.style
    if (placed !== sprite.placed) {
      sprite.placed = placed
      style.transform = placed
    }
    if (spot.opacity !== sprite.opacity) {
      sprite.opacity = spot.opacity
      style.opacity = spot.opacity
      style.visibility = spot.opacity > 0 ? 'visible' : 'hidden'
    }
  }

  function step() {
    const now = clock()
    for (const sprite of sprites.values()) {
      put(sprite, now)
    }
  }

  // Animating, every layer is placed again on every frame of the screen, or on as
  // many a second as `fps` allows. A frame that is skipped costs nothing, and one
  // that is drawn is placed by the clock as it then stands.
  function loop(time) {
    if (!settings.animate) {
      running = false
      return
    }
    if (fps <= 0 || time - placedAt >= 1000 / fps - 1) {
      placedAt = time
      step()
    }
    requestAnimationFrame(loop)
  }

  function limit(frames) {
    frames = Number(frames)
    fps = frames > 0 ? frames : 0
  }

  function run() {
    if (settings.animate && !running) {
      running = true
      requestAnimationFrame(loop)
    }
  }

  // Scales the picture up as a whole, centered, to fill the screen or to fit in it.
  function layout() {
    const across = window.innerWidth / Scene.WIDTH
    const down = window.innerHeight / Scene.HEIGHT
    unit = settings.fillMode === 1 ? Math.min(across, down) : Math.max(across, down)
    const x = Math.round((window.innerWidth - Scene.WIDTH * unit) / 2)
    const y = Math.round((window.innerHeight - Scene.HEIGHT * unit) / 2)
    stage.style.width = Scene.WIDTH + 'px'
    stage.style.height = Scene.HEIGHT + 'px'
    stage.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + unit + ')'
    // Fitted, what a repeating layer draws past the picture's edge is cut off.
    stage.style.overflow = 'hidden'
    for (const sprite of sprites.values()) {
      sprite.placed = ''
    }
    step()
  }

  // Changes one setting, by the names above. The wallpaper apps call this through
  // settings.js.
  function apply(name, value) {
    if (name === 'fillMode') {
      value = Number(value) === 1 ? 1 : 0
    } else if (name === 'motionSpeed') {
      value = Math.min(240, Math.max(1, Math.round(Number(value)) || 1))
    } else if (name === 'hemisphere') {
      // by name, or by its place in a list of north and south
      value = value === 'south' || Number(value) === 1 ? 'south' : 'north'
    } else if (name === 'animate') {
      value = value === true || value === 'true' || value === 1 || value === '1'
    } else {
      return
    }
    if (settings[name] === value) {
      return
    }
    settings[name] = value
    if (name === 'fillMode') {
      layout()
    } else {
      restart()
      run()
    }
  }

  for (const name of Object.keys(settings)) {
    if (query.has(name)) {
      apply(name, query.get(name))
    }
  }

  window.addEventListener('resize', layout)
  // A page that was hidden or asleep has missed its timer: ask again on return.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && mine) {
      refresh()
    }
  })

  make()
  layout()
  refresh()
  run()

  window.SmokyMountain = { apply: apply, limit: limit, settings: settings, get seed() { return seed } }
})()
