# 07: API Reference

## 1. API Conventions

Base URL:

```text
/api/v1
```

Format request dan response menggunakan JSON, kecuali endpoint yang menangani multipart upload.

Authentication menggunakan:

```http
Authorization: Bearer <access_token>
```

Refresh token dikirim melalui cookie HttpOnly host-only bernama `refreshToken` (`Path=/api/v1/auth`, `Max-Age` 14 hari; `SameSite=Lax`, `Secure=false` pada development/test; `SameSite=None`, `Secure=true` pada production) dan tidak digunakan sebagai Bearer token pada request API biasa.

### Health Check Endpoint

### GET `/health` _(di luar prefix `/api/v1`)_

Endpoint liveness ringan untuk monitoring server (mis. Render Web Service). Tidak memerlukan authentication, tidak menjalankan query database, dan tidak mengekspos environment atau secret.

Success: `200 OK`.

```json
{
  "success": true,
  "data": {
    "status": "ok"
  }
}
```

### CORS dan Credentials

Backend mengizinkan request lintas-origin hanya dari origin yang dikonfigurasi pada `CLIENT_URL` dengan `credentials: true` agar cookie `refreshToken` dapat dikirim oleh browser. Request tanpa header `Origin` (misalnya dari server atau API client) juga diizinkan.

### Response Convention

Response sukses umumnya menggunakan:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

Response error:

```json
{
  "success": false,
  "message": "Human-readable error message"
}
```

Endpoint tertentu dapat mengembalikan metadata tambahan seperti `pagination`.

## 2. Authentication Endpoints

### POST `/auth/register`

Mendaftarkan user baru.

Access: Public.

Request:

```json
{
  "name": "Example User",
  "username": "example",
  "email": "example@example.com",
  "password": "password123"
}
```

Success: `201 Created`.

Response:

```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Example User",
      "username": "example",
      "email": "example@example.com",
      "bio": null,
      "profileImageUrl": null,
      "createdAt": "2026-11-14T10:00:00.000Z"
    },
    "accessToken": "..."
  }
}
```

Refresh token dipasang pada cookie HttpOnly dan tidak dikembalikan sebagai field JSON.
Field foto profil pada response auth selalu menggunakan `profileImageUrl`; nilainya `null` jika user belum mengunggah foto.

Validasi:

- Name: 2–100 karakter.
- Username: 3–30 karakter, huruf kecil, angka, dan underscore.
- Email: format email valid, maksimal 254 karakter.
- Password: minimal 8 karakter dan maksimal 72 byte.

Possible errors:

| Status | Kondisi                             |
| ------ | ----------------------------------- |
| 400    | Input tidak valid                   |
| 409    | Email atau username sudah digunakan |
| 429    | Batas rate limit terlampaui         |
| 500    | Internal server error               |

Rate limit: 5 request per client IP per 1 jam. Jika terlampaui, response menggunakan format error standar dengan status `429 Too Many Requests`.

### POST `/auth/login`

Login menggunakan email atau username.

Access: Public.

Request:

