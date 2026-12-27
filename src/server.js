const express = require('express');
const cors = require('cors');
const multer = require('multer');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

// Muat instance Sequelize, spesifikasi Swagger, dan seluruh modul rute API
const { sequelize } = require('./models');
const swaggerSpec = require('./docs/swagger');
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');
const stockMovementRoutes = require('./routes/stockMovementRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// CDN aset statis Swagger UI agar halaman /api-docs tetap tampil normal di serverless Vercel
const SWAGGER_CDN = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14';

// Opsi tampilan Swagger UI (menyimpan Bearer Token saat halaman di-refresh)
const swaggerUiOptions = {
  customSiteTitle: 'BikeSupport REST API Docs',
  customCssUrl: `${SWAGGER_CDN}/swagger-ui.css`,
  customJs: [
    `${SWAGGER_CDN}/swagger-ui-bundle.js`,
    `${SWAGGER_CDN}/swagger-ui-standalone-preset.js`,
  ],
  swaggerOptions: {
    persistAuthorization: true,
  },
};

// Middleware global untuk mengizinkan CORS serta parsing body JSON dan URL-encoded
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Endpoint root untuk pengecekan status server (health check)
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'BikeSupport REST API v1.0 berjalan dengan baik',
    docs: '/api-docs',
    timestamp: new Date().toISOString(),
  });
});

// Endpoint untuk melihat spesifikasi mentah OpenAPI dalam format JSON
app.get('/api-docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.status(200).json(swaggerSpec);
});

// Endpoint dokumentasi interaktif Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerUiOptions));

// Pendaftaran seluruh 6 rute utama API
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/stock-movements', stockMovementRoutes);
app.use('/api/users', userRoutes);

// Middleware penanganan rute tidak ditemukan (404 Not Found)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// Middleware penanganan error global (termasuk validasi ukuran/format berkas Multer)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran berkas gambar terlalu besar. Maksimal 5 MB.'
        : `Gagal mengunggah berkas: ${err.message}`;
    return res.status(400).json({
      success: false,
      message,
    });
  }

  console.error('[SERVER ERROR]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan internal pada server',
  });
});

// Fungsi inisialisasi database dan server HTTP untuk dijalankan di lingkungan lokal
async function startServer() {
  try {
    // Tampilkan label database yang sesuai (Supabase Cloud vs nama DB lokal)
    const dbLabel = process.env.DATABASE_URL
      ? 'Supabase Cloud PostgreSQL'
      : process.env.DB_NAME || 'PostgreSQL';

    // Uji koneksi ke PostgreSQL dan sinkronkan seluruh model Sequelize
    await sequelize.authenticate();
    console.log(`[DB] Koneksi ke ${dbLabel} berhasil.`);

    await sequelize.sync();
    console.log('[DB] 7 tabel relasional BikeSupport tersinkronisasi.');

    // Jalankan listener Express pada port lokal
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[SERVER] BikeSupport API aktif di http://localhost:${PORT}`);
      console.log(`[DOCS] Swagger UI aktif di http://localhost:${PORT}/api-docs`);
    });
  } catch (error) {
    console.error('[DB ERROR] Gagal terhubung ke PostgreSQL:', error.message);
    process.exit(1);
  }
}

// Jalankan startServer() hanya saat file dieksekusi langsung di lokal (bukan saat diimpor Vercel)
if (require.main === module) {
  startServer();
}

// Ekspor aplikasi Express agar kompatibel dengan arsitektur serverless Vercel
module.exports = app;