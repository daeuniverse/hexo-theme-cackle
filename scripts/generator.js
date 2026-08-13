'use strict';

/**
 * 生成客户端搜索索引（search-index.json）
 * 供主题的 search.js 使用，实现纯前端全文搜索。
 * （Hexo 6+ 顶层注册模式）
 */

hexo.extend.generator.register('cackle-search-index', function (locals) {
  const versions = locals.api_versions || [];
  const index = [];

  const strip = (html) =>
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      // 文档内容可能是 HTML 或原始 Markdown，两者都清理
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^>\s?/gm, '')
      .replace(/^[-*+]\s+/gm, '')
      .replace(/^\d+\.\s+/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/([^*])\*([^*]+)\*/g, '$1$2')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const pushDoc = (doc) => {
    index.push({
      title: doc.title,
      version: doc.version || (doc.path || '').split('/')[0],
      lang: doc.lang_display || doc.lang || '',
      path: doc.url || doc.path,
      text: strip(doc.content),
    });
  };

  // 默认语言（v.docs）+ 非默认语言（v.langs）
  for (const v of versions) {
    (v.docs || []).forEach(pushDoc);
    Object.keys(v.langs || {}).forEach(lp => (v.langs[lp] || []).forEach(pushDoc));
  }

  // 去重（同一文档只索引一次）
  const seen = {};
  const unique = index.filter(doc => {
    if (seen[doc.path]) return false;
    seen[doc.path] = 1;
    return true;
  });

  return {
    path: 'search-index.json',
    data: JSON.stringify(unique),
  };
});