```json
{
  "identifier": "example",
  "password": "password123"
}
```

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Example User",
      "username": "example",
      "email": "example@example.com",
      "bio": null,
      "profileImageUrl": null,
      "createdAt": "2026-11-14T10:00:00.000Z"
    },
    "accessToken": "..."
  }
}
```

Refresh token dipasang melalui cookie HttpOnly dan tidak dikembalikan sebagai field JSON. `profileImageUrl` bernilai `null` jika user belum mengunggah foto.

Possible errors:

| Status | Kondisi                     |
| ------ | --------------------------- |
| 400    | Input tidak valid           |
| 401    | Kredensial tidak valid      |
| 429    | Batas rate limit terlampaui |
| 500    | Internal server error       |

Rate limit: 10 request per client IP per 15 menit. Jika terlampaui, response menggunakan format error standar dengan status `429 Too Many Requests`.

### POST `/auth/refresh`

Memperbarui access token menggunakan refresh cookie.

Access: Refresh cookie required.

Request body tidak diperlukan.

Browser harus mengirim cookie yang berlaku.

Success: `200 OK`.

Ketika berhasil:

- Refresh token lama dicabut.
- Refresh token baru diterbitkan.
- Cookie refresh token diperbarui.
- Access token baru dikembalikan.

Response berisi `message: "Token refreshed successfully"` serta `data.user` dan `data.accessToken` dengan format yang sama seperti login; `profileImageUrl` bernilai `null` jika user belum mengunggah foto.

Possible errors:

| Status | Kondisi                                                                                                        |
| ------ | -------------------------------------------------------------------------------------------------------------- |
| 401    | Refresh token tidak ada, invalid, expired, atau sudah dicabut                                                  |
| 403    | Header `Origin`/`Referer` tidak cocok dengan `CLIENT_URL` atau hilang di production (`Invalid request origin`) |
| 429    | Batas rate limit terlampaui                                                                                    |
| 500    | Internal server error                                                                                          |

Rate limit: 60 request per client IP per 1 menit. Jika terlampaui, response menggunakan format error standar dengan status `429 Too Many Requests`.

### POST `/auth/logout`

Logout dan mencabut refresh token yang digunakan.

Access: Refresh cookie optional.

Request body tidak diperlukan.

Success: `200 OK` dengan `{ "success": true, "message": "Logout successful" }`.

Backend mencabut refresh token yang terkait dengan cookie jika tersedia dan menghapus cookie pada response.

Endpoint ini dirancang agar tetap aman dipanggil ketika refresh cookie tidak tersedia. Request dengan `Origin`/`Referer` yang tidak cocok dengan `CLIENT_URL` (atau tanpa `Origin`/`Referer` di production) ditolak dengan `403 Forbidden` (`Invalid request origin`) oleh `csrfOrigin.middleware.js`.

Rate limit: 30 request per client IP per 1 menit. Jika terlampaui, response menggunakan format error standar dengan status `429 Too Many Requests`.

Semua endpoint authentication mengembalikan message `Too many requests. Please try again later.` saat rate limit terlampaui. Response menyertakan standard rate-limit headers dan header `Retry-After`; legacy `X-RateLimit-*` headers tidak dikirim. Batas dihitung per proses dengan in-memory store. Pada `NODE_ENV=production`, Express mengaktifkan `app.set("trust proxy", 1)` untuk 1 hop reverse proxy Render agar IP client diidentifikasi dengan benar.

## 3. Authentication Header

Endpoint privat menggunakan header:

```http
Authorization: Bearer <access_token>
```

Ketentuan:

- Access token harus valid dan belum kedaluwarsa.
- Token harus merupakan access token.
- User yang menjadi subject token harus masih tersedia.
- Refresh token tidak boleh digunakan pada Authorization header.

## 4. Article Endpoints

### GET `/articles`

Mendapatkan daftar artikel yang sudah dipublikasikan.

Access: Public.

Query parameters:

| Parameter | Default | Keterangan                              |
| --------- | ------: | --------------------------------------- |
| `page`    |       1 | Nomor halaman                           |
| `limit`   |      10 | Jumlah artikel per halaman, maksimal 50 |
| `search`  |       - | Pencarian berdasarkan judul artikel     |
| `sort`    |  latest | Urutan artikel: latest atau popular     |
| `topicId` |       - | Filter berdasarkan ID topic (UUID)      |

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "topicId": null,
      "title": "Example Article",
      "subtitle": "An introduction to the topic",
      "slug": "example-article",
      "contentMarkdown": "# Hello World",
      "coverImageUrl": null,
      "likeCount": 4,
      "commentCount": 2,
      "status": "PUBLISHED",
      "publishedAt": "2026-11-08T10:00:00.000Z",
      "createdAt": "2026-11-08T09:00:00.000Z",
      "updatedAt": "2026-11-08T10:00:00.000Z",
      "author": {
        "id": "uuid",
        "name": "Example User",
        "username": "example"
      },
      "topic": null
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

Business rules:

- Hanya artikel dengan status `PUBLISHED` yang ditampilkan.
- Field internal `coverImagePath` dihilangkan dan diganti dengan `coverImageUrl` (`string` URL publik atau `null`), disertai `likeCount` dan `commentCount`.
- Pencarian dilakukan berdasarkan judul artikel.
- Pencarian tidak membedakan huruf besar dan kecil.
- Karakter `%`, `_`, dan `\` pada parameter `search` dicari sebagai karakter literal.
- Parameter `search` maksimal 100 karakter.
- `page` dan `limit` harus berupa positive safe integer, limit maksimal 50, dan offset hasil perhitungan harus safe integer; nilai invalid menghasilkan `400 Bad Request`.
- Parameter `sort` hanya menerima `latest` atau `popular`.
- Parameter `topicId`, jika diberikan, harus berupa UUID; format tidak valid menghasilkan `400 Bad Request`.
- `topicId` memfilter artikel untuk kedua pilihan `sort`, `latest` maupun `popular`. Pagination `total` dan `totalPages` dihitung setelah filter topic dan pencarian diterapkan. Topic valid tanpa artikel menghasilkan `data: []` dengan `total: 0`.
- `latest` mengurutkan artikel berdasarkan `publishedAt` terbaru, kemudian `createdAt` terbaru.
- `popular` mengurutkan artikel berdasarkan total likes, comments, dan bookmarks sepanjang waktu.
- `popular` mengurutkan berdasarkan skor descending, `publishedAt` descending, `createdAt` descending, lalu `id` ascending.
- Response menyertakan informasi author dan topic.

### GET `/articles/featured`

Mendapatkan satu artikel published terbaru untuk ditampilkan sebagai featured article pada homepage.

Access: Public.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "topicId": null,
    "title": "Example Article",
    "subtitle": "An introduction to the topic",
    "slug": "example-article",
    "contentMarkdown": "# Hello World",
    "coverImageUrl": null,
    "likeCount": 4,
    "commentCount": 2,
    "status": "PUBLISHED",
    "publishedAt": "2026-11-08T10:00:00.000Z",
    "createdAt": "2026-11-08T09:00:00.000Z",
    "updatedAt": "2026-11-08T10:00:00.000Z",
    "author": {
      "id": "uuid",
      "name": "Example User",
      "username": "example",
      "bio": "Software engineer",
      "profileImageUrl": null
    },
    "topic": null
  }
}
```

Business rules:

- Hanya artikel dengan status `PUBLISHED` yang ditampilkan.
- Featured article dipilih berdasarkan `publishedAt` terbaru, kemudian `createdAt` terbaru.
- Hanya satu artikel yang dikembalikan.
- Jika belum ada artikel published, `data` bernilai `null`.
- Response menyertakan `coverImageUrl`, `likeCount`, `commentCount`, informasi `topic`, serta `author` lengkap (`id`, `name`, `username`, `bio`, `profileImageUrl`).

### GET `/articles/trending`

Mendapatkan daftar artikel dengan interaksi terbanyak dalam tujuh hari terakhir.

Access: Public.

Query parameters:

| Parameter | Default | Keterangan                              |
| --------- | ------: | --------------------------------------- |
| `page`    |       1 | Nomor halaman                           |
| `limit`   |      10 | Jumlah artikel per halaman, maksimal 50 |
| `search`  |       - | Pencarian berdasarkan judul artikel     |

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "topicId": null,
      "title": "Example Article",
      "subtitle": "An introduction to the topic",
      "slug": "example-article",
      "contentMarkdown": "# Hello World",
      "coverImageUrl": null,
      "likeCount": 4,
      "commentCount": 2,
      "status": "PUBLISHED",
      "publishedAt": "2026-11-08T10:00:00.000Z",
      "createdAt": "2026-11-08T09:00:00.000Z",
      "updatedAt": "2026-11-08T10:00:00.000Z",
      "author": {
        "id": "uuid",
        "name": "Example User",
        "username": "example"
      },
      "topic": null
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

Business rules:

