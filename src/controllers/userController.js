// Mengimpor bcryptjs (hashing kata sandi), operator Sequelize, serta model User & Order
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, Order } = require('../models');

// Konstanta validasi email, daftar role/status resmi, dan kolom aman yang boleh dikirim ke klien (tanpa password)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ['Admin', 'Customer'];
const VALID_STATUSES = ['Aktif', 'Nonaktif'];
const SAFE_USER_ATTRIBUTES = ['id', 'name', 'email', 'role', 'status'];

// GET /api/users/me — Mengambil profil akun pengguna yang sedang login berdasarkan ID di token JWT
async function getMyProfile(req, res, next) {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: SAFE_USER_ATTRIBUTES,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Akun pengguna tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profil pengguna berhasil dimuat.',
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/users — Mengambil daftar seluruh pengguna dengan pencarian & filter (?search=, ?role=, ?status=) (Khusus Admin)
async function getAllUsers(req, res, next) {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const where = {};

    // Terapkan filter role dan status jika valid
    if (role && VALID_ROLES.includes(role)) {
      where.role = role;
    }

    if (status && VALID_STATUSES.includes(status)) {
      where.status = status;
    }

    // Pencarian case-insensitive berdasarkan nama atau alamat email
    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const users = await User.findAll({
      where,
      attributes: SAFE_USER_ATTRIBUTES,
      order: [['id', 'ASC']],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar pengguna berhasil dimuat.',
      data: users,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/users/:id — Mengambil detail pengguna (Admin bebas akses, Customer hanya akun sendiri)
async function getUserById(req, res, next) {
  try {
    const targetId = Number(req.params.id);
    // Proteksi agar Customer tidak bisa melihat profil akun pengguna lain
    if (req.user.role === 'Customer' && targetId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki izin untuk melihat profil pengguna lain.',
      });
    }

    const user = await User.findByPk(targetId, {
      attributes: SAFE_USER_ATTRIBUTES,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail pengguna berhasil dimuat.',
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/users — Menambahkan akun Admin atau Customer baru (Khusus Admin)
async function createUser(req, res, next) {
  try {
    // Normalisasi input (email diubah ke huruf kecil agar pencarian & keunikan konsisten)
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const role = typeof req.body.role === 'string' ? req.body.role.trim() : 'Admin';
    const status = typeof req.body.status === 'string' ? req.body.status.trim() : 'Aktif';

    // Validasi kelengkapan dan format seluruh field wajib
    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap wajib diisi.',
      });
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Format alamat email tidak valid.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi minimal harus 6 karakter.',
      });
    }

    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Peran (role) wajib bernilai Admin atau Customer.',
      });
    }

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status wajib bernilai Aktif atau Nonaktif.',
      });
    }

    // Pastikan email belum pernah terdaftar di database
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Email sudah terdaftar. Silakan gunakan email lain.',
      });
    }

    // Enkripsi kata sandi menggunakan bcrypt dengan 10 salt rounds sebelum disimpan
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      status,
    });

    // Kembalikan data akun tanpa menyertakan hash kata sandi
    return res.status(201).json({
      success: true,
      message: `Akun ${role} berhasil ditambahkan.`,
      data: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        status: newUser.status,
      },
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/users/:id — Memperbarui data pengguna (Admin ubah semua field; Customer hanya nama & sandi sendiri)
async function updateUser(req, res, next) {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.',
      });
    }

    const isSelf = user.id === req.user.id;

    // Customer hanya boleh memperbarui nama & kata sandi akunnya sendiri
    if (req.user.role === 'Customer' && !isSelf) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki izin untuk mengubah akun pengguna lain.',
      });
    }

    const updatePayload = {};

    // Pembaruan nama lengkap (diizinkan untuk Admin & Customer pemilik akun)
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) {
        return res.status(400).json({
          success: false,
          message: 'Nama lengkap tidak boleh kosong.',
        });
      }
      updatePayload.name = name;
    }

    // Pembaruan kata sandi baru dengan hashing bcrypt ulang
    if (req.body.password !== undefined && req.body.password !== '') {
      const password = String(req.body.password);
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Kata sandi baru minimal harus 6 karakter.',
        });
      }
      updatePayload.password = await bcrypt.hash(password, 10);
    }

    // Hanya Admin yang boleh mengubah email, role, dan status akun
    if (req.user.role === 'Admin') {
      if (req.body.email !== undefined) {
        const email = String(req.body.email).trim().toLowerCase();
        if (!EMAIL_REGEX.test(email)) {
          return res.status(400).json({
            success: false,
            message: 'Format alamat email tidak valid.',
          });
        }
        // Cek duplikasi email pada akun lain (mengecualikan ID user yang sedang diedit)
        const duplicate = await User.findOne({
          where: {
            email,
            id: { [Op.ne]: user.id },
          },
        });
        if (duplicate) {
          return res.status(400).json({
            success: false,
            message: 'Email sudah digunakan oleh akun lain.',
          });
        }
        updatePayload.email = email;
      }

      if (req.body.role !== undefined) {
        const role = String(req.body.role).trim();
        if (!VALID_ROLES.includes(role)) {
          return res.status(400).json({
            success: false,
            message: 'Peran (role) wajib bernilai Admin atau Customer.',
          });
        }
        // Proteksi agar Admin tidak mengunci akses dirinya sendiri
        if (isSelf && role !== 'Admin') {
          return res.status(400).json({
            success: false,
            message: 'Anda tidak dapat menurunkan peran akun Admin Anda sendiri.',
          });
        }
        updatePayload.role = role;
      }

      if (req.body.status !== undefined) {
        const status = String(req.body.status).trim();
        if (!VALID_STATUSES.includes(status)) {
          return res.status(400).json({
            success: false,
            message: 'Status wajib bernilai Aktif atau Nonaktif.',
          });
        }
        // Proteksi agar Admin tidak menonaktifkan akunnya sendiri saat sedang login
        if (isSelf && status === 'Nonaktif') {
          return res.status(400).json({
            success: false,
            message: 'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang login.',
          });
        }
        updatePayload.status = status;
      }
    }

    if (Object.keys(updatePayload).length > 0) {
      await user.update(updatePayload);
    }

    return res.status(200).json({
      success: true,
      message: 'Data pengguna berhasil diperbarui.',
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/users/:id — Menghapus akun pengguna dengan proteksi akun sendiri & riwayat pesanan (Khusus Admin)
async function deleteUser(req, res, next) {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.',
      });
    }

    // Tolak jika Admin mencoba menghapus akunnya sendiri
    if (user.id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.',
      });
    }

    // Cek apakah akun masih memiliki riwayat pesanan agar data transaksi tidak yatim/hilang
    const orderCount = await Order.count({
      where: { user_id: user.id },
    });

    if (orderCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Akun tidak dapat dihapus karena masih memiliki ${orderCount} riwayat transaksi pesanan. Ubah status menjadi Nonaktif sebagai gantinya.`,
      });
    }

    await user.destroy();

    return res.status(200).json({
      success: true,
      message: 'Akun pengguna berhasil dihapus.',
      data: { id: user.id },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getMyProfile,
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};