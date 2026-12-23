# 06: Database

## 1. Database Overview

Aplikasi menggunakan PostgreSQL melalui Supabase.

Prisma ORM 6.19.3 digunakan untuk:

- Mendefinisikan database schema (`backend/prisma/schema.prisma`).
- Mengelola relasi, constraint, dan index.
- Menjalankan database query melalui Prisma Client (`backend/src/config/prisma.js`).
- Membuat dan menerapkan migration (`backend/prisma/migrations/`).
- Menjalankan database seeding untuk lingkungan development/QA (`backend/prisma/seed.js`).

Database menjadi sumber utama data aplikasi. Seluruh akses database dari frontend dilakukan melalui Express REST API.

## 2. Tables and Model Mapping

Database aplikasi memiliki tujuh tabel yang dipetakan dari model Prisma menggunakan `@@map`:

| Model Prisma   | Nama Tabel (`@@map`) | Fungsi                                   |
| -------------- | -------------------- | ---------------------------------------- |
| `User`         | `users`              | Akun dan profil pengguna                 |
| `Topic`        | `topics`             | Topik artikel                            |
| `Article`      | `articles`           | Konten artikel dan status publikasi      |
| `Comment`      | `comments`           | Komentar pengguna pada artikel           |
| `Like`         | `likes`              | Like pengguna pada artikel               |
| `Bookmark`     | `bookmarks`          | Bookmark artikel pengguna                |
| `RefreshToken` | `refresh_tokens`     | Hash refresh token dan status pencabutan |

Enum yang didefinisikan pada schema:

```prisma
enum ArticleStatus {
  DRAFT
  PUBLISHED
}
```

## 3. Main Relationships

```text
users 1 ─── * articles
users 1 ─── * comments
users 1 ─── * likes
users 1 ─── * bookmarks
users 1 ─── * refresh_tokens

topics 1 ─── * articles

articles 1 ─── * comments
articles 1 ─── * likes
articles 1 ─── * bookmarks
```

Keterangan:

- Satu user dapat memiliki banyak artikel, komentar, like, bookmark, dan refresh token.
- Satu topic dapat digunakan oleh banyak artikel.
- Satu artikel dapat memiliki banyak komentar, like, dan bookmark.
- Artikel dapat tidak memiliki topic karena relasi `topicId` bersifat opsional (`nullable`).

## 4. Schema Details and Constraints

### Users (`users`)

| Field Prisma       | Kolom (`@map`)       | Tipe PostgreSQL | Nullable | Default / Constraint             |
| ------------------ | -------------------- | --------------- | -------- | -------------------------------- |
| `id`               | `id`                 | `UUID`          | Tidak    | PK, `@default(uuid())`           |
| `name`             | `name`               | `TEXT`          | Tidak    | -                                |
| `username`         | `username`           | `TEXT`          | Tidak    | `UNIQUE`                         |
| `email`            | `email`              | `TEXT`          | Tidak    | `UNIQUE`                         |
| `passwordHash`     | `password_hash`      | `TEXT`          | Tidak    | Hash bcrypt (bukan plaintext)    |
| `bio`              | `bio`                | `TEXT`          | Ya       | -                                |
| `profileImagePath` | `profile_image_path` | `TEXT`          | Ya       | Storage path di `profile-images` |
| `createdAt`        | `created_at`         | `TIMESTAMP(3)`  | Tidak    | `@default(now())`                |
| `updatedAt`        | `updated_at`         | `TIMESTAMP(3)`  | Tidak    | `@updatedAt`                     |

### Topics (`topics`)

| Field Prisma | Kolom (`@map`) | Tipe PostgreSQL | Nullable | Default / Constraint   |
| ------------ | -------------- | --------------- | -------- | ---------------------- |
| `id`         | `id`           | `UUID`          | Tidak    | PK, `@default(uuid())` |
| `name`       | `name`         | `TEXT`          | Tidak    | `UNIQUE`               |
| `slug`       | `slug`         | `TEXT`          | Tidak    | `UNIQUE`               |
| `createdAt`  | `created_at`   | `TIMESTAMP(3)`  | Tidak    | `@default(now())`      |

### Articles (`articles`)

