// backend/app.js
const express = require('express');
const app = express();
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
require('dotenv').config();

// 👉 Add DB import
const db = require('./db');


// 👉 Test DB Connection
db.getConnection((err, connection) => {
  if (err) {
    console.error("❌ Database connection error:", err);
  } else {
    console.log("✅ Connected to Aiven MySQL successfully");
    connection.release();
  }
});

// Routes
const authRoutes = require('./routes/auth');
const memeRoutes = require('./routes/memes');

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded image files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Main API routes
app.use('/api/auth', authRoutes);
app.use('/api/memes', memeRoutes);

// Health check route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend running successfully' });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
