# Smoky Mountain wallpaper for KDE Plasma

A cozy pixel-art Tennessee mountain forest as a Plasma 6 wallpaper: layered blue ridges, pines and broadleaf trees, mist, and a little cabin with smoke from its chimney. The sky follows the clock.

This is a port of [smoky-mountain-backdrop](https://github.com/NerdyGriffin/claude-plugins/tree/main/plugins/smoky-mountain-backdrop), a backdrop for the Claude app. See its README for pictures and a full description of the scene.

## What it does

- The sun rises on the left at 6:00, stands top center at 12:00 and sets on the right at 18:00. The moon takes the same path through the night, in tonight's real phase.
- The sky, ridges and clouds blend from night through twilight, sunrise and golden hour to full day, and back in the evening. Stars, fireflies and the cabin's lamp fade in as it gets dark.
- The land follows the calendar: blossom in spring, deep green in summer, red and gold in autumn, snow in winter.
- Clouds, mist, snow, leaves, smoke, twinkling stars and fireflies all move on one beat, a whole picture-pixel at a time, checked on every frame of the screen. The picture is a stack of up to sixty small layers that the graphics card moves about, and each layer is drawn again at most once a minute. With animation off, it is one still picture redrawn once a minute, on the minute.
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

### On the login screen

The login screen of Plasma Login Manager (not SDDM) can show it too:

```bash
./install.sh --login
```

This asks for `sudo`. The login screen runs as its own user and cannot read your home folder, so it gets its own copy in `/usr/local/share/plasma/wallpapers/`, and `/etc/plasmalogin.conf.d/10-smoky-mountain.conf` selects it. It shows from the next log out, with the default settings. Run the command again after an update, since this copy is separate from yours. To go back to the stock login background:

```bash
sudo rm -r /usr/local/share/plasma/wallpapers/net.nerdygriffin.smokymountain /etc/plasmalogin.conf.d/10-smoky-mountain.conf
```

The Login Screen page of System Settings does not list it, because it only offers Plasma's own wallpaper types. Saving a different wallpaper type there overrides this one.

### Removing it

To remove it from your desktop:

```bash
kpackagetool6 --type Plasma/Wallpaper --remove net.nerdygriffin.smokymountain
```

## Settings

- **Positioning**: crop the picture to fill the screen (the default), or fit the whole picture. The picture is 32:9, so a narrower screen crops its sides.
- **Motion**: untick **Animate the scene** for a still picture that changes once a minute. **Speed** sets how fast things drift and fall when animated: 1 is the scene's own pace, a cloud moving one picture-pixel a minute; the default is 30.
- **Seasons and moon**: tick **Southern hemisphere** to shift the seasons by half a year and light the moon from the other side.

## How it is put together

- `package/contents/ui/scene` is the shared scene, a git submodule of [smoky-mountain-scene](https://github.com/NerdyGriffin/smoky-mountain-scene). Clone with `--recurse-submodules`, or let `./install.sh` fetch it. Dependabot opens a pull request for each new commit on its `main`; try that branch with `./install.sh` before merging. Do not edit the scene here: anything the wallpaper needs goes into the scene as an option.
- `package/contents/ui/main.qml` asks the scene for the picture and shows it: as layers once a minute when animating (`layers()`), placing each on every frame with the scene's `place()`, or as one whole picture each minute when still (`frame()`). The picture is 534×150 (32:9); a narrower screen shows its middle.

## License

[MIT](LICENSE)
