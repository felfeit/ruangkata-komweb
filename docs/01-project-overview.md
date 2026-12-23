# 01: Project Overview

## 1. Project Introduction

RuangKata adalah platform publikasi dan berbagi tulisan berbasis web yang dikembangkan sebagai proyek full-stack akademik. Melalui RuangKata, pengguna dapat:

- Membaca dan menerbitkan artikel digital berbasis Markdown.
- Menjelajahi artikel berdasarkan topik.
- Menemukan artikel, penulis, dan topik melalui pencarian terpadu.
- Berinteraksi dengan tulisan melalui like, bookmark, dan komentar.
- Mengelola profil publik, foto profil, serta daftar tulisan (draf dan terbit) milik sendiri.

## 2. Background and Problem Statement

Menulis dan membagikan gagasan secara terstruktur membutuhkan ruang yang sederhana, bebas distraksi, dan mudah diakses oleh pembaca. Di sisi pengembangan, proyek ini dirancang untuk menjawab tantangan membangun aplikasi web full-stack modern secara kolaboratif: memisahkan antarmuka pengguna dan logika server, menjaga keamanan autentikasi serta kepemilikan data, mengelola konten Markdown secara aman, dan menyimpan file gambar secara terpisah dari basis data relasional.

## 3. Project Objectives

- Menyediakan media publikasi tulisan digital yang mudah digunakan untuk menulis, menyimpan draf, dan menerbitkan artikel.
- Mempermudah penemuan konten dan penulis melalui halaman jelajah topik, rekomendasi penulis, serta pencarian terpadu.
- Mendukung interaksi dasar yang terautentikasi antara pembaca dan penulis melalui komentar, like, dan bookmark.
- Menyediakan pengelolaan artikel dan profil pengguna yang terkontrol sesuai hak akses masing-masing pengguna.
- Menerapkan arsitektur full-stack modular dengan autentikasi JWT, akses basis data terpusat melalui ORM, serta penyimpanan gambar terintegrasi.

## 4. Target Users and Product Principles

### Target Users

- **Guest (Tamu):** Pengguna yang belum login. Dapat membaca artikel terpublikasi, melihat jumlah like dan komentar, menjelajah topik, mencari konten, serta melihat profil publik penulis.
- **Registered User (Pengguna Terautentikasi):** Pengguna yang memiliki akun dan login. Selain akses baca, dapat menulis dan mengelola artikel sendiri, mengelola profil serta foto profil, dan melakukan interaksi (komentar, like, bookmark).

### Product Principles

- Sederhana untuk digunakan dan dipelihara.
- Konten artikel disimpan dalam format Markdown dan disanitasi sebelum dirender ke browser.
- File gambar disimpan di object storage, bukan sebagai data biner di basis data.
- Backend menjadi satu-satunya jalur akses aplikasi ke database dan storage.
- Keamanan, validasi input, dan pemeriksaan kepemilikan resource ditegakkan di backend.

## 5. Main Features

### Authentication & User Profile

- Registrasi, login (email atau username), logout, dan pemulihan sesi otomatis melalui refresh token rotation.
- Halaman profil publik penulis beserta daftar artikel terpublikasi.
- Pengelolaan profil sendiri (nama, username, bio) serta upload, penggantian, dan penghapusan foto profil.

### Article Publishing & Management

- Editor artikel berbasis Markdown dengan dukungan judul, subtitle, draf, publikasi, penyuntingan, dan penghapusan artikel milik sendiri.
- Upload, penggantian, dan penghapusan cover image artikel.
- Halaman pengelolaan tulisan sendiri (draf dan terbit).

### Discovery & Search

- Beranda dengan artikel pilihan editor, feed artikel, dan navigasi baca.
- Pencarian terpadu untuk artikel, penulis, dan topik, dilengkapi live search dropdown di header dan halaman hasil pencarian.
- Rekomendasi penulis aktif berbasis aturan (jumlah artikel terbit terbanyak dan publikasi terbaru, bukan berbasis AI).

