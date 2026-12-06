# Sonora — Musik & Kreator

## Cara tercepat menjalankan preview lokal di Windows (tanpa Docker/MySQL)

Di PowerShell, dari folder proyek yang berisi `package.json`:

```powershell
pnpm install
Copy-Item .env.example .env
notepad .env
```

Di `.env`, biarkan `SONORA_LOCAL_DEV_STORE=true`. Ganti `MANUS_JWT_SECRET` dengan secret acak privat. Buat di PowerShell dengan:

```powershell
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Salin hasilnya ke baris `MANUS_JWT_SECRET` di `.env`, simpan, kemudian jalankan:

```powershell
pnpm dev
```

Buka <http://localhost:3000>, lalu pilih **Daftar**. Pada mode ini akun dan peran disimpan lokal di `.local-data/sonora-dev.json`; **tidak perlu Docker, MySQL, `pnpm db:up`, atau `pnpm db:migrate`**. Jangan gunakan mode ini untuk website publik/produksi. Folder data ini bersifat lokal untuk development.

## Menjalankan dengan MySQL

Jika Docker Desktop aktif dan Docker Engine berjalan, salin `.env.example` ke `.env`, set `SONORA_LOCAL_DEV_STORE=false`, lalu jalankan:

```powershell
pnpm db:up
pnpm db:migrate
pnpm dev
```

MySQL lokal berjalan melalui `docker-compose.yml`. Password di file tersebut hanya untuk pengembangan lokal. Untuk memakai MySQL lain, ubah `DATABASE_URL` di `.env`.

## Scripts

- `pnpm dev`: development server kompatibel Windows/macOS/Linux, port default 3000.
- `pnpm build` / `pnpm start`: build dan jalankan server produksi.
- `pnpm db:up` / `pnpm db:down`: start/stop MySQL Docker lokal.
- `pnpm db:migrate`: apply checked-in MySQL migrations.
- `pnpm check` / `pnpm test`: type-check dan tests.

Proyek ini menggunakan MySQL/Drizzle untuk database produksi. Contoh migrasi RLS di `supabase/migrations/` tidak aktif untuk proyek ini; file itu hanya relevan jika tabel memang dipindahkan ke Supabase.
