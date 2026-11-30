// Busy overlay on the table while any AJAX request runs.
// jQuery fires ajaxStart when the first request starts and ajaxStop when all have finished.
$(document)
  .ajaxStart(function () { $('#list-busy').removeClass('d-none').addClass('d-flex'); })
  .ajaxStop(function () { $('#list-busy').removeClass('d-flex').addClass('d-none'); });

const tbody = $('#employees-tbody');
const rowTmpl = $.templates('#tmpl-employee-row');

const emptyTmpl = $.templates('#tmpl-employees-empty');

const sort = { sort: 'admissionDate', dir: 'asc' };   // sent to the API by loadList()

const loadList = function () {
  return $.getJSON('/api/employees', sort).done(function (data) {
    tbody.html(data.length ? rowTmpl.render(data) : emptyTmpl.render());
  });
};

// Sortable headings: the API returns the list in the new order
$('.btn-sort').on('click', function () {
  const field = $(this).attr('data-sort');
  sort.dir = (sort.sort === field && sort.dir === 'asc') ? 'desc' : 'asc';   // same column: flip
  sort.sort = field;

  $('.btn-sort i').attr('class', 'bi ms-1 bi-chevron-expand text-body-tertiary');   // all: gray up/down pair
  $(this).find('i').attr('class', 'bi ms-1 ' + (sort.dir === 'asc' ? 'bi-caret-up-fill' : 'bi-caret-down-fill'));
  loadList();
});


const formTmpl = $.templates('#tmpl-employee-form');
const employeeModalEl = document.getElementById('employeeModal');
const employeeModal = bootstrap.Modal.getOrCreateInstance(employeeModalEl);
const $form = $('#employeeForm');
const field = function (name) { return $form.find('[name="' + name + '"]'); };

// emp = employee from the API (edit) or nothing (new)
// META comes from /meta.js (server model) → available in the template as ~periodicities
const openForm = function (emp) {
  $form.html(formTmpl.render(emp || {}, META));
  updateCalcs();          // show days/hours for existing data
  employeeModal.show();
};

const clearErrors = function () {
  $form.find('.is-invalid').removeClass('is-invalid');
  $form.find('[data-error-for]').text('');
  $('#f-error').addClass('d-none').text('');
};

// API errors: { errors: { field: msg } } → under each input; otherwise top alert
const showErrors = function (res) {
  if (res.errors) {
    $.each(res.errors, function (name, msg) {
      field(name).addClass('is-invalid');
      $form.find('[data-error-for="' + name + '"]').text(msg);
    });
    $form.find('.is-invalid').first().trigger('focus');
  } else {
    $('#f-error').removeClass('d-none').text(res.message || 'Erro ao salvar.');
  }
};

// Automatic calculations (spec 3.5 / 3.6)
const updateCalcs = function () {
  const adm = field('admissionDate').val();
  const dis = field('dismissalDate').val();
  let daysText = '';
  if (adm && dis) {
    const days = moment(dis).diff(moment(adm), 'days') + 1;   // inclusive
    if (days > 0) daysText = 'Dias trabalhados: ' + days;
  }
  $('#f-days').text(daysText);

  const start = field('workStart').val();
  const end = field('workEnd').val();
  let hoursText = '';
  if (start && end) {
    const mins = moment(end, 'HH:mm').diff(moment(start, 'HH:mm'), 'minutes');
    if (mins >= 0) hoursText = 'Horas por dia: ' + Math.floor(mins / 60) + 'h ' + String(mins % 60).padStart(2, '0') + 'min';
  }
  $('#f-hours').text(hoursText);
};
$form.on('input change', 'input', updateCalcs);

// API calls
const createEmployee = function (data) {
  return $.ajax({
    url: '/api/employees',
    method: 'POST',
    contentType: 'application/json',
    data: JSON.stringify(data)
  });
};
const updateEmployee = function (id, data) {
  return $.ajax({
    url: '/api/employees/' + id,
    method: 'PUT',
    contentType: 'application/json',
    data: JSON.stringify(data)
  });
};
// Server-side check only, nothing is saved (same rules as create and update)
const validateEmployee = function (data) {
  return $.ajax({
    url: '/api/employees/validate',
    method: 'POST',
    contentType: 'application/json',
    data: JSON.stringify(data)
  });
};

