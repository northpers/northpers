# PRD — Aplikasi Absensi Karyawan

## Pengantar

Dokumen ini menetapkan kebutuhan produk untuk aplikasi absensi karyawan yang dapat digunakan melalui web dan perangkat seluler. Produk membantu karyawan mencatat kehadiran secara konsisten, sementara atasan dan HR memperoleh data yang dapat ditinjau serta diaudit. Ruang lingkup awal berfokus pada check-in/check-out, jadwal kerja, pengajuan koreksi, dan rekapitulasi; penggajian tetap berada di sistem terpisah.

Asumsi awal: organisasi memiliki banyak karyawan dan lokasi kerja, jam kerja dapat berbeda menurut tim atau shift, dan kebijakan seperti toleransi keterlambatan ditetapkan HR. Validasi hukum ketenagakerjaan, privasi, serta kebijakan retensi perlu disesuaikan dengan wilayah operasional sebelum peluncuran.

## 1. Tujuan & Metrik Keberhasilan (KPI)

### Tujuan

1. Mengurangi pencatatan kehadiran manual dan kesalahan rekap dengan menyediakan catatan digital bertimestamp.
2. Memudahkan karyawan mencatat kehadiran sesuai jadwal dan melihat status hariannya.
3. Memberi atasan alur yang jelas untuk meninjau pengecualian serta memberi HR data rekap yang konsisten.

Tujuan tersebut membatasi MVP pada proses inti dan mencegah produk bergantung pada integrasi payroll yang belum ditentukan.

### KPI

| KPI | Definisi | Target awal |
|---|---|---:|
| Tingkat keberhasilan pencatatan | Check-in/out valid yang berhasil disimpan ÷ percobaan valid | ≥ 99% per bulan |
| Kelengkapan catatan | Hari kerja terjadwal dengan catatan lengkap ÷ seluruh hari kerja terjadwal | ≥ 98% |
| Waktu penyelesaian koreksi | Median waktu dari pengajuan sampai keputusan | ≤ 2 hari kerja |
| Adopsi aktif | Karyawan yang mencatat setidaknya sekali pada hari kerja ÷ karyawan aktif terjadwal | ≥ 95% |
| Akurasi rekap | Sampel rekap yang cocok dengan catatan sumber setelah audit | ≥ 99% |

Target awal menjadi baseline yang perlu dikalibrasi setelah pilot, karena pola shift dan proses persetujuan berbeda antarorganisasi.

## 2. Alur Pengguna (User Flow)

### Karyawan: mencatat kehadiran

1. Karyawan masuk menggunakan akun organisasi. Sistem memeriksa status akun, peran, dan sesi, lalu menampilkan beranda sesuai jadwal hari ini.
2. Beranda menampilkan tanggal dan zona waktu organisasi, shift, status kehadiran, serta tombol Check-in atau Check-out yang sesuai. Jika tidak ada jadwal, sistem menjelaskan bahwa pencatatan tidak tersedia dan menyediakan jalur menghubungi HR.
3. Karyawan memilih Check-in. Sistem meminta konfirmasi, mengambil waktu dari server, mengaitkan catatan dengan jadwal dan identitas karyawan, lalu menyimpan peristiwa secara idempoten. Lokasi dapat dikumpulkan hanya jika kebijakan organisasi mengaktifkannya dan izin perangkat tersedia.
4. Sistem menunjukkan hasil, waktu tercatat, status tepat waktu/terlambat berdasarkan aturan jadwal, serta status sinkronisasi. Jika jaringan gagal, aplikasi menyatakan catatan belum tersimpan; pencatatan luring tidak dianggap resmi sampai berhasil disinkronkan.
5. Saat akhir shift, karyawan memilih Check-out. Sistem memeriksa apakah check-in tersedia dan apakah check-out sudah tercatat, menyimpan peristiwa, lalu menampilkan ringkasan durasi berdasarkan aturan perusahaan.

Rangkaian ini menjaga kejelasan status agar pengguna tidak mengira tindakan yang gagal sudah menjadi catatan resmi.

### Karyawan: mengajukan koreksi

