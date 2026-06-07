const cheerio = require('cheerio');
const fetch = require('node-fetch');

// GEO scoring weights based on research
const WEIGHTS = {
  authority: 0.25,    // Author credentials, citations, expertise signals
  structure: 0.20,    // Clear headings, lists, tables, schema markup
  citation: 0.20,     // Source links, references, data attribution
  statistics: 0.15,   // Quantitative data, numbers, percentages
  readability: 0.10,  // Clear language, short paragraphs, easy to parse
  multimedia: 0.10    // Images, charts, structured data
};

class GEOAnalyzer {
  analyzeHTML(html, url = '') {
    const $ = cheerio.load(html);

    // Extract main content
    const content = this._extractContent($);
    const title = $('title').text() || $('h1').first().text() || '';

    const authorityScore = this._scoreAuthority($, content);
    const structureScore = this._scoreStructure($);
    const citationScore = this._scoreCitations($, content);
    const statisticsScore = this._scoreStatistics(content);
    const readabilityScore = this._scoreReadability(content);
    const multimediaScore = this._scoreMultimedia($);

    const geoScore = Math.round(
      authorityScore * WEIGHTS.authority +
      structureScore * WEIGHTS.structure +
      citationScore * WEIGHTS.citation +
      statisticsScore * WEIGHTS.statistics +
      readabilityScore * WEIGHTS.readability +
      multimediaScore * WEIGHTS.multimedia
    );

    const recommendations = this._generateRecommendations({
      authority: authorityScore,
      structure: structureScore,
      citation: citationScore,
      statistics: statisticsScore,
      readability: readabilityScore,
      multimedia: multimediaScore
    }, $, content);

    return {
      url,
      title: title.trim(),
      content: content.substring(0, 5000),
      geo_score: Math.min(100, Math.max(0, geoScore)),
      authority_score: authorityScore,
      structure_score: structureScore,
      citation_score: citationScore,
      statistics_score: statisticsScore,
      readability_score: readabilityScore,
      multimedia_score: multimediaScore,
      recommendations
    };
  }

  analyzeText(text, title = '') {
    const authorityScore = this._scoreAuthorityFromText(text);
    const structureScore = 50; // baseline for plain text
    const citationScore = this._scoreCitationsFromText(text);
    const statisticsScore = this._scoreStatistics(text);
    const readabilityScore = this._scoreReadability(text);

    const geoScore = Math.round(
      authorityScore * WEIGHTS.authority +
      structureScore * WEIGHTS.structure +
      citationScore * WEIGHTS.citation +
      statisticsScore * WEIGHTS.statistics +
      readabilityScore * WEIGHTS.readability +
      50 * WEIGHTS.multimedia
    );

    const recommendations = this._generateRecommendations({
      authority: authorityScore,
      structure: structureScore,
      citation: citationScore,
      statistics: statisticsScore,
      readability: readabilityScore,
      multimedia: 50
    }, null, text);

    return {
      url: '',
      title,
      content: text.substring(0, 5000),
      geo_score: Math.min(100, Math.max(0, geoScore)),
      authority_score: authorityScore,
      structure_score: structureScore,
      citation_score: citationScore,
      statistics_score: statisticsScore,
      readability_score: readabilityScore,
      multimedia_score: 50,
      recommendations
    };
  }

  _extractContent($) {
    // Remove navigation, footer, scripts, styles
    $('nav, footer, script, style, noscript, header, .sidebar, .nav, .menu, .footer, .ad, .advertisement').remove();
    return $('article, main, .content, .post, .article, #content, .entry-content, body').text() || '';
  }

  _scoreAuthority($, content) {
    let score = 20; // baseline

    // Author information
    if ($('[rel="author"], .author, .byline, [class*="author"]').length) score += 15;
    if ($('[itemprop="author"], meta[name="author"]').length) score += 10;

    // Expertise signals
    if (/dr\.|phd|professor|expert|researcher|specialist/i.test(content)) score += 10;
    if (/published|peer.?review|journal|study|research/i.test(content)) score += 10;

    // About page links, credentials
    if ($('a[href*="about"], .about, [class*="credential"]').length) score += 5;

    // Schema markup for author
    if ($('script[type="application/ld+json"]').length) score += 15;

    // E-E-A-T signals
    if (/experience|firsthand|in my practice|years of/i.test(content)) score += 10;

    // Date information
    if ($('time, [datetime], .date, .published, meta[property="article:published_time"]').length) score += 5;

    return Math.min(100, score);
  }