// New: header button and empty-state button → empty form
$(document).on('click', '.btn-new', function () { openForm(); });

// Edit: fetch fresh data, then open the filled form
const openEdit = function (id) {
  $.getJSON('/api/employees/' + id).done(openForm).fail(loadList);  // 404: someone deleted it
};

tbody.on('click', '.btn-edit', function () {
  openEdit($(this).closest('tr').attr('data-id'));
});

// The "Editar" link also sets #editar/<id>; clear it on close so a reload doesn't reopen the form
employeeModalEl.addEventListener('hidden.bs.modal', function () {
  history.replaceState(null, '', location.pathname);
});

// ---- Delete (spec 3.4): confirm in a modal naming the employee, then reload the list ----
const deleteModalEl = document.getElementById('deleteModal');
const deleteModal = bootstrap.Modal.getOrCreateInstance(deleteModalEl);
let deleteId = null;

tbody.on('click', '.btn-delete', function () {
  const $tr = $(this).closest('tr');
  deleteId = $tr.attr('data-id');
  $('#delete-name').text($tr.attr('data-name'));
  $('#delete-confirm').prop('disabled', false);
  deleteModal.show();
});

// Focus "Cancelar" so a reflex Enter does not delete
deleteModalEl.addEventListener('shown.bs.modal', function () {
  $('#delete-cancel').trigger('focus');
});

$('#delete-confirm').on('click', function () {
  const $btn = $(this).prop('disabled', true);
  $.ajax({ url: '/api/employees/' + deleteId, method: 'DELETE' })
    .always(function () {
      // Success or 404 (already deleted elsewhere): either way the list must be refreshed
      loadList().always(function () {
        deleteModal.hide();
      });
    });
});

// ---- Save (spec 3.1, 3.3): form -> server check -> confirmation modal -> save ----
const confirmTmpl = $.templates('#tmpl-employee-confirm');
const confirmModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('confirmModal'));
let pending = null;   // { id, data } that passed the check, waiting for "Confirmar"

// Step 1: submit only validates; valid data goes to the confirmation modal
$form.on('submit', function (e) {
  e.preventDefault();
  clearErrors();

  const data = Object.fromEntries(new FormData(this));
  const id = data.id;
  delete data.id;   // id goes in the URL, not the body

  const $btn = $form.find('[type="submit"]').prop('disabled', true);
  validateEmployee(data)
    .done(function () {
      pending = { id: id, data: data };
      const summary = $.extend({ _id: id, days: $('#f-days').text(), hours: $('#f-hours').text() }, data);
      $('#confirm-content').html(confirmTmpl.render(summary));
      employeeModal.hide();
      confirmModal.show();
    })
    .fail(function (xhr) { showErrors(xhr.responseJSON || {}); })
    .always(function () { $btn.prop('disabled', false); });
});

// Step 2: "Confirmar" saves, reloads the table behind the modal, then closes it
// ("Voltar" needs no code: data-bs-toggle in the markup reopens the filled form)
$('#confirm-save').on('click', function () {
  const $btn = $(this).prop('disabled', true);
  const request = pending.id ? updateEmployee(pending.id, pending.data) : createEmployee(pending.data);

  request
    .done(function () {
      loadList().always(function () { confirmModal.hide(); });
    })
    .fail(function (xhr) {   // e.g. the employee was deleted elsewhere meanwhile
      confirmModal.hide();
      employeeModal.show();
      showErrors(xhr.responseJSON || {});
    })
    .always(function () { $btn.prop('disabled', false); });
});

jQuery(document).ready(function(){
  loadList();

  // "Editar" link opened in a new tab
  const editHash = location.hash.match(/^#editar\/(\w+)$/);
  if (editHash) openEdit(editHash[1]);
});
