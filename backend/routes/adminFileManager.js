const express = require('express');
const { exec } = require('child_process');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { adminAuth } = require('./admin');
const { getModels } = require('../services/aiModelRouter');
const { sendPrompt } = require('../services/aiProviderRegistry');

router.use(adminAuth);

const BASE_DIR = '/home/hostinesia/northline';
const AI_CODE_TIMEOUT_MS = Math.max(30000, Number(process.env.NP_CODE_AI_TIMEOUT) || 90000);
const AI_COMMAND_TIMEOUT_MS = Math.max(30000, Number(process.env.NP_CODE_COMMAND_TIMEOUT) || 300000);
const MAX_UPLOAD_SIZE = 50 * 1024 * 1024;
const ALLOWED_TEXT_EXT = ['.js', '.json', '.css', '.html', '.htm', '.ts', '.jsx', '.tsx', '.md', '.txt', '.env', '.yml', '.yaml', '.xml', '.sql', '.sh', '.py', '.php', '.conf', '.cfg', '.log', '.csv', '.svg', '.gitignore', '.npmrc', '.editorconfig', '.eslintrc', '.prettierrc', '.bak', '.config',
  // file program / code lainnya (mode editing VS Code)
  '.mjs', '.cjs', '.jsonc', '.scss', '.sass', '.less', '.vue', '.markdown', '.ini', '.toml', '.bash', '.zsh', '.ps1', '.bat', '.cmd',
  '.c', '.h', '.cpp', '.cc', '.cxx', '.hpp', '.cs', '.java', '.kt', '.go', '.rs', '.rb', '.pl', '.lua', '.dart', '.swift', '.m', '.mm',
  '.xsl', '.xsd', '.dtd', '.dockerfile', '.dockerignore', '.lock', '.properties', '.gql', '.graphql', '.prisma'];

function safePath(reqPath) {
    const resolved = path.resolve(BASE_DIR, reqPath || '.');
    if (!resolved.startsWith(BASE_DIR)) return null;
    return resolved;
}

// Ekstensi untuk keperluan "bisa diedit": tangani dotfile (.env, .gitignore, ...) & Dockerfile
function editableExt(filePath) {
    const base = path.basename(filePath).toLowerCase();
    if (base === '.env' || base === '.gitignore' || base === '.dockerignore' || base === '.npmrc' || base === '.editorconfig' || base === '.eslintrc' || base === '.prettierrc') return base;
    if (base === 'dockerfile') return '.dockerfile';
    return path.extname(filePath).toLowerCase();
}

// ===== AI auto-edit (mode build) =====
// Model boleh mengubah file langsung dengan blok:
//   <<<NPEDIT: path/relatif>>>
//   <isi file lengkap>
//   <<<END:NPEDIT>>>
//   <<<NPDELETE: path/relatif>>>
const AI_EDIT_MAX_FILES = 12;
const AI_EDIT_MAX_BYTES = 2 * 1024 * 1024;
const AI_BLOCKED_SEGMENTS = new Set(['node_modules', '.git', '.pm2', '.npm', '.cache']);

