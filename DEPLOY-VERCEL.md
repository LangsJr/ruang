# Deploy Ruang ke Vercel

Ruang jalan terpisah di Vercel sebagai situs statis — tidak perlu Nginx / PM2 /
certbot, dan tidak mengganggu ManhDes di VPS.

> **Situs statis murni.** Satu `index.html` + `assets/hero.webp`. Tidak ada
> server, database, atau build step. Tidak ada refresh otomatis — kalau ada
> perubahan, edit `index.html`, commit, push, Vercel redeploy sendiri.

## 0. Yang perlu disiapkan

1. Akun GitHub (gratis) dan akun Vercel (gratis, daftar pakai GitHub).
2. Folder ini: `ruang-vercel/`.

## 1. Push ke GitHub

Dari laptop/PC kamu:

```bash
cd ruang-vercel
git init
git add .
git commit -m "Ruang versi Vercel"
git branch -M main
git remote add origin https://github.com/LangsJr/ruang.git
git push -u origin main
```

Kalau repo `LangsJr/ruang` belum ada, buat dulu di github.com/new — namanya
`ruang`, Public, **jangan** centang “Add a README” (nanti bentrok).

## 2. Import di Vercel

1. Buka https://vercel.com/new — pilih repo `LangsJr/ruang` → **Import**.
2. Framework Preset: pilih **Other**.
3. Root Directory: biarkan `/` (root project ini).
4. Build Command: kosongkan / biarkan default. Output Directory: biarkan default.
5. Environment Variables: **tidak ada yang wajib**.
6. Klik **Deploy**. Tunggu 1–2 menit.

Setelah selesai, Vercel memberi URL, misalnya `https://ruang.vercel.app`.
Buka URL itu dan cek:

- Beranda menampilkan “Ruang — Ruang Kerja lang” dan 6 kartu bounty
- Jam WIB live berjalan dan hitung mundur tiap bounty tampil
- Gambar hero termuat
- Tautan ke repo GitHub dan post X terbuka

## 3. Domain sendiri (opsional)

Misalnya `ruang.manhdes.biz.id`:

1. Di Vercel: Project → **Settings → Domains** → tambah `ruang.manhdes.biz.id`.
2. Di Cloudflare (tempat DNS `manhdes.biz.id`): buat record **CNAME**:
   - Name: `ruang`
   - Target: `cname.vercel-dns.com.`
   - Proxy: matikan dulu (DNS only, awan abu-abu) saat verifikasi, setelah SSL aktif boleh dinyalakan lagi.
3. Tunggu 5–30 menit. SSL diurus otomatis oleh Vercel.

## Troubleshooting

- **Deploy gagal / 404:** buka Vercel → Deployments → klik deployment yang
  gagal → lihat log. Penyebab paling umum: `index.html` atau
  `assets/hero.webp` tidak ikut ter-push.
- **Hero tidak muncul:** pastikan `assets/hero.webp` ada di repo dan path di
  `index.html` tetap `assets/hero.webp`.
- **Jam/hitung mundur tidak jalan:** itu JavaScript di `index.html` — pastikan
  file ter-push utuh, bukan terpotong.
