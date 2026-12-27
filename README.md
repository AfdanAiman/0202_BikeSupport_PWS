# BikeSupport REST API — Backend E-Commerce & Manajemen Inventori Suku Cadang Sepeda

Repositori resmi layanan backend REST API untuk Proyek Akhir Mata Kuliah **Pengembangan Web Service (PWS) 2026** — Program Studi Teknologi Informasi, Universitas Muhammadiyah Yogyakarta.

- **Pengembang:** Afdan Aiman Saputra (20240140202)
- **Repositori GitHub:** https://github.com/AfdanAiman/0202_BikeSupport_PWS
- **Production Base URL (Vercel):** https://0202-bike-support-pws.vercel.app
- **Swagger UI (Online):** https://0202-bike-support-pws.vercel.app/api-docs
- **OpenAPI Spec (JSON):** https://0202-bike-support-pws.vercel.app/api-docs.json

---

## 1. Deskripsi Singkat

**BikeSupport REST API** adalah layanan backend terpusat untuk sistem e-commerce dan manajemen inventori suku cadang sepeda konvensional maupun *e-bike*. Layanan ini mengelola autentikasi JWT (*Access Token* & *Refresh Token*), otorisasi berbasis peran (*Admin* & *Customer*), 5 modul utama dengan fitur **CRUDS** (*Create, Read, Update, Delete, Search*), transaksi pesanan dengan penguncian stok atomik, unggah berkas gambar ke *cloud storage*, serta dokumentasi interaktif OpenAPI 3.0 (Swagger UI) yang telah di-*deploy* secara *serverless* di Vercel.

---

## 2. Arsitektur & Teknologi

- **Runtime & Framework:** Node.js, Express.js 5 (Arsitektur modular: `routes`, `controllers`, `models`, `middleware`, `services`, `docs`)
- **Database & ORM:** PostgreSQL Cloud (Supabase) dengan Sequelize ORM (7 entitas relasional beserta *Foreign Key* dan transaksi atomik)
- **Keamanan & Otorisasi:** JWT (`jsonwebtoken`) untuk *Access Token* & *Refresh Token*, *password hashing* dengan `bcryptjs`, dan *Role-Based Access Control* (`Admin` & `Customer`)
- **Manajemen Berkas:** Multer (`memoryStorage`) terintegrasi dengan **Supabase Storage** (bucket `bikesupport-uploads`) lengkap dengan penghapusan berkas otomatis (*auto-delete*) saat data dihapus/diperbarui
- **Dokumentasi API:** OpenAPI 3.0.3 via `swagger-ui-express` dengan aset CDN agar kompatibel pada lingkungan *serverless* Vercel
- **Deployment:** Vercel Serverless (`vercel.json`)

### Entitas Database Relasional (7 Tabel)
1. `users` — Data akun pengguna, *role* (`Admin`/`Customer`), dan status (`Aktif`/`Nonaktif`)
2. `categories` — Kategori suku cadang dan `extra_attributes` JSON
3. `products` — Katalog produk, harga, stok, `min_stock`, dan URL gambar Supabase Storage (relasi ke `categories`)
4. `product_attributes` — Spesifikasi dinamis per produk (relasi ke `products`)
5. `orders` — Header pesanan, total harga, alamat pengiriman, status pesanan, dan bukti pembayaran (relasi ke `users`)
6. `order_items` — Detail item pesanan (relasi ke `orders` & `products`)
7. `stock_movements` — Riwayat mutasi stok gudang `MASUK`/`KELUAR` dan `extra_attributes` JSON (relasi ke `products`)

---

## 3. Fitur Utama & Daftar Endpoint REST API

Seluruh 5 modul bisnis utama telah mendukung operasi **CRUDS** (*Create, Read, Update, Delete, Search*):