function aiNormalizeRelPath(input) {
    let p = String(input || '').trim().replace(/\\/g, '/');
    if (!p) return null;
    p = p.replace(/^\.\//, '').replace(/^["'`]+|["'`]+$/g, '').trim();
    if (!p || p.startsWith('/') || p.includes('\0')) return null;
    if (p.includes('..')) return null;
    const parts = p.split('/').filter(Boolean);
    if (!parts.length) return null;
    if (AI_BLOCKED_SEGMENTS.has(parts[0])) return null;
    return parts.join('/');
}

function aiApplyEdits(rawReply) {
    const text = String(rawReply || '');
    const edits = [];
    const errors = [];

    const writeRe = /<<<NPEDIT:\s*([^\n>]+?)\s*>>>\r?\n?([\s\S]*?)<<<END:NPEDIT>>>/g;
    const delRe = /<<<NPDELETE:\s*([^\n>]+?)\s*>>>/g;

    let m;
    while ((m = writeRe.exec(text)) !== null) {
        if (edits.length >= AI_EDIT_MAX_FILES) { errors.push('Batas maksimal ' + AI_EDIT_MAX_FILES + ' file per permintaan tercapai.'); break; }
        const rel = aiNormalizeRelPath(m[1]);
        if (!rel) { errors.push('Path edit tidak valid: ' + String(m[1] || '').trim()); continue; }
        const resolved = safePath(rel);
        if (!resolved) { errors.push('Path di luar project: ' + rel); continue; }
        if (!ALLOWED_TEXT_EXT.includes(editableExt(resolved))) { errors.push('Tipe file tidak diizinkan untuk diedit: ' + rel); continue; }
        const content = m[2];
        if (content.length > AI_EDIT_MAX_BYTES) { errors.push('File terlalu besar: ' + rel); continue; }
        let oldContent = null;
        try {
            if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) oldContent = fs.readFileSync(resolved, 'utf8');
        } catch (e) { /* anggap file baru */ }
        // Pengaman: jangan biarkan model menimpa file besar dengan isi yang jauh lebih pendek
        // (biasanya karena konteks file terpotong).
        if (oldContent != null && oldContent.length > 20000 && content.length < oldContent.length * 0.35) {
            errors.push('Perubahan pada ' + rel + ' dibatalkan: isi file mengecil drastis (berisiko terpotong).');
            continue;
        }
        try {
            fs.mkdirSync(path.dirname(resolved), { recursive: true });
            fs.writeFileSync(resolved, content, 'utf8');
            edits.push({ filePath: rel, action: 'write', oldContent, newContent: content, created: oldContent === null });
        } catch (e) {
            errors.push('Gagal menulis ' + rel + ': ' + e.message);
        }
    }

    while ((m = delRe.exec(text)) !== null) {
        if (edits.length >= AI_EDIT_MAX_FILES) { errors.push('Batas maksimal ' + AI_EDIT_MAX_FILES + ' file per permintaan tercapai.'); break; }
        const rel = aiNormalizeRelPath(m[1]);
        if (!rel) { errors.push('Path hapus tidak valid: ' + String(m[1] || '').trim()); continue; }
        const resolved = safePath(rel);
        if (!resolved) { errors.push('Path di luar project: ' + rel); continue; }
        try {
            if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) { errors.push('File tidak ditemukan: ' + rel); continue; }
            const oldContent = fs.readFileSync(resolved, 'utf8');
            fs.unlinkSync(resolved);
            edits.push({ filePath: rel, action: 'delete', oldContent, newContent: null, created: false });
        } catch (e) {
            errors.push('Gagal menghapus ' + rel + ': ' + e.message);
        }
    }

    const cleaned = text
        .replace(/<<<NPEDIT:\s*[^\n>]+?\s*>>>\r?\n?[\s\S]*?<<<END:NPEDIT>>>/g, '')
        .replace(/<<<NPDELETE:\s*[^\n>]+?\s*>>>/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    return { reply: cleaned, edits, errors };
}

function aiExtractBuildCommands(rawReply) {
    const commands = [];
    const errors = [];
    const reply = String(rawReply || '').replace(/<<<NPBUILD:([\s\S]*?)>>>/g, (marker, value) => {
        const command = String(value || '').trim();
        if (commands.length < 3 && command.length > 0 && command.length <= 500 && !/[\0\r\n]/.test(command)) {
            commands.push(command);
        } else {
            errors.push('Perintah terminal AI tidak valid atau melebihi batas; perintah tidak ditampilkan.');
        }
        return '';
    });
    return { reply: reply.replace(/\n{3,}/g, '\n\n').trim(), commands, errors };
}

function aiExtractBrowserUrl(rawReply) {
    let openUrl = null;
    const errors = [];
    const reply = String(rawReply || '').replace(/<<<NPBROWSER:([\s\S]*?)>>>/g, (marker, value) => {
        if (openUrl) {
            errors.push('Hanya satu website dapat dibuka per respons AI.');
            return '';
        }
        try {
            const parsed = new URL(String(value || '').trim());
            if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
                !parsed.username && !parsed.password && parsed.href.length <= 2048) {
                openUrl = parsed.href;
            } else {
                errors.push('URL dari AI tidak valid; website tidak dibuka.');
            }
        } catch (err) {
            errors.push('URL dari AI tidak valid; website tidak dibuka.');
        }
        return '';
    });
    return { reply: reply.replace(/\n{3,}/g, '\n\n').trim(), openUrl, errors };
}

