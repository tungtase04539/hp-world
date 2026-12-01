#!/usr/bin/env bash
# Publish an accepted, paired full/lite GLB bundle without checking out storage.
# Usage: publish_bundle.sh [--dry] TAG TAR MANIFEST EXPECTED_FILES
# Test/relocation settings: PUBLISH_REPO, PUBLISH_WORK, PUBLISH_SSH (executable),
# PUBLISH_VPS_WAIT_SECONDS (0..60; default one 60-second daemon cycle).
# PUBLISH_MAC_CHECK_REF (noibo by default; refs/laptop/noibo for host baseline).
set -euo pipefail

die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
# These variables override -C or redirect the temporary index/object database.
# A publisher must start with Git's repository discovery scoped to its arguments.
for git_var in GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_NAMESPACE GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES GIT_SHALLOW_FILE GIT_REPLACE_REF_BASE GIT_CONFIG GIT_CONFIG_PARAMETERS GIT_CONFIG_COUNT; do
  [[ ! ${!git_var+x} ]] || die "unset inherited $git_var before publishing"
done
usage() {
  printf '%s\n' 'Usage: publish_bundle.sh [--dry] TAG TAR MANIFEST EXPECTED_FILES'
}
DRY=0
if [[ ${1:-} == --dry ]]; then DRY=1; shift; fi
if [[ ${1:-} == --help || ${1:-} == -h ]]; then usage; exit 0; fi
[[ $# == 4 ]] || { usage >&2; exit 2; }
TAG=$1; TAR=$2; MANIFEST=$3; EXPECTED_FILES=$4
[[ $TAG =~ ^[A-Za-z][A-Za-z0-9._-]{0,63}$ ]] || die 'invalid TAG'
[[ $EXPECTED_FILES =~ ^[1-9][0-9]*$ && ${#EXPECTED_FILES} -le 4 ]] || die 'EXPECTED_FILES must be a positive count below 10000'
[[ $TAG != NQOCQ2 || $EXPECTED_FILES == 16 ]] || die 'NQOCQ2 requires exactly 16 files'
REPO=${PUBLISH_REPO:-C:/Users/Admin/hp-world}
WORK=${PUBLISH_WORK:-C:/Users/Admin/hp-world-work}
SSH_BIN=${PUBLISH_SSH:-ssh}
MAC_CHECK_REF=${PUBLISH_MAC_CHECK_REF:-noibo}
[[ $MAC_CHECK_REF == noibo || $MAC_CHECK_REF == refs/laptop/noibo ]] || die 'Mac checker ref must be noibo or refs/laptop/noibo'
WAIT_SECONDS=${PUBLISH_VPS_WAIT_SECONDS:-60}
[[ $WAIT_SECONDS =~ ^[0-9]+$ && ${#WAIT_SECONDS} -le 2 ]] && (( WAIT_SECONDS <= 60 )) || die 'PUBLISH_VPS_WAIT_SECONDS must be 0..60'
for tool in git node timeout; do command -v "$tool" >/dev/null || die "required executable missing: $tool"; done
# GNU timeout's first signal does not always stop native Windows descendants.
timeout() { command timeout --kill-after=5s "$@"; }
export GIT_TERMINAL_PROMPT=0
command -v "$SSH_BIN" >/dev/null || die 'SSH executable missing'
[[ -f $TAR && -f $TAR.sha256 && -f $MANIFEST ]] || die 'TAR, TAR.sha256, and MANIFEST must exist'
LOG=$WORK/phaseD/final_gate.log
[[ -f $LOG ]] || die 'final_gate.log missing'

# Reading publication authority precedes all network calls and ref writes.
OLD=$(timeout 15s node - "$LOG" "$TAG" <<'NODE'
const fs=require('fs');
const [file,tag]=process.argv.slice(2), lines=fs.readFileSync(file,'utf8').split(/\r?\n/);
const published=lines.filter(x=>x.startsWith('ASSETS_PUBLISHED '));
if(published.some(x=>x.startsWith(`ASSETS_PUBLISHED ${tag} `))) throw Error(`ASSETS_PUBLISHED ${tag} already exists`);
if(!published.length) throw Error('no previously published parent');
const match=published.at(-1).match(/^ASSETS_PUBLISHED [A-Za-z][A-Za-z0-9._-]* ([0-9a-f]{40}) /);
if(!match) throw Error('latest publication line is malformed');
if(tag==='NQOC') {
  if(match[1]!=='23545943032b3dbdb0c66c1fcd4019b8ca086d08') throw Error('NQOC parent is not accepted NPCQB');
  if(!lines.some(x=>x.startsWith('DECISION NQOCFU '))) throw Error('accepted DECISION NQOCFU missing');
}
console.log(match[1]);
NODE
)
if [[ $TAG != NQOC && $TAG != NQOCQ2 ]]; then
  REPORT=$(timeout 15s git -C "$REPO" show "noibo:docs/${TAG}_REPORT.md") || die "missing accepted ${TAG}_REPORT.md on noibo"
  [[ ${REPORT##*$'\n'} == 'STATUS: GO' ]] || die "${TAG}_REPORT.md does not end STATUS: GO"
fi

PUBLISH_DIR=$WORK/jobs-out/$TAG/publish
mkdir -p -- "$PUBLISH_DIR"
RUN_ID=$(date -u +%Y%m%dT%H%M%SZ)-$$-$RANDOM
RUN=$PUBLISH_DIR/run-$RUN_ID
X=$RUN/work
mkdir -p -- "$X/art"
LOCK=$WORK/phaseD/.publish_bundle.lock
mkdir -- "$LOCK" 2>/dev/null || die 'another publication owns phaseD/.publish_bundle.lock (inspect it before retrying)'
printf '%s %s\n' "$TAG" "$RUN_ID" > "$LOCK/owner"
LOCAL_ATTEMPTED=0; MAC_ATTEMPTED=0; DONE=0; NEW=''; BUNDLE_REF=''; HELPER_READY=0
SSH_OPTS=(-o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=15 -o ServerAliveCountMax=2)
sq() { printf "'%s'" "${1//\'/\'\\\'\'}"; }
remote() {
  local op=$1 limit=${2:-120}
  timeout "${limit}s" "$SSH_BIN" "${SSH_OPTS[@]}" hp-mac \
    "bash -s -- $(sq "$op") $(sq "$OLD") $(sq "$NEW") $(sq "${LAPTOP_NOIBO:-}") $(sq "$RUN_ID") $(sq "$MAC_CHECK_REF")" < "$RUN/mac-helper.sh"
}

# Parse only the daemon's connection declarations, never source its infinite loop.
# The private key's bytes are never read, copied, or printed.
build_vps_config() {
timeout 15s node - "$WORK" "$RUN/vps.tsv" <<'NODE'
const fs=require('fs');const [work,out]=process.argv.slice(2);let rows=[];
for(const [name,file] of [['VPS1','vpssync.sh'],['VPS2','vpssync2.sh']]) {
  let text;try{text=fs.readFileSync(`${work}/phaseD/box/${file}`,'utf8')}catch{continue}
  const m=text.match(/^H=([A-Za-z0-9.:-]+);\s*PORT=(\d+);\s*KEY=("[^"\r\n]+"|'[^'\r\n]+'|[^\s;]+)/m);
  if(!m || !/^export GIT_SSH_COMMAND=.*;\s*URL=ssh:\/\/root@\$\{?H\}?\/srv\/hp\/repo\s*$/m.test(text)) continue;
  let key=m[3];if((key.startsWith("'")&&key.endsWith("'"))||(key.startsWith('"')&&key.endsWith('"')))key=key.slice(1,-1);
  if(key==='${HPW_SSH_KEY}' || key==='$HPW_SSH_KEY')key=process.env.HPW_SSH_KEY||'';
  if(!key || /[\t\r\n]/.test(key))continue;
  rows.push([name,m[1],m[2],key,`ssh://root@${m[1]}/srv/hp/repo`].join('\t'));
}
fs.writeFileSync(out,rows.length?rows.join('\n')+'\n':'');
NODE
}

vps_query() {
  local name=$1 host=$2 port=$3 key=$4 url=$5 dest=$6 cmd
  cmd="$(sq "$SSH_BIN") -p $(sq "$port") -i $(sq "$key") -o BatchMode=yes -o ConnectTimeout=5 -o ServerAliveInterval=5 -o ServerAliveCountMax=1"
  GIT_SSH_COMMAND=$cmd timeout 7s git -C "$REPO" ls-remote "$url" refs/heads/assets-storage > "$dest" 2> "$dest.err"
}
rollback() {
  local bad=0 current name host port key url observed
  if (( LOCAL_ATTEMPTED )); then
    current=$(timeout 15s git -C "$REPO" rev-parse refs/heads/assets-storage 2>/dev/null) || current=unreadable
    if [[ $current == "$NEW" ]]; then
      timeout 15s git -C "$REPO" update-ref refs/heads/assets-storage "$OLD" "$NEW" || bad=1
    elif [[ $current != "$OLD" ]]; then printf 'ROLLBACK CONFLICT laptop assets-storage; preserving unrelated ref\n' >&2; bad=1; fi
    (( bad )) || printf 'ROLLBACK laptop assets-storage restored to %s\n' "$OLD" >&2
  fi
  if (( MAC_ATTEMPTED )); then
    if remote rollback 120 > "$RUN/mac_rollback.log" 2>&1; then
      printf 'ROLLBACK Mac assets-storage restored to %s\n' "$OLD" >&2
    else printf 'ROLLBACK FAILED on Mac; see %s\n' "$RUN/mac_rollback.log" >&2; bad=1; fi
  fi
  # A daemon may have mirrored the short-lived NEW before a mandatory failure.
  # Restore the laptop first, then CAS only VPS refs that still equal our NEW.
  if (( LOCAL_ATTEMPTED )); then
    while IFS=$'\t' read -r name host port key url; do
      [[ -n $name ]] || continue
      if vps_query "$name" "$host" "$port" "$key" "$url" "$RUN/${name}_rollback_before.txt"; then
        observed=$(awk '$2=="refs/heads/assets-storage" {print $1}' "$RUN/${name}_rollback_before.txt")
        if [[ $observed == "$NEW" ]]; then
          if timeout 30s "$SSH_BIN" -p "$port" -i "$key" -o BatchMode=yes -o ConnectTimeout=5 \
            "root@$host" "git -C /srv/hp/repo update-ref refs/heads/assets-storage $OLD $NEW" > "$RUN/${name}_rollback.log" 2>&1 \
            && vps_query "$name" "$host" "$port" "$key" "$url" "$RUN/${name}_rollback_after.txt" \
            && [[ $(awk '$2=="refs/heads/assets-storage" {print $1}' "$RUN/${name}_rollback_after.txt") == "$OLD" ]]; then
            printf 'ROLLBACK %s assets-storage restored to %s\n' "$name" "$OLD" >&2
          else printf 'ROLLBACK FAILED on %s; inspect publication evidence\n' "$name" >&2; bad=1; fi
        fi
      else printf 'ROLLBACK %s unreachable; its ref could not be verified\n' "$name" >&2; bad=1; fi
    done < "$RUN/vps.tsv"
  fi
  return "$bad"
}
cleanup_work() {
  timeout 30s node - "$X" "$RUN" <<'NODE'
const fs=require('fs'),path=require('path');const [work,run]=process.argv.slice(2);
const target=path.resolve(work),parent=path.resolve(run);
if(path.dirname(target)!==parent || path.basename(target)!=='work' || !path.basename(parent).startsWith('run-'))throw Error('unsafe cleanup path');
if(fs.existsSync(target))fs.rmSync(target,{recursive:true,force:true});
NODE
}
release_lock() {
  timeout 15s node - "$LOCK" "$RUN_ID" <<'NODE'
const fs=require('fs'),path=require('path');const [lock,id]=process.argv.slice(2);
if(!fs.readFileSync(path.join(lock,'owner'),'utf8').trim().endsWith(' '+id))throw Error('publication lock owner changed');
fs.unlinkSync(path.join(lock,'owner'));fs.rmdirSync(lock);
NODE
}
reconcile_publication() {
  [[ -f $RUN/EXPECTED_PUBLICATION.txt ]] || return 10
  timeout 15s node - "$LOG" "$RUN/EXPECTED_PUBLICATION.txt" "$TAG" "$NEW" <<'NODE'
const fs=require('fs');const [log,receipt,tag,sha]=process.argv.slice(2);
const expected=fs.readFileSync(receipt,'utf8');if(!expected.endsWith('\n'))throw Error('incomplete publication receipt');
const text=fs.readFileSync(log,'utf8'),line=expected.slice(0,-1);
const complete=text.split('\n').slice(0,-1).filter(x=>x===line).length;
if(complete===1){const fd=fs.openSync(log,'a');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}console.log(line);process.exit(0)}
if(complete>1){console.error('duplicate exact publication receipt requires review');process.exit(3)}
if(text.split('\n').some(x=>x.startsWith(`ASSETS_PUBLISHED ${tag} ${sha}`))){
  console.error('incomplete publication record: coordinated shared-log repair required; log preserved');process.exit(2);
}
process.exit(10);
NODE
}
remove_uncommitted_metadata() {
  timeout 15s node - "$RUN" "$PUBLISH_DIR" "$NEW" <<'NODE'
const fs=require('fs'),path=require('path');const [run,published,sha]=process.argv.slice(2);
for(const root of [run,published]){
  const file=path.join(root,'PUBLISHED.json');if(!fs.existsSync(file))continue;
  const meta=JSON.parse(fs.readFileSync(file,'utf8'));if(meta.assetsSha===sha)fs.unlinkSync(file);
}
NODE
}
cleanup() {
  local rc=$? cleanup_bad=0 receipt='' receipt_code=1
  trap - EXIT INT TERM HUP
  set +e
  if (( ! DONE && (LOCAL_ATTEMPTED || MAC_ATTEMPTED) )); then
    if receipt=$(reconcile_publication); then
      # fsync may succeed before an acknowledgment is lost. The exact durable
      # success record is authoritative; never roll its published refs backward.
      DONE=1; rc=0
      printf 'PUBLICATION_ACK_RECOVERED %s\n%s\n' "$TAG" "$receipt"
    else
      receipt_code=$?
      if (( receipt_code != 10 && receipt_code != 2 )); then
        printf 'ERROR: publication receipt conflict or unreadable recovery state; retaining refs for review\n' >&2
        cleanup_bad=1
      else
        (( receipt_code == 2 )) && cleanup_bad=1
        rollback || cleanup_bad=1
        remove_uncommitted_metadata || cleanup_bad=1
      fi
    fi
  fi
  if [[ -n $BUNDLE_REF && -n $NEW ]]; then
    timeout 15s git -C "$REPO" update-ref -d "$BUNDLE_REF" "$NEW" > "$RUN/bundle_ref_cleanup.log" 2>&1 || cleanup_bad=1
  fi
  if (( HELPER_READY )); then remote cleanup 60 > "$RUN/mac_cleanup.log" 2>&1 || cleanup_bad=1; fi
  # Work cleanup is mandatory before the durable success line. Releasing its
  # coordination lock afterward cannot turn a completed publication into failure.
  if (( ! DONE )); then
    cleanup_work || cleanup_bad=1
    release_lock || cleanup_bad=1
  elif ! release_lock; then printf 'WARNING: publication succeeded; remove the owned stale publication lock after inspection\n' >&2; fi
  if (( cleanup_bad )); then printf 'ERROR: cleanup/rollback requires attention; evidence: %s\n' "$RUN" >&2; rc=1; fi
  if (( rc != 0 )); then printf 'PUBLISH_FAILED %s evidence=%s\n' "$TAG" "$RUN" >&2; fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP
build_vps_config

cat > "$RUN/mac-helper.sh" <<'MAC'
#!/usr/bin/env bash
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/opt/homebrew/opt/coreutils/libexec/gnubin:$PATH"
op=$1; old=$2; new=$3; laptop_noibo=$4; id=$5; check_ref=$6
[[ $old =~ ^[0-9a-f]{40}$ && $id =~ ^[0-9TZ-]+$ ]] || { echo 'invalid remote arguments' >&2; exit 1; }
[[ $check_ref == noibo || $check_ref == refs/laptop/noibo ]] || { echo 'invalid Mac checker ref' >&2; exit 1; }
R=${PUBLISH_MAC_REPO:-$HOME/hp-world}
D=/tmp/hpw-publish-$id
B=$D/assets.bundle
REF_LOCK=$D/ref.lock
CANCELLED=$D/cancelled
LOCK_HELD=0
require_control_dir() {
  [[ -d $D && ! -L $D ]] || { echo 'private Mac publication directory missing/unsafe' >&2; return 1; }
}
mark_cancelled() {
  require_control_dir
  if ! mkdir -- "$CANCELLED" 2>/dev/null; then
    [[ -d $CANCELLED && ! -L $CANCELLED ]] || { echo 'Mac cancellation marker unsafe' >&2; return 1; }
  fi
}
release_ref_lock() {
  local rc=$?
  trap - EXIT INT TERM HUP
  if (( LOCK_HELD )); then rmdir -- "$REF_LOCK" || rc=1; fi
  exit "$rc"
}
acquire_ref_lock() {
  local waited=0
  require_control_dir
  while ! mkdir -- "$REF_LOCK" 2>/dev/null; do
    [[ -d $REF_LOCK && ! -L $REF_LOCK ]] || { echo 'Mac ref lock unsafe' >&2; return 1; }
    (( waited < 90 )) || { echo 'Mac ref lock timed out; cancellation marker retained' >&2; return 1; }
    sleep 1
    waited=$((waited+1))
  done
  LOCK_HELD=1
  trap release_ref_lock EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
}
reject_cancelled() {
  [[ ! -e $CANCELLED && ! -L $CANCELLED ]] || { echo 'Mac publication cancelled before ref update' >&2; return 1; }
}
no_storage_checkout() {
  if git -C "$R" worktree list --porcelain | grep -x 'branch refs/heads/assets-storage' > /dev/null; then
    echo 'Mac assets-storage is checked out: STOP' >&2; return 1
  fi
}
case $op in
  preflight)
    [[ $(git -C "$R" rev-parse refs/heads/assets-storage) == "$old" ]] || { echo 'Mac assets-storage differs from latest publication: STOP' >&2; exit 1; }
    no_storage_checkout
    git -C "$R" merge-base --is-ancestor "$laptop_noibo" "$check_ref" || { echo 'Mac checker ref lacks laptop noibo: STOP' >&2; exit 1; }
    git -C "$R" cat-file -e "$check_ref:tools/check_assets.mjs"
    command -v node >/dev/null || { echo 'Mac node missing: STOP' >&2; exit 1; }
    [[ -d $R/node_modules && -d $R/server/node_modules ]] || { echo 'Mac canonical node_modules missing: STOP' >&2; exit 1; }
    printf 'MAC_PREFLIGHT_OK assets=%s check_ref=%s source=%s\n' "$old" "$check_ref" "$(git -C "$R" rev-parse "$check_ref")"
    ;;
  prepare)
    umask 077
    mkdir -m 700 -- "$D" || { echo 'Mac private run path already exists: STOP' >&2; exit 1; }
    printf 'MAC_PREPARED %s\n' "$id"
    ;;
  install)
    [[ $new =~ ^[0-9a-f]{40}$ ]] || exit 1
    acquire_ref_lock
    reject_cancelled
    no_storage_checkout
    [[ $(git -C "$R" rev-parse refs/heads/assets-storage) == "$old" ]] || { echo 'Mac ref moved before install: STOP' >&2; exit 1; }
    git -C "$R" bundle verify "$B"
    reject_cancelled
    git -C "$R" bundle unbundle "$B" >/dev/null
    [[ $(git -C "$R" rev-list --parents -n 1 "$new") == "$new $old" ]] || { echo 'Mac NEW has wrong parent' >&2; exit 1; }
    reject_cancelled
    git -C "$R" update-ref refs/heads/assets-storage "$new" "$old"
    [[ $(git -C "$R" rev-parse refs/heads/assets-storage) == "$new" ]]
    printf 'MAC_INSTALLED %s\n' "$new"
    ;;
  check)
    [[ $new =~ ^[0-9a-f]{40}$ ]] || exit 1
    [[ $(git -C "$R" rev-parse refs/heads/assets-storage) == "$new" ]] || { echo 'Mac ref moved before checker' >&2; exit 1; }
    git -C "$R" merge-base --is-ancestor "$laptop_noibo" "$check_ref" || { echo 'Mac checker ref moved away from laptop baseline' >&2; exit 1; }
    T=$(mktemp -d "/tmp/hpw-publish-$id-check.XXXXXX")
    added=0
    check_cleanup() {
      local rc=$? p
      trap - EXIT INT TERM HUP
      for p in "$T/node_modules" "$T/server/node_modules"; do
        if [[ -L $p ]]; then rm -- "$p" || rc=1; fi
        [[ ! -e $p && ! -L $p ]] || { echo 'checker symlink cleanup refused unexpected directory' >&2; rc=1; }
      done
      [[ -d $R/node_modules && -d $R/server/node_modules ]] || rc=1
      if [[ ! -e $T/node_modules && ! -L $T/node_modules && ! -e $T/server/node_modules && ! -L $T/server/node_modules ]]; then
        cd "$R" || rc=1
        if (( added )); then git -C "$R" worktree remove --force "$T" || rc=1; else rmdir -- "$T" || rc=1; fi
      fi
      exit "$rc"
    }
    trap check_cleanup EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM
    trap 'exit 129' HUP
    git -C "$R" worktree add --detach "$T" "$check_ref"
    added=1
    [[ ! -e $T/node_modules && ! -L $T/node_modules && ! -e $T/server/node_modules && ! -L $T/server/node_modules ]]
    ln -s "$R/node_modules" "$T/node_modules"
    ln -s "$R/server/node_modules" "$T/server/node_modules"
    cd "$T"
    run_check() {
      local label=$1 file=$2 code=0
      node - "$file" <<'NODE' || code=$?
const fs=require('fs'),cp=require('child_process');const file=process.argv[2],fd=fs.openSync(file,'wx',0o600);
try{
  const r=cp.spawnSync(process.execPath,['tools/check_assets.mjs'],{stdio:['ignore',fd,fd],timeout:600000});
  if(r.error)fs.writeSync(fd,`\nchecker execution failed: ${r.error.message}\n`);
  process.exitCode=r.error?1:r.status??1;
}finally{fs.closeSync(fd)}
NODE
      printf 'CHECK_ASSETS_%s_BEGIN\n' "$label"
      cat -- "$file"
      printf 'CHECK_ASSETS_%s_END rc=%s\n' "$label" "$code"
      return "$code"
    }
    run_check BASELINE "$T/.publish-baseline.log"
    node - "$new" <<'NODE'
const fs=require('fs');const file='js/assets.js',sha=process.argv[2],text=fs.readFileSync(file,'utf8');
const matches=[...text.matchAll(/\bASSETS_SHA\s*=\s*(['"])([0-9a-f]{40})\1/g)];
if(matches.length!==1)throw Error('expected one ASSETS_SHA assignment');
fs.writeFileSync(file,text.replace(matches[0][0],`ASSETS_SHA = '${sha}'`));
if(!fs.readFileSync(file,'utf8').includes(`ASSETS_SHA = '${sha}'`))throw Error('proposed pin not set');
NODE
    run_check PROPOSED "$T/.publish-proposed.log"
    printf 'MAC_CHECK_ASSETS_OK %s\n' "$new"
    ;;
  rollback)
    # Cancellation precedes lock acquisition. An install whose SSH reply was
    # lost cannot start later, or pass its final CAS check after rollback.
    mark_cancelled
    acquire_ref_lock
    current=$(git -C "$R" rev-parse refs/heads/assets-storage)
    if [[ $current == "$new" ]]; then
      no_storage_checkout
      git -C "$R" update-ref refs/heads/assets-storage "$old" "$new"
    elif [[ $current != "$old" ]]; then echo 'Mac rollback conflict: preserving unrelated ref' >&2; exit 1; fi
    [[ $(git -C "$R" rev-parse refs/heads/assets-storage) == "$old" ]]
    printf 'MAC_ROLLED_BACK %s\n' "$old"
    ;;
  verify)
    [[ $(git -C "$R" rev-parse refs/heads/assets-storage) == "$new" ]]
    printf 'MAC_REF_OK %s\n' "$new"
    ;;
  cleanup)
    if [[ -e $D || -L $D ]]; then
      # Keep the private directory and cancellation marker permanently. Delayed
      # install processes must continue to see cancellation after cleanup.
      mark_cancelled
      acquire_ref_lock
      rm -f -- "$B"
    fi
    ;;
  *) echo 'unknown remote operation' >&2; exit 2;;
esac
MAC

[[ $(timeout 15s git -C "$REPO" rev-parse refs/heads/assets-storage) == "$OLD" ]] || die 'laptop assets-storage differs from latest publication'
if timeout 15s git -C "$REPO" worktree list --porcelain | grep -x 'branch refs/heads/assets-storage' > /dev/null; then
  die 'assets-storage is checked out in a laptop worktree; detach it before publishing'
fi
LAPTOP_NOIBO=$(timeout 15s git -C "$REPO" rev-parse noibo)
printf 'PARENT %s\nEVIDENCE %s\n' "$OLD" "$RUN"
printf '%s\n' "$OLD" > "$RUN/OLD.txt"

# Validate every archive member before extracting any data. No tar subprocess,
# packages, symlinks, or filesystem-wide searches are involved.
timeout 180s node - "$TAR" "$MANIFEST" "$EXPECTED_FILES" "$TAG" "$REPO" "$OLD" "$X/art" "$RUN" "$WORK" <<'NODE'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const [tar,manifestFile,countText,tag,repo,old,art,out,work]=process.argv.slice(2),count=Number(countText);
const fail=why=>{throw Error(why)},sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifestBytes=fs.readFileSync(manifestFile);if(manifestBytes.length>10e6)fail('manifest too large');
const manifest=JSON.parse(manifestBytes),files=manifest.files;
if(!Array.isArray(files)||files.length!==count)fail('manifest file count mismatch');
const manifestName=path.basename(manifestFile);if(!/^[A-Za-z0-9_.-]+\.json$/.test(manifestName))fail('unsafe manifest filename');
if(manifestName.toLowerCase()==='published.json')fail('manifest filename PUBLISHED.json is reserved for publication metadata');
function safe(name,directory=false){
  if(name.startsWith('./'))name=name.slice(2);
  if(directory&&name.endsWith('/'))name=name.slice(0,-1);
  if(!name||name.startsWith('/')||/[\\:\x00-\x1f\x7f]/.test(name)||name.split('/').some(x=>!x||x==='.'||x==='..'))fail('unsafe archive/manifest path: '+name);
  return name;
}
const paths=new Set(),folded=new Set();
for(const x of files){
  if(!x||typeof x.path!=='string'||safe(x.path)!==x.path||!/^(assets|assets_lite)\/[A-Za-z0-9._/-]+\.glb$/.test(x.path))fail('invalid asset path');
  if(paths.has(x.path)||folded.has(x.path.toLowerCase()))fail('duplicate manifest path: '+x.path);
  paths.add(x.path);folded.add(x.path.toLowerCase());
  if(!Number.isSafeInteger(x.bytes)||x.bytes<20||x.bytes>=100e6||!/^[0-9a-f]{64}$/.test(x.sha256))fail('invalid manifest size/hash: '+x.path);
}
for(const p of paths){const mate=p.startsWith('assets/')?p.replace(/^assets\//,'assets_lite/'):p.replace(/^assets_lite\//,'assets/');if(!paths.has(mate))fail('missing full/lite partner: '+p)}
if(tag==='NQOC'||tag==='NQOCQ2'){
  const outfits=tag==='NQOC'?['hs','cn','le']:['hs','hsw','cn','le'];
  const want=[];for(const kind of ['assets','assets_lite'])for(const outfit of outfits)for(const gender of ['male','female'])want.push(`${kind}/n2/nq_${outfit}_${gender}.glb`);
  if(count!==want.length||JSON.stringify([...paths].sort())!==JSON.stringify(want.sort()))fail(`${tag} exact ${want.length}-file set mismatch`);
}
if(tag==='NQOCQ2'){
  if(manifestName!=='NQOCQ2_MANIFEST.json'||manifest.schema!=='hp.nqocq2-bundle/1')fail('NQOCQ2 manifest schema/name mismatch');
  if(manifest.expectedParent!==old)fail('NQOCQ2 expectedParent differs from publication parent');
}
const tracked=cp.execFileSync('git',['-C',repo,'ls-tree','-r','--name-only','-z',old],{timeout:15000,maxBuffer:64e6}).toString().split('\0').filter(Boolean);
const oldPaths=new Set(tracked),oldFolded=new Set(tracked.map(x=>x.toLowerCase()));
for(const p of paths){
  if(oldPaths.has(p)||oldFolded.has(p.toLowerCase()))fail('path collision with parent: '+p);
  const components=p.split('/');components.pop();while(components.length){if(oldPaths.has(components.join('/'))||oldFolded.has(components.join('/').toLowerCase()))fail('parent file blocks new directory: '+p);components.pop()}
  if(tracked.some(x=>x.toLowerCase().startsWith(p.toLowerCase()+'/')))fail('new path replaces parent directory: '+p);
}
const checksumLines=fs.readFileSync(tar+'.sha256','utf8').trim().split(/\r?\n/);
const checksum=checksumLines.length===1&&checksumLines[0].match(/^([0-9a-fA-F]{64}) [ *](.+)$/);
if(!checksum||checksum[2]!==path.basename(tar))fail('invalid tar checksum sidecar');
async function fileSha(file){const h=crypto.createHash('sha256');for await(const b of fs.createReadStream(file))h.update(b);return h.digest('hex')}
(async()=>{
  const tarSha=await fileSha(tar);if(tarSha!==checksum[1].toLowerCase())fail('tar sha256 mismatch');
  if(tag==='NQOCQ2'){
    const approvalBytes=fs.readFileSync(path.join(work,'jobs-out/NQOCQ2F/OWNER_APPROVAL.json'));
    const approval=JSON.parse(approvalBytes);
    if(approval.schema!=='hp.owner-visual-approval/1'||approval.tag!=='NQOCQ2F'||approval.decision!=='approved'||approval.candidateTarSha256!==tarSha)fail('NQOCQ2 owner approval decision/candidate tar sha256 mismatch');
    fs.writeFileSync(path.join(out,'OWNER_APPROVAL.json'),approvalBytes,{flag:'wx'});
    console.log(`OWNER_APPROVAL_OK NQOCQ2 tar_sha256=${tarSha}`);
  }
  if(tag==='NQOC'){
    const report=cp.execFileSync('git',['-C',repo,'show','noibo:docs/NQOCFU_REPORT.md'],{timeout:15000,maxBuffer:10e6}).toString();
    const receipts=[...report.matchAll(/^NQOCFU_BUNDLE sha256=([0-9a-f]{64}) files=(\d+)(?:\s|$)/gm)];
    if(receipts.length!==1||receipts[0][1]!==tarSha||Number(receipts[0][2])!==count)fail('NQOCFU report bundle sha256/count mismatch');
  }
  const stat=fs.statSync(tar);if(stat.size>count*100e6+11e6||stat.size%512)fail('invalid archive length');
  const fd=fs.openSync(tar,'r'),entries=[],seen=new Set(),seenFolded=new Set(),dirs=new Set();
  for(const p of paths){const c=p.split('/');c.pop();while(c.length){dirs.add(c.join('/'));c.pop()}}
  const read=(len,position)=>{const b=Buffer.alloc(len);if(fs.readSync(fd,b,0,len,position)!==len)fail('truncated tar');return b};
  const text=b=>{const z=b.indexOf(0);return b.subarray(0,z<0?b.length:z).toString('utf8')};
  const oct=b=>{const s=text(b).trim();if(!/^[0-7]+$/.test(s||'0'))fail('invalid tar numeric field');return parseInt(s||'0',8)};
  let pos=0,ended=false;
  while(pos<stat.size){
    const h=read(512,pos);pos+=512;
    if(h.every(x=>x===0)){
      if(pos+512>stat.size||!read(512,pos).every(x=>x===0))fail('missing tar end blocks');
      while(pos<stat.size){if(!read(Math.min(65536,stat.size-pos),pos).every(x=>x===0))fail('nonzero data after tar end');pos+=Math.min(65536,stat.size-pos)}
      ended=true;break;
    }
    const expected=oct(h.subarray(148,156));let actual=0;for(let i=0;i<512;i++)actual+=(i>=148&&i<156)?32:h[i];
    if(expected!==actual)fail('tar header checksum mismatch');
    const magic=text(h.subarray(257,263));if(magic!=='ustar'&&magic!=='ustar ')fail('only USTAR/GNU regular archives are supported');
    const type=h[156],directory=type===53;if(type!==0&&type!==48&&!directory)fail('archive links/metadata/special files are forbidden');
    if(text(h.subarray(157,257)))fail('archive link target is forbidden');
    const prefix=magic==='ustar'?text(h.subarray(345,500)):'',name=safe((prefix?prefix+'/':'')+text(h.subarray(0,100)),directory),size=oct(h.subarray(124,136));
    if(seen.has(name)||seenFolded.has(name.toLowerCase()))fail('duplicate archive member: '+name);
    seen.add(name);seenFolded.add(name.toLowerCase());
    if(directory){if(size!==0||!dirs.has(name))fail('unexpected archive directory: '+name)}
    else{
      if(!paths.has(name)&&name!==manifestName)fail('unexpected archive file: '+name);
      const limit=name===manifestName?10e6:100e6;if(size>=limit)fail('oversized archive member: '+name);
      entries.push({name,size,position:pos});
    }
    pos+=Math.ceil(size/512)*512;if(pos>stat.size)fail('truncated archive member');
  }
  if(!ended||entries.length!==count+1||!seen.has(manifestName)||[...paths].some(p=>!seen.has(p)))fail('archive exact file set mismatch');
  const byPath=new Map(files.map(x=>[x.path,x]));
  function verify(e,b){
    if(e.name===manifestName){if(!b.equals(manifestBytes))fail('external/internal manifest mismatch');return}
    const x=byPath.get(e.name);if(b.length!==x.bytes||sha(b)!==x.sha256)fail('asset bytes/sha256 mismatch: '+e.name);
    if(b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length)fail('invalid glTF magic/version/length: '+e.name);
    let p=12,chunk=0,jsonSeen=false,binSeen=false;while(p<b.length){
      if(p+8>b.length)fail('truncated glTF chunk: '+e.name);
      const len=b.readUInt32LE(p),type=b.readUInt32LE(p+4);if(len%4||p+8+len>b.length)fail('invalid glTF chunk length: '+e.name);
      if(type===0x4e4f534a){if(jsonSeen)fail('duplicate glTF JSON chunk: '+e.name);jsonSeen=true}
      if(type===0x004e4942){if(binSeen)fail('duplicate glTF BIN chunk: '+e.name);binSeen=true}
      if(!chunk){if(type!==0x4e4f534a)fail('first glTF chunk is not JSON: '+e.name);const j=JSON.parse(b.toString('utf8',p+8,p+8+len));if(j.asset?.version!=='2.0')fail('invalid glTF asset version: '+e.name)}
      p+=8+len;chunk++;
    }
    if(!chunk||p!==b.length)fail('invalid glTF chunks: '+e.name);
  }
  for(const e of entries)verify(e,read(e.size,e.position));
  // All names and content are now validated. Read and verify again as extracted.
  for(const e of entries){const b=read(e.size,e.position);verify(e,b);const dest=path.join(art,...e.name.split('/'));fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b,{flag:'wx',mode:0o644})}
  fs.closeSync(fd);if(await fileSha(tar)!==tarSha)fail('tar changed during verification');
  fs.writeFileSync(path.join(out,'TAR_SHA256.txt'),tarSha+'\n');
  fs.writeFileSync(path.join(out,'FILES.txt'),[...paths].sort().join('\n')+'\n');
  fs.writeFileSync(path.join(out,'MANIFEST.json'),manifestBytes);
  console.log(`BUNDLE_OK ${count} files ${files.reduce((n,x)=>n+x.bytes,0)} bytes tar_sha256=${tarSha}`);
})().catch(e=>{console.error('BUNDLE_ERROR: '+e.message);process.exitCode=1});
NODE
TAR_SHA=$(cat -- "$RUN/TAR_SHA256.txt")
remote preflight 120 > "$RUN/mac_preflight.log" 2>&1 || { cat -- "$RUN/mac_preflight.log" >&2; die 'Mac preflight failed before ref updates'; }
cat -- "$RUN/mac_preflight.log"

# Origin is read-only. Fetch the advertised immutable SHA without shared refs or
# FETCH_HEAD; another host daemon may fetch in this repository at the same time.
timeout 120s git -C "$REPO" ls-remote --exit-code origin refs/heads/assets-storage > "$RUN/origin_ls-remote.txt" 2> "$RUN/origin_ls-remote.err" || die 'read-only origin ls-remote failed'
ORIGIN_ASSETS=$(timeout 15s node - "$RUN/origin_ls-remote.txt" <<'NODE'
const fs=require('fs');const rows=fs.readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/);
const m=rows.length===1&&rows[0].match(/^([0-9a-f]{40})\trefs\/heads\/assets-storage$/);
if(!m)throw Error('ambiguous origin assets-storage advertisement');console.log(m[1]);
NODE
)
timeout 120s git -C "$REPO" fetch --no-tags --no-write-fetch-head --no-recurse-submodules --refmap= origin "$ORIGIN_ASSETS" > "$RUN/origin_fetch.log" 2>&1 || die 'read-only origin object fetch failed; see origin_fetch.log'
timeout 15s git -C "$REPO" cat-file -e "$ORIGIN_ASSETS^{commit}"
printf '%s\n' "$ORIGIN_ASSETS" > "$RUN/ORIGIN_ASSETS.txt"
timeout 15s git -C "$REPO" merge-base --is-ancestor "$ORIGIN_ASSETS" refs/heads/assets-storage || die 'origin/assets-storage diverged: STOP'
timeout 15s git -C "$REPO" log --format='%h %s' "$ORIGIN_ASSETS..refs/heads/assets-storage" > "$RUN/RIDE_ALONG.txt"

export GIT_INDEX_FILE=$X/index
timeout 30s git -C "$REPO" read-tree "$OLD"
while IFS= read -r file; do
  blob=$(timeout 60s git -C "$REPO" hash-object -w --no-filters "$X/art/$file")
  timeout 15s git -C "$REPO" update-index --add --cacheinfo "100644,$blob,$file"
done < "$RUN/FILES.txt"
TREE=$(timeout 30s git -C "$REPO" write-tree)
unset GIT_INDEX_FILE
timeout 30s git -C "$REPO" diff --name-status --no-renames "$OLD" "$TREE" > "$RUN/DIFF.txt"
timeout 15s node - "$RUN/DIFF.txt" "$RUN/FILES.txt" <<'NODE'
const fs=require('fs');const [diff,files]=process.argv.slice(2),want=fs.readFileSync(files,'utf8').trim().split('\n').map(x=>'A\t'+x).sort();
const got=fs.readFileSync(diff,'utf8').trim().split('\n').sort();if(JSON.stringify(got)!==JSON.stringify(want))throw Error('tree diff is not exactly the manifest pure additions');
NODE
NEW=$(printf 'asset(%s): add %s paired bundle files\n\ntar sha256 %s\n' "$TAG" "$EXPECTED_FILES" "$TAR_SHA" | timeout 30s git -C "$REPO" -c user.name='HP World Asset Publisher' -c user.email='assets-publisher@hp-world.invalid' commit-tree "$TREE" -p "$OLD")
[[ $NEW =~ ^[0-9a-f]{40}$ ]] || die 'invalid commit-tree result'
[[ $(timeout 15s git -C "$REPO" rev-list --parents -n 1 "$NEW") == "$NEW $OLD" ]] || die 'NEW parent mismatch'
printf '%s\n' "$NEW" > "$RUN/NEW.txt"
printf 'NEW %s parent=%s files=%s\n' "$NEW" "$OLD" "$EXPECTED_FILES"
cat -- "$RUN/DIFF.txt"
if (( DRY )); then
  printf 'DRY_RUN_OK %s %s parent=%s files=%s (no ref updates or publication log)\n' "$TAG" "$NEW" "$OLD" "$EXPECTED_FILES"
  exit 0
fi

# Bundle creation needs an advertised ref. The temporary namespace is removed
# with CAS; assets-storage itself is still written only through plumbing.
BUNDLE_REF=refs/publish-bundle/$TAG-$RUN_ID
timeout 15s git -C "$REPO" update-ref "$BUNDLE_REF" "$NEW" ''
timeout 120s git -C "$REPO" bundle create "$X/assets.bundle" "$BUNDLE_REF" "^$OLD" > "$RUN/bundle_create.log" 2>&1
HELPER_READY=1
remote prepare 60 > "$RUN/mac_prepare.log" 2>&1 || die 'Mac private run preparation failed'
timeout 120s "$SSH_BIN" "${SSH_OPTS[@]}" hp-mac \
  "bash -c 'umask 077; set -o noclobber; [[ -d \"\$1\" && ! -L \"\$1\" && ! -e \"\$1/cancelled\" ]] || exit 1; cat > \"\$1/assets.bundle\"' receive_bundle $(sq "/tmp/hpw-publish-$RUN_ID")" < "$X/assets.bundle" > "$RUN/bundle_transfer.log" 2>&1 || die 'Mac bundle transfer failed'
[[ $(timeout 15s git -C "$REPO" rev-parse refs/heads/assets-storage) == "$OLD" ]] || die 'laptop ref moved before publish'
if timeout 15s git -C "$REPO" worktree list --porcelain | grep -x 'branch refs/heads/assets-storage' > /dev/null; then
  die 'assets-storage became checked out in a laptop worktree before publish'
fi
LOCAL_ATTEMPTED=1
timeout 15s git -C "$REPO" update-ref refs/heads/assets-storage "$NEW" "$OLD"
MAC_ATTEMPTED=1
remote install 180 > "$RUN/mac_install.log" 2>&1 || die 'Mac CAS install failed; rolling back'
remote check 1300 > "$RUN/mac_check_assets.log" 2>&1 || die 'Mac check_assets failed; rolling back (see mac_check_assets.log)'
grep -q "^MAC_CHECK_ASSETS_OK $NEW$" "$RUN/mac_check_assets.log" || die 'Mac checker success marker missing'
printf 'MAC_CHECK_ASSETS_OK baseline=0 proposed=0 evidence=%s\n' "$RUN/mac_check_assets.log"

VPS_STATE='VPS1=unavailable,VPS2=unavailable'
VPS1=unavailable; VPS2=unavailable
for round in 1 2; do
  while IFS=$'\t' read -r name host port key url; do
    [[ -n $name ]] || continue
    observed=''
    if vps_query "$name" "$host" "$port" "$key" "$url" "$RUN/${name}_ls-remote.$round.txt"; then
      observed=$(awk '$2=="refs/heads/assets-storage" {print $1}' "$RUN/${name}_ls-remote.$round.txt")
      state=pending
      [[ $observed == "$NEW" ]] && state=synced
    else state=unreachable; fi
    printf -v "$name" '%s' "$state"
    printf '%s ls-remote round=%s state=%s\n' "$name" "$round" "$state"
    cat -- "$RUN/${name}_ls-remote.$round.txt"
  done < "$RUN/vps.tsv"
  [[ $VPS1 == synced && $VPS2 == synced ]] && break
  (( round == 2 || WAIT_SECONDS == 0 )) && break
  [[ -s $RUN/vps.tsv ]] || break
  sleep "$WAIT_SECONDS"
done
VPS_STATE="VPS1=$VPS1,VPS2=$VPS2"

# Recheck both endpoints and authority immediately before producing attachments
# and the one durable success record. No mandatory work follows that record.
[[ $(timeout 15s git -C "$REPO" rev-parse refs/heads/assets-storage) == "$NEW" ]] || die 'laptop ref moved after checks'
remote verify 60 > "$RUN/mac_verify.log" 2>&1 || die 'Mac ref moved after checks'
timeout 15s git -C "$REPO" update-ref -d "$BUNDLE_REF" "$NEW"
BUNDLE_REF=''
remote cleanup 60 > "$RUN/mac_cleanup.log" 2>&1 || die 'Mac cleanup failed before success record'
HELPER_READY=0
timeout 30s node - "$PUBLISH_DIR" "$RUN" "$MANIFEST" "$NEW" "$OLD" "$EXPECTED_FILES" "$TAR_SHA" "$VPS_STATE" <<'NODE'
const fs=require('fs'),path=require('path'),crypto=require('crypto');const [out,run,manifest,newSha,old,count,tarSha,vps]=process.argv.slice(2);
const b=fs.readFileSync(path.join(run,'MANIFEST.json')),meta={schema:'hp.asset-bundle-published/1',assetsSha:newSha,parent:old,files:Number(count),tarSha256:tarSha,manifestSha256:crypto.createHash('sha256').update(b).digest('hex'),vps,evidence:run};
fs.writeFileSync(path.join(run,'PUBLISHED.json'),JSON.stringify(meta,null,2)+'\n');
for(const f of ['PUBLISHED.json','OLD.txt','NEW.txt','DIFF.txt','RIDE_ALONG.txt','TAR_SHA256.txt','FILES.txt'])fs.copyFileSync(path.join(run,f),path.join(out,f));
if(fs.existsSync(path.join(run,'OWNER_APPROVAL.json')))fs.copyFileSync(path.join(run,'OWNER_APPROVAL.json'),path.join(out,'OWNER_APPROVAL.json'));
fs.writeFileSync(path.join(out,path.basename(manifest)),b);
NODE
cleanup_work
SUCCESS_LINE=$(timeout 15s node - "$LOG" "$TAG" "$NEW" "$OLD" "$EXPECTED_FILES" "$TAR_SHA" "$VPS_STATE" "$RUN/EXPECTED_PUBLICATION.txt" <<'NODE'
const fs=require('fs');const [log,tag,newSha,old,count,tarSha,vps,receipt]=process.argv.slice(2),text=fs.readFileSync(log,'utf8'),lines=text.split(/\r?\n/);
if(lines.some(x=>x.startsWith(`ASSETS_PUBLISHED ${tag} `)))throw Error('TAG was published concurrently');
const m=lines.filter(x=>x.startsWith('ASSETS_PUBLISHED ')).at(-1)?.match(/^ASSETS_PUBLISHED \S+ ([0-9a-f]{40}) /);
if(m?.[1]!==old)throw Error('publication parent changed concurrently');
if(text&&!text.endsWith('\n'))throw Error('final_gate.log lacks terminal newline');
const note=tag==='NQOCQ2'?'(owner approved 14/11 "Duyệt hết")':`(OPS_PUBNQOC: Mac check_assets OK; VPS ${vps}; GitHub origin CHƯA đẩy)`;
const line=`ASSETS_PUBLISHED ${tag} ${newSha} parent=${old} files=${count} tar_sha256=${tarSha} ${new Date().toISOString().replace(/\.\d{3}Z$/,'Z')} ${note}`;
fs.writeFileSync(receipt,line+'\n');
const bytes=Buffer.from(line+'\n'),fd=fs.openSync(log,'a');
try{if(fs.writeSync(fd,bytes)!==bytes.length)throw Error('partial publication append');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}console.log(line);
NODE
)
DONE=1
printf '%s\n' "$SUCCESS_LINE"
