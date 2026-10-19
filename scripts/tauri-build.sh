#!/usr/bin/env bash
set -euo pipefail

echo "Checking for Tauri prerequisites..."
if ! command -v cargo &> /dev/null; then
    echo "Error: cargo is not installed. Please install Rust toolchain from https://rustup.rs"
    echo "After installing, you can run: pnpm tauri dev or pnpm tauri build"
    exit 1
fi

if ! command -v pnpm &> /dev/null; then
    echo "Error: pnpm is not installed. Please install pnpm."
    exit 1
fi

echo "Prerequisites check passed."
echo "To develop: pnpm tauri dev"
echo "To build: pnpm tauri build"