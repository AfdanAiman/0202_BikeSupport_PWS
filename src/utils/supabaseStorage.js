// Mengimpor modul bawaan path (ekstraksi ekstensi file) dan SDK resmi Supabase
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Menentukan nama bucket Supabase Storage dari environment variable (default: 'bikesupport-uploads')
const BUCKET_NAME = process.env.SUPABASE_BUCKET || 'bikesupport-uploads';

// Helper untuk membuat instance klien Supabase dengan kredensial server-side
function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  // Mendukung nama variabel SUPABASE_SECRET_KEY maupun fallback SUPABASE_SERVICE_ROLE_KEY
  const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Hentikan proses dengan pesan jelas jika konfigurasi Supabase belum diatur di .env / Vercel
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Konfigurasi SUPABASE_URL atau SUPABASE_SECRET_KEY belum diatur di environment.');
  }

  // persistSession dimatikan karena klien berjalan di sisi backend/serverless (stateless, tanpa penyimpanan sesi browser)
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
}

// Fungsi untuk mengunggah berkas gambar dari buffer memori Multer ke Supabase Storage dan mengembalikan URL publiknya
async function uploadImageToSupabase(file, folder = 'general') {
  const supabase = getSupabaseClient();
  // Ambil ekstensi asli file dalam huruf kecil (.jpg/.jpeg/.png)
  const ext = path.extname(file.originalname).toLowerCase();
  // Buat akhiran unik (timestamp + angka acak) agar nama file tidak pernah bentrok/menimpa file lain
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  // Susun path penyimpanan di dalam bucket (misal: products/img-1735...-12345.jpg)
  const objectPath = `${folder}/img-${uniqueSuffix}${ext}`;

  // Unggah buffer biner file ke bucket Supabase dengan tipe konten sesuai MIME asli dan tanpa menimpa file yang sudah ada (upsert: false)
  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(objectPath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  // Jika proses unggah ke cloud gagal, lempar error HTTP 500 agar ditangkap oleh controller dan memicu rollback transaksi DB
  if (error) {
    const uploadErr = new Error(`Gagal mengunggah gambar ke Supabase Storage: ${error.message}`);
    uploadErr.status = 500;
    throw uploadErr;
  }

  // Ambil dan kembalikan URL publik permanen untuk disimpan pada kolom image_url atau payment_proof_url di PostgreSQL
  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(objectPath);
  return data.publicUrl;
}

// Fungsi untuk menghapus berkas gambar dari Supabase Storage berdasarkan URL publiknya (auto-delete saat update/hapus/rollback)
async function deleteImageFromSupabase(imageUrl) {
  // Abaikan jika URL kosong atau bukan berupa string
  if (!imageUrl || typeof imageUrl !== 'string') {
    return;
  }

  // Cari penanda path publik bucket di dalam URL untuk mengekstrak path relatif objek (folder/nama-file)
  const publicMarker = `/storage/v1/object/public/${BUCKET_NAME}/`;
  const markerIndex = imageUrl.indexOf(publicMarker);
  
  if (markerIndex === -1) {
    return;
  }

  // Potong prefix URL, buang query string (?...) jika ada, dan decode karakter URL (%20, dll.)
  const objectPath = decodeURIComponent(
    imageUrl.slice(markerIndex + publicMarker.length).split('?')[0]
  );

  if (!objectPath) {
    return;
  }

  // Jalankan penghapusan di dalam try-catch agar kegagalan cleanup storage tidak membatalkan respons sukses utama API
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.storage.from(BUCKET_NAME).remove([objectPath]);
    if (error) {
      console.error('[STORAGE CLEANUP ERROR]', error.message);
    }
  } catch (err) {
    console.error('[STORAGE CLEANUP ERROR]', err.message);
  }
}

// Mengekspor fungsi upload dan hapus gambar untuk digunakan di productController dan orderController
module.exports = {
  uploadImageToSupabase,
  deleteImageFromSupabase,
};