  _scoreAuthorityFromText(text) {
    let score = 20;
    if (/dr\.|phd|professor|expert|researcher|specialist/i.test(text)) score += 10;
    if (/published|peer.?review|journal|study|research/i.test(text)) score += 10;
    if (/experience|firsthand|in my practice|years of/i.test(text)) score += 10;
    return Math.min(100, score);
  }

  _scoreStructure($) {
    let score = 15;

    // Heading hierarchy
    const h1 = $('h1').length;
    const h2 = $('h2').length;
    const h3 = $('h3').length;
    if (h1 >= 1) score += 10;
    if (h2 >= 2) score += 10;
    if (h2 >= 1 && h3 >= 1) score += 5;

    // Lists
    const ulCount = $('ul, ol').length;
    if (ulCount >= 1) score += 10;
    if (ulCount >= 3) score += 5;

    // Tables
    if ($('table').length) score += 10;

    // Schema / structured data
    if ($('script[type="application/ld+json"]').length) score += 15;

    // Meta description
    if ($('meta[name="description"]').length) score += 5;

    // FAQ structure
    if ($('[class*="faq"], [class*="accordion"], dt').length) score += 5;

    // Definition lists or key-value pairs
    if ($('dl, dt, dd').length) score += 5;

    // Clear paragraph breaks
    const paragraphs = $('p').length;
    if (paragraphs >= 5) score += 5;

    return Math.min(100, score);
  }

