/*
    SPDX-License-Identifier: MIT
*/

import QtQuick
import QtQuick.Controls as QQC2
import org.kde.kirigami as Kirigami

Kirigami.FormLayout {
    id: root
    twinFormLayouts: parentLayout

    property alias formLayout: root
    property int cfg_FillMode
    property alias cfg_SouthernSeasons: southern.checked
    property alias cfg_Animate: animate.checked
    property alias cfg_MotionSpeed: speed.value

    QQC2.ComboBox {
        Kirigami.FormData.label: "Positioning:"
        model: ["Crop to fill the screen", "Fit the whole picture"]
        currentIndex: root.cfg_FillMode
        onActivated: index => root.cfg_FillMode = index
    }

    QQC2.CheckBox {
        id: southern
        Kirigami.FormData.label: "Seasons and moon:"
        text: "Southern hemisphere"
    }

    QQC2.CheckBox {
        id: animate
        Kirigami.FormData.label: "Motion:"
        text: "Animate the scene"
    }

    QQC2.SpinBox {
        id: speed
        Kirigami.FormData.label: "Speed:"
        enabled: animate.checked
        from: 1
        to: 240
    }
}
