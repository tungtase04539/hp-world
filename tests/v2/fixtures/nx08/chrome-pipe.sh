#!/bin/sh
# The output directory may be mounted noexec; keep the launcher in the checkout.
exec "${NX08_NODE:?NX08_NODE is required}" "${0%/*}/pipe.mjs" "$@"