| Field Prisma      | Kolom (`@map`)     | Tipe PostgreSQL | Nullable | Default / Constraint                    |
| ----------------- | ------------------ | --------------- | -------- | --------------------------------------- |
| `id`              | `id`               | `UUID`          | Tidak    | PK, `@default(uuid())`                  |
| `userId`          | `user_id`          | `UUID`          | Tidak    | FK → `users.id` (`ON DELETE CASCADE`)   |
| `topicId`         | `topic_id`         | `UUID`          | Ya       | FK → `topics.id` (`ON DELETE SET NULL`) |
| `title`           | `title`            | `VARCHAR(255)`  | Tidak    | Maksimal 255 karakter                   |
| `subtitle`        | `subtitle`         | `VARCHAR(200)`  | Ya       | Maksimal 200 karakter                   |
| `slug`            | `slug`             | `TEXT`          | Tidak    | `UNIQUE`                                |
| `contentMarkdown` | `content_markdown` | `TEXT`          | Tidak    | Konten Markdown                         |
| `coverImagePath`  | `cover_image_path` | `TEXT`          | Ya       | Storage path di `article-images`        |
| `status`          | `status`           | `ArticleStatus` | Tidak    | `@default(DRAFT)`                       |
| `publishedAt`     | `published_at`     | `TIMESTAMP(3)`  | Ya       | Diisi saat `PUBLISHED`                  |
| `createdAt`       | `created_at`       | `TIMESTAMP(3)`  | Tidak    | `@default(now())`                       |
| `updatedAt`       | `updated_at`       | `TIMESTAMP(3)`  | Tidak    | `@updatedAt`                            |

### Comments (`comments`)

| Field Prisma | Kolom (`@map`) | Tipe PostgreSQL | Nullable | Default / Constraint                     |
| ------------ | -------------- | --------------- | -------- | ---------------------------------------- |
| `id`         | `id`           | `UUID`          | Tidak    | PK, `@default(uuid())`                   |
| `userId`     | `user_id`      | `UUID`          | Tidak    | FK → `users.id` (`ON DELETE CASCADE`)    |
| `articleId`  | `article_id`   | `UUID`          | Tidak    | FK → `articles.id` (`ON DELETE CASCADE`) |
| `content`    | `content`      | `TEXT`          | Tidak    | Tidak ada unique `(user_id, article_id)` |
| `createdAt`  | `created_at`   | `TIMESTAMP(3)`  | Tidak    | `@default(now())`                        |
| `updatedAt`  | `updated_at`   | `TIMESTAMP(3)`  | Tidak    | `@updatedAt`                             |

### Likes (`likes`) dan Bookmarks (`bookmarks`)

Kedua tabel memiliki struktur kolom dan constraint yang identik:

| Field Prisma | Kolom (`@map`) | Tipe PostgreSQL | Nullable | Default / Constraint                     |
| ------------ | -------------- | --------------- | -------- | ---------------------------------------- |
| `id`         | `id`           | `UUID`          | Tidak    | PK, `@default(uuid())`                   |
| `userId`     | `user_id`      | `UUID`          | Tidak    | FK → `users.id` (`ON DELETE CASCADE`)    |
| `articleId`  | `article_id`   | `UUID`          | Tidak    | FK → `articles.id` (`ON DELETE CASCADE`) |
| `createdAt`  | `created_at`   | `TIMESTAMP(3)`  | Tidak    | `@default(now())`                        |

Unique constraint: pasangan `(user_id, article_id)` bersifat `UNIQUE` pada masing-masing tabel (`@@unique([userId, articleId])`), sehingga satu user hanya dapat memiliki satu like dan satu bookmark untuk artikel yang sama.

### Refresh Tokens (`refresh_tokens`)

| Field Prisma | Kolom (`@map`) | Tipe PostgreSQL  | Nullable | Default / Constraint                  |
| ------------ | -------------- | ---------------- | -------- | ------------------------------------- |
| `id`         | `id`           | `UUID`           | Tidak    | PK, `@default(uuid())`                |
| `userId`     | `user_id`      | `UUID`           | Tidak    | FK → `users.id` (`ON DELETE CASCADE`) |
| `tokenHash`  | `token_hash`   | `VARCHAR(255)`   | Tidak    | `UNIQUE`, SHA-256 hash refresh token  |
| `expiresAt`  | `expires_at`   | `TIMESTAMPTZ(6)` | Tidak    | Waktu kedaluwarsa token               |
| `revokedAt`  | `revoked_at`   | `TIMESTAMPTZ(6)` | Ya       | Timestamp pencabutan token            |
| `createdAt`  | `created_at`   | `TIMESTAMPTZ(6)` | Tidak    | `@default(now())`                     |

## 5. Database Indexes

