# PRD: Pengaturan Pranala

| Field | Nilai |
|---|---|
| Status | Draft untuk review |
| Versi | 1.0 |
| Tanggal | 2026-12-23 |
| Pemilik | Northpers |
| Permukaan | `frontend/java/AppNorthAdmin.js` (halaman settings Pranala), `backend/` (persistensi `pranala_state`) |
| Bahasa dokumen | Indonesia; istilah teknis, nama field, dan kode tetap bahasa Inggris |

Dokumen ini menggabungkan hasil analisis settings Pranala yang sudah ada dengan rencana perluasan bergaya Google AI Studio. Referensi baris kode adalah snapshot saat PRD ditulis dan bisa bergeser saat file berubah.

---

## 1. Ringkasan

Halaman settings Pranala saat ini punya **12 seksi dalam 3 grup** (`NPANEL_PRANALA_SETTINGS_GROUPS`, `AppNorthAdmin.js:15076`) dan menyimpan state ke `localStorage` lalu menyinkronkannya ke server. Masalah utamanya bukan kurang menu, melainkan **menu yang sudah ada belum semuanya berfungsi**: ambang safety, toggle tools, lima dari enam shortcut, dan retensi riwayat hanya disimpan tanpa dipakai. Di atas itu, belum ada menu untuk kemampuan yang sudah setengah ada di kode (Praconect, vision, suara, tampilan, diagnostik) maupun kemampuan standar studio AI (prompt library, structured output, files, embeddings, evaluasi, perbandingan model).

PRD ini menetapkan: satu aturan kejujuran setting, arsitektur state yang bisa tumbuh ke ~38 seksi, spesifikasi tiap seksi dengan prioritas, dan kriteria penerimaan yang bisa diuji.

**Target rilis pertama (P0)**: tidak ada kontrol yang diam-diam tidak berefek, ditambah pencarian seksi, badge status, indikator simpan, dan Agent & Workspace.

---

## 2. Latar belakang dan masalah

### 2.1 Fakta yang sudah diverifikasi di kode

| Temuan | Bukti |
|---|---|
| 12 seksi settings dalam 3 grup (`AI & Workspace`, `Developer & API`, `Data & System`) | `AppNorthAdmin.js:15076` |
| Default state didefinisikan dua kali (state aktif dan baseline default) | `12773-12797`, `12885-12920` |
| Budget konteks hardcoded 32000 token | `12923` (`NPANEL_PRANALA_TOKEN_BUDGET`) |
| `retention` hanya dibaca/disimpan, tidak ada proses pembersihan otomatis | `12791`, `13060`, `17214` |
| Ambang `safetyHarassment`, `safetyHate`, `safetyExplicit`, `safetyDangerous` hanya persist dan render | `13054`, `13086-13089`, `15143-15146` |
| `toolCode`, `toolStructured`, `toolUrl` hanya persist dan render | `13057`, `13092-13094` |
| Hanya `shortcutPlugin` yang benar-benar dicek saat keydown | `16441` |
| Folder kerja agent tersembunyi di kartu Provider | `14922-14925`, handler `15027` |
| `sidebarWidth` sudah dipakai untuk resize, tapi tidak punya menu | `13175-13236` |
| Deep link `#prset=<section>` sudah bekerja | `15100-15108` |
| Praconect sudah punya target default di state, belum punya menu settings | `12885` |

### 2.2 Masalah pengguna

1. **Tidak jujur**: pengguna mengubah setting dan merasa aman, padahal nilainya tidak pernah dipakai. Ini melanggar prinsip bahwa setiap elemen interaktif harus punya perilaku nyata.
2. **Tidak lengkap**: fitur yang sudah ada di produk (Praconect, vision, suara, resize sidebar, penyimpanan lokal) tidak bisa diatur dari satu tempat.
3. **Tidak bisa ditemukan**: dengan 12 seksi, sidebar sudah panjang; tanpa pencarian, menambah 26 seksi lagi akan membuat halaman tidak terpakai.
4. **Tidak memberi status**: pengguna tidak tahu apakah provider siap, model mendukung vision, atau data sudah tersinkron ke server.
5. **Tidak aman secara default**: API key dan credential disimpan lewat state yang sama dengan preferensi tampilan, tanpa peringatan atau kontrol per provider.

