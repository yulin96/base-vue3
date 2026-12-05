#!/bin/sh
set -eu

repo_dir=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
exec codex --cd "$repo_dir" --sandbox read-only --ask-for-approval never "$@"
