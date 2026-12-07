// PRÆSENTATIONSLAG: serverer de statiske sider og sender /api/* videre til backend (T029, research R3).
// Med proxyen ligger frontend og API på samme adresse, så session-cookien virker uden CORS.
const path = require('path');
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const PORT = 8080;
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

const app = express();

app.use(createProxyMiddleware({ target: BACKEND_URL, changeOrigin: true, pathFilter: '/api' }));

app.get('/', (req, res) => res.redirect('/login.html'));
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`Frontend kører på port ${PORT} (API: ${BACKEND_URL})`);
});
