#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
flutter create --no-pub --platforms=android,web --org com.vitalis --project-name vitalis_patient "$scratch/vitalis_patient"
for target in android web; do
  if [[ ! -d "$target" ]]; then cp -R "$scratch/vitalis_patient/$target" "./$target"; fi
done
if [[ ! -f .metadata ]]; then cp "$scratch/vitalis_patient/.metadata" .; fi
