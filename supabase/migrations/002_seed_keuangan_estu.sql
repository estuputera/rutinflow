-- Seed Rencana Keuangan Timothy Ronald untuk Estu (estuega7@gmail.com)
-- Jalankan 1x di Supabase Dashboard -> SQL Editor -> New Query -> Run

DO $$
DECLARE
  v_user_id UUID;
  g_m_dec1 UUID := uuid_generate_v4();
  g_w_dec4 UUID := uuid_generate_v4();
  g_m_jan1 UUID := uuid_generate_v4();
  g_m_jan2 UUID := uuid_generate_v4();
  g_m_jan3 UUID := uuid_generate_v4();
  g_w_jan1 UUID := uuid_generate_v4();
  g_w_jan2 UUID := uuid_generate_v4();
  g_w_jan3 UUID := uuid_generate_v4();
  g_w_jan4 UUID := uuid_generate_v4();
  t1 UUID := uuid_generate_v4();
  t2 UUID := uuid_generate_v4();
  t3 UUID := uuid_generate_v4();
  t4 UUID := uuid_generate_v4();
  t5 UUID := uuid_generate_v4();
  t6 UUID := uuid_generate_v4();
  t7 UUID := uuid_generate_v4();
  t8 UUID := uuid_generate_v4();
  t9 UUID := uuid_generate_v4();
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'estuega7@gmail.com'
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User estuega7@gmail.com tidak ditemukan di auth.users';
  END IF;

  -- 1. GOALS (Bulanan & Mingguan)
  INSERT INTO public.goals (id, user_id, title, scope, category, year, month, week_number, progress_mode, manual_progress, is_completed) VALUES
    (g_m_dec1, v_user_id, 'Fondasi Asset Tracker (Cut-Off 25 Des) & Kunci Spending Cap Rp 750rb', 'monthly', 'pribadi', 2026, 12, NULL, 'auto', 0, FALSE),
    (g_w_dec4, v_user_id, 'Buat Personal Balance Sheet #1 (25 Des) & Pisahkan Kantong Spending Rp 750rb', 'weekly', 'pribadi', 2026, 12, 4, 'auto', 0, FALSE),
    (g_m_jan1, v_user_id, 'Jalankan Sistem Ngatur Duit Tanpa Ribet (Asset Tracker + Spending Cap Rp 750rb + Auto-Invest)', 'monthly', 'pribadi', 2027, 1, NULL, 'auto', 0, FALSE),
    (g_m_jan2, v_user_id, 'Pertahankan Status 100% Bebas Utang Konsumtif & Zero PayLater', 'monthly', 'pribadi', 2027, 1, NULL, 'auto', 0, FALSE),
    (g_m_jan3, v_user_id, 'Tingkatkan Income Freelance Videografi > Rp 800rb/bln (100% Surplus ke Aset)', 'monthly', 'kerjaan', 2027, 1, NULL, 'auto', 0, FALSE),
    (g_w_jan1, v_user_id, 'Kunci Benteng Bebas Utang (Matikan PayLater & Cek Kebocoran Pengeluaran)', 'weekly', 'pribadi', 2027, 1, 1, 'auto', 0, FALSE),
    (g_w_jan2, v_user_id, 'Riset Platform Legal OJK/Bappebti, Cek Management Fee & Mulai Investasi Rutin', 'weekly', 'pribadi', 2027, 1, 2, 'auto', 0, FALSE),
    (g_w_jan3, v_user_id, 'Pelajari Sewa vs Beli & Susun Strategi Naikkan Income Videografi', 'weekly', 'kerjaan', 2027, 1, 3, 'auto', 0, FALSE),
    (g_w_jan4, v_user_id, 'Cut-Off Asset Tracker 25 Januari & Evaluasi Kenaikan Net Worth Bulan 1', 'weekly', 'pribadi', 2027, 1, 4, 'auto', 0, FALSE);

  -- 2. TASKS (9 Tugas Bertahap)
  INSERT INTO public.tasks (id, user_id, goal_id, title, description, category, context_tag, priority, scheduled_date, scheduled_time, estimated_minutes, is_completed, is_extra, sort_order) VALUES
    (t1, v_user_id, g_m_dec1, 'Audit Aset Awal (Personal Balance Sheet Pertama)', 'Langkah 1 Timothy Ronald: catat seluruh aset yang dimiliki saat ini sebagai titik awal Net Worth.', 'pribadi', 'Keuangan', 'high', '2026-12-24', '20:00', 30, FALSE, FALSE, 1),
    (t2, v_user_id, g_w_dec4, 'Buat Sheet Asset Tracker Bulanan & Isi Cut-Off 25 Desember', 'Tentukan tanggal cut-off tetap tanggal 25 setiap bulan untuk memantau naik/turunnya Net Worth.', 'pribadi', 'Keuangan', 'high', '2026-12-25', '19:30', 30, FALSE, FALSE, 2),
    (t3, v_user_id, g_m_dec1, 'Kunci Spending Cap Rp 750.000/bulan & Pisahkan Rekening/Kantong', 'Langkah 2 Timothy Ronald: pakai nominal tetap (rekomendasi Rp 750rb/bln), bukan persen 50/30/20, dan pisahkan ke rekening khusus.', 'pribadi', 'Keuangan', 'high', '2026-12-26', '19:30', 25, FALSE, FALSE, 3),
    (t4, v_user_id, g_m_jan3, 'Terapkan Aturan Surplus Freelance Videografi = 100% Aset', 'Saat penghasilan freelance naik di atas Rp 800rb, Spending Cap tetap Rp 750rb agar seluruh selisihnya mempercepat investasi.', 'kerjaan', 'Keuangan', 'medium', '2026-12-28', '20:00', 20, FALSE, FALSE, 4),
    (t5, v_user_id, g_m_jan2, 'Pasang Benteng Bebas Utang Konsumtif (Zero PayLater & Prinsip 3L)', 'Karena sudah bebas utang, kunci kebiasaan agar tidak pernah terjebak cicilan konsumtif atau paylater.', 'pribadi', 'Keuangan', 'high', '2027-01-02', '19:30', 20, FALSE, FALSE, 5),
    (t6, v_user_id, g_w_jan2, 'Riset Platform Legal (OJK/Bappebti) & Cek Management Fee di Prospektus', 'Langkah 4 Timothy Ronald: jangan sampai kehilangan uang di skema bodong dan hindari potongan biaya tahunan tinggi.', 'pribadi', 'Keuangan', 'high', '2027-01-07', '20:00', 45, FALSE, FALSE, 6),
    (t7, v_user_id, g_m_jan1, 'Aktifkan Otomasi Investasi Rutin (Prinsip Time in The Market)', 'Langkah 3 Timothy Ronald: konsisten beli otomatis setiap dapat penghasilan, bukan menunggu timing pasar.', 'pribadi', 'Keuangan', 'high', '2027-01-12', '19:30', 30, FALSE, FALSE, 7),
    (t8, v_user_id, g_w_jan3, 'Pelajari Hitungan Sewa vs Beli & Rencana Naikkan Income Videografi', 'Pahami unrecoverable cost agar tidak FOMO aset berat terlalu dini, sambil fokus memperbesar income videografi.', 'kerjaan', 'Videografi & Keuangan', 'medium', '2027-01-18', '20:00', 35, FALSE, FALSE, 8),
    (t9, v_user_id, g_w_jan4, 'Cut-Off Asset Tracker #2 (25 Januari) & Evaluasi Net Worth Bulan 1', 'Update Personal Balance Sheet tanggal 25 Januari dan catat penyebab kenaikan/penurunan Net Worth.', 'pribadi', 'Keuangan', 'high', '2027-01-25', '19:30', 25, FALSE, FALSE, 9);

  -- 3. SUBTASKS (26 Sub-tugas Praktis)
  INSERT INTO public.subtasks (task_id, user_id, title, is_completed, sort_order) VALUES
    (t1, v_user_id, 'Catat semua saldo cash, rekening bank, e-wallet, tabungan & investasi saat ini', FALSE, 1),
    (t1, v_user_id, 'Catat gear videografi milik sendiri di baris aset produktif (terpisah dari aset likuid)', FALSE, 2),
    (t1, v_user_id, 'Konfirmasi liabilitas/utang = Rp 0 & hitung Total Net Worth awal', FALSE, 3),
    (t2, v_user_id, 'Buat Google Sheet/Excel: kolom Cash, Dana Darurat, Investasi, Liabilitas, Net Worth', FALSE, 1),
    (t2, v_user_id, 'Tambahkan kolom Catatan Alasan Net Worth Naik/Turun tiap bulan', FALSE, 2),
    (t2, v_user_id, 'Isi snapshot baseline tanggal 25 Desember 2026', FALSE, 3),
    (t3, v_user_id, 'Review kecocokan angka Rp 750rb/bln (±Rp 25rb/hari, sudah termasuk hobi secukupnya)', FALSE, 1),
    (t3, v_user_id, 'Siapkan Kantong/Rekening #1 khusus Spending Cap (QRIS & jajan harian)', FALSE, 2),
    (t3, v_user_id, 'Siapkan Kantong/Rekening #2 khusus Dana Darurat & Investasi (pantang disentuh jajan)', FALSE, 3),
    (t4, v_user_id, 'Tetapkan target Dana Darurat mini: 3x Spending Cap = Rp 2.250.000', FALSE, 1),
    (t4, v_user_id, 'Aturan Bulan 1-3: 60% surplus masuk Dana Darurat (RDPU), 40% mulai investasi pertumbuhan', FALSE, 2),
    (t4, v_user_id, 'Aturan Bulan 4+: setelah Dana Darurat penuh, 80-100% surplus langsung masuk investasi', FALSE, 3),
    (t5, v_user_id, 'Pastikan fitur PayLater / pinjaman konsumtif di e-commerce & e-wallet tidak diaktifkan', FALSE, 1),
    (t5, v_user_id, 'Jika kelak memakai kartu kredit, kunci aturan: perlakukan seperti debit & bayar lunas 100%', FALSE, 2),
    (t6, v_user_id, 'Verifikasi legalitas platform investasi resmi (OJK untuk RD/Saham, Bappebti untuk Kripto)', FALSE, 1),
    (t6, v_user_id, 'Buka prospektus 2-3 Reksa Dana Pasar Uang & Indeks Saham lalu bandingkan expense ratio/fee', FALSE, 2),
    (t6, v_user_id, 'Catat red-flag investasi bodong: robot trading, titip dana, money game, profit pasti tinggi', FALSE, 3),
    (t7, v_user_id, 'Tentukan alokasi rutin sesuai usia muda (RDPU untuk Dana Darurat + Indeks Saham/Kripto terukur)', FALSE, 1),
    (t7, v_user_id, 'Lakukan pembelian investasi rutin pertama & aktifkan jadwal auto-invest bulanan', FALSE, 2),
    (t7, v_user_id, 'Terapkan aturan: tiap fee proyek videografi cair, langsung transfer porsi investasi di hari yang sama', FALSE, 3),
    (t8, v_user_id, 'Ringkas konsep unrecoverable cost sewa vs beli rumah (bunga, pajak, perawatan)', FALSE, 1),
    (t8, v_user_id, 'Susun 3 paket jasa videografi (reels UMKM, dokumentasi event/kampus, retainer konten)', FALSE, 2),
    (t8, v_user_id, 'Hubungi minimal 5 calon klien/UMKM untuk target proyek tambahan bulan ini', FALSE, 3),
    (t9, v_user_id, 'Update seluruh saldo Cash, Dana Darurat, dan Investasi per 25 Januari 2027', FALSE, 1),
    (t9, v_user_id, 'Bandingkan Net Worth 25 Jan vs 25 Des & tulis alasan naik/turunnya di sheet', FALSE, 2),
    (t9, v_user_id, 'Evaluasi apakah pengeluaran berhasil patuh di bawah Spending Cap Rp 750rb', FALSE, 3);

  -- 4. HABITS (3 Habit Harian)
  INSERT INTO public.habits (user_id, goal_id, title, icon, color, frequency, time_of_day, monthly_target, is_active, sort_order) VALUES
    (v_user_id, g_m_jan1, 'Patuhi Spending Cap (Tanpa Jajan Impulsif)', 'shield', '#16A34A', 'daily', 'malam', 26, TRUE, 1),
    (v_user_id, g_m_jan1, 'Cek Sisa Kantong Spending Cap (2 Menit)', 'wallet', '#2563EB', 'daily', 'malam', 25, TRUE, 2),
    (v_user_id, g_m_jan3, 'Upgrade Skill / Outreach Klien Videografi 30m', 'video', '#7C3AED', 'daily', 'siang', 20, TRUE, 3);

  -- 5. COUNTDOWNS (Tanggal Cut-Off 25)
  INSERT INTO public.countdowns (user_id, title, category, target_date, is_pinned) VALUES
    (v_user_id, 'Cut-Off Asset Tracker #1', 'pribadi', '2026-12-25', TRUE),
    (v_user_id, 'Cut-Off Asset Tracker #2 & Evaluasi Net Worth', 'pribadi', '2027-01-25', FALSE);

  -- 6. MONTHLY LEARNING / PRINSIP REFLEKSI
  INSERT INTO public.monthly_reflections (user_id, year, month, type, content, sort_order) VALUES
    (v_user_id, 2026, 12, 'monthly_learning', 'Spending Cap tetap Rp 750rb/bln: setiap kenaikan income videografi otomatis jadi bahan bakar aset.', 1),
    (v_user_id, 2027, 1, 'monthly_learning', 'Jaga Spending Cap tetap Rp 750rb meski income videografi naik — 100% selisihnya masuk Dana Darurat & Investasi.', 1),
    (v_user_id, 2027, 1, 'monthly_learning', 'Time in the market mengalahkan timing the market: konsisten investasi di instrumen legal berbiaya (fee) rendah.', 2),
    (v_user_id, 2027, 1, 'monthly_learning', 'Pertahankan status bebas utang konsumtif, jauhi skema bodong, dan fokus perbesar skill videografi di usia muda.', 3);
END $$;
