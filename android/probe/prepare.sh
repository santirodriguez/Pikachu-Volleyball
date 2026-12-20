#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .deps/licenses
cd .deps
fetch() {
    if [[ ! -f $1 ]]; then
        curl -fsSL --retry 3 "$3" -o "$1.part"
        mv "$1.part" "$1"
    fi
    printf '%s  %s\n' "$2" "$1" | sha256sum -c -
}
fetch sdl.tgz 7322236cd12090c3eb40b9728be4d49c76f66ad17d04369584d4ecad5cf77c68 \
    https://www.libsdl.org/release/SDL3-3.4.16.tar.gz
fetch quickjs.tar.xz b376e839b322978313d929fd20663b11ba58b75df5a46c126dd19ea2fa70ad2a \
    https://bellard.org/quickjs/quickjs-2026-06-04.tar.xz
mkdir -p sdl quickjs
tar -xzf sdl.tgz --strip-components=1 -C sdl
tar -xJf quickjs.tar.xz --strip-components=1 -C quickjs
cp sdl/LICENSE.txt licenses/SDL.txt
cp quickjs/LICENSE licenses/QuickJS.txt