- Hanya artikel dengan status `PUBLISHED` yang ditampilkan.
- Trending dihitung berdasarkan total likes, comments, dan bookmarks dalam tujuh hari terakhir.
- Interaksi dihitung berdasarkan `createdAt` masing-masing.
- Artikel diurutkan berdasarkan skor descending, `publishedAt` descending, `createdAt` descending, lalu `id` ascending.
- Pencarian dilakukan berdasarkan judul artikel dan tidak membedakan huruf besar dan kecil.
- Karakter `%`, `_`, dan `\` pada parameter `search` dicari sebagai karakter literal.
- Parameter `search` maksimal 100 karakter.
- `page` dan `limit` harus berupa positive safe integer, limit maksimal 50, dan offset hasil perhitungan harus safe integer; nilai invalid menghasilkan `400 Bad Request`.
- Response menyertakan `coverImageUrl`, `likeCount`, `commentCount`, informasi `author`, dan `topic`.

### GET `/articles/:articleId`

Mendapatkan detail artikel berdasarkan slug atau UUID.

Access: Public.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "topicId": null,
    "title": "Example Article",
    "subtitle": "An introduction to the topic",
    "slug": "example-article",
    "contentMarkdown": "# Hello World",
    "coverImageUrl": null,
    "likeCount": 4,
    "commentCount": 2,
    "status": "PUBLISHED",
    "publishedAt": "2026-11-08T10:00:00.000Z",
    "createdAt": "2026-11-08T09:00:00.000Z",
    "updatedAt": "2026-11-08T10:00:00.000Z",
    "author": {
      "id": "uuid",
      "name": "Example User",
      "username": "example",
      "bio": "Software engineer",
      "profileImageUrl": null
    },
    "topic": null
  }
}
```

Business rules:

- Artikel dapat dicari menggunakan slug atau UUID.
- Hanya artikel dengan status `PUBLISHED` yang dapat diakses.
- Response menyertakan `coverImageUrl`, `likeCount`, `commentCount`, informasi `topic`, serta `author` lengkap (`id`, `name`, `username`, `bio`, `profileImageUrl`).
- Subtitle dapat bernilai `null` jika artikel tidak memiliki subtitle.

Possible errors:

- `404 Not Found`: artikel tidak ditemukan atau masih draft.

### GET `/articles/my`

Mendapatkan daftar artikel milik user yang sedang login.

Access: Authenticated.

Query parameters:

| Parameter | Default | Keterangan                              |
| --------- | ------: | --------------------------------------- |
| `page`    |       1 | Nomor halaman                           |
| `limit`   |      10 | Jumlah artikel per halaman, maksimal 50 |
| `status`  |       - | Filter `DRAFT` atau `PUBLISHED`         |

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "topicId": null,
      "title": "Example Article",
      "subtitle": "An introduction to the topic",
      "slug": "example-article",
      "contentMarkdown": "# Hello World",
      "coverImageUrl": null,
      "likeCount": 0,
      "commentCount": 0,
      "status": "DRAFT",
      "publishedAt": null,
      "createdAt": "2026-11-08T09:00:00.000Z",
      "updatedAt": "2026-11-08T10:00:00.000Z",
      "topic": null
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

Business rules:

- User hanya dapat melihat artikel miliknya sendiri.
- Artikel draft dan published dapat ditampilkan.
- Parameter `status` hanya menerima `DRAFT` atau `PUBLISHED`.
- Jika parameter `status` tidak diberikan, semua status artikel milik user dapat ditampilkan.
- `page` dan `limit` harus berupa positive safe integer, limit maksimal 50, dan offset hasil perhitungan harus safe integer; nilai invalid menghasilkan `400 Bad Request`.
- Response menyertakan `coverImageUrl`, `likeCount`, `commentCount`, dan informasi `topic`, tetapi tidak menyertakan relasi `author`.
- Artikel diurutkan berdasarkan `updatedAt` terbaru.

### POST `/articles`

Membuat artikel baru.

Access: Authenticated.

Request:

```json
{
  "title": "Example Article",
  "subtitle": "An introduction to the topic",
  "contentMarkdown": "# Hello World",
  "topicId": null,
  "status": "DRAFT"
}
```

Success: `201 Created`.

Ketentuan:

- Title wajib dan maksimal 255 karakter.
- Subtitle bersifat opsional dan maksimal 200 karakter.
- Subtitle kosong atau hanya berisi spasi akan disimpan sebagai `null`.
- Content Markdown wajib diisi.
- Status harus `DRAFT` atau `PUBLISHED`.
- Topic ID bersifat opsional dan dapat bernilai `null`.
- Jika Topic ID diberikan, topic harus tersedia di database.
- User ID diambil dari access token.
- Slug dibuat secara unik oleh backend.
- `publishedAt` diisi ketika artikel dibuat dengan status `PUBLISHED`.

### PUT `/articles/:articleId`

Memperbarui artikel milik user.

Access: Article Owner.

Request dapat berisi field yang ingin diperbarui.

Contoh:

```json
{
  "title": "Updated Article Title",
  "subtitle": "Updated article subtitle",
  "contentMarkdown": "# Updated Content",
  "topicId": null,
  "status": "PUBLISHED"
}
```

Success: `200 OK`.

Ketentuan:

- Hanya pemilik artikel yang dapat memperbarui artikel.
- Field yang tidak dikirim tidak akan diubah.
- Title maksimal 255 karakter.
- Subtitle maksimal 200 karakter.
- Subtitle dapat dihapus dengan mengirim `null` atau string kosong.
- Topic ID dapat dihapus dengan mengirim `null`.
- Jika Topic ID diberikan, topic harus tersedia di database.
- Status harus `DRAFT` atau `PUBLISHED`.
- Slug yang sudah dibuat tidak berubah ketika artikel diperbarui.
- `publishedAt` diperbarui ketika status publikasi berubah.

Possible errors:

- `400 Bad Request`: input tidak valid.
- `401 Unauthorized`: access token tidak valid atau tidak tersedia.
- `404 Not Found`: artikel tidak ditemukan atau bukan milik user.
- `409 Conflict`: konflik unique constraint.

### DELETE `/articles/:articleId`

Menghapus artikel milik user.

Access: Article Owner.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Article deleted successfully",
  "data": {
    "id": "uuid"
  }
}
```

Penghapusan artikel juga menghapus komentar, like, dan bookmark terkait melalui cascade database.

- Jika artikel memiliki cover image, file dihapus dari Supabase Storage sebelum artikel dihapus dari database.
- Jika penghapusan file dari Storage gagal, endpoint mengembalikan `500 Internal Server Error` dan artikel tetap tersimpan di database.

### POST `/articles/:articleId/cover-image`

Mengunggah atau mengganti cover image artikel milik user.

Access: Article Owner.

Request:

- Content-Type: `multipart/form-data`
- Field name: `image`
- Field type: File
- Supported formats: JPEG, PNG, WebP.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Article cover image updated successfully",
  "data": {
    "id": "uuid",
    "title": "Example Article",
    "slug": "example-article",
    "coverImagePath": "articles/article-uuid/image-uuid.webp",
    "updatedAt": "2026-11-14T10:00:00.000Z",
    "coverImageUrl": "https://example.supabase.co/storage/v1/object/public/article-images/articles/article-uuid/image-uuid.webp",
    "imageSize": 250000
  }
}
```

