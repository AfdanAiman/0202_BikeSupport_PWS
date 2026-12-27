const { Op } = require('sequelize');
const {
  sequelize,
  Product,
  Category,
  ProductAttribute,
  OrderItem,
} = require('../models');
const {
  uploadImageToSupabase,
  deleteImageFromSupabase,
} = require('../utils/supabaseStorage');

function parseProductAttributes(raw) {
  if (raw === undefined) {
    return { provided: false, valid: true, value: [] };
  }

  if (raw === null || raw === '') {
    return { provided: true, valid: true, value: [] };
  }

  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      return {
        provided: true,
        valid: false,
        message: 'Format JSON spesifikasi produk (attributes) tidak valid.',
      };
    }
  }

  if (!Array.isArray(parsed)) {
    return {
      provided: true,
      valid: false,
      message: 'Spesifikasi produk (attributes) harus berupa array pasangan attribute_key dan attribute_value.',
    };
  }

  const cleaned = [];
  for (const item of parsed) {
    const key = typeof item?.attribute_key === 'string' ? item.attribute_key.trim() : '';
    const val = typeof item?.attribute_value === 'string' ? item.attribute_value.trim() : '';
    if (!key || !val) {
      return {
        provided: true,
        valid: false,
        message: 'Setiap baris spesifikasi wajib memiliki attribute_key dan attribute_value yang tidak kosong.',
      };
    }
    cleaned.push({ attribute_key: key, attribute_value: val });
  }

  return { provided: true, valid: true, value: cleaned };
}

async function getAllProducts(req, res, next) {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const categoryId = req.query.category_id ? Number(req.query.category_id) : null;

    const where = {};
    if (categoryId && !Number.isNaN(categoryId)) {
      where.category_id = categoryId;
    }

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { '$category.name$': { [Op.iLike]: `%${search}%` } },
      ];
    }

    const products = await Product.findAll({
      where,
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name'],
          required: false,
        },
        {
          model: ProductAttribute,
          as: 'attributes',
          attributes: ['id', 'attribute_key', 'attribute_value'],
        },
      ],
      order: [
        ['id', 'ASC'],
        [{ model: ProductAttribute, as: 'attributes' }, 'id', 'ASC'],
      ],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar produk berhasil dimuat.',
      data: products,
    });
  } catch (error) {
    next(error);
  }
}

async function getProductById(req, res, next) {
  try {
    const product = await Product.findByPk(req.params.id, {
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name', 'description'],
        },
        {
          model: ProductAttribute,
          as: 'attributes',
          attributes: ['id', 'attribute_key', 'attribute_value'],
        },
      ],
      order: [[{ model: ProductAttribute, as: 'attributes' }, 'id', 'ASC']],
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail produk berhasil dimuat.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

async function createProduct(req, res, next) {
  const transaction = await sequelize.transaction();
  let uploadedImageUrl = null;

  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : null;
    const categoryId = Number(req.body.category_id);
    const price = Number(req.body.price);
    const stock = req.body.stock !== undefined && req.body.stock !== '' ? Number(req.body.stock) : 0;
    const minStock =
      req.body.min_stock !== undefined && req.body.min_stock !== ''
        ? Number(req.body.min_stock)
        : 5;

    if (!name) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Nama produk wajib diisi.',
      });
    }

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Kategori produk wajib dipilih.',
      });
    }

    const categoryExists = await Category.findByPk(categoryId, { transaction });
    if (!categoryExists) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Kategori yang dipilih tidak ditemukan.',
      });
    }

    if (Number.isNaN(price) || price <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Harga produk wajib berupa angka lebih dari 0.',
      });
    }

    if (!Number.isInteger(stock) || stock < 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Stok produk wajib berupa bilangan bulat minimal 0.',
      });
    }

    if (!Number.isInteger(minStock) || minStock < 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Batas minimum stok (min_stock) wajib berupa bilangan bulat minimal 0.',
      });
    }

    const attrResult = parseProductAttributes(req.body.attributes);
    if (!attrResult.valid) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: attrResult.message,
      });
    }

    if (req.file) {
      uploadedImageUrl = await uploadImageToSupabase(req.file, 'products');
    }

    const newProduct = await Product.create(
      {
        category_id: categoryId,
        name,
        description: description || null,
        price,
        stock,
        min_stock: minStock,
        image_url: uploadedImageUrl,
      },
      { transaction }
    );

    if (attrResult.value.length > 0) {
      await ProductAttribute.bulkCreate(
        attrResult.value.map((attr) => ({
          product_id: newProduct.id,
          attribute_key: attr.attribute_key,
          attribute_value: attr.attribute_value,
        })),
        { transaction }
      );
    }

    await transaction.commit();

    const createdWithRelations = await Product.findByPk(newProduct.id, {
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: ProductAttribute, as: 'attributes', attributes: ['id', 'attribute_key', 'attribute_value'] },
      ],
    });

    return res.status(201).json({
      success: true,
      message: 'Produk berhasil ditambahkan.',
      data: createdWithRelations,
    });
  } catch (error) {
    await transaction.rollback();
    if (uploadedImageUrl) {
      await deleteImageFromSupabase(uploadedImageUrl);
    }
    next(error);
  }
}

