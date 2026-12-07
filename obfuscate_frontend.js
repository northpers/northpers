/**
 * obfuscate_frontend.js
 * ---------------------------------------------------------------------------
 * Mengamankan aset frontend yang disajikan ke publik:
 *
 *  1. CSS  -> minify (hapus komentar, rapatkan spasi) + versi ?v= berbasis hash
 *  2. JS   -> obfuscate (javascript-obfuscator) untuk script inline yang masih polos
 *  3. HTML -> hapus komentar, minify <style> inline, rapatkan indentasi,
 *             JSON-LD tetap utuh (dipakai mesin pencari)
 *  4. JSON -> minify (locale/bahasa)
 *
 * Semua file JS yang sudah ter-obfuscate tidak di-obfuscate ulang.
 * Jalankan: node obfuscate_frontend.js
 * ---------------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const FRONTEND_DIR = path.join(ROOT, 'frontend');
const BACKUP_DIR = path.join(ROOT, 'backups');
const JavaScriptObfuscator = require('javascript-obfuscator');

const SKIP_FILES = new Set([
    path.join(FRONTEND_DIR, 'html', 'AppNorthChatWidget.html'), // sumber markup widget (biar tetap gampang diedit)
]);

const OBFUSCATOR_OPTIONS = {
    compact: true,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.5,
    deadCodeInjection: false,
    debugProtection: false,
    identifierNamesGenerator: 'hexadecimal',
    log: false,
    numbersToExpressions: true,
    renameGlobals: false,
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
};

/* ----------------------------- utilitas ----------------------------- */

function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === 'backups' || entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else out.push(full);
    }
    return out;
}

function hashFile(file) {
    const hash = crypto.createHash('md5');
    try {
        hash.update(fs.readFileSync(file));
    } catch (err) {
        hash.update(file);
    }
    return hash.digest('hex').slice(0, 8);
}

function isObfuscated(code) {
    return (code.match(/_0x[0-9a-f]{4,}/g) || []).length > 20;
}

/* ----------------------------- CSS ----------------------------- */

function minifyCss(css) {
    return css
        .replace(/\/\*[\s\S]*?\*\//g, '') // komentar
        .replace(/\s*([{}:;,>~+])\s*/g, '$1') // spasi di sekitar operator
        .replace(/;}/g, '}')
        .replace(/\s+/g, ' ')
        .replace(/\s*!important/g, '!important')
        .trim();
}

/* ----------------------------- HTML ----------------------------- */

/* Hapus komentar HTML (kecuali conditional comment). */
function stripHtmlComments(html) {
    return html.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
}

/* Merapikan indentasi: hapus spasi di awal baris, rapikan baris kosong.
   Area <pre>/<textarea> tidak boleh disentuh (indentasi = isi). */
function squeezeIndentation(html) {
    const protectedBlocks = [];
    const store = (match) => {
        protectedBlocks.push(match);
        return `\u0000PROTECTED${protectedBlocks.length - 1}\u0000`;
    };
    let out = html.replace(/<(pre|textarea)\b[\s\S]*?<\/\1>/gi, store);
    out = out
        .split('\n')
        .map((line) => line.replace(/^[ \t]+/, ''))
        .filter((line, index, arr) => !(line.trim() === '' && (index === 0 || arr[index - 1].trim() === '')))
        .join('\n');
    out = out.replace(/\u0000PROTECTED(\d+)\u0000/g, (m, idx) => protectedBlocks[Number(idx)]);
    return out;
}

