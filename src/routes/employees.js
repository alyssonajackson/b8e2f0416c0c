const express = require('express');
const mongoose = require('mongoose');
const Employee = require('../models/employee');

const router = express.Router();

// Only these fields can be set from the request body (blocks _id, createdAt, etc.)
const FIELDS = ['name', 'admissionDate', 'dismissalDate', 'workStart', 'workEnd', 'closingPeriodicity'];

const pickFields = (body = {}) => {
	const data = {};
	for (const f of FIELDS) {
		if (body[f] !== undefined) data[f] = body[f];
	}
	if (data.dismissalDate === '') data.dismissalDate = null; // empty = still active
	return data;
};

// Runs for every route with :id; loads the employee or responds 404
router.param('id', async (req, res, next, id) => {
	if (!mongoose.isValidObjectId(id)) {
		return res.status(404).json({ message: 'Funcionário não encontrado.' });
	}
	const employee = await Employee.findById(id);
	if (!employee) {
		return res.status(404).json({ message: 'Funcionário não encontrado.' });
	}
	req.employee = employee;
	next();
});

router.get('/', async (req, res) => {
	const field = req.query.sort === 'name' ? 'name' : 'admissionDate';   // default: admission date
	const dir = req.query.dir === 'desc' ? -1 : 1;                        // default: oldest first
	const employees = await Employee.find()
		.sort({ [field]: dir })
		.collation({ locale: 'pt', strength: 1 });   // names: ignore case and accents
	res.json(employees);
});

// Create (same whitelist as update; validation errors → 400 via the error handler)
router.post('/', async (req, res) => {
	const employee = await Employee.create(pickFields(req.body));
	res.status(201).json(employee);
});

// Validates without saving: the form calls it before the confirmation modal (spec 3.1, 3.3).
// Expects all fields (the form always sends them), so it serves both create and edit.
router.post('/validate', async (req, res) => {
	await new Employee(pickFields(req.body)).validate();
	res.status(204).end();
});


// Validates every row without saving (uses the schema rules).
// Returns the valid documents and, for each bad row, its CSV line (line 1 = header) and messages.
const validateRows = (rows) => {
	const docs = [];
	const rowErrors = [];
	rows.forEach((row, i) => {
		const doc = new Employee(pickFields(row));
		const err = doc.validateSync();
		if (err) {
			rowErrors.push({ linha: i + 2, erros: Object.values(err.errors).map((e) => e.message) });
		} else {
			docs.push(doc);
		}
	});
	return { docs, rowErrors };
};

// All-or-nothing: any bad row → 400 with the list, nothing saved
router.post('/import', async (req, res) => {
	const rows = req.body;
	if (!Array.isArray(rows) || rows.length === 0 || rows.length > 500) {
		return res.status(400).json({ message: 'Envie uma lista com 1 a 500 funcionários.' });
	}

	const { docs, rowErrors } = validateRows(rows);
	if (rowErrors.length) {
		return res.status(400).json({
			message: `${rowErrors.length} linha(s) com erro. Nada foi importado.`,
			rows: rowErrors
		});
	}

	await Employee.insertMany(docs);
	res.status(201).json({ inserted: docs.length });
});

// Keep /:id routes below the fixed paths (/validate, /import) so they aren't treated as an id
router.get('/:id', (req, res) => {
	res.json(req.employee);
});

// set() + save() so the validators that read `this` (dates, hours) run on edit too
router.put('/:id', async (req, res) => {
	req.employee.set(pickFields(req.body));
	await req.employee.save();
	res.json(req.employee);
});

router.delete('/:id', async (req, res) => {
	await req.employee.deleteOne();
	res.status(204).end();
});

module.exports = router;
