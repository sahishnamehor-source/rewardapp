import express from 'express';
import { query, runTransaction } from '../db.js';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// GET /api/answers
// Get all answers from the system (for voting and display on the global feed)
router.get('/', async (req, res) => {
  try {
    const answers = await query.all(`
      SELECT a.id, a.user_id, a.question_title, a.content, a.upvotes, a.downvotes, 
             a.points_contributed, a.created_at, u.username as author_name
      FROM answers a
      JOIN users u ON a.user_id = u.id
      ORDER BY a.created_at DESC
    `);
    return res.json({ answers });
  } catch (err) {
    console.error('Fetch answers error:', err);
    return res.status(500).json({ message: 'Server error retrieving answers.' });
  }
});

// POST /api/answers
// Add a new answer. Earns 5 points immediately.
router.post('/', authMiddleware, async (req, res) => {
  const { question_title, content } = req.body;
  const userId = req.user.id;

  if (!question_title || !content) {
    return res.status(400).json({ message: 'Question title and answer content are required.' });
  }

  try {
    const result = await runTransaction(async () => {
      // 1. Insert answer with points_contributed = 5
      const insertResult = await query.run(
        'INSERT INTO answers (user_id, question_title, content, points_contributed) VALUES (?, ?, ?, 5)',
        [userId, question_title.trim(), content.trim()]
      );
      const answerId = insertResult.lastID;

      // 2. Fetch user's current points
      const user = await query.get('SELECT points FROM users WHERE id = ?', [userId]);
      const currentPoints = user.points;
      const newPoints = currentPoints + 5; // Adds 5 points

      // 3. Update user's points
      await query.run('UPDATE users SET points = ? WHERE id = ?', [newPoints, userId]);

      // 4. Log transaction
      await query.run(`
        INSERT INTO transactions (user_id, type, points_changed, reference_id, description)
        VALUES (?, 'answer_created', 5, ?, ?)
      `, [userId, answerId, `Earned 5 points for answering: "${question_title.trim()}"`]);

      return { answerId, newPoints };
    });

    return res.status(201).json({
      message: 'Answer posted! You earned 5 points.',
      answerId: result.answerId,
      points: result.newPoints
    });
  } catch (err) {
    console.error('Create answer error:', err);
    return res.status(500).json({ message: 'Server error creating answer.' });
  }
});

// POST /api/answers/:id/upvote
// Upvote an answer. Crossing 5 upvotes awards a one-time +5 bonus.
router.post('/:id/upvote', authMiddleware, async (req, res) => {
  const answerId = req.params.id;

  try {
    const result = await runTransaction(async () => {
      // 1. Fetch the answer
      const answer = await query.get('SELECT * FROM answers WHERE id = ?', [answerId]);
      if (!answer) {
        throw new Error('Answer not found');
      }

      const oldUpvotes = answer.upvotes;
      const newUpvotes = oldUpvotes + 1;
      const authorId = answer.user_id;

      // 2. Determine if upvote bonus is triggered (crosses 5 upvotes for the first time)
      let bonusTriggered = false;
      let pointsToAward = 0;

      if (oldUpvotes < 5 && newUpvotes >= 5) {
        bonusTriggered = true;
        pointsToAward = 5;
      }

      // 3. Update answer upvotes and contribution
      const newContribution = answer.points_contributed + pointsToAward;
      await query.run(
        'UPDATE answers SET upvotes = ?, points_contributed = ? WHERE id = ?',
        [newUpvotes, newContribution, answerId]
      );

      let finalUserPoints = 0;

      // 4. If bonus triggered, award points to author
      if (bonusTriggered) {
        const author = await query.get('SELECT points FROM users WHERE id = ?', [authorId]);
        finalUserPoints = Math.max(0, author.points + pointsToAward);

        await query.run('UPDATE users SET points = ? WHERE id = ?', [finalUserPoints, authorId]);

        await query.run(`
          INSERT INTO transactions (user_id, type, points_changed, reference_id, description)
          VALUES (?, 'upvote_bonus', 5, ?, ?)
        `, [authorId, answerId, `One-time +5 upvote bonus on answer: "${answer.question_title}"`]);
      } else {
        const author = await query.get('SELECT points FROM users WHERE id = ?', [authorId]);
        finalUserPoints = author.points;
      }

      return { newUpvotes, bonusTriggered, authorId, points: finalUserPoints };
    });

    return res.json({
      message: result.bonusTriggered 
        ? 'Upvote registered! Author earned a +5 upvote bonus.' 
        : 'Upvote registered.',
      upvotes: result.newUpvotes,
      bonusTriggered: result.bonusTriggered
    });
  } catch (err) {
    console.error('Upvote error:', err);
    if (err.message === 'Answer not found') {
      return res.status(404).json({ message: 'Answer not found.' });
    }
    return res.status(500).json({ message: 'Server error upvoting answer.' });
  }
});

