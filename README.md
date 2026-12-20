# Smoky Mountain wallpaper

A cozy pixel-art Tennessee mountain forest as a live desktop wallpaper: layered blue ridges, pines and broadleaf trees, mist, and a little cabin with smoke from its chimney. The sky follows the clock.

It runs on:

- **Linux**, as a KDE Plasma 6 wallpaper.
- **Windows**, in [Lively Wallpaper](https://www.rocksdanister.com/lively/) (free) or [Wallpaper Engine](https://www.wallpaperengine.io/).

This is a port of [smoky-mountain-backdrop](https://github.com/NerdyGriffin/claude-plugins/tree/main/plugins/smoky-mountain-backdrop), a backdrop for the Claude app. All of them show the same [scene](https://github.com/NerdyGriffin/smoky-mountain-scene); see its README for pictures and a full description.

## What it does

- The sun rises on the left at 6:00, stands top center at 12:00 and sets on the right at 18:00. The moon takes the same path through the night, in tonight's real phase.
- The sky, ridges and clouds blend from night through twilight, sunrise and golden hour to full day, and back in the evening. Stars, fireflies and the cabin's lamp fade in as it gets dark.
- The land follows the calendar: blossom in spring, deep green in summer, red and gold in autumn, snow in winter.
- Clouds, mist, snow, leaves, smoke, twinkling stars and fireflies all move on one beat, a whole picture-pixel at a time, checked on every frame of the screen. The picture is a stack of up to sixty small layers that the graphics card moves about, and each layer is drawn again at most once a minute. With animation off, it is one still picture redrawn once a minute, on the minute.
- Clouds, stars and fireflies land in new places each time the wallpaper starts.

## Install on KDE Plasma

```bash
git clone --recurse-submodules https://github.com/NerdyGriffin/smoky-mountain-wallpaper
cd smoky-mountain-wallpaper
./plasma/install.sh
```

Then right-click the desktop, choose **Desktop and Wallpaper**, and pick **Smoky Mountain** as the wallpaper type.

After updating an installed copy, restart the Plasma shell so it loads the new files. It keeps the old ones in memory otherwise, even if you switch to another wallpaper and back:

```bash
systemctl --user restart plasma-plasmashell.service
```

### On the lock screen

```bash
./plasma/install.sh --lock-screen
```

This installs it for you and sets it as the lock screen's wallpaper. You can also pick **Smoky Mountain** yourself under **Screen Locking**, **Configure Appearance** in System Settings, which is where its settings for the lock screen are.

### On the login screen

The login screen of Plasma Login Manager (not SDDM) can show it too:

```bash
./plasma/install.sh --login
```

This asks for `sudo`. The login screen runs as its own user and cannot read your home folder, so it gets its own copy in `/usr/local/share/plasma/wallpapers/`, and the `WallpaperPluginId` setting in `/etc/plasmalogin.conf` selects it. It shows from the next log out. Run the command again after an update, since this copy is separate from yours. To go back to the login background you had before:

```bash
sudo kwriteconfig6 --file /etc/plasmalogin.conf --group Greeter --key WallpaperPluginId --delete
```

```bash
sudo rm -r /usr/local/share/plasma/wallpapers/net.nerdygriffin.smokymountain
```

The Login Screen page of System Settings shows an empty **Wallpaper type**, because it only lists Plasma's own wallpaper types. The wallpaper's settings still appear below it. Choosing another type there and applying it replaces this one; run `./plasma/install.sh --login` again to get it back.

### Removing it

To remove it from your desktop:

```bash
kpackagetool6 --type Plasma/Wallpaper --remove net.nerdygriffin.smokymountain
```

## Install on Windows

Download a zip from the [latest release](https://github.com/NerdyGriffin/smoky-mountain-wallpaper/releases/latest), or [build both yourself](#building-the-windows-wallpapers).

- **Lively Wallpaper**: drag `smoky-mountain-lively-<version>.zip` onto the Lively window, or choose **Add Wallpaper** and open it. Lively keeps its own copy of a wallpaper's settings, so after updating to a version that changes them, reset them in the wallpaper's **Customise** panel.
- **Wallpaper Engine**: unzip `smoky-mountain-wallpaper-engine-<version>.zip` into a new folder under `wallpaper_engine\projects\myprojects` in your Steam library, then restart Wallpaper Engine. It shows up among your installed wallpapers.

Both apps pause the wallpaper by their own rules, such as when a game is full screen.

## Settings

Every host offers the same four, in the wallpaper's own settings (Plasma's wallpaper settings, Lively's **Customise**, Wallpaper Engine's properties panel):

- **Positioning**: crop the picture to fill the screen (the default), or fit the whole picture. The picture is 32:9, so a narrower screen crops its sides.
- **Motion**: untick **Animate the scene** for a still picture that changes once a minute. **Steps per minute** sets how fast things drift and fall when animated, from 1 to 240. Everything that moves does so in steps, one picture-pixel at a time for a cloud: 1 is the scene's own pace, one step a minute, and the default is 30, a step every two seconds.
- **Hemisphere**: **North** (the default) or **South**, which shifts the seasons by half a year and lights the moon from the other side.

## How it is put together

- `scene/` is the shared scene, a git submodule of [smoky-mountain-scene](https://github.com/NerdyGriffin/smoky-mountain-scene). Clone with `--recurse-submodules`, or run `git submodule update --init`. Dependabot opens a pull request for each new commit on its `main`; try that branch on each host before merging. Do not edit the scene here: anything a host needs goes into the scene as an option.
- `plasma/` is the Plasma host. `plasma/package/contents/ui/main.qml` asks the scene for the picture and shows it: as layers once a minute when animating (`layers()`), placing each on every frame with the scene's `place()`, or as one whole picture each minute when still (`frame()`). `plasma/install.sh` copies the scene into the package before installing it. The lock screen lets a wallpaper load pictures only from files, and these are made in memory, so there the same layers are painted shape by shape on a canvas instead.
- `windows/` is the Windows host, a web page for both apps. `windows/src/host.js` does what `main.qml` does, a function for a function, drawing each layer onto a small canvas; `windows/src/settings.js` passes each app's settings on to it. `windows/lively/` and `windows/wallpaper-engine/` hold what each app needs to know about the wallpaper and its settings.

### Building the Windows wallpapers

```powershell
pwsh windows/build.ps1
```

This needs only PowerShell. It makes `dist/lively/` and `dist/wallpaper-engine/`, and a zip of each. The apps open the page from a file, where a browser loads no modules, so the build turns the scene's `scene.mjs` into a plain script, `scene.js`. Pushing a tag such as `v0.11.0` builds both zips and attaches them to a release.

To look at the page in a browser, serve `dist/lively/` from a local web server and open `index.html`. `?at=2026-01-15T17:50` shows another moment, and `?fillMode=1`, `?hemisphere=south`, `?animate=0` and `?motionSpeed=120` set the settings.

## License

[MIT](LICENSE)
