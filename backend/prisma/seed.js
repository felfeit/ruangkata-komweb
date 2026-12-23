require("dotenv").config();

const bcrypt = require("bcryptjs");
const prisma = require("../src/config/prisma");

const SEED_PASSWORD = "RuangKataQA!2026";
const BCRYPT_ROUNDS = 12;

function daysAgo(days, hoursOffset = 0) {
  return new Date(Date.now() - (days * 24 + hoursOffset) * 60 * 60 * 1000);
}

// Catatan: validasi backend/frontend mewajibkan /^[a-z0-9_]{3,30}$/ (tanpa titik),
// sehingga username memakai underscore agar 100% kompatibel dengan registrasi, login, dan edit profil.
const USERS = [
  {
    key: "arya",
    name: "Arya Pratama",
    username: "arya_qa",
    email: "arya.qa@example.com",
    bio: "Software engineer yang suka menulis tentang arsitektur web, backend, dan pengujian aplikasi.",
  },
  {
    key: "nabila",
    name: "Nabila Putri",
    username: "nabila_writer",
    email: "nabila.writer@example.com",
    bio: "Penulis esai seputar produktivitas, kebiasaan menulis, dan kreativitas sehari-hari.",
  },
  {
    key: "rafi",
    name: "Rafi Mahendra",
    username: "rafi_reader",
    email: "rafi.reader@example.com",
    bio: "Pembaca aktif RuangKata yang sedang belajar pemrograman web dari dasar.",
  },
  {
    key: "dinda",
    name: "Dinda Safitri",
    username: "dinda_writer",
    email: "dinda.writer@example.com",
    bio: "Pengajar dan penulis topik pendidikan digital, refleksi diri, serta gaya hidup seimbang.",
  },
];

const TOPICS = [
  { name: "Teknologi", slug: "teknologi" },
  { name: "Produktivitas", slug: "produktivitas" },
  { name: "Pendidikan", slug: "pendidikan" },
  { name: "Gaya Hidup", slug: "gaya-hidup" },
  { name: "Kreativitas", slug: "kreativitas" },
];

