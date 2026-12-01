# Menyiapkan akun admin CareerPath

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
4. Menu **Admin** akan muncul. Admin dapat melihat semua pengajuan Premium dan menyetujui atau menolaknya.

Jangan memakai `user_metadata` untuk peran admin karena pengguna dapat mengubah metadata tersebut sendiri. Untuk mencabut akses, hapus properti `role` dari `raw_app_meta_data`, lalu minta admin keluar dan masuk kembali.
