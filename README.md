# RutinFlow — Manajemen Waktu, Goals, Tugas (Kerjaan/Kuliah) & Habit Tracker

[![Live Demo](https://img.shields.io/badge/Live%20Demo-rutinflowapp.vercel.app-2563EB?style=for-the-badge&logo=vercel&logoColor=white)](https://rutinflowapp.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Cloud%20Sync-3ECF8E?style=for-the-badge&logo=supabase&logoColor=0f172a)](https://supabase.com/)

🌐 **[Buka Aplikasi Live → https://rutinflowapp.vercel.app/](https://rutinflowapp.vercel.app/)**

Aplikasi web pribadi responsif (PWA) berbasis **Next.js App Router + Tailwind CSS + Supabase**, siap dijalankan secara lokal dan di-deploy gratis ke **Vercel (Hobby)** + **Supabase (Free Tier)**.

## Fitur Utama
- **Hari Ini:** Hero dinamis + hitung mundur tidur, *Tutup Hari* (Evening Review: Mood + Jam Tidur), Gamifikasi (XP, Level, Koin, Misi Harian), Tugas & Habit hari ini.
- **Tugas:** Kategori `Kerjaan`, `Kuliah`, `Pribadi`, sub-tugas, *Auto Carry-Over*, *Salin dari hari lain*, Kalender mingguan/bulanan, dan **Hitung Mundur (Countdown)**.
- **Jadwal & Mode Fokus:** Time Blocking harian & template jadwal mingguan kuliah/kerja + Timer Fokus / Pomodoro.
- **Habit Grid:** Matriks multi-bulan bergaya *Rutin* dengan streak api oranye/biru.
- **Goals & Refleksi:** Target Mingguan (Week 1–5) & Bulanan terhubung otomatis ke tugas/habit + *Mood Reflection* & *Monthly Learning*.
- **Jadwal Sholat & Notifikasi:** Jadwal sholat Kemenag RI (MyQuran API) + pengingat browser/PWA.
- **Rapor Integrate Sheet & Export:** Laporan 1 halaman bergaya `integratesheet.png` dengan **Export PDF**, **Export PNG High-Res**, **Export Excel (`.xlsx`)** 4-sheet berformula hidup, dan **Backup JSON**.

## 1. Menjalankan di Lokal
```bash
npm install
npm run dev
```
Buka `http://localhost:3000`.
> **Tanpa setup database pun langsung jalan!** Jika `.env.local` belum diisi, aplikasi otomatis berjalan dalam **Mode Lokal (Browser LocalStorage)** lengkap dengan data contoh.

## 2. Mengaktifkan Sync Cloud (Supabase Free)
1. Buat project gratis di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, salin & jalankan seluruh isi file `supabase/migrations/001_initial_schema.sql`.
3. Buat file `.env.local` (salin dari `.env.local.example`) lalu isi:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
   NEXT_PUBLIC_ALLOW_SIGNUP=true
   ```
4. Buka `/login` untuk mendaftar akun pribadi Anda. Setelah akun jadi, ubah `NEXT_PUBLIC_ALLOW_SIGNUP=false` agar pendaftaran publik tertutup.

## 3. Deploy Gratis ke Vercel
1. Push folder `rutinflow` ini ke GitHub (repo private/public).
2. Login ke [vercel.com](https://vercel.com) → **Add New Project** → pilih repo GitHub Anda.
3. Masukkan Environment Variables yang sama di menu **Settings → Environment Variables**.
4. Klik **Deploy** → aplikasi langsung online dengan HTTPS & siap di-install sebagai **PWA** di HP!
5. Tambahkan URL Vercel Anda (`https://nama-app.vercel.app`) ke **Supabase → Authentication → URL Configuration → Redirect URLs**.
