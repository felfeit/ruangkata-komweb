# 04: Frontend Guide

## 1. Tech Stack and Tooling

Frontend RuangKata adalah Single Page Application (SPA) yang dibangun dengan:

- **React 18** (`react`, `react-dom`) — antarmuka komponen berbasis hooks.
- **Vite 8** (`vite`, `@vitejs/plugin-react`) — dev server dan production bundler.
- **JavaScript (ESM)** — tanpa TypeScript.
- **React Router 7** (`react-router-dom`) — client-side routing melalui `BrowserRouter`.
- **MDXEditor 4** (`@mdxeditor/editor`) — editor Markdown WYSIWYG (di-lazy-load di `EditorPage`).
- **Marked 14** (`marked`) dan **DOMPurify 3** (`dompurify`) — parsing Markdown dan sanitasi HTML untuk halaman baca artikel.
- **CSS Global** (`src/styles.css`) — sistem desain berbasis CSS custom properties dengan tipografi `Plus Jakarta Sans` (UI) dan `PT Serif` (konten editorial).

### Vite Development Proxy

Konfigurasi di `frontend/vite.config.js` menjalankan dev server pada port `5173` dan meneruskan seluruh request `/api` ke backend Express pada `http://localhost:8000`:

```js
server: { port: 5173, proxy: { "/api": "http://localhost:8000" } }
```

Di lingkungan development lokal, `VITE_API_BASE_URL` dibiarkan kosong sehingga request `/api/v1/*` tetap berada dalam satu origin (`http://localhost:5173`) dan cookie `HttpOnly` (`SameSite=Lax`) bekerja secara konsisten.

Frontend hanya berkomunikasi dengan Express REST API dan tidak pernah mengakses PostgreSQL atau Supabase Storage secara langsung dari browser.

## 2. Routing Configuration

Seluruh route didefinisikan di `frontend/src/App.jsx` dan dibungkus `AuthProvider` serta `Suspense` untuk lazy loading editor:

| Path             | Halaman                        | Akses            | Keterangan                                                                            |
| ---------------- | ------------------------------ | ---------------- | ------------------------------------------------------------------------------------- |
| `/`              | `HomePage`                     | Publik           | Beranda (hero guest/featured artikel, feed terbaru/populer, sidebar trending & topik) |
| `/masuk`         | `AuthPage` (`mode="login"`)    | Publik           | Form login (redirect jika sudah login)                                                |
| `/daftar`        | `AuthPage` (`mode="register"`) | Publik           | Form registrasi akun baru                                                             |
| `/artikel/:slug` | `ArticlePage`                  | Publik           | Halaman baca artikel, boks penulis, komentar, dan floating action bar                 |
| `/cari`          | `SearchPage`                   | Publik           | Hasil pencarian lengkap dengan tab Artikel, Penulis, dan Topik                        |
| `/jelajah`       | `ExplorePage`                  | Publik           | Filter topik (`?topicId=...`), daftar artikel terbaru, dan rekomendasi penulis        |
| `/u/:username`   | `UserPage`                     | Publik / Pemilik | Profil publik (tab Terbit; pemilik juga melihat tab Draf & Disimpan)                  |
| `/tulis`         | `EditorPage` (lazy)            | Private          | Editor menulis artikel baru                                                           |
| `/tulis/:id`     | `EditorPage` (lazy)            | Private          | Editor menyunting artikel/draf milik sendiri                                          |
| `/saya`          | `MyArticlesPage`               | Private          | Manajemen daftar tulisan sendiri (Draf & Terbit)                                      |
| `/profil/edit`   | `EditProfilePage`              | Private          | Edit nama, username, bio, dan foto profil                                             |
| `/disimpan`      | `BookmarksPage`                | Private          | Daftar artikel yang di-bookmark                                                       |
| `*`              | Fallback 404                   | Publik           | Menampilkan pesan "Halaman tidak ditemukan."                                          |

