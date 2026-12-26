#!/usr/bin/env bash
# Shared unsigned build on GitHub's Ubuntu runner.
set -euo pipefail
export JAVA_HOME="${JAVA_HOME_17_X64:?}"
export PATH="$JAVA_HOME/bin:$PATH"
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'build-tools;36.0.0' 'ndk;28.2.13676358' 'cmake;3.31.6'
bash android/probe/prepare.sh
pushd "$RUNNER_TEMP" >/dev/null
curl -fsSL --retry 3 https://downloads.gradle.org/distributions/gradle-8.13-bin.zip -o gradle.zip
echo '20f1b1176237254a6fc204d8434196fa11a4cfb387567519c61556e8710aed78  gradle.zip' | sha256sum -c -
unzip -q gradle.zip
popd >/dev/null
"$RUNNER_TEMP/gradle-8.13/bin/gradle" --no-daemon -p android/probe -PtouchLab assembleRelease
bash android/probe/verify.sh "$APK" release