### 2.3 Masalah teknis

- `AppNorthAdmin.js` berukuran ~34.700 baris. Menambah 26 seksi secara ad hoc akan membuat file ini makin sulit dirawat.
- Default state ditulis di dua tempat, sehingga rawan divergensi saat menambah key baru.
- Persistensi memakai satu blob JSON di `localStorage` dan satu baris state di server, tanpa versi skema atau migrasi.
- Belum ada mekanisme capability detection (model mendukung vision? structured output? tool calling?), sehingga toggle bisa tampil untuk fitur yang tidak didukung model aktif.

---

## 3. Tujuan dan non-tujuan

### 3.1 Tujuan

1. **Kejujuran setting**: setiap kontrol punya efek, atau tampil nonaktif dengan alasan yang tertulis.
2. **Kelengkapan**: semua kemampuan Pranala bisa dikonfigurasi dari halaman settings, tanpa menyentuh kode.
3. **Keteraturan**: 38 seksi tetap bisa ditemukan dan dipahami lewat pencarian, grup, badge status, dan deep link.
4. **Keamanan**: credential dikelola per provider, bisa diuji, diganti, dan dihapus; redaksi log konsisten.
5. **Keterandalan**: state punya skema berversi, sinkron dua arah yang jelas dengan server, dan reset per seksi.
6. **Aksesibilitas**: seluruh halaman bisa dioperasikan dengan keyboard dan pembaca layar.

### 3.2 Non-tujuan (untuk versi ini)

- Multi-tenant, tim, organisasi, dan billing ala Google Cloud. Pranala berjalan lokal dan single-user.
- Fine-tuning model penuh. Untuk model lokal, cukup manajemen model (unduh/hapus/pakai).
- Membangun ulang desain visual seluruh nPanel. PRD ini hanya menyentuh permukaan settings Pranala.
- Menambah provider baru. Daftar provider tetap mengikuti preset yang ada.

---

## 4. Pengguna dan use case

**Persona utama**: pengembang atau operator yang menjalankan nPanel di server sendiri dan memakai Pranala untuk chat, agent coding, serta otomasi ringan.

Use case kunci:

- Menyiapkan provider dan API key, lalu menguji koneksi sebelum dipakai.
- Memilih folder kerja dan membatasi izin agent sebelum menjalankan tugas tulis file.
- Mengatur budget konteks dan ringkasan agar percakapan panjang tidak terpotong diam-diam.
- Menyimpan prompt yang sering dipakai dan memanggilnya ulang.
- Membandingkan dua model dengan prompt yang sama sebelum memilih default.
- Membersihkan riwayat dan data server dengan pemahaman jelas apa yang dihapus.
- Mendiagnosis masalah ("kenapa vision tidak jalan?") dari satu halaman status.

---

## 5. Prinsip produk

1. **No theater**: kontrol tanpa efek dilarang. Jika fitur belum didukung model atau provider, kontrol tampil `disabled` dengan label "Tidak didukung model ini".
2. **Satu sumber kebenaran**: skema setting dideklarasikan sekali (registry), lalu dipakai untuk render, validasi, persistensi, reset, dan pencarian.
3. **Progresif**: seksi umum tampil sederhana; opsi lanjutan ada di dalam seksi yang sama, tidak membanjiri sidebar.
4. **Status terlihat**: siap / butuh key / belum login / tersinkron / gagal selalu tampil, bukan hanya warna.
5. **Aman secara default**: credential tidak pernah ditampilkan penuh, log diredaksi, dan penghapusan data bersifat eksplisit.
6. **Bisa dibatalkan**: setiap perubahan punya indikator simpan dan bisa di-reset per seksi.

---

## 6. Ruang lingkup dan informasi arsitektur

Empat grup di sidebar settings (grup keempat adalah lintas-seksi, bukan seksi):