Business rules:

- User harus login.
- Hanya pemilik artikel yang dapat mengunggah atau mengganti cover image.
- Article ID berasal dari URL parameter.
- File dikirim menggunakan field `image`.
- Format input yang didukung adalah JPEG, PNG, dan WebP.
- Maksimal ukuran file sebelum diproses adalah 10 MB.
- Backend melakukan validasi dan kompresi gambar menggunakan Sharp.
- Gambar hasil pemrosesan dikonversi menjadi WebP dengan ukuran maksimal 1 MB.
- Dimensi maksimal gambar adalah 1600 × 1200 piksel.
- Gambar disimpan pada Supabase Storage bucket `article-images`.
- Database hanya menyimpan storage path, bukan public URL.
- Ketika mengganti gambar, gambar lama dihapus setelah gambar baru berhasil diunggah dan database berhasil diperbarui.

Possible errors:

| Status | Kondisi                                                                                                                      |
| ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 400    | File tidak tersedia, format tidak didukung, gambar corrupt, atau gambar gagal diproses maupun dikompresi hingga batas ukuran |
| 401    | Access token tidak valid atau tidak tersedia                                                                                 |
| 404    | Artikel tidak ditemukan atau bukan milik user                                                                                |
| 500    | Internal server error                                                                                                        |

### DELETE `/articles/:articleId/cover-image`

Menghapus cover image dari artikel milik user.

Access: Article Owner.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Article cover image deleted successfully",
  "data": {
    "id": "uuid"
  }
}
```

Business rules:

- User harus login.
- Hanya pemilik artikel yang dapat menghapus cover image.
- Article ID berasal dari URL parameter.
- `coverImagePath` pada database diubah menjadi `null`.
- File gambar dihapus dari Supabase Storage bucket `article-images`.

Possible errors:

| Status | Kondisi                                                                    |
| ------ | -------------------------------------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia                               |
| 404    | Artikel tidak ditemukan, bukan milik user, atau cover image tidak tersedia |
| 500    | Internal server error                                                      |

## 5. Topic Endpoint

### GET `/topics`

Mengembalikan seluruh topic dan jumlah artikel yang telah dipublikasikan untuk setiap topic. Endpoint ini bersifat publik dan tidak memerlukan authentication.

Urutan hasil berdasarkan `name` ascending, kemudian `id` ascending. Topic tanpa artikel tetap disertakan dengan `publishedArticleCount` bernilai `0`. Jumlah hanya mencakup artikel dengan status `PUBLISHED`. Endpoint ini tidak menggunakan pagination.

Response sukses (`200 OK`):

```json
{
  "success": true,
  "data": [
    {
      "id": "topic-uuid",
      "name": "Technology",
      "slug": "technology",
      "publishedArticleCount": 3
    },
    {
      "id": "another-topic-uuid",
      "name": "Writing",
      "slug": "writing",
      "publishedArticleCount": 0
    }
  ]
}
```

Jika belum ada topic, endpoint mengembalikan `200 OK` dengan `data` berupa array kosong. Kegagalan internal mengikuti format error standar dengan status `500`.

## 6. Unified Search Endpoint

### GET `/search`

Mencari artikel, topic, dan pengguna secara bersamaan menggunakan satu keyword.

Endpoint ini bersifat publik dan tidak memerlukan authentication.

**Query Parameters**

| Parameter | Type   | Required | Description                              |
| --------- | ------ | -------- | ---------------------------------------- |
| `q`       | String | Yes      | Keyword pencarian, maksimal 100 karakter |

**Search Behavior**

Pencarian dilakukan secara case-insensitive menggunakan metode `contains`.

Data yang dicari:

- **Articles:** berdasarkan `title`, `subtitle`, dan `contentMarkdown`. Hanya artikel dengan status `PUBLISHED` yang ditampilkan.
- **Topics:** berdasarkan `name` dan `slug`.
- **Users:** berdasarkan `name` dan `username`.

Setiap kategori menampilkan maksimal 10 hasil. Artikel diurutkan berdasarkan `publishedAt` terbaru, sedangkan topic dan pengguna diurutkan berdasarkan nama secara ascending.

**Example Request**

```http
GET /api/v1/search?q=programming
```

**Success Response (200 OK)**

```json
{
  "success": true,
  "data": {
    "articles": [
      {
        "id": "article-uuid",
        "title": "Introduction to Programming",
        "subtitle": "Getting Started",
        "slug": "introduction-to-programming",
        "coverImagePath": "articles/article-uuid/image.webp",
        "publishedAt": "2026-12-10T10:00:00.000Z",
        "author": {
          "id": "user-uuid",
          "name": "John Doe",
          "username": "johndoe"
        },
        "topic": {
          "id": "topic-uuid",
          "name": "Programming",
          "slug": "programming"
        }
      }
    ],
    "topics": [
      {
        "id": "topic-uuid",
        "name": "Programming",
        "slug": "programming"
      }
    ],
    "users": [
      {
        "id": "user-uuid",
        "name": "John Doe",
        "username": "johndoe",
        "bio": "Software developer",
        "profileImageUrl": "https://example.supabase.co/storage/v1/object/public/profile-images/users/user-uuid/image.webp"
      }
    ]
  }
}
```

**Error Response (400 Bad Request)**

Query parameter tidak tersedia atau kosong:

```json
{
  "success": false,
  "message": "Search query is required"
}
```

Query melebihi 100 karakter:

```json
{
  "success": false,
  "message": "Search query must not exceed 100 characters"
}
```

**Implementation Notes**

- Pencarian artikel, topic, dan pengguna dijalankan secara paralel menggunakan `Promise.all()`.
- Artikel draft tidak ditampilkan dalam hasil pencarian publik.
- Data sensitif pengguna seperti email dan password hash tidak disertakan. Pada hasil `users`, gambar profil diberikan sebagai `profileImageUrl` (tanpa `profileImagePath`). Khusus hasil `articles` pada `/search`, implementasi saat ini masih mengembalikan `coverImagePath` secara langsung (belum dikonversi ke `coverImageUrl`).
- Endpoint belum menggunakan pagination; setiap kategori dibatasi maksimal 10 hasil.

## 7. User Profile and Image Endpoints

### GET `/users/me`

Mengambil profil akun pengguna yang sedang login.

Access: Authenticated.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": {
    "id": "user-uuid",
    "name": "Example User",
    "username": "example",
    "email": "example@example.com",
    "bio": "Software developer",
    "profileImageUrl": "https://example.supabase.co/storage/v1/object/public/profile-images/users/user-uuid/image.webp",
    "createdAt": "2026-11-14T10:00:00.000Z",
    "updatedAt": "2026-11-14T10:00:00.000Z"
  }
}
```