1. Karyawan membuka riwayat dan memilih tanggal dengan catatan hilang atau keliru.
2. Karyawan mengisi waktu yang diminta, jenis koreksi, alasan, dan lampiran opsional. Sistem memvalidasi rentang tanggal, kewajiban alasan, dan duplikasi pengajuan.
3. Sistem membuat pengajuan berstatus Menunggu, menampilkan nomor referensi, dan memberi tahu atasan yang ditugaskan.
4. Karyawan dapat melihat status dan komentar keputusan. Pengajuan yang diputuskan tidak dapat diedit; karyawan dapat mengajukan ulang dengan referensi yang sama sebagai riwayat terkait.

### Atasan: meninjau pengajuan

1. Atasan membuka antrean tim dan memfilter pengajuan menurut status, tanggal, atau karyawan.
2. Sistem menampilkan jadwal, peristiwa asli, permintaan perubahan, alasan, serta riwayat keputusan agar peninjauan memiliki konteks.
3. Atasan memilih Setujui atau Tolak dan wajib mengisi catatan keputusan. Sistem memeriksa kewenangan dan status terbaru untuk mencegah keputusan ganda.
4. Jika disetujui, sistem membuat versi koreksi yang terlacak tanpa menghapus peristiwa asli, menghitung ulang rekap terkait, mencatat audit, dan mengirim notifikasi kepada karyawan. Jika ditolak, catatan asli tetap berlaku dan alasan penolakan disampaikan.

### HR: mengelola kebijakan dan rekap

1. HR mengatur jadwal, shift, hari libur, toleransi, aturan lokasi, dan alur persetujuan dengan masa berlaku yang jelas.
2. Sistem memvalidasi konflik jadwal dan menampilkan dampak perubahan sebelum penerapan. Perubahan kebijakan tidak mengubah catatan historis tanpa proses koreksi yang tercatat.
3. HR memilih rentang tanggal dan unit untuk melihat rekap beserta penanda data tidak lengkap dan koreksi tertunda.
4. HR mengekspor data sesuai hak akses. Sistem mencatat siapa mengekspor, filter, waktu, dan format untuk audit.

## 3. Kebutuhan Fungsional & Non-Fungsional

### Fungsional

- **Akun dan akses:** login organisasi, status akun aktif/nonaktif, serta peran karyawan, atasan, HR, dan administrator. Otorisasi ditegakkan di server untuk setiap objek dan tindakan.
- **Jadwal:** jadwal reguler dan shift dengan zona waktu, hari kerja, waktu mulai/akhir, toleransi, serta masa berlaku. Penugasan jadwal memiliki riwayat perubahan.
- **Absensi:** check-in/out menggunakan waktu server, identitas pengguna, jadwal, dan sumber perangkat. Permintaan berulang harus aman dan tidak membuat peristiwa ganda.
- **Lokasi opsional:** jika diaktifkan, simpan lokasi hanya pada saat pencatatan dan sesuai persetujuan serta kebijakan organisasi; berikan status izin yang jelas.
- **Koreksi:** pengajuan dengan alasan, lampiran opsional, status, penanggung jawab, keputusan, komentar, dan jejak perubahan. Catatan asli tidak dihapus.
- **Rekap dan ekspor:** filter berdasarkan rentang, unit, karyawan, dan status; ekspor CSV dengan kolom serta zona waktu yang konsisten.
- **Notifikasi:** konfirmasi pencatatan, pengajuan baru kepada reviewer, dan keputusan kepada pemohon. Kegagalan pengiriman notifikasi tidak boleh menggagalkan transaksi absensi.
- **Audit:** catat aktor, waktu, tindakan, objek, nilai relevan sebelum/sesudah, dan sumber permintaan untuk perubahan sensitif.

### Non-fungsional

- **Keamanan:** TLS, password/session yang aman atau SSO, kontrol akses berbasis peran dan cakupan unit, validasi input, pembatasan laju, serta penyimpanan rahasia di secret manager.
- **Privasi:** minimisasi data lokasi dan lampiran, tujuan pemrosesan yang jelas, retensi yang dapat dikonfigurasi, akses terbatas, dan mekanisme penghapusan sesuai kebijakan/hukum.
- **Ketersediaan:** target layanan awal 99,5% per bulan, dengan pemantauan API dan pencadangan database teruji.
- **Kinerja:** p95 untuk baca/tulis absensi di bawah 500 ms pada beban normal; ekspor besar diproses sebagai pekerjaan latar.
- **Konsistensi:** operasi check-in/out dan keputusan koreksi transaksional; waktu disimpan dalam UTC dan ditampilkan dalam zona waktu organisasi.
- **Aksesibilitas dan kompatibilitas:** antarmuka responsif, dapat digunakan dengan keyboard dan pembaca layar, serta mendukung versi browser/perangkat yang ditetapkan saat rollout.
- **Observabilitas:** log terstruktur tanpa data sensitif berlebihan, metrik keberhasilan transaksi, latensi, antrean notifikasi, serta alarm kegagalan.