const ARTICLES = [
  // 8 PUBLISHED
  {
    authorKey: "arya",
    topicSlug: "teknologi",
    status: "PUBLISHED",
    title: "Membangun Aplikasi Web dari Nol",
    subtitle:
      "Panduan praktis menyusun arsitektur frontend, backend, dan database untuk proyek pertama.",
    slug: "membangun-aplikasi-web-dari-nol",
    publishedDaysAgo: 2,
    contentMarkdown: `# Membangun Aplikasi Web dari Nol

Memulai aplikasi web dari halaman kosong sering terasa menakutkan karena terlalu banyak pilihan teknologi. Kuncinya adalah memecah sistem menjadi tiga lapisan sederhana: antarmuka pengguna, REST API, dan basis data relasional.

## 1. Tentukan Kontrak Data Lebih Awal

Sebelum menulis komponen UI atau endpoint, sepakati dulu struktur tabel dan format JSON yang akan dikirim. Kontrak yang jelas mencegah banyak bug integrasi di tengah jalan.

## 2. Mulai dari Alur Inti

Fokuslah menyelesaikan satu alur end-to-end terlebih dahulu—misalnya membaca daftar artikel dari database hingga tampil di browser—sebelum menambahkan fitur pelengkap seperti pencarian dan bookmark.

## 3. Uji Secara Bertahap

Gunakan unit test untuk logika bisnis dan uji manual lewat browser pada setiap tahap integrasi agar regresi cepat terdeteksi.`,
  },
  {
    authorKey: "arya",
    topicSlug: "teknologi",
    status: "PUBLISHED",
    title: "Belajar Backend Tanpa Takut Kompleksitas",
    subtitle:
      "Memahami alur route, middleware, controller, dan service dengan cara yang runtut.",
    slug: "belajar-backend-tanpa-takut-kompleksitas",
    publishedDaysAgo: 4,
    contentMarkdown: `# Belajar Backend Tanpa Takut Kompleksitas

Banyak pemula mengira backend hanya soal konfigurasi server yang rumit. Padahal inti backend hanyalah menerima permintaan HTTP, memvalidasi masukan, menjalankan aturan bisnis, lalu mengembalikan respons yang konsisten.

## Memisahkan Tanggung Jawab

Dengan memisahkan **route**, **controller**, dan **service**, setiap berkas memiliki peran yang jelas:

- **Route** mendefinisikan endpoint dan middleware autentikasi.
- **Controller** menerjemahkan \`req\` dan \`res\` HTTP.
- **Service** menyimpan logika bisnis serta query Prisma.

Struktur ini membuat kode lebih mudah diuji tanpa harus menyalakan server penuh setiap saat.`,
  },
  {
    authorKey: "nabila",
    topicSlug: "produktivitas",
    status: "PUBLISHED",
    title: "Seni Mengatur Waktu di Tengah Kesibukan",
    subtitle:
      "Mengelola energi dan prioritas harian agar pekerjaan penting tetap selesai tepat waktu.",
    slug: "seni-mengatur-waktu-di-tengah-kesibukan",
    publishedDaysAgo: 3,
    contentMarkdown: `# Seni Mengatur Waktu di Tengah Kesibukan

Daftar tugas yang terlalu panjang sering membuat kita sibuk sepanjang hari tanpa kemajuan yang berarti. Mengatur waktu sebenarnya adalah seni memilih hal apa yang **tidak** perlu dikerjakan hari ini.

## Batasi Prioritas Harian

Pilih maksimal tiga pekerjaan berdampak tinggi setiap pagi. Kerjakan satu per satu dalam blok waktu 45 menit tanpa gangguan notifikasi.

## Sisakan Ruang Jeda

Jadwal yang terlalu padat akan runtuh begitu satu rapat molor. Menyisakan ruang jeda 15 menit di antara sesi kerja membantu pikiran tetap jernih hingga sore hari.`,
  },
  {
    authorKey: "nabila",
    topicSlug: "produktivitas",
    status: "PUBLISHED",
    title: "Mengapa Konsistensi Lebih Penting daripada Motivasi",
    subtitle:
      "Membangun sistem kebiasaan kecil yang tetap berjalan bahkan ketika semangat sedang turun.",
    slug: "mengapa-konsistensi-lebih-penting-daripada-motivasi",
    publishedDaysAgo: 12,
    contentMarkdown: `# Mengapa Konsistensi Lebih Penting daripada Motivasi

Motivasi bersifat fluktuatif; hari ini tinggi, besok bisa hilang sama sekali. Jika kita hanya menulis atau belajar saat merasa bersemangat, proyek jangka panjang hampir pasti berhenti di tengah jalan.

## Buat Target Minimum yang Ringan

Alih-alih menargetkan dua ribu kata per hari, tetapkan batas minimum dua paragraf setiap malam. Ambang batas yang rendah membuat kita tetap hadir bahkan di hari yang melelahkan.

## Rayakan Keberlanjutan

Kemajuan kecil yang diulang selama tiga bulan akan jauh melampaui lonjakan kerja keras yang hanya bertahan tiga hari.`,
  },
  {
    authorKey: "dinda",
    topicSlug: "pendidikan",
    status: "PUBLISHED",
    title: "Belajar Efektif di Era Digital",
    subtitle:
      "Strategi menyaring informasi dan menerapkan active recall agar materi benar-benar dipahami.",
    slug: "belajar-efektif-di-era-digital",
    publishedDaysAgo: 6,
    contentMarkdown: `# Belajar Efektif di Era Digital

Akses materi belajar hari ini melimpah, mulai dari video singkat hingga dokumentasi interaktif. Tantangannya bukan lagi mencari sumber, melainkan menjaga fokus dan mengubah informasi menjadi pemahaman nyata.

## Kurangi Konsumsi Pasif

Menonton tutorial berjam-jam tanpa mempraktikkannya sering menciptakan ilusi paham. Tutup video setelah sepuluh menit, lalu coba tuliskan ulang konsepnya dengan kata-katamu sendiri.

## Catat Pertanyaan, Bukan Hanya Ringkasan

Menuliskan pertanyaan yang belum terjawab membantu otak lebih aktif saat membaca dokumentasi atau berdiskusi dengan teman belajar.`,
  },
  {
    authorKey: "dinda",
    topicSlug: "gaya-hidup",
    status: "PUBLISHED",
    title: "Catatan Kecil tentang Proses Bertumbuh",
    subtitle:
      "Menerima ritme perkembangan diri yang tidak selalu linear dan penuh jeda.",
    slug: "catatan-kecil-tentang-proses-bertumbuh",
    publishedDaysAgo: 16,
    contentMarkdown: `# Catatan Kecil tentang Proses Bertumbuh

Kita sering membandingkan proses kita yang masih berantakan dengan hasil akhir orang lain yang sudah rapi. Padahal setiap keterampilan yang terlihat mudah selalu dibangun dari banyak percobaan yang tidak terlihat.

## Memberi Ruang untuk Salah

Kesalahan bukan bukti kegagalan, melainkan umpan balik paling jujur tentang bagian mana yang perlu diperbaiki.

## Meninjau Kembali Perjalanan

Sesekali, baca ulang catatan lama dari enam bulan lalu. Sering kali kita baru sadar seberapa jauh langkah yang sudah ditempuh ketika melihat titik awal kita dulu.`,
  },
  {
    authorKey: "arya",
    topicSlug: "teknologi",
    status: "PUBLISHED",
    title: "Mengenal REST API dan Cara Kerjanya",
    subtitle:
      "Memahami HTTP method, status code, dan autentikasi berbasis token secara ringkas.",
    slug: "mengenal-rest-api-dan-cara-kerjanya",
    publishedDaysAgo: 1,
    contentMarkdown: `# Mengenal REST API dan Cara Kerjanya

REST API menjadi jembatan utama antara aplikasi frontend dan server backend. Setiap sumber daya seperti artikel, komentar, dan pengguna direpresentasikan melalui URL yang terstruktur.

## HTTP Method yang Umum Dipakai

- \`GET\` untuk membaca data tanpa mengubah state server.
- \`POST\` untuk membuat sumber daya baru.
- \`PUT\` atau \`PATCH\` untuk memperbarui data yang sudah ada.
- \`DELETE\` untuk menghapus data.

## Status Code Sebagai Bahasa Bersama

Mengembalikan \`200\`, \`201\`, \`400\`, \`401\`, \`404\`, dan \`409\` secara tepat membantu frontend menampilkan pesan yang akurat kepada pengguna.`,
  },
  {
    authorKey: "nabila",
    topicSlug: "kreativitas",
    status: "PUBLISHED",
    title: "Menemukan Ide dari Hal-Hal Sederhana",
    subtitle:
      "Melatih kepekaan mengamati percakapan dan rutinitas harian sebagai bahan tulisan.",
    slug: "menemukan-ide-dari-hal-hal-sederhana",
    publishedDaysAgo: 20,
    contentMarkdown: `# Menemukan Ide dari Hal-Hal Sederhana

Banyak penulis menunggu inspirasi besar sebelum membuka halaman kosong. Kenyataannya, tulisan yang paling membekas sering lahir dari pengamatan kecil di sekitar kita.

## Simpan Buku Catatan Ide

Setiap kali menemukan pertanyaan menarik saat berjalan kaki atau mengobrol dengan teman, segera catat satu kalimat pemicu. Kumpulan catatan pendek ini sangat berguna ketika sedang buntu ide.

## Mulai dari Sudut Pandang Pribadi

Topik yang umum akan terasa segar kembali ketika diceritakan lewat pengalaman nyata yang jujur dan spesifik.`,
  },

  // 4 DRAFT (publishedAt: null)
  {
    authorKey: "rafi",
    topicSlug: "pendidikan",
    status: "DRAFT",
    title: "Rencana Belajar Pemrograman Saya",
    subtitle:
      "Peta belajar pribadi untuk memahami JavaScript, React, dan dasar database.",
    slug: "rencana-belajar-pemrograman-saya",
    publishedDaysAgo: null,
    contentMarkdown: `# Rencana Belajar Pemrograman Saya

Draf ini berisi target belajar saya selama tiga bulan ke depan agar lebih terarah.

## Bulan Pertama
Memperkuat dasar JavaScript modern, manipulasi array, dan pemrograman asinkron menggunakan \`async/await\`.

## Bulan Kedua
Membangun proyek kecil dengan React dan mempelajari cara membaca dokumentasi REST API.`,
  },
  {
    authorKey: "rafi",
    topicSlug: "gaya-hidup",
    status: "DRAFT",
    title: "Catatan Perjalanan Minggu Ini",
    subtitle:
      "Ringkasan pengalaman mencoba kedai kopi tenang untuk membaca buku akhir pekan.",
    slug: "catatan-perjalanan-minggu-ini",
    publishedDaysAgo: null,
    contentMarkdown: `# Catatan Perjalanan Minggu Ini

Akhir pekan ini saya menyempatkan diri berjalan pagi tanpa membawa laptop dan hanya membawa satu buku catatan kecil.

Ternyata memberi jarak sejenak dari layar membuat pikiran jauh lebih segar saat kembali memulai aktivitas pada hari Senin.`,
  },
  {
    authorKey: "dinda",
    topicSlug: "produktivitas",
    status: "DRAFT",
    title: "Membuat Ruang Kerja yang Nyaman",
    subtitle:
      "Penataan pencahayaan, meja, dan kebiasaan kecil agar betah menulis di rumah.",
    slug: "membuat-ruang-kerja-yang-nyaman",
    publishedDaysAgo: null,
    contentMarkdown: `# Membuat Ruang Kerja yang Nyaman

Ruang kerja yang rapi tidak harus mahal. Pencahayaan yang cukup, posisi duduk yang nyaman, dan meja bebas tumpukan kertas sudah sangat membantu menjaga konsentrasi.

Saya masih melengkapi beberapa poin tambahan sebelum menerbitkan artikel ini.`,
  },
  {
    authorKey: "arya",
    topicSlug: "teknologi",
    status: "DRAFT",
    title: "Eksperimen Membuat Komponen React",
    subtitle:
      "Catatan uji coba menyusun komponen Avatar dengan fallback otomatis saat gambar gagal dimuat.",
    slug: "eksperimen-membuat-komponen-react",
    publishedDaysAgo: null,
    contentMarkdown: `# Eksperimen Membuat Komponen React

Saat merancang komponen antarmuka yang dipakai berulang, penting memastikan props baru bersifat opsional agar pemanggilan lama tidak rusak.

Salah satu pola yang rapi adalah menyimpan state \`failedSrc\` agar komponen otomatis mencoba memuat ulang ketika URL gambar berubah.`,
  },

  // 7 PUBLISHED TAMBAHAN
  {
    authorKey: "arya",
    topicSlug: "teknologi",
    status: "PUBLISHED",
    title: "Memahami Prisma ORM dan Relasi Database di Node.js",
    subtitle:
      "Cara menyusun model relasional, unique constraint, dan query efisien tanpa N+1.",
    slug: "memahami-prisma-orm-dan-relasi-database-di-nodejs",
    publishedDaysAgo: 1,
    contentMarkdown: `# Memahami Prisma ORM dan Relasi Database di Node.js

Prisma memudahkan pengembang JavaScript bekerja dengan PostgreSQL melalui schema yang deklaratif. Namun kemudahan tersebut tetap memerlukan pemahaman dasar relasi tabel.

## Menjaga Integritas dengan Unique Constraint

Untuk tabel penghubung seperti \`likes\` dan \`bookmarks\`, tambahkan \`@@unique([userId, articleId])\` agar satu pengguna tidak dapat menyimpan duplikat pada artikel yang sama.

## Menghindari Query N+1

Manfaatkan \`include\` dan \`_count\` langsung dalam satu query \`findMany\` alih-alih memanggil \`count()\` secara terpisah di dalam loop.`,
  },
  {
    authorKey: "nabila",
    topicSlug: "kreativitas",
    status: "PUBLISHED",
    title: "Teknik Menyunting Naskah Sendiri Sebelum Terbit",
    subtitle:
      "Tiga langkah sederhana memotong kalimat bertele-tele agar tulisan terasa lebih tajam.",
    slug: "teknik-menyunting-naskah-sendiri-sebelum-terbit",
    publishedDaysAgo: 2,
    contentMarkdown: `# Teknik Menyunting Naskah Sendiri Sebelum Terbit

Draf pertama jarang langsung siap dibaca orang lain. Memberi jeda semalam sebelum menyunting membantu kita melihat bagian mana yang terlalu berputar-putar.

## Baca dengan Suara Pelan

Kalimat yang terlalu panjang biasanya langsung terasa melelahkan ketika dibaca bersuara. Pecah menjadi dua kalimat pendek agar ritmenya mengalir.

## Hapus Pembuka yang Terlalu Jauh

Sering kali paragraf terbaik justru berada di paragraf kedua. Jangan ragu memangkas pengantar umum agar pembaca langsung masuk ke inti gagasan.`,
  },
  {
    authorKey: "dinda",
    topicSlug: "pendidikan",
    status: "PUBLISHED",
    title: "Mengubah Catatan Kuliah Menjadi Artikel yang Enak Dibaca",
    subtitle:
      "Menyusun ulang rangkuman materi kelas menjadi tulisan terstruktur yang bermanfaat bagi orang lain.",
    slug: "mengubah-catatan-kuliah-menjadi-artikel-yang-enak-dibaca",
    publishedDaysAgo: 3,
    contentMarkdown: `# Mengubah Catatan Kuliah Menjadi Artikel yang Enak Dibaca

Catatan kuliah sering kali hanya berupa poin-poin singkat yang sulit dipahami kembali sebulan kemudian. Mengubahnya menjadi artikel pendek memaksa kita memastikan alur berpikirnya benar-benar utuh.

## Pilih Satu Konsep Inti

Jangan mencoba merangkum satu bab penuh dalam satu tulisan. Ambil satu konsep penting, jelaskan masalah yang diselesaikannya, lalu sertakan satu contoh konkret.

## Gunakan Subjudul yang Deskriptif

Subjudul membantu pembaca memindai struktur tulisan sekaligus memudahkan kita memeriksa apakah transisi antarbagian sudah logis.`,
  },
  {
    authorKey: "arya",
    topicSlug: "produktivitas",
    status: "PUBLISHED",
    title: "Checklist Code Review Sederhana untuk Tim Kecil",
    subtitle:
      "Menjaga kualitas kode proyek mahasiswa dan tim kecil tanpa memperlambat ritme rilis.",
    slug: "checklist-code-review-sederhana-untuk-tim-kecil",
    publishedDaysAgo: 5,
    contentMarkdown: `# Checklist Code Review Sederhana untuk Tim Kecil

Code review sering dilewati pada tim kecil karena dianggap memakan waktu. Padahal pemeriksaan singkat selama sepuluh menit dapat mencegah bug integrasi yang jauh lebih mahal.

## Fokus pada Empat Hal Utama

1. Apakah perubahan hanya menyentuh ruang lingkup tugas?
2. Apakah kontrak request dan response API cocok antara frontend dan backend?
3. Apakah kasus kosong, gagal, dan batas validasi sudah ditangani?
4. Apakah tidak ada kredensial atau file konfigurasi lokal yang ikut ter-commit?`,
  },
  {
    authorKey: "dinda",
    topicSlug: "gaya-hidup",
    status: "PUBLISHED",
    title: "Ritual Membaca 20 Menit Sebelum Tidur",
    subtitle:
      "Mengganti kebiasaan menggulir layar ponsel malam hari dengan bacaan singkat yang menenangkan.",
    slug: "ritual-membaca-20-menit-sebelum-tidur",
    publishedDaysAgo: 9,
    contentMarkdown: `# Ritual Membaca 20 Menit Sebelum Tidur

Banyak orang merasa tidak punya waktu membaca karena membayangkan harus menamatkan satu bab tebal sekaligus. Padahal dua puluh menit sebelum tidur sudah cukup menyelesaikan satu esai atau sepuluh halaman buku.

## Jauhkan Ponsel dari Tempat Tidur

Letakkan pengisi daya ponsel di meja kerja, bukan di samping bantal. Hambatan kecil ini membuat kita lebih mudah memilih buku atau bacaan panjang yang sudah disimpan.`,
  },
  {
    authorKey: "nabila",
    topicSlug: "kreativitas",
    status: "PUBLISHED",
    title: "Mengatasi Kebuntuan Menulis Tanpa Memaksakan Diri",
    subtitle:
      "Pendekatan ringan untuk kembali bergerak ketika layar kosong terasa terlalu mengintimidasi.",
    slug: "mengatasi-kebuntuan-menulis-tanpa-memaksakan-diri",
    publishedDaysAgo: 14,
    contentMarkdown: `# Mengatasi Kebuntuan Menulis Tanpa Memaksakan Diri

Kebuntuan menulis sering muncul bukan karena kita kehabisan ide, melainkan karena standar kita untuk draf pertama terlalu tinggi.

## Tulis Versi yang Sengaja Berantakan

Izinkan diri menulis kerangka kasar berisi tiga poin tanpa memikirkan diksi. Begitu layar tidak lagi kosong, dorongan untuk merapikan kalimat biasanya datang dengan sendirinya.`,
  },
  {
    authorKey: "arya",
    topicSlug: "teknologi",
    status: "PUBLISHED",
    title: "Dasar Autentikasi JWT dan Cookie HttpOnly untuk Web Modern",
    subtitle:
      "Mengapa access token di memory dan refresh token di cookie HttpOnly lebih aman daripada localStorage.",
    slug: "dasar-autentikasi-jwt-dan-cookie-httponly-untuk-web-modern",
    publishedDaysAgo: 22,
    contentMarkdown: `# Dasar Autentikasi JWT dan Cookie HttpOnly untuk Web Modern

Menyimpan token jangka panjang di \`localStorage\` memudahkan implementasi, tetapi membuka risiko pencurian sesi jika terjadi celah XSS.

## Pola Access Token + Refresh Rotation

Simpan access token berumur pendek di memory aplikasi React, sementara refresh token berumur lebih panjang disimpan di cookie \`HttpOnly\`. Setiap kali sesi diperbarui, rotasi refresh token di backend dan cabut token lama untuk mendeteksi penyalahgunaan.`,
  },

  // 3 DRAFT TAMBAHAN (publishedAt: null)
  {
    authorKey: "rafi",
    topicSlug: "teknologi",
    status: "DRAFT",
    title: "Rangkuman Belajar Git Branch dan Pull Request",
    subtitle:
      "Catatan langkah kerja kolaborasi tim agar konflik merge lebih mudah dihindari.",
    slug: "rangkuman-belajar-git-branch-dan-pull-request",
    publishedDaysAgo: null,
    contentMarkdown: `# Rangkuman Belajar Git Branch dan Pull Request

Sebelum mulai mengerjakan fitur baru, pastikan branch lokal sinkron dengan branch utama dan buat branch fitur yang spesifik.

Nanti akan saya tambahkan contoh alur meninjau \`git diff\` sebelum membuka pull request.`,
  },
  {
    authorKey: "nabila",
    topicSlug: "produktivitas",
    status: "DRAFT",
    title: "Evaluasi Kebiasaan Menulis Bulanan",
    subtitle:
      "Template refleksi singkat untuk meninjau topik tulisan yang paling berkembang bulan ini.",
    slug: "evaluasi-kebiasaan-menulis-bulanan",
    publishedDaysAgo: null,
    contentMarkdown: `# Evaluasi Kebiasaan Menulis Bulanan

Setiap akhir bulan saya mencatat tiga hal: berapa draf yang selesai terbit, jam menulis yang paling efektif, dan topik apa yang paling sering muncul di buku catatan.`,
  },
  {
    authorKey: "dinda",
    topicSlug: "gaya-hidup",
    status: "DRAFT",
    title: "Daftar Buku Nonfiksi Favorit Tahun Ini",
    subtitle:
      "Kumpulan bacaan tentang kebiasaan, pendidikan, dan desain yang layak dibaca ulang.",
    slug: "daftar-buku-nonfiksi-favorit-tahun-ini",
    publishedDaysAgo: null,
    contentMarkdown: `# Daftar Buku Nonfiksi Favorit Tahun Ini

Masih mengumpulkan kutipan favorit dan catatan ringkas dari lima buku nonfiksi yang paling berkesan sepanjang tahun ini.`,
  },
];