Email hanya ditampilkan pada profil akun sendiri. Password hash, refresh token, dan storage path tidak disertakan.

### PATCH `/users/me`

Memperbarui sebagian profil akun pengguna yang sedang login.

Access: Authenticated.

Request:

```json
{
  "name": "Example Writer",
  "username": "example_writer",
  "bio": "Software developer"
}
```

Semua field bersifat opsional, tetapi minimal satu field harus dikirim. Hanya `name`, `username`, dan `bio` yang dapat diubah.

Validation:

- `name`: string 2-100 karakter setelah trim.
- `username`: string 3-30 karakter; hanya lowercase letters, angka, dan underscore. Input dinormalisasi menjadi lowercase. Username `me` reserved untuk route profil sendiri.
- `bio`: string maksimal 500 karakter atau `null`; string kosong setelah trim akan menghapus bio.
- Field selain ketiga field tersebut ditolak. Email tidak dapat diubah melalui endpoint ini.

Username yang telah digunakan mengembalikan `409 Conflict`. Input tidak valid mengembalikan `400 Bad Request`.

Success: `200 OK` dengan response profil akun sendiri yang sama seperti `GET /users/me`, ditambah message `Profile updated successfully`.

### GET `/users/:username`

Mengambil profil penulis berdasarkan username. Endpoint publik dan dapat digunakan guest maupun pengguna yang login.

Success: `200 OK`.

Response hanya memuat informasi publik:

```json
{
  "success": true,
  "data": {
    "id": "user-uuid",
    "name": "Example Writer",
    "username": "example_writer",
    "bio": "Software developer",
    "profileImageUrl": "https://example.supabase.co/storage/v1/object/public/profile-images/users/user-uuid/image.webp",
    "createdAt": "2026-11-14T10:00:00.000Z"
  }
}
```

Email, password hash, refresh token, dan `profileImagePath` tidak disertakan. User yang tidak ditemukan mengembalikan `404 Not Found`.

### GET `/users/recommended`

Mengambil maksimal lima penulis yang memiliki artikel berstatus `PUBLISHED`. Endpoint publik dan tidak memerlukan authentication.

Penulis diurutkan berdasarkan jumlah artikel published terbanyak, kemudian tanggal artikel published terbaru, lalu user ID ascending sebagai tie-breaker stabil. Response menggunakan format profil publik yang sama seperti `GET /users/:username`; email, password hash, refresh token, dan `profileImagePath` tidak disertakan.

Success: `200 OK` dengan `data` berupa array profil penulis. Jika belum ada penulis dengan artikel published, array kosong dikembalikan.

### GET `/users/:username/articles`

Mengambil artikel yang sudah dipublikasikan oleh penulis. Endpoint publik; artikel berstatus `DRAFT` tidak pernah disertakan.

Query parameters menggunakan konvensi daftar artikel:

| Parameter | Default | Keterangan                              |
| --------- | ------: | --------------------------------------- |
| `page`    |       1 | Nomor halaman                           |
| `limit`   |      10 | Jumlah artikel per halaman, maksimal 50 |

Hasil diurutkan berdasarkan `publishedAt` terbaru, lalu `createdAt` terbaru, lalu `id` ascending. Response menggunakan `data` dan metadata `pagination` (`page`, `limit`, `total`, `totalPages`). Catatan implementasi saat ini: item artikel pada endpoint ini mengembalikan field Prisma artikel (`author` dan `topic`) secara langsung tanpa transformasi `coverImageUrl`/`likeCount`/`commentCount`. Username penulis yang tidak ditemukan mengembalikan `404 Not Found`.

### POST `/users/me/profile-image`

Mengunggah atau mengganti foto profil user yang sedang login.

Access: Authenticated.

Request:

- Content-Type: `multipart/form-data`
- Field name: `image`
- Field type: File
- Supported formats: JPEG, PNG, WebP.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Profile image updated successfully",
  "data": {
    "id": "uuid",
    "name": "Example User",
    "username": "example",
    "updatedAt": "2026-11-14T10:00:00.000Z",
    "profileImageUrl": "https://example.supabase.co/storage/v1/object/public/profile-images/users/user-uuid/image-uuid.webp",
    "imageSize": 250000
  }
}
```

Business rules:

- User harus login.
- User ID berasal dari access token.
- File dikirim menggunakan field `image`.
- Format input yang didukung adalah JPEG, PNG, dan WebP.
- Maksimal ukuran file sebelum diproses adalah 10 MB.
- Backend melakukan validasi dan kompresi gambar menggunakan Sharp.
- Gambar hasil pemrosesan dikonversi menjadi WebP dengan ukuran maksimal 1 MB.
- Dimensi maksimal gambar adalah 512 × 512 piksel.
- Gambar disimpan pada Supabase Storage bucket `profile-images`.
- Database hanya menyimpan storage path, bukan public URL.
- Ketika mengganti foto profil, gambar lama dihapus setelah gambar baru berhasil diunggah dan database berhasil diperbarui.
- Jika penghapusan gambar lama gagal, gambar baru tetap aktif dan request tetap mengembalikan `200 OK`. Kegagalan cleanup dicatat pada server log dan gambar lama mungkin tertinggal di Storage.

Possible errors:

| Status | Kondisi                                                                                            |
| ------ | -------------------------------------------------------------------------------------------------- |
| 400    | File tidak tersedia, format tidak didukung, atau gambar tidak dapat dikompresi hingga batas ukuran |
| 401    | Access token tidak valid atau tidak tersedia                                                       |
| 404    | User tidak ditemukan                                                                               |
| 500    | Internal server error                                                                              |

### DELETE `/users/me/profile-image`

Menghapus foto profil user yang sedang login.

Access: Authenticated.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Profile image deleted successfully",
  "data": {
    "id": "uuid"
  }
}
```

