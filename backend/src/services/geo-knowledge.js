const express = require('express');
const router = express.Router();

const knowledgeBase = {
  principles: [
    {
      id: 'authority',
      title: '权威性 (Authority)',
      description: 'AI 搜索引擎优先引用具有明确权威信号的内容',
      tips: [
        '在文章开头添加作者信息（姓名、职称、专业领域）',
        '使用 Schema.org Author 标记',
        '引用同行评审研究和权威机构数据（.gov, .edu）',
        '展示第一手经验（E-E-A-T）："根据我 10 年的临床经验..."',
        '添加文章发布日期和最后更新日期',
        '在 About 页面展示团队资质',
      ],
      examples: {
        bad: 'AI 技术发展很快。',
        good: '根据 2024 年 McKinsey Global Institute 的研究报告，AI 技术在企业中的采用率同比增长了 35%。本文由拥有 10 年 AI 研究经验的张博士撰写，最后更新于 2024 年 12 月。'
      }
    },
    {
      id: 'structure',
      title: '结构化 (Structure)',
      description: '清晰的内容结构帮助 AI 引擎准确理解和提取信息',
      tips: [
        '使用 H1 > H2 > H3 的层级标题',
        '将关键数据用列表或表格呈现',
        '每个 H2 段落聚焦一个子主题',
        '添加 FAQ 部分直接回答常见问题',
        '使用 Schema.org FAQ/Article 标记',
        '段落开头使用主题句（结论先行）',
      ],
      examples: {
        bad: 'AI 可以做很多事情，比如自然语言处理、图像识别、自动驾驶等等，而且在医疗、金融、教育等领域都有应用...',
        good: '## AI 的主要应用领域\n\n### 1. 自然语言处理 (NLP)\nNLP 使机器能够理解和生成人类语言，应用包括：\n- 聊天机器人（如 ChatGPT）\n- 机器翻译\n- 情感分析\n\n### 2. 计算机视觉\n...'
      }
    },
    {
      id: 'citation',
      title: '引用来源 (Citation)',
      description: 'AI 引擎更倾向引用有明确来源的内容作为答案依据',
      tips: [
        '为关键数据标注具体来源："根据 WHO 2024 年报告..."',
        '链接到原始研究报告或数据页面',
        '使用 "根据...的研究" 而非笼统的 "研究表明"',
        '添加参考文献/脚注列表',
        '优先引用 .gov、.edu 和权威机构来源',
        '引用时注明研究年份和作者',
      ],
      examples: {
        bad: '研究表明，每天喝咖啡可以降低患病风险。',
        good: '根据 2024 年发表在《新英格兰医学杂志》上由哈佛大学 Dr. Smith 团队主导的研究，每天饮用 3-5 杯咖啡与全因死亡率降低 12% 相关（95% CI: 8%-16%，p < 0.001）[1]。\n\n参考文献：\n[1] Smith J, et al. Coffee Consumption and Mortality. NEJM. 2024;390(5):412-423.'
      }
    },
    {
      id: 'statistics',
      title: '量化数据 (Statistics)',
      description: '具体数字和统计信息更容易被 AI 引擎直接引用',
      tips: [
        '用具体数字替代模糊描述："提升了 35%" 而非 "大幅提升"',
        '添加百分比、绝对数值、趋势方向',
        '使用表格对比不同时期/方案的数据',
        '标注数据年份以增强时效性',
        '引用样本量增强可信度："基于 10,000 名用户的调研"',
        '使用范围值提供上下文："从 23% 增长至 67%"',
      ],
      examples: {
        bad: '越来越多的人开始使用 AI 工具，效果也很好。',
        good: '2024 年 AI 工具使用率从 2023 年的 23% 跃升至 67%（增长 191%），其中 ChatGPT 月活跃用户达到 1.8 亿。使用 AI 工具的企业报告生产力平均提升 40%（n=5,000，McKinsey 2024）。'
      }
    },
    {
      id: 'readability',
      title: '可读性 (Readability)',
      description: '简洁清晰的内容更易于 AI 引擎解析和引用',
      tips: [
        '保持句子简短（目标 15-20 字/句）',
        '使用短段落（3-5 句/段）',
        '采用问答格式："什么是 XX？XX 是指..."',
        '在段首使用主题句，AI 引擎偏好抓取首句',
        '使用粗体标注关键术语',
        '避免行话，或在使用时立即解释',
      ],
      examples: {
        bad: 'Generative Engine Optimization 是一种通过优化网页内容来提高其在 AI 驱动的搜索引擎结果中可见性的策略和方法论体系，其核心在于理解大语言模型如何选择和引用网络内容。',
        good: '**什么是 GEO（生成引擎优化）？**\n\nGEO 是优化网页内容以提高 AI 搜索可见性的方法。\n\n**核心原理：** AI 搜索引擎（如 ChatGPT、Google AI）从网页中提取信息来回答用户问题。GEO 帮助你的内容成为 AI 引用来源。'
      }
    }
  ],

  checklists: {
    'before-publish': {
      title: '发布前 GEO 检查清单',
      items: [
        { check: '文章有明确的作者信息', category: 'authority' },
        { check: '包含发布日期和更新日期', category: 'authority' },
        { check: '使用了 Schema.org 结构化数据', category: 'structure' },
        { check: '有清晰的 H2/H3 标题层级', category: 'structure' },
        { check: '关键数据用列表或表格呈现', category: 'structure' },
        { check: '关键论断有权威来源引用', category: 'citation' },
        { check: '包含至少 3 个外部权威链接', category: 'citation' },
        { check: '使用具体数字和百分比', category: 'statistics' },
        { check: '数据标注了年份', category: 'statistics' },
        { check: '段落简短（3-5 句）', category: 'readability' },
        { check: '包含问答格式内容', category: 'readability' },
        { check: '有 FAQ 部分回答常见问题', category: 'structure' },
        { check: '图片有描述性 alt 属性', category: 'structure' },
        { check: '有 Meta Description', category: 'structure' },
      ]
    },
    'content-refresh': {
      title: '内容刷新检查清单',
      items: [
        { check: '更新所有统计数据的年份', category: 'statistics' },
        { check: '检查外部链接是否仍然有效', category: 'citation' },
        { check: '补充最新的研究和发现', category: 'authority' },
        { check: '更新"最后更新"日期', category: 'authority' },
        { check: '添加新的 FAQ 问答', category: 'structure' },
        { check: '对比竞品内容，找出内容缺口', category: 'strategy' },
      ]
    }
  },

  templates: [
    {
      id: 'article',
      title: 'GEO 优化文章模板',
      description: '标准长文模板，适合深度内容',
      content: `# {文章标题}

**作者：** {姓名}，{职称/头衔}
**更新日期：** {YYYY-MM-DD}

## 摘要
{2-3 句话概括文章核心观点，AI 引擎常抓取此段}

---

## 什么是 {主题}？

{主题} 是指 {简洁定义}。根据 {来源} 的定义，{补充说明}。

## 为什么 {主题} 很重要？

{统计数据} — 根据 {权威来源} {年份} 的报告，{具体数据}。

| 指标 | 数值 | 来源 |
|------|------|------|
| {指标1} | {数值1} | {来源1} |
| {指标2} | {数值2} | {来源2} |

## {主题} 的核心要素

### 1. {要素1}
{描述}。{案例或数据}。

### 2. {要素2}
{描述}。{案例或数据}。

### 3. {要素3}
{描述}。{案例或数据}。

## 如何实施 {主题}

1. **{步骤1}**：{详细说明}
2. **{步骤2}**：{详细说明}
3. **{步骤3}**：{详细说明}

## 常见问题 (FAQ)

**问：{常见问题1}？**
答：{直接回答}。

**问：{常见问题2}？**
答：{直接回答}。

**问：{常见问题3}？**
答：{直接回答}。

## 总结

{2-3 句核心结论}。

---

**参考资料：**
1. {作者}. {标题}. {期刊/机构}, {年份}.
2. {作者}. {标题}. {期刊/机构}, {年份}.`
    },
    {
      id: 'product',
      title: '产品/服务页面 GEO 模板',
      description: '适合产品介绍、服务页面',
      content: `# {产品/服务名称}

**发布日期：** {YYYY-MM-DD} | **更新日期：** {YYYY-MM-DD}

## 什么是 {产品名称}？

{产品名称} 是一款 {简洁定义}。它帮助 {目标用户} 解决 {核心问题}。

## 核心功能

| 功能 | 描述 | 适用场景 |
|------|------|----------|
| {功能1} | {描述} | {场景} |
| {功能2} | {描述} | {场景} |
| {功能3} | {描述} | {场景} |

## 数据与效果

根据 {调研对象} 的反馈：
- **{指标1}**：提升了 {X}%（样本量：{N}）
- **{指标2}**：节省了 {X} 小时/月
- **{指标3}**：{具体数据}

## 使用方法

### 步骤 1：{标题}
{说明}

### 步骤 2：{标题}
{说明}

### 步骤 3：{标题}
{说明}

## 常见问题

**问：{产品名称} 适合谁使用？**
答：{目标用户描述}。

**问：{产品名称} 与 {竞品} 有什么区别？**
答：{对比说明}。

**问：价格是多少？**
答：{定价信息}。

## 客户评价

> "{评价内容}" — {姓名}，{公司/职位}

## 开始使用

{行动号召}

**参考资料：**
- {数据来源1}
- {数据来源2}`
    }
  ]
};

// Get all principles
router.get('/principles', (req, res) => {
  res.json(knowledgeBase.principles);
});

// Get single principle
router.get('/principles/:id', (req, res) => {
  const p = knowledgeBase.principles.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json(p);
});

// Get checklists
router.get('/checklists', (req, res) => {
  res.json(knowledgeBase.checklists);
});

// Get templates
router.get('/templates', (req, res) => {
  res.json(knowledgeBase.templates.map(t => ({ id: t.id, title: t.title, description: t.description })));
});

// Get single template
router.get('/templates/:id', (req, res) => {
  const t = knowledgeBase.templates.find(t => t.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Not found' });
  res.json(t);
});

module.exports = router;
