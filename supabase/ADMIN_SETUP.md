# Menyiapkan Database & Akun Admin CareerPath

## 1. Jalankan Migrasi Database

Jalankan seluruh file SQL di folder `supabase/migrations/` secara berurutan di Supabase SQL Editor (atau via Supabase CLI `supabase db push`):

1. `20261201014223_premium_payment_requests_admin.sql` — tabel verifikasi transfer DANA `premium_payment_requests`.
2. `20261201014847_optimize_payment_request_admin_policies.sql` — optimasi index dan policy RLS.
3. `20261201185500_careerpath_full_schema.sql` — indeks unik pembayaran, trigger review, `profiles`, `user_progress`, dan `institution_inquiries`.
4. `20261202023000_admin_cms_and_settings.sql` — akses analitik admin ke `user_progress`, tabel `app_settings` (pengaturan fitur, harga, nomor DANA, banner global), dan tabel `cms_content` (manajemen karier, lowongan kurasi, sertifikat, artikel, dan bank soal wawancara).
5. `20261202110000_site_content_cms.sql` — migrasi konten dari versi sebelumnya. Biarkan berkas ini dalam urutan migrasi; aplikasi terbaru menggunakan `cms_content` dari migrasi sebelumnya.

## 2. Menyiapkan Akun Admin

Dashboard admin menggunakan klaim `app_metadata.role = 'admin'` dari Supabase Auth. Klaim ini tidak dapat diubah oleh pengguna dari browser dan dipakai oleh Row Level Security.

1. Buat akun CareerPath dan konfirmasi email admin.
2. Di Supabase Dashboard, buka SQL Editor dan jalankan perintah berikut (ganti alamat email dengan akun admin milikmu):

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('role', 'admin')
where lower(email) = lower('mradinkafairuz@gmail.com');
```

3. Pastikan query mengubah tepat satu baris, lalu keluar dan masuk kembali ke CareerPath melalui halaman **Masuk** agar token JWT memuat klaim `role: 'admin'`.
4. Menu **Admin** akan muncul otomatis di sidebar untuk mengakses Ringkasan & Grafik, Verifikasi Pembayaran & Prospek Kampus, Manajemen Konten, Daftar Pengguna, dan Pengaturan Sistem.

Jangan memakai `user_metadata` untuk peran admin karena pengguna dapat mengubah metadata tersebut sendiri. Untuk mencabut akses, hapus properti `role` dari `raw_app_meta_data`, lalu minta admin keluar dan masuk kembali.
