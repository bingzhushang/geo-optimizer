const express = require('express');
const cors = require('cors');
const { initDB } = require('./models/db');
const { verifyToken, checkQuota, addQuotaHeaders, getUserQuota } = require('./middleware/auth');
const analysisRoutes = require('./routes/analysis');
const keywordsRoutes = require('./routes/keywords');
const dashboardRoutes = require('./routes/dashboard');
const optimizationRoutes = require('./routes/optimization');
const knowledgeRoutes = require('./services/geo-knowledge');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Public routes
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
app.use('/api/knowledge', knowledgeRoutes);
app.get('/api/auth/config', (req, res) => res.json({
  supabase_url: process.env.SUPABASE_URL || '',
  supabase_anon_key: process.env.SUPABASE_ANON_KEY || '',
  auth_enabled: !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY)
}));

// Auth-required routes
app.use('/api/analysis', verifyToken, addQuotaHeaders, analysisRoutes);
app.use('/api/keywords', verifyToken, keywordsRoutes);
app.use('/api/dashboard', verifyToken, dashboardRoutes);
app.use('/api/optimization', verifyToken, addQuotaHeaders, optimizationRoutes);

app.get('/api/auth/quota', verifyToken, async (req, res) => {
  const quota = await getUserQuota(req.user.id);
  res.json({ user: { id: req.user.id, email: req.user.email }, quota });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

initDB();
app.listen(PORT, '0.0.0.0', () => console.log(`GEO Optimizer API running on port ${PORT}`));