  _scoreCitations($, content) {
    let score = 10;

    // External links (potential citations)
    const links = $('a[href^="http"]');
    if (links.length >= 3) score += 15;
    else if (links.length >= 1) score += 5;

    // Source attribution patterns
    const sourcePatterns = [
      /according to/i, /source:/i, /cited/i, /reference/i,
      /study found/i, /research shows/i, /data from/i,
      /reported by/i, /published in/i, /per\s/i
    ];
    const sourceCount = sourcePatterns.filter(p => p.test(content)).length;
    score += Math.min(25, sourceCount * 5);

    // Quote blocks
    if ($('blockquote, q, cite').length) score += 10;

    // Footnotes/references section
    if ($('[class*="footnote"], [class*="reference"], [id*="ref"]').length) score += 15;

    // DOI or academic references
    if (/doi\.org|10\.\d{4}\//i.test(content)) score += 15;

    // Government/institutional sources
    if (/\.gov|\.edu|\.org|who\.int|cdc\.gov|nih\.gov/i.test(content)) score += 10;

    return Math.min(100, score);
  }

  _scoreCitationsFromText(text) {
    let score = 10;
    const sourcePatterns = [
      /according to/i, /source:/i, /cited/i, /reference/i,
      /study found/i, /research shows/i, /data from/i
    ];
    const sourceCount = sourcePatterns.filter(p => p.test(text)).length;
    score += Math.min(25, sourceCount * 5);
    if (/doi\.org|10\.\d{4}\//i.test(text)) score += 15;
    if (/\.gov|\.edu|\.org/i.test(text)) score += 10;
    return Math.min(100, score);
  }

  _scoreStatistics(content) {
    let score = 10;

    // Percentages
    const percentages = (content.match(/\d+(\.\d+)?%/g) || []).length;
    score += Math.min(20, percentages * 5);

    // Numbers with context
    const numberWithContext = (content.match(/\d+[\s]*(million|billion|thousand|people|users|percent|cases|studies)/gi) || []).length;
    score += Math.min(15, numberWithContext * 3);

    // Year references
    const years = (content.match(/\b(19|20)\d{2}\b/g) || []).length;
    if (years >= 2) score += 10;

    // Data comparison language
    if (/increase|decrease|growth|decline|rose|fell|up|down.*percent/i.test(content)) score += 10;

    // Charts/data references
    if (/chart|graph|figure|table\s?\d|data shows|statistics/i.test(content)) score += 10;

    // Specific measurements
    if (/\$[\d,]+|\d+\s*(kg|lb|miles|km|hours|days|weeks|months)/i.test(content)) score += 10;

    // Ranges
    if (/\d+\s*[-–]\s*\d+/.test(content)) score += 5;

    return Math.min(100, score);
  }

  _scoreReadability(content) {
    let score = 30;

    if (!content || content.length < 50) return 20;

    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const words = content.split(/\s+/).filter(w => w.length > 0);
    const avgWordsPerSentence = words.length / Math.max(1, sentences.length);

    // Short sentences = better for AI parsing
    if (avgWordsPerSentence < 15) score += 20;
    else if (avgWordsPerSentence < 20) score += 15;
    else if (avgWordsPerSentence < 25) score += 10;

    // Paragraph length (shorter = better)
    const paragraphs = content.split(/\n\n+/).filter(p => p.trim().length > 0);
    const avgParaLength = paragraphs.reduce((sum, p) => sum + p.split(/\s+/).length, 0) / Math.max(1, paragraphs.length);
    if (avgParaLength < 50) score += 15;
    else if (avgParaLength < 100) score += 10;

    // Use of formatting (lists, bold, etc.)
    if (/[-•]\s|^\s*\d+\.\s/m.test(content)) score += 10;

    // Question-answer patterns (AI loves these)
    if (/\?/.test(content)) score += 5;

    // Definition patterns
    if (/is\s+a|means|refers?\s+to|defined\s+as/i.test(content)) score += 10;

    return Math.min(100, score);
  }

  _scoreMultimedia($) {
    let score = 15;

    // Images with alt text
    const images = $('img');
    const imagesWithAlt = $('img[alt]');
    if (images.length >= 2) score += 10;
    if (imagesWithAlt.length >= images.length * 0.5) score += 10;

    // Video
    if ($('video, iframe[src*="youtube"], iframe[src*="vimeo"]').length) score += 15;

    // Schema image objects
    if ($('[itemtype*="ImageObject"], [property="image"]').length) score += 10;

    // Charts/embedded content
    if ($('iframe[src*="chart"], iframe[src*="docs.google"]').length) score += 10;

    return Math.min(100, score);
  }

  _generateRecommendations(scores, $, content) {
    const recs = [];

    if (scores.authority < 60) {
      recs.push({
        category: 'authority',
        priority: 'high',
        title: '增强权威性信号',
        suggestions: [
          '添加作者信息（姓名、资质、专业背景）',
          '添加作者经验的 E-E-A-T 信号（"根据我的经验..."）',
          '引用同行评审研究或权威机构数据',
          '使用 Schema.org 结构化数据标记作者信息',
          '添加文章发布和更新日期'
        ]
      });
    }

    if (scores.structure < 60) {
      recs.push({
        category: 'structure',
        priority: 'high',
        title: '改善内容结构',
        suggestions: [
          '使用清晰的 H2/H3 标题层级组织内容',
          '将关键信息用列表或表格呈现',
          '添加 FAQ 部分直接回答常见问题',
          '使用 Schema.org FAQ Schema 标记',
          '确保每个部分都有明确的主题句'
        ]
      });
    }

    if (scores.citation < 50) {
      recs.push({
        category: 'citation',
        priority: 'high',
        title: '增加引用和来源',
        suggestions: [
          '为关键论断添加权威来源链接（.gov, .edu, 权威机构）',
          '使用"根据...的研究"等引用语句',
          '添加参考文献或脚注部分',
          '引用具体的研究年份和作者',
          '链接到原始数据来源'
        ]
      });
    }

    if (scores.statistics < 50) {
      recs.push({
        category: 'statistics',
        priority: 'medium',
        title: '添加量化数据',
        suggestions: [
          '用具体数字替代模糊描述（"提升了35%"而非"大幅提升"）',
          '添加统计数据、百分比、趋势数据',
          '包含年份标注以显示数据时效性',
          '使用表格对比数据',
          '引用调查或研究报告的具体结果'
        ]
      });
    }

    if (scores.readability < 50) {
      recs.push({
        category: 'readability',
        priority: 'medium',
        title: '提高可读性',
        suggestions: [
          '缩短句子（目标平均15-20词/句）',
          '使用短段落（3-5句/段）',
          '添加问答格式（"什么是...？" + 直接回答）',
          '在段首使用主题句总结要点',
          '使用粗体标注关键术语'
        ]
      });
    }

    if (scores.multimedia < 50) {
      recs.push({
        category: 'multimedia',
        priority: 'low',
        title: '丰富多媒体内容',
        suggestions: [
          '为图片添加描述性 alt 属性',
          '添加信息图或数据可视化图表',
          '嵌入相关视频内容',
          '使用 Schema.org ImageObject 标记'
        ]
      });
    }

    return recs;
  }
}

module.exports = new GEOAnalyzer();
