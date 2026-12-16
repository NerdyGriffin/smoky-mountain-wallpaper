#!/bin/sh
# Install or upgrade the wallpaper for the current user, under
# ~/.local/share/plasma/wallpapers/.
set -e
cd "$(dirname "$0")"
# The scene is a submodule: fetch the version this commit names.
git submodule update --init
kpackagetool6 --type Plasma/Wallpaper --upgrade package 2>/dev/null ||
    kpackagetool6 --type Plasma/Wallpaper --install package