// Catatan constraint Prisma: model Like dan Bookmark memiliki @@unique([userId, articleId]).
// Dengan 4 akun seed, maksimum unique likes per artikel dari akun seed adalah 4 (target 8/7/6/5 dibatasi ke 4).
const INTERACTIONS = [
  {
    slug: "membangun-aplikasi-web-dari-nol",
    likes: [
      { userKey: "arya", daysAgo: 1 },
      { userKey: "nabila", daysAgo: 1 },
      { userKey: "rafi", daysAgo: 2 },
      { userKey: "dinda", daysAgo: 2 },
    ],
    bookmarks: [
      { userKey: "arya", daysAgo: 1 },
      { userKey: "nabila", daysAgo: 1 },
      { userKey: "rafi", daysAgo: 2 },
      { userKey: "dinda", daysAgo: 2 },
    ],
    comments: [
      {
        userKey: "nabila",
        daysAgo: 1,
        content:
          "Penjelasannya runtut sekali, terutama bagian menyepakati kontrak data lebih awal.",
      },
      {
        userKey: "rafi",
        daysAgo: 1,
        content:
          "Sangat membantu buat saya yang baru mulai belajar menghubungkan React dengan Express.",
      },
      {
        userKey: "dinda",
        daysAgo: 2,
        content:
          "Setuju, memulai dari satu alur end-to-end jauh lebih realistis untuk proyek tim.",
      },
      {
        userKey: "arya",
        daysAgo: 1,
        content:
          "Terima kasih semuanya! Nanti saya lanjutkan dengan pembahasan pengujian integrasi.",
      },
      {
        userKey: "rafi",
        daysAgo: 0.5,
        content: "Ditunggu artikel lanjutannya ya, Mas Arya!",
      },
    ],
  },
  {
    slug: "belajar-backend-tanpa-takut-kompleksitas",
    likes: [
      { userKey: "arya", daysAgo: 3 },
      { userKey: "nabila", daysAgo: 2 },
      { userKey: "rafi", daysAgo: 4 },
      { userKey: "dinda", daysAgo: 10 },
    ],
    bookmarks: [
      { userKey: "nabila", daysAgo: 3 },
      { userKey: "rafi", daysAgo: 2 },
      { userKey: "dinda", daysAgo: 10 },
    ],
    comments: [
      {
        userKey: "rafi",
        daysAgo: 3,
        content:
          "Pemisahan route, controller, dan service akhirnya terasa masuk akal setelah baca ini.",
      },
      {
        userKey: "dinda",
        daysAgo: 2,
        content:
          "Analogi tanggung jawab tiap lapisan mudah dipahami bahkan untuk non-backend.",
      },
      {
        userKey: "nabila",
        daysAgo: 4,
        content:
          "Struktur yang rapi memang bikin proses debugging jauh lebih cepat.",
      },
    ],
  },
  {
    slug: "seni-mengatur-waktu-di-tengah-kesibukan",
    likes: [
      { userKey: "arya", daysAgo: 2 },
      { userKey: "nabila", daysAgo: 3 },
      { userKey: "rafi", daysAgo: 1 },
      { userKey: "dinda", daysAgo: 9 },
    ],
    bookmarks: [
      { userKey: "arya", daysAgo: 2 },
      { userKey: "dinda", daysAgo: 9 },
    ],
    comments: [
      {
        userKey: "dinda",
        daysAgo: 2,
        content:
          "Poin soal menyisakan ruang jeda 15 menit itu penting banget dan sering lupa.",
      },
      {
        userKey: "arya",
        daysAgo: 1,
        content:
          "Saya sudah coba membatasi maksimal tiga prioritas harian, hasilnya jauh lebih tenang.",
      },
      {
        userKey: "rafi",
        daysAgo: 3,
        content:
          "Notifikasi memang musuh utama fokus, terima kasih pengingatnya!",
      },
      {
        userKey: "nabila",
        daysAgo: 1,
        content: "Senang mendengarnya berguna untuk rutinitas harian kalian.",
      },
    ],
  },
  {
    slug: "mengapa-konsistensi-lebih-penting-daripada-motivasi",
    likes: [
      { userKey: "arya", daysAgo: 11 },
      { userKey: "rafi", daysAgo: 10 },
      { userKey: "dinda", daysAgo: 12 },
    ],
    bookmarks: [
      { userKey: "rafi", daysAgo: 10 },
      { userKey: "dinda", daysAgo: 11 },
    ],
    comments: [
      {
        userKey: "dinda",
        daysAgo: 11,
        content:
          "Target minimum dua paragraf per malam terdengar sangat bisa dipraktikkan.",
      },
      {
        userKey: "rafi",
        daysAgo: 10,
        content:
          "Baru sadar selama ini saya sering berhenti karena target awal terlalu berat.",
      },
    ],
  },
  {
    slug: "belajar-efektif-di-era-digital",
    likes: [
      { userKey: "arya", daysAgo: 5 },
      { userKey: "nabila", daysAgo: 4 },
      { userKey: "rafi", daysAgo: 6 },
      { userKey: "dinda", daysAgo: 12 },
    ],
    bookmarks: [{ userKey: "rafi", daysAgo: 5 }],
    comments: [
      {
        userKey: "rafi",
        daysAgo: 5,
        content:
          "Ilusi paham saat menonton tutorial itu sangat relevan dengan pengalaman saya.",
      },
      {
        userKey: "nabila",
        daysAgo: 4,
        content:
          "Mencatat pertanyaan aktif benar-benar membantu saat membaca materi baru.",
      },
    ],
  },
  {
    slug: "catatan-kecil-tentang-proses-bertumbuh",
    likes: [
      { userKey: "nabila", daysAgo: 14 },
      { userKey: "rafi", daysAgo: 15 },
    ],
    bookmarks: [{ userKey: "nabila", daysAgo: 14 }],
    comments: [
      {
        userKey: "nabila",
        daysAgo: 14,
        content:
          "Tulisan yang hangat dan menenangkan. Pengingat yang pas untuk tidak terlalu keras pada diri sendiri.",
      },
    ],
  },
  {
    slug: "mengenal-rest-api-dan-cara-kerjanya",
    likes: [
      { userKey: "arya", daysAgo: 1 },
      { userKey: "nabila", daysAgo: 1 },
      { userKey: "rafi", daysAgo: 0.5 },
      { userKey: "dinda", daysAgo: 1 },
    ],
    bookmarks: [
      { userKey: "nabila", daysAgo: 1 },
      { userKey: "rafi", daysAgo: 0.5 },
      { userKey: "dinda", daysAgo: 1 },
    ],
    comments: [
      {
        userKey: "rafi",
        daysAgo: 1,
        content:
          "Ringkasan HTTP method dan status code-nya jelas sekali untuk referensi cepat.",
      },
      {
        userKey: "dinda",
        daysAgo: 1,
        content:
          "Cocok dijadikan bahan bacaan pengantar untuk mahasiswa yang baru mengenal API.",
      },
      {
        userKey: "nabila",
        daysAgo: 0.5,
        content:
          "Sekarang lebih paham kenapa bedanya 400, 401, dan 409 itu penting di frontend.",
      },
      {
        userKey: "arya",
        daysAgo: 0.25,
        content:
          "Betul, status code yang tepat bikin penanganan error di UI jauh lebih bersih.",
      },
    ],
  },
  {
    slug: "menemukan-ide-dari-hal-hal-sederhana",
    likes: [{ userKey: "dinda", daysAgo: 18 }],
    bookmarks: [{ userKey: "dinda", daysAgo: 18 }],
    comments: [
      {
        userKey: "dinda",
        daysAgo: 18,
        content:
          "Menyimpan satu kalimat pemicu saat ide muncul memang cara paling ampuh.",
      },
    ],
  },
  // Interaksi untuk 7 artikel PUBLISHED tambahan
  {
    slug: "memahami-prisma-orm-dan-relasi-database-di-nodejs",
    likes: [
      { userKey: "arya", daysAgo: 0.5 },
      { userKey: "nabila", daysAgo: 1 },
      { userKey: "rafi", daysAgo: 0.5 },
      { userKey: "dinda", daysAgo: 1 },
    ],
    bookmarks: [
      { userKey: "rafi", daysAgo: 0.5 },
      { userKey: "dinda", daysAgo: 1 },
    ],
    comments: [
      {
        userKey: "rafi",
        daysAgo: 0.5,
        content:
          "Bagian penggunaan _count untuk menghindari query N+1 sangat jelas contohnya.",
      },
      {
        userKey: "nabila",
        daysAgo: 1,
        content:
          "Ringkas tapi padat, enak dibaca ulang saat merancang schema baru.",
      },
    ],
  },
  {
    slug: "teknik-menyunting-naskah-sendiri-sebelum-terbit",
    likes: [
      { userKey: "arya", daysAgo: 1 },
      { userKey: "dinda", daysAgo: 2 },
      { userKey: "rafi", daysAgo: 1 },
    ],
    bookmarks: [
      { userKey: "arya", daysAgo: 1 },
      { userKey: "dinda", daysAgo: 2 },
    ],
    comments: [
      {
        userKey: "dinda",
        daysAgo: 1,
        content:
          "Tips membaca dengan suara pelan selalu berhasil menemukan kalimat yang janggal.",
      },
      {
        userKey: "arya",
        daysAgo: 1,
        content:
          "Betul sekali soal memangkas paragraf pembuka yang terlalu umum.",
      },
    ],
  },
  {
    slug: "mengubah-catatan-kuliah-menjadi-artikel-yang-enak-dibaca",
    likes: [
      { userKey: "nabila", daysAgo: 2 },
      { userKey: "rafi", daysAgo: 2 },
    ],
    bookmarks: [{ userKey: "rafi", daysAgo: 2 }],
    comments: [
      {
        userKey: "rafi",
        daysAgo: 2,
        content:
          "Mau saya praktikkan untuk merapikan catatan kuliah minggu ini.",
      },
    ],
  },
  {
    slug: "checklist-code-review-sederhana-untuk-tim-kecil",
    likes: [
      { userKey: "nabila", daysAgo: 4 },
      { userKey: "rafi", daysAgo: 3 },
      { userKey: "dinda", daysAgo: 4 },
    ],
    bookmarks: [{ userKey: "nabila", daysAgo: 4 }],
    comments: [
      {
        userKey: "nabila",
        daysAgo: 4,
        content:
          "Empat poin checklist ini praktis dan tidak terasa memberatkan tim.",
      },
    ],
  },
  {
    slug: "ritual-membaca-20-menit-sebelum-tidur",
    likes: [
      { userKey: "nabila", daysAgo: 8 },
      { userKey: "rafi", daysAgo: 8 },
    ],
    bookmarks: [{ userKey: "nabila", daysAgo: 8 }],
    comments: [
      {
        userKey: "nabila",
        daysAgo: 8,
        content:
          "Menjauhkan charger ponsel dari kasur memang langkah kecil yang efeknya besar.",
      },
    ],
  },
  {
    slug: "mengatasi-kebuntuan-menulis-tanpa-memaksakan-diri",
    likes: [{ userKey: "dinda", daysAgo: 12 }],
    bookmarks: [{ userKey: "dinda", daysAgo: 12 }],
    comments: [
      {
        userKey: "dinda",
        daysAgo: 12,
        content: "Menulis versi berantakan dulu bikin tekanan jauh berkurang.",
      },
    ],
  },
  {
    slug: "dasar-autentikasi-jwt-dan-cookie-httponly-untuk-web-modern",
    likes: [
      { userKey: "arya", daysAgo: 15 },
      { userKey: "rafi", daysAgo: 14 },
      { userKey: "dinda", daysAgo: 16 },
    ],
    bookmarks: [
      { userKey: "arya", daysAgo: 15 },
      { userKey: "rafi", daysAgo: 14 },
    ],
    comments: [
      {
        userKey: "rafi",
        daysAgo: 14,
        content:
          "Penjelasan perbedaan penyimpanan access token dan refresh token sangat mudah diikuti.",
      },
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run QA seed in production environment");
  }

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);

  const summary = await prisma.$transaction(
    async (tx) => {
      const userMap = new Map();
      for (const u of USERS) {
        const record = await tx.user.upsert({
          where: { email: u.email },
          update: {
            name: u.name,
            username: u.username,
            bio: u.bio,
          },
          create: {
            name: u.name,
            username: u.username,
            email: u.email,
            passwordHash,
            bio: u.bio,
            profileImagePath: null,
          },
        });
        userMap.set(u.key, record);
      }

      const topicMap = new Map();
      for (const t of TOPICS) {
        const record = await tx.topic.upsert({
          where: { slug: t.slug },
          update: { name: t.name },
          create: { name: t.name, slug: t.slug },
        });
        topicMap.set(t.slug, record);
      }

      const articleMap = new Map();
      for (const a of ARTICLES) {
        const author = userMap.get(a.authorKey);
        const topic = topicMap.get(a.topicSlug);
        const publishedAt =
          a.status === "PUBLISHED" ? daysAgo(a.publishedDaysAgo) : null;

        const record = await tx.article.upsert({
          where: { slug: a.slug },
          update: {
            userId: author.id,
            topicId: topic.id,
            title: a.title,
            subtitle: a.subtitle,
            contentMarkdown: a.contentMarkdown,
            status: a.status,
            publishedAt,
          },
          create: {
            userId: author.id,
            topicId: topic.id,
            title: a.title,
            subtitle: a.subtitle,
            slug: a.slug,
            contentMarkdown: a.contentMarkdown,
            coverImagePath: null,
            status: a.status,
            publishedAt,
          },
        });
        articleMap.set(a.slug, record);
      }

      const likeRows = [];
      const bookmarkRows = [];
      const desiredComments = [];
      const publishedArticleIds = [];

      for (const item of INTERACTIONS) {
        const article = articleMap.get(item.slug);
        if (!article || article.status !== "PUBLISHED") continue;
        publishedArticleIds.push(article.id);

        for (const like of item.likes) {
          const user = userMap.get(like.userKey);
          likeRows.push({
            userId: user.id,
            articleId: article.id,
            createdAt: daysAgo(like.daysAgo),
          });
        }

        for (const bm of item.bookmarks) {
          const user = userMap.get(bm.userKey);
          bookmarkRows.push({
            userId: user.id,
            articleId: article.id,
            createdAt: daysAgo(bm.daysAgo),
          });
        }

        for (const c of item.comments) {
          const user = userMap.get(c.userKey);
          desiredComments.push({
            userId: user.id,
            articleId: article.id,
            content: c.content,
            createdAt: daysAgo(c.daysAgo),
          });
        }
      }

      const [likeResult, bookmarkResult, existingComments] = await Promise.all([
        tx.like.createMany({ data: likeRows, skipDuplicates: true }),
        tx.bookmark.createMany({ data: bookmarkRows, skipDuplicates: true }),
        tx.comment.findMany({
          where: { articleId: { in: publishedArticleIds } },
          select: { userId: true, articleId: true, content: true },
        }),
      ]);

      const existingCommentKeys = new Set(
        existingComments.map((c) => `${c.userId}|${c.articleId}|${c.content}`),
      );
      const missingComments = desiredComments.filter(
        (c) =>
          !existingCommentKeys.has(`${c.userId}|${c.articleId}|${c.content}`),
      );

      const commentResult = missingComments.length
        ? await tx.comment.createMany({ data: missingComments })
        : { count: 0 };

      return {
        users: userMap.size,
        topics: topicMap.size,
        articles: articleMap.size,
        likesCreated: likeResult.count,
        likesTarget: likeRows.length,
        bookmarksCreated: bookmarkResult.count,
        bookmarksTarget: bookmarkRows.length,
        commentsCreated: commentResult.count,
        commentsTarget: desiredComments.length,
      };
    },
    { timeout: 60000 },
  );

  console.log("Seed completed:", JSON.stringify(summary));
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
