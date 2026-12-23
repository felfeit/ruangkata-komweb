# 05: Backend Guide

## 1. Tech Stack and Responsibilities

Backend menggunakan:

- Node.js (CommonJS)
- Express.js 5 (`express`, `cors`, `cookie-parser`, `express-rate-limit`)
- Prisma ORM 6.19.3
- PostgreSQL (Supabase)
- JSON Web Token (`jsonwebtoken`)
- `bcryptjs` untuk password hashing
- Supabase JavaScript Client (`@supabase/supabase-js`)
- Supabase Storage untuk penyimpanan gambar (`article-images` dan `profile-images`)
- `multer` untuk menerima file upload (memory storage)
- `sharp` untuk validasi, resize, dan konversi gambar ke WebP

Backend bertanggung jawab atas:

- Menyediakan REST API.
- Memvalidasi request dan input pengguna.
- Menangani authentication dan authorization.
- Menjalankan business logic aplikasi.
- Mengakses database melalui Prisma ORM.
- Mengunggah dan menghapus file melalui Supabase Storage.
- Memproses gambar sebelum disimpan.
- Menangani error dan menghasilkan response yang konsisten.
- Memastikan ownership terhadap resource pengguna.

Frontend hanya berkomunikasi dengan Express REST API. Akses database dan Supabase Storage dilakukan melalui backend.

## 2. Backend Project Structure

```text
backend/
├── prisma/
│   ├── migrations/
│   ├── schema.prisma
│   └── seed.js
├── src/
│   ├── config/
│   │   ├── prisma.js
│   │   └── supabase.js
│   ├── controllers/
│   │   ├── article.controller.js
│   │   ├── auth.controller.js
│   │   ├── bookmark.controller.js
│   │   ├── comment.controller.js
│   │   ├── like.controller.js
│   │   ├── search.controller.js
│   │   ├── topics.controller.js
│   │   └── user.controller.js
│   ├── middlewares/
│   │   ├── auth.middleware.js
│   │   ├── authRateLimit.middleware.js
│   │   ├── csrfOrigin.middleware.js
│   │   ├── ownership.middleware.js
│   │   ├── upload.middleware.js
│   │   └── validateUuid.middleware.js
│   ├── modules/
│   │   ├── articles/
│   │   │   ├── article.formatter.js
│   │   │   ├── article.media.service.js
│   │   │   ├── article.query.js
│   │   │   ├── article.read.service.js
│   │   │   └── article.validation.js
│   │   ├── auth/
│   │   │   ├── auth.formatter.js
│   │   │   └── auth.validation.js
│   │   ├── bookmarks/
│   │   │   └── bookmark.formatter.js
│   │   ├── comments/
│   │   │   └── comment.validation.js
│   │   └── users/
│   │       ├── user.formatter.js
│   │       ├── user.media.service.js
│   │       └── user.validation.js
│   ├── routes/
│   │   ├── article.routes.js
│   │   ├── auth.routes.js
│   │   ├── bookmark.routes.js
│   │   ├── comment.routes.js
│   │   ├── like.routes.js
│   │   ├── search.routes.js
│   │   ├── topics.routes.js
│   │   └── user.routes.js
│   ├── services/
│   │   ├── article.service.js
│   │   ├── auth.service.js
│   │   ├── bookmark.service.js
│   │   ├── comment.service.js
│   │   ├── like.service.js
│   │   ├── search.service.js
│   │   ├── storage.service.js
│   │   ├── topics.service.js
│   │   └── user.service.js
│   ├── utils/
│   │   ├── httpError.util.js
│   │   ├── image.util.js
│   │   ├── pagination.util.js
│   │   └── token.util.js
│   ├── app.js
│   └── server.js
├── tests/
│   ├── article.delete.test.js
│   ├── article.ranking.test.js
│   ├── auth.profile-image.test.js
│   ├── auth.rate-limit.test.js
│   ├── bookmark.pagination.test.js
│   ├── image.validation.test.js
│   ├── production.readiness.test.js
│   ├── recommended-authors.test.js
│   ├── topics.api.test.js
│   ├── user.profile.test.js
│   └── uuid.validation.test.js
├── .env
├── .env.example
├── package.json
└── prisma.config.ts
```

### Peran Modul Domain (`src/modules/`) dan Helper Bersama (`src/utils/`)

