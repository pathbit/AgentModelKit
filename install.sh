#!/usr/bin/env bash
set -euo pipefail
original_umask=$(umask)
umask 077

node_version=24.23.0
# A release writes its version and the SHA-256 of its package into the copy it publishes.
kit_version=
kit_digest=
releases=https://github.com/pathbit/AgentModelKit/releases
runtime_stage=
source_stage=
runtime_lock=

fail() {
  printf 'AgentModelKit: %s\n' "$*" >&2
  exit 1
}

cleanup() {
  if [[ -n $source_stage ]]; then rm -rf -- "$source_stage"; fi
  if [[ -n $runtime_stage ]]; then rm -rf -- "$runtime_stage"; fi
  if [[ -n $runtime_lock ]]; then rmdir -- "$runtime_lock" 2>/dev/null || true; fi
}

download() {
  local url=$1 output=$2
  if command -v curl >/dev/null 2>&1; then
    curl -q --proto '=https' --proto-redir '=https' --tlsv1.2 --location --fail --silent --show-error \
      --retry 2 --connect-timeout 10 --max-time 180 --output "$output" "$url"
  elif command -v wget >/dev/null 2>&1; then
    wget --https-only --no-config --timeout=30 --tries=3 --quiet --output-document="$output" "$url"
  else
    fail "Download requires curl or wget."
  fi
}

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum < "$1"
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 < "$1"
  else
    fail "SHA-256 verification requires shasum or sha256sum."
  fi
}

bootstrap_node() {
  local os arch platform digest asset runtime attempts lock hash
  os=$(uname -s)
  arch=$(uname -m)
  case "$os:$arch" in
    Darwin:arm64) platform=darwin-arm64; digest=fceeebf57c1f4f18aa6aa92114e60e3a55fa8a31210fffac52a2886b24a957c6 ;;
    Darwin:x86_64) platform=darwin-x64; digest=fea7684ed898b204119a840a8283e7062eb61c5a185c1965996d2ebfc36ef666 ;;
    Linux:aarch64|Linux:arm64) platform=linux-arm64; digest=bf65da170e4379961830989f2ae8e56cc537797ff836568da955ea66a267a7fd ;;
    Linux:x86_64) platform=linux-x64; digest=87245483164e626bcc267117435d5642609c53df37a26cc51d9545cc9956b49a ;;
    Linux:ppc64le) platform=linux-ppc64le; digest=68b988713e82647db13cfd151554c4750839746a5bba48c52371051e0c358d8b ;;
    Linux:s390x) platform=linux-s390x; digest=76cce1c97eef36d90c92d108a99fc298731f61230912f6fe1320f9a585b894b6 ;;
    *) fail "Automatic Node.js installation is unavailable on $os $arch. Put Node.js 18+ on PATH." ;;
  esac
  if [[ $platform == linux-x64 && -e /lib/ld-musl-x86_64.so.1 ]]; then
    platform=linux-x64-musl
    digest=28d0aaedbfc74d2ffb543d98d6fe1f012d1ffbe3fa42f96761a566c70f566f80
  elif [[ $platform == linux-arm64 && -e /lib/ld-musl-aarch64.so.1 ]]; then
    fail "No official Node.js $node_version archive is available for ARM64 Linux with musl. Put Node.js 18+ on PATH."
  fi
  asset="node-v$node_version-$platform"
  runtime="$cache/$asset"
  lock="$runtime.lock"
  attempts=0
  while ! mkdir -- "$lock" 2>/dev/null; do
    attempts=$((attempts + 1))
    [[ $attempts -lt 120 ]] || fail "The Node.js cache is busy at $lock. Check whether another installer is running."
    sleep 1
  done
  runtime_lock=$lock
  if [[ ! -e $runtime && ! -L $runtime ]]; then
    runtime_stage=$(mktemp -d "$cache/.node.XXXXXXXX")
    printf 'AgentModelKit: downloading Node.js %s LTS for %s.\n' "$node_version" "$platform" >&2
    download "https://nodejs.org/dist/v$node_version/$asset.tar.gz" "$runtime_stage/node.tar.gz" ||
      fail "Could not download Node.js from nodejs.org."
    hash=$(sha256 "$runtime_stage/node.tar.gz") || fail "Could not read the Node.js archive checksum."
    [[ ${hash%% *} == "$digest" ]] || fail "Node.js archive SHA-256 did not match. It was not extracted."
    tar -xzf "$runtime_stage/node.tar.gz" -C "$runtime_stage"
    [[ -x $runtime_stage/$asset/bin/node ]] || fail "The Node.js archive did not contain Node.js."
    mv -- "$runtime_stage/$asset" "$runtime"
  fi
  [[ -d $runtime && ! -L $runtime ]] || fail "The Node.js cache is not an ordinary directory at $runtime."
  node_exe="$runtime/bin/node"
  "$node_exe" --version >/dev/null ||
    fail "The cached Node.js could not run. Check platform compatibility or choose a fresh AMK_BOOTSTRAP_CACHE."
  export PATH="$runtime/bin:$PATH"
  if [[ -n $runtime_stage ]]; then
    rm -rf -- "$runtime_stage"
    runtime_stage=
  fi
  rmdir -- "$runtime_lock"
  runtime_lock=
}

