# Monitoring Backup Data Pasien

Dashboard monitoring untuk aplikasi **FPOS SALON** (database MySQL `dbsalon`).
Halaman ini menampilkan status backup ke komputer administrator: **berhasil / gagal**,
**lokasi file backup**, ukuran, dan panduan **import & convert ke Excel**.

Dibuat dengan **Next.js 14 (App Router)** dan siap di-deploy ke **Vercel**.

---

## 1. Struktur

```
Monitoring_Data/
├─ app/
│  ├─ layout.tsx          # layout + metadata
│  ├─ page.tsx            # dashboard (client, auto-refresh 10 detik)
│  ├─ globals.css         # tema lengkap (dark, aksen teal/emerald)
│  └─ api/backup/route.ts # API terima (POST) & ambil (GET) laporan backup
├─ lib/store.ts           # penyimpanan (Upstash Redis / memori)
├─ package.json
├─ next.config.mjs
├─ tsconfig.json
└─ .env.example
```

File `.bat` monitoring ada di: `FPOS SALON/BackupTools_Monitor.bat`.

---

## 2. Deploy ke Vercel

1. Push folder `Monitoring_Data` ke sebuah repository GitHub/GitLab.
2. Buka <https://vercel.com/new> → import repository tersebut.
3. Framework preset otomatis **Next.js** (tidak perlu setting khusus).
4. (Sangat disarankan) Aktifkan penyimpanan permanen — lihat bagian 3.
5. Klik **Deploy**. Setelah selesai, Anda dapat URL, contoh:
   `https://monitoring-data-pasien.vercel.app`

> Tanpa database, data tetap tampil tetapi hanya tersimpan di memori (bisa hilang saat
> server restart / instance berbeda). Untuk produksi, aktifkan Upstash Redis (gratis).

---

## 3. Penyimpanan permanen (Upstash Redis - gratis)

1. Daftar di <https://upstash.com>, buat database Redis.
2. Salin **UPSTASH_REDIS_REST_URL** dan **UPSTASH_REDIS_REST_TOKEN**.
3. Di Vercel: **Project Settings → Environment Variables**, tambahkan kedua variabel.
4. Redeploy.

Jika kedua variabel tidak diisi, aplikasi tetap jalan dengan penyimpanan memori.

---

## 4. Menghubungkan file .bat ke server

Edit `FPOS SALON/BackupTools_Monitor.bat` bagian atas:

```bat
set "SERVER_URL=https://monitoring-data-pasien.vercel.app"
```

Ganti dengan URL Vercel Anda (tanpa garis miring di akhir). Saat backup dijalankan,
file `.bat` otomatis mengirim laporan (status, komputer, waktu, lokasi, ukuran) ke
`/api/backup`, dan dashboard akan menampilkannya secara live.

Jika `SERVER_URL` dibiarkan sebagai placeholder, backup tetap berjalan normal dan
laporan online dilewati.

---

## 5. Menjalankan lokal (opsional)

```bash
cd Monitoring_Data
npm install
npm run dev
# buka http://localhost:3000
```

---

## 6. Alur di halaman web

- **Hero status**: berhasil (hijau) / gagal (merah) / menunggu (biru).
- **Detail**: komputer, aplikasi & database, nama file, ukuran.
- **Lokasi file backup** + tombol **Copy Path** untuk dipakai saat import.
- **Riwayat backup** terakhir (timeline).
- **Panduan** import ke MySQL & convert ke Excel.