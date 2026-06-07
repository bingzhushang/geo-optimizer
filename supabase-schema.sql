-- GEO Optimizer Supabase Schema
-- 在 Supabase Dashboard → SQL Editor 中运行

-- ========== 用户配额表 ==========
CREATE TABLE IF NOT EXISTS user_quotas (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
  analyses_used INTEGER DEFAULT 0,
  optimizations_used INTEGER DEFAULT 0,
  ai_used INTEGER DEFAULT 0,
  period_start DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ========== 用量日志表 ==========
CREATE TABLE IF NOT EXISTS usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('analyze', 'optimize', 'ai_optimize', 'outline', 'competitor')),
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ========== 注册自动创建配额记录 ==========
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_quotas (user_id, plan, analyses_used, optimizations_used, ai_used, period_start)
  VALUES (NEW.id, 'free', 0, 0, 0, CURRENT_DATE);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========== RLS 策略 ==========
ALTER TABLE user_quotas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own quota"
  ON user_quotas FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own quota"
  ON user_quotas FOR UPDATE
  USING (auth.uid() = user_id);

ALTER TABLE usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own logs"
  ON usage_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own logs"
  ON usage_logs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ========== 配额重置函数 ==========
CREATE OR REPLACE FUNCTION public.reset_and_get_quota(p_user_id UUID)
RETURNS TABLE(plan TEXT, analyses_used INTEGER, optimizations_used INTEGER, ai_used INTEGER, period_start DATE) AS $$
BEGIN
  -- 超过1天则重置（每日重置）
  UPDATE user_quotas
  SET analyses_used = 0,
      optimizations_used = 0,
      ai_used = 0,
      period_start = CURRENT_DATE
  WHERE user_id = p_user_id
    AND period_start < CURRENT_DATE;

  RETURN QUERY
    SELECT q.plan, q.analyses_used, q.optimizations_used, q.ai_used, q.period_start
    FROM user_quotas q
    WHERE q.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ========== 增加用量函数 ==========
CREATE OR REPLACE FUNCTION public.increment_usage(
  p_user_id UUID,
  p_action TEXT
)
RETURNS void AS $$
BEGIN
  IF p_action = 'analyze' THEN
    UPDATE user_quotas SET analyses_used = analyses_used + 1 WHERE user_id = p_user_id;
  ELSIF p_action = 'optimize' THEN
    UPDATE user_quotas SET optimizations_used = optimizations_used + 1 WHERE user_id = p_user_id;
  ELSIF p_action IN ('ai_optimize', 'outline', 'competitor') THEN
    UPDATE user_quotas SET ai_used = ai_used + 1 WHERE user_id = p_user_id;
  END IF;

  INSERT INTO usage_logs (user_id, action) VALUES (p_user_id, p_action);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