Business rules:

- User harus login.
- User ID berasal dari access token.
- File gambar dihapus dari Supabase Storage bucket `profile-images`.
- Setelah penghapusan Storage berhasil, `profileImagePath` pada database diubah menjadi `null`.
- Jika penghapusan Storage gagal, endpoint mengembalikan `500 Internal Server Error` dan path database tetap tidak berubah.
- Jika penghapusan Storage berhasil tetapi update database gagal, endpoint mencatat error dan mengembalikan `500 Internal Server Error`. Referensi database dapat menunjuk file yang sudah tidak ada; file yang telah terhapus tidak dapat di-rollback.

Possible errors:

| Status | Kondisi                                      |
| ------ | -------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia |
| 404    | User atau foto profil tidak ditemukan        |
| 500    | Internal server error                        |

## 8. Comment Endpoints

### POST `/comments/articles/:articleId`

Membuat komentar pada artikel.

Access: Authenticated.

Request:

```json
{
  "content": "Artikel ini memberikan perspektif yang menarik."
}
```

Success: `201 Created`.

Response:

```json
{
  "success": true,
  "message": "Comment created successfully",
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "articleId": "uuid",
    "content": "Artikel ini memberikan perspektif yang menarik.",
    "createdAt": "2026-11-08T10:00:00.000Z",
    "updatedAt": "2026-11-08T10:00:00.000Z",
    "author": {
      "id": "uuid",
      "name": "Example User",
      "username": "example"
    },
    "article": {
      "id": "uuid",
      "title": "Example Article",
      "slug": "example-article"
    }
  }
}
```

Business rules:

- User harus login.
- Article ID berasal dari URL.
- User ID berasal dari access token.
- Artikel harus berstatus `PUBLISHED`.
- Content tidak boleh kosong.
- Maksimal content adalah 5000 karakter.

Possible errors:

| Status | Kondisi                                               |
| ------ | ----------------------------------------------------- |
| 400    | Body tidak valid atau content tidak memenuhi validasi |
| 401    | Tidak ada access token atau token tidak valid         |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan     |
| 500    | Internal server error                                 |

### GET `/comments/articles/:articleId`

Mendapatkan daftar komentar pada artikel.

Access: Public.

Query parameters:

| Parameter | Default | Keterangan                               |
| --------- | ------: | ---------------------------------------- |
| `page`    |       1 | Nomor halaman                            |
| `limit`   |      10 | Jumlah komentar per halaman, maksimal 50 |

Contoh:

```http
GET /comments/articles/{articleId}?page=1&limit=10
```

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "articleId": "uuid",
      "content": "Artikel yang menarik.",
      "createdAt": "2026-11-08T10:00:00.000Z",
      "updatedAt": "2026-11-08T10:00:00.000Z",
      "author": {
        "id": "uuid",
        "name": "Example User",
        "username": "example"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

Business rules:

- Tidak membutuhkan access token.
- Artikel harus berstatus `PUBLISHED`.
- Komentar diurutkan berdasarkan `createdAt DESC`.
- Komentar ditampilkan dengan informasi author.
- Jika belum ada komentar, `data` berupa array kosong.

Possible errors:

- `400 Bad Request`: parameter pagination tidak valid.
- `404 Not Found`: artikel tidak ditemukan atau belum dipublikasikan.

### PUT `/comments/:commentId`

Memperbarui komentar milik user.

Access: Comment Owner.

Request:

```json
{
  "content": "Saya sudah memperbarui komentar ini."
}
```

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Comment updated successfully",
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "articleId": "uuid",
    "content": "Saya sudah memperbarui komentar ini.",
    "createdAt": "2026-11-08T10:00:00.000Z",
    "updatedAt": "2026-11-08T10:05:00.000Z",
    "author": {
      "id": "uuid",
      "name": "Example User",
      "username": "example"
    }
  }
}
```

Business rules:

- User harus login.
- Hanya pemilik komentar yang dapat mengubah komentar.
- Update hanya diizinkan dalam 15 menit sejak komentar dibuat.
- Pengguna dapat mengubah komentar berkali-kali selama batas waktu belum terlewati.
- Batas waktu dihitung dari `createdAt`, bukan `updatedAt`.
- Content tidak boleh kosong.
- Maksimal content adalah 5000 karakter.

Possible errors:

| Status | Kondisi                                        |
| ------ | ---------------------------------------------- |
| 400    | Request body atau content tidak valid          |
| 401    | Access token tidak valid atau tidak tersedia   |
| 403    | Batas waktu edit 15 menit telah terlewati      |
| 404    | Komentar tidak ditemukan atau bukan milik user |

### DELETE `/comments/:commentId`

Menghapus komentar milik user.

Access: Comment Owner.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Comment deleted successfully",
  "data": {
    "id": "uuid"
  }
}
```

Business rules:

- User harus login.
- Hanya pemilik komentar yang dapat menghapus komentar.
- Penghapusan dapat dilakukan kapan saja.
- Tidak ada batas waktu 15 menit untuk penghapusan.
- Komentar yang sudah dihapus tidak dapat dihapus kembali.

Possible errors:

| Status | Kondisi                                        |
| ------ | ---------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia   |
| 404    | Komentar tidak ditemukan atau bukan milik user |
| 500    | Internal server error                          |

## 9. Like Endpoints

### POST `/likes/articles/:articleId`

Memberikan like pada artikel.

Access: Authenticated.

Request body tidak diperlukan.

Success: `201 Created`.

Response:

```json
{
  "success": true,
  "message": "Article liked successfully",
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "articleId": "uuid",
    "createdAt": "2026-11-09T10:00:00.000Z"
  }
}
```

Business rules:

- User harus login.
- User ID berasal dari access token.
- Article ID berasal dari URL parameter.
- Artikel harus berstatus `PUBLISHED`.
- Satu user hanya dapat memberikan satu like pada artikel yang sama.
- Like duplikat menghasilkan `409 Conflict`.

Possible errors:

| Status | Kondisi                                           |
| ------ | ------------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia      |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan |
| 409    | User sudah memberikan like pada artikel tersebut  |
| 500    | Internal server error                             |

### DELETE `/likes/articles/:articleId`

