#!/bin/bash
# Account material is never transported by Mac orchestration.
echo 'OWNER_ACTION: provision VPS provider credentials outside orchestration; keywatch is retired.' >&2
exit 2