- **A · Studio** (AI & Workspace)
- **B · Developer & API**
- **C · Data & System**
- **X · Shell** (perbaikan UI halaman settings, bukan seksi)

Legenda status:

| Simbol | Arti |
|---|---|
| 🟢 | Logic sudah ada, tinggal dirapikan atau diperluas |
| 🟡 | State atau endpoint sudah ada, tetapi belum terhubung penuh ke UI |
| 🔴 | Belum ada, butuh UI dan kemungkinan backend/logic baru |
| P0 | Wajib untuk rilis pertama (fondasi dan kejujuran) |
| P1 | Prioritas kedua (fitur setengah jadi) |
| P2 | Prioritas ketiga (butuh backend atau logic baru) |

Status 🟡/🔴 adalah perkiraan dari pembacaan kode saat ini; endpoint backend tetap harus diaudit per seksi sebelum estimasi kerja dikunci.

---

## 7. Daftar seksi lengkap

| ID | Grup | Seksi | Isi utama | Status | Prio |
|---|---|---|---|---|---|
| SET-01 | A | Model & parameter | Model aktif, temperature, top-p, top-k, max token, stop sequence, preset | 🟢 | P0 |
| SET-02 | A | Instruksi sistem | System prompt, preset per peran, variabel | 🟢 | P0 |
| SET-03 | A | Safety | Ambang per kategori, redaksi, konfirmasi | 🟡 | P0 |
| SET-04 | A | Tools | Toggle code/structured/URL, deklarasi fungsi, izin tool | 🟡 | P0 |
| SET-05 | A | Agent & Workspace | Folder kerja, mode default, batas langkah, izin tulis/eksekusi, allowlist folder | 🟡 | P0 |
| SET-06 | A | Konteks & Memori | Budget token, ringkasan otomatis, jumlah pesan, batas lampiran | 🟡 | P1 |
| SET-07 | A | Vision & Gambar | Aktifkan vision, model default, ukuran/format, kompresi | 🟡 | P1 |
| SET-08 | A | Suara & Input | Bahasa STT, auto-send, durasi maksimum, bahasa TTS | 🟡 | P1 |
| SET-09 | A | Bahasa & Nada | Bahasa UI dan jawaban, panjang jawaban, formal atau santai | 🔴 | P2 |
| SET-10 | A | MCP & Tool Eksternal | Daftar server MCP, toggle, izin per server, tes koneksi | 🔴 | P2 |
| SET-11 | A | Prompt Library | Simpan prompt, variabel, versi, favorit, impor/ekspor | 🔴 | P1 |
| SET-12 | A | Structured Output | Skema JSON, contoh, validasi, mode strict | 🔴 | P1 |
| SET-13 | A | Compare Models | 2-4 model berdampingan, prompt sama, beda parameter, skor manual | 🔴 | P2 |
| SET-14 | A | Evaluations | Dataset uji, jalankan, scoring, riwayat hasil | 🔴 | P2 |
| SET-15 | A | Batch Run | Antrean prompt dari CSV/JSONL, progres, unduh hasil | 🔴 | P2 |
| SET-16 | A | Embeddings | Model embedding, dimensi, uji teks, pemakaian | 🔴 | P2 |
| SET-17 | A | Files & Attachments | Unggah, batas ukuran/jumlah, masa simpan, pemakaian disk, hapus | 🟡 | P1 |
| SET-18 | A | Cached Content | Cache instruksi/file dengan TTL, daftar cache, hapus | 🔴 | P2 |
| SET-19 | A | Token Counter | Hitung token per prompt/file, estimasi biaya, banding model | 🟡 | P1 |
| SET-20 | B | Provider & API key | Key per provider, base URL, tes koneksi, hapus | 🟡 | P0 |
| SET-21 | B | Plugin Management | Daftar plugin, aktif/nonaktif, izin akses | 🟢 | P1 |
| SET-22 | B | Penggunaan | Token masuk/keluar, biaya, grafik harian/bulanan, ekspor | 🟢 | P1 |
| SET-23 | B | Log request | Filter, detail prompt/respons, redaksi, hapus, ekspor | 🟢 | P1 |
| SET-24 | B | Praconect | Target default, daftar sesi, hapus sesi, izin kirim/baca/broadcast | 🟡 | P1 |
| SET-25 | B | Web & Browser | Mesin pencari, jumlah hasil, allowlist domain, auto-baca URL | 🟡 | P1 |
| SET-26 | B | Model Routing & Fallback | Urutan model, fallback, timeout, retry, model per tugas | 🔴 | P2 |
| SET-27 | B | Batas Biaya | Batas harian/bulanan, peringatan, blokir saat lewat | 🔴 | P2 |
| SET-28 | B | Code Export | Snippet curl/JS/Python sesuai parameter aktif, tombol salin | 🔴 | P1 |
| SET-29 | B | Live API | Streaming, audio masuk/keluar, info endpoint, tes koneksi | 🔴 | P2 |
| SET-30 | C | Riwayat & penyimpanan | Simpan riwayat, retensi, jumlah pesan konteks, hapus, ukuran | 🟡 | P0 |
| SET-31 | C | Shortcut | 6 pintasan yang benar-benar dicek, deteksi konflik, reset | 🟡 | P0 |
| SET-32 | C | Backup config | Ekspor/impor JSON, reset pabrik, versi skema | 🟢 | P1 |
| SET-33 | C | Model Lokal | Daftar model, unduh/hapus, pemakaian disk, status Ollama, uji model | 🟡 | P1 |
| SET-34 | C | Tampilan | Tema, lebar sidebar, ukuran font, mode kompak, kurangi animasi | 🟡 | P1 |
| SET-35 | C | Notifikasi | Toast, suara, notifikasi desktop, hanya saat jendela tidak aktif | 🔴 | P2 |
| SET-36 | C | Privasi & Data Server | Retensi, redaksi log, unduh/hapus data server, status sinkron perangkat | 🟡 | P1 |
| SET-37 | C | Aksesibilitas | Reduced motion, kontras tinggi, keyboard, label ARIA | 🔴 | P2 |
| SET-38 | C | Tentang & Diagnostik | Versi, status Ollama/server, ruang disk, reset cache, muat ulang config | 🟡 | P0 |
| SHELL-01 | X | Pencarian seksi | Cari menu di sidebar settings | 🔴 | P0 |
| SHELL-02 | X | Badge status | "Butuh API key", "belum login", "aktif", "tidak didukung" | 🔴 | P0 |
| SHELL-03 | X | Reset per seksi | Tombol reset di tiap kartu, bukan hanya global | 🔴 | P1 |
| SHELL-04 | X | Indikator tersimpan | Status simpan, tertunda, gagal yang jelas | 🔴 | P0 |
| SHELL-05 | X | Navigasi keyboard | Panah, Enter, Esc, focus ring | 🔴 | P1 |
| SHELL-06 | X | Pola mobile | Drawer atau select untuk sidebar settings | 🔴 | P1 |
| SHELL-07 | X | Ringkasan status | Provider, model, folder kerja, plugin aktif di atas halaman | 🔴 | P1 |
| SHELL-08 | X | Deep link `#prset=` | Pertahankan dan perluas ke semua seksi baru | 🟢 | P0 |

