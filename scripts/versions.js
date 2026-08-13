'use strict';

/**
 * cackle theme · versions.js
 * 版本 / 语言数据构建：
 *   - before_generate：从 source 目录结构 (v1.0/zh-cn/xxx.md …) 汇总出
 *     site.api_versions / site.api_languages（含文档元数据：rel / other_versions /
 *     other_langs / previous / next / lang_display / url）。
 *   - before_post_render：把版本 / 语言 / 文件名注入每个文档，供模板读取
 *     (page.api_version / page.lang / page.rel)。
 *   - 同时把 theme.code_block_line_number 透传到 Hexo 高亮配置。
 */

const fs = require('fs');
const path = require('path');
const { mergeSiteLanguages } = require('./lib/site-languages');

let cachedLangs = null;

function themeSettings(ctx) {
  const base = (ctx.theme && ctx.theme.config) || {};
  const tc = (ctx.config && ctx.config.theme_config) || {};
  return Object.assign({}, base, tc);
}

function loadLanguages(ctx) {
  if (cachedLangs) return cachedLangs;
  let langs = [];
  try {
    const file = path.join(ctx.source_dir, 'languages.yaml');
    if (fs.existsSync(file)) {
      const yaml = require('js-yaml');
      const doc = yaml.load(fs.readFileSync(file, 'utf8'));
      const list = doc && Array.isArray(doc.languages) ? doc.languages : [];
      list.forEach((l, i) => {
        if (!l || !l.path) return;
        langs.push({
          lang: l.lang || l.path,
          path: String(l.path),
          display_as: l.DisplayAs || l.display_as || String(l.path),
          is_default: i === 0,
        });
      });
    }
  } catch (e) {
    if (ctx.log && ctx.log.warn) ctx.log.warn('cackle: failed to read languages.yaml: ' + e.message);
  }
  // 站点根目录 languages/ 文件夹里未注册的语言自动追加（非默认语言）
  langs = mergeSiteLanguages(ctx, langs);
  if (langs.length && !langs.some(l => l.is_default)) langs[0].is_default = true;
  cachedLangs = langs;
  return langs;
}

