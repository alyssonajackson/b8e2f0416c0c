moment.locale('pt-br');   // locale script loaded in index.html; used by ~tenure

// "9h" or "8h 30min" between two HH:mm times on the same day; '' if the end is before the start.
// Used by the table (~hours) and by the form calculation in app.js (spec 3.6)
const workDuration = function (start, end) {
	const duration = moment.duration(moment(end, 'HH:mm').diff(moment(start, 'HH:mm')));
	if (duration.asMinutes() < 0) return '';

	const hours = Math.floor(duration.asHours());   // total hours
	const minutes = duration.minutes();             // remaining minutes, 0-59
	return hours + 'h' + (minutes ? ' ' + String(minutes).padStart(2, '0') + 'min' : '');
};

$.views.helpers({
	date: function (d) {
		return d ? moment.utc(d).format('DD/MM/YYYY') : '';
	},
	iso:  function (d) { return d ? moment.utc(d).format('YYYY-MM-DD') : ''; },
	// Tenure in words, rounded to the largest unit:
	// dismissed = period worked ("2 anos"); active = since admission ("há 2 anos")
	tenure: function (start, end) {
		return end ? moment.utc(start).from(moment.utc(end), true) : moment.utc(start).fromNow();
	},
	hours: workDuration,
});