Route bertanda **Private** dilindungi komponen `Private` yang menunggu pemulihan sesi (`ready`) sebelum mengarahkan guest ke `/masuk` sambil menyimpan `state.from`.

## 3. Struktur Direktori Aktual

Struktur aktif di `frontend/src/` setelah modularisasi berbasis fitur:

```text
frontend/src/
├── main.jsx                              # Entry point (StrictMode + BrowserRouter + styles.css)
├── App.jsx                               # Definisi routes, AuthProvider, guard Private, lazy EditorPage
├── styles.css                            # Stylesheet global, design tokens, dan media queries responsif
├── lib/
│   ├── api.js                            # HTTP client (get, post, put, patch, del), single-flight refresh, ApiError
│   ├── search.js                         # Helper unified search (searchAll) untuk SearchBox & SearchPage
│   └── utils.js                          # renderMarkdown (marked + DOMPurify), excerpt, formatDate, validasi username
├── components/
│   ├── Actions.jsx                       # Barrel re-export fitur engagement (useGate, LikeButton, BookmarkButton)
│   ├── ArticleCard.jsx                   # Kartu artikel dengan conditional cover image & interaksi
│   ├── Comments.jsx                      # Manajemen daftar komentar, pagination, tambah/edit/hapus
│   ├── PublishDialog.jsx                 # Modal pratinjau & publikasi artikel
│   ├── ResultRow.jsx                     # Baris hasil daftar artikel (SearchPage, UserPage, BookmarksPage)
│   ├── SearchBox.jsx                     # Live search bar header (debounce 400ms, AbortController, ⌘K)
│   ├── Skeleton.jsx                      # Barrel re-export seluruh komponen skeleton
│   ├── ui.jsx                            # Barrel re-export Icon, Avatar, Logo, Header + Notice & thumbStyle
│   ├── layout/
│   │   └── Header.jsx                    # Navigasi utama desktop & menu akun mobile
│   ├── skeletons/
│   │   ├── SkeletonBase.jsx              # Primitif SkeletonLine & AvatarSkeleton
│   │   ├── ArticleSkeletons.jsx          # Skeleton kartu artikel, hero, trending, explore, detail artikel
│   │   └── ProfileSearchSkeletons.jsx    # Skeleton penulis, hasil pencarian, profil, dropdown search
│   └── ui/
│       ├── Avatar.jsx                    # Avatar foto profil dengan fallback inisial otomatis saat null/onError
│       └── Icon.jsx                      # Kumpulan ikon SVG inline
├── features/
│   ├── articles/
│   │   ├── AuthorBox.jsx                 # Kartu informasi penulis di bawah artikel (Avatar, nama, @username, bio)
│   │   └── HeroArticle.jsx               # Artikel Pilihan Editor di Beranda dengan skeleton gambar onLoad/onError
│   ├── auth/
│   │   ├── AuthContext.jsx               # State sesi global (user, ready, login, register, logout, patchUser)
│   │   ├── AuthField.jsx                 # Input form autentikasi + toggle tampilkan/sembunyikan password
│   │   └── authValidation.js             # Validasi UX form login & registrasi
│   ├── comments/
│   │   └── CommentItem.jsx               # Tampilan satuan komentar + mode edit inline
│   ├── editor/
│   │   ├── EditorHeader.jsx              # Top bar khusus editor (status Draf/Terbit, indikator simpan, tombol aksi)
│   │   ├── EditorTitleBlock.jsx          # Area cover image picker, judul, dan subjudul di dalam MDXEditor
│   │   └── editorPlugins.jsx             # Konfigurasi plugin & toolbar MDXEditor
│   ├── engagement/
│   │   ├── BookmarkButton.jsx            # Tombol bookmark dengan label Menyimpan.../Menghapus... & anti double-click
│   │   ├── LikeButton.jsx                # Tombol like optimistis dengan rollback & sinkronisasi 409
│   │   └── useGate.js                    # Hook redirect guest ke /masuk sebelum aksi terautentikasi
│   ├── explore/
│   │   └── ExploreCard.jsx               # Kartu artikel halaman Jelajah dengan conditional cover image
│   ├── profile/
│   │   └── ProfileAvatarPicker.jsx       # Pemilih & penghapus foto profil di EditProfilePage
│   └── search/
│       ├── SearchArticleItem.jsx         # Item artikel pada dropdown live search
│       └── SearchDropdown.jsx            # Dropdown 3 kategori hasil (Artikel, Penulis, Topik)
└── pages/
    ├── ArticlePage.jsx
    ├── AuthPage.jsx
    ├── BookmarksPage.jsx
    ├── EditProfilePage.jsx
    ├── EditorPage.jsx
    ├── ExplorePage.jsx
    ├── HomePage.jsx
    ├── MyArticlesPage.jsx
    ├── SearchPage.jsx
    └── UserPage.jsx
```

