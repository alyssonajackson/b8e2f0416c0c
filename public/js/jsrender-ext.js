$.views.helpers({
	date: function (d) {
		return d ? moment.utc(d).format('DD/MM/YYYY') : '';
	},
	iso:  function (d) { return d ? moment.utc(d).format('YYYY-MM-DD') : ''; },
});
