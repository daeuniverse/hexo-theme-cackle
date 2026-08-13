'use strict';

/**
 * cackle theme · home-sections.js
 * 解析 theme.home.sections 配置 → site.api_home_sections。
 * 内置区块（hero / features / versions）原样透传，自定义区块
 * （type: custom）把 Markdown content 渲染为 content_html。
 */

function themeSettings(ctx) {
  const base = (ctx.theme && ctx.theme.config) || {};
  const tc = (ctx.config && ctx.config.theme_config) || {};
  return Object.assign({}, base, tc);
}

hexo.extend.filter.register('before_generate', async function () {
  const ctx = this;
  const t = themeSettings(ctx);
  const home = t.home || {};
  let raw = home.sections;
  if (!Array.isArray(raw) || !raw.length) raw = ['hero', 'features', 'versions'];

  const sections = [];
  for (const s of raw) {
    if (typeof s === 'string') {
      sections.push({ type: s });
      continue;
    }
    const sec = { type: (s && s.type) || 'custom', title: s && s.title };
    if (sec.type === 'custom' && s && s.content) {
      sec.content = s.content;
      try {
        sec.content_html = (await ctx.render.render({ text: s.content, engine: 'md' })) || '';
      } catch (e) {
        sec.content_html = '';
      }
    }
    sections.push(sec);
  }

  ctx.locals.set('api_home_sections', sections);
});
