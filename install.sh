#!/bin/sh
# Install or upgrade the wallpaper.
#
#   ./install.sh           for the current user, under ~/.local/share/plasma/wallpapers/
#   ./install.sh --login   for the login screen (Plasma Login Manager); asks for sudo
set -e
cd "$(dirname "$0")"
id=net.nerdygriffin.smokymountain

# The scene is a submodule: fetch the version this commit names.
git submodule update --init

if [ "$1" = "--login" ]; then
    # The login screen runs as its own user and cannot read a home folder, so it
    # gets its own copy where every user can read it. /usr/local/share is used
    # because /usr/share is read-only on atomic systems.
    dest=/usr/local/share/plasma/wallpapers/$id
    conf=/etc/plasmalogin.conf.d/10-smoky-mountain.conf
    sudo rm -rf "$dest"
    sudo mkdir -p "$dest"
    sudo cp -r package/. "$dest"
    # Leave out the scene's hidden files (.git, .github), as kpackagetool6 does.
    sudo find "$dest" -mindepth 1 -name '.*' -prune -exec rm -rf {} +
    sudo chmod -R u=rwX,go=rX "$dest"
    if [ ! -e "$conf" ]; then
        printf '[Greeter]\nWallpaperPluginId=%s\n' "$id" | sudo tee "$conf" >/dev/null
    fi
    echo "Installed to $dest; the login screen shows it from the next log out."
    echo "To undo: sudo rm -r $dest $conf"
    exit 0
fi

kpackagetool6 --type Plasma/Wallpaper --upgrade package 2>/dev/null ||
    kpackagetool6 --type Plasma/Wallpaper --install package
