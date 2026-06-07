const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');

const JWT_SECRET = process.env.SUPABASE_JWT_SECRET || '';
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || '';

// 初始化一次，不用每次请求都检查
const supabaseAdmin = (SUPABASE_URL && SUPABASE_SERVICE_KEY)
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)
  : null;

// 配额限制
const QUOTA_LIMITS = {
  free:       { analyses: 10, optimizations: 5, ai: 0 },
  pro:        { analyses: 100, optimizations: 50, ai: 20 },
  enterprise: { analyses: -1, optimizations: -1, ai: -1 },
};

// action type → { dbField, label, quotaField }
const ACTION_MAP = {
  analyze:      { field: 'analyses_used', key: 'analyses', label: '内容分析' },
  optimize:     { field: 'optimizations_used', key: 'optimizations', label: '规则优化' },
  ai_optimize:  { field: 'ai_used', key: 'ai', label: 'AI 功能' },
  outline:      { field: 'ai_used', key: 'ai', label: 'AI 功能' },
  competitor:   { field: 'ai_used', key: 'ai', label: 'AI 功能' },
};

// 验证 Supabase JWT
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: '请先登录', auth_required: true });
  }

  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET, {
      algorithms: ['HS256'],
      audience: 'authenticated'
    });
    req.user = { id: decoded.sub, email: decoded.email, role: decoded.role };
    next();
  } catch (err) {
    return res.status(401).json({ error: '登录已过期，请重新登录', auth_required: true });
  }
}

// 配额检查中间件
function checkQuota(actionType) {
  return async (req, res, next) => {
    if (!req.user || !supabaseAdmin) return next();

    const action = ACTION_MAP[actionType];
    if (!action) return next();

    try {
      const { data: quota, error } = await supabaseAdmin.rpc('reset_and_get_quota', { p_user_id: req.user.id });
      if (error || !quota?.length) {
        console.error('Quota lookup error:', error);
        return next();
      }

      const q = quota[0];
      const limits = QUOTA_LIMITS[q.plan] || QUOTA_LIMITS.free;
      const used = q[action.field];
      const limit = limits[action.key];

      if (limit === 0) {
        return res.status(429).json({
          error: `${action.label}需要升级到 Pro 计划`,
          upgrade_required: true, plan: q.plan, feature: actionType
        });
      }

      if (limit > 0 && used >= limit) {
        return res.status(429).json({
          error: `今日${action.label}额度已用完 (${used}/${limit})`,
          quota_exceeded: true, used, limit, plan: q.plan, feature: actionType
        });
      }

      await supabaseAdmin.rpc('increment_usage', { p_user_id: req.user.id, p_action: actionType });
      req.quota = { plan: q.plan, used: used + 1, limit, feature: actionType };
      next();
    } catch (err) {
      console.error('Quota check error:', err);
      next();
    }
  };
}

// 在响应中附加配额头
function addQuotaHeaders(req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = function(data) {
    if (req.quota) {
      res.set('X-Quota-Plan', req.quota.plan);
      res.set('X-Quota-Used', String(req.quota.used));
      res.set('X-Quota-Limit', String(req.quota.limit));
    }
    return originalJson(data);
  };
  next();
}

// 获取用户配额状态
async function getUserQuota(userId) {
  if (!supabaseAdmin) return null;

  const { data, error } = await supabaseAdmin.rpc('reset_and_get_quota', { p_user_id: userId });
  if (error || !data?.length) return null;

  const q = data[0];
  const limits = QUOTA_LIMITS[q.plan] || QUOTA_LIMITS.free;
  return {
    plan: q.plan,
    analyses: { used: q.analyses_used, limit: limits.analyses },
    optimizations: { used: q.optimizations_used, limit: limits.optimizations },
    ai: { used: q.ai_used, limit: limits.ai },
    period_start: q.period_start
  };
}

module.exports = { verifyToken, checkQuota, addQuotaHeaders, getUserQuota };
