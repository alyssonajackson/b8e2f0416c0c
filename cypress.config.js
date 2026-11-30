const { defineConfig } = require('cypress');

module.exports = defineConfig({
  e2e: {
    baseUrl: 'http://localhost:3000',   // app started with `docker compose up`
    supportFile: false,
    video: false,
  },
});
