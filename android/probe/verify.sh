#!/usr/bin/env bash
# Inspect the actual package. Check both ZIP offsets and ELF load segments.
set -euo pipefail
apk=$(realpath "${1:?pass the probe APK}")
cd "$(dirname "$0")"
tools="${ANDROID_HOME:?}/build-tools/36.0.0"
"$tools/zipalign" -c -P 16 4 "$apk"
badging=$("$tools/aapt" dump badging "$apk")
mode=${2:-probe}
case "$mode" in
    probe) package=org.cajapersonal.runtimeprobe; version=0.1-probe ;;
    touch|release)
        package=com.santiagorodriguez.pikachuvolleyball
        version=$(node -p "require('../../package.json').version")
        if [[ $mode == touch ]]; then
            package+=.preview
            version+=-preview
        elif grep -q '^application-debuggable' <<< "$badging"; then
            echo "Release APK is debuggable" >&2
            exit 1
        fi
        grep -Fq "application-label:'Pikachu Volleyball'" <<< "$badging"
        ;;
    *) echo "Expected probe, touch or release" >&2; exit 2 ;;
esac
grep -Fq "launchable-activity: name='com.santiagorodriguez.pikachuvolleyball.ProbeActivity'" <<< "$badging"
grep -Fq "package: name='$package' versionCode='1' versionName='$version'" <<< "$badging"
grep -Fxq "sdkVersion:'26'" <<< "$badging"
grep -Fxq "targetSdkVersion:'36'" <<< "$badging"
if grep -q '^uses-permission' <<< "$badging"; then
    echo "Unexpected permission in runtime probe" >&2
    exit 1
fi
python3 - "$apk" "$mode" <<'PY'
from struct import unpack_from
from pathlib import Path
import sys
import zipfile
import json

with zipfile.ZipFile(sys.argv[1]) as package:
    files = package.namelist()
    if len(files) != len(set(files)):
        sys.exit('Duplicate APK entry')
    if 'classes.dex' not in files or not package.read('classes.dex').startswith(b'dex\n'):
        sys.exit('Missing or invalid classes.dex')
    machines = {'arm64-v8a': 183, 'x86_64': 62}
    libraries = {f'lib/{abi}/lib{name}.so': machine
                 for abi, machine in machines.items() for name in ('main', 'SDL3')}
    assets = {'assets/pulse.js', 'assets/QuickJS.txt', 'assets/SDL.txt'}
    sources = [Path('src/main/assets/pulse.js'), Path('.deps/licenses/QuickJS.txt'),
               Path('.deps/licenses/SDL.txt')]
    if sys.argv[2] != 'probe':
        sources.extend([Path('build/desktopAssets/touch.js'),
                        Path('build/desktopAssets/opening.bin'),
                        Path('../../src/resources/assets/images/sprite_sheet.png')])
        assets.add('assets/touch.js')
        assets.add('assets/opening.bin')
        opening = package.read('assets/opening.bin')
        fps, count = unpack_from('>HH', opening)
        if fps != 25 or count != 246:
            sys.exit('Unexpected title timing')
        with open('../../src/resources/assets/images/sprite_sheet.json') as source:
            atlas = json.load(source)['frames']
        def rect(name):
            sprite = atlas['messages/ja/' + name + '.png']['frame']
            return tuple(sprite[k] for k in ('x','y','w','h'))
        solo, local = rect('with_computer'), rect('with_friend')
        solo_count = 0
        offset = 4
        for frame in range(count):
            draws, = unpack_from('>H', opening, offset)
            offset += 2
            for _ in range(draws):
                x, y, w, h, _, _, dw, dh, alpha, tile = unpack_from('>10h', opening, offset)
                if (min(x, y, w, h, dw, dh, alpha) < 0 or x+w > 476 or y+h > 885
                        or alpha > 255 or tile not in (0, 1)):
                    sys.exit(f'Invalid opening sprite on frame {frame}')
                if (x,y,w,h) == local:
                    sys.exit('Local multiplayer appeared in Android title')
                if frame == count-1 and (x,y,w,h) == solo:
                    solo_count += 1
                offset += 20
        if solo_count != 1:
            sys.exit('Expected one solo choice in the final title frame')
        if offset != len(opening):
            sys.exit('Unexpected trailing title data')
        assets.add('assets/sprite_sheet.png')
        assets.add('assets/bgm.mp3')
        assets.update(f'assets/WAVE{n}_1.wav' for n in range(140,147))
        for path in assets:
            if path.endswith(('.wav', '.mp3')):
                if package.getinfo(path).compress_type != zipfile.ZIP_STORED:
                    sys.exit(f'Audio must support openFd: {path}')
                with open('../../src/resources/assets/sounds/' + path.split('/')[-1], 'rb') as source:
                    if source.read() != package.read(path):
                        sys.exit(f'Audio mismatch: {path}')
    if set(f for f in files if f.startswith(('lib/', 'assets/'))) != libraries.keys() | assets:
        sys.exit('Unexpected library or asset inventory')
    for source in sources:
        if not source.is_file():
            sys.exit(f'Missing reference file: {source}. Prepare dependencies and rebuild first.')
        if package.read('assets/' + source.name) != source.read_bytes():
            sys.exit(f'Packaged asset differs from reference: {source.name}')
    for path, machine in libraries.items():
        data = package.read(path)
        if data[:6] != b'\x7fELF\x02\x01' or unpack_from('<H', data, 18)[0] != machine:
            sys.exit(f'Incorrect architecture: {path}')
        start, = unpack_from('<Q', data, 32)
        size, count = unpack_from('<HH', data, 54)
        loads = 0
        for index in range(count):
            header = unpack_from('<IIQQQQQQ', data, start + index * size)
            if header[0] == 1:
                loads += 1
                if header[-1] < 16384 or (header[2] - header[3]) % 16384:
                    sys.exit(f'Invalid 16 KB alignment: {path}')
        if not loads:
            sys.exit(f'No loadable segments: {path}')
        print(f'{path}: {loads} aligned load segments')
PY
