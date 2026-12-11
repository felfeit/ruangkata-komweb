# 06: Database

## 1. Database Overview

Aplikasi menggunakan PostgreSQL melalui Supabase.

Prisma ORM 6.19.3 digunakan untuk:

- Mendefinisikan database schema.
- Mengelola relasi dan constraint.
- Menjalankan database query.
- Membuat dan menerapkan migration.
- Menghasilkan Prisma Client.

Database menjadi sumber utama data aplikasi. Seluruh akses database dari frontend dilakukan melalui Express REST API.

## 2. Tables

Database aplikasi memiliki enam tabel utama dan satu tabel tambahan untuk manajemen refresh token.

| Table            | Fungsi                                   |
| ---------------- | ---------------------------------------- |
| `users`          | Akun dan profil pengguna                 |
| `topics`         | Topik artikel                            |
| `articles`       | Konten artikel dan status publikasi      |
| `comments`       | Komentar pengguna pada artikel           |
| `likes`          | Like pengguna pada artikel               |
| `bookmarks`      | Bookmark artikel pengguna                |
| `refresh_tokens` | Hash refresh token dan status pencabutan |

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

- Satu user dapat memiliki banyak artikel.
- Satu user dapat membuat banyak komentar.
- Satu user dapat memberikan banyak like dan bookmark.
- Satu user dapat memiliki banyak refresh token.
- Satu topic dapat digunakan oleh banyak artikel.
- Satu artikel dapat memiliki banyak komentar, like, dan bookmark.
- Artikel dapat tidak memiliki topic karena relasi topic bersifat opsional.

## 4. Important Constraints

### Users

- `id`: UUID primary key.
- `username`: unique.
- `email`: unique.
- `profile_image_path`: nullable storage path foto profil pengguna.

### Topics

- `id`: UUID primary key.
- `name`: unique.
- `slug`: unique.

### Articles

- `id`: UUID primary key.
- `user_id`: foreign key ke `users.id`.
- `topic_id`: nullable foreign key ke `topics.id`.
- `slug`: unique.
- `title`: maksimal 255 karakter.
- `subtitle`: nullable, maksimal 200 karakter.
- `status`: enum `DRAFT` atau `PUBLISHED`.

### Comments

- `id`: UUID primary key.
- `user_id`: foreign key ke `users.id`.
- `article_id`: foreign key ke `articles.id`.
- `content`: text.
- Tidak ada batasan unique pada pasangan user dan artikel karena seorang user boleh membuat beberapa komentar pada artikel yang sama.

### Likes and Bookmarks

- Primary key menggunakan UUID.
- `user_id`: foreign key ke `users.id`.
- `article_id`: foreign key ke `articles.id`.
- `created_at`: timestamp pembuatan record.
- Pasangan `(user_id, article_id)` memiliki unique constraint.
- `article_id` memiliki index untuk mendukung pencarian berdasarkan artikel.
- User hanya dapat memiliki satu like dan satu bookmark untuk artikel yang sama.

### Refresh Tokens

- `id`: UUID primary key.
- `user_id`: foreign key ke `users.id`.
- `token_hash`: unique.
- `expires_at`: waktu kedaluwarsa token.
- `revoked_at`: nullable timestamp pencabutan.

## 5. Delete Behavior and Referential Integrity

Relasi foreign key menggunakan aturan berikut:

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
- Menghapus topic tidak menghapus artikel. `topic_id` pada artikel terkait menjadi `NULL`.

Penghapusan record melalui foreign key cascade tidak otomatis menghapus file dari Supabase Storage. Penghapusan file fisik perlu ditangani secara terpisah oleh backend agar tidak meninggalkan orphaned file.

## 6. User Fields and Profile Image

Tabel `users` menyimpan informasi akun dan profil pengguna.

Field utama:

| Field                | Keterangan                           |
| -------------------- | ------------------------------------ |
| `id`                 | UUID pengguna                        |
| `name`               | Nama pengguna                        |
| `username`           | Username unik                        |
| `email`              | Email unik                           |
| `password_hash`      | Password yang sudah di-hash          |
| `bio`                | Deskripsi singkat pengguna           |
| `profile_image_path` | Path foto profil di Supabase Storage |
| `created_at`         | Waktu akun dibuat                    |
| `updated_at`         | Waktu data diperbarui                |

### Profile Image Rules

1. Foto profil disimpan sebagai file pada Supabase Storage bucket `profile-images`.
2. Database hanya menyimpan storage path pada kolom `profile_image_path`, bukan URL publik atau binary image.
3. `profile_image_path` bersifat nullable sehingga pengguna dapat memiliki akun tanpa foto profil.
4. Gambar diproses oleh backend menggunakan Sharp dan dikonversi menjadi WebP.
5. Ukuran hasil pemrosesan maksimal 1 MB dengan dimensi maksimal 512 × 512 piksel.
6. Penggantian foto profil memperbarui storage path dengan path gambar baru.
7. Penghapusan foto profil mengubah `profile_image_path` menjadi `NULL`.
8. User hanya dapat mengelola foto profil miliknya sendiri melalui backend.

