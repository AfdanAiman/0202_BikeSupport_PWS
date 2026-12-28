// Mengimpor middleware Multer (penanganan upload multipart/form-data) dan modul bawaan path (ekstraksi ekstensi file)
const multer = require('multer');
const path = require('path');

// Menyimpan berkas unggahan sementara di memori (RAM/Buffer), bukan ke disk lokal,
// agar kompatibel dengan serverless Vercel (read-only filesystem) sebelum diunggah ke Supabase Storage
const storage = multer.memoryStorage();

// Daftar tipe MIME dan ekstensi berkas gambar yang diizinkan (validasi ganda untuk keamanan)
const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];
const allowedExtensions = ['.jpg', '.jpeg', '.png'];

// Fungsi filter untuk menyaring berkas sebelum diproses lebih lanjut oleh Multer
const fileFilter = (req, file, cb) => {
  // Mengambil ekstensi dari nama asli file lalu mengubahnya ke huruf kecil agar pengecekan konsisten
  const ext = path.extname(file.originalname).toLowerCase();
  
  if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
    
    cb(null, true);
  } else {
   
    const err = new Error('Format berkas tidak didukung. Hanya gambar JPG, JPEG, atau PNG yang diperbolehkan.');
    err.status = 400;
    cb(err, false);
  }
};

// Inisialisasi instance Multer dengan konfigurasi penyimpanan memori, filter format, dan batas ukuran file
const upload = multer({
  storage,
  fileFilter,
  limits: {
    // Batas maksimal ukuran berkas: 5 MB (5 x 1024 KB x 1024 Byte)
    fileSize: 5 * 1024 * 1024,
  },
});

// Mengekspor middleware upload agar bisa dipasang pada rute produk dan bukti pembayaran pesanan
module.exports = upload;