async function updateProduct(req, res, next) {
  const transaction = await sequelize.transaction();
  let uploadedImageUrl = null;

  try {
    const product = await Product.findByPk(req.params.id, { transaction });
    if (!product) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan.',
      });
    }

    const updatePayload = {};

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Nama produk tidak boleh kosong.',
        });
      }
      updatePayload.name = name;
    }

    if (req.body.description !== undefined) {
      updatePayload.description =
        req.body.description === null ? null : String(req.body.description).trim() || null;
    }

    if (req.body.category_id !== undefined) {
      const categoryId = Number(req.body.category_id);
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Kategori produk tidak valid.',
        });
      }
      const categoryExists = await Category.findByPk(categoryId, { transaction });
      if (!categoryExists) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Kategori yang dipilih tidak ditemukan.',
        });
      }
      updatePayload.category_id = categoryId;
    }

    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (Number.isNaN(price) || price <= 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Harga produk wajib berupa angka lebih dari 0.',
        });
      }
      updatePayload.price = price;
    }

    if (req.body.stock !== undefined) {
      const stock = Number(req.body.stock);
      if (!Number.isInteger(stock) || stock < 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Stok produk wajib berupa bilangan bulat minimal 0.',
        });
      }
      updatePayload.stock = stock;
    }

    if (req.body.min_stock !== undefined) {
      const minStock = Number(req.body.min_stock);
      if (!Number.isInteger(minStock) || minStock < 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Batas minimum stok (min_stock) wajib berupa bilangan bulat minimal 0.',
        });
      }
      updatePayload.min_stock = minStock;
    }

    const attrResult = parseProductAttributes(req.body.attributes);
    if (!attrResult.valid) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: attrResult.message,
      });
    }

    const oldImageUrl = product.image_url;
    if (req.file) {
      uploadedImageUrl = await uploadImageToSupabase(req.file, 'products');
      updatePayload.image_url = uploadedImageUrl;
    }

    if (Object.keys(updatePayload).length > 0) {
      await product.update(updatePayload, { transaction });
    }

    if (attrResult.provided) {
      await ProductAttribute.destroy({
        where: { product_id: product.id },
        transaction,
      });

      if (attrResult.value.length > 0) {
        await ProductAttribute.bulkCreate(
          attrResult.value.map((attr) => ({
            product_id: product.id,
            attribute_key: attr.attribute_key,
            attribute_value: attr.attribute_value,
          })),
          { transaction }
        );
      }
    }

    await transaction.commit();

    if (uploadedImageUrl && oldImageUrl) {
      await deleteImageFromSupabase(oldImageUrl);
    }

    const updatedWithRelations = await Product.findByPk(product.id, {
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: ProductAttribute, as: 'attributes', attributes: ['id', 'attribute_key', 'attribute_value'] },
      ],
      order: [[{ model: ProductAttribute, as: 'attributes' }, 'id', 'ASC']],
    });

    return res.status(200).json({
      success: true,
      message: 'Produk berhasil diperbarui.',
      data: updatedWithRelations,
    });
  } catch (error) {
    await transaction.rollback();
    if (uploadedImageUrl) {
      await deleteImageFromSupabase(uploadedImageUrl);
    }
    next(error);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan.',
      });
    }

    const orderItemCount = await OrderItem.count({
      where: { product_id: product.id },
    });

    if (orderItemCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Produk tidak dapat dihapus karena sudah tercatat dalam riwayat transaksi pesanan.',
      });
    }

    const oldImageUrl = product.image_url;
    await product.destroy();

    if (oldImageUrl) {
      await deleteImageFromSupabase(oldImageUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Produk berhasil dihapus.',
      data: { id: product.id },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};