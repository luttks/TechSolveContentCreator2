/**
 * Database connection module
 */

const { Pool } = require('pg');

// Load environment variables from .env file
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'vnexpress_news'
});

module.exports = { pool };
