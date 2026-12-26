# Pranala Library

Dokumen ini menjadi referensi lokal untuk identitas, versi, API, dan adapter Pranala di nPanel.

## Versi resmi

- Versi identitas Pranala: **1.10 · 25B**.
- Backend memakai nilai `NPANEL_PRANALA_VERSION` bila disetel; fallback resminya adalah `1.10 · 25B`.
- Endpoint konfigurasi mengirim `pranalaVersion` bersama metadata `npanelVersion` dan `nodeVersion`.
- Adapter standalone memberi label versi identitas yang sama.

## Identitas

```text
Nama: Pranala
Buatan: Northperspective
Dikembangkan oleh: nPanel
Developer: @hadabelteee
```

Identitas system prompt didefinisikan di `backend/services/pranalaIdentity.js` dan disisipkan oleh handler chat.

## API

Semua route di bawah ini dimount oleh backend di bawah `/api/admin`. Gunakan prefix bersama:

```text
/api/admin/npanel/pranala
```

Router dilindungi autentikasi admin. Route bertanda **same-origin** juga memeriksa origin untuk operasi yang mengubah data atau menjalankan aksi.

| Method | Path (relatif ke prefix) | Fungsi |
| --- | --- | --- |
| GET | `/prd-file?path=...` | Membaca file Markdown dalam workspace yang diizinkan. |
| GET | `/config` | Konfigurasi model lokal, kapabilitas, dan metadata versi. |
| POST | `/chat` | Mengirim percakapan ke provider/model; same-origin. |
| POST | `/image` | Meminta pembuatan gambar melalui provider yang didukung; same-origin. |
| GET | `/model-pricing?provider=...&model=...` | Mengambil estimasi harga model. |
| GET | `/opencode-models?refresh=1` | Daftar model OpenCode. |
| GET | `/state` | Membaca chat, pengaturan, dan ID aktif tersimpan. |
| PUT | `/state` | Menyimpan state Pranala; same-origin. |
| DELETE | `/state?scope=all\|chats\|settings` | Menghapus seluruh atau sebagian state; same-origin. |
| POST | `/provider-test` | Menguji koneksi provider; same-origin. |
| POST | `/agent-path` | Mengatur atau memeriksa path agent; same-origin. |
| GET | `/ollama-models` | Daftar model Ollama lokal. |
| POST | `/ollama-test` | Menguji Ollama; same-origin. |
| POST | `/ollama-pull` | Mengunduh model Ollama; same-origin. |
| POST | `/ollama-delete` | Menghapus model Ollama; same-origin. |
| POST | `/model-check` | Memeriksa model; same-origin. |
| GET | `/local-capacity` | Informasi kapasitas runtime lokal. |
| GET | `/codex-models` | Daftar model Codex. |
| GET | `/codex-status` | Status integrasi Codex. |
| GET | `/github/status` | Status autentikasi GitHub. |
| GET | `/github-status` | Alias status GitHub. |
| POST | `/codex-login` | Memulai login Codex; same-origin. |
| POST | `/agent` | Menjalankan agent; same-origin. |
| POST | `/plugin-exec` | Menjalankan aksi plugin; same-origin. |
| POST | `/mcp/tool` | Menjalankan tool MCP; same-origin. |
| GET | `/praconect/sessions` | Mendaftar sesi Praconect. |
| POST | `/praconect/sessions` | Membuat sesi Praconect; same-origin. |
| DELETE | `/praconect/sessions/:id` | Menghapus sesi Praconect; same-origin. |
| POST | `/praconect/send` | Mengirim pesan antar-sesi; same-origin. |
| GET | `/generation/:id` | Membaca snapshot generation job. |
| GET | `/generation/:id/stream?after=N` | Membaca stream generation job setelah sequence tertentu. |
| DELETE | `/generation/:id` | Menghapus atau menghentikan generation job; same-origin. |

## Catatan adapter

- Adapter nPanel/standalone: `frontend/java/npanel/pranalaStandaloneAdapter.js`.
- Default API base adapter adalah `/api/admin/npanel/pranala`; konfigurasi runtime dapat menggantinya melalui `PRANALA_CONFIG.apiBase` atau `PRANALA_API_BASE`.
- `endpoint(path)` menggabungkan base API dengan suffix route, dan `request(path, options)` menggunakan `fetch` dengan kredensial `same-origin` secara default.
- `scopeCss(css)` mengubah selector shell nPanel menjadi selector root `#pranala-app` untuk pemakaian standalone.
- `modelLabel(name)` menambahkan prefix Pranala dan versi identitas bila belum tercantum.
- Saat mengekstrak Library menjadi paket mandiri, pertahankan pemetaan route dan kontrak JSON yang ada; adapter dapat diarahkan ke base API baru melalui konfigurasi tanpa mengubah pemanggilnya.

## Sumber implementasi

- `backend/routes/adminNPanel.js` — versi metadata dan route API.
- `backend/services/pranalaIdentity.js` — prompt identitas system.
- `frontend/java/npanel/pranalaStandaloneAdapter.js` — base API, request, scope CSS, dan label versi.
