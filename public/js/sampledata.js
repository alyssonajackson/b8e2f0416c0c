const loadMeta = function () {
	return $.getJSON('/api/employees/meta').done(function (data) {
		meta = data;
	});
};

const fakeEmployee = function () {
	const admission = moment(faker.date.past(10)).startOf('day');
	const dismissal = faker.random.boolean()
		? moment(faker.date.between(admission.toDate(), new Date())).startOf('day')
		: null;

	const start = moment({
		hour: faker.random.number({ min: 6, max: 10 }),
		minute: faker.random.arrayElement([0, 15, 30, 45])
	});
	const end = start.clone().add(faker.random.number({ min: 4, max: 10 }), 'hours');

	return {
		name: faker.name.firstName() + ' ' + faker.name.lastName(),
		admissionDate: admission.format('DD/MM/YYYY'),
		dismissalDate: dismissal ? dismissal.format('DD/MM/YYYY') : '',
		workStart: start.format('HH:mm'),
		workEnd: end.format('HH:mm'),
		closingPeriodicity: faker.random.arrayElement(meta.periodicities)
	};
};

// Generates a new random CSV and downloads it
// count = 0: header line only (blank template)
const downloadFakeCsv = function (count) {
	const fields = Object.keys(fakeEmployee());                 // same columns the import expects
	const rows = Array.from({ length: count }, fakeEmployee);
	const csv = Papa.unparse({ fields: fields, data: rows }, { delimiter: ';' });
	const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });

	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = 'funcionarios-' + (count ? count + 'linhas-demo-' + moment().format('HH[h]mm[min]') : 'modelo') + '.csv';
	link.click();
	URL.revokeObjectURL(link.href);
};

jQuery(document).ready(function(){
	loadMeta();
});

// Menu under "Importar CSV": data-count = rows to generate (0 = blank template)
jQuery(document).on('click', '.btn-fake-csv', function () {
	downloadFakeCsv(Number(this.dataset.count));
});