function getFileInfo(filePath, baseDir) {
    try {
        const stat = fs.statSync(filePath);
        const rel = path.relative(baseDir, filePath);
        const ext = path.extname(filePath).toLowerCase();
        const isDir = stat.isDirectory();
        let type = 'file';
        if (isDir) type = 'folder';
        else if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.ico', '.bmp', '.avif', '.tif', '.tiff'].includes(ext)) type = 'image';
        else if (['.mp4', '.webm', '.avi', '.mkv'].includes(ext)) type = 'video';
        else if (['.mp3', '.wav', '.ogg', '.flac'].includes(ext)) type = 'audio';
        else if (['.pdf'].includes(ext)) type = 'pdf';
        else if (['.zip', '.tar', '.gz', '.rar', '.7z'].includes(ext)) type = 'archive';

        return {
            name: path.basename(filePath),
            path: rel,
            type: type,
            size: isDir ? 0 : stat.size,
            modified: stat.mtime.toISOString(),
            created: stat.birthtime.toISOString(),
            permissions: (stat.mode & 0o777).toString(8),
            isDirectory: isDir,
            isEditable: !isDir && ALLOWED_TEXT_EXT.includes(editableExt(filePath)),
            isImage: type === 'image'
        };
    } catch (e) {
        return null;
    }
}