| File                                                                             | Peran                                                                                                                                                                   |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modules/articles/article.formatter.js`                                          | Proyeksi select Prisma (`ARTICLE_*_SELECT`) dan `formatPublishedArticle()` untuk membentuk `coverImageUrl`, `likeCount`, `commentCount`, serta `author.profileImageUrl` |
| `modules/articles/article.validation.js`                                         | `slugify`, `validateCreateArticleInput`, `validateUpdateArticleInput`, dan `validateSearchQuery`                                                                        |
| `modules/articles/article.query.js`                                              | `generateUniqueSlug` dan query SQL mentah `getRankedPublishedArticles` untuk ranking `popular` dan `trending` 7 hari                                                    |
| `modules/articles/article.read.service.js`                                       | Query baca artikel publik, artikel per username, detail artikel, artikel saya, featured, dan trending                                                                   |
| `modules/articles/article.media.service.js`                                      | Upload, penggantian, dan penghapusan cover image artikel (`updateCoverImage`, `deleteCoverImage`)                                                                       |
| `modules/auth/auth.validation.js` & `auth.formatter.js`                          | Validasi input register/login dan formatting payload user aman (`formatUser`)                                                                                           |
| `modules/bookmarks/bookmark.formatter.js`                                        | Formatting artikel di dalam daftar bookmark (`coverImageUrl`, `likeCount`, `commentCount`)                                                                              |
| `modules/comments/comment.validation.js`                                         | Validasi isi komentar (`validateCommentContent`)                                                                                                                        |
| `modules/users/user.validation.js`, `user.formatter.js`, `user.media.service.js` | Validasi update profil, proyeksi & formatter profil publik/privat, serta upload/hapus foto profil                                                                       |
| `utils/httpError.util.js`                                                        | Helper bersama `createError(message, statusCode)` agar seluruh service konsisten melempar HTTP error                                                                    |
| `utils/pagination.util.js`                                                       | Helper bersama `parsePaginationInteger`, `parsePagination`, `escapeLikePattern`, dan `buildPaginationMeta`                                                              |

## 3. Layer Responsibilities and Request Flow

Backend menggunakan pemisahan tanggung jawab agar kode modular, mudah diuji, dan tidak menumpuk dalam satu file besar:

- **Routes (`src/routes/`):** Memetakan HTTP method dan URL ke middleware serta controller.
- **Middlewares (`src/middlewares/`):** Menangani authentication JWT (`auth.middleware.js`), auth rate limiting (`authRateLimit.middleware.js`), validasi CSRF Origin (`csrfOrigin.middleware.js`), ownership check (`ownership.middleware.js`), validasi UUID (`validateUuid.middleware.js`), dan penerimaan file upload (`upload.middleware.js`).
- **Controllers (`src/controllers/`):** Membaca request (`params`, `query`, `body`, `file`, `cookies`, `user`), memanggil service, dan membentuk HTTP response JSON.
- **Services (`src/services/`):** Entrypoint orkestrasi business logic per resource yang dipakai controller dan unit test.
- **Modules (`src/modules/`):** Sub-modul domain (`validation`, `formatter`, `query`, `read.service`, `media.service`) untuk memecah tanggung jawab service agar setiap file tetap fokus dan ringkas.
- **Config (`src/config/`):** Menginisialisasi Prisma Client (`prisma.js`) dan Supabase Client (`supabase.js`).
- **Utils (`src/utils/`):** Menyediakan helper lintas domain (`httpError.util.js`, `pagination.util.js`, `token.util.js`, `image.util.js`).

### Alur Request HTTP

```text
HTTP Request
  → app.js (disable x-powered-by, CORS with credentials, cookie-parser, JSON parser)
  → Route (src/routes/*.routes.js)
  → Middlewares (rate limit / authenticateToken / validateUuid / require*Owner / upload)
  → Controller (src/controllers/*.controller.js)
  → Service & Domain Modules (src/services/* + src/modules/* + src/utils/*)
  → Prisma (PostgreSQL) dan/atau Supabase Storage
  → JSON Response (atau diteruskan ke Global Error Handler di app.js)
```

Hindari menempatkan business logic langsung di route atau controller.

## 4. Authentication

Authentication menggunakan custom JWT authentication dengan access token dan refresh token.

Auth endpoints:

| Method | Endpoint                | Fungsi                            |
| ------ | ----------------------- | --------------------------------- |
| POST   | `/api/v1/auth/register` | Registrasi pengguna               |
| POST   | `/api/v1/auth/login`    | Login pengguna                    |
| POST   | `/api/v1/auth/refresh`  | Memperbarui token                 |
| POST   | `/api/v1/auth/logout`   | Logout dan mencabut refresh token |

### Authentication Rate Limiting

Setiap endpoint authentication memiliki rate limiter terpisah berdasarkan IP client. Semua request dihitung, termasuk request yang gagal. Batas yang berlaku:

| Endpoint                     | Batas                   |
| ---------------------------- | ----------------------- |
| `POST /api/v1/auth/login`    | 10 request per 15 menit |
| `POST /api/v1/auth/register` | 5 request per 1 jam     |
| `POST /api/v1/auth/refresh`  | 60 request per 1 menit  |
| `POST /api/v1/auth/logout`   | 30 request per 1 menit  |

Request yang melewati batas mengembalikan `429 Too Many Requests` dengan format error API standar. Standard rate-limit headers disertakan, termasuk `Retry-After` saat batas terlampaui; legacy `X-RateLimit-*` headers tidak digunakan.

Rate limiter menggunakan in-memory store per proses. Pada deployment multi-instance, setiap instance memiliki hitungan terpisah dan shared store diperlukan untuk batas lintas instance. Pada `NODE_ENV=production`, `app.js` mengaktifkan `app.set("trust proxy", 1)` (1 hop reverse proxy Render) agar `req.ip` membaca IP client aktual; pada development/test, `trust proxy` tidak diaktifkan.

### Health Check Endpoint

`GET /health` (di luar prefix `/api/v1`) tersedia tanpa authentication dan tanpa query database untuk monitoring liveness Render Web Service, mengembalikan HTTP `200` dengan `{ "success": true, "data": { "status": "ok" } }` tanpa membocorkan environment atau secret.

### Token Configuration

- Access token berlaku selama 15 menit.
- Refresh token berlaku selama 14 hari.
- Access token dikirim melalui response JSON.
- Access token digunakan melalui Authorization header.
- Refresh token disimpan dalam cookie HttpOnly.
- Refresh token disimpan dalam database sebagai SHA-256 hash, bukan plaintext.

Cookie refresh token (`refreshToken`) menggunakan konfigurasi berikut di `auth.controller.js` (bersifat **host-only**, tanpa atribut `Domain`):

- **Development / Test:** `HttpOnly: true`, `SameSite: Lax`, `Secure: false`, `Path: /api/v1/auth`, `Max-Age: 14 hari`.
- **Production (`NODE_ENV=production`):** `HttpOnly: true`, `SameSite: None`, `Secure: true`, `Path: /api/v1/auth`, `Max-Age: 14 hari`.
- `clearRefreshCookie` menggunakan kombinasi flag yang identik agar browser menghapus cookie secara konsisten.

### CSRF Origin Validation (`csrfOrigin.middleware.js`)

Untuk melindungi endpoint auth berbasis cookie (`POST /api/v1/auth/refresh` dan `POST /api/v1/auth/logout`) saat `SameSite=None` aktif di production, middleware `verifyTrustedOrigin` memvalidasi origin dari header `Origin` (atau fallback `Referer`) secara ketat terhadap `CLIENT_URL`:

- Pada `NODE_ENV=production`, request tanpa `Origin`/`Referer`, dengan origin tidak cocok, atau ketika `CLIENT_URL` kosong ditolak dengan `403 Forbidden` (`Invalid request origin`).
- Pada development/test, origin yang tidak cocok tetap ditolak `403`, sedangkan request non-browser tanpa `Origin`/`Referer` (Postman/curl/unit test) diizinkan.

### Refresh Token Rotation

Refresh token menggunakan mekanisme rotation.

Setiap refresh yang berhasil:

1. Memvalidasi refresh token dari cookie.
2. Memeriksa token terhadap data yang tersimpan di database.
3. Mencabut refresh token sebelumnya.
4. Menerbitkan refresh token baru.
5. Memperbarui cookie refresh token.
6. Mengembalikan access token baru.

Jika refresh token yang sudah pernah digunakan dipakai kembali, backend melakukan reuse detection dan mencabut sesi aktif milik pengguna tersebut.

Refresh token tidak boleh digunakan sebagai Bearer token pada Authorization header.

## 5. Authentication Middleware

Middleware `authenticateToken` bertanggung jawab untuk:

1. Membaca access token dari `Authorization: Bearer <access_token>`.
2. Memverifikasi signature dan masa berlaku JWT.
3. Memastikan token merupakan access token.
4. Memastikan user yang menjadi subject token masih tersedia di database.
5. Memasang informasi user ke `req.user`.
6. Meneruskan request ke middleware atau controller berikutnya.

Informasi user yang tersedia pada `req.user`:

- `id`
- `username`
- `email`

Endpoint privat harus menggunakan middleware authentication.

Jangan mempercayai `userId` dari request body untuk menentukan pemilik resource. Identitas user harus berasal dari `req.user.id`.

## 6. Authorization and Ownership

Backend menggunakan ownership middleware untuk memastikan pengguna hanya dapat mengubah atau menghapus resource miliknya sendiri.

Middleware yang tersedia:

- `requireArticleOwner`
- `requireCommentOwner`

Keduanya memeriksa resource berdasarkan ID dan user ID yang sedang terautentikasi.

Jika resource tidak ditemukan atau bukan milik pengguna, middleware mengembalikan `404 Not Found`.

Pendekatan ini menghindari pengungkapan apakah resource milik pengguna lain benar-benar tersedia.

Ownership check juga diterapkan pada operasi tertentu di service layer sebagai perlindungan tambahan.

## 7. Article Module

Article service menangani operasi:

- Create Article.
- Get Published Articles.
- Get Featured Article.
- Get Popular Articles.
- Get Trending Articles.
- Get Published Article Detail.
- Get My Articles.
- Update Article.
- Delete Article.
- Upload Article Cover Image.
- Delete Article Cover Image.

### Article Business Rules

#### Create Article

- Artikel baru hanya dapat dibuat oleh pengguna terautentikasi.
- `userId` artikel berasal dari access token.
- Title wajib diisi dan maksimal 255 karakter.
- Subtitle bersifat opsional dan maksimal 200 karakter.
- Subtitle kosong atau hanya berisi spasi disimpan sebagai `null`.
- Content Markdown wajib diisi.
- Status artikel harus `DRAFT` atau `PUBLISHED`.
- `topicId` bersifat opsional dan dapat bernilai `null`.
- Jika `topicId` diberikan, topic harus tersedia di database.
- Slug dibuat secara unik oleh backend.
- `publishedAt` diisi ketika artikel dibuat dengan status `PUBLISHED`.

#### Read Articles

- Artikel publik hanya menampilkan artikel berstatus `PUBLISHED`.
- Artikel draft tidak ditampilkan pada endpoint publik.
- Pengguna dapat melihat artikel miliknya melalui endpoint `/articles/my`.
- Endpoint `/articles/my` dapat menampilkan artikel draft dan published.
- Daftar artikel menggunakan pagination dengan default page 1 dan limit 10.
- Page dan limit harus berupa positive safe integer, limit maksimal 50, dan offset hasil perhitungan harus safe integer.
- Pencarian artikel saat ini menggunakan judul dan tidak membedakan huruf besar dan kecil.
- Karakter `%`, `_`, dan `\` pada pencarian diperlakukan sebagai karakter literal.
- Parameter pencarian maksimal 100 karakter.
- Daftar artikel publik mendukung sorting `latest` dan `popular`.
- Sorting `latest` menggunakan `publishedAt` terbaru, kemudian `createdAt` terbaru.
- Sorting `popular` menggunakan total likes, comments, dan bookmarks sepanjang waktu.
- Ranking `popular` dan `trending` mengurutkan skor descending, `publishedAt` descending, `createdAt` descending, lalu `id` ascending.
- Featured article dipilih berdasarkan artikel published terbaru.
- Trending articles dihitung berdasarkan total likes, comments, dan bookmarks dalam tujuh hari terakhir.

#### Update Article

- Hanya pemilik artikel yang dapat memperbarui artikel.
- Field yang tidak dikirim tidak akan diubah.
- Subtitle dapat dihapus dengan mengirim `null` atau string kosong.
- `topicId` dapat dihapus dengan mengirim `null`.
- Jika `topicId` diberikan, topic harus tersedia di database.
- Status harus `DRAFT` atau `PUBLISHED`.
- Slug yang sudah dibuat tidak berubah ketika artikel diperbarui.
- `publishedAt` diperbarui ketika status publikasi berubah.

#### Delete Article

- Hanya pemilik artikel yang dapat menghapus artikel.
- Cover image artikel dihapus terlebih dahulu dari Supabase Storage jika tersedia.
- Jika penghapusan cover image dari Storage gagal, proses penghapusan artikel dihentikan dan artikel tetap tersimpan di database.
- Setelah cover image berhasil dihapus, artikel dihapus dari database.
- Penghapusan artikel juga menghapus komentar, like, dan bookmark terkait melalui cascade database.

## 8. Topic Management

Aplikasi menggunakan entitas `Topic` untuk mengelompokkan artikel berdasarkan topik pembahasan.

Topic disimpan dalam tabel `topics` dan memiliki:

- `id`
- `name`
- `slug`
- `createdAt`

### Article and Topic Relationship

- Satu topic dapat memiliki banyak artikel.
- Satu artikel dapat memiliki satu topic atau tidak memiliki topic.
- Relasi artikel menggunakan `topicId`.
- `topicId` bersifat nullable.
- Jika topic dihapus, relasi artikel diatur menjadi `null` melalui `ON DELETE SET NULL`.

Artikel yang tidak memiliki topic tetap dapat dibuat dan ditampilkan.

Saat ini article service menggunakan relasi `topic` untuk menyertakan informasi topic pada response artikel.

Pengelolaan relasi topic pada artikel dilakukan melalui field `topicId`.

### Topics API

Endpoint publik `GET /api/v1/topics` mengembalikan seluruh topic beserta jumlah artikel berstatus `PUBLISHED` pada field `publishedArticleCount`.

Topic tanpa artikel tetap dikembalikan dengan jumlah `0`. Hasil diurutkan berdasarkan `name` ascending, lalu `id` ascending. Endpoint tidak menggunakan pagination.

## 9. Unified Search Module

Unified Search memungkinkan pengguna mencari artikel, topic, dan user melalui satu endpoint dengan satu parameter pencarian.

### Search Endpoint

Endpoint:

`GET /api/v1/search?q={keyword}`

Contoh:

`GET /api/v1/search?q=programming`

Endpoint ini bersifat public sehingga tidak memerlukan authentication.

### Search Behavior

Search service menjalankan pencarian artikel, topic, dan user secara paralel menggunakan `Promise.all`.

| Search Target | Fields Searched                        | Conditions                              |
| ------------- | -------------------------------------- | --------------------------------------- |
| Articles      | `title`, `subtitle`, `contentMarkdown` | Hanya artikel dengan status `PUBLISHED` |
| Topics        | `name`, `slug`                         | Tidak ada filter tambahan               |
| Users         | `name`, `username`                     | Tidak ada filter tambahan               |

Ketentuan pencarian:

- Pencarian menggunakan metode `contains` dengan mode `insensitive`.
- Parameter `q` wajib diisi dan tidak boleh hanya berisi whitespace.
- Panjang keyword maksimal 100 karakter.
- Setiap kategori hasil pencarian dibatasi maksimal 10 data.
- Hasil artikel diurutkan berdasarkan `publishedAt` terbaru, kemudian `createdAt` terbaru.
- Hasil topic dan user diurutkan berdasarkan nama secara ascending.
- Artikel berstatus `DRAFT` tidak disertakan dalam hasil pencarian.
- Data sensitif seperti email dan password hash tidak disertakan dalam hasil pencarian user.

### Search Response

Response berhasil memiliki tiga kelompok hasil:

- `articles`: daftar artikel yang cocok dengan keyword.
- `topics`: daftar topic yang cocok dengan keyword.
- `users`: daftar user yang cocok dengan keyword.

Jika tidak ada hasil pada salah satu kategori, service mengembalikan array kosong untuk kategori tersebut.

### Validation

Search service melakukan validasi terhadap parameter pencarian:

| Condition                                | Error Message                                 |
| ---------------------------------------- | --------------------------------------------- |
| Parameter `q` kosong atau tidak tersedia | `Search query is required`                    |
| Panjang keyword lebih dari 100 karakter  | `Search query must not exceed 100 characters` |

### Search Service Responsibilities

Search service bertanggung jawab untuk:

- Memvalidasi keyword pencarian.
- Mencari artikel yang telah dipublikasikan.
- Mencari topic berdasarkan nama atau slug.
- Mencari user berdasarkan nama atau username.
- Mengembalikan hasil pencarian dalam satu response.

Unified Search menggunakan Prisma untuk mengakses database dan tidak mengakses Supabase secara langsung dari frontend.

## 10. Comment Module

Comment service menangani operasi:

- Create Comment.
- Get Comments.
- Update Comment.
- Delete Comment.

### Comment Business Rules

#### Create Comment

- Hanya pengguna terautentikasi yang dapat membuat komentar.
- `userId` berasal dari access token.
- `articleId` berasal dari URL parameter.
- Komentar hanya dapat dibuat pada artikel berstatus `PUBLISHED`.
- Content wajib berupa string yang tidak kosong.
- Content maksimal 5000 karakter.

#### Read Comments

- Dapat diakses secara publik tanpa login.
- Hanya komentar dari artikel berstatus `PUBLISHED` yang dapat ditampilkan.
- Default pagination: page 1, limit 10.
- Maksimal limit: 50.
- Urutan komentar: terbaru ke terlama (`createdAt DESC`).

#### Update Comment

- Hanya pemilik komentar yang dapat mengubahnya.
- Pengubahan komentar hanya diizinkan dalam 15 menit sejak komentar dibuat.
- Pengguna dapat mengubah komentar berkali-kali selama masih dalam batas waktu.
- Batas waktu dihitung berdasarkan `createdAt`, bukan `updatedAt`.
- Content wajib berupa string yang tidak kosong dan maksimal 5000 karakter.
- Jika melewati batas waktu, backend mengembalikan `403 Forbidden`.

#### Delete Comment

- Hanya pemilik komentar yang dapat menghapusnya.
- Komentar dapat dihapus kapan saja.
- Tidak ada batas waktu penghapusan.
- Komentar yang tidak ditemukan atau bukan milik pengguna menghasilkan `404 Not Found`.

## 11. Like Module

Like service menangani operasi:

- Create Like.
- Delete Like.
- Get Like Count.
- Get Like Status.

### Like Business Rules

#### Create Like

- Hanya pengguna terautentikasi yang dapat memberikan like.
- `userId` berasal dari access token.
- `articleId` berasal dari URL parameter.
- Like hanya dapat diberikan pada artikel berstatus `PUBLISHED`.
- Satu pengguna hanya dapat memberikan satu like pada artikel yang sama.
- Like duplikat menghasilkan `409 Conflict`.

#### Delete Like

- Hanya pengguna terautentikasi yang dapat menghapus like.
- Penghapusan hanya berlaku pada like milik pengguna tersebut.
- Unlike dapat dilakukan kapan saja.
- Jika pengguna belum memberikan like, request tetap berhasil dengan status unlike.

#### Read Like Count

- Dapat diakses secara publik tanpa login.
- Hanya artikel berstatus `PUBLISHED` yang dapat dihitung.
- Mengembalikan jumlah seluruh like pada artikel.

#### Read Like Status

- Membutuhkan access token.
- Status like diperiksa berdasarkan kombinasi `userId` dan `articleId`.
- Mengembalikan `isLiked: true` jika pengguna sudah memberikan like, dan `false` jika belum.

## 12. Bookmark Module

Bookmark service menangani operasi:

- Create Bookmark.
- Delete Bookmark.
- Get My Bookmarks.
- Get Bookmark Status.

### Bookmark Business Rules

#### Create Bookmark

- Hanya pengguna terautentikasi yang dapat menyimpan artikel.
- `userId` berasal dari access token.
- `articleId` berasal dari URL parameter.
- Bookmark hanya dapat dibuat pada artikel berstatus `PUBLISHED`.
- Satu pengguna hanya dapat menyimpan satu bookmark pada artikel yang sama.
- Bookmark duplikat menghasilkan `409 Conflict`.

#### Delete Bookmark

- Hanya pengguna terautentikasi yang dapat menghapus bookmark.
- Penghapusan hanya berlaku pada bookmark milik pengguna tersebut.
- Bookmark dapat dihapus kapan saja.
- Jika bookmark tidak ditemukan, request tetap berhasil dengan status `isBookmarked: false`.

#### Read My Bookmarks

- Membutuhkan access token.
- Pengguna hanya dapat melihat daftar bookmark miliknya sendiri.
- Hanya bookmark dari artikel berstatus `PUBLISHED` yang ditampilkan.
- Menggunakan pagination dengan default page 1 dan limit 10.
- Maksimal limit adalah 50.
- Daftar bookmark diurutkan berdasarkan waktu penyimpanan terbaru (`createdAt DESC`).
- Data artikel mencakup informasi author dan topic.

#### Read Bookmark Status

- Membutuhkan access token.
- Status bookmark diperiksa berdasarkan kombinasi `userId` dan `articleId`.
- Mengembalikan `isBookmarked: true` jika artikel sudah disimpan, dan `false` jika belum.

## 13. Image Management

Image management menangani upload, pemrosesan, penyimpanan, penggantian, dan penghapusan gambar melalui Supabase Storage.

Backend menggunakan:

- Multer untuk menerima file upload.
- Sharp untuk validasi, resize, dan kompresi gambar.
- Supabase Storage untuk menyimpan gambar hasil pemrosesan.

### Image Storage Configuration

Aplikasi menggunakan dua public storage bucket:

| Bucket           | Fungsi                         |
| ---------------- | ------------------------------ |
| `profile-images` | Menyimpan foto profil pengguna |
| `article-images` | Menyimpan cover image artikel  |

Kedua bucket menggunakan konfigurasi public sehingga gambar dapat diakses melalui public URL.

Karena bucket bersifat public, siapa pun yang memiliki URL gambar dapat melihat file tersebut. Hal ini juga berlaku untuk cover image artikel yang masih berstatus `DRAFT`.

Credential Supabase Storage hanya digunakan oleh backend. Secret key tidak boleh diekspos ke frontend.

Database hanya menyimpan storage path gambar, bukan public URL.

### Supported Image Formats

Format gambar input yang didukung:

- JPEG
- PNG
- WebP

Seluruh gambar yang berhasil diproses dikonversi menjadi format WebP.

### Image Processing Rules

Backend menerapkan ketentuan berikut:

| Ketentuan           | Profile Image | Article Cover  |
| ------------------- | ------------- | -------------- |
| Maximum input size  | 10 MB         | 10 MB          |
| Maximum output size | 1 MB          | 1 MB           |
| Maximum dimensions  | 512 × 512 px  | 1600 × 1200 px |
| Output format       | WebP          | WebP           |

Mekanisme pemrosesan:

1. Multer menerima file menggunakan memory storage.
2. File input dibatasi maksimal 10 MB.
3. Sharp memvalidasi metadata dan format gambar.
4. Gambar diputar sesuai orientasi metadata jika diperlukan.
5. Gambar di-resize agar tidak melebihi dimensi maksimal.
6. Gambar dikompresi dan dikonversi menjadi WebP.
7. Hasil pemrosesan harus berukuran maksimal 1 MB.
8. Jika ukuran hasil masih melebihi batas setelah proses kompresi, upload ditolak.

Validasi tidak hanya mengandalkan MIME type dari request. Sharp juga digunakan untuk memeriksa format dan memproses data gambar.

### User Profile API

- `GET /api/v1/users/me` memerlukan access token dan mengembalikan profil akun sendiri, termasuk email.
- `PATCH /api/v1/users/me` memerlukan access token dan hanya menerima `name`, `username`, dan `bio`. Username dinormalisasi menjadi lowercase, harus unik, terdiri dari 3-30 karakter lowercase, angka, atau underscore, serta tidak boleh `me` karena reserved untuk route profil sendiri. Name harus 2-100 karakter. Bio dapat berupa string atau `null`, maksimal 500 karakter; string kosong menghapus bio.
- `GET /api/v1/users/recommended` bersifat publik dan mengembalikan maksimal 5 penulis yang memiliki artikel berstatus `PUBLISHED`, diurutkan berdasarkan jumlah artikel terbit terbanyak, `publishedAt` terbaru, lalu `userId` ascending.
- `GET /api/v1/users/:username` bersifat publik dan hanya mengembalikan `id`, `name`, `username`, `bio`, `profileImageUrl`, dan `createdAt`.
- `GET /api/v1/users/:username/articles` bersifat publik dan hanya mengembalikan artikel `PUBLISHED`. Hasil memakai pagination `page` dan `limit` (default 1 dan 10, maksimum 50) serta urutan `publishedAt DESC`, `createdAt DESC`, lalu `id ASC`. Catatan implementasi saat ini: endpoint ini mengembalikan record artikel dari Prisma secara langsung dan belum menggunakan `formatPublishedArticle()`, sehingga bentuk response-nya berbeda dari `GET /api/v1/articles` (sebagaimana didokumentasikan di `docs/07-api-reference.md`).
- Response publik tidak menyertakan email, password hash, refresh token, atau storage path. URL gambar publik diperoleh melalui Storage service. Fitur Follow/Following tidak tersedia pada backend.

### Profile Image Management

Profile image service menangani:

- Upload Profile Image.
- Replace Profile Image.
- Delete Profile Image.

Business rules:

- User harus terautentikasi.
- User hanya dapat mengelola foto profil miliknya sendiri.
- User ID berasal dari access token.
- Gambar disimpan pada bucket `profile-images`.
- Storage path disimpan pada kolom `profile_image_path`.
- Upload gambar baru dilakukan sebelum database diperbarui.
- Setelah database berhasil diperbarui, gambar lama dihapus dari Storage.
- Jika pembaruan database gagal, backend mencoba menghapus gambar baru yang sudah diunggah untuk mencegah orphaned file.
- Jika penghapusan gambar lama saat replace gagal, gambar baru tetap aktif dan endpoint tetap mengembalikan sukses; kegagalan cleanup dicatat dan gambar lama mungkin tertinggal.
- Saat delete, file Storage dihapus sebelum `profileImagePath` diubah menjadi `null`. Kegagalan Storage mengembalikan HTTP 500 tanpa mengubah database.
- Jika penghapusan Storage sukses tetapi update database gagal, backend mencatat error dan mengembalikan HTTP 500. Referensi database dapat menunjuk file yang sudah tidak ada karena operasi lintas database dan Storage tidak atomik.

### Article Cover Image Management

Article service menangani:

- Upload Article Cover Image.
- Replace Article Cover Image.
- Delete Article Cover Image.

Business rules:

- User harus terautentikasi.
- Hanya pemilik artikel yang dapat mengelola cover image.
- Article ID berasal dari URL parameter.
- Gambar disimpan pada bucket `article-images`.
- Storage path disimpan pada kolom `cover_image_path`.
- Upload cover image dilakukan melalui endpoint terpisah dari pembuatan artikel.
- Artikel harus sudah tersedia sebelum cover image dapat diunggah.
- Ketika mengganti cover, backend mengunggah gambar baru dan memperbarui database sebelum menghapus gambar lama.
- Jika pembaruan database gagal, backend mencoba menghapus gambar baru yang sudah diunggah.

### Storage File Naming

File disimpan menggunakan UUID untuk menghindari konflik nama.

Contoh storage path:

```text
users/
└── {userId}/
    └── {imageUuid}.webp

articles/
└── {articleId}/
    └── {imageUuid}.webp
```

Path tersebut berada di dalam bucket masing-masing.

### Storage Deletion Handling

Urutan penghapusan file dari Storage bergantung pada jenis operasinya.

- Pada penggantian gambar, database diperbarui terlebih dahulu sebelum gambar lama dihapus dari Storage.
- Pada penggantian profile image, kegagalan menghapus gambar lama dicatat dan tidak menggagalkan response sukses; gambar baru tetap aktif.
- Pada penghapusan profile image, Storage dihapus terlebih dahulu. Jika penghapusan berhasil tetapi update database gagal, backend mencatat error dan mengembalikan HTTP 500 tanpa berpura-pura memulihkan file.
- Pada penghapusan cover image secara terpisah, database diperbarui sebelum file dihapus dari Storage.
- Pada penghapusan artikel, cover image dihapus terlebih dahulu dari Storage sebelum artikel dihapus dari database.

Pada penggantian article cover, kegagalan menghapus gambar lama dicatat pada server log dan dapat meninggalkan orphaned file di Storage.

Jika penghapusan cover image gagal saat proses penghapusan artikel, backend menghentikan proses dan mengembalikan HTTP 500. Artikel tetap tersimpan di database.

## 14. Database Access and RLS

Database menggunakan PostgreSQL yang disediakan oleh Supabase dan diakses melalui Prisma ORM.

Backend menggunakan credential database dengan hak akses istimewa untuk menjalankan operasi aplikasi.

Row Level Security (RLS) telah diaktifkan pada tabel aplikasi dan privilege langsung untuk role `anon` dan `authenticated` dibatasi.

Namun, koneksi backend menggunakan credential istimewa yang dapat melewati kebijakan RLS. Karena itu, RLS bukan satu-satunya lapisan perlindungan data.

Backend tetap wajib melakukan:

- Authentication sebelum mengakses endpoint privat.
- Authorization sesuai kebutuhan operasi.
- Ownership check sebelum mengubah atau menghapus resource.
- Validasi user ID dari access token.
- Validasi relasi dan kepemilikan data pada service layer.

Frontend tidak boleh mengakses tabel aplikasi secara langsung melalui Supabase Client.

## 15. Error Handling

Error handling terpusat berada di `app.js`.

Format response error:

```json
{
  "success": false,
  "message": "Human-readable error message"
}
```

Error malformed JSON ditangani secara khusus dan mengembalikan `400 Bad Request` (`Invalid JSON request body`).

Validasi UUID pada parameter route (`validateUuidParam`) dan query `topicId` (`validateUuidQuery`) mengembalikan `400 Bad Request` (`Invalid <paramName> format`) sebelum menjalankan query Prisma.

HTTP status code yang digunakan backend adalah `200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, dan `500` (backend tidak menggunakan `422`). Untuk error lainnya, backend menggunakan `statusCode` yang diberikan service atau middleware.

Error upload juga ditangani secara khusus:

- Multer error dikembalikan sebagai `400 Bad Request`.
- File yang melebihi batas input 10 MB menghasilkan pesan `Image file must not exceed 10 MB`.
- Format MIME type yang tidak didukung menghasilkan `400 Bad Request`.
- File gambar corrupt, format aktual tidak didukung, atau gambar gagal diproses menghasilkan `400 Bad Request`.
- Kegagalan upload ke Supabase Storage dikembalikan sebagai `500 Internal Server Error`.

Error server dengan status 500 atau lebih tidak mengekspos detail exception kepada client.

Jangan mengembalikan stack trace, detail SQL, secret, password hash, atau refresh token hash pada production.

## 16. Validation and Security Considerations

Pengamanan yang sudah diterapkan pada backend:

- **HTTP & CORS:** `app.disable("x-powered-by")` aktif; `app.set("trust proxy", 1)` aktif khusus `NODE_ENV=production`; CORS hanya mengizinkan origin `CLIENT_URL` dengan `credentials: true` (serta request tanpa header `Origin`).
- **Authentication & Password:** Password di-hash menggunakan `bcryptjs` (12 rounds); access token JWT berlaku 15 menit; refresh token berlaku 14 hari di cookie `HttpOnly` (host-only; `SameSite=Lax` di dev/test, `SameSite=None; Secure` di production) dengan validasi CSRF Origin (`csrfOrigin.middleware.js`), SHA-256 hash di DB, serta rotation & reuse detection.
- **Rate Limiting:** Rate limiter per IP aktif dan teruji pada seluruh endpoint `/api/v1/auth/*` melalui `authRateLimit.middleware.js`. _(Catatan: endpoint upload saat ini belum memiliki rate limiter tersendiri.)_
- **Authorization & Ownership:** Seluruh endpoint privat memakai `authenticateToken`; operasi mutasi artikel dan komentar memeriksa kepemilikan melalui `requireArticleOwner` / `requireCommentOwner` dan query service.
- **Input & Parameter Validation:** Validasi tipe, panjang, normalisasi email/username, serta validasi UUID melalui `validateUuid.middleware.js`.
- **Upload & Image Processing:** Batas input Multer 10 MB (memory storage), validasi format aktual & kompresi WebP maks 1 MB dengan Sharp, validasi path Storage anti path-traversal, serta penyimpanan path internal (bukan URL publik) di database.
- **Database & Secret Hygiene:** Seluruh query melalui Prisma ORM; password hash, token hash, dan Supabase Secret Key tidak pernah dikembalikan atau diekspos ke frontend.

Sanitasi HTML dari konten Markdown diterapkan di sisi frontend menggunakan `DOMPurify` sebelum dirender ke DOM.

## 17. Environment Variables

Environment variables disimpan di `.env` dan tidak boleh di-commit ke repository.

Contoh konfigurasi:

```env
PORT=8000
NODE_ENV=development

DATABASE_URL=your_database_url
DIRECT_URL=your_direct_database_url

JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=14d

SUPABASE_URL=your_supabase_url
SUPABASE_SECRET_KEY=your_supabase_secret_key
SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET=article-images
SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET=profile-images

CLIENT_URL=http://localhost:5173
```

Keterangan:

- `PORT`: Port yang digunakan oleh Express server.
- `NODE_ENV`: Environment aplikasi.
- `DATABASE_URL`: Connection string database untuk Prisma.
- `DIRECT_URL`: Direct connection string database untuk kebutuhan migration.
- `JWT_ACCESS_SECRET`: Secret untuk access token.
- `JWT_REFRESH_SECRET`: Secret untuk refresh token.
- `JWT_ACCESS_EXPIRES_IN`: Masa berlaku access token.
- `JWT_REFRESH_EXPIRES_IN`: Masa berlaku refresh token.
- `SUPABASE_URL`: URL project Supabase.
- `SUPABASE_SECRET_KEY`: Secret key untuk akses Supabase dari backend.
- `SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET`: Nama bucket untuk cover image artikel.
- `SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET`: Nama bucket untuk foto profil pengguna.
- `CLIENT_URL`: URL frontend yang digunakan oleh konfigurasi aplikasi.

Gunakan `backend/.env.example` sebagai template tanpa credential asli (kedua bucket default sudah selaras: `article-images` dan `profile-images`).

Jangan pernah membagikan atau meng-commit isi `.env`. Supabase Secret Key hanya boleh digunakan pada backend dan tidak boleh dikirim ke frontend.

## 18. Current Implementation Status, Testing, and Seeding

| Module              | Implementation Status | Verification Status                                                            |
| ------------------- | --------------------- | ------------------------------------------------------------------------------ |
| Prisma Setup        | Implemented           | 4 migration diterapkan; `prisma/seed.js` idempotent terverifikasi              |
| Authentication      | Implemented           | Automated tests (`profileImageUrl`, rate limit) + verifikasi manual/live HTTP  |
| Article CRUD        | Implemented           | Automated tests (delete & cleanup) + verifikasi manual/live HTTP               |
| Homepage Articles   | Implemented           | Automated tests (ranking, pagination, filter `topicId`, formatter) + live HTTP |
| Topics API          | Implemented           | Automated tests (`GET /topics`, `publishedArticleCount`) + live HTTP           |
| Recommended Authors | Implemented           | Automated tests (`GET /users/recommended`) + live HTTP                         |
| User Profile API    | Implemented           | Automated tests (`/me`, `PATCH /me`, publik, artikel penulis, foto profil)     |
| Profile Image       | Implemented           | Automated tests (upload, replace, delete, Sharp validation)                    |
| Article Cover Image | Implemented           | Automated tests (Sharp validation, delete cleanup) + verifikasi live HTTP      |
| Comment CRUD        | Implemented           | Automated UUID validation tests + verifikasi manual/integrasi                  |
| Like                | Implemented           | Automated UUID validation tests + verifikasi manual/live HTTP                  |
| Bookmark            | Implemented           | Automated tests (`GET /bookmarks/my` pagination, UUID validation) + live HTTP  |
| Unified Search      | Implemented           | Automated test (`profileImageUrl` user) + verifikasi live HTTP                 |
| UUID Validation     | Implemented           | Automated tests lintas route (`articles`, `comments`, `likes`, `bookmarks`)    |

### Automated Testing

Backend menggunakan Node.js built-in test runner (`node --test tests/*.test.js`).

```bash
cd backend && npm test
```

- **Lokasi:** `backend/tests/*.test.js` (11 file test).
- **Hasil terverifikasi:** **79 test cases** dalam **15 suites** lulus (`0 failed`).
- **Cakupan test:**
  - `article.delete.test.js`: hapus artikel, cleanup Storage, ownership, path traversal.
  - `article.ranking.test.js`: pagination, `popular`, `trending` 7 hari, `topicId`, wildcard escaping, formatter artikel.
  - `auth.profile-image.test.js`: `profileImageUrl` pada register, login, refresh.
  - `auth.rate-limit.test.js`: rate limiter terpisah tiap endpoint auth dan response `429`.
  - `bookmark.pagination.test.js`: pagination `GET /bookmarks/my` dan validasi parameter.
  - `image.validation.test.js`: validasi & konversi Sharp ke WebP serta error upload.
  - `production.readiness.test.js`: `GET /health`, validasi CSRF Origin (`verifyTrustedOrigin`), dan flag cookie dev vs production.
  - `recommended-authors.test.js`: urutan dan batas maks 5 penulis pada `GET /users/recommended`.
  - `topics.api.test.js`: `GET /topics`, `publishedArticleCount`, urutan, dan error handling.
  - `user.profile.test.js`: `/users/me`, `PATCH /users/me`, matriks validasi username, profil publik, artikel penulis, dan media foto profil.
  - `uuid.validation.test.js`: validasi UUID parameter route lintas modul.

Automated test menggunakan mock Prisma/Storage/auth sehingga cepat dan terisolasi; skenario end-to-end penuh terhadap database & Supabase Storage nyata tetap diverifikasi lewat pengujian integrasi/manual.

### Database Seeding (Development & QA)

```bash
cd backend && npm run seed
```

Script `backend/prisma/seed.js` secara otomatis menolak berjalan pada `NODE_ENV=production` dan menggunakan pola idempotent (tanpa `deleteMany`/`truncate`) untuk mengisi 4 akun QA, 5 topik, 22 artikel (15 `PUBLISHED`, 7 `DRAFT`), 44 likes, 27 bookmarks, dan 31 comments. Detail lengkap dataset dan mekanisme idempotency terdokumentasi di `docs/06-database.md`.

## 19. Development and Migration Policy

- Setiap perubahan schema harus memiliki migration bernama.
- Commit file migration bersama perubahan kode.
- Jangan mengubah migration yang sudah diterapkan di environment bersama.
- Buat migration baru untuk perubahan schema berikutnya.
- Review SQL hasil generate sebelum menerapkan perubahan sensitif.
- Jalankan Prisma validation sebelum migration diterapkan.
- Jalankan Prisma Client generation setelah perubahan schema.
- Pastikan migration sudah diterapkan pada database target.
- Pastikan dokumentasi tetap selaras dengan `schema.prisma`, migration, dan implementasi API.