Seluruh index yang didefinisikan pada `backend/prisma/schema.prisma`:

### Non-Unique Indexes (`@@index`)

| Model          | Nama Tabel       | Kolom Index (`Prisma` / SQL)                        | Tujuan Utama                                              |
| -------------- | ---------------- | --------------------------------------------------- | --------------------------------------------------------- |
| `Article`      | `articles`       | `[userId]` (`user_id`)                              | Query daftar artikel milik penulis                        |
| `Article`      | `articles`       | `[topicId]` (`topic_id`)                            | Filter artikel berdasarkan topik & hitung artikel topik   |
| `Article`      | `articles`       | `[status, publishedAt]` (`status, published_at`)    | Feed artikel `PUBLISHED` terurut berdasarkan waktu terbit |
| `Comment`      | `comments`       | `[userId]` (`user_id`)                              | Lookup komentar milik user                                |
| `Comment`      | `comments`       | `[articleId, createdAt]` (`article_id, created_at`) | Daftar komentar artikel terurut berdasarkan waktu dibuat  |
| `Like`         | `likes`          | `[articleId]` (`article_id`)                        | Hitung jumlah like dan agregasi ranking artikel           |
| `Bookmark`     | `bookmarks`      | `[articleId]` (`article_id`)                        | Agregasi ranking artikel berdasarkan bookmark             |
| `RefreshToken` | `refresh_tokens` | `[userId]` (`user_id`)                              | Pencabutan seluruh sesi aktif user saat reuse terdeteksi  |
| `RefreshToken` | `refresh_tokens` | `[expiresAt]` (`expires_at`)                        | Identifikasi dan pembersihan token kedaluwarsa            |

### Unique Indexes (`@unique` / `@@unique`)

| Model          | Nama Tabel       | Kolom Unique            |
| -------------- | ---------------- | ----------------------- |
| `User`         | `users`          | `username`, `email`     |
| `Topic`        | `topics`         | `name`, `slug`          |
| `Article`      | `articles`       | `slug`                  |
| `Like`         | `likes`          | `(user_id, article_id)` |
| `Bookmark`     | `bookmarks`      | `(user_id, article_id)` |
| `RefreshToken` | `refresh_tokens` | `token_hash`            |

## 6. Delete Behavior and Referential Integrity

Relasi foreign key menggunakan aturan berikut (semua `ON UPDATE CASCADE`):

| Relationship          | On Delete |
| --------------------- | --------- |
| User → Articles       | Cascade   |
| User → Comments       | Cascade   |
| User → Likes          | Cascade   |
| User → Bookmarks      | Cascade   |
| User → Refresh Tokens | Cascade   |
| Topic → Articles      | Set Null  |
| Article → Comments    | Cascade   |
| Article → Likes       | Cascade   |
| Article → Bookmarks   | Cascade   |

Konsekuensi:

- Menghapus user juga menghapus artikel, komentar, like, bookmark, dan refresh token miliknya.
- Menghapus artikel juga menghapus komentar, like, dan bookmark yang terkait.
- Menghapus topic tidak menghapus artikel; `topic_id` pada artikel terkait menjadi `NULL`.

Penghapusan record melalui foreign key cascade tidak otomatis menghapus file dari Supabase Storage. Penghapusan file fisik ditangani secara terpisah oleh backend agar tidak meninggalkan orphaned file.

## 7. Domain Business Rules on Database Entities

### Profile Image (`users.profile_image_path`)

1. Foto profil disimpan sebagai file pada Supabase Storage bucket `profile-images`.
2. Database hanya menyimpan storage path pada kolom `profile_image_path`, bukan URL publik atau binary image.
3. `profile_image_path` bersifat nullable sehingga pengguna dapat memiliki akun tanpa foto profil.
4. Gambar diproses oleh backend menggunakan Sharp dan dikonversi menjadi WebP dengan ukuran maksimal 1 MB dan dimensi maksimal 512 × 512 piksel.
5. Penggantian foto profil memperbarui storage path dengan path gambar baru; penghapusan mengubah `profile_image_path` menjadi `NULL`.

### Article Cover Image (`articles.cover_image_path`)

1. Cover image menggunakan bucket `article-images` dan kolom `cover_image_path` bersifat nullable.
2. Gambar diproses oleh backend menggunakan Sharp dan dikonversi menjadi WebP dengan ukuran maksimal 1 MB serta dimensi maksimal 1600 × 1200 piksel.

### Comment Rules

