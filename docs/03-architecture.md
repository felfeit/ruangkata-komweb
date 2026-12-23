# 03: System Architecture

## 1. System Overview

RuangKata adalah aplikasi web publikasi artikel dengan arsitektur terpisah antara Single Page Application (SPA) di frontend dan REST API di backend:

- **Frontend (`frontend/`):** React 18, Vite 8, JavaScript (ESM), dan React Router 7. Bertanggung jawab atas tampilan, navigasi, validasi UX, pengelolaan sesi di memory, dan sanitasi render Markdown.
- **Backend (`backend/`):** Node.js (CommonJS) dan Express 5. Bertanggung jawab atas REST API (`/api/v1`), autentikasi JWT, otorisasi kepemilikan resource, validasi bisnis, pemrosesan gambar (Sharp), serta seluruh akses ke database dan object storage.
- **Database:** PostgreSQL yang dikelola Supabase, diakses dari backend melalui Prisma ORM 6.19.3 (`backend/src/config/prisma.js`).
- **Object Storage:** Supabase Storage dengan dua public bucket (`article-images` dan `profile-images`), diakses server-side melalui `@supabase/supabase-js` (`backend/src/config/supabase.js`).

Frontend tidak pernah mengakses Supabase PostgreSQL maupun Supabase Storage secara langsung. Seluruh data dan operasi file melewati Express REST API. Fitur **Follow/Following** tidak termasuk dalam arsitektur maupun implementasi RuangKata saat ini.

### Batas Repositori Aktual

- `frontend/`: SPA React, routing, `AuthContext`, API client, halaman, komponen UI, dan modul fitur.
- `backend/`: Express REST API, middleware, routes, controllers, services, domain modules, Prisma schema/migrations/seed, dan automated test suite.
- `docs/`: Dokumentasi teknis dan kontrak API tim.

## 2. Architecture Diagrams

### A. High-Level System Architecture (Development)

```mermaid
flowchart TD
    Browser["Browser (React 18 SPA)"]
    Vite["Vite Dev Server (:5173)\nProxy /api -> :8000"]
    Express["Express 5 REST API (:8000)\nPrefix /api/v1"]
    MW["Middlewares\n(CORS, Cookie, Rate Limit, JWT Auth, UUID, Ownership, Multer)"]
    RC["Routes & Controllers\n(src/routes, src/controllers)"]
    SM["Services & Domain Modules\n(src/services, src/modules, src/utils)"]
    Prisma["Prisma ORM 6.19.3\n(src/config/prisma.js)"]
    Sharp["Sharp Image Processor\n(WebP <= 1 MB)"]
    PG[("Supabase PostgreSQL\n(7 Tables + RLS)")]
    SBArt[("Supabase Storage\narticle-images")]
    SBProf[("Supabase Storage\nprofile-images")]

    Browser -->|"HTTP + Cookie (Same Origin)"| Vite
    Vite -->|"/api/v1/*"| Express
    Express --> MW --> RC --> SM
    SM --> Prisma --> PG
    SM --> Sharp
    Sharp --> SBArt
    Sharp --> SBProf
```

### B. Authentication and Single-Flight Refresh Flow

```mermaid
sequenceDiagram
    participant B as Browser (React + api.js)
    participant E as Express (/api/v1/auth)
    participant DB as PostgreSQL (refresh_tokens)

    B->>E: POST /auth/login (identifier, password)
    E->>DB: Simpan SHA-256 hash refreshToken
    E-->>B: 200 OK (data.user, data.accessToken) + Set-Cookie refreshToken (HttpOnly)
    Note over B: Simpan accessToken di memory

    B->>E: Private Request (Authorization: Bearer accessToken)
    E-->>B: 401 Unauthorized (token expired)

    Note over B: Single-flight lock (refreshing promise)
    B->>E: POST /auth/refresh (Cookie: refreshToken)
    E->>DB: Validasi hash, revoke token lama, simpan hash token baru
    E-->>B: 200 OK (data.user, data.accessToken baru) + Set-Cookie baru
    B->>E: Ulangi Private Request 1x dengan accessToken baru
    E-->>B: 200 OK
```

## 3. Technology Decisions

