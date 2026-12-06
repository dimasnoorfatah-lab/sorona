# Sonora — rencana implementasi

## Produk dan pendekatan
<<<<<<< HEAD
Sonora adalah ruang musik orisinal untuk pendengar dan kreator. Autentikasi aplikasi menggunakan email dan password melalui backend Sonora. Form masuk/daftar tersedia sebelum pemilihan peran; password diproses dengan scrypt dan tidak pernah disimpan sebagai teks biasa. Setelah autentikasi tervalidasi, pengguna yang belum memiliki `musicRole` memilih pendengar atau kreator, lalu peran disimpan per akun.
=======
Sonora adalah ruang musik orisinal untuk pendengar dan kreator. Autentikasi Manus yang sudah ada tetap dipertahankan. Alur halaman awal menampilkan tab Masuk/Daftar sebelum pemilihan peran; Google menjadi metode masuk/daftar baru dengan akun otomatis dibuat pada login Google pertama yang berhasil. Tidak menambah akun email/password. Setelah autentikasi tervalidasi, pengguna yang belum memiliki `musicRole` memilih pendengar atau kreator, lalu peran disimpan per akun.
>>>>>>> 86fe5fd84367cd3aeadaa5c913320715eb3952dc

Dashboard kreator memperoleh pengelolaan rilisan untuk distribusi di dalam Sonora: unggah audio, metadata rilisan, simpan sebagai draf privat, atau pilih secara eksplisit agar rilisan langsung tayang di katalog Sonora untuk pendengar. Audio privat tetap di ruang `private/` dan hanya dapat diputar oleh kreatornya melalui URL bertanda tangan berjangka pendek. Audio untuk rilisan yang dipublikasikan disimpan di ruang `public/`. Katalog pendengar menampilkan rilisan publik Sonora. Ini bukan pengiriman ke Spotify, Apple Music, atau layanan eksternal; analitik eksternal belum disediakan.

Identitas Google dipetakan ke ID internal deterministik berbasis hash SHA-256 atas `sub` Google, bukan email; akun Manus dan Google tidak digabung otomatis berdasarkan alamat email. Callback Google memvalidasi state satu-kali yang terikat cookie, memeriksa email terverifikasi, menukar kode secara server-side, lalu membuat sesi aplikasi dengan cookie milik Sonora yang berbeda dari cookie Manus. Kredensial Google hanya dibaca di server.

## Desain
- Alternatif: editorial Swiss bernuansa hangat (0,07); studio malam neon dengan aksen limau (0,06); minimalisme pastel terang (0,04). Dipilih secara acak dari opsi berekor probabilitas rendah: studio malam.
- **Design Movement:** antarmuka streaming kontemporer, dibingkai seperti ruang dengar studio malam.
- **Core Principles:** gelap namun berkontras; aksi masuk langsung terlihat; peran mudah dipahami; komponen ramah layar ponsel.
- **Color Philosophy:** dasar tinta arang memberi suasana fokus; hijau-limau khas Sonora menjadi energi dan penanda aksi; warna spektrum artwork menjadi aksen, bukan merek Spotify.
- **Layout Paradigm:** sidebar navigasi dan area utama editorial asimetris, dengan panel masuk dan kartu konten sebagai lapisan fokus.
- **Signature Elements:** mark gelombang suara abstrak; aksen garis lime; kartu artwork abstrak bergradasi.
- **Interaction Philosophy:** login/daftar dahulu; setelah identitas berhasil diverifikasi, pengguna memilih peran dan memperoleh dashboard sesuai perannya.
- **Animation:** transisi opacity/translate singkat, hover kartu sedikit terangkat; prefers-reduced-motion dihormati.
- **Typography System:** DM Sans untuk isi/UI dan Space Grotesk untuk judul, hierarki tebal dengan headline ringkas.
- **Brand Essence:** ruang musik untuk pendengar dan para pembuatnya; hangat, tegas, terbuka.
- **Brand Voice:** mengajak dan spesifik; contoh: “Temukan suara yang terasa milikmu.” dan “Bawa musikmu ke pendengar berikutnya.”
- **Wordmark & Logo:** wordmark Sonora dengan ikon gelombang suara abstrak.
- **Signature Brand Color:** hijau-limau Sonora.

