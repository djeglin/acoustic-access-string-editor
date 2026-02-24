#!/usr/bin/env node

/**
 * Prepares the built extension for deployment via wchtools
 * Run after `npm run build`
 */

const fs = require('fs')
const path = require('path')

const DIST_DIR = path.join(__dirname, '..', 'dist')
const WCH_ASSETS_DIR = path.join(__dirname, '..', 'wch-assets', 'assets', 'query-editor')

// Clean and recreate target directory
if (fs.existsSync(WCH_ASSETS_DIR)) {
  fs.rmSync(WCH_ASSETS_DIR, { recursive: true })
}
fs.mkdirSync(WCH_ASSETS_DIR, { recursive: true })

// Copy all files from dist to wch-assets
function copyRecursive(src, dest) {
  const stats = fs.statSync(src)

  if (stats.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true })
    fs.readdirSync(src).forEach(child => {
      copyRecursive(path.join(src, child), path.join(dest, child))
    })
  } else {
    fs.copyFileSync(src, dest)
    console.log(`Copied: ${path.relative(DIST_DIR, src)}`)
  }
}

// Check if dist exists
if (!fs.existsSync(DIST_DIR)) {
  console.error('Error: dist/ folder not found. Run "npm run build" first.')
  process.exit(1)
}

// Copy dist contents
copyRecursive(DIST_DIR, WCH_ASSETS_DIR)

console.log('\n✓ Assets prepared in wch-assets/assets/query-editor/')
console.log('\nTo deploy, run:')
console.log('  wchtools push -A --dir ./wch-assets')
