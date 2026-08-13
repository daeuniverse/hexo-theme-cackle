'use strict';

/**
 * 生成客户端搜索索引（search-index.json）
 * 供主题的 search.js 使用，实现纯前端全文搜索。
 * （Hexo 7 顶层注册模式）
 */

hexo.extend.generator.register('cackle-search-index', function (locals) {
  const versions = locals.api_versions || [];
  const index = [];

  const strip = (html) =>
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  // 收集所有语言下的文档（版本 → 语言 → 文档）
  for (const v of versions) {
    const langs = v.langs || {};
    const langKeys = Object.keys(langs);
    if (!langKeys.length) langKeys.push('__default__');
    for (const lp of langKeys) {
      const docs = lp === '__default__' ? v.docs : langs[lp];
      for (const doc of docs) {
        index.push({
          title: doc.title,
          version: v.name,
          lang: doc.lang_display || doc.lang || '',
          path: doc.path,
          text: strip(doc.content),
        });
      }
    }
  }

  return {
    path: 'search-index.json',
    data: JSON.stringify(index),
  };
});
