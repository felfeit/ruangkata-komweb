# 02: Requirements

## 1. Functional Requirements

### Account and Session

- **FR-01:** Pengguna dapat mendaftar menggunakan nama, username, email, dan password (`POST /api/v1/auth/register`).
- **FR-02:** Pengguna dapat login menggunakan email atau username beserta password (`POST /api/v1/auth/login`).
- **FR-03:** Pengguna dapat logout; refresh token yang aktif dicabut di database dan cookie `refreshToken` dihapus dari browser (`POST /api/v1/auth/logout`).
- **FR-04:** Sistem dapat menerbitkan access token baru menggunakan refresh token yang valid melalui cookie `HttpOnly` (`POST /api/v1/auth/refresh`).
- **FR-05:** Sistem menolak refresh token yang tidak ada, expired, revoked, atau tidak valid dengan `401 Unauthorized`.
- **FR-06:** Sistem mendeteksi penggunaan ulang refresh token yang sudah dirotasi (reuse detection) dan mencabut seluruh sesi aktif pengguna tersebut.

### User Profiles and Profile Image

- **FR-07:** Guest dan pengguna terautentikasi dapat melihat profil publik penulis (`GET /api/v1/users/:username`) serta daftar artikel `PUBLISHED` miliknya (`GET /api/v1/users/:username/articles`).
- **FR-08:** Pengguna terautentikasi dapat melihat profil akun sendiri termasuk email (`GET /api/v1/users/me`) dan memperbarui `name`, `username`, serta `bio` (`PATCH /api/v1/users/me`).
- **FR-09:** Pengguna terautentikasi dapat mengunggah, mengganti, dan menghapus foto profil miliknya sendiri (`POST`/`DELETE /api/v1/users/me/profile-image`).

### Articles and Cover Image

- **FR-10:** Guest dan pengguna terautentikasi dapat melihat daftar artikel berstatus `PUBLISHED` dengan pagination (`GET /api/v1/articles`) dan membaca detail artikel melalui slug atau UUID (`GET /api/v1/articles/:articleId`).
- **FR-11:** Pengguna terautentikasi dapat membuat artikel dengan judul, subtitle opsional, konten Markdown, topik opsional (`topicId`), dan status `DRAFT` atau `PUBLISHED` (`POST /api/v1/articles`).
- **FR-12:** Penulis dapat melihat daftar seluruh artikel miliknya (`DRAFT` dan `PUBLISHED`) melalui `GET /api/v1/articles/my`.
- **FR-13:** Penulis dapat menyunting, mengubah status antara `DRAFT` dan `PUBLISHED`, serta menghapus artikel miliknya sendiri (`PUT`/`DELETE /api/v1/articles/:articleId`).
- **FR-14:** Penulis dapat mengunggah, mengganti, dan menghapus cover image pada artikel miliknya sendiri (`POST`/`DELETE /api/v1/articles/:articleId/cover-image`).

### Discovery, Topics, Search, and Recommended Authors

- **FR-15:** Sistem menyediakan artikel unggulan (`GET /api/v1/articles/featured`), artikel populer (`GET /api/v1/articles?sort=popular`), dan artikel trending 7 hari terakhir (`GET /api/v1/articles/trending`).
- **FR-16:** Guest dan pengguna terautentikasi dapat melihat daftar topik beserta jumlah artikel `PUBLISHED` (`GET /api/v1/topics`) serta memfilter daftar artikel berdasarkan `topicId` (`GET /api/v1/articles?topicId=...`).
- **FR-17:** Guest dan pengguna terautentikasi dapat melakukan pencarian terpadu terhadap artikel `PUBLISHED`, penulis, dan topik (`GET /api/v1/search?q=...`), baik melalui live search dropdown di header maupun halaman hasil pencarian `/cari`.
- **FR-18:** Guest dan pengguna terautentikasi dapat melihat daftar rekomendasi penulis hingga 5 penulis aktif (`GET /api/v1/users/recommended`).

### Interactions