## Arsitektur dan struktur
- `client/src/pages/Home.tsx`: tab masuk/daftar (Google dan Manus), pemilihan peran pascaautentikasi, dashboard pendengar, formulir dan daftar rilisan kreator, serta katalog Sonora.
- `client/src/index.css`: gaya UI, status unggah, kartu katalog, formulir, dan kontrol responsif.
- `shared/const.ts`: nama cookie sesi Google yang terpisah dari cookie platform Manus.
<<<<<<< HEAD
- `server/emailAuth.ts`: endpoint pendaftaran/login email-password dan cookie sesi aplikasi.
=======
- `server/_core/oauth.ts` dan route Google: callback Manus tetap aktif; endpoint Google start/callback menangani state CSRF, token, userinfo, validasi `email_verified`, sinkronisasi akun, dan pengalihan ke halaman aplikasi.
>>>>>>> 86fe5fd84367cd3aeadaa5c913320715eb3952dc
- `server/_core/sdk.ts`, `server/_core/cookies.ts`, dan `server/routers.ts`: verifikasi sesi Manus/Google, logout kedua sesi, serta prosedur role/rilisan terproteksi.
- `drizzle/schema.ts` serta migration Drizzle aditif: tabel `music_releases` milik user, metadata, status draf/published, dan kunci objek audio.
- `server/db.ts`: pembacaan daftar rilisan pemilik/katalog, penciptaan rilisan, dan lookup otorisasi.
- `server/storage.ts`: unggah audio ke object storage dengan klasifikasi publik/privat; route audio memeriksa pemilik untuk draf dan memberi URL privat sementara tanpa membocorkan key privat ke klien.
- `server/_core/index.ts`: route upload/audio sebelum tRPC; registrasi handler di `server/musicRoutes.ts` memvalidasi autentikasi, peran kreator, MIME, metadata, dan batas berkas 25 MiB agar request body tetap di bawah limit ingress.
- `public/manus-routes.json`: tetap menyatakan route halaman `/`.

Gunakan database MySQL dan penyimpanan objek yang telah disediakan. Perubahan skema bersifat aditif; tidak menghapus atau merombak tabel/data yang ada. Pengguna memilih secara eksplisit apakah rilisan langsung masuk katalog publik; draf tetap privat. Kredensial Google tidak dimasukkan ke source code atau bundle klien. Tidak menggunakan aset/merek audio berhak cipta.

## Batasan produk
<<<<<<< HEAD
Pendaftaran dan login memakai email/password; sesi ditandatangani backend dan menggunakan cookie httpOnly. Upload menerima format audio umum hingga 25 MiB per file. Hanya metadata rilisan dan playback audio di katalog Sonora yang aktif; statistik audiens tetap ditampilkan sebagai belum tersedia, bukan data simulasi.


## Keamanan database
Proyek lampiran menggunakan MySQL/Drizzle, bukan Supabase. Draft rilisan dibatasi oleh endpoint server ke user terautentikasi dan creatorUserId; katalog publik hanya mengembalikan status published. Contoh migrasi RLS Supabase tersedia di `supabase/migrations/`, tetapi harus disesuaikan dan dijalankan pada project Supabase yang benar sebelum dianggap aktif.
=======
Login/daftar lewat Google membuat akun baru saat pertama masuk; Manus tetap menjadi pilihan login yang valid. Tidak ada registrasi email/password, penautan akun otomatis berbasis email, atau integrasi distribusi pihak ketiga. Upload menerima format audio umum hingga 25 MiB per file. Hanya metadata rilisan dan playback audio di katalog Sonora yang aktif; statistik audiens tetap ditampilkan sebagai belum tersedia, bukan data simulasi.
>>>>>>> 86fe5fd84367cd3aeadaa5c913320715eb3952dc