| Concern           | Implementation                                                | Alasan                                                         |
| ----------------- | ------------------------------------------------------------- | -------------------------------------------------------------- |
| Frontend          | React 18 + Vite 8 + JavaScript                                | SPA ringan dengan HMR cepat dan Vite proxy lokal               |
| Routing           | React Router 7 (`BrowserRouter`)                              | Routing deklaratif dengan route guard `Private`                |
| Markdown          | `@mdxeditor/editor` (lazy) + `marked` + `DOMPurify`           | Editor nyaman dengan render baca aman ter-sanitasi             |
| Backend           | Node.js (CommonJS) + Express 5                                | REST API sederhana, modular, dan mudah diuji                   |
| ORM               | Prisma 6.19.3                                                 | Schema deklaratif, migration terversi, query terparameterisasi |
| Database          | Supabase PostgreSQL                                           | Managed PostgreSQL dengan RLS dan connection pooling           |
| Image Storage     | Supabase Storage (`article-images`, `profile-images`)         | Memisahkan file biner dari database relasional                 |
| Image Processing  | Multer (memory, 10 MB) + Sharp (WebP, <= 1 MB)                | Validasi isi gambar dan kompresi konsisten di server           |
| Authentication    | Custom JWT (15m) + HttpOnly Refresh Cookie (14d)              | Mengurangi risiko pencurian token jangka panjang di browser    |
| Security Controls | `express-rate-limit`, `cors`, `cookie-parser`, UUID validator | Proteksi brute-force auth, validasi input, dan CORS ketat      |

## 4. Backend Architecture

Backend (`backend/src/`) menerapkan arsitektur berlapis dengan pemisahan sub-modul domain:

- **Entry & App Setup (`src/server.js`, `src/app.js`):** Memuat `.env`, menonaktifkan header `x-powered-by`, mengonfigurasi CORS + `cookie-parser`, memasang 8 grup route `/api/v1/*`, serta menangani error global.
- **Routes (`src/routes/`):** 8 file route (`auth`, `article`, `comment`, `like`, `bookmark`, `user`, `search`, `topics`) yang memetakan endpoint ke middleware dan controller.
- **Middlewares (`src/middlewares/`):**
  - `auth.middleware.js` (`authenticateToken`): verifikasi Bearer access token dan memuat `req.user` (`id`, `username`, `email`).
  - `authRateLimit.middleware.js`: rate limiter in-memory per IP pada `/auth/*`.
  - `validateUuid.middleware.js`: validasi format UUID pada parameter route dan query `topicId`.
  - `ownership.middleware.js`: `requireArticleOwner` dan `requireCommentOwner`.
  - `upload.middleware.js`: Multer memory storage (maks 10 MB, JPEG/PNG/WebP).
- **Controllers (`src/controllers/`):** 8 controller yang membaca parameter HTTP, memanggil service, mengelola cookie auth, dan mengirim response JSON.
- **Services (`src/services/`):** 9 service entrypoint (`article`, `auth`, `bookmark`, `comment`, `like`, `search`, `storage`, `topics`, `user`) sebagai fasad logika bisnis.
- **Domain Modules (`src/modules/`):** Memecah kompleksitas service per domain (`articles/`, `auth/`, `bookmarks/`, `comments/`, `users/`) menjadi file `validation`, `formatter`, `query`, `read.service`, dan `media.service`.
- **Config & Utils (`src/config/`, `src/utils/`):** Singleton `prisma.js`, klien `supabase.js`, serta utilitas bersama `httpError.util.js`, `pagination.util.js`, `token.util.js`, dan `image.util.js`.

## 5. Frontend Architecture

Frontend (`frontend/src/`) menerapkan struktur berbasis fitur dengan pemisahan antara halaman, komponen bersama, dan modul domain:

- **Routing & Guard (`src/App.jsx`):** Mendefinisikan 12 route publik & privat, membungkus aplikasi dengan `AuthProvider`, serta memuat `EditorPage` secara lazy melalui `React.lazy` dan `Suspense`.
- **Session Management (`src/features/auth/AuthContext.jsx`):** Memulihkan sesi saat boot melalui `refreshSession()`, mengekspos `user`, `ready`, `login`, `register`, `logout`, dan `patchUser` (untuk sinkronisasi profil dan foto profil tanpa login ulang).
- **API Client (`src/lib/api.js`):** Menyediakan helper `get`, `post`, `put`, `patch`, `del` dengan `credentials: "include"`, dukungan otomatis JSON dan `FormData`, single-flight refresh, retry 1x saat `401`, dan `ApiError`.
- **Pages (`src/pages/`):** 10 halaman yang menyusun layout dan orkestrasi state (`HomePage`, `ExplorePage`, `SearchPage`, `ArticlePage`, `AuthPage`, `EditorPage`, `MyArticlesPage`, `BookmarksPage`, `UserPage`, `EditProfilePage`).
- **Feature Modules (`src/features/`):** Komponen dan utilitas terfokus per domain (`articles/`, `auth/`, `comments/`, `editor/`, `engagement/`, `explore/`, `profile/`, `search/`).
- **Shared Components (`src/components/`):** Primitif UI (`ui/Icon.jsx`, `ui/Avatar.jsx`), navigasi (`layout/Header.jsx`), skeleton loading (`skeletons/`), serta komponen lintas halaman (`ArticleCard`, `Comments`, `PublishDialog`, `ResultRow`, `SearchBox`) dengan barrel `ui.jsx`, `Actions.jsx`, dan `Skeleton.jsx`.