- **FR-19:** Guest dan pengguna terautentikasi dapat membaca daftar komentar pada artikel `PUBLISHED` (`GET /api/v1/comments/articles/:articleId`).
- **FR-20:** Pengguna terautentikasi dapat menambahkan komentar (`POST /api/v1/comments/articles/:articleId`), mengedit komentar miliknya dalam batas waktu 15 menit sejak dibuat (`PUT /api/v1/comments/:commentId`), dan menghapus komentar miliknya kapan saja (`DELETE /api/v1/comments/:commentId`).
- **FR-21:** Pengguna terautentikasi dapat memberikan atau membatalkan like pada artikel `PUBLISHED` (`POST`/`DELETE /api/v1/likes/articles/:articleId`) serta memeriksa status like miliknya (`GET /api/v1/likes/articles/:articleId/me`). Jumlah like dapat dilihat publik (`GET /api/v1/likes/articles/:articleId`).
- **FR-22:** Pengguna terautentikasi dapat menyimpan atau menghapus bookmark pada artikel `PUBLISHED` (`POST`/`DELETE /api/v1/bookmarks/articles/:articleId`), memeriksa status bookmark (`GET /api/v1/bookmarks/articles/:articleId`), dan melihat daftar bookmark miliknya dengan pagination (`GET /api/v1/bookmarks/my`).

## 2. Access Rules and Business Rules

### Hak Akses Guest vs Pengguna Terautentikasi

| Aktivitas                                                                   | Guest | Pengguna Terautentikasi  |
| --------------------------------------------------------------------------- | ----- | ------------------------ |
| Membaca artikel `PUBLISHED` (daftar, detail, featured, populer, trending)   | Ya    | Ya                       |
| Melihat jumlah like dan jumlah/daftar komentar artikel publik               | Ya    | Ya                       |
| Menjelajah topik, pencarian terpadu, profil publik, dan rekomendasi penulis | Ya    | Ya                       |
| Memberikan/membatalkan Like                                                 | Tidak | Ya                       |
| Menyimpan/menghapus Bookmark & melihat daftar Disimpan                      | Tidak | Ya                       |
| Mengirim, mengedit (<= 15 menit), dan menghapus komentar sendiri            | Tidak | Ya (hanya milik sendiri) |
| Membuat, mengedit, menerbitkan, menghapus artikel & cover image             | Tidak | Ya (hanya milik sendiri) |
| Mengedit profil sendiri & foto profil                                       | Tidak | Ya (hanya milik sendiri) |

### Business Rules

- Email dan username harus unik; username dinormalisasi menjadi huruf kecil, panjang 3–30 karakter (`a-z`, `0-9`, `_`), dan username `me` dicadangkan (reserved).
- Password minimal 8 karakter dan maksimal 72 byte (batas bcrypt).
- Judul artikel wajib diisi (maks 255 karakter); subtitle opsional (maks 200 karakter); konten Markdown wajib diisi.
- Slug dibuat otomatis dari judul dengan suffix numerik jika terjadi duplikasi dan tidak berubah saat artikel diperbarui.
- Artikel hanya memiliki dua status: `DRAFT` atau `PUBLISHED`. Guest tidak pernah dapat mengakses artikel `DRAFT`.
- Penulis dapat menghapus artikel miliknya (baik `DRAFT` maupun `PUBLISHED`); cover image dihapus dari Storage sebelum record artikel dihapus dari database.
- Komentar maksimal 5000 karakter; batas edit 15 menit dihitung dari `createdAt` (bukan `updatedAt`); penghapusan tidak dibatasi waktu.
- Like dan bookmark bersifat unik per pasangan `(userId, articleId)`; duplikasi mengembalikan `409 Conflict`, sedangkan operasi hapus bersifat idempotent.
- Penghapusan user menghapus artikel, komentar, like, bookmark, dan refresh token miliknya (`ON DELETE CASCADE`).
- Penghapusan topik tidak menghapus artikel; kolom `topic_id` artikel menjadi `NULL` (`ON DELETE SET NULL`).
- Seluruh daftar terpaginasi menggunakan default `page = 1`, `limit = 10`, maksimal `limit = 50`, serta validasi safe integer.

## 3. Non-Functional Requirements