**Tanggung jawab utama tiap direktori:**

- `pages/`: komposisi halaman, pengambilan data, dan integrasi fitur per route.
- `features/`: sub-komponen, hook, dan validasi spesifik domain agar file halaman tetap ringkas.
- `components/`: komponen UI lintas halaman (`ui/`, `layout/`, `skeletons/`) beserta barrel file untuk konsistensi import.
- `lib/`: komunikasi HTTP (`api.js`), normalisasi pencarian (`search.js`), dan utilitas murni (`utils.js`).

## 4. API Integration dan Authentication State

### HTTP Client (`frontend/src/lib/api.js`)

Seluruh komunikasi ke `/api/v1` menggunakan helper `get`, `post`, `put`, `patch`, dan `del`:

- **Base URL:** `(import.meta.env.VITE_API_BASE_URL || "") + "/api/v1"`.
- **Credentials:** selalu mengirim `credentials: "include"` agar cookie `refreshToken` disertakan otomatis oleh browser.
- **JSON vs `FormData`:** jika `body` adalah `FormData` (untuk upload cover artikel atau foto profil), header `Content-Type` tidak disetel manual agar browser menambahkan boundary `multipart/form-data` secara otomatis. Untuk payload non-`FormData`, `Content-Type: application/json` disetel dan body di-serialize dengan `JSON.stringify`.
- **Error Handling:** response non-2xx melempar instance `ApiError(status, message)` dengan pesan dari `json.message` atau fallback `"Terjadi kesalahan. Coba lagi."`.

Contoh penggunaan aktual melalui helper:

```js
import { get, patch, post } from "../lib/api";

// Login (auth: false agar tidak membawa Bearer token lama)
const json = await post(
  "/auth/login",
  { identifier, password },
  { auth: false },
);
// Token & user berada di json.data.accessToken dan json.data.user

// Update profil
await patch("/users/me", { name, username, bio });

// Upload foto profil (multipart/form-data)
const fd = new FormData();
fd.append("image", file);
await post("/users/me/profile-image", fd);
```

### Pengelolaan Sesi (`frontend/src/features/auth/AuthContext.jsx`)

- **Access token** disimpan di variabel memory modul `api.js` (tidak disimpan di `localStorage` atau `sessionStorage`).
- **Refresh token** dikelola sepenuhnya oleh browser melalui cookie `HttpOnly`.
- **Session bootstrap:** saat aplikasi dimuat, `AuthProvider` memanggil `refreshSession()` (`POST /api/v1/auth/refresh`), menyimpan `json.data.accessToken` ke memory, menyetel state `user`, lalu mengubah `ready = true`.
- **Single-flight refresh:** `refreshSession()` menyimpan promise yang sedang berjalan pada variabel `refreshing` sehingga beberapa request yang menerima `401` secara bersamaan hanya memicu satu request `/auth/refresh`.
- **Retry terbatas:** jika request terautentikasi mengembalikan `401`, `api()` mencoba refresh **satu kali** dan mengulang request **satu kali**. Jika refresh gagal, `onSessionLost()` mengosongkan state `user` dan melempar `ApiError(401, "Sesi berakhir. Silakan login lagi.")`.
- **Logout:** memanggil `POST /api/v1/auth/logout`, mengosongkan access token di memory, dan mereset state `user` ke `null`.