router.get('/list', async (req, res) => {
    try {
        const dirPath = safePath(req.query.path || '.');
        if (!dirPath) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (!fs.existsSync(dirPath)) {
            return res.status(404).json({ success: false, message: 'Directory not found' });
        }

        const stat = fs.statSync(dirPath);
        if (!stat.isDirectory()) {
            return res.status(400).json({ success: false, message: 'Not a directory' });
        }

        const items = [];
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(dirPath, entry.name);
            const info = getFileInfo(fullPath, BASE_DIR);
            if (info) items.push(info);
        }

        items.sort((a, b) => {
            if (a.isDirectory && !b.isDirectory) return -1;
            if (!a.isDirectory && b.isDirectory) return 1;
            return a.name.localeCompare(b.name);
        });

        const relPath = path.relative(BASE_DIR, dirPath);
        const breadcrumb = relPath ? relPath.split(path.sep) : [];

        res.json({
            success: true,
            path: relPath || '/',
            breadcrumb: breadcrumb,
            items: items,
            totalItems: items.length,
            totalSize: items.reduce((sum, i) => sum + (i.isDirectory ? 0 : i.size), 0)
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.get('/read', async (req, res) => {
    try {
        const filePath = safePath(req.query.path);
        if (!filePath) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: 'File not found' });
        }

        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            return res.status(400).json({ success: false, message: 'Cannot read directory' });
        }

        if (stat.size > 2 * 1024 * 1024) {
            return res.status(400).json({ success: false, message: 'File too large to read (' + (stat.size / 1024 / 1024).toFixed(1) + 'MB)' });
        }

        const ext = editableExt(filePath);
        if (!ALLOWED_TEXT_EXT.includes(ext)) {
            return res.status(400).json({ success: false, message: 'Binary file, cannot display' });
        }

        const content = fs.readFileSync(filePath, 'utf8');
        const info = getFileInfo(filePath, BASE_DIR);

        res.json({
            success: true,
            file: info,
            content: content
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post('/write', async (req, res) => {
    try {
        const { filePath, content } = req.body;
        const resolved = safePath(filePath);
        if (!resolved) return res.status(400).json({ success: false, message: 'Invalid path' });

        fs.writeFileSync(resolved, content, 'utf8');
        res.json({ success: true, message: 'File saved successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// NP Code uses only enabled GitHub Copilot models from Admin > Model AI.
router.post('/ai-suggest', async (req, res) => {
    const startedAt = Date.now();
    try {
        const { filePath, name, lang, content, instruction } = req.body || {};
        const history = Array.isArray(req.body && req.body.history) ? req.body.history : [];
        const attachments = Array.isArray(req.body && req.body.attachments) ? req.body.attachments : [];
        const mode = (req.body && req.body.mode === 'plan') ? 'plan' : 'build';
        const requestedVariant = req.body && typeof req.body.variant === 'string' ? req.body.variant : 'standard';
        const variant = ['standard', 'fast', 'detailed'].includes(requestedVariant) ? requestedVariant : 'standard';
        const wantProvider = (req.body && typeof req.body.provider === 'string' && req.body.provider.trim()) ? req.body.provider.trim() : null;
        const wantModel = (req.body && typeof req.body.model === 'string' && req.body.model.trim()) ? req.body.model.trim() : null;
        if (wantProvider && wantProvider !== 'copilot') {
            return res.status(400).json({ success: false, message: 'NP Code hanya menggunakan model GitHub Copilot.' });
        }

        let code = typeof content === 'string' ? content : '';
        if (!code && filePath) {
            const resolved = safePath(filePath);
            if (resolved && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
                const st = fs.statSync(resolved);
                if (st.size <= 2 * 1024 * 1024) code = fs.readFileSync(resolved, 'utf8');
            }
        }
        const MAX = mode === 'build' ? 60000 : 12000;
        const snippet = code.length > MAX ? code.slice(0, MAX) + '\n... (dipotong)' : code;
        const safeName = String(name || (filePath ? path.basename(filePath) : '') || '');
        const safeLang = String(lang || '');
        let relFilePath = '';
        try {
            const rp = filePath ? safePath(filePath) : null;
            if (rp) relFilePath = path.relative(BASE_DIR, rp).replace(/\\/g, '/');
        } catch (e) { /* ignore */ }

        const modePrompt = mode === 'plan'
            ? 'Mode: PLAN. Buat rencana langkah yang jelas dan ringkas; jangan menulis seluruh kode final. Sebutkan file/baris yang perlu diubah dan urutan pengerjaan. Jangan membuat blok edit.'
            : [
                'Mode: BUILD. Kamu boleh mengubah file project secara langsung.',
                'Jika pengguna meminta membuat/mengubah/menghapus kode, tulis perubahan sebagai blok edit berikut (bukan markdown):',
                'Untuk menulis atau mengganti seluruh isi file:',
                '<<<NPEDIT: path/relatif/dari/root/project>>>',
                '(isi file lengkap di sini)',
                '<<<END:NPEDIT>>>',
                'Untuk menghapus file: <<<NPDELETE: path/relatif>>>',
                'Aturan: path relatif dari root project (contoh: backend/routes/adminFileManager.js), jangan absolute, jangan pakai .., jangan node_modules/.git.',
                'Selalu tulis ISI FILE LENGKAP di dalam blok NPEDIT karena file akan ditimpa seluruhnya. Jangan memakai tanda ``` di dalam blok.',
                'Boleh beberapa blok sekaligus. Tulis penjelasan singkat di luar blok. Jika tidak perlu mengubah file, jangan membuat blok edit.',
                'Jika kode yang diberikan terpotong (ada tanda ... (dipotong)), jangan menulis ulang seluruh file; jelaskan patch yang diperlukan saja.',
                'Jika pengguna meminta menjalankan build, test, lint, atau perintah terminal lain, ajukan perintah satu baris memakai <<<NPBUILD: npm run <script-yang-tersedia> >>>. Gunakan hanya script package.json yang tercantum di konteks; jangan mengarang script. Jangan menjalankannya sendiri; pengguna harus menyetujui tombol Run di chat.',
                'Jika pengguna secara eksplisit meminta membuka atau melihat sebuah URL, keluarkan <<<NPBROWSER: https://example.com >>>. Jangan membuka URL yang tidak diminta.'
            ].join(' ');
        const variantPrompt = variant === 'fast'
            ? 'Response variant: FAST. Be concise and prioritize the direct answer or smallest complete implementation.'
            : variant === 'detailed'
                ? 'Response variant: DETAILED. Explain the result clearly and include relevant implementation details without exposing private chain-of-thought.'
                : 'Response variant: STANDARD. Give a clear, balanced answer.';

        const systemPrompt = [
            'Kamu asisten chat untuk admin website.',
            'Percakapan ini bebas seperti chat biasa: jawab pesan pengguna secara langsung dan normal. Jangan otomatis menjawab/menampilkan kode hanya karena sebuah file dibuka atau diberikan sebagai konteks.',
            'Konten kode file hanya KONTEKS baca; JANGAN menampilkan atau menulis ulang seluruh file/seluruh kode kecuali pengguna memberi perintah untuk MERUBAH/MENULIS/MENAMBAH/MENGHAPUS kode.',
            'Jika diminta mengubah kode: pada mode PLAN jelaskan patch minimal; pada mode BUILD tulis file lengkap di dalam blok NPEDIT.',
            'Terminal dan browser adalah tindakan berbasis persetujuan: jangan mengaku telah menjalankan command atau membuka URL sebelum mengeluarkan marker tindakan terkait.',
            'Jawab dalam bahasa Indonesia. Tidak ada emoji. Jangan memakai markdown berlebihan.',
            variantPrompt,
            modePrompt
        ].join(' ');

        // Riwayat percakapan (multi-turn)
        const convo = [];
        for (const h of history) {
            if (!h || typeof h.content !== 'string') continue;
            const role = h.role === 'assistant' ? 'assistant' : 'user';
            convo.push((role === 'assistant' ? 'AI' : 'User') + ': ' + h.content);
        }

        // Lampiran file (teks) yang di-upload pengguna; AI bisa membacanya
        const attachBlocks = [];
        for (const a of attachments) {
            if (!a || typeof a.content !== 'string') continue;
            const nm = String(a.name || 'file');
            const txt = a.content.length > 20000 ? a.content.slice(0, 20000) + '\n... (dipotong)' : a.content;
            attachBlocks.push('[File terlampir: ' + nm + ']\n' + txt);
        }

        const packageScriptContext = [];
        for (const manifestRel of ['package.json', 'frontend/package.json', 'backend/package.json']) {
            const manifestPath = path.join(BASE_DIR, manifestRel);
            if (!fs.existsSync(manifestPath)) continue;
            try {
                const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
                const scripts = manifest.scripts && typeof manifest.scripts === 'object'
                    ? Object.keys(manifest.scripts)
                    : [];
                packageScriptContext.push(`${manifestRel}: ${scripts.length ? scripts.join(', ') : '(tidak ada scripts)'}`);
            } catch (err) {
                packageScriptContext.push(`${manifestRel}: tidak dapat dibaca (${err.message})`);
            }
        }

        const userPrompt =
            (convo.length ? 'Percakapan sebelumnya:\n' + convo.join('\n') + '\n\n' : '') +
            (instruction && String(instruction).trim() ? String(instruction).trim() + '\n\n' : '') +
            'Script project yang tersedia:\n' + (packageScriptContext.join('\n') || '(tidak ditemukan)') + '\n\n' +
            (attachBlocks.length ? attachBlocks.join('\n\n') + '\n\n' : '') +
            'File: ' + safeName + '\n' +
            (relFilePath ? 'Path: ' + relFilePath + '\n' : '') +
            'Bahasa: ' + safeLang + '\n\n' +
            'Kode:\n' + snippet;

        const copilotModels = (await getModels())
            .filter((model) => model.provider === 'copilot' && Number(model.enabled) === 1);
        const selectedCopilot = wantModel
            ? copilotModels.find((model) => model.model_id === wantModel)
            : copilotModels.find((model) => Number(model.is_active) === 1) ||
              [...copilotModels].sort((a, b) =>
                  Number(a.priority || 0) - Number(b.priority || 0) ||
                  String(a.model_id).localeCompare(String(b.model_id))
              )[0];
        if (!selectedCopilot) {
            throw new Error(
                wantModel
                    ? 'Model Copilot yang dipilih tidak aktif. Sinkronkan model GitHub Copilot di Admin > Model AI.'
                    : 'Belum ada model GitHub Copilot yang aktif. Sinkronkan provider Copilot di Admin > Model AI.'
            );
        }
        const modelID = selectedCopilot.model_id;
        const reply = await sendPrompt({
            provider: 'copilot',
            model: modelID,
            prompt: userPrompt,
            systemPrompt,
            attachments: [],
            timeout: AI_CODE_TIMEOUT_MS
        });
        const result = {
            reply: String(reply || ''),
            usedModel: 'copilot/' + modelID,
            provider: 'copilot',
            modelID
        };

        let replyText = result.reply || '';
        let buildCommands = [];
        let openUrl = null;
        const actionErrors = [];
        if (mode === 'build') {
            const commandResult = aiExtractBuildCommands(replyText);
            replyText = commandResult.reply;
            buildCommands = commandResult.commands;
            actionErrors.push(...commandResult.errors);
            const browserResult = aiExtractBrowserUrl(replyText);
            replyText = browserResult.reply;
            openUrl = browserResult.openUrl;
            actionErrors.push(...browserResult.errors);
        }
        let aiEdits = [];
        let aiEditErrors = [];
        if (mode === 'build' && replyText) {
            const applied = aiApplyEdits(replyText);
            if (applied.edits.length || applied.errors.length) {
                aiEdits = applied.edits;
                aiEditErrors = applied.errors;
                if (applied.reply) replyText = applied.reply;
                else if (applied.edits.length) replyText = 'File berhasil diperbarui.';
            }
        }
        const promptTokens = Math.max(1, Math.ceil(userPrompt.length / 4)) + Math.ceil(systemPrompt.length / 4);
        const completionTokens = Math.max(1, Math.ceil(replyText.length / 4));
        const tokensUsed = promptTokens + completionTokens;
        const durationMs = Date.now() - startedAt;

        res.json({
            success: true,
            reply: replyText,
            usedModel: result.usedModel || ((result.provider || '') + '/' + (result.modelID || '')),
            provider: result.provider || null,
            modelID: result.modelID || null,
            mode,
            variant,
            edits: aiEdits,
            editErrors: aiEditErrors,
            editedCount: aiEdits.length,
            buildCommands,
            openUrl,
            actionErrors,
            durationMs,
            promptTokens,
            completionTokens,
            tokensUsed
        });
    } catch (err) {
        res.status(err.status || 503).json({ success: false, message: err.message });
    }
});

router.post('/mkdir', async (req, res) => {
    try {
        const { dirPath } = req.body;
        const resolved = safePath(dirPath);
        if (!resolved) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (fs.existsSync(resolved)) {
            return res.status(400).json({ success: false, message: 'Directory already exists' });
        }

        fs.mkdirSync(resolved, { recursive: true });
        res.json({ success: true, message: 'Directory created successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post('/delete', async (req, res) => {
    try {
        const { itemPath } = req.body;
        const resolved = safePath(itemPath);
        if (!resolved) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (!fs.existsSync(resolved)) {
            return res.status(404).json({ success: false, message: 'File or directory not found' });
        }

        if (resolved === BASE_DIR) {
            return res.status(400).json({ success: false, message: 'Cannot delete root directory' });
        }

        const stat = fs.statSync(resolved);
        if (stat.isDirectory()) {
            fs.rmSync(resolved, { recursive: true, force: true });
        } else {
            fs.unlinkSync(resolved);
        }

        res.json({ success: true, message: 'Deleted successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post('/rename', async (req, res) => {
    try {
        const { oldPath, newPath } = req.body;
        const resolvedOld = safePath(oldPath);
        const resolvedNew = safePath(newPath);
        if (!resolvedOld || !resolvedNew) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (!fs.existsSync(resolvedOld)) {
            return res.status(404).json({ success: false, message: 'Source not found' });
        }

        if (fs.existsSync(resolvedNew)) {
            return res.status(400).json({ success: false, message: 'Destination already exists' });
        }

        fs.renameSync(resolvedOld, resolvedNew);
        res.json({ success: true, message: 'Renamed successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post('/copy', async (req, res) => {
    try {
        const { srcPath, destPath } = req.body;
        const resolvedSrc = safePath(srcPath);
        const resolvedDest = safePath(destPath);
        if (!resolvedSrc || !resolvedDest) return res.status(400).json({ success: false, message: 'Invalid path' });
        if (!fs.existsSync(resolvedSrc)) return res.status(404).json({ success: false, message: 'Source not found' });
        if (fs.existsSync(resolvedDest)) return res.status(400).json({ success: false, message: 'Destination already exists' });
        fs.cpSync(resolvedSrc, resolvedDest, { recursive: true });
        res.json({ success: true, message: 'Copied successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.get('/download', async (req, res) => {
    try {
        const filePath = safePath(req.query.path);
        if (!filePath) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: 'File not found' });
        }

        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            return res.status(400).json({ success: false, message: 'Cannot download directory' });
        }

        const fileName = path.basename(filePath);
        res.setHeader('Content-Disposition', 'attachment; filename="' + fileName + '"');
        res.setHeader('Content-Length', stat.size);
        fs.createReadStream(filePath).pipe(res);
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.get('/preview', async (req, res) => {
    try {
        const filePath = safePath(req.query.path);
        if (!filePath) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: 'File not found' });
        }

        const stat = fs.statSync(filePath);
        const ext = path.extname(filePath).toLowerCase();

        const mimeTypes = {
            '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
            '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
            '.ico': 'image/x-icon', '.bmp': 'image/bmp', '.avif': 'image/avif',
            '.tif': 'image/tiff', '.tiff': 'image/tiff', '.pdf': 'application/pdf',
            '.mp4': 'video/mp4', '.webm': 'video/webm',
            '.mp3': 'audio/mpeg', '.wav': 'audio/wav'
        };

        const mime = mimeTypes[ext];
        if (!mime) return res.status(400).json({ success: false, message: 'Cannot preview this file type' });

        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Length', stat.size);
        fs.createReadStream(filePath).pipe(res);
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post('/chmod', async (req, res) => {
    try {
        const { itemPath, mode } = req.body;
        const resolved = safePath(itemPath);
        if (!resolved) return res.status(400).json({ success: false, message: 'Invalid path' });

        if (!fs.existsSync(resolved)) {
            return res.status(404).json({ success: false, message: 'File not found' });
        }

        fs.chmodSync(resolved, parseInt(mode, 8));
        res.json({ success: true, message: 'Permissions updated' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post('/exec', async (req, res) => {
    try {
        const command = String((req.body && req.body.command) || '').trim();
        if (!command) return res.status(400).json({ success: false, message: 'command wajib diisi' });
        const cwd = safePath((req.body && req.body.cwd) || '.') || BASE_DIR;
        exec(command, { cwd, timeout: AI_COMMAND_TIMEOUT_MS, maxBuffer: 1024 * 1024, shell: '/bin/bash' }, (err, stdout, stderr) => {
            if (err && !stdout && !stderr) {
                return res.status(500).json({ success: false, message: err.message });
            }
            res.json({ success: true, stdout: String(stdout || ''), stderr: String(stderr || ''), code: err && typeof err.code === 'number' ? err.code : 0 });
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.get('/search', async (req, res) => {
    try {
        const q = String(req.query.q || '').trim();
        if (!q) return res.json({ success: true, results: [] });
        const dir = safePath(req.query.path || '.') || BASE_DIR;
        const max = Math.min(200, Math.max(1, Number(req.query.limit || 100)));
        // use ripgrep if available, fallback to grep
        const cmd = `rg --no-heading --line-number --color never --max-count 200 -F -- ${JSON.stringify(q)} ${JSON.stringify(dir)} 2>/dev/null | head -n ${max}`;
        exec(cmd, { timeout: 15000, maxBuffer: 1024 * 1024, shell: '/bin/bash' }, (err, stdout) => {
            const results = String(stdout || '').split('\n').filter(Boolean).map(line => {
                const m = line.match(/^(.+?):(\d+):(.*)$/);
                if (!m) return null;
                const full = m[1];
                let rel = full;
                try { rel = path.relative(BASE_DIR, full); } catch(e) {}
                return { path: rel, line: Number(m[2]), text: String(m[3]||'').slice(0,240) };
            }).filter(Boolean);
            res.json({ success: true, results });
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.get('/files', async (req, res) => {
    try {
        const dir = safePath(req.query.path || '.') || BASE_DIR;
        const q = String(req.query.q || '').toLowerCase();
        const cmd = `find ${JSON.stringify(dir)} -type f -not -path '*/node_modules/*' -not -path '*/.git/*' | head -n 500`;
        exec(cmd, { timeout: 15000, maxBuffer: 2 * 1024 * 1024, shell: '/bin/bash' }, (err, stdout) => {
            let files = String(stdout||'').split('\n').filter(Boolean).map(f => { try { return path.relative(BASE_DIR,f); } catch(e){ return f; } });
            if (q) files = files.filter(f => f.toLowerCase().includes(q));
            res.json({ success: true, files: files.slice(0,200) });
        });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/git-commit', async (req, res) => {
    try {
        const message = String((req.body && req.body.message) || '').trim();
        if (!message) return res.status(400).json({ success:false, message:'Pesan commit wajib diisi' });
        const cwd = safePath((req.body && req.body.cwd) || '.') || BASE_DIR;
        const cmd = `git add -A && git commit -m ${JSON.stringify(message)}`;
        exec(cmd, { cwd, timeout: 20000, maxBuffer: 1024*1024, shell:'/bin/bash' }, (err, stdout, stderr) => {
            if (err) return res.status(500).json({ success:false, message: (stderr||stdout||err.message).slice(0,500) });
            res.json({ success:true, output: String(stdout||'').slice(0,1000) });
        });
    } catch (err) { res.status(500).json({ success:false, message: err.message }); }
});
router.post('/git-add', async (req,res)=>{ try{ const cwd=safePath((req.body&&req.body.cwd)||'.')||BASE_DIR; const file=String((req.body&&req.body.file)||'').trim(); const cmd=file?`git add -- ${JSON.stringify(file)}`:'git add -A'; exec(cmd,{cwd,timeout:15000,maxBuffer:512*1024,shell:'/bin/bash'},(err,stdout,stderr)=>{ if(err) return res.status(500).json({success:false,message:(stderr||stdout||err.message).slice(0,500)}); res.json({success:true}); }); }catch(err){ res.status(500).json({success:false,message:err.message}); } });
router.post('/git-push', async (req,res)=>{ try{ const cwd=safePath((req.body&&req.body.cwd)||'.')||BASE_DIR; exec('git push',{cwd,timeout:60000,maxBuffer:1024*1024,shell:'/bin/bash'},(err,stdout,stderr)=>{ if(err) return res.status(500).json({success:false,message:(stderr||stdout||err.message).slice(0,800)}); res.json({success:true,output:String(stdout||stderr||'').slice(0,1000)}); }); }catch(err){ res.status(500).json({success:false,message:err.message}); } });
router.post('/git-pull', async (req,res)=>{ try{ const cwd=safePath((req.body&&req.body.cwd)||'.')||BASE_DIR; exec('git pull --ff-only',{cwd,timeout:60000,maxBuffer:1024*1024,shell:'/bin/bash'},(err,stdout,stderr)=>{ if(err) return res.status(500).json({success:false,message:(stderr||stdout||err.message).slice(0,800)}); res.json({success:true,output:String(stdout||stderr||'').slice(0,1000)}); }); }catch(err){ res.status(500).json({success:false,message:err.message}); } });
router.get('/git-diff', async (req,res)=>{ try{ const cwd=safePath(req.query.path||'.')||BASE_DIR; const file=String(req.query.file||'').trim(); const cmd=file?`git diff -- ${JSON.stringify(file)}`:'git diff'; exec(cmd,{cwd,timeout:15000,maxBuffer:1024*1024,shell:'/bin/bash'},(err,stdout,stderr)=>{ if(err && !stdout) return res.status(500).json({success:false,message:(stderr||err.message).slice(0,500)}); res.json({success:true,diff:String(stdout||'').slice(0,20000)}); }); }catch(err){ res.status(500).json({success:false,message:err.message}); } });

router.get('/git-status', async (req, res) => {
    try {
        const cwd = safePath(req.query.path || '.') || BASE_DIR;
        exec('git status --short --branch', { cwd, timeout: 10000, maxBuffer: 512 * 1024, shell: '/bin/bash' }, (err, stdout, stderr) => {
            if (err && !stdout) return res.json({ success: false, message: stderr || err.message, files: [] });
            const lines = String(stdout || '').split('\n').filter(Boolean);
            const branch = (lines[0] || '').replace(/^##\s*/,'');
            const files = lines.slice(1).map(l => ({ status: l.slice(0,2).trim(), path: l.slice(3) }));
            res.json({ success: true, branch, files });
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.get('/tree', async (req, res) => {
    try {
        const dirPath = safePath(req.query.path || '.');
        if (!dirPath) return res.status(400).json({ success: false, message: 'Invalid path' });

        function buildTree(dirPath, depth) {
            if (depth > 3) return [];
            const items = [];
            try {
                const entries = fs.readdirSync(dirPath, { withFileTypes: true });
                for (const entry of entries) {
                    if (entry.name.startsWith('.') && entry.name !== '.env') continue;
                    if (entry.name === 'node_modules') continue;
                    const fullPath = path.join(dirPath, entry.name);
                    if (entry.isDirectory()) {
                        items.push({
                            name: entry.name,
                            path: path.relative(BASE_DIR, fullPath),
                            type: 'folder',
                            children: buildTree(fullPath, depth + 1)
                        });
                    }
                }
            } catch (e) {}
            return items;
        }

        const tree = buildTree(dirPath, 0);
        res.json({ success: true, tree: tree });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;
