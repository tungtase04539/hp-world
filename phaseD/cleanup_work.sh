#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# cleanup_work.sh — rules for files the agent pipeline generates (owner, 30/10/2026:
# "có quy tắc rõ ràng cái gì không cần dùng nữa trong quá trình code sinh ra thì xóa đi").
# Removes only regenerable pipeline output. It never touches the user's own files or apps.
# Called at the end of merge_batch.sh and ship_*.sh, and before launching agents (ramgate).
#   R1 worktree of a branch already merged into noibo (or the old tonghop), or listed in SUPERSEDED → remove
#      (skipped if an agent is running in it, or it has a junction/reparse point, or it has uncommitted changes)
#   R2b copies of the source tree (js/glb) and traces in */*-out older than 24 h → delete
#   R2 heavy evidence in */*-out (png/jpg/webm/mp4/cpuprofile/trace/heapsnapshot/zip/tar >200 KB, older than 12 h) → delete;
#      reports, json and logs are kept
#   R3 dry-run builds: rel/dist-*, rel/review-dist, pages/{perf,review*,verify*} → delete (pages/dist = live deploy, kept)
#   R4 agent transcripts older than 3 days: openai/codex/*.jsonl → delete
#   R5 browser profiles and test temp in ${HPW_TMP} older than 6 h (playwright*, hp-gpulock*, puppeteer*, chrome-profile*) → delete
W=${HPW_WORK}; D=$W/phaseD; REPO=${HPW_REPO}
SUPERSEDED="${SUPERSEDED:-}"
free_gb() { hpw_sys disk-free-gb "$HPW_WORK" | tr -d '\r'; }
echo "CLEANUP_START $(date +%H:%M) free=$(free_gb)GB"
busy=$(hpw_sys cwd-list --type "node" --match "oa_codex" --match "--cwd (\S+)" | tr -d '\r')
# R1
git -C $REPO worktree list --porcelain | awk '/^worktree /{p=$2} /^branch /{b=$2; sub("refs/heads/","",b); print p" "b}' | while read p b; do
  case "$p" in */phaseD/*) ;; *) continue;; esac
  pl=$(echo "$p" | tr "[:upper:]" "[:lower:]"); bl=$(echo "$busy" | tr "[:upper:]" "[:lower:]"); [[ "$bl" == *"$pl"* ]] && continue
  merged=0; { git -C $REPO merge-base --is-ancestor "$b" noibo || git -C $REPO merge-base --is-ancestor "$b" tonghop; } 2>/dev/null && merged=1
  echo " $SUPERSEDED " | grep -q " $b " && merged=1
  [ $merged = 1 ] || continue
  [ -z "$(git -C "$p" status --porcelain 2>/dev/null)" ] || { echo " keep $b (uncommitted)"; continue; }
  n=$(hpw_sys symlink-count "$p" | tr -d '\r')
  [ "$n" = "0" ] || { echo " keep $b (junction)"; continue; }
  git -C $REPO worktree remove --force "$p" && echo " R1 removed worktree $b"
done; git -C $REPO worktree prune
# R2
find $W -maxdepth 4 -path "*-out/*" -type f \( -iname "*.png" -o -iname "*.jpg" -o -iname "*.webm" -o -iname "*.mp4" -o -iname "*.cpuprofile" -o -iname "*.trace" -o -iname "*.heapsnapshot" -o -iname "*.zip" -o -iname "*.tar" \) -size +200k -mmin +720 -delete 2>/dev/null
find $W -mindepth 3 -path "*-out/*" -type f \( -iname "*.png" -o -iname "*.jpg" -o -iname "*.webm" -o -iname "*.cpuprofile" -o -iname "*.trace" -o -iname "*.heapsnapshot" \) -size +200k -mmin +720 -delete 2>/dev/null
# R2b: copies of the source tree (js/glb) and traces inside *-out older than 24 h; they are regenerable from git
find $W -mindepth 2 -path "*-out/*" -type f \( -iname "*.js" -o -iname "*.mjs" -o -iname "*.glb" -o -iname "*.trace.json" -o -iname "*trace*.json" \) -size +100k -mmin +1440 -delete 2>/dev/null
find $W -mindepth 2 -path "*-out/*" -type d -empty -delete 2>/dev/null
# R3
rm -rf $W/rel/dist-* $W/rel/review-dist $W/pages/perf $W/pages/review* $W/pages/verify* 2>/dev/null
# R4
find $W/openai/codex -type f -name "*.jsonl" -mtime +3 -delete 2>/dev/null
# R5
T="$HPW_TMP"
find "$T" -maxdepth 1 \( -iname "playwright*" -o -iname "hp-gpulock*" -o -iname "puppeteer*" -o -iname "chrome-profile*" -o -iname "scoped_dir*" \) -mmin +360 -exec rm -rf {} + 2>/dev/null
# R6 (10/11): tệp truyền của làn Mac — mac-kit/state/<ID>/base.bundle (2,3 GB/việc) xoá ngay; base.git + pull/*.bundle của việc đã .done xoá (C: đầy 0 GB 10/11)
for d in ${HPW_WORK}/mac-kit/state/*/; do t=$(basename "$d"); rm -f "$d/base.bundle"; if ls $D/jobs/queue/*-$t.done >/dev/null 2>&1; then rm -rf "$d/base.git" "$d/pull"; echo " R6 removed mac transfer $t"; fi; done
echo "CLEANUP_DONE $(date +%H:%M) free=$(free_gb)GB"
