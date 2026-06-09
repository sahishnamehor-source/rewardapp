import express from 'express';
import { query, runTransaction } from '../db.js';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// POST /api/transfers
// Transfer points to another user.
router.post('/', authMiddleware, async (req, res) => {
  const senderId = req.user.id;
  const { recipient_id, amount } = req.body;

  // Validation: Check for presence of required values
  if (!recipient_id || amount === undefined) {
    return res.status(400).json({ message: 'Recipient ID and amount are required.' });
  }

  // Validation: Parse amount and check if positive
  const parsedAmount = parseInt(amount, 10);
  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    return res.status(400).json({ message: 'Transfer amount must be a positive integer.' });
  }

  // Validation: Prevent self-transfer
  if (parseInt(recipient_id, 10) === senderId) {
    return res.status(400).json({ message: 'You cannot transfer points to yourself.' });
  }

  try {
    const result = await runTransaction(async () => {
      // 1. Fetch sender details
      const sender = await query.get('SELECT id, username, points FROM users WHERE id = ?', [senderId]);
      if (!sender) {
        throw new Error('Sender not found');
      }

      // Check if sender has > 10 points (i.e. 11+ points)
      if (sender.points <= 10) {
        throw new Error('Insufficient points threshold. You need more than 10 points to transfer.');
      }

      // Check if sender has enough balance to cover the amount
      if (sender.points < parsedAmount) {
        throw new Error(`Insufficient points. You only have ${sender.points} points.`);
      }

      // 2. Fetch recipient details
      const recipient = await query.get('SELECT id, username, points FROM users WHERE id = ?', [recipient_id]);
      if (!recipient) {
        throw new Error('Recipient not found');
      }

      // 3. Perform transfer: Update balances
      const senderNewPoints = sender.points - parsedAmount;
      const recipientNewPoints = recipient.points + parsedAmount;

      await query.run('UPDATE users SET points = ? WHERE id = ?', [senderNewPoints, senderId]);
      await query.run('UPDATE users SET points = ? WHERE id = ?', [recipientNewPoints, recipient_id]);

      // 4. Create transfer record
      const transferResult = await query.run(
        'INSERT INTO transfers (sender_id, recipient_id, amount) VALUES (?, ?, ?)',
        [senderId, recipient_id, parsedAmount]
      );
      const transferId = transferResult.lastID;

      // 5. Log transaction for sender (deduction)
      await query.run(`
        INSERT INTO transactions (user_id, type, points_changed, reference_id, description)
        VALUES (?, 'transfer_sent', ?, ?, ?)
      `, [senderId, -parsedAmount, transferId, `Transferred ${parsedAmount} points to "${recipient.username}"`]);

      // 6. Log transaction for recipient (addition)
      await query.run(`
        INSERT INTO transactions (user_id, type, points_changed, reference_id, description)
        VALUES (?, 'transfer_received', ?, ?, ?)
      `, [recipient_id, parsedAmount, transferId, `Received ${parsedAmount} points from "${sender.username}"`]);

      return { senderNewPoints };
    });

    return res.json({
      message: `Successfully transferred ${parsedAmount} points!`,
      points: result.senderNewPoints
    });
  } catch (err) {
    console.error('Transfer points error:', err);
    
    // Distinguish custom validation errors from server errors
    const clientErrors = [
      'Sender not found',
      'Insufficient points threshold. You need more than 10 points to transfer.',
      'Recipient not found',
      'You cannot transfer points to yourself.'
    ];

    if (clientErrors.includes(err.message) || err.message.startsWith('Insufficient points')) {
      return res.status(400).json({ message: err.message });
    }

    return res.status(500).json({ message: 'Server error processing point transfer.' });
  }
});

export default router;
