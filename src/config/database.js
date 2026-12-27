const { Sequelize } = require('sequelize');
const pg = require('pg');
require('dotenv').config();

const isUsingUrl = Boolean(process.env.DATABASE_URL);

const sequelize = isUsingUrl
  ? new Sequelize(process.env.DATABASE_URL, {
      dialect: 'postgres',
      dialectModule: pg,
      logging: false,
      timezone: '+07:00',
      dialectOptions: {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      },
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
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT) || 5432,
        dialect: 'postgres',
        dialectModule: pg,
        logging: false,
        timezone: '+07:00',
      }
    );

module.exports = sequelize;