Tidak diperlukan tabel khusus untuk foto profil karena setiap user hanya memiliki satu foto profil aktif.

## 7. Article Fields and Content

Artikel menyimpan konten utama dalam `content_markdown` bertipe text.

Status artikel menggunakan enum:

```prisma
enum ArticleStatus {
  DRAFT
  PUBLISHED
}
```

Field utama artikel:

| Field              | Keterangan                              |
| ------------------ | --------------------------------------- |
| `id`               | UUID artikel                            |
| `user_id`          | Pemilik artikel                         |
| `topic_id`         | Topik opsional                          |
| `title`            | Judul artikel, maksimal 255 karakter    |
| `subtitle`         | Subtitle artikel, maksimal 200 karakter |
| `slug`             | Identifier artikel yang unik            |
| `content_markdown` | Konten Markdown                         |
| `cover_image_path` | Path gambar cover di Storage            |
| `status`           | Status publikasi                        |
| `published_at`     | Waktu publikasi                         |
| `created_at`       | Waktu pembuatan                         |
| `updated_at`       | Waktu pembaruan                         |

Cover image menggunakan bucket `article-images` dan kolom `cover_image_path` bersifat nullable. Artikel dapat dibuat tanpa cover image.

Gambar diproses oleh backend menggunakan Sharp dan dikonversi menjadi WebP dengan ukuran maksimal 1 MB serta dimensi maksimal 1600 × 1200 piksel.

## 8. Comment Fields and Business Rules

Komentar disimpan pada tabel `comments`.

Field utama:

| Field        | Keterangan                |
| ------------ | ------------------------- |
| `id`         | UUID komentar             |
| `user_id`    | User pembuat komentar     |
| `article_id` | Artikel yang dikomentari  |
| `content`    | Isi komentar              |
| `created_at` | Waktu komentar dibuat     |
| `updated_at` | Waktu komentar diperbarui |

### Comment Rules

1. Komentar hanya dapat dibuat oleh user terautentikasi.
2. Komentar hanya dapat dibuat pada artikel berstatus `PUBLISHED`.
3. Isi komentar tidak boleh kosong.
4. Panjang maksimal komentar adalah 5000 karakter.
5. Komentar publik diurutkan berdasarkan `created_at DESC`.
6. Update hanya dapat dilakukan oleh pemilik komentar dalam 15 menit sejak `created_at`.
7. Batas waktu edit tidak diperpanjang ketika komentar diperbarui.
8. Delete hanya dapat dilakukan oleh pemilik komentar dan tidak dibatasi waktu.

Batas waktu edit 15 menit diterapkan pada service layer backend. Tidak diperlukan kolom tambahan karena waktu pembuatan sudah dicatat melalui `created_at`.

## 9. Like Fields and Business Rules

Like disimpan pada tabel `likes` untuk mencatat hubungan antara user dan artikel yang disukai.

Field utama:

| Field        | Keterangan                |
| ------------ | ------------------------- |
| `id`         | UUID record like          |
| `user_id`    | User yang memberikan like |
| `article_id` | Artikel yang disukai      |
| `created_at` | Waktu like dibuat         |

### Like Rules

1. Like hanya dapat diberikan oleh user terautentikasi.
2. Like hanya dapat diberikan pada artikel berstatus `PUBLISHED`.
3. Satu user hanya dapat memberikan satu like pada artikel yang sama.
4. Unique constraint pada pasangan `(user_id, article_id)` mencegah duplikasi like di tingkat database.
5. Backend mengembalikan `409 Conflict` jika user mencoba memberikan like pada artikel yang sudah disukai.
6. Penghapusan like hanya dapat dilakukan oleh user yang memiliki like tersebut.
7. Penghapusan like bersifat idempotent. Jika record like tidak ditemukan, request tetap berhasil dan status like dikembalikan sebagai `false`.
8. Jumlah like artikel dapat diakses secara publik, sedangkan status like milik user memerlukan autentikasi.

Validasi status artikel dan autentikasi diterapkan pada service layer dan middleware backend. Database menjaga integritas relasi dan mencegah duplikasi melalui foreign key serta unique constraint.

## 10. Bookmark Fields and Business Rules

Bookmark disimpan pada tabel `bookmarks` untuk mencatat hubungan antara user dan artikel yang disimpan.

Field utama:

| Field        | Keterangan                  |
| ------------ | --------------------------- |
| `id`         | UUID record bookmark        |
| `user_id`    | User yang menyimpan artikel |
| `article_id` | Artikel yang disimpan       |
| `created_at` | Waktu bookmark dibuat       |

### Bookmark Rules

