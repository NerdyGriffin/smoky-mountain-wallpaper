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
}
