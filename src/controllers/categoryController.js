// Mengimpor operator query Sequelize (seperti Op.iLike) dan model Category serta Product
const { Op } = require('sequelize');
const { Category, Product } = require('../models');

// Helper untuk memvalidasi & mem-parsing kolom JSON extra_attributes agar selalu berupa objek key-value yang bersih
function parseExtraAttributes(raw) {

  if (raw === undefined || raw === null || raw === '') {
    return { valid: true, value: null };
  }

  let parsed = raw;
  
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      return { valid: false, message: 'Format JSON extra_attributes tidak valid.' };
    }
  }

  // Pastikan hasil parsing berupa objek biasa (bukan array, null, atau tipe primitif)
  if (typeof parsed !== 'object' || Array.isArray(parsed) || parsed === null) {
    return {
      valid: false,
      message: 'extra_attributes harus berupa objek pasangan key-value JSON.',
    };
  }

  // Bersihkan spasi berlebih dan abaikan key yang kosong
  const cleaned = {};
  for (const [k, v] of Object.entries(parsed)) {
    const key = String(k).trim();
    if (key) {
      cleaned[key] = v === null || v === undefined ? '' : String(v).trim();
    }
  }

  // Kembalikan objek bersih atau null jika tidak ada properti tersisa
  return {
    valid: true,
    value: Object.keys(cleaned).length > 0 ? cleaned : null,
  };
}

// GET /api/categories — Mengambil seluruh daftar kategori beserta fitur pencarian (?search=)
async function getAllCategories(req, res, next) {
  try {
    
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const where = {};

    // Filter nama kategori secara case-insensitive menggunakan operator iLike (PostgreSQL)
    if (search) {
      where.name = { [Op.iLike]: `%${search}%` };
    }

    // Ambil data kategori urut berdasarkan ID terkecil
    const categories = await Category.findAll({
      where,
      order: [['id', 'ASC']],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar kategori berhasil dimuat.',
      data: categories,
    });
  } catch (error) {
    // Teruskan error tak terduga ke global error handler di server.js
    next(error);
  }
}

// GET /api/categories/:id — Mengambil detail satu kategori berdasarkan Primary Key (ID)
async function getCategoryById(req, res, next) {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail kategori berhasil dimuat.',
      data: category,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/categories — Menambahkan kategori baru (Khusus Admin)
async function createCategory(req, res, next) {
  try {
   
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : null;

    // Validasi kolom wajib nama kategori
    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori wajib diisi.',
      });
    }

    // Validasi struktur JSON extra_attributes jika disertakan
    const extraResult = parseExtraAttributes(req.body.extra_attributes);
    if (!extraResult.valid) {
      return res.status(400).json({
        success: false,
        message: extraResult.message,
      });
    }

    // Simpan kategori baru ke tabel categories
    const newCategory = await Category.create({
      name,
      description: description || null,
      extra_attributes: extraResult.value,
    });

    return res.status(201).json({
      success: true,
      message: 'Kategori berhasil ditambahkan.',
      data: newCategory,
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/categories/:id — Memperbarui data kategori yang sudah ada (Khusus Admin)
async function updateCategory(req, res, next) {
  try {
    // Cari kategori target berdasarkan ID
    const category = await Category.findByPk(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    // Mendukung pembaruan parsial: gunakan nilai baru jika dikirim, jika tidak pertahankan nilai lama
    const name =
      req.body.name !== undefined
        ? String(req.body.name).trim()
        : category.name;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori wajib diisi.',
      });
    }

    const description =
      req.body.description !== undefined
        ? req.body.description === null
          ? null
          : String(req.body.description).trim() || null
        : category.description;

    // Validasi ulang extra_attributes hanya jika dikirim pada request body
    let extraAttributes = category.extra_attributes;
    if (req.body.extra_attributes !== undefined) {
      const extraResult = parseExtraAttributes(req.body.extra_attributes);
      if (!extraResult.valid) {
        return res.status(400).json({
          success: false,
          message: extraResult.message,
        });
      }
      extraAttributes = extraResult.value;
    }

    // Terapkan pembaruan ke database
    await category.update({
      name,
      description,
      extra_attributes: extraAttributes,
    });

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil diperbarui.',
      data: category,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/categories/:id — Menghapus kategori dengan proteksi integritas relasi produk (Khusus Admin)
async function deleteCategory(req, res, next) {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    // Hitung jumlah produk yang masih memakai kategori ini agar tidak merusak relasi Foreign Key
    const productCount = await Product.count({
      where: { category_id: category.id },
    });

    // Tolak penghapusan jika masih ada produk aktif pada kategori tersebut
    if (productCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Kategori tidak dapat dihapus karena masih digunakan oleh ${productCount} produk aktif.`,
      });
    }

    await category.destroy();

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil dihapus.',
      data: { id: category.id },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};