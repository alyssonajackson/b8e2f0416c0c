const app = require('./app');
const { connect } = require('./database');

const PORT = process.env.PORT || 3000;

connect()
  .then(() => app.listen(PORT, () => console.log(`http://localhost:${PORT}`)))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
