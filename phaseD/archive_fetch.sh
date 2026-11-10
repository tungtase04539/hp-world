#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# archive_fetch.sh <đường dẫn tương đối hp-world-work, vd jobs-out/X0eS> — lấy lại tệp đã lưu trên Mac (~/hp-archive) về đúng chỗ cũ.
W=${HPW_WORK}; P="$1"
[ -n "$P" ] || { echo "Dùng: bash archive_fetch.sh jobs-out/<TAG> | box/<run>"; grep -v '^ngay' $W/phaseD/archive/INDEX.tsv | cut -f2 | sort -u | tail -30; exit 2; }
case "$P" in /*|*..*) echo "đường dẫn phải tương đối, không có .."; exit 2;; esac
cd $W && ssh -o BatchMode=yes hp-mac "cd ~/hp-archive && tar -cf - '$P'" | tar  -xf - && echo "đã lấy lại $P"