---

## 8. Kebutuhan fungsional

### 8.1 Aturan lintas-seksi (berlaku untuk semua SET-*)

- **R1 · Registry tunggal.** Setiap setting dideklarasikan sekali: `key`, `label`, `type`, `default`, `scope` (local/server/secret), `validator`, `consumer` (di mana nilainya dibaca), `capability` (opsional), `section`.
- **R2 · Tanpa consumer, tanpa kontrol.** Jika sebuah key belum punya `consumer`, kontrolnya tidak dirender, atau dirender `disabled` dengan keterangan "Belum terhubung".
- **R3 · Capability-aware.** Jika model atau provider aktif tidak mendukung fitur (vision, structured output, tool calling), kontrol tampil `disabled` dengan alasan, bukan toggle yang diam-diam tidak berefek.
- **R4 · Versi skema.** Blob state menyimpan `schemaVersion`. Migrasi berjalan saat load; key tak dikenal diabaikan tanpa error; key baru memakai default.
- **R5 · Lingkup data.** Preferensi UI disimpan lokal; konfigurasi kerja disinkronkan ke server; credential diperlakukan terpisah (lihat SET-20).
- **R6 · Reset.** Setiap seksi punya reset ke default seksi itu; footer punya reset global ke pabrik.
- **R7 · Umpan balik.** Setiap perubahan menampilkan status: `menyimpan`, `tersimpan`, `gagal` (dengan alasan).

