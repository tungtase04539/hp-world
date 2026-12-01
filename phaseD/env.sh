#!/bin/bash
# Source in Bash. All path defaults live in env.mjs; never inspect auth homes.
_hpw_env_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
_hpw_exports=$(node "$_hpw_env_dir/env.mjs" --shell) || { return 1 2>/dev/null || exit 1; }
eval "$_hpw_exports"
unset _hpw_exports _hpw_env_dir
# Git Bash scripts require GNU semantics and Bash >=4 (associative arrays).
PATH="$HPW_BREW_PREFIX/bin:$PATH"
for _hpw_tool in coreutils gnu-sed findutils grep gawk gnu-tar; do
  PATH="$HPW_BREW_PREFIX/opt/$_hpw_tool/libexec/gnubin:$PATH"
done
export PATH
unset _hpw_tool
_hpw_hook=$(node --input-type=module -e 'import {pathToFileURL} from "node:url"; console.log(pathToFileURL(process.argv[1]).href)' "$HPW_KIT/mac_compat.mjs") || { return 1 2>/dev/null || exit 1; }
case " ${NODE_OPTIONS:-} " in *"mac_compat.mjs"*) ;; *) export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=$_hpw_hook";; esac
unset _hpw_hook
hpw_sys() { node "$HPW_SCRIPT_PD/sys.mjs" "$@"; }
