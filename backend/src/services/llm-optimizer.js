const fetch = require('node-fetch');
const { getDB } = require('../models/db');

// Supports OpenAI-compatible APIs (OpenAI, DeepSeek, Claude proxy, etc.)
const LLM_API_URL = process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions';
const LLM_API_KEY = process.env.LLM_API_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';

class LLMOptimizer {
  isConfigured() {
    return !!LLM_API_KEY;
  }

  async _callLLM(systemPrompt, userPrompt) {
    if (!LLM_API_KEY) throw new Error('LLM API Key 未配置。请在 docker-compose.yml 中设置 LLM_API_KEY 环境变量。');

    const response = await fetch(LLM_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LLM_API_KEY}`
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 4000
      }),
      timeout: 60000
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`LLM API error (${response.status}): ${err}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  async optimizeContent(content, title = '', scores = null) {
    const systemPrompt = `你是一位 GEO（Generative Engine Optimization）专家。你的任务是优化内容，使其更容易被 AI 搜索引擎（如 ChatGPT、Google AI Overviews、Perplexity）引用和推荐。

GEO 优化核心原则：
1. **权威性**：添加专家引用、数据来源、作者资质说明
2. **结构化**：使用清晰的标题层级、列表、表格、FAQ 格式
3. **引用**：为关键论断提供权威来源（.gov, .edu, 知名机构）
4. **数据**：包含具体数字、百分比、年份、趋势数据
5. **可读性**：短段落、短句子、问答格式、主题句前置
6. **AI 友好**：直接回答问题、使用定义句式、提供对比信息

输出格式要求（JSON）：
{
  "optimized_content": "优化后的完整内容（使用 Markdown 格式）",
  "improvements": [
    {"type": "authority|structure|citation|statistics|readability", "description": "做了什么改进"}
  ],
  "estimated_score_boost": 15
}`;

    const scoreContext = scores ? `\n\n当前各维度评分：权威性${scores.authority} 结构${scores.structure} 引用${scores.citation} 数据${scores.statistics} 可读性${scores.readability}` : '';

    const userPrompt = `请优化以下内容，使其更适合 AI 搜索引擎引用：${title ? `\n标题：${title}` : ''}${scoreContext}\n\n原文内容：\n${content}`;

    const raw = await this._callLLM(systemPrompt, userPrompt);

    try {
      // Try to extract JSON from the response
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      // If JSON parsing fails, return as-is
    }

    return {
      optimized_content: raw,
      improvements: [],
      estimated_score_boost: 0
    };
  }

  async generateOutline(keyword) {
    const systemPrompt = `你是一位 GEO（Generative Engine Optimization）内容策略专家。根据给定的关键词，生成一个适合 AI 搜索引擎优化的内容大纲。

输出 JSON 格式：
{
  "title": "文章标题",
  "meta_description": "SEO 描述（150字以内）",
  "sections": [
    {
      "heading": "H2 标题",
      "key_points": ["要点1", "要点2"],
      "geo_tips": "该部分的 GEO 优化建议"
    }
  ],
  "faq": [
    {"question": "常见问题", "answer": "简要回答"}
  ],
  "recommended_sources": ["建议引用的数据源或研究"],
  "target_geo_score": 75
}`;

    const userPrompt = `请为以下关键词生成一个 GEO 优化的内容大纲：\n\n关键词：${keyword}`;

    const raw = await this._callLLM(systemPrompt, userPrompt);

    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]);
    } catch (e) {}

    return { title: keyword, sections: [], faq: [], error: 'Failed to parse LLM response' };
  }

  async analyzeCompetitor(query) {
    const systemPrompt = `你是一位 GEO 竞争分析专家。分析给定查询词在 AI 搜索引擎中的竞争格局。

输出 JSON 格式：
{
  "query": "查询词",
  "ai_search_landscape": {
    "likely_ai_sources": ["AI 搜索引擎可能会引用哪类来源"],
    "content_gaps": ["当前排名内容的不足之处"],
    "opportunity_keywords": ["相关长尾关键词"]
  },
  "recommended_strategy": "建议的 GEO 优化策略",
  "priority_actions": ["具体行动1", "具体行动2", "具体行动3"],
  "content_angle": "建议的内容角度或独特观点"
}`;

    const userPrompt = `分析以下查询词的 AI 搜索竞争格局：\n\n查询词：${query}`;

    const raw = await this._callLLM(systemPrompt, userPrompt);

    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]);
    } catch (e) {}

    return { query, error: 'Failed to parse LLM response' };
  }
}

module.exports = new LLMOptimizer();
