const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const FRONTEND_DIR = path.join(__dirname, 'frontend');
const indexPath = path.join(FRONTEND_DIR, 'index.html');

// 1. Read existing index.html
let html = fs.readFileSync(indexPath, 'utf8');

// 2. Prepare minified JS code
const scriptsToCombine = [
  'backend/node_modules/socket.io/client-dist/socket.io.min.js',
  'frontend/java/AppNorthScript.js',
  'frontend/src/services/AppNorthNotification.js',
  'frontend/java/AppNorthPayment.js',
  'frontend/java/AppNorthSlide.js',
  'frontend/java/AppNorthCatalog.js',
  'frontend/java/AppNorthLanguage.js',
  'frontend/java/AppNorthGlobalLoader.js',
  'frontend/src/services/AppNorthSearch.js',
  'frontend/src/services/AppNorthOrders.js',
  'frontend/src/services/AppNorthWishlist.js',
  'frontend/seller-products/AppNorthSellerCard.js',
  'frontend/seller-products/AppNorthSellerProductDetail.js',
  'frontend/src/services/AppNorthAiService.js',
];

console.log('Combining scripts...');
let combinedJS = '';
for (const rel of scriptsToCombine) {
  const fullPath = path.join(__dirname, rel);
  if (!fs.existsSync(fullPath)) {
    console.error('File not found:', fullPath);
    process.exit(1);
  }
  const code = fs.readFileSync(fullPath, 'utf8');
  const cleanCode = code.replace(/\/\/#\s*sourceMappingURL=.*$/gm, '');
  combinedJS += `\n;/* ${rel} */\n` + cleanCode + '\n;';
}

console.log('Minifying combined JS with esbuild...');
const esbuildPath = path.join(FRONTEND_DIR, 'node_modules', '.bin', 'esbuild');
const minifiedJS = execSync(
  `"${esbuildPath}" --minify --keep-names --target=es2018`,
  {
    input: combinedJS,
    maxBuffer: 20 * 1024 * 1024,
    encoding: 'utf8'
  }
);

// 3. Prepare CSS
console.log('Inlining CSS...');
const tailwindCss = fs.readFileSync(path.join(FRONTEND_DIR, 'css', 'tailwind.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(FRONTEND_DIR, 'css', 'style.css'), 'utf8');
const inlineCSS = `<style>\n${tailwindCss}\n${styleCss}\n</style>`;

// Replace CSS link tags
const cssLinksRegex = /<link rel="stylesheet" href="\/css\/tailwind\.css[^"]*">\s*<link rel="stylesheet" href="\/css\/style\.css[^"]*">/;
if (!cssLinksRegex.test(html)) {
  console.error('CSS link tags not found in index.html');
  process.exit(1);
}
html = html.replace(cssLinksRegex, inlineCSS);

// Replace Script tags
const scriptStartMarker = '<script src="/socket.io/socket.io.js"></script>';
const scriptEndMarker = '<script defer src="/src/services/AppNorthAiService.js?v=0000v11ai"></script>';

const startIndex = html.indexOf(scriptStartMarker);
const endIndex = html.indexOf(scriptEndMarker);

if (startIndex === -1 || endIndex === -1) {
  console.error('Script markers not found in index.html');
  process.exit(1);
}

const beforeScripts = html.substring(0, startIndex);
const afterScripts = html.substring(endIndex + scriptEndMarker.length);
const inlineScriptTag = `<script>\n${minifiedJS}\n</script>`;

html = beforeScripts + inlineScriptTag + afterScripts;

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Successfully updated frontend/index.html with all assets inlined!');