### Security

- **NFR-01:** Password disimpan sebagai hash `bcryptjs` (12 rounds), tidak pernah plaintext.
- **NFR-02:** Access token JWT berlaku 15 menit dan dikirim lewat `Authorization: Bearer <token>`; disimpan di memory frontend (bukan `localStorage`).
- **NFR-03:** Refresh token berlaku 14 hari, disimpan di cookie `HttpOnly` (`SameSite=Lax`, `Path=/api/v1/auth`, `Secure` di production), dan disimpan di database sebagai SHA-256 hash.
- **NFR-04:** Endpoint privat dilindungi `authenticateToken`; operasi mutasi artikel/komentar dilindungi ownership middleware (`requireArticleOwner`, `requireCommentOwner`) serta pemeriksaan di service layer.
- **NFR-05:** CORS hanya mengizinkan origin `CLIENT_URL` dengan `credentials: true`; `x-powered-by` dinonaktifkan.
- **NFR-06:** Endpoint `/api/v1/auth/*` dilindungi rate limiter independen per IP (`express-rate-limit`).
- **NFR-07:** Parameter route UUID dan query `topicId` divalidasi sebelum query database (`validateUuid.middleware.js`).
- **NFR-08:** Upload gambar dibatasi maksimal 10 MB (JPEG/PNG/WebP), divalidasi isi & dikonversi menjadi WebP <= 1 MB menggunakan Sharp, serta divalidasi anti path-traversal.
- **NFR-09:** Konten Markdown di halaman baca disanitasi menggunakan `DOMPurify` sebelum dirender ke DOM.
- **NFR-10:** Secret, credential, dan file `.env` tidak pernah masuk ke repository atau diekspos ke frontend.

### Performance

- **NFR-11:** Daftar artikel, komentar, dan bookmark mendukung pagination (maks 50 item/halaman).
- **NFR-12:** Gambar cover (maks 1600×1200 px) dan foto profil (maks 512×512 px) dikompresi ke WebP <= 1 MB di backend.
- **NFR-13:** Bundle `@mdxeditor/editor` di-lazy-load melalui `React.lazy` dan `Suspense` agar halaman publik tetap ringan.
- **NFR-14:** Live search menerapkan debounce 400 ms dan `AbortController` untuk mencegah request berlebihan.

### Reliability

- **NFR-15:** Error API menggunakan format JSON standar `{ "success": false, "message": "..." }` tanpa mengekspos stack trace untuk status `>= 500`.
- **NFR-16:** Refresh token memakai mekanisme rotation & reuse detection; frontend memakai single-flight refresh dengan retry maksimal 1x.
- **NFR-17:** Kegagalan update database setelah upload gambar baru memicu cleanup file baru di Supabase Storage; kegagalan hapus cover saat hapus artikel membatalkan penghapusan record artikel.
- **NFR-18:** Form dan interaksi mutasi frontend mencegah double submission dengan lock `useRef` dan state `disabled`.

### Maintainability

- **NFR-19:** Frontend dan backend dipisahkan jelas dengan modularisasi berbasis domain (`backend/src/modules/`, `frontend/src/features/`).
- **NFR-20:** Backend memiliki automated test suite (`node --test tests/*.test.js`, 70 test cases) dan dokumentasi teknis di `docs/`.

### Usability

- **NFR-21:** Antarmuka responsif untuk desktop, tablet, dan mobile (breakpoint `1100px`, `900px`, `560px`) dengan dukungan `prefers-reduced-motion`.
- **NFR-22:** Antarmuka konsisten berbahasa Indonesia, dilengkapi validasi form, skeleton loading, fallback avatar inisial, dan conditional cover image tanpa kotak kosong.

> **Catatan verifikasi NFR:** Aspek keamanan backend (rate limit, UUID, ownership delete, validasi gambar Sharp, profil & username, pagination, ranking) telah diverifikasi melalui 70 automated tests dan pengujian HTTP live; sedangkan aspek usability, responsivitas, dan proteksi double submission frontend diverifikasi melalui inspeksi kode, `vite build`, dan pengujian manual (belum ada automated test suite frontend).