function versionCompare(a, b) {
  const pa = String(a).toLowerCase().match(/\d+|[a-z]+/g) || [];
  const pb = String(b).toLowerCase().match(/\d+|[a-z]+/g) || [];
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i];
    const y = pb[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (/^\d+$/.test(x) && /^\d+$/.test(y)) {
      const dx = parseInt(x, 10);
      const dy = parseInt(y, 10);
      if (dx !== dy) return dx - dy;
      if (x.length !== y.length) return x.length - y.length;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

function getPages(ctx) {
  let q;
  try { q = ctx.locals.get('pages'); } catch (e) { return []; }
  if (Array.isArray(q)) return q;
  if (q && typeof q.toArray === 'function') return q.toArray();
  return [];
}

function buildDocs(pages, ctx, version, langObj) {
  const t = themeSettings(ctx);
  const menu = [];
  (t.menu || []).forEach(m => {
    if (m && m.file) menu.push(String(m.file));
  });

  const byRel = {};
  pages.forEach(p => {
    const segs = (p.path || '').split('/');
    const rel = segs.slice(2).join('/').replace(/\.\w+$/, '');
    if (rel) byRel[rel] = p;
  });

  const rels = [];
  const seen = {};
  menu.forEach(f => {
    if (byRel[f] && !seen[f]) { seen[f] = 1; rels.push(f); }
  });
  Object.keys(byRel).forEach(f => {
    if (!seen[f]) rels.push(f);
  });

  return rels.map(rel => {
    const p = byRel[rel];
    return {
      path: p.path,
      url: (ctx.config.root || '/') + p.path,
      title: p.title || rel,
      rel,
      lang: langObj.path,
      lang_display: langObj.display_as,
      version,
      content: p.content || p._content || '',
    };
  });
}

hexo.extend.filter.register('before_generate', function () {
  const ctx = this;

  // 透传 code_block_line_number 到 Hexo 高亮配置
  const t = themeSettings(ctx);
  if (t.code_block_line_number !== undefined && ctx.config) {
    if (ctx.config.highlight) ctx.config.highlight.line_number = !!t.code_block_line_number;
    if (ctx.config.prismjs) ctx.config.prismjs.line_number = !!t.code_block_line_number;
  }

  let langs = loadLanguages(ctx);
  const langPaths = langs.map(l => l.path);
  const pages = getPages(ctx);

  // 兜底：未配置 languages.yaml 时，从页面路径二级目录推导
  if (!langs.length) {
    const seen = [];
    pages.forEach(p => {
      const segs = (p.path || '').split('/');
      if (segs.length >= 3 && seen.indexOf(segs[1]) === -1) seen.push(segs[1]);
    });
    seen.forEach((lp, i) => langs.push({ lang: lp, path: lp, display_as: lp, is_default: i === 0 }));
    langPaths.push.apply(langPaths, seen);
  }
  const defaultPath = langs.length ? langs[0].path : null;

  // 按 版本 → 语言 → 文档 分组
  const grouped = {};
  pages.forEach(p => {
    const segs = (p.path || '').split('/');
    if (segs.length < 3) return;
    const ver = segs[0];
    const lp = segs[1];
    if (langPaths.indexOf(lp) === -1) return;
    const rel = segs.slice(2).join('/').replace(/\.\w+$/, '');
    if (!rel) return;
    if (!grouped[ver]) grouped[ver] = { name: ver, sets: {} };
    if (!grouped[ver].sets[lp]) grouped[ver].sets[lp] = [];
    grouped[ver].sets[lp].push(p);
  });

  const versionNames = Object.keys(grouped).sort(versionCompare);
  const docsIndex = {};

  const versions = versionNames.map(ver => {
    const v = { name: ver, docs: [], langs: {} };
    langs.forEach(lo => {
      const arr = grouped[ver].sets[lo.path];
      if (!arr || !arr.length) return;
      const docs = buildDocs(arr, ctx, ver, lo);
      docsIndex[ver + '/' + lo.path] = docs;
      if (lo.is_default) v.docs = docs;
      else v.langs[lo.path] = docs;
    });
    return v;
  });

  // 上一页 / 下一页（同版本同语言，按侧边栏顺序）
  versions.forEach(v => {
    const sets = [];
    if (v.docs.length) sets.push(v.docs);
    Object.keys(v.langs).forEach(k => sets.push(v.langs[k]));
    sets.forEach(list => list.forEach((d, i) => {
      d.previous = list[i - 1] || null;
      d.next = list[i + 1] || null;
    }));
  });

  // 其他语言对应页 / 其他版本对应页
  versions.forEach(v => {
    const langSets = [];
    if (v.docs.length) langSets.push({ path: defaultPath, docs: v.docs });
    Object.keys(v.langs).forEach(k => langSets.push({ path: k, docs: v.langs[k] }));

    langSets.forEach(la => {
      la.docs.forEach(doc => {
        doc.other_langs = [];
        doc.other_versions = [];
        langSets.forEach(ob => {
          if (ob.path === la.path) return;
          const match = ob.docs.find(x => x.rel === doc.rel);
          if (match) doc.other_langs.push({ path: ob.path, doc: match });
        });
        versions.forEach(ov => {
          if (ov.name === v.name) return;
          const arr = docsIndex[ov.name + '/' + la.path];
          if (!arr) return;
          const match = arr.find(x => x.rel === doc.rel);
          if (match) doc.other_versions.push({ name: ov.name, doc: match });
        });
      });
    });
  });

  // 兜底：默认语言目录缺失时，用第一个可用语言填充（避免首页崩溃）
  versions.forEach(v => {
    if (!v.docs.length) {
      const fk = Object.keys(v.langs)[0];
      if (fk) v.docs = v.langs[fk];
    }
  });

  ctx.locals.set('api_versions', versions);
  ctx.locals.set('api_languages', langs);
});

hexo.extend.filter.register('before_post_render', function (data) {
  const src = data && data.source;
  if (!src) return data;
  let relSrc = src;
  const srcDir = this.source_dir;
  if (srcDir && relSrc.indexOf(srcDir) === 0) relSrc = path.relative(srcDir, relSrc);
  relSrc = relSrc.replace(/\\/g, '/');
  const parts = relSrc.split('/');
  if (parts.length < 3) return data;
  const langs = loadLanguages(this);
  if (!langs.some(l => l.path === parts[1])) return data;
  data.api_version = parts[0];
  data.layout = 'doc';
  // 语言以目录为准（自定义语言包同样适用），front-matter 中的 lang 不再要求
  data.lang = parts[1];
  const rel = parts.slice(2).join('/').replace(/\.\w+$/, '');
  if (rel) data.rel = rel;
  return data;
});