1. Komentar hanya dapat dibuat oleh user terautentikasi pada artikel berstatus `PUBLISHED`.
2. Isi komentar tidak boleh kosong dan maksimal 5000 karakter.
3. Komentar publik diurutkan berdasarkan `created_at DESC`.
4. Update hanya dapat dilakukan oleh pemilik komentar dalam 15 menit sejak `created_at` (batas waktu tidak diperpanjang saat diedit).
5. Delete hanya dapat dilakukan oleh pemilik komentar dan tidak dibatasi waktu.

### Like Rules

1. Like hanya dapat diberikan oleh user terautentikasi pada artikel berstatus `PUBLISHED`.
2. Unique constraint `(user_id, article_id)` mencegah duplikasi like; duplikasi mengembalikan `409 Conflict`.
3. Penghapusan like bersifat idempotent (mengembalikan `isLiked: false` meski record belum ada).
4. Jumlah like artikel dapat diakses secara publik, sedangkan status like milik user memerlukan autentikasi.

### Bookmark Rules

1. Bookmark hanya dapat dibuat oleh user terautentikasi pada artikel berstatus `PUBLISHED`.
2. Unique constraint `(user_id, article_id)` mencegah duplikasi bookmark; duplikasi mengembalikan `409 Conflict`.
3. Penghapusan bookmark bersifat idempotent (mengembalikan `isBookmarked: false`).
4. Daftar bookmark hanya dapat diakses pemiliknya, hanya menampilkan artikel `PUBLISHED`, diurutkan `created_at DESC`, dengan pagination default `page = 1`, `limit = 10`, dan maksimal `limit = 50`.

### Refresh Token Rules

- Refresh token tidak disimpan dalam bentuk plaintext; database hanya menyimpan SHA-256 hash pada `token_hash`.
- Saat rotasi, token lama dicabut (`revoked_at` diisi) dan record token baru dibuat. Penggunaan kembali token yang sudah dicabut memicu pencabutan sesi aktif milik user tersebut.

## 8. Prisma and Supabase Connection URLs

Environment variables:

- `DATABASE_URL`: connection string runtime (umumnya melalui Transaction Pooler port 6543).
- `DIRECT_URL`: direct connection string untuk kebutuhan migration (umumnya port 5432).

Pada konfigurasi Prisma 6 saat ini:

- `backend/prisma/schema.prisma` menggunakan `url = env("DATABASE_URL")` dan `directUrl = env("DIRECT_URL")`.
- `backend/prisma.config.ts` mengarahkan datasource CLI/migration ke `env("DIRECT_URL")`, path migration ke `prisma/migrations`, serta perintah seed ke `node prisma/seed.js`.

Jangan commit connection string atau credential asli ke repository.

## 9. Database Security and Responsibility Boundaries

### Row Level Security (RLS)

RLS diaktifkan pada tabel aplikasi di Supabase dan privilege akses langsung untuk role `anon` dan `authenticated` dicabut.

Backend menggunakan koneksi database dengan privilege tinggi sehingga dapat melewati kebijakan RLS. Karena itu, RLS bukan pengganti authorization di backend.

### Batas Tanggung Jawab Prisma vs Supabase

| Aspek                | Tanggung Jawab Supabase                                     | Tanggung Jawab Backend (Express + Prisma)                          |
| -------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| Infrastruktur & Data | Managed PostgreSQL, RLS, dan object storage buckets         | Schema modeling, migration, query terparameterisasi via Prisma     |
| Akses & Keamanan     | Memblokir akses langsung browser (`anon`/`authenticated`)   | Verifikasi JWT, ownership check, validasi input, dan rate limiting |
| Integritas Data      | Menegakkan PK, FK, `UNIQUE`, `CHECK`, dan cascade SQL       | Menegakkan aturan bisnis (edit 15 menit, status `PUBLISHED`, dll.) |
| File Gambar          | Menyimpan file fisik di `article-images` & `profile-images` | Validasi & kompresi Sharp, sinkronisasi path DB ↔ Storage, cleanup |

Frontend tidak boleh mengakses tabel PostgreSQL secara langsung melalui Supabase Client.

## 10. Migrations

### Riwayat Migration Aktual (`backend/prisma/migrations/`)

