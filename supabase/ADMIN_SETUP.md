# Menyiapkan Database & Akun Admin CareerPath

## 1. Jalankan Migrasi Database

Jalankan seluruh file SQL di folder `supabase/migrations/` secara berurutan di Supabase SQL Editor (atau via Supabase CLI `supabase db push`):

1. `20261201014223_premium_payment_requests_admin.sql` — tabel verifikasi transfer DANA `premium_payment_requests`.
2. `20261201014847_optimize_payment_request_admin_policies.sql` — optimasi index dan policy RLS.
3. `20261201185500_careerpath_full_schema.sql` — menambahkan:
   - Indeks unik agar satu pengguna hanya dapat memiliki satu pengajuan `pending` pada saat yang sama dan satu referensi transfer tidak dapat dipakai ulang.
   - Trigger `enforce_payment_request_review` untuk mencatat `reviewed_by` dan `reviewed_at`.
   - Tabel `public.profiles` (agar nama & email pengaju tampil di Dashboard Admin).
   - Tabel `public.user_progress` (sinkronisasi Tes Potensi, Peta Belajar, Portofolio, Latihan STAR, dan Lamaran).
   - Tabel `public.institution_inquiries` (pengajuan Paket Institusi dari kampus/mitra).

## 2. Menyiapkan Akun Admin

Dashboard admin menggunakan klaim `app_metadata.role = 'admin'` dari Supabase Auth. Klaim ini tidak dapat diubah oleh pengguna dari browser dan dipakai oleh Row Level Security.

1. Buat akun CareerPath dan konfirmasi email admin.
2. Di Supabase Dashboard, buka SQL Editor dan jalankan perintah berikut. Ganti alamat contoh dengan email akun admin yang sudah dibuat.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('role', 'admin')
where lower(email) = lower('admin@example.com');
```

3. Pastikan query mengubah tepat satu baris, lalu keluar dan masuk kembali ke CareerPath agar token memuat klaim admin terbaru.
4. Menu **Admin** akan muncul. Admin dapat memfilter dan memverifikasi pengajuan pembayaran DANA (termasuk menulis catatan/alasan penolakan `admin_note`) serta memantau prospek Paket Institusi.

Jangan memakai `user_metadata` untuk peran admin karena pengguna dapat mengubah metadata tersebut sendiri. Untuk mencabut akses, hapus properti `role` dari `raw_app_meta_data`, lalu minta admin keluar dan masuk kembali.
