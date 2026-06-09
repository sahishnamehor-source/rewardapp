import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb } from './db.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import answerRoutes from './routes/answers.js';
import transferRoutes from './routes/transfers.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for frontend integration
app.use(cors());

// Parse JSON request bodies
app.use(express.json());

// Register API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/answers', answerRoutes);
app.use('/api/transfers', transferRoutes);

// Base Check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'User Reward System API is running.' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Express Error Handler:', err);
  res.status(500).json({ message: 'An internal server error occurred.' });
});

// Initialize database schemas and start the server
async function startServer() {
  try {
    await initDb();
    app.listen(PORT, () => {
      console.log(`=========================================`);
      console.log(`Backend running on http://localhost:${PORT}`);
      console.log(`=========================================`);
    });
  } catch (err) {
    console.error('Failed to initialize database or start server:', err);
    process.exit(1);
  }
}

startServer();
