# Smoky Mountain wallpaper for KDE Plasma

A cozy pixel-art Tennessee mountain forest as a Plasma 6 wallpaper: layered blue ridges, pines and broadleaf trees, mist, and a little cabin with smoke from its chimney. The sky follows the clock.

This is a port of [smoky-mountain-backdrop](https://github.com/NerdyGriffin/claude-plugins/tree/main/plugins/smoky-mountain-backdrop), a backdrop for the Claude app. See its README for pictures and a full description of the scene.

## What it does

- The sun rises on the left at 6:00, stands top center at 12:00 and sets on the right at 18:00. The moon takes the same path through the night, in tonight's real phase.
- The sky, ridges and clouds blend from night through twilight, sunrise and golden hour to full day, and back in the evening. Stars, fireflies and the cabin's lamp fade in as it gets dark.
- The land follows the calendar: blossom in spring, deep green in summer, red and gold in autumn, snow in winter.
- It redraws once a minute, on the minute, and clouds, mist, smoke, snow and the like move a little each time. Each redraw is one still picture scaled up unsmoothed, so it costs next to nothing.
- Clouds, stars and fireflies land in new places each time Plasma starts.

## Install

```bash
./install.sh
```

Then right-click the desktop, choose **Desktop and Wallpaper**, and pick **Smoky Mountain** as the wallpaper type.

After updating an installed copy, restart the Plasma shell so it loads the new files. It keeps the old ones in memory otherwise, even if you switch to another wallpaper and back:

```bash
systemctl --user restart plasma-plasmashell.service
```

To remove it:

```bash
kpackagetool6 --type Plasma/Wallpaper --remove net.nerdygriffin.smokymountain
```

## Settings

- **Positioning**: crop the picture to fill the screen (the default), or fit the whole picture. The picture is 32:9, so a narrower screen crops its sides.
- **Seasons and moon**: tick **Southern hemisphere** to shift the seasons by half a year and light the moon from the other side.

## How it is put together

- `package/contents/ui/scene.mjs` is the shared scene, [`scenes/smoky-mountain/scene.js`](https://github.com/NerdyGriffin/claude-plugins/tree/main/scenes/smoky-mountain), unchanged apart from its name (QML loads a module only from a `.mjs` file). This copy is version 0.8.0, from commit `a0577c7`. To update, copy the new file over it and run `./install.sh`. Do not edit it here: anything the wallpaper needs goes into the scene as an option.
- `package/contents/ui/main.qml` asks the scene for the picture each minute and shows it. The picture is 534×150 (32:9); a narrower screen shows its middle.

## License

[MIT](LICENSE)