Kebutuhan tersebut penting karena catatan absensi berdampak pada administrasi kerja dan dapat memuat data personal.

## 4. Arsitektur Data & Spesifikasi API

### Entitas inti

| Entitas | Kolom penting | Catatan |
|---|---|---|
| `Employee` | `id`, `org_id`, `user_id`, `manager_id`, `status` | Identitas internal; jangan memakai email sebagai kunci utama. |
| `WorkSchedule` | `id`, `org_id`, `timezone`, `start_local`, `end_local`, `grace_minutes`, `effective_from`, `effective_to` | Mendukung jadwal dan masa berlaku. |
| `AttendanceEvent` | `id`, `employee_id`, `schedule_id`, `type`, `occurred_at`, `received_at`, `source`, `idempotency_key` | Peristiwa append-only; waktu UTC. |
| `CorrectionRequest` | `id`, `employee_id`, `date`, `requested_in`, `requested_out`, `reason`, `status`, `reviewer_id`, `decision_note` | Status: `pending`, `approved`, `rejected`, `withdrawn`. |
| `AttendanceAdjustment` | `id`, `request_id`, `original_event_id`, `adjusted_at`, `created_by` | Koreksi terlacak, tidak menimpa sumber. |
| `AuditLog` | `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata`, `created_at` | Metadata dibatasi agar tidak menyimpan rahasia. |

Semua tabel operasional perlu memiliki `org_id` untuk isolasi tenant, indeks pada tanggal/karyawan/status, dan kebijakan retensi yang dapat diaudit.

### API (v1)

API memakai JSON, autentikasi sesi/token organisasi, dan `Idempotency-Key` untuk pembuatan peristiwa. Waktu input/output memakai ISO 8601 dengan offset atau UTC eksplisit.

| Method & endpoint | Akses | Fungsi |
|---|---|---|
| `GET /api/v1/me/attendance?from=&to=` | Karyawan | Riwayat milik sendiri. |
| `POST /api/v1/attendance-events` | Karyawan | Catat `check_in` atau `check_out`. |
| `POST /api/v1/correction-requests` | Karyawan | Ajukan koreksi. |
| `GET /api/v1/correction-requests?status=pending` | Atasan/HR | Antrean sesuai cakupan akses. |
| `POST /api/v1/correction-requests/{id}/decision` | Atasan/HR | Putuskan pengajuan dengan catatan. |
| `GET /api/v1/reports/attendance?from=&to=&team=` | HR/atasan sesuai cakupan | Rekap; ekspor besar dapat dikembalikan sebagai job. |

Contoh request pencatatan:

```http
POST /api/v1/attendance-events
Authorization: Bearer <session-token>
Idempotency-Key: 2f9e5e73-7b2f-4f67-84d7-df12cc1b7640
Content-Type: application/json

{
  "type": "check_in",
  "client_occurred_at": "2026-12-26T08:57:00+07:00",
  "location": { "latitude": -6.2, "longitude": 106.8 }
}
```

Respons sukses mengembalikan `201` dengan `event_id`, `server_received_at`, dan status evaluasi. Waktu klien hanya metadata pendukung; waktu server menjadi acuan kebijakan agar jam perangkat yang keliru tidak menentukan catatan resmi.

Contoh respons:

```json
{
  "event_id": "evt_01JXYZ",
  "type": "check_in",
  "server_received_at": "2026-12-26T02:00:03Z",
  "attendance_status": "on_time"
}
```

Konvensi error: `400` input tidak valid, `401` sesi tidak sah, `403` tidak berwenang, `404` objek tidak ditemukan dalam cakupan organisasi, `409` konflik status/idempotensi, dan `429` batas permintaan. Respons error menyertakan kode stabil, pesan yang aman, serta `request_id`.

