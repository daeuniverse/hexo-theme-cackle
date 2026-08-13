'use strict';

/**
 * cackle theme · lang-redirect.js
 * hexo server 中间件：根据 Accept-Language 把 `/` 302 到最匹配语言的
 * 最新版本首篇文档。纯静态部署时由 index.ejs 的内联脚本处理。
 *
 * 匹配规则（与首页内联脚本一致）：
 *   aliases 显式映射 > 完整匹配（lang / path）> 主语言前缀匹配 > fallback 兜底。
 */

function themeSettings(ctx) {
  const base = (ctx.theme && ctx.theme.config) || {};
  const tc = (ctx.config && ctx.config.theme_config) || {};
  return Object.assign({}, base, tc);
}

// priority 1：必须在 hexo-server 自带中间件（route/static，priority ~10）之前执行
hexo.extend.filter.register('server_middleware', function (app) {
  const ctx = this;

  app.use(function langRedirect(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/' && pathname !== '/index.html') return next();

    res.setHeader('Vary', 'Accept-Language');

    const t = themeSettings(ctx);
    const neg = t.language_negotiation || {};
    if (neg.enabled === false) return next();

    const langs = (ctx.locals.get && ctx.locals.get('api_languages')) || [];
    if (!langs.length) return next();

    const aliases = {};
    if (neg.aliases && typeof neg.aliases === 'object') {
      Object.keys(neg.aliases).forEach(k => {
        const val = neg.aliases[k];
        if (val) aliases[String(k).toLowerCase()] = String(val);
      });
    }
    const fallback = neg.fallback ? String(neg.fallback) : 'en';

    const matched = matchLanguage(req.headers['accept-language'] || '', langs, aliases, fallback);
    // 默认语言不跳转（首页本身就是默认语言的首页）
    if (!matched || matched.is_default) return next();

    const versions = (ctx.locals.get && ctx.locals.get('api_versions')) || [];
    const root = ctx.config.root || '/';
    let target = null;
    for (let i = versions.length - 1; i >= 0 && !target; i--) {
      const v = versions[i];
      const docs = (v.langs && v.langs[matched.path]) || [];
      if (docs.length) target = root + docs[0].path;
    }
    if (!target) return next();

    // 未匹配到目标时回退到默认语言，不跳转
    if (!target) return next();
    res.statusCode = 302;
    res.setHeader('Location', target);
    res.end();
  });
}, 1);

function parseAccept(header) {
  if (!header) return [];
  return header.split(',').map(part => {
    const bits = part.trim().split(';');
    const tag = (bits.shift() || '').trim();
    let q = 1;
    bits.forEach(b => {
      const m = /^\s*q\s*=\s*([\d.]+)/i.exec(b);
      if (m) q = parseFloat(m[1]);
    });
    return { tag: tag.toLowerCase(), q: isNaN(q) ? 0 : q };
  }).filter(e => e.tag && e.q > 0).sort((a, b) => b.q - a.q);
}

function findPath(langs, p) {
  for (const l of langs) if (l.path === p) return l;
  return null;
}

function matchLanguage(accept, langs, aliases, fallback) {
  const candidates = parseAccept(accept);
  for (const c of candidates) {
    const tag = c.tag;
    const underscore = tag.replace(/-/g, '_');
    const main = tag.split(/[-_]/)[0];

    const aliasPath = aliases[tag] || aliases[underscore];
    if (aliasPath) {
      const m = findPath(langs, aliasPath);
      if (m) return m;
    }

    let m = langs.find(l => l.path === tag || String(l.lang).toLowerCase() === underscore);
    if (m) return m;

    m = langs.find(l => String(l.lang).toLowerCase().indexOf(main) === 0 || l.path === main);
    if (m) return m;
  }
  const fb = findPath(langs, fallback);
  return fb || langs[0] || null;
}