const mongoose = require('mongoose');

async function connect(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI não definida.');
  await mongoose.connect(uri);
  console.log('MongoDB conectado.');
}

module.exports = { connect };