### Contoh Kode Implementasi

Contoh TypeScript berikut menggambarkan endpoint pencatatan dengan validasi Zod dan kunci idempotensi. Implementasi produksi perlu menambahkan autentikasi, transaksi database, evaluasi jadwal, dan audit sesuai arsitektur yang dipilih.

```ts
import { z } from "zod";

const AttendanceInput = z.object({
  type: z.enum(["check_in", "check_out"]),
  client_occurred_at: z.string().datetime({ offset: true }).optional(),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }).optional(),
});

app.post("/api/v1/attendance-events", async (req, res) => {
  const parsed = AttendanceInput.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ code: "INVALID_INPUT", request_id: req.id });
  }

  const key = req.header("Idempotency-Key");
  if (!key) {
    return res.status(400).json({ code: "IDEMPOTENCY_KEY_REQUIRED", request_id: req.id });
  }

  const event = await attendanceService.record({
    employeeId: req.user.employeeId,
    orgId: req.user.orgId,
    idempotencyKey: key,
    type: parsed.data.type,
    receivedAt: new Date(),
    location: req.orgPolicy.locationEnabled ? parsed.data.location : undefined,
  });

  return res.status(event.created ? 201 : 200).json({
    event_id: event.id,
    type: event.type,
    server_received_at: event.receivedAt.toISOString(),
    attendance_status: event.attendanceStatus,
  });
});
```

Pemeriksaan kebijakan lokasi dilakukan di server; layanan harus menjamin kunci idempotensi unik dalam cakupan organisasi dan karyawan.

## 6. Kriteria Penerimaan & Risiko

### Kriteria penerimaan

- Karyawan hanya dapat melihat catatannya sendiri; atasan hanya dapat melihat tim dalam cakupan yang ditetapkan; HR mengikuti hak akses organisasinya.
- Check-in/out sukses mengembalikan waktu server dan satu catatan untuk permintaan berulang dengan kunci idempotensi yang sama.
- Check-out tanpa check-in atau event bertentangan menghasilkan konflik yang dapat dipahami, tanpa merusak catatan lama.
- Pengajuan koreksi menyimpan alasan dan status; keputusan memerlukan reviewer berwenang serta catatan keputusan.
- Persetujuan koreksi membuat adjustment dan audit trail, sementara peristiwa awal tetap tersedia.
- Rekap memakai zona waktu dan jadwal yang berlaku pada tanggal terkait; ekspor mengikuti filter dan dicatat dalam audit.
- Jika notifikasi gagal, transaksi utama tetap tersimpan dan notifikasi dapat dicoba ulang.
- Sistem menolak akses lintas organisasi dan menyediakan metrik untuk memantau tingkat keberhasilan serta latensi.

Kriteria ini menguji integritas data dan batas akses, dua risiko utama pada sistem absensi.

### Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Jam perangkat, koneksi, atau zona waktu tidak akurat | Catatan diperdebatkan atau salah hari | Gunakan waktu server sebagai acuan, tampilkan zona waktu, simpan waktu klien sebagai metadata, dan jelaskan status luring. |
| Penyalahgunaan lokasi atau pengumpulan berlebihan | Dampak privasi dan turunnya kepercayaan | Lokasi opsional berdasarkan kebijakan, ambil hanya saat aksi, batasi akses dan retensi, serta dokumentasikan dasar pemrosesan. |
| Jadwal dan kebijakan berubah | Rekap historis berubah secara keliru | Simpan versi jadwal dengan masa berlaku dan larang perubahan retroaktif tanpa audit/koreksi. |
| Atasan terlambat meninjau | Koreksi tertunda | Antrean, pengingat, delegasi reviewer, dan pemantauan umur pengajuan. |
| Integrasi payroll berbeda format | Rekonsiliasi memakan waktu | Tetapkan skema ekspor, validasi sampel bersama pemilik payroll, dan mulai dengan ekspor terkontrol sebelum integrasi otomatis. |

Sebelum peluncuran penuh, pilot perlu meliputi satu tim reguler dan satu tim shift untuk memastikan aturan jadwal, zona waktu, serta persetujuan sesuai operasional nyata.