## 5. Halaman dan Fitur Tersedia

- **Beranda (`HomePage`):** menampilkan banner pengantar untuk guest atau `HeroArticle` (Pilihan Editor dengan skeleton gambar) untuk pengguna login, feed artikel terbaru/populer dengan pagination "Muat lebih banyak cerita", serta sidebar Trending, Jelajah Topik, dan Penulis di RuangKata.
- **Jelajah (`ExplorePage`):** mengambil daftar topik dari `GET /api/v1/topics` (menampilkan `publishedArticleCount`), memfilter artikel melalui `GET /api/v1/articles?topicId=...` dengan pagination, serta menampilkan rekomendasi penulis dari `GET /api/v1/users/recommended`.
- **Live Search & Pencarian Lengkap (`SearchBox` & `SearchPage`):**
  - `SearchBox` di header menjalankan live search bergaya Medium dengan debounce 400 ms, `AbortController`, shortcut `⌘K`/`Ctrl+K`, penutupan via `Escape`/klik luar/pindah halaman, serta dropdown 3 kategori (maksimal 3 hasil per kategori: Artikel, Penulis, Topik).
  - Menekan Enter atau klik "Lihat semua hasil" mengarah ke `/cari?q=...` (`SearchPage`) dengan tab Artikel, Penulis, dan Topik.
  - Keduanya berbagi `searchAll()` di `frontend/src/lib/search.js` yang memanggil `GET /api/v1/search?q=...`.
- **Halaman Baca Artikel (`ArticlePage`):** merender Markdown ter-sanitasi, menampilkan sampul jika tersedia, boks informasi penulis (`AuthorBox`) menuju `/u/:username`, daftar & form komentar (`Comments`), serta floating action bar (Like, Komentar, Bookmark).
- **Editor & Publikasi (`EditorPage` & `PublishDialog`):** editor Markdown berbasis MDXEditor dengan area sampul, judul, subjudul, indikator status (`Tersimpan`, `Menyimpan…`, `Perubahan Belum Disimpan`), tombol Simpan Draf, modal Terbitkan, serta upload/ganti/hapus cover image ke `POST/DELETE /api/v1/articles/:id/cover-image`.
- **Tulisan Saya & Disimpan (`MyArticlesPage`, `BookmarksPage`):** manajemen draf/terbit (edit, hapus dengan konfirmasi) dan daftar bookmark terpaginasi dari `GET /api/v1/bookmarks/my`.
- **Profil Publik & Edit Profil (`UserPage`, `EditProfilePage`):** menampilkan profil publik via `GET /api/v1/users/:username`, tab Terbit/Draf/Disimpan (tab Draf & Disimpan khusus pemilik dengan pembersihan error/race condition saat berpindah tab), serta edit nama/username/bio (`PATCH /api/v1/users/me`) dan upload/hapus foto profil (`POST/DELETE /api/v1/users/me/profile-image`) yang langsung memperbarui state `AuthContext` (`patchUser`).
- **Fitur yang tidak tersedia:** fitur **Follow/Following** tidak diimplementasikan pada frontend maupun backend.

## 6. Perilaku UI, Validasi, dan Responsivitas

