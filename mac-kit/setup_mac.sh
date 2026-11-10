#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../phaseD/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Run via laptop.mjs setup. No account login and no credential transfer here.
set -euo pipefail
umask 077
KIT=$(cd "$(dirname "$0")" && pwd -P)
WORK="$HPW_WORK"
REPO="$HPW_REPO"
BUNDLE=${1:-"$KIT/incoming/bootstrap.bundle"}
[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo 'Requires native Apple Silicon macOS (not Rosetta)' >&2; exit 2; }
[[ $(id -u) != 0 ]] || { echo 'Run as the owner/user, not root' >&2; exit 2; }
rm -f "$KIT/ready.json"

# A watchdog is used BEFORE Homebrew/coreutils exists. It kills only this run's
# process tree; never killall/pkill by application name.
bounded() {
  local seconds=$1; shift
  "$@" & local command_pid=$!
  (
    sleep "$seconds"
    kill_descendants() {
      local parent=$1 child
      for child in $(/usr/bin/pgrep -P "$parent" 2>/dev/null || true); do kill_descendants "$child"; done
      kill -KILL "$parent" 2>/dev/null || true
    }
    kill_descendants "$command_pid"
  ) & local timer_pid=$!
  local rc=0
  wait "$command_pid" || rc=$?
  # Reap the watchdog's sleep as well.
  local sleeper
  for sleeper in $(/usr/bin/pgrep -P "$timer_pid" 2>/dev/null || true); do kill "$sleeper" 2>/dev/null || true; done
  kill "$timer_pid" 2>/dev/null || true
  wait "$timer_pid" 2>/dev/null || true
  return "$rc"
}
fetch() { bounded 180 /usr/bin/curl --fail --location --proto '=https' --tlsv1.2 --connect-timeout 15 --max-time 170 --retry 2 "$@"; }

/usr/bin/xcode-select -p >/dev/null 2>&1 || { echo 'OWNER_ACTION: finish xcode-select --install on the Mac, then rerun setup' >&2; exit 3; }
mkdir -p "$WORK" "$KIT/incoming" "$WORK/macq/jobs" "$WORK/macq/wt" "$WORK/jobs-out" "$WORK/tmp" "$WORK/.locks" "$HOME/Applications" "$HOME/.local/bin"
[[ -x "$HPW_BREW_PREFIX/bin/brew" ]] || { echo 'OWNER_ACTION: install Homebrew first' >&2; exit 3; }
eval "$(/opt/homebrew/bin/brew shellenv)"
export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1
bounded 1800 brew install node@24 git bash coreutils gnu-sed findutils grep gawk gnu-tar cmake
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:$HOME/.local/bin:$PATH"
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]] || { echo 'Node 24 is required' >&2; exit 4; }
# gltfpack/meshoptimizer has no Homebrew core formula (both APIs returned 404).
# Build the pinned upstream MIT release with Apple's native arm64 compiler.
if [[ ! -x "$HOME/.local/bin/gltfpack" ]] || ! bounded 10 "$HOME/.local/bin/gltfpack" -v 2>&1 | /usr/bin/grep -q '1\.3'; then
  SRC="$KIT/incoming/meshoptimizer-1.3.tar.gz"
  fetch https://github.com/zeux/meshoptimizer/releases/download/v1.3/meshoptimizer-1.3.tar.gz -o "$SRC"
  printf '%s  %s\n' d50a0b5e1323ba4379cdb32f89436c20652b7393445f8e18c88ae64445b67b77 "$SRC" | /usr/bin/shasum -a 256 -c -
  mkdir -p "$KIT/incoming/meshoptimizer-src"
  bounded 30 /usr/bin/tar -xzf "$SRC" -C "$KIT/incoming/meshoptimizer-src" --strip-components=1
  bounded 120 cmake -S "$KIT/incoming/meshoptimizer-src" -B "$KIT/incoming/meshoptimizer-build" -DCMAKE_BUILD_TYPE=Release -DCMAKE_OSX_ARCHITECTURES=arm64 -DMESHOPT_BUILD_GLTFPACK=ON
  bounded 600 cmake --build "$KIT/incoming/meshoptimizer-build" --target gltfpack --parallel 8
  /usr/bin/install -m 755 "$KIT/incoming/meshoptimizer-build/gltfpack" "$HOME/.local/bin/gltfpack"
fi
if [[ ! -d "$HOME/Applications/Google Chrome.app" && ! -d '/Applications/Google Chrome.app' ]]; then
  bounded 1200 brew install --cask --appdir="$HOME/Applications" google-chrome
fi

