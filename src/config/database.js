// Mengimpor ORM Sequelize, driver PostgreSQL (pg), dan memuat variabel lingkungan dari file .env
const { Sequelize } = require('sequelize');
const pg = require('pg');
require('dotenv').config();

// Mengecek apakah aplikasi menggunakan connection string cloud (Supabase/Vercel) atau kredensial lokal terpisah
const isUsingUrl = Boolean(process.env.DATABASE_URL);

// Inisialisasi instance Sequelize sesuai lingkungan (Production/Cloud vs Local Development)
const sequelize = isUsingUrl
  ? new Sequelize(process.env.DATABASE_URL, {
      dialect: 'postgres',
      
      dialectModule: pg,
     
      logging: false,
     
      timezone: '+07:00',
      // Konfigurasi SSL wajib untuk koneksi terenkripsi ke PostgreSQL Cloud (Supabase)
      dialectOptions: {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      },
      // Pengaturan connection pool agar penggunaan koneksi database efisien di lingkungan serverless
      pool: {
        max: 5, 
        min: 0, 
        acquire: 30000, 
        idle: 10000, 
      },
    })
  : new Sequelize(
      process.env.DB_NAME,
      process.env.DB_USER,
      process.env.DB_PASSWORD,
      {
        // Fallback ke konfigurasi PostgreSQL lokal jika DATABASE_URL tidak diset
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT) || 5432,
        dialect: 'postgres',
        dialectModule: pg,
        logging: false,
        timezone: '+07:00',
      }
    );

// Mengekspor instance Sequelize agar dapat digunakan oleh seluruh model dan server.js
module.exports = sequelize;