### 8.2 Spesifikasi detail untuk P0

#### SET-03 · Safety (P0)

Kriteria penerimaan:

- Ambang per kategori (harassment, hate, explicit, dangerous) benar-benar dikirim ke jalur request yang memakai safety, atau kontrolnya dihapus.
- Jika provider/model tidak mendukung safety, keempat kontrol tampil `disabled` dengan alasan.
- `safetyRedact` mengubah log dan tampilan prompt (credential tersamar), dan bisa diverifikasi lewat Log request.
- `safetyConfirm` menampilkan konfirmasi sebelum aksi berisiko (tulis file di luar allowlist, eksekusi perintah).
- Nilai default terdokumentasi di UI (bukan hanya di kode).

#### SET-04 · Tools (P0)

- `toolCode`, `toolStructured`, `toolUrl` masing-masing punya consumer nyata, atau ditampilkan `disabled`.
- Daftar tool aktif bisa dilihat dari settings, termasuk sumbernya (bawaan, plugin, MCP).
- Izin per tool: `allow`, `ask`, `deny`.

#### SET-05 · Agent & Workspace (P0)

- Folder kerja default (dipindah dari kartu Provider) dengan validasi path.
- Mode agent default: `auto`, `plan`, `build`.
- Batas langkah tool per jawaban (integer, rentang aman, default terdokumentasi).
- Izin tulis file dan izin eksekusi perintah (toggle + allowlist folder).
- Menampilkan path efektif yang dipakai agent saat ini.

#### SET-20 · Provider & API key (P0)

- Satu entri per provider (mengikuti preset yang ada), masing-masing dengan key sendiri.
- Key tidak pernah ditampilkan penuh; hanya status `tersimpan` dan 4 karakter terakhir.
- Aksi: simpan, ganti, hapus, tes koneksi (dengan hasil sukses/gagal yang jujur).
- Base URL per provider, dengan validasi format.
- Ada peringatan eksplisit tentang di mana key disimpan.
- Seleksi provider aktif jelas, dan badge status muncul (lihat SHELL-02).

#### SET-30 · Riwayat & penyimpanan (P0)

- Toggle simpan riwayat, retensi (`forever`, `30`, `90`, `exit`), jumlah pesan konteks, ukuran terpakai.
- Retensi benar-benar mengeksekusi pembersihan (saat load, saat simpan, atau job berkala), dengan hasil yang bisa dilihat pengguna.
- "Hapus riwayat" menyatakan dengan tegas apakah yang dihapus adalah data browser, data server, atau keduanya, dan benar-benar melakukan itu.

#### SET-31 · Shortcut (P0)

- Keenam shortcut (`shortcutNewChat`, `shortcutSidebar`, `shortcutRun`, `shortcutSearch`, `shortcutSettings`, `shortcutPlugin`) benar-benar dicek di handler keydown.
- Deteksi konflik antar-shortcut dan dengan shortcut browser.
- Capture key langsung dari input, bukan mengetik string manual.
- Reset per shortcut dan reset semua.

#### SET-38 · Tentang & Diagnostik (P0)

- Versi Pranala dan nPanel (bukan string hardcoded).
- Status koneksi Ollama dan server nPanel, dengan waktu cek terakhir.
- Ruang penyimpanan terpakai (memakai `npanelPranalaStorageLabel`).
- Aksi: reset cache, muat ulang konfigurasi dari server, salin info diagnostik.

