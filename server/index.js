require('dotenv').config();
const http = require('http');
const app = require('./app');
require('./db/sqlite');

const PORT = process.env.PORT || 4000;

function start() {
  try {
    const server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`PageTurn API running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to launch server:', err);
    process.exit(1);
  }
}

start();

