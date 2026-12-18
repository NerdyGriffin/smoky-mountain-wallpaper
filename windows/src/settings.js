/*
    SPDX-License-Identifier: MIT

    Passes the settings of the two wallpaper apps on to the host. Each app calls its
    own function, when the page loads and whenever a setting changes.
*/

// Lively Wallpaper: one call for each control in LivelyProperties.json, by its name.
function livelyPropertyListener(name, value) {
  window.SmokyMountain.apply(name, value)
}

// Wallpaper Engine: the changed properties of project.json, whose names are all in
// small letters.
window.wallpaperPropertyListener = {
  applyUserProperties: function (properties) {
    const names = { fillmode: 'fillMode', hemisphere: 'hemisphere', animate: 'animate', motionspeed: 'motionSpeed' }
    for (const key in names) {
      if (properties[key]) {
        window.SmokyMountain.apply(names[key], properties[key].value)
      }
    }
  },
  // Its own settings, of which the host keeps to the limit on frames a second.
  applyGeneralProperties: function (properties) {
    if (properties.fps) {
      window.SmokyMountain.limit(properties.fps)
    }
  },
}
