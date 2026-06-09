import express from 'express';
import { query } from '../db.js';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// GET /api/users/profile
// Retrieves the detailed profile of the logged-in user, including their answers and transactions.
router.get('/profile', authMiddleware, async (req, res) => {
  const userId = req.user.id;

  try {
    // 1. Get current user details
    const user = await query.get('SELECT id, username, points, created_at FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // 2. Get user's answers
    const answers = await query.all(
      'SELECT id, question_title, content, upvotes, downvotes, points_contributed, created_at FROM answers WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    // 3. Get user's transaction/points history
    const transactions = await query.all(
      'SELECT id, type, points_changed, reference_id, description, created_at FROM transactions WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    return res.json({
      user,
      answers,
      transactions
    });
  } catch (err) {
    console.error('Profile fetch error:', err);
    return res.status(500).json({ message: 'Server error retrieving profile details.' });
  }
});

// GET /api/users/search
// Searches other users to transfer points to. Excludes the current user.
router.get('/search', authMiddleware, async (req, res) => {
  const currentUserId = req.user.id;
  const searchQuery = req.query.q || '';

  try {
    let users;
    if (searchQuery.trim().length === 0) {
      // Return first 10 users if no search query provided
      users = await query.all(
        'SELECT id, username FROM users WHERE id != ? ORDER BY username ASC LIMIT 10',
        [currentUserId]
      );
    } else {
      users = await query.all(
        'SELECT id, username FROM users WHERE id != ? AND username LIKE ? ORDER BY username ASC LIMIT 20',
        [currentUserId, `%${searchQuery}%`]
      );
    }

    return res.json({ users });
  } catch (err) {
    console.error('User search error:', err);
    return res.status(500).json({ message: 'Server error searching for users.' });
  }
});

export default router;
