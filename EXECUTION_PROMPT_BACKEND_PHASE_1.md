# EXECUTION PROMPT — BACKEND PHASE 1: PROJECT FOUNDATION & DATABASE SETUP

Gunakan prompt ini untuk mengeksekusi **Phase 1** pembangunan backend **Teteth Laundry (Teteh OS)** menggunakan **Express.js + MySQL (`mysql2/promise`) tanpa ORM**, setelah seluruh dokumen Source of Truth (SOT) pada Phase 0 disetujui.

---

## 1. Peran & Konteks Wajib
Bertindaklah sebagai **Senior Backend Engineer** yang patuh penuh pada kontrak SOT proyek ini.

Sebelum menulis satu baris kode pun, **WAJIB** baca seluruh file SOT berikut secara berurutan:
1. `../sot_backend/agent.md`
2. `../sot_backend/database/demoData.sql`
3. `../sot_backend/docs/prd.md`
4. `../sot_backend/docs/implementation_plan.md`
5. `../sot_backend/docs/API_SPECH.md`

---

## 2. Ruang Lingkup Tugas (HANYA PHASE 1)

Bangun struktur fondasi backend di folder `../backend/` (di root workspace, sejajar dengan `laundry/` dan `sot_backend/`).

### Langkah 1 — Inspeksi Awal Workspace & Lingkungan
1. Periksa struktur folder root workspace (`LAUNDRY TETEH/`) untuk memastikan belum ada folder `backend/` yang konflik.
2. Periksa versi `node -v`, `npm -v`, dan ketersediaan server MySQL lokal/eksternal.
3. Jangan mengubah atau menghapus file apa pun di dalam folder frontend `laundry/` pada Phase 1 ini.

### Langkah 2 — Setup Proyek & Dependencies (`../backend/`)
Buat file konfigurasi proyek:
1. `backend/package.json`:
   - Dependencies: `express`, `mysql2`, `cors`, `helmet`, `dotenv`, `bcryptjs`, `jsonwebtoken`.
   - DevDependencies (opsional): `nodemon`.
   - Scripts: `"start": "node server.js"`, `"dev": "nodemon server.js"`.
2. `backend/.env.example`:
   - `NODE_ENV=development`
   - `PORT=5000`
   - `CORS_ORIGIN=http://localhost:5173`
   - `DB_HOST=127.0.0.1`
   - `DB_PORT=3306`
   - `DB_USER=root`
   - `DB_PASSWORD=`
   - `DB_NAME=teteh_laundry`
   - `DB_CONNECTION_LIMIT=10`
   - `JWT_SECRET=ganti_dengan_secret_panjang_minimal_32_karakter`
   - `JWT_EXPIRES_IN=8h`
3. `backend/.gitignore`: abaikan `node_modules/`, `.env`, `.env.*` (kecuali `.env.example`), `.vercel/`, `*.log`.

### Langkah 3 — Konfigurasi Environment & Database Pool (`mysql2/promise`)
1. `backend/src/config/env.js`:
   - Memuat `dotenv` dan memvalidasi variabel wajib saat startup.
2. `backend/src/config/db.js`:
   - Membuat connection pool menggunakan `mysql2/promise` (`createPool`) dengan konfigurasi dari `env.js`, `waitForConnections: true`, `namedPlaceholders: false`, `decimalNumbers: true`.
   - Menyediakan helper `pingDatabase()` yang menjalankan `SELECT 1`.
   - Menyediakan helper `withTransaction(callback)` yang mengambil connection (`pool.getConnection()`), menjalankan `beginTransaction()`, meneruskan `conn` ke callback, melakukan `commit()`, melakukan `rollback()` bila error, dan **selalu** memanggil `conn.release()` di blok `finally`.

### Langkah 4 — Utilitas Envelope & Middleware Dasar
1. `backend/src/utils/AppError.js`:
   - Class error operasional (`statusCode`, `code`, `errors`, `isOperational = true`).
