# 08: Development & Deployment Guide

## 1. Prerequisites

Pastikan lingkungan lokal memiliki:

- **Node.js & npm** (development lokal saat ini menggunakan Node.js 24, dengan dukungan `node --watch` dan `node --test`).
- **Git**.
- **Project Supabase** yang aktif dengan:
  - PostgreSQL database (connection string runtime & direct).
  - Dua public Storage bucket: `article-images` dan `profile-images`.

## 2. Environment Configuration

Seluruh file `.env` dan `.env.*` (kecuali `.env.example`) sudah diabaikan oleh `.gitignore` dan **tidak boleh** di-commit ke repository.

### A. Backend Environment (`backend/.env`)

Salin dari `backend/.env.example` lalu isi nilai konfigurasi lokal:

| Variable                                | Wajib                 | Tujuan                                                                                                                   | Contoh Placeholder Aman                                    |
| --------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `NODE_ENV`                              | Opsional              | Mode runtime (`development` / `production`); menentukan flag `Secure` pada cookie `refreshToken` dan proteksi `seed.js`  | `development`                                              |
| `PORT`                                  | Opsional              | Port Express server (setup lokal memakai `8000` agar cocok dengan Vite proxy; fallback di `src/server.js` adalah `5000`) | `8000`                                                     |
| `DATABASE_URL`                          | Wajib                 | Connection string PostgreSQL untuk runtime Prisma (umumnya Transaction Pooler port `6543`)                               | `postgresql://user:pass@host:6543/postgres?pgbouncer=true` |
| `DIRECT_URL`                            | Wajib                 | Direct connection string PostgreSQL untuk Prisma CLI & migration (`prisma.config.ts`, umumnya port `5432`)               | `postgresql://user:pass@host:5432/postgres`                |
| `JWT_ACCESS_SECRET`                     | Wajib                 | Secret signing access token JWT (akan error saat boot jika kosong)                                                       | `<random-64-byte-hex>`                                     |
| `JWT_REFRESH_SECRET`                    | Wajib                 | Secret signing refresh token JWT yang berbeda dari access secret                                                         | `<different-random-64-byte-hex>`                           |
| `JWT_ACCESS_EXPIRES_IN`                 | Opsional              | Masa berlaku access token (default `15m` di `token.util.js`)                                                             | `15m`                                                      |
| `JWT_REFRESH_EXPIRES_IN`                | Opsional              | Masa berlaku refresh token (default `14d` di `token.util.js`)                                                            | `14d`                                                      |
| `SUPABASE_URL`                          | Wajib                 | URL project Supabase (diverifikasi di `src/config/supabase.js`)                                                          | `https://your-project-ref.supabase.co`                     |
| `SUPABASE_SECRET_KEY`                   | Wajib                 | Secret / service-role key Supabase (hanya di backend, tidak boleh ke frontend)                                           | `<supabase-secret-key>`                                    |
| `SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET` | Wajib                 | Nama bucket Storage untuk cover artikel                                                                                  | `article-images`                                           |
| `SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET` | Wajib                 | Nama bucket Storage untuk foto profil (pastikan cocok dengan nama bucket di Supabase Dashboard)                          | `profile-images`                                           |
| `CLIENT_URL`                            | Wajib (lintas origin) | Origin frontend yang diizinkan oleh CORS dengan `credentials: true`                                                      | `http://localhost:5173`                                    |

Untuk menghasilkan dua JWT secret acak yang independen:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### B. Frontend Environment (`frontend/.env`)

| Variable            | Wajib    | Tujuan                                                                                                                                                                             | Contoh Placeholder Aman                                |
| ------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `VITE_API_BASE_URL` | Opsional | Prefix origin API sebelum `/api/v1`. **Kosongkan** di development lokal agar request melewati Vite proxy (`http://localhost:5173/api` → `http://localhost:8000`) dalam satu origin | _(kosong di lokal)_ atau `https://api.domain-anda.com` |

## 3. Local Development Setup

### 1. Clone Repository

```bash
git clone <repository-url>
cd ruangkata-komweb
```

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Konfigurasi Environment

- Buat `backend/.env` dari `backend/.env.example` dan isi seluruh variabel wajib (pastikan `PORT=8000` dan `CLIENT_URL=http://localhost:5173`).
- Jika membuat `frontend/.env`, biarkan `VITE_API_BASE_URL=` kosong untuk development lokal menggunakan Vite proxy.

### 4. Database & Storage Setup

#### Prisma Client & Migration

Dari direktori `backend/`:

```bash
npx prisma validate
npx prisma generate
```

- **Database baru / belum dimigrasi (development):**

```bash
npx prisma migrate dev
```

- **Database yang sudah memiliki tabel/migration terkelola (atau staging/production):**

```bash
npx prisma migrate deploy
```

> Jangan pernah menjalankan `prisma migrate reset` pada database bersama atau production.

#### Database Seed (Opsional, Development/QA)

Untuk mengisi data uji QA (4 akun QA, 5 topik, 22 artikel, likes, comments, dan bookmarks) secara idempotent:

```bash
npm run seed
```

- Aman dijalankan berulang tanpa duplikasi (tidak memakai `deleteMany`/`truncate`).
- Ditolak otomatis apabila `NODE_ENV=production`.
- Detail lengkap dataset dan akun uji tersedia di `backend/prisma/seed.js` dan `docs/06-database.md`.

#### Supabase Storage Buckets

Pastikan dua public bucket berikut sudah dibuat di Supabase Dashboard dan namanya sesuai dengan `backend/.env`:

- `article-images` — menyimpan cover artikel (`articles/{articleId}/{uuid}.webp`).
- `profile-images` — menyimpan foto profil (`users/{userId}/{uuid}.webp`).

Database hanya menyimpan storage path, sedangkan backend membentuk URL publik melalui `storage.service.js`.

### 5. Jalankan Backend dan Frontend

Buka dua terminal terpisah:

**Terminal 1 — Backend (`http://localhost:8000`):**

```bash
cd backend
npm run dev
```

_(Menggunakan `node --watch src/server.js`. Untuk menjalankan tanpa watch mode gunakan `npm start`.)_

**Terminal 2 — Frontend (`http://localhost:5173`):**

```bash
cd frontend
npm run dev
```

Akses aplikasi melalui browser di **`http://localhost:5173`**. Seluruh request `/api/v1/*` diteruskan oleh Vite proxy ke **`http://localhost:8000/api/v1/*`**.

## 4. Testing and Verification

| Pemeriksaan                  | Perintah                             | Keterangan                                                                         |
| ---------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------- |
| Backend automated tests      | `cd backend && npm test`             | Menjalankan `node --test tests/*.test.js` (11 file test, 15 suites, 79 test cases) |
| Backend syntax check         | `node --check backend/src/server.js` | Memeriksa sintaks file JS backend tanpa menjalankan server                         |
| Frontend production build    | `cd frontend && npm run build`       | Memverifikasi bundling Vite ke `frontend/dist`                                     |
| Frontend build preview       | `cd frontend && npm run preview`     | Menjalankan preview lokal hasil build `dist/`                                      |
| Git patch & whitespace check | `git diff --check`                   | Mendeteksi trailing whitespace atau conflict marker                                |

> **Keterbatasan testing saat ini:** Backend sudah memiliki 79 automated unit/API tests berbasis mock, namun **frontend belum memiliki automated unit/component test suite** (verifikasi frontend saat ini melalui `npm run build` dan pengujian integrasi/manual).

## 5. Production Deployment

### Status Kesiapan

- **Development lokal:** Sudah dapat dijalankan penuh dengan Vite proxy (`5173` → `8000`), Supabase PostgreSQL, dan Supabase Storage.
- **Production deployment:** **Belum dilakukan dan belum divalidasi.** Seluruh konfigurasi di bawah ini merupakan target arsitektur final yang masih memerlukan pengaturan dan pengujian sebelum rilis production.

### Target Arsitektur Deployment Final

1. **Frontend (React + Vite)** → **Render Static Site**
2. **Backend (Express REST API)** → **Render Web Service**
3. **Database & Storage** → **Supabase PostgreSQL** dan **Supabase Storage** (`article-images` & `profile-images`)

### Konfigurasi Dasar Layanan di Render

