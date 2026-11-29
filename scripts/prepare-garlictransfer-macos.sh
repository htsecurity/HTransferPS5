#!/bin/bash
set -euo pipefail

usage() {
  printf '%s\n' 'Uso: scripts/prepare-garlictransfer-macos.sh RUTA_AL_DMG_OFICIAL' \
    'Comprueba la imagen oficial de GarlicTransfer 0.4.5 y prepara una copia en el directorio actual.'
}

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

if [[ $# == 1 && ( $1 == -h || $1 == --help ) ]]; then
  usage
  exit 0
fi
if [[ $# != 1 ]]; then
  usage >&2
  exit 2
fi
[[ "$(/usr/bin/uname -s)" == Darwin ]] || fail 'Este script requiere macOS.'

case "$1" in
  /*) dmg="$1" ;;
  *) dmg="$PWD/$1" ;;
esac
[[ -f "$dmg" && -r "$dmg" && "$dmg" == *.dmg ]] || fail 'Selecciona un archivo DMG legible.'

app_id='com.earthonion.garlictransfer'
version='0.4.5'
# https://github.com/earthonion/GarlicTransfer/releases/expanded_assets/v0.4.5
official_digest='9aa81e2d96fa3117e9acb059ca2e3719957067087e5e68379a066365d8f6b68f'
usage_key='NSLocalNetworkUsageDescription'
usage_text='GarlicTransfer necesita acceso a la red local para comunicarse con tu consola y transferir tus partidas.'
work_dir=$(/usr/bin/mktemp -d "${TMPDIR:-/tmp}/htransfer-dmg.XXXXXXXX")
image="$work_dir/GarlicTransfer.dmg"
mount_dir="$work_dir/volume"
output_dir=''
mounted=0

cleanup() {
  if [[ "$mounted" == 1 ]] && ! /usr/bin/hdiutil detach "$mount_dir" >/dev/null; then
    printf 'La imagen sigue montada en %s. Expúlsala desde Finder.\n' "$mount_dir" >&2
  else
    /bin/rm -rf -- "$work_dir"
  fi
  if [[ -n "$output_dir" ]]; then
    /bin/rm -rf -- "$output_dir"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

/usr/bin/ditto --rsrc --extattr --qtn --acl "$dmg" "$image"
[[ -f "$image" && ! -L "$image" ]] || fail 'No se pudo preparar una copia del archivo DMG.'
digest=$(/usr/bin/shasum -a 256 < "$image")
[[ "${digest%% *}" == "$official_digest" ]] ||
  fail "El SHA-256 no corresponde a la imagen oficial de GarlicTransfer $version."

/bin/mkdir "$mount_dir"
/usr/bin/hdiutil attach -readonly -nobrowse -noautoopen -mountpoint "$mount_dir" "$image" >/dev/null
mounted=1
source_app="$mount_dir/GarlicTransfer.app"
source_plist="$source_app/Contents/Info.plist"
source_executable="$source_app/Contents/MacOS/GarlicTransfer"

plist_string() {
  /usr/bin/plutil -extract "$2" raw -expect string -o - -- "$1"
}

[[ -d "$source_app" && ! -L "$source_app" && -f "$source_plist" && ! -L "$source_plist" &&
  -f "$source_executable" && -x "$source_executable" && ! -L "$source_executable" ]] ||
  fail 'La imagen no contiene un paquete de aplicación válido.'
[[ "$(plist_string "$source_plist" CFBundleIdentifier)" == "$app_id" &&
  "$(plist_string "$source_plist" CFBundleExecutable)" == GarlicTransfer &&
  "$(plist_string "$source_plist" CFBundlePackageType)" == APPL &&
  "$(plist_string "$source_plist" CFBundleShortVersionString)" == "$version" ]] ||
  fail 'La identidad o la versión del paquete no coincide con la imagen oficial.'

output_dir=$(/usr/bin/mktemp -d "$PWD/GarlicTransfer-prepared.XXXXXXXX")
prepared_app="$output_dir/GarlicTransfer.app"
prepared_plist="$prepared_app/Contents/Info.plist"
/usr/bin/ditto --rsrc --extattr --qtn --acl "$source_app" "$prepared_app"

quarantine=$(/usr/bin/xattr -px com.apple.quarantine "$prepared_app" 2>/dev/null || true)
if [[ -z "$quarantine" ]]; then
  quarantine=$(/usr/bin/xattr -px com.apple.quarantine "$image" 2>/dev/null || true)
fi

usage_description=$(plist_string "$prepared_plist" "$usage_key" 2>/dev/null || true)
signature=$(/usr/bin/codesign --display --verbose=2 "$prepared_app" 2>&1 || true)
if [[ ! "$usage_description" =~ [^[:space:]] || $'\n'"$signature"$'\n' != *$'\n'"Identifier=$app_id"$'\n'* ]]; then
  if [[ $'\n'"$signature"$'\n' != *$'\nSignature=adhoc\n'* ]]; then
    fail 'El paquete no tiene la firma ad hoc esperada. Usa el instalador oficial.'
  fi
  if [[ ! "$usage_description" =~ [^[:space:]] ]]; then
    /usr/bin/plutil -replace "$usage_key" -string "$usage_text" -- "$prepared_plist"
  fi
  /usr/bin/codesign --force --sign - --identifier "$app_id" \
    --preserve-metadata=entitlements,flags,runtime "$prepared_app"
fi
/usr/bin/codesign --verify --deep --strict --test-requirement "=identifier \"$app_id\"" "$prepared_app"
usage_description=$(plist_string "$prepared_plist" "$usage_key")
[[ "$usage_description" =~ [^[:space:]] ]] || fail 'No se pudo validar la descripción de acceso a la red local.'

if [[ -n "$quarantine" ]]; then
  copy_quarantine=$(/usr/bin/xattr -px com.apple.quarantine "$prepared_app" 2>/dev/null || true)
  if [[ "$copy_quarantine" != "$quarantine" ]]; then
    /usr/bin/xattr -wx com.apple.quarantine "$quarantine" "$prepared_app"
  fi
fi
/usr/bin/hdiutil detach "$mount_dir" >/dev/null
mounted=0
output_dir=''
printf 'Copia preparada en %s\n' "$prepared_app"