## 6. Data and Storage Architecture

### Database (Prisma + Supabase PostgreSQL)

- Schema dikelola di `backend/prisma/schema.prisma` (4 migration di `backend/prisma/migrations/`) dan seed QA idempotent di `backend/prisma/seed.js`.
- Terdiri atas 7 tabel utama: `users`, `topics`, `articles`, `comments`, `likes`, `bookmarks`, dan `refresh_tokens`, dengan enum `ArticleStatus` (`DRAFT`, `PUBLISHED`).
- Relasi utama: `User` memiliki banyak `Article`, `Comment`, `Like`, `Bookmark`, dan `RefreshToken` (`ON DELETE CASCADE`); `Topic` memiliki banyak `Article` (`ON DELETE SET NULL`); `Article` memiliki banyak `Comment`, `Like`, dan `Bookmark` (`ON DELETE CASCADE`).
- **Row Level Security (RLS):** RLS diaktifkan pada tabel aplikasi Supabase dan privilege langsung role `anon`/`authenticated` dicabut. Karena koneksi backend Prisma memakai credential database privileged yang dapat melewati RLS, seluruh pemeriksaan autentikasi dan kepemilikan tetap wajib ditegakkan di Express.

### Object Storage (Supabase Storage)

- Menggunakan dua public bucket: `article-images` (`articles/{articleId}/{uuid}.webp`, maks 1600×1200 px) dan `profile-images` (`users/{userId}/{uuid}.webp`, maks 512×512 px).
- Database hanya menyimpan **storage path** (`articles.cover_image_path`, `users.profile_image_path`), bukan URL publik atau data biner.
- URL publik (`coverImageUrl`, `profileImageUrl`) dibentuk di backend oleh `storage.service.js` (`getImagePublicUrl`) melalui formatter domain.
- Karena bucket bersifat publik, file yang URL-nya diketahui dapat diakses publik. `SUPABASE_SECRET_KEY` hanya disimpan dan digunakan di backend.

## 7. Authentication and Authorization Flow

- **Register & Login:** `POST /api/v1/auth/register` dan `POST /api/v1/auth/login` memvalidasi input, memverifikasi password (`bcryptjs`, 12 rounds), menyimpan SHA-256 hash refresh token di `refresh_tokens`, memasang cookie `refreshToken` (`HttpOnly`, `SameSite=Lax`, `Path=/api/v1/auth`, `Secure` di production, 14 hari), dan mengembalikan `accessToken` (15 menit) beserta `user` di JSON.
- **Refresh & Reuse Detection:** `POST /api/v1/auth/refresh` memvalidasi cookie `refreshToken`, mencabut token lama, dan menerbitkan pasangan token baru. Jika token yang sudah dicabut digunakan ulang, backend mencabut seluruh sesi aktif user tersebut.
- **Logout:** `POST /api/v1/auth/logout` mencabut refresh token terkait (aman dipanggil tanpa cookie) dan menghapus cookie.
- **Authentication & Ownership:** Endpoint privat wajib melewati `authenticateToken`. Operasi ubah/hapus artikel dan komentar juga memeriksa kepemilikan melalui `requireArticleOwner` / `requireCommentOwner` (mengembalikan `404` jika bukan milik user agar tidak membocorkan keberadaan resource) serta verifikasi di service layer.
- **Akses Guest:** Pengguna yang belum login dapat membaca seluruh artikel `PUBLISHED`, mencari, menjelajah topik, melihat profil publik, serta melihat jumlah like dan komentar, tetapi tidak dapat memberikan like, menyimpan/menghapus bookmark, atau mengirim komentar (ditegakkan di UI frontend dan dilindungi `authenticateToken` di backend).

## 8. Request Flow and Error Handling

