// backend/routes/memes.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const multer = require('multer');
const path = require('path');
const authMiddleware = require('../middleware/authMiddleware');
require('dotenv').config();

/* ------------------------------------
   MULTER STORAGE FOR IMAGE UPLOAD
------------------------------------- */
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads'); // Folder must already exist
  },
  filename: (req, file, cb) => {
    cb(null, 'meme_' + Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

/* ------------------------------------
   GET ALL MEMES
------------------------------------- */
router.get('/', async (req, res) => {
  try {
    const [memes] = await pool.query(
      `SELECT 
          m.*, 
          u.username AS uploader_name,
          (SELECT COUNT(*) FROM reactions r WHERE r.meme_id = m.id) AS reaction_count
       FROM memes m
       JOIN users u ON u.id = m.uploader_id
       ORDER BY m.created_at DESC`
    );

    res.json(memes);
  } catch (err) {
    console.error('GET MEMES ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

/* ------------------------------------
   UPLOAD A MEME (IMAGE + TEXT)
------------------------------------- */
router.post('/', authMiddleware, upload.single('image'), async (req, res) => {
  const { title, caption, category } = req.body;
  const uploader_id = req.user.id;

  if (!req.file)
    return res.status(400).json({ message: 'Image file is required' });

  const imageUrl = `${process.env.BASE_URL}/uploads/${req.file.filename}`;

  try {
    await pool.query(
      `INSERT INTO memes (title, caption, image_url, category, uploader_id)
       VALUES (?, ?, ?, ?, ?)`,
      [title, caption, imageUrl, category, uploader_id]
    );

    res.json({ message: 'Meme uploaded successfully!' });
  } catch (err) {
    console.error('UPLOAD MEME ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

/* ------------------------------------
   ADD / REMOVE REACTION
------------------------------------- */
router.post('/react', authMiddleware, async (req, res) => {
  const { meme_id, reaction_type } = req.body;
  const user_id = req.user.id;

  try {
    const [existing] = await pool.query(
      `SELECT id FROM reactions WHERE meme_id = ? AND user_id = ? AND reaction_type = ?`,
      [meme_id, user_id, reaction_type]
    );

    if (existing.length > 0) {
      await pool.query(`DELETE FROM reactions WHERE id = ?`, [
        existing[0].id,
      ]);
      return res.json({ message: 'Reaction removed' });
    }

    await pool.query(
      `INSERT INTO reactions (meme_id, user_id, reaction_type)
       VALUES (?, ?, ?)`,
      [meme_id, user_id, reaction_type]
    );

    res.json({ message: 'Reaction added' });
  } catch (err) {
    console.error('REACTION ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

/* ------------------------------------
   GET MEMES UPLOADED BY A USER
------------------------------------- */
router.get('/user/:id', async (req, res) => {
  const userId = req.params.id;

  try {
    const [memes] = await pool.query(
      `SELECT 
          m.*, 
          (SELECT COUNT(*) FROM reactions r WHERE r.meme_id = m.id) AS reaction_count
       FROM memes m
       WHERE m.uploader_id = ?
       ORDER BY m.created_at DESC`,
      [userId]
    );

    res.json(memes);
  } catch (err) {
    console.error('USER MEMES ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
