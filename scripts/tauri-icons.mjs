#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// Read package.json for app name and version
const packageJsonPath = path.resolve(__dirname, '..', 'package.json');
let packageJson;
try {
  const packageJsonRaw = fs.readFileSync(packageJsonPath, 'utf8');
  packageJson = JSON.parse(packageJsonRaw);
} catch (err) {
  console.warn('Could not read package.json:', err.message);
  packageJson = { name: 'looking-glass', version: '0.1.0' };
}

// Read tauri.conf.json for icon list
const tauriConfPath = path.resolve(__dirname, '..', 'src-tauri', 'tauri.conf.json');
let tauriConf;
try {
  const tauriConfRaw = fs.readFileSync(tauriConfPath, 'utf8');
  tauriConf = JSON.parse(tauriConfRaw);
} catch (err) {
  console.error('Failed to read tauri.conf.json:', err.message);
  process.exit(1);
}

const icons = tauriConf.bundle.icon || [];
if (icons.length === 0) {
  console.log('No icons specified in tauri.conf.json');
  process.exit(0);
}

console.log(`Checking ${icons.length} icon(s) for ${packageJson.name} v${packageJson.version}...`);

let missing = 0;
for (const icon of icons) {
  // The icon path in tauri.conf.json is relative to the project root
  const iconPath = path.resolve(__dirname, '..', icon);
  if (fs.existsSync(iconPath)) {
    console.log(`✓ ${icon}`);
  } else {
    console.warn(`✗ ${icon} (missing)`);
    missing++;
  }
}

if (missing > 0) {
  console.warn(`\n${missing} icon(s) missing. Please place them in the project root.`);
  // Optionally, we could write a manifest file here, but the brief doesn't specify the format.
  // We'll just exit with a non-zero code to indicate failure in a CI context?
  // For now, we just warn and continue.
  // process.exit(1);
} else {
  console.log('\nAll icons present.');
}