#### SHELL-01 · Pencarian seksi (P0)

- Input pencarian di atas sidebar; filter seksi berdasarkan judul, grup, dan kata kunci sinonim (mis. "api key" menemukan Provider).
- Hasil kosong menampilkan pesan yang jelas, bukan sidebar kosong.
- Keyboard: fokus cepat ke pencarian, `Esc` mengosongkan, `Enter` membuka hasil pertama.

#### SHELL-02 · Badge status (P0)

- Badge per seksi: `aktif`, `butuh API key`, `belum login`, `tidak didukung`, `belum terhubung`.
- Badge berasal dari data nyata (status provider, capability model, status server), bukan hardcoded.
- Status juga diumumkan ke pembaca layar (teks, bukan hanya warna).

#### SHELL-04 · Indikator tersimpan (P0)

- Status global: `tersimpan`, `menyimpan…`, `gagal — <alasan>`, `ada perubahan belum tersimpan`.
- Jika sinkron server gagal, perubahan tetap tersimpan lokal dan status menunjukkan `lokal saja`.

#### SHELL-08 · Deep link `#prset=` (P0)

- Format lama tetap bekerja.
- Semua seksi baru bisa dibuka lewat deep link.
- Link ke seksi yang tidak ada jatuh ke seksi default tanpa error.

### 8.3 Seksi P1

Kriteria tingkat seksi (detail ditulis saat masuk sprint):

- **SET-06 Konteks & Memori**: budget token menggantikan konstanta hardcoded, ringkasan otomatis bisa dinyalakan dan hasilnya terlihat.
- **SET-07 Vision & Gambar**: toggle mengikuti dukungan model; ukuran dan format default diterapkan saat upload.
- **SET-08 Suara & Input**: bahasa STT tidak lagi hardcoded, durasi maksimum ditegakkan.
- **SET-11 Prompt Library**: CRUD prompt, variabel terdeteksi, impor/ekspor JSON.
- **SET-12 Structured Output**: skema JSON divalidasi sebelum dipakai, error ditampilkan jelas.
- **SET-17 Files & Attachments**: batas jumlah dan ukuran ditegakkan, pemakaian disk terlihat.
- **SET-19 Token Counter**: estimasi token dan biaya untuk model aktif.
- **SET-21 Plugin Management**: izin per plugin terlihat dan bisa diubah.
- **SET-22 Penggunaan**: agregasi bisa diekspor.
- **SET-23 Log request**: filter dan redaksi konsisten dengan SET-03.
- **SET-24 Praconect**: target default, daftar sesi, izin aksi.
- **SET-25 Web & Browser**: mesin pencari dan jumlah hasil benar-benar dipakai.
- **SET-28 Code Export**: snippet sesuai parameter aktif, bisa disalin.
- **SET-32 Backup config**: ekspor/impor tervalidasi skema, reset pabrik.
- **SET-33 Model Lokal**: unduh, hapus, pakai, status Ollama.
- **SET-34 Tampilan**: tema, lebar sidebar, ukuran font, mode kompak, kurangi animasi.
- **SET-36 Privasi & Data Server**: unduh/hapus data server, status sinkron perangkat.
- **SHELL-03, SHELL-05, SHELL-06, SHELL-07**.

### 8.4 Seksi P2

- **SET-09 Bahasa & Nada**, **SET-10 MCP**, **SET-13 Compare**, **SET-14 Evaluations**, **SET-15 Batch**, **SET-16 Embeddings**, **SET-18 Cached Content**, **SET-26 Routing & Fallback**, **SET-27 Batas Biaya**, **SET-29 Live API**, **SET-35 Notifikasi**, **SET-37 Aksesibilitas**.

Setiap seksi P2 wajib lolos audit kelayakan dulu (lihat §13) sebelum masuk sprint: apakah backend mendukung, apakah model lokal mendukung, dan apakah ada consumer nyata.

---

## 9. Kebutuhan UX/UI

