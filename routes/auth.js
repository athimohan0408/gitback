// backend/routes/auth.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/authMiddleware');
require('dotenv').config();

/* ------------------------------------
   REGISTER USER
------------------------------------- */
router.post(
  '/register',
  [
    body('username').notEmpty().isLength({ min: 3 }),
    body('email').isEmail(),
    body('password').isLength({ min: 6 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ errors: errors.array() });

    const { username, email, password } = req.body;

    try {
      // Check existing user
      const [existing] = await pool.query(
        'SELECT id FROM users WHERE username = ? OR email = ?',
        [username, email]
      );

      if (existing.length > 0)
        return res.status(400).json({ message: 'User already exists' });

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Insert user
      const [result] = await pool.query(
        'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
        [username, email, hashedPassword]
      );

      const token = jwt.sign(
        {
          id: result.insertId,
          username,
          email,
        },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.json({
        message: 'User registered successfully',
        token,
        user: { id: result.insertId, username, email },
      });
    } catch (err) {
      console.error('REGISTER ERROR:', err);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

/* ------------------------------------
   LOGIN USER
------------------------------------- */
router.post(
  '/login',
  [body('email').isEmail(), body('password').notEmpty()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ errors: errors.array() });

    const { email, password } = req.body;

    try {
      const [users] = await pool.query(
        'SELECT * FROM users WHERE email = ?',
        [email]
      );

      if (users.length === 0)
        return res.status(400).json({ message: 'Invalid credentials' });

      const user = users[0];

      // Compare password
      const valid = await bcrypt.compare(password, user.password);
      if (!valid)
        return res.status(400).json({ message: 'Invalid credentials' });

      const token = jwt.sign(
        {
          id: user.id,
          username: user.username,
          email: user.email,
        },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.json({
        message: 'Login successful',
        token,
        user: { id: user.id, username: user.username, email: user.email },
      });
    } catch (err) {
      console.error('LOGIN ERROR:', err);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

/* ------------------------------------
   UPDATE USER LOCATION
------------------------------------- */
router.patch('/location', authMiddleware, async (req, res) => {
  const { latitude, longitude } = req.body;

  try {
    await pool.query(
      'UPDATE users SET location_lat = ?, location_long = ? WHERE id = ?',
      [latitude, longitude, req.user.id]
    );

    res.json({ message: 'Location updated successfully' });
  } catch (err) {
    console.error('LOCATION ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