1. Bookmark hanya dapat dibuat oleh user terautentikasi.
2. Bookmark hanya dapat dibuat pada artikel berstatus `PUBLISHED`.
3. Satu user hanya dapat memiliki satu bookmark pada artikel yang sama.
4. Unique constraint pada pasangan `(user_id, article_id)` mencegah duplikasi bookmark di tingkat database.
5. Backend mengembalikan `409 Conflict` jika user mencoba menyimpan artikel yang sudah di-bookmark.
6. Penghapusan bookmark hanya dapat dilakukan oleh user yang memiliki bookmark tersebut.
7. Penghapusan bookmark bersifat idempotent. Jika record bookmark tidak ditemukan, request tetap berhasil dan status bookmark dikembalikan sebagai `false`.
8. Daftar bookmark hanya dapat diakses oleh user yang bersangkutan.
9. Daftar bookmark hanya menampilkan artikel berstatus `PUBLISHED`.
10. Daftar bookmark menggunakan pagination dengan default `page = 1` dan `limit = 10`, serta maksimal `limit = 50`.
11. Daftar bookmark diurutkan berdasarkan waktu penyimpanan terbaru (`created_at DESC`).
12. Status bookmark milik user memerlukan autentikasi.

Validasi status artikel, autentikasi, dan kepemilikan bookmark diterapkan pada service layer dan middleware backend. Database menjaga integritas relasi dan mencegah duplikasi melalui foreign key serta unique constraint.

## 11. Refresh Token Storage

Tabel `refresh_tokens` digunakan untuk mengelola sesi autentikasi.

Field utama:

| Field        | Keterangan                 |
| ------------ | -------------------------- |
| `id`         | UUID record                |
| `user_id`    | Pemilik token              |
| `token_hash` | SHA-256 hash refresh token |
| `expires_at` | Waktu kedaluwarsa          |
| `revoked_at` | Waktu pencabutan, nullable |
| `created_at` | Waktu pembuatan record     |

Refresh token tidak disimpan dalam bentuk plaintext.

Ketika refresh token dirotasi, record token lama dicabut dan record baru dibuat. Backend juga mendeteksi penggunaan kembali token yang sudah dicabut.

## 12. Prisma and Supabase Connection URLs

Environment variables:

- `DATABASE_URL`: connection string untuk runtime.
- `DIRECT_URL`: connection string untuk kebutuhan migration.

Transaction Pooler umumnya menggunakan port 6543, sedangkan Direct Connection atau Session Pooler umumnya menggunakan port 5432.

Pada setup Prisma 6 saat ini:

- `schema.prisma` menggunakan `DATABASE_URL` sebagai URL datasource.
- `schema.prisma` menggunakan `DIRECT_URL` sebagai `directUrl`.
- `prisma.config.ts` mengarahkan migration ke `DIRECT_URL`.

Pastikan connection string sesuai konfigurasi Supabase dan file konfigurasi Prisma. Jangan commit connection string asli.

## 13. Row Level Security

RLS diaktifkan pada tabel aplikasi dan privilege tabel langsung untuk role `anon` dan `authenticated` dicabut sesuai konfigurasi Supabase.

Backend menggunakan koneksi database dengan privilege tinggi. Koneksi tersebut dapat melewati RLS.

Karena itu:

- Jangan pernah mengekspos credential database ke frontend.
- Terapkan authentication dan ownership check di Express.
- Terapkan kebijakan RLS dan revoke yang sama pada tabel baru bila diperlukan.
- Tinjau default privileges ketika menambah tabel atau sequence.
- Jangan menganggap RLS sebagai pengganti authorization di backend.

Express dan Prisma menjadi jalur akses database aplikasi.

## 14. Migration Policy

- Setiap perubahan schema harus memiliki migration bernama.
- Commit migration bersama perubahan kode.
- Jangan mengubah migration yang sudah diterapkan di environment bersama.
- Gunakan migration baru untuk perubahan schema berikutnya.
- Review SQL hasil generate sebelum menerapkan perubahan sensitif.
- Pastikan `schema.prisma`, migration, dan dokumentasi selalu konsisten.

## 15. Current Database Implementation

| Area                                                | Status             |
| --------------------------------------------------- | ------------------ |
| Users                                               | Schema implemented |
| User profile image path                             | Schema implemented |
| Topics                                              | Schema implemented |
| Articles                                            | Schema implemented |
| Article cover image path                            | Schema implemented |
| Article subtitle                                    | Schema implemented |
| Comments                                            | Schema implemented |
| Likes                                               | Schema implemented |
| Bookmarks                                           | Schema implemented |
| Refresh Tokens                                      | Schema implemented |
| Article relationships                               | Defined            |
| Comment relationships                               | Defined            |
| Like relationships                                  | Defined            |
| Cascade and SetNull behavior                        | Defined            |
| Profile image migration                             | Applied            |
| Categories to Topics and Article Subtitle Migration | Applied            |
| Initial database migration                          | Applied previously |

Gunakan `prisma/schema.prisma` dan folder `prisma/migrations/` sebagai sumber kebenaran untuk struktur database yang sebenarnya.
