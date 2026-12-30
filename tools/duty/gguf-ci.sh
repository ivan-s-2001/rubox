#!/usr/bin/env bash
set -Eeuo pipefail
: "${RUNNER_TEMP:?}"
mode=${1:?mode}
out=${2:?output path}
d="$RUNNER_TEMP/duty-exact-cache"
common=(--server "$d/runtime/llama-b13368/llama-server" --talker "$d/exact-talk-Q8_0.gguf" --mmproj "$d/exact-mmproj-bf16.gguf" --proof "$d/exact-icl-proof.json" --out "$out" --threads 4)
node tools/duty/gguf-run.mjs "$mode" "${common[@]}" "${@:3}"