1. **Browser** mengirim request melalui `frontend/src/lib/api.js` (dengan `Authorization: Bearer` jika login dan `credentials: "include"`).
2. **Vite Proxy (dev)** meneruskan `/api/*` ke Express `:8000`.
3. **Express Global Middleware (`app.js`)** memproses CORS (`CLIENT_URL`), `cookieParser()`, dan `express.json()` (untuk route non-auth; route auth memakai parser sendiri setelah rate limiter).
4. **Route Middlewares** menjalankan rate limiting (auth), autentikasi JWT, validasi UUID, ownership check, atau Multer upload.
5. **Controller & Service/Modules** memvalidasi aturan bisnis, mengeksekusi query Prisma atau operasi Sharp + Supabase Storage, dan memformat response.
6. **Response & Error Handler:**
   - Sukses: `{ "success": true, "message"?: "...", "data": ..., "pagination"?: ... }`.
   - Error diteruskan ke global error handler di `app.js` dan dikembalikan sebagai `{ "success": false, "message": "..." }` dengan status code aktual `400`, `401`, `403`, `404`, `409`, `429`, atau `500` (tanpa mengekspos stack trace/detail internal untuk status `>= 500`).

## 9. Development Configuration vs Target Production Deployment

### Konfigurasi Development Aktual

| Komponen            | Konfigurasi Aktual                                                                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend Dev Server | `http://localhost:5173` (`frontend/vite.config.js`), `VITE_API_BASE_URL` kosong agar melewati proxy `/api`                                                                                                            |
| Backend API Server  | `http://localhost:8000` (`PORT=8000` di `backend/.env`; fallback `5000` di `src/server.js`), prefix `/api/v1`                                                                                                         |
| CORS & Cookie       | `CLIENT_URL=http://localhost:5173`, `credentials: true`, cookie `refreshToken` `SameSite=Lax`, `Secure=false` saat `NODE_ENV=development`                                                                             |
| Database Env        | `DATABASE_URL` (runtime/pooler) dan `DIRECT_URL` (migration/CLI via `prisma.config.ts`)                                                                                                                               |
| Auth & Storage Env  | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET`, `SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET` |

### Target Production Deployment (Belum Diimplementasikan / Belum Divalidasi)

Target arsitektur deployment production yang ditetapkan memisahkan frontend dan backend menjadi dua layanan terpisah di Render dengan persistence di Supabase:

1. **Render Static Site** — menyajikan hasil build frontend React + Vite (`frontend/dist`) melalui HTTPS.
2. **Render Web Service** — menjalankan backend Express REST API (`/api/v1`) melalui HTTPS.
3. **Supabase PostgreSQL & Supabase Storage** — menyediakan database relasional dan object storage (`article-images` serta `profile-images`).

Pada arsitektur ini, browser memuat SPA dari Render Static Site dan berkomunikasi ke backend Render Web Service melalui endpoint API HTTPS (`VITE_API_BASE_URL` + `/api/v1`) dengan `credentials: "include"`.

#### Risiko Refresh Cookie Lintas-Site dan Catatan Production

Implementasi cookie refresh token saat ini (`backend/src/controllers/auth.controller.js`) menggunakan `HttpOnly`, `SameSite=Lax`, `Secure` saat `NODE_ENV=production`, `Path=/api/v1/auth`, dan `Max-Age` 14 hari.

Apabila frontend (Render Static Site) dan backend (Render Web Service) berjalan pada domain Render terpisah (misalnya dua subdomain `*.onrender.com`), browser modern dapat memperlakukannya sebagai **cross-site** sehingga pengiriman cookie `refreshToken` berpotensi terblokir akibat kebijakan `SameSite` dan pembatasan third-party cookie browser.

Opsi penanganan yang perlu dievaluasi sebelum deployment production:

- **Opsi A (Custom Domain Satu Site):** Menggunakan custom domain sehingga frontend dan backend berada dalam satu site (misalnya `app.domain.com` dan `api.domain.com`), lalu menguji ulang pengiriman cookie di browser target.
- **Opsi B (`SameSite=None; Secure`):** Mengubah konfigurasi cookie menjadi `SameSite=None; Secure` jika tetap memerlukan cross-site cookie, disertai konfigurasi CORS `credentials: true` yang ketat dan perlindungan CSRF yang sesuai. Perlu dicatat bahwa `SameSite=None` tidak menjamin seluruh masalah selesai karena sebagian browser juga menerapkan pembatasan third-party cookie.

> **Status aktual:** Konfigurasi deployment production **belum selesai dan belum tervalidasi**. Selain pengujian penuh alur **login, refresh token, logout, dan session persistence** di lingkungan HTTPS production, Express `trust proxy` juga belum dikonfigurasi untuk reverse proxy production dan `express-rate-limit` masih menggunakan in-memory store per proses.
