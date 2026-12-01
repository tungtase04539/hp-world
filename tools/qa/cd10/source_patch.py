"""Export portable JS diffs without rewriting any source-code lines."""
from pathlib import Path
import subprocess


def source_diff(before, after):
    before, after = Path(before).resolve(), Path(after).resolve()
    result = subprocess.run([
        'git', '-c', 'core.quotePath=false', 'diff', '--no-index', '--no-renames',
        '--src-prefix=a/', '--dst-prefix=b/', '--', str(before / 'js'), str(after / 'js'),
    ], capture_output=True)
    assert result.returncode in (0, 1), result.stderr
    lines = []
    for line in result.stdout.splitlines(keepends=True):
        if line.startswith((b'diff --git ', b'--- ', b'+++ ')):
            # Absolute no-index paths are a/work/... rather than a//work/....
            # New/deleted files can use either tree's root on both sides.
            for root in (before, after):
                for side in (b'a', b'b'):
                    line = line.replace(side + str(root).encode() + b'/', side + b'/')
        lines.append(line)
    return b''.join(lines)