- Sidebar settings bisa di-resize dan lebarnya tersimpan (state sudah ada), dengan batas aman.
- Deep link tetap satu-satunya mekanisme navigasi langsung; hash tidak boleh hilang saat reload.
- Seksi yang `disabled` tetap bisa dibuka agar pengguna bisa membaca alasannya.
- Sidebar menunjukkan grup, jumlah seksi, dan hasil pencarian; pada viewport sempit berubah menjadi drawer atau select.
- Hero/ringkasan di atas isi: provider aktif, model, folder kerja, jumlah plugin aktif.
- Focus ring terlihat, urutan tab logis, dan `Esc` menutup drawer/mengosongkan pencarian.
- Tidak ada tombol "Simpan" yang palsu: simpan otomatis dengan indikator, atau simpan eksplisit di seksi yang berisiko (credential, hapus data).
- Konfirmasi destruktif memakai dialog dengan nama data yang akan dihapus.

---

## 10. Aksesibilitas

- Semua kontrol bisa dicapai keyboard; tidak ada jebakan fokus.
- Setiap input punya label yang terhubung; ikon dekoratif `aria-hidden`.
- Status dan error diumumkan lewat `role="status"`/`aria-live`, tidak hanya warna.
- Kontras teks memenuhi WCAG AA pada tema terang dan gelap.
- Menghormati `prefers-reduced-motion`.

---

## 11. Persyaratan non-fungsional

| Bidang | Persyaratan |
|---|---|
| Kinerja | Halaman settings tetap responsif dengan 38 seksi; hanya seksi aktif yang dirender penuh. Pencarian < 50 ms pada 38 seksi. |
| Persistensi | State lokal dan server tidak boleh saling menimpa tanpa aturan menang yang jelas (mis. perubahan terbaru menang, dengan status terlihat). |
| Keamanan | Credential tidak ditampilkan penuh, tidak masuk log, dan tidak ikut ekspor backup secara default. |
| Privasi | Penghapusan data menyatakan cakupan (browser/server) dan bisa diverifikasi. |
| Kompatibilitas | Deep link lama, backup config versi lama, dan key state lama tetap bisa dibaca (migrasi). |
| Maintainability | Setting dideklarasikan lewat registry; menambah seksi tidak boleh menambah blok if/else besar di file monolit. |

---

## 12. Metrik keberhasilan

1. **Orphan settings = 0**: setiap key punya consumer yang bisa ditunjuk di kode, atau ditampilkan `disabled`. Diverifikasi lewat checklist registry.
2. **Coverage P0**: 100% seksi P0 punya acceptance criteria yang lolos di review.
3. **Discoverability**: setiap seksi bisa ditemukan dari pencarian dengan minimal satu kata kunci alami.
4. **Persistence**: 100% key non-secret tersinkron ke server dan pulih setelah reload atau ganti perangkat.
5. **Aksesibilitas**: navigasi settings selesai hanya dengan keyboard; tidak ada pelanggaran kontras AA pada tema terang/gelap.
6. **Tidak ada regresi deep link**: semua tautan `#prset=` lama tetap membuka seksi yang benar.

---

## 13. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Settings theater (menu bertambah, fungsi tidak) | Kepercayaan pengguna rusak | Aturan R2/R3, audit consumer, P0 wajib lebih dulu |
| Model lokal tidak mendukung vision/structured/tool/embedding | Toggle tidak berefek | Capability detection, tampil `disabled` dengan alasan |
| Klaim privasi tidak akurat (hapus hanya di browser) | Risiko keamanan dan kepercayaan | Telusuri jalur hapus sampai server sebelum menulis label |
| Blob state besar dan konflik sinkron | Setting hilang atau tertimpa | Skema berversi, aturan menang yang eksplisit, status sinkron |
| Penyimpanan credential di tempat yang bisa diekspor | Kebocoran key | Perlakuan secret terpisah, redaksi, konfirmasi |
| Monolit `AppNorthAdmin.js` makin besar | Sulit dirawat dan rawan regresi | Registry deklaratif, ekstraksi modul settings bila memungkinkan |
| 38 seksi membingungkan | Fitur tidak dipakai | Pencarian, grup, badge, ringkasan status |