### Reader Engagement

- Komentar pada artikel terpublikasi (membaca publik; tambah, edit dalam batas waktu 15 menit, dan hapus khusus pemilik terautentikasi).
- Like dan bookmark khusus pengguna terautentikasi, dilengkapi daftar artikel tersimpan.

### Topic Exploration

- Halaman Jelajah yang menampilkan daftar topik beserta jumlah artikel terpublikasi dan filter artikel berdasarkan topik.

## 6. Scope and Limitations

### In Scope

- Aplikasi web (Single Page Application + REST API) untuk publikasi artikel, profil pengguna, topik, pencarian, dan interaksi terautentikasi.

### Out of Scope

- Aplikasi mobile native.
- Fitur **Follow / Following**.
- Sistem notifikasi.
- Newsletter, email campaign, langganan berbayar (paid subscription), dan paywall.
- Rekomendasi artikel atau penulis berbasis AI.
- Sistem moderasi konten dan manajemen role administrator yang kompleks.

### Known Limitations

- Beberapa integrasi frontend masih bersifat parsial sesuai `docs/02-requirements.md`, yaitu pemilihan `topicId` pada editor/modal publikasi dan pemanfaatan langsung endpoint `sort=popular`, `/articles/trending`, serta `/topics` di sidebar Beranda.
- Pengujian otomatis saat ini baru tersedia di sisi backend; frontend belum memiliki automated test suite.
- Deployment production (direncanakan sebagai dua layanan Render terpisah: **Render Static Site** untuk frontend dan **Render Web Service** untuk backend, dengan **Supabase PostgreSQL** dan **Supabase Storage**) belum diselesaikan dan masih membutuhkan pengujian CORS, cookie lintas-site, HTTPS, serta konfigurasi reverse proxy.

## 7. Technology Overview

| Layer             | Teknologi                                               |
| ----------------- | ------------------------------------------------------- |
| Frontend          | React, Vite, React Router, JavaScript                   |
| Editor & Markdown | MDXEditor (editor), Marked & DOMPurify (rendering aman) |
| Backend           | Node.js, Express REST API                               |
| Database & ORM    | PostgreSQL (Supabase), Prisma ORM                       |
| File Storage      | Supabase Storage (`article-images` & `profile-images`)  |
| Authentication    | JWT access token + HttpOnly refresh token cookie        |

Detail arsitektur dan konfigurasi teknis dijelaskan lebih lanjut di `docs/03-architecture.md` hingga `docs/08-deployment.md`.

## 8. Project Status

| Area                                    | Status Saat Ini                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend REST API & Modular Architecture | **Implemented** — seluruh modul inti aktif dan telah dimodularisasi                                                                                                                         |
| Database Schema, Migrations, & QA Seed  | **Implemented** — 7 tabel Prisma, 4 migration, dan seed QA idempotent                                                                                                                       |
| Frontend SPA & API Integration          | **Implemented (sebagian parsial)** — seluruh halaman utama aktif; beberapa integrasi minor di Beranda & Editor masih parsial                                                                |
| Automated Testing                       | **Backend Implemented** (70 automated tests lulus) / **Frontend Belum Tersedia**                                                                                                            |
| Dokumentasi Teknis (`docs/`)            | **Tersedia & Diselaraskan** — mencakup overview, requirements, architecture, frontend, backend, database, API reference, dan deployment                                                     |
| Production Deployment                   | **Planned** — target Render Static Site (frontend) + Render Web Service (backend) + Supabase belum diselesaikan; konfigurasi CORS, cookie, dan `trust proxy` belum divalidasi di production |

Proyek sudah dapat dijalankan secara menyeluruh di lingkungan development lokal, namun belum sepenuhnya siap untuk rilis production tanpa penyelesaian keterbatasan yang tercatat di atas.
