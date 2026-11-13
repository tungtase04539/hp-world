"""The immutable port runner with a read-only, five-second traffic sidecar."""
import os
from port import main

if __name__ == '__main__':
    os.environ['TRJAM_SIDECAR'] = '1'
    main()