## 4. Feature Priority and Implementation Status

| Area / Fitur                                                                           | Prioritas | Status                    | Catatan                                                                                                                                         |
| -------------------------------------------------------------------------------------- | --------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Registrasi, Login, Logout, Refresh Rotation & Reuse Detection                          | High      | **Implemented**           | Backend + Frontend terintegrasi                                                                                                                 |
| Profil Publik, Edit Profil, & Upload/Hapus Foto Profil                                 | High      | **Implemented**           | Termasuk normalisasi username & sinkronisasi `AuthContext`                                                                                      |
| Article CRUD, Publikasi, & Upload/Hapus Cover Image                                    | High      | **Implemented**           | Mendukung `DRAFT` & `PUBLISHED`, Sharp WebP                                                                                                     |
| Topics API & Filter Topik di Halaman Jelajah (`/jelajah`)                              | High      | **Implemented**           | `GET /topics` + `GET /articles?topicId=...`                                                                                                     |
| Unified Search & Live Search Dropdown                                                  | High      | **Implemented**           | `GET /search?q=...` + debounce 400 ms + `/cari`                                                                                                 |
| Rekomendasi Penulis (`/jelajah`)                                                       | Medium    | **Implemented**           | `GET /users/recommended` (maks 5 penulis)                                                                                                       |
| Komentar (Tambah, Baca, Edit <= 15m, Hapus)                                            | High      | **Implemented**           | Guest hanya dapat membaca                                                                                                                       |
| Like & Bookmark (Authenticated) + Read-only Guest                                      | High      | **Implemented**           | Termasuk label `Menyimpan...`/`Menghapus...`                                                                                                    |
| Pemilihan Topik (`topicId`) pada Editor & Modal Publikasi                              | Medium    | **Partially Implemented** | Backend mendukung `topicId` UUID penuh; UI `EditorPage`/`PublishDialog` masih mengirim tag string `topics` & `categoryId: null`                 |
| Tab Populer, Trending, & Topik Sidebar di Beranda (`HomePage`)                         | Medium    | **Partially Implemented** | Endpoint backend (`sort=popular`, `/trending`, `/topics`) sudah aktif; `HomePage.jsx` masih menyortir client-side & memakai daftar topik statis |
| Automated Testing                                                                      | Medium    | **Partially Implemented** | Backend memiliki 70 automated tests; frontend belum memiliki automated test suite                                                               |
| Fitur Follow / Following                                                               | -         | **Out of Scope**          | Tidak diimplementasikan di frontend, backend, maupun schema                                                                                     |
| Sistem Notifikasi                                                                      | -         | **Out of Scope**          | Tidak tersedia                                                                                                                                  |
| Newsletter, Paid Subscription / Paywall, Rekomendasi AI, Mobile Native, Moderasi Admin | -         | **Out of Scope**          | Di luar ruang lingkup proyek                                                                                                                    |

## 5. Finalized Product Decisions

Keputusan produk yang telah disepakati dan diterapkan pada codebase:

1. **Profil penulis publik** termasuk dalam ruang lingkup dan dapat dilihat oleh guest maupun pengguna login.
2. **Edit komentar** diizinkan hanya oleh pemilik komentar dalam batas waktu 15 menit sejak `createdAt`; penghapusan tidak dibatasi waktu.
3. **Penghapusan artikel terbit** diizinkan langsung oleh pemilik artikel (cover image dihapus lebih dulu dari Storage sebelum record database dihapus).
4. **Slug artikel** dibuat otomatis dari judul dengan suffix numerik unik jika duplikat, dan tidak berubah saat artikel diedit.
5. **Upload/hapus cover image** dibatasi hanya untuk pemilik artikel melalui middleware `authenticateToken` dan `requireArticleOwner`.
6. **Daftar topik dan jumlah interaksi** (jumlah like & jumlah/daftar komentar) dapat diakses publik oleh guest, sementara aksi mutasi interaksi tetap khusus pengguna terautentikasi.
7. **Follow/Following** dan **sistem notifikasi** berada di luar ruang lingkup proyek saat ini.