| Modul & Base Route | Hak Akses | Ringkasan Fitur & Query Pencarian |
| :--- | :--- | :--- |
| **Health** (`/`) | Publik | Pengecekan status server API dan tautan dokumentasi `/api-docs` |
| **Auth** (`/api/auth`) | Publik | `POST /register`, `POST /login` (menolak akun `Nonaktif`), `POST /refresh` (perbarui *Access Token*) |
| **Categories** (`/api/categories`) | Admin & Customer (`GET`), Admin (`POST/PUT/DELETE`) | CRUDS kategori suku cadang (`?search=`), `extra_attributes` JSON, & proteksi relasi produk |
| **Products** (`/api/products`) | Admin & Customer (`GET`), Admin (`POST/PUT/DELETE`) | CRUDS katalog produk (`?search=`, `?category_id=`), spesifikasi dinamis, unggah foto *multipart* ke Supabase Storage |
| **Orders** (`/api/orders`) | Customer & Admin | Checkout pesanan, riwayat milik sendiri (`/my`), unggah bukti transfer (`/:id/payment-proof`), pembatalan oleh Customer (`/:id/cancel`), update status Admin (`/:id/status`), & pencarian (`?search=`, `?status=`) |
| **Stock Movements** (`/api/stock-movements`) | Khusus Admin | CRUDS mutasi stok gudang `MASUK`/`KELUAR` (`?search=`, `?type=`, `?product_id=`) dengan sinkronisasi stok produk atomik |
| **Users** (`/api/users`) | Admin & Profil Mandiri (`/me`) | CRUDS manajemen pengguna (`?search=`, `?role=`, `?status=`), akses profil pribadi (`/me`), dan penonaktifan akun |

---

## 4. Panduan Penggunaan API

### A. Pengujian Online via Swagger UI (Disarankan)
1. Buka halaman **https://0202-bike-support-pws.vercel.app/api-docs**.
2. Pastikan dropdown **Servers** memilih **`/ - Server Aktif`** atau **`https://0202-bike-support-pws.vercel.app`**.
3. Jalankan **`POST /api/auth/login`** dengan salah satu akun bawaan di bawah, lalu salin nilai `accessToken` dari respons JSON.
4. Klik tombol **Authorize** di kanan atas, tempel `accessToken` (tanpa mengetik kata `Bearer`), lalu klik **Authorize** → **Close**.
5. Uji seluruh endpoint langsung menggunakan tombol **Try it out** → **Execute**.

### B. Akun Uji Coba Bawaan
- **Admin:** `admin@bikesupport.id` / `admin123`
- **Customer:** `customer@bikesupport.id` / `customer123`

### C. Menjalankan Secara Lokal
1. *Clone* repositori:
   ```bash
   git clone [https://github.com/AfdanAiman/0202_BikeSupport_PWS.git](https://github.com/AfdanAiman/0202_BikeSupport_PWS.git)
   cd 0202_BikeSupport_PWS
   ```
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env`, lalu isi variabel lingkungan berikut:

| Variabel | Keterangan |
| :--- | :--- |
| `PORT` | Port server lokal (default `3000`, tidak perlu diisi di Vercel) |
| `DATABASE_URL` | *Connection string* PostgreSQL Supabase (*Transaction/Session Pooler*) |
| `JWT_ACCESS_SECRET` | Kunci rahasia penandatanganan *Access Token* JWT |
| `JWT_REFRESH_SECRET` | Kunci rahasia penandatanganan *Refresh Token* JWT |
| `JWT_ACCESS_EXPIRES_IN` | Masa berlaku *Access Token* (contoh: `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | Masa berlaku *Refresh Token* (contoh: `7d`) |
| `SUPABASE_URL` | URL proyek Supabase (`https://<project-ref>.supabase.co`) |
| `SUPABASE_SECRET_KEY` | Kunci rahasia Supabase Storage untuk unggah/hapus berkas |
| `SUPABASE_BUCKET` | Nama bucket publik Supabase Storage (`bikesupport-uploads`) |

4. Sinkronisasi 7 tabel & isi data awal (opsional jika database masih kosong):
   ```bash
   npm run seed
   ```
5. Jalankan server lokal:
   ```bash
   npm run dev
   ```
   API aktif di `http://localhost:3000` dan Swagger UI lokal di `http://localhost:3000/api-docs`.

---

