const fs = require('fs');
const path = require('path');

const FRONTEND_DIR = path.join(__dirname, 'frontend');
const indexPath = path.join(FRONTEND_DIR, 'index.html');
const PRIVATE_SRC_DIR = path.join(__dirname, 'private', 'frontend-src');
const STORAGE_CONFIG_PATH = path.join(__dirname, 'private', 'AppNorthStorageConfig.js');

// Sumber asli ada di private/frontend-src (tidak pernah disajikan ke publik).
// JANGAN membangun bundel dari file frontend yang sudah ter-obfuscate: tiap file
// membawa string-array sendiri, sehingga helper global seperti `_d` bisa saling
// menimpa dan menghasilkan URL kosong saat runtime.
const SOURCE_ROOT = process.env.NL_SRC_ROOT
  ? path.resolve(process.env.NL_SRC_ROOT)
  : (fs.existsSync(PRIVATE_SRC_DIR) ? PRIVATE_SRC_DIR : FRONTEND_DIR);

function resolveSource(rel) {
  if (rel.startsWith('frontend/')) {
    return path.join(SOURCE_ROOT, rel.slice('frontend/'.length));
  }
  return path.join(__dirname, rel);
}

// 1. Read existing index.html
let html = fs.readFileSync(indexPath, 'utf8');

// 2. Prepare ALL scripts including TranslationLoader and LanguageManager
const scriptsToCombine = [
  'backend/node_modules/socket.io/client-dist/socket.io.min.js',
  'frontend/java/AppNorthScript.js',
  'frontend/java/AppNorthAnalytics.js',
  'frontend/src/services/AppNorthNotification.js',
  'frontend/java/AppNorthPayment.js',
  'frontend/java/AppNorthSlide.js',
  'frontend/java/AppNorthCatalog.js',
  'frontend/java/AppNorthTranslationLoader.js',
  'frontend/java/AppNorthLanguageManager.js',
  'frontend/java/AppNorthLanguage.js',
  'frontend/java/AppNorthGlobalLoader.js',
  'frontend/src/services/AppNorthSearch.js',
  'frontend/src/services/AppNorthOrders.js',
  'frontend/src/services/AppNorthWishlist.js',
  'frontend/seller-products/AppNorthSellerCard.js',
  'frontend/seller-products/AppNorthSellerProductDetail.js',
  'frontend/src/services/AppNorthAiService.js',
];

console.log(`Combining all scripts including i18n modules (source: ${SOURCE_ROOT})...`);
if (!fs.existsSync(STORAGE_CONFIG_PATH)) {
  console.error('File privat tidak ditemukan:', STORAGE_CONFIG_PATH);
  process.exit(1);
}
// STORAGE_KEYS disisipkan sekali di awal bundel. File aslinya sengaja tidak
// disimpan di frontend agar tidak bisa diakses publik.
let combinedJS = `\n;/* private/AppNorthStorageConfig.js */\n${fs.readFileSync(STORAGE_CONFIG_PATH, 'utf8')}\n;`;
for (const rel of scriptsToCombine) {
  const fullPath = resolveSource(rel);
  if (!fs.existsSync(fullPath)) {
    console.error('File not found:', fullPath);
    process.exit(1);
  }
  let code = fs.readFileSync(fullPath, 'utf8');
  if ((code.match(/_0x[0-9a-f]{4,}/g) || []).length > 100) {
    console.error('Sumber sudah ter-obfuscate:', fullPath);
    console.error('Arahkan NL_SRC_ROOT ke sumber asli, mis. private/frontend-src.');
    process.exit(1);
  }
  // Strip source mapping
  code = code.replace(/\/\/#\s*sourceMappingURL=.*$/gm, '');
  combinedJS += `\n;/* ${rel} */\n` + code + '\n;';
}

console.log('Minifying combined JS with esbuild...');
const esbuild = require(path.join(FRONTEND_DIR, 'node_modules', 'esbuild'));
const minifiedJS = esbuild.transformSync(combinedJS, {
  minify: true,
  keepNames: true,
  target: 'es2018',
}).code;

// Obfuscate the bundle so it is unreadable in DevTools. Sources are also
// obfuscated in-place in this release, so in that case skip re-obfuscation
// (double obfuscation only bloats the output).
const obfuscatorHits = (minifiedJS.match(/_0x[0-9a-f]{4,}/g) || []).length;
let obfuscatedJS = minifiedJS;
if (obfuscatorHits > 100) {
  console.log(`Sources already obfuscated (${obfuscatorHits} hex identifiers) - skipping obfuscation step.`);
} else {
  console.log('Obfuscating combined JS (javascript-obfuscator)...');
  const JavaScriptObfuscator = require('javascript-obfuscator');
  obfuscatedJS = JavaScriptObfuscator.obfuscate(minifiedJS, {
    compact: true,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.5,
    deadCodeInjection: false,
    debugProtection: false,
    identifierNamesGenerator: 'hexadecimal',
    log: false,
    numbersToExpressions: true,
    renameGlobals: false, // CRITICAL: window.* dan handler onclick di HTML harus tetap ada namanya
    selfDefending: false,
    simplify: true,
    splitStrings: true,
    splitStringsChunkLength: 8,
    stringArray: true,
    stringArrayCallsTransform: true,
    stringArrayEncoding: ['base64'],
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayThreshold: 0.75,
    transformObjectKeys: false,
    unicodeEscapeSequence: false,
    sourceType: 'script',
  }).getObfuscatedCode();
}

// 3. Replace the existing large inline script in index.html
// Identifikasi akhir bundle lewat struktur (</script> pertama setelah marker),
// bukan via isi kode — aman walau blok lain sudah di-obfuscate.
const scriptStartRe = /<script async src="https:\/\/cdn\.jsdelivr\.net\/npm\/html2canvas@1\.4\.1\/dist\/html2canvas\.min\.js"><\/script>\s*<script>/;
const markerMatch = html.match(scriptStartRe);
const sIdx = markerMatch ? markerMatch.index : -1;

if (sIdx === -1) {
  console.error('Script marker not found in index.html');
  process.exit(1);
}

const bundleStart = sIdx + markerMatch[0].length;
const bundleEnd = html.indexOf('</script>', bundleStart);

if (bundleEnd === -1) {
  console.error('End of inline bundle not found in index.html');
  process.exit(1);
}

const oldBundleSize = bundleEnd - bundleStart;
html = html.substring(0, bundleStart) + '\n' + obfuscatedJS + '\n' + html.substring(bundleEnd);
console.log(`Replaced inline bundle (${oldBundleSize} -> ${obfuscatedJS.length} bytes)`);

// 4. Eliminate all 'public/' references in index.html
// Aman: replace literal "/public/" -> "/" (mount root & absolute domain sama-sama valid).
// JANGAN pakai regex (["'])\/public\/ karena bisa merusak string JS di bundle.
console.log('Eliminating public/ paths...');
html = html.replace(/\/public\//g, '/');

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Successfully updated frontend/index.html!');