is_source() {
  [[ -f $1/src/agentmodelkit.mjs && -f $1/package.json ]]
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
unset CDPATH TAR_OPTIONS

kit=
if [[ ${1:-} == --source ]]; then
  [[ $# -ge 2 ]] || fail "Pass a checkout directory after --source."
  kit=$(cd -- "$2" && pwd -P) || fail "Could not open source directory: $2"
  is_source "$kit" || fail "No AgentModelKit source found at $kit."
  shift 2
elif [[ -n ${BASH_SOURCE[0]:-} ]]; then
  adjacent=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
  if is_source "$adjacent"; then kit=$adjacent; fi
fi
if [[ ${1:-} == -- ]]; then shift; fi
[[ -n $kit || -n $kit_version ]] ||
  fail "This copy installs no release. Use $releases/latest/download/install.sh, or pass --source with a checkout."

cache=${AMK_BOOTSTRAP_CACHE:-${XDG_CACHE_HOME:-${HOME:?HOME is required to locate the AgentModelKit cache}/.cache}/agentmodelkit}
node_exe=$(command -v node || true)
if [[ -z $node_exe ]] || ! "$node_exe" -e 'process.exit(Number(process.versions.node.split(".")[0]) < 18 ? 1 : 0)' >/dev/null 2>&1; then
  mkdir -p -- "$cache"
  bootstrap_node
fi

if [[ -z $kit ]]; then
  mkdir -p -- "$cache"
  source_stage=$(mktemp -d "$cache/.source.XXXXXXXX")
  printf 'AgentModelKit: downloading release %s from GitHub.\n' "$kit_version" >&2
  download "$releases/download/v$kit_version/agentmodelkit-$kit_version.tgz" "$source_stage/kit.tgz" ||
    fail "Could not download AgentModelKit $kit_version from GitHub."
  hash=$(sha256 "$source_stage/kit.tgz") || fail "Could not read the package checksum."
  [[ ${hash%% *} == "$kit_digest" ]] || fail "The AgentModelKit $kit_version package SHA-256 did not match. It was not extracted."
  mkdir -- "$source_stage/package"
  tar -xzf "$source_stage/kit.tgz" -C "$source_stage/package" --strip-components=1
  kit="$source_stage/package"
  is_source "$kit" || fail "The downloaded package did not contain AgentModelKit."
fi
umask "$original_umask"

if [[ $# == 0 ]]; then
  if [[ -t 0 && -t 1 ]]; then
    set -- init
  elif [[ -t 1 ]] && ( : < /dev/tty ) 2>/dev/null; then
    "$node_exe" "$kit/src/agentmodelkit.mjs" init < /dev/tty
    exit $?
  else
    set -- --help
  fi
fi
"$node_exe" "$kit/src/agentmodelkit.mjs" "$@"