Menghapus like dari artikel.

Access: Authenticated.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Article unliked successfully",
  "data": {
    "articleId": "uuid",
    "isLiked": false
  }
}
```

Business rules:

- User harus login.
- User ID berasal dari access token.
- Artikel harus berstatus `PUBLISHED`.
- User hanya dapat menghapus like miliknya sendiri.
- Jika user belum memberikan like, request tetap berhasil.
- Operasi unlike bersifat idempotent.

Possible errors:

| Status | Kondisi                                           |
| ------ | ------------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia      |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan |
| 500    | Internal server error                             |

### GET `/likes/articles/:articleId`

Mendapatkan jumlah like pada artikel.

Access: Public.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": {
    "articleId": "uuid",
    "totalLikes": 10
  }
}
```

Business rules:

- Tidak membutuhkan access token.
- Artikel harus berstatus `PUBLISHED`.
- Mengembalikan jumlah seluruh like pada artikel.
- Jika belum ada like, `totalLikes` bernilai `0`.

Possible errors:

| Status | Kondisi                                           |
| ------ | ------------------------------------------------- |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan |
| 500    | Internal server error                             |

### GET `/likes/articles/:articleId/me`

Mengecek apakah user yang sedang login sudah memberikan like pada artikel.

Access: Authenticated.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": {
    "articleId": "uuid",
    "isLiked": true
  }
}
```

Business rules:

- Membutuhkan access token.
- Status like diperiksa berdasarkan kombinasi user ID dan article ID.
- Mengembalikan `isLiked: true` jika user sudah memberikan like.
- Mengembalikan `isLiked: false` jika user belum memberikan like.
- Artikel harus berstatus `PUBLISHED`.

Possible errors:

| Status | Kondisi                                           |
| ------ | ------------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia      |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan |
| 500    | Internal server error                             |

## 10. Bookmark Endpoints

### POST `/bookmarks/articles/:articleId`

Menyimpan artikel ke bookmark.

Access: Authenticated.

Request body tidak diperlukan.

Success: `201 Created`.

Response:

```json
{
  "success": true,
  "message": "Article bookmarked successfully",
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "articleId": "uuid",
    "createdAt": "2026-11-13T10:00:00.000Z"
  }
}
```

Business rules:

- User harus login.
- User ID berasal dari access token.
- Article ID berasal dari URL parameter.
- Artikel harus berstatus `PUBLISHED`.
- Satu user hanya dapat menyimpan satu bookmark pada artikel yang sama.
- Bookmark duplikat menghasilkan `409 Conflict`.

Possible errors:

| Status | Kondisi                                           |
| ------ | ------------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia      |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan |
| 409    | User sudah menyimpan artikel tersebut             |
| 500    | Internal server error                             |

### DELETE `/bookmarks/articles/:articleId`

Menghapus bookmark dari artikel.

Access: Authenticated.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "message": "Bookmark removed successfully",
  "data": {
    "articleId": "uuid",
    "isBookmarked": false
  }
}
```

Business rules:

- User harus login.
- User ID berasal dari access token.
- Artikel harus berstatus `PUBLISHED`.
- User hanya dapat menghapus bookmark miliknya sendiri.
- Jika bookmark tidak ditemukan, request tetap berhasil.
- Operasi penghapusan bookmark bersifat idempotent.

Possible errors:

| Status | Kondisi                                           |
| ------ | ------------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia      |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan |
| 500    | Internal server error                             |

### GET `/bookmarks/my`

Mendapatkan daftar bookmark milik user yang sedang login.

Access: Authenticated.

Query parameters:

