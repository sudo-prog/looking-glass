#!/usr/bin/env node
import { readFileSync, readdirSync, existsSync, statSync } from 'fs';
import { resolve } from 'path';

// Load capacitor config
const configPath = resolve('capacitor.config.json');
let config;
try {
  const configContent = readFileSync(configPath, 'utf8');
  config = JSON.parse(configContent);
} catch (error) {
  console.error(`Error reading capacitor config: ${error.message}`);
  process.exit(1);
}

// Extract asset paths from config
const getAssetPaths = (config) => {
  const paths = [];
  
  // Splash screen
  if (config.plugins?.SplashScreen?.androidSplashResourceName) {
    const splashName = config.plugins.SplashScreen.androidSplashResourceName;
    // Look for splash.png in resources/
    paths.push({
      name: 'Splash screen',
      path: `resources/${splashName}.png`,
      fullPath: resolve(`resources/${splashName}.png`)
    });
  }
  
  // Icons - look for capacitor-generated icons or check public/
  // Since we don't have native folders, we'll check public/ for common icon names
  const publicDir = resolve('public');
  if (existsSync(publicDir)) {
    const files = readdirSync(publicDir);
    // Look for common icon files
    const iconPatterns = ['icon-', 'apple-touch-icon', 'favicon'];
    files.forEach(file => {
      if (iconPatterns.some(pattern => file.startsWith(pattern)) && 
          (file.endsWith('.png') || file.endsWith('.jpg') || file.endsWith('.jpeg'))) {
        paths.push({
          name: `Icon: ${file}`,
          path: `public/${file}`,
          fullPath: resolve(`public/${file}`)
        });
      }
    });
  }
  
  return paths;
};

// Check if assets exist
const assetPaths = getAssetPaths(config);
let missingAssets = 0;

console.log('Capacitor Asset Validation Report');
console.log('================================');

if (assetPaths.length === 0) {
  console.log('No asset paths found in config to validate.');
  console.log('This is expected if native resources are not yet generated.');
  process.exit(0);
}

// A 0-byte or non-image file is NOT a valid asset. `existsSync` alone let a
// fabricated empty splash.png report as [OK] — verify size AND PNG magic bytes.
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function validateAsset(asset) {
  if (!existsSync(asset.fullPath)) {
    return { ok: false, reason: 'file does not exist' };
  }
  const stat = statSync(asset.fullPath);
  if (!stat.isFile()) return { ok: false, reason: 'not a regular file' };
  if (stat.size === 0) return { ok: false, reason: 'file is 0 bytes (placeholder, not a real asset)' };
  if (asset.fullPath.endsWith('.png')) {
    const head = readFileSync(asset.fullPath).subarray(0, 8);
    if (!head.equals(PNG_MAGIC)) {
      return { ok: false, reason: 'not a valid PNG (bad magic bytes)' };
    }
  }
  return { ok: true };
}

assetPaths.forEach(asset => {
  const res = validateAsset(asset);
  if (res.ok) {
    console.log(`[OK]  ${asset.name}: ${asset.path}`);
  } else {
    console.log(`[MISSING] ${asset.name}: ${asset.path} — ${res.reason}`);
    missingAssets++;
  }
});

console.log('');
if (missingAssets > 0) {
  console.log(`Validation failed: ${missingAssets} asset(s) missing or invalid.`);
  process.exit(1);
} else {
  console.log('All assets validated successfully.');
  process.exit(0);
}