2. `backend/src/utils/response.js`:
   - Helper `sendSuccess(res, { statusCode = 200, message, data = null, meta = null })` dan `sendError(res, { statusCode = 500, message, meta = null })` sesuai format `API_SPECH.md`:
     ```json
     { "success": true, "message": "...", "data": {}, "meta": null }
     ```
3. `backend/src/middleware/errorHandler.js`:
   - `notFoundHandler` untuk rute tidak dikenal (`404 Not Found`).
   - `errorHandler` global yang memetakan `AppError`, syntax error JSON (`400`), error MySQL umum (`ER_DUP_ENTRY` → `409`), dan menyembunyikan detail stack trace saat `NODE_ENV=production`.

### Langkah 5 — Entry Point Express & Endpoint Health Check
1. `backend/src/controllers/healthController.js` & `backend/src/routes/healthRoutes.js`:
   - Implementasikan `GET /api/v1/health`:
     - Menjalankan `pingDatabase()`.
     - Mengembalikan `200 OK` jika koneksi MySQL sukses (`status: "UP"`, `database: "connected"`), atau `503 Service Unavailable` / `500` yang terstruktur jika database tidak dapat dijangkau.
2. `backend/src/routes/index.js`:
   - Menggabungkan route dengan prefix `/health` (akan di-mount pada `/api/v1`).
3. `backend/src/app.js`:
   - Memasang `helmet()`, `cors({ origin: env.corsOrigin, credentials: true })`, `express.json({ limit: '1mb' })`, route `/api/v1`, `notFoundHandler`, dan `errorHandler`.
4. `backend/server.js` (untuk development/server lokal) dan `backend/api/index.js` (export `app` untuk Vercel Serverless Function).

### Langkah 6 — Inisialisasi Schema Database
1. Pastikan file `sot_backend/database/demoData.sql` siap diimpor ke MySQL 8+ (atau jalankan verifikasi impor jika akses MySQL lokal tersedia).
2. Catat bila MySQL lokal belum berjalan/membutuhkan kredensial dari user.

---

## 3. Larangan Keras pada Phase 1
- **DILARANG** menginstal atau menggunakan ORM (`prisma`, `sequelize`, `typeorm`, `knex`).
- **DILARANG** menulis endpoint auth, akun, pelanggan, layanan, transaksi, tracking, atau laporan (itu bagian Phase 2 s.d. Phase 5).
- **DILARANG** menyentuh/mengubah file di dalam folder `laundry/` pada fase ini.
- **DILARANG** mengarang kredensial database produksi atau melakukan hardcode `JWT_SECRET`/`DB_PASSWORD`.

---

## 4. Checklist Verifikasi Phase 1 (Wajib Dijalankan & Dilaporkan)
Sebelum menyatakan Phase 1 selesai, verifikasi seluruh poin berikut:
- [ ] Seluruh struktur folder `backend/` sesuai `sot_backend/docs/implementation_plan.md`.
- [ ] `npm install` di `backend/` berhasil tanpa error (atau catat kendala jaringan bila offline).
- [ ] Pengecekan sintaks seluruh file JS (`node --check` atau startup server lokal) lolos tanpa error.
- [ ] Endpoint `GET /api/v1/health` diuji langsung (misal via curl / PowerShell `Invoke-RestMethod`) dan respons JSON sesuai `API_SPECH.md`.
- [ ] Endpoint tidak terdaftar (misal `GET /api/v1/tidak-ada`) mengembalikan `404` dengan format envelope `{ success: false, message, data: null, meta }`.

---

## 5. Stop Condition (Phase Gate)
Setelah seluruh checklist di atas selesai dan dilaporkan:
1. Tampilkan daftar file yang dibuat di `backend/`, ringkasan hasil uji `GET /api/v1/health`, dan catatan kondisi koneksi MySQL.
2. **BERHENTI DI SINI.** Jangan lanjut ke Phase 2 (Auth & Dashboard) sebelum pengguna memberikan persetujuan eksplisit.
