#!/bin/sh
# Install or upgrade the wallpaper for the current user, under
# ~/.local/share/plasma/wallpapers/.
set -e
cd "$(dirname "$0")"
# The scene is a submodule at the top of the repository, shared by every host: fetch
# the version this commit names, and put a copy where the package imports it from.
git -C .. submodule update --init
mkdir -p package/contents/ui/scene
cp ../scene/scene.mjs package/contents/ui/scene/
kpackagetool6 --type Plasma/Wallpaper --upgrade package 2>/dev/null ||
    kpackagetool6 --type Plasma/Wallpaper --install package
