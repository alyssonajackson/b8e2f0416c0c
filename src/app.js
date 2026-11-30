const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const Employee = require('./models/employee');
const employeesRouter = require('./routes/employees');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Model metadata → browser global, loaded via <script src="/meta.js"> before app.js
app.get('/meta.js', (req, res) => {
  res.type('application/javascript').send(
    `window.META = ${JSON.stringify({ periodicities: Employee.PERIODICITIES })};`
  );
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
});

app.use('/api/employees', employeesRouter);
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Rota não encontrada.' });
});

// Errors (must be last, 4 params): validation → 400 with a message per field
app.use((err, req, res, next) => {
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.fromEntries(
      Object.entries(err.errors).map(([field, e]) => [field, e.message])
    );
    return res.status(400).json({ message: 'Dados inválidos.', errors });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'JSON inválido.' });
  }
  console.error(err);
  res.status(500).json({ message: 'Erro interno do servidor.' });
});

module.exports = app;