# Pin 5.2, even when Homebrew's current Blender cask moves to 5.3+.
BLENDER="$HOME/Applications/Blender-5.2.app/Contents/MacOS/Blender"
if [[ ! -x "$BLENDER" ]] || ! bounded 30 "$BLENDER" --version | /usr/bin/grep -q '^Blender 5\.2\.'; then
  DMG="$KIT/incoming/blender-5.2.3-macos-arm64.dmg"
  fetch https://download.blender.org/release/Blender5.2/blender-5.2.3-macos-arm64.dmg -o "$DMG"
  printf '%s  %s\n' acc05374485a272342d4b323c15ac01953e7f697da2f1bad8af9c3bf087267a4 "$DMG" | /usr/bin/shasum -a 256 -c -
  MOUNT="$KIT/incoming/blender-mount"
  mkdir -p "$MOUNT"
  cleanup_dmg() { bounded 30 /usr/bin/hdiutil detach "$MOUNT" >/dev/null 2>&1 || true; }
  trap cleanup_dmg EXIT
  bounded 90 /usr/bin/hdiutil attach "$DMG" -nobrowse -readonly -mountpoint "$MOUNT"
  bounded 240 /usr/bin/ditto "$MOUNT/Blender.app" "$HOME/Applications/Blender-5.2.app"
  cleanup_dmg
  trap - EXIT
fi
ln -sfn "$BLENDER" "$HOME/.local/bin/blender"

# Versions match the inspected host/box tooling. Native arm64 npm distributions.
if [[ $(codex --version 2>/dev/null || true) != *'0.162.1'* ]]; then bounded 600 npm install -g @openai/codex@0.162.1; fi
if [[ $(claude --version 2>/dev/null || true) != *'2.1.302'* ]]; then bounded 600 npm install -g @anthropic-ai/claude-code@2.1.302; fi
bounded 600 npm install --prefix "$KIT/runtime" --ignore-scripts --no-audit --no-fund playwright-core@1.48.2 esbuild@0.28.2

bounded 3600 node "$KIT/sync_repo.mjs" --repo "$REPO" --bundle "$BUNDLE"
# Never reset or change the owner's checkout. Mac jobs use fresh worktrees only.
mkdir -p "$WORK/macq/hooks"
printf '#!/bin/sh\necho "Mac lane: push is disabled" >&2\nexit 1\n' > "$WORK/macq/hooks/pre-push"
chmod 755 "$WORK/macq/hooks/pre-push"
git -C "$REPO" config core.hooksPath "$WORK/macq/hooks"
git -C "$REPO" config user.name 'HP Mac Host'
git -C "$REPO" config user.email 'mac-host@localhost'
git -C "$REPO" config core.autocrlf false
git -C "$REPO" config protocol.ext.allow never
echo 'OWNER_ACTION: log in to Codex/Claude using the homes configured by phaseD/env.sh'
if [[ -f "$KIT/primer/test_select.mjs" ]]; then cp "$KIT/primer/test_select.mjs" "$WORK/box-attach/primer/test_select.mjs"; fi
CHROME="$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
[[ -x "$CHROME" ]] || CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
cat > "$KIT/mac.env" <<'EOF'
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../phaseD" && pwd -P)/env.sh"
EOF
chmod 600 "$KIT/mac.env"

PLIST="$HOME/Library/LaunchAgents/vn.hpworld.caffeinate.plist"
mkdir -p "$HOME/Library/LaunchAgents" "$WORK/macq/logs"
cat > "$KIT/incoming/caffeinate.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>vn.hpworld.caffeinate</string>
<key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>-ims</string></array>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
<key>StandardErrorPath</key><string>$WORK/macq/logs/caffeinate.err.log</string>
</dict></plist>
EOF
bounded 10 /usr/bin/plutil -lint "$KIT/incoming/caffeinate.plist"
DOMAIN="gui/$(id -u)"
if ! /usr/bin/cmp -s "$KIT/incoming/caffeinate.plist" "$PLIST"; then
  bounded 15 /bin/launchctl bootout "$DOMAIN/vn.hpworld.caffeinate" >/dev/null 2>&1 || true
  cp "$KIT/incoming/caffeinate.plist" "$PLIST"
fi
bounded 15 /bin/launchctl print "$DOMAIN/vn.hpworld.caffeinate" >/dev/null 2>&1 || bounded 15 /bin/launchctl bootstrap "$DOMAIN" "$PLIST"
bounded 15 /bin/launchctl kickstart "$DOMAIN/vn.hpworld.caffeinate"
source "$KIT/mac.env"
bounded 30 node "$KIT/remote_mac.mjs" installed
echo 'SETUP_OK; owner can now sign in to the two accounts. Then run CHECKLIST.md.'
# No Docker: inspected hp-box:1 and :2 are linux/amd64, SwiftShader only.