- **Pembatasan akses guest:** pada `ArticlePage`, pengguna yang belum login tetap dapat membaca artikel secara penuh serta melihat jumlah like dan jumlah komentar sebagai elemen statis, tetapi tombol interaktif Like dan Bookmark tidak aktif/tidak ditampilkan dan form komentar diganti tautan masuk.
- **Skeleton loading:** seluruh loading daftar utama menggunakan komponen reusable di `components/skeletons/` (`ArticleListSkeleton`, `HeroSkeleton`, `TrendingSkeleton`, `ExploreListSkeleton`, `AuthorListSkeleton`, `SearchResultSkeleton`, `ProfileSkeleton`, `SearchDropdownSkeleton`, `ArticleDetailSkeleton`) dengan animasi shimmer halus dan dukungan `prefers-reduced-motion`.
- **Conditional cover image:** `ArticleCard` dan `ExploreCard` tidak merender kontainer gambar apabila `coverImageUrl` kosong atau gagal dimuat (`onError`), sehingga tidak meninggalkan kotak kosong.
- **Avatar fallback:** komponen `Avatar` menampilkan foto profil (`src`) dan otomatis kembali ke lingkaran inisial berwarna deterministik apabila `src` bernilai `null` atau gagal dimuat (`onError`).
- **Pencegahan double submission:** mutasi penting (`AuthPage`, `EditProfilePage`, `EditorPage`, `Comments`, `LikeButton`, `BookmarkButton`) menggunakan kombinasi `useRef` lock (`busyRef`) dan atribut `disabled` selama request berlangsung. `BookmarkButton` juga menampilkan label status `Menyimpan...` dan `Menghapus...`.
- **Validasi form:**
  - Registrasi & Edit Profil memakai `normalizeUsername` (trim + lowercase) dan `USERNAME_REGEX = /^[a-z0-9_]{3,30}$/` dengan `maxLength={30}` pada input username.
  - Upload gambar (cover artikel & foto profil) memvalidasi tipe `image/jpeg`, `image/png`, `image/webp` dan ukuran maksimal 10 MB di sisi klien sebelum dikirim ke backend, serta membersihkan `URL.createObjectURL` lewat `URL.revokeObjectURL`.
- **Responsivitas CSS (`src/styles.css`):** mendukung viewport desktop hingga mobile kecil melalui breakpoint `@media (max-width: 1100px)`, `@media (max-width: 900px)`, dan `@media (max-width: 560px)` (perubahan grid kolom ke single-column, menu navigasi mobile di dropdown akun, serta penyesuaian tipografi, modal, dropdown search, dan tabel/blok kode Markdown).

## 7. Markdown dan Keamanan Konten

- **Penulisan:** `EditorPage` memuat `@mdxeditor/editor` secara dinamis dengan `React.lazy` dan `Suspense` di `App.jsx` sehingga bundle editor terpisah dari halaman publik.
- **Rendering & Sanitasi:** di `frontend/src/lib/utils.js`, fungsi `renderMarkdown(md)` mem-parsing Markdown dengan `marked.parse(md)` lalu **selalu** menyanitasi hasilnya melalui `DOMPurify.sanitize(...)` sebelum disisipkan ke `dangerouslySetInnerHTML` di `ArticlePage`.

## 8. Keterbatasan Frontend Saat Ini

- **Belum ada automated test suite frontend:** belum tersedia konfigurasi Vitest/Testing Library; verifikasi frontend saat ini dilakukan melalui production build (`cd frontend && npm run build`) serta pengujian integrasi/manual.
- **Sidebar & tab di `HomePage.jsx`:** tab "Populer" dan daftar "Trending" di Beranda saat ini menyortir array artikel yang sudah dimuat secara client-side, dan chip "Jelajah topik" di Beranda masih memakai array statis (`/?q=...`), belum memanggil `/articles?sort=popular`, `/articles/trending`, dan `/topics` secara langsung seperti `ExplorePage.jsx`.
- **Pemilihan topik di `EditorPage` / `PublishDialog`:** payload simpan artikel masih mengirim properti `topics` (tag string) dan `categoryId: null`, belum mengirim `topicId` UUID yang dipilih dari `GET /api/v1/topics`.
- **Sisa file starter & komponen lama:** file bawaan template Vite (`App.css`, `index.css`, `assets/{hero.png,react.svg,vite.svg}`) dan `components/EditProfileDialog.jsx` masih ada di repository namun tidak lagi diimpor atau digunakan oleh aplikasi aktif.
