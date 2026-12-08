#!/usr/bin/env bash
# Runs the realm tests with Gno v1.8.0 (the version Onyx runs).
#
#   scripts/test.sh [gno test args]        e.g. scripts/test.sh -v -run B14
#
# GNOROOT and a gno binary on PATH are enough. On the development PC the files
# are copied to the system disk first, because the project drive is slow:
# set BV_WORK to a folder that holds gnotest/bin/gno.exe and gnotest/gnoroot.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
src="$root/contracts"

if [ -n "${BV_WORK:-}" ]; then
  export GNOROOT="$BV_WORK/gnotest/gnoroot" GNOHOME="$BV_WORK/gnotest/gnohome"
  export PATH="$(cygpath -u "$BV_WORK/gnotest/bin"):$PATH"
  run="$BV_WORK/run/contracts"
  rm -rf "${BV_WORK:?}/run/contracts" && mkdir -p "$BV_WORK/run" && cp -r "$src" "$run"
  # The workspace loader on Windows does not find outside packages by itself.
  for dep in nt/avl nt/testutils nt/uassert nt/ufmt onbloc/diff; do
    mkdir -p "$run/_deps/$dep"
    cp -r "$GNOROOT/examples/gno.land/p/$dep/v0" "$run/_deps/$dep/v0"
    rm -rf "$run/_deps/$dep/v0/filetests"
  done
  src="$run"
fi

cd "$src/r/bountyvault"
gno test . "$@"
