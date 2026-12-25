#!/usr/bin/env bash
# Keep all candidate bytes on a single ephemeral CI runner.
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD/build/linux-preflight"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"
revision="$(git rev-parse HEAD)"
printf 'Linux preflight for `%s`\n\n' "$revision" >> "$summary"

for variant in a b; do
  echo "::group::Native build $variant"
  PV_NATIVE_RELEASE_ROOT="$root/$variant" bash scripts/build-native-appimage.sh
  echo '::endgroup::'
  grep -Fxq "source_head_sha=$revision" "$root/$variant/evidence/summary.txt"
done

name=Pikachu-Volleyball-Native-x86_64.AppImage
app="$root/a/$name"
test -x "$app"
test -s "$app"
cmp "$app" "$root/b/$name"
digest="$(sha256sum "$app" | cut -d' ' -f1)"
printf -- '- Identical builds: `%s`\n' "$digest" | tee -a "$summary"
grep -Fxq 'direct_appimage_self_test=PASS' "$root/a/evidence/summary.txt"
echo '- Direct FUSE launch passed' >> "$summary"
dbus-run-session -- env PV_PHASE5_NATIVE_ROOT="$root/a" \
  bash scripts/run-phase5-production-accessibility.sh
grep -Fxq 'production_atspi_gate=PASS' "$root/a/evidence/production-atspi-summary.txt"
echo '- AT-SPI passed' >> "$summary"

check_distribution() {
  local base="$1" install="$2" image
  # Supply only a Dockerfile on stdin. The build has no repository context.
  image="$(printf 'FROM %s\nRUN %s\n' "$base" "$install" | docker build -q -)" || return 1
  docker run --rm -i --network none --mount "type=bind,src=$app,dst=/candidate,readonly" \
    --entrypoint /bin/bash "$image" -s -- "$digest" <<'SMOKE' || return 1
set -euo pipefail
printf '%s  /candidate\n' "$1" | sha256sum -c -
Xvfb :99 -screen 0 1024x768x24 -nolisten tcp >/tmp/xvfb.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..50}; do
  if [[ -S /tmp/.X11-unix/X99 ]]; then break; fi
  sleep 0.1
done
test -S /tmp/.X11-unix/X99 || { cat /tmp/xvfb.log; exit 1; }
APPIMAGE_EXTRACT_AND_RUN=1 timeout 45 env DISPLAY=:99 SDL_AUDIODRIVER=dummy \
  SDL_RENDER_DRIVER=software /candidate --self-test | tee /tmp/results
for check in native_host_self_test native_graphics_bridge native_audio_mixer native_preferences_store; do
  grep -Fxq "$check=PASS" /tmp/results
done
SMOKE
}

failed=0
for base in debian:12 ubuntu:22.04 ubuntu:24.04 fedora:44 opensuse/leap:16.0; do
  case "$base" in
    debian:*|ubuntu:*) install='apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends xvfb ca-certificates' ;;
    fedora:*) install='dnf install -y xorg-x11-server-Xvfb ca-certificates' ;;
    opensuse/*) install='zypper --non-interactive install xorg-x11-server-Xvfb ca-certificates' ;;
    *) exit 1 ;;
  esac
  echo "::group::$base"
  if check_distribution "$base" "$install"; then
    echo "- $base passed" >> "$summary"
  else
    echo "- $base failed" >> "$summary"
    failed=1
  fi
  echo '::endgroup::'
done
exit "$failed"