| Parameter | Default | Keterangan                               |
| --------- | ------: | ---------------------------------------- |
| `page`    |       1 | Nomor halaman                            |
| `limit`   |      10 | Jumlah bookmark per halaman, maksimal 50 |

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "articleId": "uuid",
      "createdAt": "2026-11-13T10:00:00.000Z",
      "article": {
        "id": "uuid",
        "userId": "uuid",
        "topicId": null,
        "title": "Example Article",
        "subtitle": "An introduction to the topic",
        "slug": "example-article",
        "contentMarkdown": "# Hello World",
        "coverImageUrl": null,
        "likeCount": 4,
        "commentCount": 2,
        "status": "PUBLISHED",
        "publishedAt": "2026-11-08T10:00:00.000Z",
        "createdAt": "2026-11-08T09:00:00.000Z",
        "updatedAt": "2026-11-08T10:00:00.000Z",
        "author": {
          "id": "uuid",
          "name": "Example User",
          "username": "example"
        },
        "topic": null
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

Business rules:

- User harus login.
- User hanya dapat melihat bookmark miliknya sendiri.
- Hanya artikel berstatus `PUBLISHED` yang ditampilkan.
- Daftar bookmark diurutkan berdasarkan `createdAt DESC`.
- Jika `page` atau `limit` tidak diberikan, nilainya default ke 1 dan 10.
- `page` dan `limit` harus berupa positive safe integer; nilai nol, negatif, non-numerik, desimal, atau di luar rentang safe integer ditolak.
- Maksimal `limit` adalah 50. Tidak ada batas maksimum `page`, tetapi offset `(page - 1) * limit` harus tetap safe integer.
- Data `article` pada setiap bookmark menyertakan `coverImageUrl`, `likeCount`, `commentCount`, `author`, dan `topic` (field `coverImagePath` dihilangkan).

Possible errors:

| Status | Kondisi                                                         |
| ------ | --------------------------------------------------------------- |
| 400    | Parameter pagination tidak valid atau offset tidak safe integer |
| 401    | Access token tidak valid atau tidak tersedia                    |
| 500    | Internal server error                                           |

### GET `/bookmarks/articles/:articleId`

Memeriksa status bookmark user pada artikel.

Access: Authenticated.

Request body tidak diperlukan.

Success: `200 OK`.

Response:

```json
{
  "success": true,
  "data": {
    "articleId": "uuid",
    "isBookmarked": true
  }
}
```

Business rules:

- User harus login.
- Status bookmark diperiksa berdasarkan kombinasi user ID dan article ID.
- Mengembalikan `isBookmarked: true` jika artikel sudah disimpan.
- Mengembalikan `isBookmarked: false` jika artikel belum disimpan.
- Artikel harus berstatus `PUBLISHED`.

Possible errors:

| Status | Kondisi                                           |
| ------ | ------------------------------------------------- |
| 401    | Access token tidak valid atau tidak tersedia      |
| 404    | Artikel tidak ditemukan atau belum dipublikasikan |
| 500    | Internal server error                             |

## 11. Error Response Convention

Format error umum:

```json
{
  "success": false,
  "message": "Human-readable error message"
}
```

HTTP status code yang digunakan:

| Status | Makna                                              |
| ------ | -------------------------------------------------- |
| 200    | Request berhasil                                   |
| 201    | Resource berhasil dibuat                           |
| 400    | Request atau input tidak valid                     |
| 401    | Authentication diperlukan atau token tidak valid   |
| 403    | Akses ditolak karena aturan bisnis atau permission |
| 404    | Resource tidak ditemukan atau bukan milik user     |
| 409    | Konflik data, misalnya unique constraint           |
| 429    | Request melebihi rate limit                        |
| 500    | Internal server error                              |

Parameter route bertipe UUID (`:articleId` selain endpoint `GET /articles/:articleId` yang juga menerima slug, serta `:commentId`) yang formatnya tidak valid mengembalikan `400 Bad Request`.

Backend tidak boleh mengekspos stack trace, detail SQL, secret, password hash, atau informasi internal lainnya pada production.

## 12. Current API Implementation Status

| Module   | Endpoint                        | Status      |
| -------- | ------------------------------- | ----------- |
| System   | Health Check (`GET /health`)    | Implemented |
| Auth     | Register                        | Implemented |
| Auth     | Login                           | Implemented |
| Auth     | Refresh                         | Implemented |
| Auth     | Logout                          | Implemented |
| Article  | Get Published Articles (Latest) | Implemented |
| Article  | Get Popular Articles            | Implemented |
| Article  | Get Featured Article            | Implemented |
| Article  | Get Trending Articles           | Implemented |
| Article  | Get Published Article Detail    | Implemented |
| Article  | Get My Articles                 | Implemented |
| Article  | Create Article                  | Implemented |
| Article  | Update Article                  | Implemented |
| Article  | Delete Article                  | Implemented |
| Article  | Upload Article Cover Image      | Implemented |
| Article  | Delete Article Cover Image      | Implemented |
| Topic    | List Topics                     | Implemented |
| Search   | Unified Search                  | Implemented |
| User     | Get My Profile                  | Implemented |
| User     | Update My Profile               | Implemented |
| User     | Get Recommended Authors         | Implemented |
| User     | Get Public Profile              | Implemented |
| User     | Get Published Author Articles   | Implemented |
| Comment  | Create Comment                  | Implemented |
| Comment  | Get Comments                    | Implemented |
| Comment  | Update Comment                  | Implemented |
| Comment  | Delete Comment                  | Implemented |
| Like     | Create Like                     | Implemented |
| Like     | Delete Like                     | Implemented |
| Like     | Get Like Count                  | Implemented |
| Like     | Get Like Status                 | Implemented |
| Bookmark | Create Bookmark                 | Implemented |
| Bookmark | Delete Bookmark                 | Implemented |
| Bookmark | Get My Bookmarks                | Implemented |
| Bookmark | Get Bookmark Status             | Implemented |
| User     | Upload Profile Image            | Implemented |
| User     | Delete Profile Image            | Implemented |

Status `Implemented` menunjukkan endpoint sudah dibuat dalam kode backend. Status tersebut belum berarti seluruh test case telah dijalankan dan dinyatakan lulus.

## 13. API Testing Notes

Pengujian backend API terdiri dari dua jenis: **automated test suite** (Node.js test runner) dan **pengujian manual / integrasi HTTP** (Postman, Thunder Client, atau browser).

### Automated Backend Tests

- **Lokasi file test:** `backend/tests/*.test.js` (11 file test).
- **Perintah menjalankan:**

```bash
cd backend && npm test
```

- **Jumlah test terverifikasi:** **79 test cases** dalam **15 suites** (menggunakan `node --test tests/*.test.js` dengan mock Prisma/Storage/auth sesuai cakupan masing-masing file):
  - `article.delete.test.js` — penghapusan artikel, cleanup Storage, proteksi ownership, path traversal.
  - `article.ranking.test.js` — pagination, popular ranking, trending 7 hari, filter `topicId`, wildcard escaping, dan formatter `coverImageUrl`/`likeCount`/`commentCount`.
  - `auth.profile-image.test.js` — field `profileImageUrl` pada register, login, dan refresh.
  - `auth.rate-limit.test.js` — batas rate limit independen per endpoint auth dan response `429`.
  - `bookmark.pagination.test.js` — pagination `GET /bookmarks/my` dan validasi parameter.
  - `image.validation.test.js` — validasi buffer, kompresi Sharp ke WebP, dan penanganan error upload.
  - `production.readiness.test.js` — `GET /health`, validasi CSRF Origin (`verifyTrustedOrigin`), dan flag refresh cookie dev vs production.
  - `recommended-authors.test.js` — `GET /users/recommended` (maks 5 penulis, urutan stabil, kasus kosong).
  - `topics.api.test.js` — `GET /topics`, `publishedArticleCount`, urutan stabil, dan error forwarding.
  - `user.profile.test.js` — `/users/me`, `PATCH /users/me`, validasi & normalisasi username, profil publik, artikel penulis, hasil search `profileImageUrl`, serta upload/replace/delete foto profil.
  - `uuid.validation.test.js` — validasi UUID pada route parameter lintas modul (`articles`, `comments`, `likes`, `bookmarks`).

_(Catatan: automated test suite belum mencakup seluruh skenario end-to-end seperti alur penuh CRUD komentar/like terhadap database nyata; skenario tersebut tetap diverifikasi melalui pengujian manual/integrasi HTTP.)_

### Manual & Integration API Testing

Pengujian manual dan integrasi live (melalui Postman, Thunder Client, atau Vite proxy) mencakup:

- Validasi request body dan query parameters.
- Authentication, refresh token rotation, dan reuse detection.
- Authorization dan ownership.
- Resource not found (`404`) dan konflik duplikat (`409`).
- Pagination, sorting, filter topik, dan unified search.
- Upload, penggantian, dan penghapusan gambar terhadap Supabase Storage aktual.
- Konsistensi HTTP status code (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, `500`; backend tidak menggunakan `422`).
