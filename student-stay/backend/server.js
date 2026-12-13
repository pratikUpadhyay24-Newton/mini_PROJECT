const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const connectDB = require('./config/db');
const createApp = require('./app');

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Student Stay listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
