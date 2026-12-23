# RuangKata

RuangKata adalah platform publikasi dan berbagi tulisan berbasis web yang memungkinkan pengguna membaca, menulis, menerbitkan, menemukan, dan berinteraksi dengan artikel digital. Proyek ini dikembangkan sebagai proyek tim full-stack dengan pemisahan yang jelas antara antarmuka frontend dan REST API backend.

## Main Features

- **Authentication & User Profile:** Registrasi, login (email atau username), logout, pemulihan sesi dengan refresh token rotation, halaman profil publik, edit profil, serta upload/hapus foto profil.
- **Article Publishing & Management:** Editor artikel berbasis Markdown dengan judul, subtitle, draf, publikasi, penyuntingan, penghapusan, halaman tulisan saya, serta upload/ganti/hapus cover image.
- **Discovery & Search:** Beranda dengan artikel pilihan editor dan daftar artikel terpaginasi, pencarian terpadu untuk artikel, penulis, dan topik (beserta live search dropdown di header), serta rekomendasi penulis aktif berbasis aturan.
- **Topic Exploration:** Halaman Jelajah yang menampilkan daftar topik beserta jumlah artikel terpublikasi dan filter artikel berdasarkan topik.
- **Reader Engagement:** Komentar pada artikel terpublikasi (edit dalam batas waktu 15 menit & hapus milik sendiri), serta like dan bookmark khusus pengguna terautentikasi.

_(Fitur Follow/Following, notifikasi, monetisasi, dan rekomendasi berbasis AI berada di luar ruang lingkup proyek.)_

## Technology Stack

| Layer               | Teknologi                                               |
| ------------------- | ------------------------------------------------------- |
| Frontend            | React, Vite, React Router, JavaScript                   |
| Markdown & Sanitasi | MDXEditor (editor), Marked & DOMPurify (rendering aman) |
| Backend             | Node.js (CommonJS), Express 5 REST API                  |
| Database & ORM      | PostgreSQL (Supabase), Prisma ORM                       |
| File Storage        | Supabase Storage (`article-images` & `profile-images`)  |
| Authentication      | JWT access token + HttpOnly refresh token cookie        |

## Repository Structure

```text
ruangkata-komweb/
├── frontend/     # React + Vite SPA
├── backend/      # Express REST API, Prisma, dan automated tests
├── docs/         # Dokumentasi teknis proyek
├── README.md
└── .gitignore
```

## Getting Started

### Prerequisites

- Node.js (development lokal menggunakan Node.js 24) dan npm.
- Project Supabase aktif dengan PostgreSQL serta dua public Storage bucket (`article-images` dan `profile-images`).

### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment

- Salin `backend/.env.example` menjadi `backend/.env`, lalu isi kredensial lokal (pastikan `PORT=8000` dan `CLIENT_URL=http://localhost:5173`). Jangan pernah meng-commit `.env` atau secret ke repository.
- Di development lokal, biarkan `VITE_API_BASE_URL` pada `frontend/.env` kosong (atau tidak disetel) agar request `/api/v1/*` melewati Vite proxy ke `http://localhost:8000`.

### 3. Prepare Database & Run Servers

Jalankan backend (port `8000`):

```bash
cd backend
npx prisma generate
npx prisma migrate dev
npm run dev
```

_(Opsional untuk mengisi data uji QA secara idempotent: jalankan `npm run seed` dari direktori `backend/`.)_

Pada terminal terpisah, jalankan frontend (port `5173`):

```bash
cd frontend
npm run dev
```

Buka aplikasi di `http://localhost:5173`. Untuk panduan setup lengkap, environment variables, seeding, testing, dan troubleshooting, lihat [docs/08-deployment.md](docs/08-deployment.md).

## Documentation

| Dokumen                                               | Deskripsi                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| [01-project-overview.md](docs/01-project-overview.md) | Pengantar produk, tujuan, ruang lingkup, dan status proyek          |
| [02-requirements.md](docs/02-requirements.md)         | Kebutuhan fungsional, nonfungsional, hak akses, dan batasan fitur   |
| [03-architecture.md](docs/03-architecture.md)         | Arsitektur sistem, diagram alur, autentikasi, dan penyimpanan       |
| [04-frontend.md](docs/04-frontend.md)                 | Panduan frontend SPA, routing, API client, dan modul fitur          |
| [05-backend.md](docs/05-backend.md)                   | Panduan backend modular, middleware, security, dan automated tests  |
| [06-database.md](docs/06-database.md)                 | Skema Prisma, relasi, indeks, RLS, migration, dan seed QA           |
| [07-api-reference.md](docs/07-api-reference.md)       | Kontrak lengkap endpoint REST API `/api/v1`                         |
| [08-deployment.md](docs/08-deployment.md)             | Panduan development lokal, testing, troubleshooting, dan deployment |

## Deployment

Target deployment yang direncanakan:

- **Frontend:** Render Static Site (`frontend/dist`).
- **Backend:** Render Web Service (`backend/`).
- **Database & Storage:** Supabase (PostgreSQL dan Supabase Storage).

> **Status deployment:** Deployment production **belum diselesaikan**. Sebelum rilis production, masih diperlukan konfigurasi HTTPS, penyesuaian CORS dan kebijakan cookie lintas-origin/single-origin, pengaturan Express `trust proxy` untuk rate limiting di belakang reverse proxy, serta penerapan migration melalui `npx prisma migrate deploy`. Detail selengkapnya tersedia di [docs/08-deployment.md](docs/08-deployment.md).

## Project Status

- **Sudah berjalan di lokal:** Backend REST API modular (teruji dengan 70 automated tests via `cd backend && npm test`), skema Prisma + 4 migration + QA seed idempotent, serta Frontend SPA (`cd frontend && npm run build`).
- **Keterbatasan yang masih ada:** Beberapa integrasi minor di frontend masih parsial (pemilihan `topicId` di editor/publish dialog dan integrasi langsung endpoint `sort=popular`/`/trending`/`/topics` di sidebar Beranda), belum tersedia automated test suite frontend, dan deployment production belum selesai.
