// models/Employee.js
const { Schema, model } = require('mongoose');

//moment treats "24:00" as valid
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/; // HH:mm, 00:00–23:59
const PERIODICITIES = ['Mensal', 'Bimestral', 'Trimestral', 'Semestral', 'Anual'];

const req = (label) => [true, `Verifique o campo ${label}`];

const time = (label) => ({
  type: String,
  required: req(`Hora de ${label} do expediente`),
  match: [TIME_REGEX, `Hora de ${label} deve estar no formato HH:mm.`],
});

const employeeSchema = new Schema(
  {
    name: {
      type: String,
      required: req('Nome'),
      trim: true,
      validate: [(v) => !/\d/.test(v), 'Nome não pode conter números.'],
    },
    admissionDate: { type: Date, required: req('Data de admissão'), cast: 'Data de admissão inválida.', index: true },
    dismissalDate: {
      type: Date,
      cast: 'Data de demissão inválida.',
      default: null, // null = still active
      validate: [
        function (v) { return !v || !this.admissionDate || v >= this.admissionDate; },
        'Data de demissão não pode ser anterior à data de admissão.',
      ],
    },
    workStart: time('início'),
    workEnd: {
      ...time('fim'),
      validate: [
        function (v) { return !TIME_REGEX.test(this.workStart) || v >= this.workStart; },
        'Hora de fim não pode ser anterior à hora de início.',
      ],
    },
    closingPeriodicity: {
      type: String,
      required: req('Periodicidade do fechamento'),
      enum: { values: PERIODICITIES, message: `Periodicidade inválida. Use: ${PERIODICITIES.join(', ')}.` },
    },
  },
  { timestamps: true }
);

employeeSchema.statics.PERIODICITIES = PERIODICITIES;

module.exports = model('Employee', employeeSchema);
