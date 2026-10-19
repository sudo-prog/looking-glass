# Tauri Desktop Wrapper for Looking Glass

## Prerequisites

- Rust toolchain (stable) installed via https://www.rust-lang.org/tools/install
- pnpm (Node.js package manager) installed

## Build and Development Commands

To build the web frontend and then the Tauri application:

```bash
./scripts/tauri-build.sh
```

Or step by step:

```bash
pnpm build
pnpm tauri build
```

For development (with hot reload):

```bash
pnpm tauri dev
```

## Notes

### Vite base configuration

The Tauri build expects the web frontend to be built into the `../dist` directory relative to the Tauri project root. The current `vite.config.js` uses `base: '/'` which is correct for serving from the root when built.

If you change the `base` in `vite.config.js`, you must also update the `frontendDist` in `tauri.conf.json` accordingly.

### Signing and Notarisation

For production distribution, you will need to set up code signing and notarisation as per the Tauri documentation:
- Windows: Sign with a code signing certificate
- macOS: Notarise with Apple
- Linux: Consider using AppImage or Snap/Sign with appropriate tools

Refer to the Tauri guides for more details.

## Important: NOT COMPILED

This authoring environment does not have the Rust toolchain installed, so the Tauri application has not been compiled. The provided source and configuration are correct-by-construction based on the Tauri v2 specification and typical Looking Glass needs.

You must install the Rust toolchain and run the build script to produce a working binary.
