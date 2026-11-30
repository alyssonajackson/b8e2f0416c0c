// ---- Import CSV ----
// Needs loadList() from app.js (load this file after it)
const importTmpl = $.templates('#tmpl-import-result');
const $importForm = $('#import-form');

const showImportResult = function (data) {
  $('#import-result').html(importTmpl.render(data));
};

// CSV dates come as DD/MM/YYYY (Excel pt-BR) or YYYY-MM-DD; the API expects YYYY-MM-DD
const toIsoDate = function (value) {
  const m = moment(value, ['DD/MM/YYYY', 'YYYY-MM-DD'], true);
  return m.isValid() ? m.format('YYYY-MM-DD') : value;   // invalid → sent as is, the server reports it
};

const importEmployees = function (rows) {
  return $.ajax({
    url: '/api/employees/import',
    method: 'POST',
    contentType: 'application/json',
    data: JSON.stringify(rows)
  });
};

// Button opens the file picker
$('#btn-import-csv').on('click', function () {
  $importForm.find('[name="file"]').trigger('click');
});

// File chosen → submit the form
$importForm.find('[name="file"]').on('change', function () {
  if (this.files.length) this.form.requestSubmit();
});

// Submit: read the CSV in the browser → send JSON to the API
$importForm.on('submit', function (e) {
  e.preventDefault();
  const file = this.elements.file.files[0];
  this.reset();                      // clears the input so the same file can be picked again
  if (!file) return;

  Papa.parse(file, {
    header: true,                    // first line = field names → one object per row
    skipEmptyLines: true,
    complete: function (result) {
      const rows = result.data.map(function (row) {
        row.admissionDate = toIsoDate(row.admissionDate);
        row.dismissalDate = row.dismissalDate ? toIsoDate(row.dismissalDate) : '';
        return row;
      });

      importEmployees(rows)
        .done(function (res) {
          showImportResult({ message: res.inserted + ' funcionário(s) importado(s).' });
          loadList();
        })
        .fail(function (xhr) {
          showImportResult($.extend({ message: 'Erro ao importar o arquivo.' }, xhr.responseJSON, { error: true }));
        });
    }
  });
});
