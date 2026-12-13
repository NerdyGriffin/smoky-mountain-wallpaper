/*
    SPDX-License-Identifier: MIT
*/

import QtQuick
import org.kde.plasma.plasmoid

import "scene.mjs" as Scene

WallpaperItem {
    id: root

    readonly property bool southern: root.configuration.SouthernSeasons
    onSouthernChanged: {
        make()
        refresh()
    }

    // This wallpaper's own scene. Its seed is kept when the settings change, so the
    // clouds and stars stay where they are until Plasma next starts.
    property var mine: null
    property int seed: -1

    // What is on show, as the scene's key, so the picture is replaced only when it
    // changes.
    property string shown: ""
    property string svg: ""

    function make() {
        // Colors are written onto each shape: QtSvg need read no style sheet.
        const options = { hemisphere: southern ? "south" : "north", styles: "inline" }
        if (seed >= 0) {
            options.seed = seed
        }
        mine = Scene.create(options)
        seed = mine.seed
        shown = ""
    }

    // The scene works out the picture for the moment and says when to ask again: the
    // start of the next minute. One second of slack keeps a timer that fires early on
    // the right side of the mark.
    function refresh() {
        const now = Date.now()
        const made = mine.frame(now)

        if (made.key !== shown) {
            svg = made.svg
            shown = made.key
        }

        timer.interval = Math.max(1000, made.nextAt - now + 1000)
        timer.restart()
    }

    Timer {
        id: timer
        repeat: false
        onTriggered: root.refresh()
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

    // Two layers, so the picture never blinks. A new picture is loaded into the layer
    // underneath while the old one stays on show, and the two change places only once
    // the new one is ready. (A data: address loads in the background, so one image
    // given a new source would stand empty for a frame or two.)
    property int front: 0
    property int loading: -1

    onSvgChanged: {
        if (!svg) {
            return
        }
        loading = 1 - front
        const layer = loading === 0 ? first : second
        layer.source = "data:image/svg+xml;utf8," + encodeURIComponent(svg)
    }

    function ready(index) {
        if (index === loading) {
            front = index
            loading = -1
        }
    }

    // Drawn once at the picture's own size and scaled up unsmoothed, so the pixels stay
    // square and crisp and a redraw costs next to nothing. The picture is 32:9; cropped
    // to fill, a narrower screen shows its middle.
    component Layer: Image {
        anchors.fill: parent
        sourceSize: Qt.size(Scene.WIDTH, Scene.HEIGHT)
        fillMode: root.configuration.FillMode === 1 ? Image.PreserveAspectFit : Image.PreserveAspectCrop
        horizontalAlignment: Image.AlignHCenter
        verticalAlignment: Image.AlignVCenter
        smooth: false
        cache: false
    }

    Layer {
        id: first
        z: root.front === 0 ? 2 : 1
        onStatusChanged: if (status === Image.Ready) root.ready(0)
    }

    Layer {
        id: second
        z: root.front === 1 ? 2 : 1
        onStatusChanged: if (status === Image.Ready) root.ready(1)
    }
}
