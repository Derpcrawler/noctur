/* eslint-disable @typescript-eslint/explicit-function-return-type */
// Noctur: afterPack check of what went into the package. Fails the build when app.asar holds
// anything outside the allowed top-level entries. When NOCTUR_PACKAGE_MARKERS names a file of
// regular expressions (one per line), it also fails when a file of the app's own code matches one
// of them. It also fails when the sidecar folder next to the archive holds anything but the core:
// the folder is copied whole from extra/sidecar, where an earlier build can leave a binary behind.
// Runs for every platform before signing.
const fs = require('fs')
const path = require('path')

const ALLOWED_TOP = new Set(['out', 'resources', 'node_modules', 'package.json', 'LICENSE'])
// The core is the only file scripts/prepare.mjs puts into extra/sidecar.
const ALLOWED_SIDECAR = /^mihomo(\.exe)?$/

function loadMarkers() {
  const name = process.env.NOCTUR_PACKAGE_MARKERS
  if (!name) return []
  const file = path.resolve(name)
  if (!fs.existsSync(file)) throw new Error(`NOCTUR_PACKAGE_MARKERS: ${file} does not exist`)
  return fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => new RegExp(l))
}

function loadAsar() {
  // @electron/asar comes with electron-builder; pnpm does not hoist it to the project root.
  const builder = require.resolve('app-builder-lib', { paths: [require.resolve('electron-builder')] })
  return require(require.resolve('@electron/asar', { paths: [builder] }))
}

function asarPath(context) {
  const name = context.packager.appInfo.productFilename
  return context.electronPlatformName === 'darwin'
    ? path.join(context.appOutDir, `${name}.app`, 'Contents', 'Resources', 'app.asar')
    : path.join(context.appOutDir, 'resources', 'app.asar')
}

function check(archive, asar, markers = loadMarkers()) {
  const entries = asar.listPackage(archive)
  const problems = []
  for (const top of new Set(entries.map((p) => p.split(/[\\/]/)[1]).filter(Boolean))) {
    if (!ALLOWED_TOP.has(top)) problems.push(`unexpected top-level entry: ${top}`)
  }
  // Markers are checked in the app's own files; node_modules are third-party code.
  if (!markers.length) return problems
  for (const entry of entries) {
    const rel = entry.replace(/^[\\/]/, '')
    if (!/^(out|resources)[\\/].+\.(js|mjs|cjs|html|css|json|txt|md)$/.test(rel)) continue
    let text
    try {
      text = asar.extractFile(archive, rel).toString('utf8')
    } catch {
      continue // a directory
    }
    for (const m of markers) if (m.test(text)) problems.push(`${rel} contains ${m}`)
  }
  return problems
}

// Files in the packaged sidecar folder that are not the core. Dot files are left to the packager.
function checkSidecar(dir) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => !f.startsWith('.') && !ALLOWED_SIDECAR.test(f))
    .map((f) => `unexpected file in sidecar: ${f}`)
}

exports.check = check
exports.checkSidecar = checkSidecar
exports.default = async function (context) {
  const archive = asarPath(context)
  const markers = loadMarkers()
  const problems = [
    ...check(archive, loadAsar(), markers),
    ...checkSidecar(path.join(path.dirname(archive), 'sidecar'))
  ]
  if (problems.length) {
    throw new Error(`the package holds files that must not ship:\n  ${problems.join('\n  ')}`)
  }
  console.log(`  • app.asar contents checked (${path.basename(context.appOutDir)}, ${markers.length} markers)`)
}