/* Proses blok <script> inline: ld+json di-minify, JS polos di-obfuscate. */
function processInlineScripts(html, report) {
    const totalOpen = (html.match(/<script\b[^>]*>/gi) || []).length;
    const closeCount = (html.match(/<\/script>/gi) || []).length;
    if (totalOpen !== closeCount) {
        console.log('  Lewati proses script inline (jumlah tag tidak seimbang)');
        return html;
    }
    const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi;
    return html.replace(re, (full, attrs, body) => {
        const typeMatch = attrs.match(/type=["']application\/ld\+json["']/i);
        if (typeMatch) {
            try {
                const minified = JSON.stringify(JSON.parse(body));
                report.ldJson += 1;
                return `<script${attrs}>${minified}</script>`;
            } catch (err) {
                return full; // biarkan kalau JSON tidak valid
            }
        }
        const code = body.trim();
        if (code.length < 40) return full;
        if (isObfuscated(code)) {
            report.jsSudah += 1;
            return full;
        }
        try {
            const out = JavaScriptObfuscator.obfuscate(code, OBFUSCATOR_OPTIONS).getObfuscatedCode();
            report.jsObf += 1;
            return `<script${attrs}>${out}</script>`;
        } catch (err) {
            report.jsGagal += 1;
            return full;
        }
    });
}

/* Minify <style> inline. */
function processInlineStyles(html, report) {
    const re = /<style([^>]*)>([\s\S]*?)<\/style>/gi;
    return html.replace(re, (full, attrs, body) => {
        if (body.trim().length < 40) return full;
        report.css += 1;
        return `<style${attrs}>${minifyCss(body)}</style>`;
    });
}

/* ----------------------------- main ----------------------------- */

function main() {
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const backupRoot = path.join(BACKUP_DIR, `obfuscate-${stamp}`);
    fs.mkdirSync(backupRoot, { recursive: true });

    const report = { css: 0, jsObf: 0, jsSudah: 0, jsGagal: 0, ldJson: 0, json: 0, html: 0 };

    /* ---------- 1. CSS ---------- */
    const cssFiles = walk(path.join(FRONTEND_DIR, 'css')).filter((f) => f.endsWith('.css'));
    const cssVersion = {};
    cssFiles.forEach((file) => {
        const rel = path.relative(ROOT, file);
        const backup = path.join(backupRoot, rel);
        fs.mkdirSync(path.dirname(backup), { recursive: true });
        fs.copyFileSync(file, backup);
        const src = fs.readFileSync(file, 'utf8');
        if (src.length < 200) {
            cssVersion[rel.replace(/^frontend/, '')] = hashFile(file);
            return; // file kecil: biarkan
        }
        let banner = '';
        let body = src;
        const bannerMatch = src.match(/\/\*[\s\S]*?\*\//);
        if (bannerMatch && bannerMatch[0].startsWith('/*!')) {
            banner = bannerMatch[0] + '\n';
            body = src.replace(bannerMatch[0], '');
        }
        const min = banner + minifyCss(body);
        fs.writeFileSync(file, min, 'utf8');
        cssVersion[rel.replace(/^frontend/, '')] = hashFile(file);
        console.log(`  CSS  ${rel}  ${src.length} -> ${min.length} byte`);
    });

    /* ---------- 2. JSON (locale/bahasa) ---------- */
    const jsonFiles = walk(FRONTEND_DIR).filter(
        (f) => f.endsWith('.json') && (f.includes(`${path.sep}locales${path.sep}`) || f.includes(`${path.sep}lang${path.sep}`))
    );
    jsonFiles.forEach((file) => {
        const rel = path.relative(ROOT, file);
        const backup = path.join(backupRoot, rel);
        fs.mkdirSync(path.dirname(backup), { recursive: true });
        fs.copyFileSync(file, backup);
        const src = fs.readFileSync(file, 'utf8');
        try {
            const min = JSON.stringify(JSON.parse(src));
            if (min.length < src.length) {
                fs.writeFileSync(file, min, 'utf8');
                report.json += 1;
            }
        } catch (err) {
            /* biarkan */
        }
    });

    /* ---------- 3. HTML ---------- */
    const htmlFiles = walk(FRONTEND_DIR).filter((f) => f.endsWith('.html'));
    htmlFiles.forEach((file) => {
        if (SKIP_FILES.has(file)) return;
        const rel = path.relative(ROOT, file);
        const backup = path.join(backupRoot, rel);
        fs.mkdirSync(path.dirname(backup), { recursive: true });
        fs.copyFileSync(file, backup);

        let src = fs.readFileSync(file, 'utf8');
        const before = src.length;

        src = processInlineScripts(src, report);
        src = processInlineStyles(src, report);
        src = stripHtmlComments(src);
        src = squeezeIndentation(src);

        // versi ?v= untuk CSS ikut diperbarui (cache busting)
        Object.keys(cssVersion).forEach((url) => {
            const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`(${escaped}\\?v=)([a-zA-Z0-9]+)`, 'g');
            src = src.replace(re, `$1${cssVersion[url]}`);
        });

        if (src !== fs.readFileSync(file, 'utf8')) {
            fs.writeFileSync(file, src, 'utf8');
            report.html += 1;
            console.log(`  HTML ${rel}  ${before} -> ${src.length} byte`);
        }
    });

    console.log('\n== Ringkasan ==');
    console.log(`  CSS file diminify      : ${cssFiles.length}`);
    console.log(`  JSON diminify          : ${report.json}`);
    console.log(`  HTML diproses          : ${report.html} / ${htmlFiles.length}`);
    console.log(`  <style> inline diminify: ${report.css}`);
    console.log(`  script inline di-obf   : ${report.jsObf} (sudah obf: ${report.jsSudah}, gagal: ${report.jsGagal})`);
    console.log(`  JSON-LD diminify       : ${report.ldJson}`);
    console.log(`  Backup                 : ${path.relative(ROOT, backupRoot)}`);
}

main();