| Layanan                           | Parameter             | Konfigurasi                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Render Static Site (Frontend)** | Root Directory        | `frontend`                                                                                                                                                                                                                                                                                                                                                                                                                     |
|                                   | Build Command         | `npm install && npm run build`                                                                                                                                                                                                                                                                                                                                                                                                 |
|                                   | Publish Directory     | `dist`                                                                                                                                                                                                                                                                                                                                                                                                                         |
|                                   | SPA Rewrite Rule      | Source `/*` → Destination `/index.html`, Action `Rewrite`, Status `200`                                                                                                                                                                                                                                                                                                                                                        |
|                                   | Environment Variable  | `VITE_API_BASE_URL` = origin HTTPS backend Render Web Service **tanpa trailing slash dan tanpa `/api/v1`**                                                                                                                                                                                                                                                                                                                     |
| **Render Web Service (Backend)**  | Root Directory        | `backend`                                                                                                                                                                                                                                                                                                                                                                                                                      |
|                                   | Build Command         | `npm install && npx prisma generate`                                                                                                                                                                                                                                                                                                                                                                                           |
|                                   | Start Command         | `npm start`                                                                                                                                                                                                                                                                                                                                                                                                                    |
|                                   | Health Check Path     | `/health`                                                                                                                                                                                                                                                                                                                                                                                                                      |
|                                   | Environment Variables | `NODE_ENV=production`, `PORT` (disediakan Render), `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_IN=14d`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET=article-images`, `SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET=profile-images`, `CLIENT_URL` = origin HTTPS frontend Render Static Site **tanpa trailing slash** |

### Persyaratan & Risiko yang Wajib Divalidasi Sebelum Production

1. **HTTPS wajib aktif** di kedua layanan karena `NODE_ENV=production` mengaktifkan flag `Secure: true` pada cookie `refreshToken`.
2. **Refresh Cookie Production (`SameSite=None; Secure`) & Validasi CSRF Origin:**
   - Pada `NODE_ENV=production`, `backend/src/controllers/auth.controller.js` menyetel cookie host-only `refreshToken` dengan `HttpOnly`, `SameSite=None`, `Secure=true`, `Path=/api/v1/auth`, dan `Max-Age` 14 hari (pada development/test tetap menggunakan `SameSite=Lax`, `Secure=false`).
   - Perlindungan CSRF diterapkan melalui `backend/src/middlewares/csrfOrigin.middleware.js` yang memvalidasi header `Origin`/`Referer` terhadap `CLIENT_URL` pada `POST /api/v1/auth/refresh` dan `POST /api/v1/auth/logout` (mengembalikan `403 Forbidden` jika tidak cocok atau hilang di production).
   - **Risiko third-party cookie blocking:** Meskipun `SameSite=None; Secure` sudah diterapkan, sebagian browser modern (mis. Safari ITP atau browser dengan pemblokiran third-party cookie ketat) tetap dapat memblokir pengiriman cookie lintas-site antar dua subdomain `*.onrender.com`. Jika hal ini terjadi saat pengujian, mitigasi permanennya adalah menggunakan custom domain agar frontend dan backend berada dalam satu site.
   - **Wajib diuji di browser pada domain HTTPS Render:** Alur **login, refresh token setelah reload, logout, dan session persistence** belum divalidasi pada domain production nyata dan harus diuji langsung setelah deploy.
3. **Reverse Proxy & Rate Limiting:**
   - `backend/src/app.js` sudah mengaktifkan `app.set("trust proxy", 1)` khusus `NODE_ENV=production` agar `authRateLimit.middleware.js` mengenali IP client aktual di belakang reverse proxy Render.
   - Rate limiter masih memakai in-memory store per proses; cocok untuk single-instance, namun deployment multi-instance memerlukan shared store (misalnya Redis).
4. **Database Production:**
   - Terapkan migration melalui `npx prisma migrate deploy` (bukan `migrate dev` dan jangan pernah `migrate reset`).
   - Jangan menjalankan `npm run seed` di production (script juga sudah menolak `NODE_ENV=production`).

## 6. Troubleshooting

| Gejala / Error                                                              | Penyebab Umum                                                                                                                    | Solusi                                                                                                                                                      |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EADDRINUSE: address already in use :::8000`                                | Port `8000` sudah dipakai proses backend lain                                                                                    | Hentikan proses lama yang memakai port `8000` atau sesuaikan `PORT` di `backend/.env` dan target proxy di `frontend/vite.config.js`                         |
| `JWT secrets are missing` atau `Supabase environment variables are missing` | Variabel wajib di `backend/.env` kosong atau file `.env` belum dibuat                                                            | Lengkapi `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, serta kedua nama bucket di `backend/.env`                        |
| Prisma gagal konek / `ENOTFOUND` / `P1001`                                  | Project Supabase sedang paused, koneksi internet/DNS bermasalah, atau `DATABASE_URL`/`DIRECT_URL` keliru                         | Periksa status project di Supabase Dashboard (restore jika paused), pastikan port pooler (`6543`) dan direct (`5432`) benar, lalu uji `npx prisma validate` |
| Upload cover/avatar gagal (HTTP `500`)                                      | Bucket `article-images` atau `profile-images` belum dibuat atau nama di `.env` tidak cocok                                       | Pastikan kedua bucket ada, bersifat public, dan nilainya sama persis dengan `SUPABASE_*_STORAGE_BUCKET` di `backend/.env`                                   |
| Refresh sesi gagal terus / cookie tidak terkirim                            | `VITE_API_BASE_URL` diisi origin berbeda di lokal, `CLIENT_URL` tidak cocok, atau `NODE_ENV=production` dijalankan di HTTP lokal | Di lokal, kosongkan `VITE_API_BASE_URL` agar memakai Vite proxy, setel `CLIENT_URL=http://localhost:5173`, dan pastikan `NODE_ENV=development`              |
| Frontend menampilkan error koneksi / proxy error                            | Server backend belum berjalan di port `8000`                                                                                     | Jalankan `cd backend && npm run dev` dan pastikan log menampilkan `Server running on port 8000`                                                             |
| `Refusing to run QA seed in production environment`                         | Menjalankan `npm run seed` saat `NODE_ENV=production`                                                                            | Seed QA hanya diperbolehkan untuk lingkungan development/QA (`NODE_ENV=development`)                                                                        |

## 7. Pre-Push Checklist

- [ ] Tidak ada file `.env` atau kredensial/secret yang ter-stage (`git status`, `git diff --cached`).
- [ ] `cd backend && npm test` lulus.
- [ ] `cd frontend && npm run build` lulus.
- [ ] `git diff --check` lulus.
- [ ] Setiap perubahan schema disertai migration Prisma dan pembaruan `docs/06-database.md`.
- [ ] Setiap perubahan kontrak endpoint disertai pembaruan `docs/07-api-reference.md`.