---

## 14. Pertanyaan terbuka (perlu diverifikasi sebelum implementasi)

1. Di mana API key sebenarnya disimpan saat ini: `localStorage`, state server, atau environment variable? Apakah pernah ikut backup config?
2. Apakah "hapus riwayat" sudah menghapus state di server, atau hanya di browser?
3. Apakah nilai safety pernah dikirim ke provider mana pun, atau memang hanya placeholder untuk provider API di masa depan?
4. Apakah model Ollama yang dipakai mendukung vision, structured output, tool calling, dan embedding?
5. Apakah endpoint Praconect sudah stabil untuk daftar dan hapus sesi?
6. Berapa batas ukuran aman blob state di server sebelum perlu dipecah per domain (mis. file terpisah untuk prompt library dan riwayat batch)?
7. Apakah UI settings diasumsikan hanya desktop, atau juga dipakai di mobile secara rutin?
8. Apakah bahasa UI akan diinternasionalisasi (mempengaruhi SET-09)?

---

## 15. Milestone

| Milestone | Isi | Definisi selesai |
|---|---|---|
| **M0 · Audit & pondasi** | Registry setting, skema berversi, migrasi, audit consumer tiap key, capability detection | Daftar key + consumer + status dukungan terdokumentasi |
| **M1 · Kejujuran & shell (P0)** | SET-03, SET-04, SET-05, SET-20, SET-30, SET-31, SET-38, SHELL-01, SHELL-02, SHELL-04, SHELL-08 | Tidak ada kontrol tanpa efek; pencarian dan status berjalan |
| **M2 · Fitur setengah jadi (P1)** | SET-06 s/d SET-08, SET-11, SET-12, SET-17, SET-19, SET-21 s/d SET-25, SET-28, SET-32, SET-33, SET-34, SET-36, SHELL-03, SHELL-05 s/d SHELL-07 | Semua seksi P1 bisa dipakai end-to-end |
| **M3 · Parity studio (P2)** | SET-09, SET-10, SET-13 s/d SET-16, SET-18, SET-26, SET-27, SET-29, SET-35, SET-37 | Lolos audit kelayakan dan punya backend/consumer |

Urutan M1 tidak opsional: menambah menu di atas menu yang mati akan memperpanjang halaman tanpa menambah fungsi.

---

## 16. Lampiran: pemetaan ke Google AI Studio

| Kemampuan AI Studio | Padanan di PRD |
|---|---|
| Chat, riwayat, parameter | Chat Pranala + SET-01, SET-30 |
| Saved prompts, system instructions | SET-11, SET-02 |
| Safety settings | SET-03 |
| Function calling, code execution, grounding | SET-04, SET-10, SET-25 |
| Structured output | SET-12 |
| Files API, caching | SET-17, SET-18 |
| Embeddings, batch, Live API | SET-16, SET-15, SET-29 |
| Compare, evaluations | SET-13, SET-14 |
| API keys, usage, billing | SET-20, SET-22, SET-27 |
| Tuning | SET-33 (model lokal) |
| Team, organisasi, billing cloud | Di luar cakupan: Pranala lokal dan single-tenant |

---

## 17. Referensi kode

- `frontend/java/AppNorthAdmin.js`
  - `NPANEL_PRANALA_DEFAULTS` dan baseline default: `12773-12797`, `12885-12920`
  - Budget token hardcoded: `12923`
  - Load/save state: `13045-13101`
  - Lebar sidebar: `13175-13236`
  - Kartu Provider (folder kerja): `14922-14925`, `15027`
  - Grup dan seksi settings: `15076`
  - Deep link `#prset=`: `15100-15108`
  - Kartu Safety dan Shortcut: `15143-15221`
  - Pemakaian shortcut: `16441`
  - Kartu Riwayat/retensi: `17214-17217`
- Dokumen terkait: `anti-slop/npanel-dashboard-redesign-prd.md`, `DESIGN.md`
