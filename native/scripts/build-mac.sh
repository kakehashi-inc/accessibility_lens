#!/usr/bin/env bash
set -euo pipefail

native_root="$(cd "$(dirname "$0")/.." && pwd)"
bin_root="$native_root/bin"
cache_root="${TMPDIR:-/tmp}/accessibility-lens-go-cache"

mkdir -p "$bin_root/darwin-arm64" "$bin_root/darwin-amd64" "$bin_root/darwin-universal" "$cache_root"

for architecture in arm64 amd64; do
    output_directory="$bin_root/darwin-$architecture"
    target_architecture="$architecture"
    (
        cd "$native_root"
        GOCACHE="$cache_root" \
            GOOS=darwin \
            GOARCH="$target_architecture" \
            CGO_ENABLED=0 \
            go build -trimpath -o "$output_directory/accessibility_lens_native" ./cmd/accessibility_lens_native
    )
done

lipo -create \
    "$bin_root/darwin-arm64/accessibility_lens_native" \
    "$bin_root/darwin-amd64/accessibility_lens_native" \
    -output "$bin_root/darwin-universal/accessibility_lens_native"

chmod 755 \
    "$bin_root/darwin-arm64/accessibility_lens_native" \
    "$bin_root/darwin-amd64/accessibility_lens_native" \
    "$bin_root/darwin-universal/accessibility_lens_native"

lipo -info "$bin_root/darwin-universal/accessibility_lens_native"
