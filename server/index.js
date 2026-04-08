const express   = require('express');
const cors      = require('cors');
const dotenv    = require('dotenv');
const connectDB = require('./config/db');

dotenv.config();
connectDB();

const app = express();

// CORS — allow all localhost origins during development
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
  credentials: true
}));

app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/upload',   require('./routes/upload'));
app.use('/api/analysis', require('./routes/analysis'));
app.use('/api/analyze',  require('./routes/analyze'));

// Global error middleware — prevents crashes from propagating
app.use((err, req, res, next) => {
  console.error('[GlobalError]', err.message);
  res.status(500).json({ message: err.message || 'Internal server error' });
});

// Catch unhandled promise rejections — prevents Node from exiting
process.on('unhandledRejection', (err) => {
  console.error('[UnhandledRejection]', err?.message || err);
});

process.on('uncaughtException', (err) => {
  console.error('[UncaughtException]', err?.message || err);
});

const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Network: http://<LAN_IP>:${PORT}  2190 use this in mobile app`);
});