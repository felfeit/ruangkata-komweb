# 05: Backend Guide

## 1. Tech Stack and Responsibilities

Backend menggunakan:

- Node.js
- Express.js 5
- Prisma ORM 6.19.3
- PostgreSQL (Supabase)
- JSON Web Token (JWT)
- bcryptjs untuk password hashing
- Supabase JavaScript Client
- Supabase Storage untuk penyimpanan gambar
- Multer untuk menerima file upload
- Sharp untuk pemrosesan gambar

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
│   └── schema.prisma
├── src/
│   ├── config/
│   │   ├── prisma.js
│   │   └── supabase.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── user.controller.js
│   │   ├── article.controller.js
│   │   ├── comment.controller.js
│   │   ├── like.controller.js
│   │   └── bookmark.controller.js
│   ├── middlewares/
│   │   ├── auth.middleware.js
│   │   ├── authRateLimit.middleware.js
│   │   ├── ownership.middleware.js
│   │   └── upload.middleware.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── article.routes.js
│   │   ├── comment.routes.js
│   │   ├── like.routes.js
│   │   └── bookmark.routes.js
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── user.service.js
│   │   ├── article.service.js
│   │   ├── comment.service.js
│   │   ├── like.service.js
│   │   ├── bookmark.service.js
│   │   └── storage.service.js
│   ├── utils/
│   │   ├── token.util.js
│   │   └── image.util.js
│   ├── app.js
│   └── server.js
├── .env
├── .env.example
├── package.json
└── prisma.config.ts
```

Struktur dapat berkembang ketika fitur baru ditambahkan.

## 3. Layer Responsibilities

Backend menggunakan pemisahan tanggung jawab agar kode lebih mudah dikembangkan dan dipelihara.

- **Routes:** Memetakan HTTP method dan URL ke middleware serta controller.
- **Middlewares:** Menangani authentication, authorization, ownership check, dan validasi request tertentu.
- **Controllers:** Membaca request, memanggil service, dan membentuk HTTP response.
- **Services:** Menangani business logic, validasi bisnis, dan operasi database.
- **Config:** Menginisialisasi Prisma dan dependency eksternal seperti Supabase.
- **Utils:** Menyediakan helper reusable seperti JWT utility dan image processing utility.

Hindari menempatkan seluruh business logic di route atau controller.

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

| Endpoint                     | Batas                  |
| ---------------------------- | ---------------------- |
| `POST /api/v1/auth/login`    | 10 request per 15 menit |
| `POST /api/v1/auth/register` | 5 request per 1 jam |
| `POST /api/v1/auth/refresh`  | 60 request per 1 menit  |
| `POST /api/v1/auth/logout`   | 30 request per 1 menit  |

Request yang melewati batas mengembalikan `429 Too Many Requests` dengan format error API standar. Standard rate-limit headers disertakan, termasuk `Retry-After` saat batas terlampaui; legacy `X-RateLimit-*` headers tidak digunakan.

Rate limiter menggunakan in-memory store per proses. Pada deployment multi-instance, setiap instance memiliki hitungan terpisah dan shared store diperlukan untuk batas lintas instance. Express `trust proxy` tidak diaktifkan secara default, sehingga alamat IP berasal dari koneksi langsung. Jika aplikasi berada di belakang reverse proxy, konfigurasi hanya proxy hop yang benar-benar dipercaya sebelum deployment; tanpa konfigurasi tersebut, request dapat terlihat berasal dari alamat proxy yang sama.

### Token Configuration

- Access token berlaku selama 15 menit.
- Refresh token berlaku selama 14 hari.
- Access token dikirim melalui response JSON.
- Access token digunakan melalui Authorization header.
- Refresh token disimpan dalam cookie HttpOnly.
- Refresh token disimpan dalam database sebagai SHA-256 hash, bukan plaintext.

Cookie refresh token menggunakan konfigurasi:

- `HttpOnly: true`
- `SameSite: Lax`
- `Secure: true` pada production.
- Path: `/api/v1/auth`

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
- `GET /api/v1/users/:username` bersifat publik dan hanya mengembalikan `id`, `name`, `username`, `bio`, `profileImageUrl`, dan `createdAt`.
- `GET /api/v1/users/:username/articles` bersifat publik dan hanya mengembalikan artikel `PUBLISHED`. Hasil memakai pagination `page` dan `limit` (default 1 dan 10, maksimum 50) serta urutan `publishedAt DESC`, kemudian `createdAt DESC`.
- Response publik tidak menyertakan email, password hash, refresh token, atau storage path. URL gambar publik diperoleh melalui Storage service.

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

Error malformed JSON ditangani secara khusus dan mengembalikan `400 Bad Request`.

Untuk error lainnya, backend menggunakan `statusCode` yang diberikan service atau middleware.

Error upload juga ditangani secara khusus:

- Multer error dikembalikan sebagai `400 Bad Request`.
- File yang melebihi batas input 10 MB menghasilkan pesan `Image file must not exceed 10 MB`.
- Format MIME type yang tidak didukung menghasilkan `400 Bad Request`.
- File gambar corrupt, format aktual tidak didukung, atau gambar gagal diproses menghasilkan `400 Bad Request`.
- Kegagalan upload ke Supabase Storage dikembalikan sebagai `500 Internal Server Error`.

Error server dengan status 500 atau lebih tidak mengekspos detail exception kepada client.

Jangan mengembalikan stack trace, detail SQL, secret, password hash, atau refresh token hash pada production.

## 16. Validation and Security Considerations

Validasi dan keamanan yang perlu diterapkan pada backend:

- Validasi tipe, panjang, dan format setiap input.
- Normalisasi email dan username.
- Validasi UUID pada route parameter.
- Batasi ukuran request body dan upload.
- Terapkan rate limit terutama pada authentication dan upload.
- Gunakan Prisma ORM untuk operasi database.
- Sanitasi konten Markdown ketika dirender menjadi HTML.
- Jangan mengembalikan password hash atau token hash.
- Jangan log password, token, cookie, atau secret.
- Terapkan authentication dan ownership check pada seluruh endpoint privat.
- Pastikan credential database dan Storage tidak pernah diekspos ke frontend.
- Validasi format dan ukuran file upload sebelum diproses.
- Validasi konten gambar menggunakan Sharp, bukan hanya MIME type.
- Kompres gambar di backend dengan batas output maksimal 1 MB.
- Terapkan ownership check pada upload dan penghapusan gambar.
- Jangan mengekspos Supabase Secret Key ke frontend.
- Simpan storage path pada database, bukan public URL.

Rate limiting, sanitasi Markdown, dan pengamanan tambahan lainnya perlu dipastikan implementasinya sebelum dinyatakan sebagai fitur yang sudah aktif.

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

Gunakan `.env.example` sebagai template tanpa credential asli.

Jangan pernah membagikan atau meng-commit isi `.env`. Supabase Secret Key hanya boleh digunakan pada backend dan tidak boleh dikirim ke frontend.

## 18. Current Implementation Status

| Module              | Implementation Status | Testing Status                                                                    |
| ------------------- | --------------------- | --------------------------------------------------------------------------------- |
| Prisma Setup        | Implemented           | Migration berhasil diterapkan                                                     |
| Authentication      | Implemented           | Register, Login, Refresh, dan Logout berhasil diuji                               |
| Article CRUD        | Implemented           | Create, Read, Update, dan Delete berhasil diuji                                   |
| Homepage Articles   | Implemented           | Featured, Latest, Popular, Trending, dan Invalid Sort Parameter berhasil diuji    |
| Comment CRUD        | Implemented           | Create, Read, Update, dan Delete berhasil diuji                                   |
| Like                | Implemented           | Create, Duplicate Prevention, Delete, Count, dan Status berhasil diuji            |
| Bookmark            | Implemented           | Create, Duplicate Prevention, Delete, List, Pagination, dan Status berhasil diuji |
| User Profile API    | Implemented           | Own Profile, Update, Public Profile, dan Published Author Articles diuji          |
| Profile Image       | Implemented           | Upload, Replace, Delete, dan Validation berhasil diuji                            |
| Article Cover Image | Implemented           | Upload, Replace, Delete, Ownership, dan Validation berhasil diuji                 |
| Topic Relationship  | Implemented           | Schema dan migration berhasil diterapkan                                          |
| Unified Search      | Implemented           | Article Search, Topic Search, User Search, dan Validation berhasil diuji          |

Status implementasi berarti kode fitur sudah dibuat. Status pengujian menunjukkan skenario yang telah dijalankan dan dinyatakan berhasil.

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
