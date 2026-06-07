/**
 * 规则引擎：不依赖 LLM 的内容自动优化器
 * 通过预设规则自动改善内容的 GEO 因素
 */
class RuleOptimizer {
  optimize(content, title = '', scores = null) {
    const improvements = [];
    let optimized = content;

    const steps = [
      c => this._improveStructure(c, title),
      c => this._suggestStatistics(c),
      c => this._enhanceCitations(c),
      c => this._improveReadability(c),
      c => this._enhanceAuthority(c, title),
    ];

    for (const step of steps) {
      const result = step(optimized);
      optimized = result.content;
      improvements.push(...result.improvements);
    }

    return { optimized_content: optimized, improvements };
  }

  _improveStructure(content, title) {
    const improvements = [];
    let result = content;

    if (title && !result.startsWith('#')) {
      result = `# ${title}\n\n${result}`;
      improvements.push({ type: 'structure', description: '添加了文章标题' });
    }

    const paragraphs = result.split(/\n\n+/);
    const processedParagraphs = paragraphs.map(p => {
      if (p.trim().length > 300 && !p.startsWith('#') && !p.startsWith('-') && !p.startsWith('1.')) {
        const sentences = p.match(/[^。！？]+[。！？]/g) || [p];
        if (sentences.length >= 3) {
          const mid = Math.ceil(sentences.length / 2);
          improvements.push({ type: 'structure', description: '分割了过长段落以提高可读性' });
          return sentences.slice(0, mid).join('') + '\n\n' + sentences.slice(mid).join('');
        }
      }
      return p;
    });
    result = processedParagraphs.join('\n\n');

    if (result.length > 500 && !result.includes('总结') && !result.includes('综上')) {
      improvements.push({ type: 'structure', description: '建议在文末添加总结段落，便于 AI 提取核心观点' });
      result += '\n\n<!-- GEO 建议：在此添加 2-3 句总结，概括文章核心观点 -->';
    }

    return { content: result, improvements };
  }

  _suggestStatistics(content) {
    const improvements = [];

    const vaguePatterns = [
      { pattern: /很多/g, suggestion: '建议用具体数字替代，如"超过500项"' },
      { pattern: /大量/g, suggestion: '建议用具体数字替代，如"超过1000个"' },
      { pattern: /少数/g, suggestion: '建议用具体数字替代，如"仅占12%"' },
      { pattern: /大部分/g, suggestion: '建议用具体数字替代，如"占比超过70%"' },
      { pattern: /显著/g, suggestion: '建议用具体数据替代，如"提升了42%"' },
      { pattern: /大幅/g, suggestion: '建议用具体数据替代' },
      { pattern: /许多/g, suggestion: '建议用具体数字替代' },
      { pattern: /越来越/g, suggestion: '建议用趋势数据替代，如"从2019年的23%增长至2024年的67%"' },
    ];

    let found = 0;
    for (const { pattern, suggestion } of vaguePatterns) {
      if (pattern.test(content)) {
        found++;
        if (found <= 3) improvements.push({ type: 'statistics', description: suggestion });
      }
    }
    if (found > 3) {
      improvements.push({ type: 'statistics', description: `还有 ${found - 3} 处模糊量词建议用具体数据替代` });
    }

    if (!/\d+(\.\d+)?%/.test(content)) {
      improvements.push({ type: 'statistics', description: '内容缺少百分比数据，建议添加统计数据增强可信度' });
    }

    if (!/(?:20|19)\d{2}/.test(content)) {
      improvements.push({ type: 'statistics', description: '缺少年份标注，建议引用带年份的研究数据以增强时效性' });
    }

    return { content, improvements };
  }

  _enhanceCitations(content) {
    const improvements = [];

    const assertionPatterns = [/研究表明/g, /研究显示/g, /数据显示/g, /事实证明/g, /众所周知/g];

    let assertionCount = 0;
    for (const pattern of assertionPatterns) {
      const matches = content.match(pattern);
      if (matches) assertionCount += matches.length;
    }

    if (assertionCount > 0) {
      improvements.push({
        type: 'citation',
        description: `发现 ${assertionCount} 处断言性表述，建议添加具体来源（如"根据 2024 年 Nature 的研究..."）`
      });
    }

    if (!/根据|引用|来源|据.*报告|据.*研究/.test(content)) {
      improvements.push({ type: 'citation', description: '缺少引用来源，建议为关键论断添加权威数据来源' });
    }

    return { content, improvements };
  }

  _improveReadability(content) {
    const improvements = [];

    const longSentences = content.split(/[。！？]/).filter(s => s.trim().length > 80);
    if (longSentences.length > 0) {
      improvements.push({ type: 'readability', description: `发现 ${longSentences.length} 个过长句子（>80字），建议拆分为短句` });
    }

    if (!content.includes('？') && !content.includes('?')) {
      improvements.push({ type: 'readability', description: '建议添加问答格式（"什么是...？" + 直接回答），AI 搜索引擎偏好此格式' });
    }

    if (!/是指|指的是|定义为|被定义为|是一种/.test(content)) {
      improvements.push({ type: 'readability', description: '建议添加定义句式（如"XX 是指..."），便于 AI 理解和引用' });
    }

    return { content, improvements };
  }

  _enhanceAuthority(content, title) {
    const improvements = [];

    if (!/作者|撰文|文\/|by\s/i.test(content)) {
      improvements.push({ type: 'authority', description: '建议添加作者信息栏（姓名、职称、专业背景）' });
    }

    if (!/更新|修订|最后编辑|last\s*update/i.test(content)) {
      improvements.push({ type: 'authority', description: '建议在文首或文末添加"最后更新：YYYY-MM-DD"' });
    }

    if (content.length > 500 && !/专家|教授|博士|学者|分析师/.test(content)) {
      improvements.push({ type: 'authority', description: '建议引用领域专家观点以增强 E-E-A-T 信号' });
    }

    return { content, improvements };
  }
}

module.exports = new RuleOptimizer();
