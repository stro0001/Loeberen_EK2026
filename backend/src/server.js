// LOGIKLAG: starter backend på port 3000 (T028) og de tidsstyrede jobs (T088 US11, T109 US16).
const { lavApp } = require('./app');
const { startJobs } = require('./jobs/jobs');

const PORT = 3000;

lavApp().listen(PORT, () => {
  console.log(`Backend kører på port ${PORT}. Swagger UI: http://localhost:${PORT}/api/docs`);
  startJobs();
});
