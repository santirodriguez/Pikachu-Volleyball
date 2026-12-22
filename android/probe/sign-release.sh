#!/usr/bin/env bash
# Run only in a trusted, isolated signing step after release verification.
set +x
set -euo pipefail
umask 077
export LC_ALL=C
expected=79b30ab35e67d25cf1b00518740fdcd67019d2beb55c0f92d18d38894952ec1a
: "${PIKACHU_RELEASE_KEYSTORE_B64:?}" "${PIKACHU_RELEASE_STORE_PASSWORD:?}"
: "${PIKACHU_RELEASE_KEY_ALIAS:?}" "${PIKACHU_RELEASE_KEY_PASSWORD:?}"
[[ $PIKACHU_RELEASE_KEY_ALIAS == pikachuvolleyball ]] || exit 1
[[ $# == 2 && -f $1 && ! -e $2 && ! -L $2 ]] || exit 1
tools="${ANDROID_HOME:?}/build-tools/36.0.0"
work=$(mktemp -d "${RUNNER_TEMP:-/tmp}/volley.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
printf '%s' "$PIKACHU_RELEASE_KEYSTORE_B64" | base64 --decode > "$work/key.jks"
unset PIKACHU_RELEASE_KEYSTORE_B64
actual=$(keytool -exportcert -storetype JKS -keystore "$work/key.jks" \
    -alias "$PIKACHU_RELEASE_KEY_ALIAS" -storepass:env PIKACHU_RELEASE_STORE_PASSWORD |
    sha256sum | cut -d' ' -f1)
[[ $actual == "$expected" ]] || { echo 'Unexpected signing certificate' >&2; exit 1; }
"$tools/apksigner" sign --ks "$work/key.jks" --ks-key-alias "$PIKACHU_RELEASE_KEY_ALIAS" \
    --ks-pass env:PIKACHU_RELEASE_STORE_PASSWORD --key-pass env:PIKACHU_RELEASE_KEY_PASSWORD \
    --v4-signing-enabled false --out "$work/signed.apk" "$1"
unset PIKACHU_RELEASE_STORE_PASSWORD PIKACHU_RELEASE_KEY_PASSWORD
"$tools/apksigner" verify --verbose --print-certs "$work/signed.apk" > "$work/report"
grep -Fxq 'Number of signers: 1' "$work/report"
grep -Fxq "Signer #1 certificate SHA-256 digest: $expected" "$work/report"
grep -q '^Verified using v2 scheme .*: true$' "$work/report"
grep -q '^Verified using v3 scheme .*: true$' "$work/report"
"$tools/zipalign" -c -P 16 4 "$work/signed.apk"
(set -C; cat "$work/signed.apk" > "$2")
sha256sum "$2"
