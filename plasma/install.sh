#!/bin/sh
# Install or upgrade the wallpaper. Run with --help for the options.
set -e
cd "$(dirname "$0")"
id=net.nerdygriffin.smokymountain

usage() {
    cat <<EOF
Usage: ./plasma/install.sh [OPTION]

Install or upgrade the Smoky Mountain wallpaper for KDE Plasma 6.

With no option, install it for the current user, under
~/.local/share/plasma/wallpapers/. Pick it afterwards under
Desktop and Wallpaper.

Options:
      --lock-screen  install it for the current user and set it as the
                     lock screen's wallpaper
      --login        install it for the login screen (Plasma Login Manager,
                     not SDDM) and set it as its wallpaper; asks for sudo
  -h, --help         show this help
EOF
}

case "${1:-}" in
    "" | --lock-screen | --login) ;;
    -h | --help)
        usage
        exit 0
        ;;
    *)
        echo "install.sh: unknown option: $1" >&2
        usage >&2
        exit 2
        ;;
esac
if [ $# -gt 1 ]; then
    echo "install.sh: one option at a time" >&2
    exit 2
fi

# The scene is a submodule at the top of the repository, shared by every host: fetch
# the version this commit names, and put a copy where the package imports it from.
git -C .. submodule update --init
mkdir -p package/contents/ui/scene
cp ../scene/scene.mjs package/contents/ui/scene/

if [ "${1:-}" = "--login" ]; then
    # The login screen runs as its own user and cannot read a home folder, so it
    # gets its own copy where every user can read it. /usr/local/share is used
    # because /usr/share is read-only on atomic systems.
    dest=/usr/local/share/plasma/wallpapers/$id
    conf=/etc/plasmalogin.conf
    if [ ! -e /usr/bin/plasma-login-wallpaper ] && ! command -v plasma-login-wallpaper >/dev/null; then
        echo "install.sh: Plasma Login Manager is not installed here; nothing done." >&2
        exit 1
    fi
    sudo rm -rf "$dest"
    sudo mkdir -p "$dest"
    sudo cp -r package/. "$dest"
    # Leave out any hidden files, as kpackagetool6 does.
    sudo find "$dest" -mindepth 1 -name '.*' -prune -exec rm -rf {} +
    sudo chmod -R u=rwX,go=rX "$dest"
    # The setting goes in the main file, the one System Settings writes. A file in
    # /etc/plasmalogin.conf.d is not enough: the login manager reads the distribution's
    # defaults after it, so a distribution that names a wallpaper there would win.
    sudo kwriteconfig6 --file "$conf" --group Greeter --key WallpaperPluginId "$id"
    sudo chmod 644 "$conf"
    # Earlier versions of this script wrote the setting here.
    sudo rm -f /etc/plasmalogin.conf.d/10-smoky-mountain.conf
    echo "Installed to $dest and selected in $conf."
    echo "The login screen shows it from the next log out."
    echo "To undo:"
    echo "  sudo kwriteconfig6 --file $conf --group Greeter --key WallpaperPluginId --delete"
    echo "  sudo rm -r $dest"
    exit 0
fi

kpackagetool6 --type Plasma/Wallpaper --upgrade package 2>/dev/null ||
    kpackagetool6 --type Plasma/Wallpaper --install package

if [ "${1:-}" = "--lock-screen" ]; then
    kwriteconfig6 --file kscreenlockerrc --group Greeter --key WallpaperPlugin "$id"
    echo "Set as the lock screen's wallpaper; it shows the next time the screen locks."
    echo "To change it: System Settings, Screen Locking, Configure Appearance."
fi