// POST /api/answers/:id/downvote
// Downvote an answer. Deducts 1 point per downvote, clamped so the answer's net contribution is >= 0.
router.post('/:id/downvote', authMiddleware, async (req, res) => {
  const answerId = req.params.id;

  try {
    const result = await runTransaction(async () => {
      // 1. Fetch the answer
      const answer = await query.get('SELECT * FROM answers WHERE id = ?', [answerId]);
      if (!answer) {
        throw new Error('Answer not found');
      }

      const authorId = answer.user_id;
      const oldDownvotes = answer.downvotes;
      const newDownvotes = oldDownvotes + 1;

      // Calculate new contribution: Base points = 5 + (upvotes >= 5 ? 5 : 0)
      const basePoints = 5 + (answer.upvotes >= 5 ? 5 : 0);
      const oldContribution = answer.points_contributed;
      const newContribution = Math.max(0, basePoints - newDownvotes);
      
      const change = newContribution - oldContribution; // will be 0 or -1

      // 2. Update answer downvotes and contribution
      await query.run(
        'UPDATE answers SET downvotes = ?, points_contributed = ? WHERE id = ?',
        [newDownvotes, newContribution, answerId]
      );

      let authorNewPoints = 0;

      // 3. Update author's total points and log transaction if point change occurred
      const author = await query.get('SELECT points FROM users WHERE id = ?', [authorId]);
      authorNewPoints = author.points;

      if (change !== 0) {
        authorNewPoints = Math.max(0, author.points + change); // change is negative (-1)
        await query.run('UPDATE users SET points = ? WHERE id = ?', [authorNewPoints, authorId]);

        await query.run(`
          INSERT INTO transactions (user_id, type, points_changed, reference_id, description)
          VALUES (?, 'downvote_deduction', ?, ?, ?)
        `, [authorId, change, answerId, `Deducted ${Math.abs(change)} point due to downvote on answer: "${answer.question_title}"`]);
      }

      return { newDownvotes, change, authorNewPoints };
    });

    return res.json({
      message: result.change !== 0 
        ? 'Downvote registered! Deducted 1 point from the author.' 
        : 'Downvote registered. No point changes (answer contribution already at 0).',
      downvotes: result.newDownvotes,
      pointsChanged: result.change
    });
  } catch (err) {
    console.error('Downvote error:', err);
    if (err.message === 'Answer not found') {
      return res.status(404).json({ message: 'Answer not found.' });
    }
    return res.status(500).json({ message: 'Server error downvoting answer.' });
  }
});

// DELETE /api/answers/:id
// Delete an answer. Deducts the net points contributed by this answer from the author.
router.delete('/:id', authMiddleware, async (req, res) => {
  const answerId = req.params.id;
  const currentUserId = req.user.id;

  try {
    const result = await runTransaction(async () => {
      // 1. Fetch the answer
      const answer = await query.get('SELECT * FROM answers WHERE id = ?', [answerId]);
      if (!answer) {
        throw new Error('Answer not found');
      }

      // Check authorization (only author can delete their answer)
      if (answer.user_id !== currentUserId) {
        throw new Error('Unauthorized');
      }

      const pointsToDeduct = answer.points_contributed;
      const authorId = answer.user_id;

      // 2. Delete the answer row
      await query.run('DELETE FROM answers WHERE id = ?', [answerId]);

      // 3. Deduct originally earned points from author
      const author = await query.get('SELECT points FROM users WHERE id = ?', [authorId]);
      const newPoints = Math.max(0, author.points - pointsToDeduct);

      await query.run('UPDATE users SET points = ? WHERE id = ?', [newPoints, authorId]);

      // 4. Log transaction
      if (pointsToDeduct > 0) {
        await query.run(`
          INSERT INTO transactions (user_id, type, points_changed, reference_id, description)
          VALUES (?, 'answer_removed', ?, ?, ?)
        `, [authorId, -pointsToDeduct, answerId, `Deducted ${pointsToDeduct} points because answer was removed: "${answer.question_title}"`]);
      }

      return { newPoints, pointsToDeduct };
    });

    return res.json({
      message: `Answer deleted successfully. Deducted ${result.pointsToDeduct} points.`,
      points: result.newPoints
    });
  } catch (err) {
    console.error('Delete answer error:', err);
    if (err.message === 'Answer not found') {
      return res.status(404).json({ message: 'Answer not found.' });
    }
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ message: 'You are not authorized to delete this answer.' });
    }
    return res.status(500).json({ message: 'Server error deleting answer.' });
  }
});

export default router;
