// Spesifikasi dokumentasi REST API menggunakan standar OpenAPI 3.0.3
const swaggerSpec = {
  openapi: '3.0.3',

  // Informasi umum mengenai layanan API yang tampil di bagian header Swagger UI
  info: {
    title: 'BikeSupport REST API',
    version: '1.0.0',
    description:
      'Dokumentasi resmi REST API BikeSupport (Proyek Akhir Pengembangan Web Service). Mendukung autentikasi JWT (Access & Refresh Token), RBAC (Admin & Customer), CRUDS pada 5 modul utama, PostgreSQL Supabase, dan upload gambar ke Supabase Storage.',
  },

  // Daftar base URL server yang bisa dipilih langsung saat pengujian di Swagger UI
  servers: [
    {
      url: '/',
      description: 'Server Aktif (Otomatis mengikuti host lokal atau Vercel)',
    },
    {
      url: 'https://0202-bike-support-pws.vercel.app',
      description: 'Production Server (Vercel)',
    },
    {
      url: 'http://localhost:3000',
      description: 'Local Development Server',
    },
  ],

  // Pengelompokan endpoint per modul agar tampilan Swagger UI rapi
  tags: [
    { name: 'Health', description: 'Pengecekan status server API' },
    { name: 'Auth', description: 'Registrasi, login, dan pembaruan JWT Refresh Token' },
    { name: 'Categories', description: 'CRUDS kategori sparepart sepeda' },
    { name: 'Products', description: 'CRUDS katalog produk dan upload foto ke Supabase Storage' },
    { name: 'Orders', description: 'CRUDS pesanan, upload bukti bayar, pembatalan, dan update status' },
    { name: 'Stock Movements', description: 'CRUDS riwayat mutasi stok gudang (Khusus Admin)' },
    { name: 'Users', description: 'CRUDS manajemen akun dan profil pengguna' },
  ],

  // Komponen yang dapat digunakan ulang (skema keamanan, request body, dan response error)
  components: {
    // Konfigurasi tombol "Authorize" di Swagger UI untuk mengirim Header Authorization: Bearer <token>
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan Access Token dari /api/auth/login (tanpa mengetik kata Bearer).',
      },
    },

    // Definisi struktur JSON request dan response
    schemas: {
      // Format standar respons sukses API
      SuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operasi berhasil.' },
          data: { type: 'object' },
        },
      },

      // Format standar respons gagal/error API
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Terjadi kesalahan validasi atau akses ditolak.' },
        },
      },

      // Payload registrasi akun Customer baru
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'budi@bikesupport.id' },
          password: { type: 'string', format: 'password', example: 'rahasia123' },
        },
      },

      // Payload login (default terisi kredensial Admin agar mudah saat demo)
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@bikesupport.id' },
          password: { type: 'string', format: 'password', example: 'admin123' },
        },
      },

      // Payload untuk menukar Refresh Token dengan Access Token baru
      RefreshTokenRequest: {
        type: 'object',
        required: ['refresh_token'],
        properties: {
          refresh_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
        },
      },

      // Payload tambah dan ubah kategori
      CategoryRequest: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', example: 'Drivetrain & Rantai' },
          description: { type: 'string', example: 'Rantai, sprocket, dan gear sepeda' },
          extra_attributes: {
            type: 'object',
            example: { segmen: 'Sepeda Konvensional', rak_gudang: 'Rak A-01' },
          },
        },
      },

      // Payload buat pesanan baru oleh Customer (sesuai validasi orderController.js)
      OrderCreateRequest: {
        type: 'object',
        required: ['shipping_address', 'items'],
        properties: {
          shipping_address: { type: 'string', example: 'Jl. Brawijaya, Kasihan, Bantul, Yogyakarta' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              required: ['product_id', 'quantity'],
              properties: {
                product_id: { type: 'integer', example: 1 },
                quantity: { type: 'integer', example: 2 },
              },
            },
          },
          extra_attributes: {
            type: 'object',
            example: { kurir: 'JNE Reguler', catatan: 'Bungkus bubble wrap tebal' },
          },
        },
      },

      // Payload pembaruan status, alamat, atau atribut tambahan pesanan oleh Admin
      OrderStatusRequest: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            example: 'Diproses',
            description: 'Status pesanan sesuai alur bisnis (misal: Menunggu Pembayaran, Diproses, Dikirim, Selesai, Dibatalkan)',
          },
          shipping_address: {
            type: 'string',
            example: 'Jl. Ringroad Selatan, Tamantirto, Bantul, Yogyakarta',
          },
          extra_attributes: {
            type: 'object',
            example: { resi: 'JNE1234567890' },
          },
        },
      },

      // Payload pencatatan mutasi stok MASUK/KELUAR baru (disesuaikan dengan ENUM database)
      StockMovementCreateRequest: {
        type: 'object',
        required: ['product_id', 'type', 'quantity'],
        properties: {
          product_id: { type: 'integer', example: 1 },
          // Menggunakan MASUK / KELUAR sesuai definisi ENUM di tabel stock_movements
          type: { type: 'string', enum: ['MASUK', 'KELUAR'], example: 'MASUK' },
          quantity: { type: 'integer', example: 15 },
          notes: { type: 'string', example: 'Restock dari supplier utama' },
          extra_attributes: {
            type: 'object',
            example: { supplier: 'PT Jaya Sepeda', batch: 'B-2026-12' },
          },
        },
      },

      // Payload pembaruan data mutasi stok (disesuaikan dengan ENUM database)
      StockMovementUpdateRequest: {
        type: 'object',
        properties: {
          // Menggunakan MASUK / KELUAR sesuai definisi ENUM di tabel stock_movements
          type: { type: 'string', enum: ['MASUK', 'KELUAR'], example: 'MASUK' },
          quantity: { type: 'integer', example: 20 },
          notes: { type: 'string', example: 'Koreksi jumlah stok masuk' },
          extra_attributes: {
            type: 'object',
            example: { supplier: 'PT Jaya Sepeda' },
          },
        },
      },

      // Payload tambah akun pengguna baru oleh Admin
      UserCreateRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', example: 'Staff Gudang' },
          email: { type: 'string', format: 'email', example: 'staff@bikesupport.id' },
          password: { type: 'string', format: 'password', example: 'staff123' },
          role: { type: 'string', enum: ['Admin', 'Customer'], example: 'Admin' },
          status: { type: 'string', enum: ['Aktif', 'Nonaktif'], example: 'Aktif' },
        },
      },

      // Payload ubah profil atau data pengguna
      UserUpdateRequest: {
        type: 'object',
        properties: {
          name: { type: 'string', example: 'Nama Diperbarui' },
          email: { type: 'string', format: 'email', example: 'updated@bikesupport.id' },
          password: { type: 'string', format: 'password', example: 'passwordbaru123' },
          role: { type: 'string', enum: ['Admin', 'Customer'], example: 'Customer' },
          status: { type: 'string', enum: ['Aktif', 'Nonaktif'], example: 'Aktif' },
        },
      },
    },

    // Template respons error HTTP yang dipakai ulang di seluruh endpoint
    responses: {
      BadRequest: {
        description: 'Request tidak valid (400)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Unauthorized: {
        description: 'Token tidak ada, tidak valid, atau kedaluwarsa (401)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Forbidden: {
        description: 'Role tidak memiliki hak akses (403)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      NotFound: {
        description: 'Data tidak ditemukan (404)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
    },
  },

  // Definisi seluruh endpoint REST API
  paths: {
    // ==================== HEALTH CHECK ====================
    '/': {
      get: {
        tags: ['Health'],
        summary: 'Cek status API',
        responses: {
          200: {
            description: 'Server berjalan normal',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
        },
      },
    },

    // ==================== MODUL AUTH ====================
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrasi akun Customer baru',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } },
        },
        responses: {
          201: {
            description: 'Registrasi berhasil',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login pengguna dan dapatkan Access Token + Refresh Token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
        },
        responses: {
          200: {
            description: 'Login berhasil',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Perbarui Access Token menggunakan Refresh Token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshTokenRequest' } } },
        },
        responses: {
          200: {
            description: 'Access Token baru berhasil dibuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },

    // ==================== MODUL CATEGORIES ====================
    '/api/categories': {
      get: {
        tags: ['Categories'],
        summary: 'Ambil daftar kategori (mendukung pencarian)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Kata kunci nama/deskripsi kategori' },
        ],
        responses: {
          200: {
            description: 'Daftar kategori berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Categories'],
        summary: 'Tambah kategori baru (Admin)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoryRequest' } } },
        },
        responses: {
          201: {
            description: 'Kategori berhasil ditambahkan',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/categories/{id}': {
      get: {
        tags: ['Categories'],
        summary: 'Ambil detail kategori berdasarkan ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Detail kategori berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Categories'],
        summary: 'Perbarui kategori berdasarkan ID (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoryRequest' } } },
        },
        responses: {
          200: {
            description: 'Kategori berhasil diperbarui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Categories'],
        summary: 'Hapus kategori berdasarkan ID (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Kategori berhasil dihapus',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== MODUL PRODUCTS ====================
    '/api/products': {
      get: {
        tags: ['Products'],
        summary: 'Ambil katalog produk (mendukung search & filter kategori)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Kata kunci nama/deskripsi produk' },
          { name: 'category_id', in: 'query', schema: { type: 'integer' }, description: 'Filter berdasarkan ID kategori' },
        ],
        responses: {
          200: {
            description: 'Daftar produk berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Products'],
        summary: 'Tambah produk baru beserta upload gambar (Admin)',
        security: [{ bearerAuth: [] }],
        // Menggunakan multipart/form-data karena menyertakan berkas gambar via Multer
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['name', 'category_id', 'price', 'stock'],
                properties: {
                  name: { type: 'string', example: 'Rantai Sepeda Shimano' },
                  category_id: { type: 'integer', example: 2 },
                  price: { type: 'number', example: 150000 },
                  stock: { type: 'integer', example: 10 },
                  min_stock: { type: 'integer', example: 5 },
                  description: { type: 'string', example: 'Rantai original 9-speed anti karat' },
                  // Default diisi JSON array kosong '[]' agar lolos JSON.parse() di controller saat tombol Execute diklik
                  attributes: {
                    type: 'string',
                    example: '[]',
                    description: 'JSON string array atribut opsional (contoh: [] atau [{"name":"Warna","value":"Hitam"}])',
                  },
                  image: { type: 'string', format: 'binary', description: 'File gambar (.jpg/.jpeg/.png, disarankan < 4 MB)' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Produk berhasil ditambahkan dan gambar terunggah ke Supabase Storage',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/products/{id}': {
      get: {
        tags: ['Products'],
        summary: 'Ambil detail produk berdasarkan ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Detail produk berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Products'],
        summary: 'Perbarui produk dan opsional ganti gambar (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Rantai Sepeda Shimano Pro' },
                  category_id: { type: 'integer', example: 2 },
                  price: { type: 'number', example: 175000 },
                  stock: { type: 'integer', example: 12 },
                  min_stock: { type: 'integer', example: 5 },
                  description: { type: 'string', example: 'Deskripsi produk diperbarui' },
                  // Default diisi JSON array kosong '[]' agar lolos JSON.parse() di controller saat update via Swagger UI
                  attributes: {
                    type: 'string',
                    example: '[]',
                    description: 'JSON string array atribut opsional (contoh: [] atau [{"name":"Warna","value":"Hitam"}])',
                  },
                  image: { type: 'string', format: 'binary', description: 'File gambar baru (opsional)' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Produk berhasil diperbarui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Products'],
        summary: 'Hapus produk dan gambarnya di Supabase Storage (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Produk berhasil dihapus',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== MODUL ORDERS ====================
    '/api/orders': {
      get: {
        tags: ['Orders'],
        summary: 'Ambil semua pesanan dengan search & filter status (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Kata kunci nomor pesanan/pelanggan' },
          { name: 'status', in: 'query', schema: { type: 'string' }, description: 'Filter berdasarkan status pesanan' },
        ],
        responses: {
          200: {
            description: 'Daftar pesanan berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
      post: {
        tags: ['Orders'],
        summary: 'Buat pesanan baru (Customer)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderCreateRequest' } } },
        },
        responses: {
          201: {
            description: 'Pesanan berhasil dibuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/orders/my': {
      get: {
        tags: ['Orders'],
        summary: 'Ambil riwayat pesanan milik Customer yang sedang login',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Kata kunci pencarian pesanan' },
          { name: 'status', in: 'query', schema: { type: 'string' }, description: 'Filter status pesanan' },
        ],
        responses: {
          200: {
            description: 'Daftar pesanan saya berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Ambil detail pesanan berdasarkan ID (Admin & pemilik Customer)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Detail pesanan berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Orders'],
        summary: 'Hapus data pesanan dan bukti bayarnya (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Pesanan berhasil dihapus',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/orders/{id}/payment-proof': {
      post: {
        tags: ['Orders'],
        summary: 'Upload bukti pembayaran pesanan ke Supabase Storage (Customer)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        // Upload gambar bukti transfer menggunakan field payment_proof
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['payment_proof'],
                properties: {
                  payment_proof: { type: 'string', format: 'binary', description: 'File bukti pembayaran (.jpg/.jpeg/.png)' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Bukti pembayaran berhasil diunggah',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/orders/{id}/cancel': {
      put: {
        tags: ['Orders'],
        summary: 'Batalkan pesanan dan kembalikan stok (Customer)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Pesanan berhasil dibatalkan',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/orders/{id}/status': {
      put: {
        tags: ['Orders'],
        summary: 'Perbarui status pesanan (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderStatusRequest' } } },
        },
        responses: {
          200: {
            description: 'Status pesanan berhasil diperbarui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== MODUL STOCK MOVEMENTS ====================
    '/api/stock-movements': {
      get: {
        tags: ['Stock Movements'],
        summary: 'Ambil riwayat mutasi stok dengan search & filter (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Kata kunci catatan/produk' },
          // Filter jenis mutasi disesuaikan ke MASUK / KELUAR sesuai ENUM database
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['MASUK', 'KELUAR'] }, description: 'Filter jenis mutasi (MASUK atau KELUAR)' },
          { name: 'product_id', in: 'query', schema: { type: 'integer' }, description: 'Filter berdasarkan ID produk' },
        ],
        responses: {
          200: {
            description: 'Riwayat mutasi stok berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
      post: {
        tags: ['Stock Movements'],
        summary: 'Catat mutasi stok baru dan sinkronkan stok produk (Admin)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/StockMovementCreateRequest' } } },
        },
        responses: {
          201: {
            description: 'Mutasi stok berhasil dicatat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/stock-movements/{id}': {
      get: {
        tags: ['Stock Movements'],
        summary: 'Ambil detail mutasi stok berdasarkan ID (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Detail mutasi stok berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Stock Movements'],
        summary: 'Perbarui catatan mutasi stok dan sesuaikan stok produk (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/StockMovementUpdateRequest' } } },
        },
        responses: {
          200: {
            description: 'Mutasi stok berhasil diperbarui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Stock Movements'],
        summary: 'Hapus catatan mutasi stok dan revert perubahan stok (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Mutasi stok berhasil dihapus',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== MODUL USERS ====================
    '/api/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Ambil profil pengguna yang sedang login',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Profil pengguna berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'Ambil daftar pengguna dengan search & filter role/status (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Kata kunci nama/email pengguna' },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['Admin', 'Customer'] } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['Aktif', 'Nonaktif'] } },
        ],
        responses: {
          200: {
            description: 'Daftar pengguna berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
      post: {
        tags: ['Users'],
        summary: 'Tambah akun pengguna baru (Admin)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UserCreateRequest' } } },
        },
        responses: {
          201: {
            description: 'Pengguna berhasil ditambahkan',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Ambil detail pengguna berdasarkan ID (Admin atau pemilik akun)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Detail pengguna berhasil dimuat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Users'],
        summary: 'Perbarui data pengguna (Admin atau pemilik akun)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UserUpdateRequest' } } },
        },
        responses: {
          200: {
            description: 'Data pengguna berhasil diperbarui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Users'],
        summary: 'Hapus akun pengguna berdasarkan ID (Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Pengguna berhasil dihapus',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
  },
};

// Ekspor objek spesifikasi OpenAPI agar dapat dimuat oleh swagger-ui-express di server.js
module.exports = swaggerSpec;