| Migration                                                             | Perubahan Utama                                                                                                                                                                  |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261106115203_init`                                                 | Membuat enum `ArticleStatus` serta tabel awal `users`, `categories`, `articles`, `comments`, `likes`, `bookmarks`, beserta seluruh FK dan index awalnya                          |
| `20261106152732_add_refresh_tokens`                                   | Menambahkan tabel `refresh_tokens` dengan unique `token_hash`, index `user_id` & `expires_at`, dan FK cascade ke `users`                                                         |
| `20261113214612_add_user_profile_image_path`                          | Menambahkan kolom nullable `profile_image_path` pada tabel `users`                                                                                                               |
| `20261210233711_rename_categories_to_topics_and_add_article_subtitle` | Mengganti nama tabel `categories` → `topics`, kolom `articles.category_id` → `topic_id`, menyesuaikan nama constraint & index, dan menambah `articles.subtitle` (`VARCHAR(200)`) |

### Migration Policy

- Setiap perubahan schema harus memiliki migration bernama dan di-commit bersama perubahan kode.
- Jangan mengubah file migration yang sudah diterapkan di environment bersama; buat migration baru untuk perubahan berikutnya.
- Jalankan `npx prisma validate` dan `npx prisma generate` setiap kali `schema.prisma` berubah.
- Gunakan `npx prisma migrate dev` di development dan `npx prisma migrate deploy` di production.

## 11. Seed Data (Development & QA)

Script seed tersedia di `backend/prisma/seed.js` dan terdaftar pada `backend/package.json` serta `backend/prisma.config.ts`.

### Cara Menjalankan Seed

Dari direktori `backend/`:

```bash
npm run seed
```

Script secara otomatis menolak eksekusi apabila `NODE_ENV=production` untuk mencegah pengisian data QA ke database production.

### Dataset yang Dibuat

1. **Akun QA (4 akun)** — seluruh akun menggunakan password QA seragam yang didefinisikan pada `SEED_PASSWORD` di `backend/prisma/seed.js` dan di-hash dengan bcrypt (12 rounds), dengan `profileImagePath: null`:

   | Nama          | Username        | Email                       |
   | ------------- | --------------- | --------------------------- |
   | Arya Pratama  | `arya_qa`       | `arya.qa@example.com`       |
   | Nabila Putri  | `nabila_writer` | `nabila.writer@example.com` |
   | Rafi Mahendra | `rafi_reader`   | `rafi.reader@example.com`   |
   | Dinda Safitri | `dinda_writer`  | `dinda.writer@example.com`  |

2. **Topik (5 topik):**
   - `Teknologi` (`teknologi`)
   - `Produktivitas` (`produktivitas`)
   - `Pendidikan` (`pendidikan`)
   - `Gaya Hidup` (`gaya-hidup`)
   - `Kreativitas` (`kreativitas`)

3. **Artikel (22 artikel):**
   - **15 artikel `PUBLISHED`** dengan `publishedAt` realistis di masa lalu (rentang 1 hingga 22 hari sebelum waktu eksekusi seed untuk menguji fitur latest, popular, dan trending 7 hari) dan `coverImagePath: null`.
   - **7 artikel `DRAFT`** dengan `publishedAt: null` dan `coverImagePath: null`.

4. **Interaksi (hanya pada 15 artikel `PUBLISHED`):**
   - **44 likes** (mematuhi `@@unique([userId, articleId])`, maksimal 4 like per artikel dari 4 akun QA).
   - **27 bookmarks** (mematuhi `@@unique([userId, articleId])`).
   - **31 comments** dengan variasi timestamp untuk pengujian urutan dan tampilan diskusi.

### Mekanisme Idempotency

Seluruh operasi seed berjalan dalam satu `prisma.$transaction(..., { timeout: 60000 })` tanpa menggunakan `deleteMany`, `truncate`, atau reset database:

- **Users:** `tx.user.upsert({ where: { email } })` (memperbarui `name`, `username`, `bio` tanpa menimpa `passwordHash` akun yang sudah ada).
- **Topics:** `tx.topic.upsert({ where: { slug } })`.
- **Articles:** `tx.article.upsert({ where: { slug } })`.
- **Likes & Bookmarks:** `createMany({ data, skipDuplicates: true })` memanfaatkan unique constraint `(user_id, article_id)`.
- **Comments:** Mengambil komentar yang sudah ada pada artikel target lalu memfilter berdasarkan kombinasi `userId|articleId|content` sebelum menyisipkan komentar yang belum ada, sehingga eksekusi ulang tidak menciptakan komentar duplikat.

Gunakan `backend/prisma/schema.prisma`, `backend/prisma/migrations/`, dan `backend/prisma/seed.js` sebagai sumber kebenaran utama struktur database.
