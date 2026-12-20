/*
    SPDX-License-Identifier: MIT
*/

import QtQuick
import org.kde.plasma.plasmoid

import "scene/scene.mjs" as Scene

WallpaperItem {
    id: root

    readonly property bool southern: root.configuration.SouthernSeasons
    readonly property bool animated: root.configuration.Animate
    readonly property int motionSpeed: Math.max(1, root.configuration.MotionSpeed)
    readonly property bool fit: root.configuration.FillMode === 1

    onSouthernChanged: restart()
    onAnimatedChanged: restart()
    onMotionSpeedChanged: restart()

    // This wallpaper's own scene. Its seed is kept when the settings change, so the
    // clouds and stars stay where they are until Plasma next starts.
    property var mine: null
    property int seed: -1

    // The layers on show, by the scene's name for each.
    property var sprites: ({})

    // Whether pictures are refused here. The lock screen lets a wallpaper load pictures
    // only from files, and these are made in memory. Once one is refused, every layer
    // is painted on a canvas instead.
    property bool blocked: false

    // The clock the moving layers are placed by, set on every frame while animating.
    property real now: Date.now()

    // How many screen pixels one unit of the picture takes. Cropped to fill, a screen
    // narrower than the picture's 32:9 shows its middle.
    readonly property real unit: fit
        ? Math.min(width / Scene.WIDTH, height / Scene.HEIGHT)
        : Math.max(width / Scene.WIDTH, height / Scene.HEIGHT)

    function make() {
        // Colors are written onto each shape: QtSvg need read no style sheet.
        const options = { hemisphere: southern ? "south" : "north", styles: "inline" }
        if (animated) {
            options.motionSpeed = motionSpeed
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
        for (const id in sprites) {
            sprites[id].destroy()
        }
        sprites = ({})
        make()
        refresh()
    }

    // Animating, the scene gives the picture as a stack of layers, and on every frame
    // says where each one is and how strongly it shows. Still, it gives one whole
    // picture. Either way it says when to ask again: the start of the next minute. A
    // little slack keeps a timer that fires early on the right side of the mark.
    function refresh() {
        const at = Date.now()
        let stack

        if (animated) {
            const made = mine.layers(at)
            stack = made.layers
            timer.interval = Math.max(250, made.nextAt - at + 250)
        } else {
            const made = mine.frame(at)
            stack = [{
                id: "whole", key: made.key, svg: made.svg,
                width: Scene.WIDTH, height: Scene.HEIGHT,
                x: 0, y: 0, vx: 0, vy: 0, repeatX: false, repeatY: false,
            }]
            timer.interval = Math.max(1000, made.nextAt - at + 1000)
        }

        show(stack, at)
        timer.restart()
    }

    // Puts a stack of layers on show, back to front. A layer's image is made again
    // only when its key changes.
    function show(stack, at) {
        const seen = {}
        for (let i = 0; i < stack.length; i++) {
            const layer = stack[i]
            let sprite = sprites[layer.id]
            if (!sprite) {
                sprite = spriteComponent.createObject(stage)
                sprites[layer.id] = sprite
            }
            seen[layer.id] = true
            sprite.z = i
            sprite.unitsWide = layer.width
            sprite.unitsHigh = layer.height
            sprite.repeatX = layer.repeatX
            sprite.repeatY = layer.repeatY
            sprite.record = layer
            if (sprite.key !== layer.key) {
                sprite.key = layer.key
                sprite.load(layer.svg)
            }
        }
        for (const id in sprites) {
            if (!seen[id]) {
                sprites[id].destroy()
                delete sprites[id]
            }
        }
    }

    // Paints one of the scene's pictures on a canvas, for where pictures are refused.
    // The scene draws with few kinds of shape: paths and rectangles of one color, in
    // groups, each of which may be faded or moved.
    function paint(ctx, svg) {
        const tags = /<(\/?)([a-z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g
        const pairs = /([\w:-]+)="([^"]*)"/g
        const moved = /translate\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?\s*\)/
        for (let tag = tags.exec(svg); tag; tag = tags.exec(svg)) {
            const name = tag[2]
            const holds = name === "svg" || name === "g"
            if (tag[1]) {
                if (holds) {
                    ctx.restore()
                }
                continue
            }
            if (name === "style") {
                continue
            }
            const attrs = {}
            pairs.lastIndex = 0
            for (let pair = pairs.exec(tag[3]); pair; pair = pairs.exec(tag[3])) {
                attrs[pair[1]] = pair[2]
            }

            ctx.save()
            if (attrs.opacity !== undefined) {
                ctx.globalAlpha = ctx.globalAlpha * Number(attrs.opacity)
            }
            const move = attrs.transform ? moved.exec(attrs.transform) : null
            if (move) {
                ctx.translate(Number(move[1]), Number(move[2] || 0))
            }
            if (name === "svg") {
                const box = (attrs.viewBox || "0 0").split(/[\s,]+/)
                ctx.translate(-Number(box[0]), -Number(box[1]))
            } else if (name === "path") {
                ctx.fillStyle = attrs.fill || "#000000"
                ctx.path = attrs.d
                ctx.fill()
            } else if (name === "rect") {
                ctx.fillStyle = attrs.fill || "#000000"
                ctx.fillRect(Number(attrs.x || 0), Number(attrs.y || 0), Number(attrs.width), Number(attrs.height))
            } else if (!holds) {
                console.warn("Smoky Mountain: a shape the canvas cannot paint:", name)
            }
            if (!holds || tag[4]) {
                ctx.restore()
            }
        }
    }

    Timer {
        id: timer
        repeat: false
        onTriggered: root.refresh()
    }

    FrameAnimation {
        running: root.animated
        onTriggered: root.now = Date.now()
    }

    Component.onCompleted: {
        make()
        refresh()
    }

    // Behind the picture when the whole of it is fitted to a screen of another shape.
    Rectangle {
        anchors.fill: parent
        color: "#060a15"
    }

    Item {
        anchors.fill: parent
        clip: true

        // The picture at its own size, one pixel to a unit, scaled up as a whole and
        // unsmoothed, so the pixels stay square and crisp and the layers line up.
        Item {
            id: stage
            width: Scene.WIDTH
            height: Scene.HEIGHT
            x: Math.round((root.width - width * root.unit) / 2)
            y: Math.round((root.height - height * root.unit) / 2)
            scale: root.unit
            transformOrigin: Item.TopLeft
        }
    }

    // One of a layer's two images. It fills the layer, which is its parent.
    component Picture: Image {
        anchors.fill: parent
        sourceSize: Qt.size(parent.unitsWide, parent.unitsHigh)
        fillMode: (parent.repeatX || parent.repeatY) ? Image.Tile : Image.Stretch
        horizontalAlignment: Image.AlignLeft
        verticalAlignment: Image.AlignTop
        smooth: false
        cache: false
    }

    Component {
        id: spriteComponent

        // One layer: an image, repeated across or down if the scene says so, put where
        // the scene says it is.
        Item {
            id: sprite

            property string key: ""
            property int unitsWide: Scene.WIDTH
            property int unitsHigh: Scene.HEIGHT
            property bool repeatX: false
            property bool repeatY: false
            // The scene's own record of the layer, which says where it is at a moment.
            property var record: null

            // Where the layer is now and how strongly it shows. The scene keeps every
            // layer on whole units of the picture and moves them all on one beat. The
            // whole picture, shown when not animating, is no layer of the scene's.
            readonly property var spot: record && root.animated
                ? Scene.place(record, root.now)
                : ({ x: 0, y: 0, opacity: 1 })

            opacity: spot.opacity
            visible: spot.opacity > 0

            // A repeating layer starts one copy before the picture's edge and runs
            // past the other. Every place is rounded to a whole screen pixel.
            function snap(p, size, repeats) {
                return Math.round((repeats ? p - size : p) * root.unit) / root.unit
            }

            x: snap(spot.x, unitsWide, repeatX)
            y: snap(spot.y, unitsHigh, repeatY)
            width: repeatX ? unitsWide * (Math.ceil(Scene.WIDTH / unitsWide) + 1) : unitsWide
            height: repeatY ? unitsHigh * (Math.ceil(Scene.HEIGHT / unitsHigh) + 1) : unitsHigh

            // Two images, so the layer never blinks. A new picture is loaded into the
            // hidden one while the old stays on show, and they change places only once
            // the new one is ready. (A data: address loads in the background, so one
            // image given a new source would stand empty for a frame or two.)
            property int front: 0
            property int loading: -1

            // The picture as the scene wrote it, kept for the canvas.
            property string svg: ""

            function load(svg) {
                sprite.svg = svg
                if (root.blocked) {
                    canvas.requestPaint()
                    return
                }
                loading = 1 - front
                const image = loading === 0 ? first : second
                image.source = "data:image/svg+xml;utf8," + encodeURIComponent(svg)
            }

            function ready(index) {
                if (index === loading) {
                    front = index
                    loading = -1
                }
            }

            Picture {
                id: first
                visible: !root.blocked && sprite.front === 0
                onStatusChanged: {
                    if (status === Image.Error) {
                        root.blocked = true
                    } else if (status === Image.Ready) {
                        sprite.ready(0)
                    }
                }
            }

            Picture {
                id: second
                visible: !root.blocked && sprite.front === 1
                onStatusChanged: {
                    if (status === Image.Error) {
                        root.blocked = true
                    } else if (status === Image.Ready) {
                        sprite.ready(1)
                    }
                }
            }

            // The same picture painted shape by shape, where pictures are refused. A
            // repeating layer is painted once for each copy. What is painted stays on
            // show until the next painting is done, so this does not blink either.
            Canvas {
                id: canvas
                anchors.fill: parent
                visible: root.blocked
                smooth: false
                antialiasing: false
                renderStrategy: Canvas.Immediate

                onVisibleChanged: requestPaint()
                onAvailableChanged: requestPaint()
                onCanvasSizeChanged: requestPaint()

                onPaint: {
                    const ctx = getContext("2d")
                    ctx.reset()
                    ctx.clearRect(0, 0, width, height)
                    if (!root.blocked || !sprite.svg) {
                        return
                    }
                    for (let top = 0; top < height; top += sprite.unitsHigh) {
                        for (let left = 0; left < width; left += sprite.unitsWide) {
                            ctx.save()
                            ctx.beginPath()
                            ctx.rect(left, top, sprite.unitsWide, sprite.unitsHigh)
                            ctx.clip()
                            ctx.translate(left, top)
                            root.paint(ctx, sprite.svg)
                            ctx.restore()
                        }
                    }
                }
            }
        }
    }
}
