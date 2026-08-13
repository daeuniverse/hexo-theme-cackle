'use strict';

/**
 * cackle theme · lib/site-languages.js
 * 站点级自定义语言支持：
 *   用户把语言包放到 Hexo 站点根目录的 languages/ 文件夹（<site>/languages/），
 *   即可添加主题未内置的语言（如 zh-tw），或覆盖内置语言的文案。
 *
 *   文件格式（*.yml / *.yaml / *.json）：
 *     - 文件名即语言标识（URL 前缀 / 文档目录名），如 zh-tw.yml → path: zh-tw
 *     - 可选保留键 cackle_lang 提供更完整的元数据（参与语言协商 / 切换器显示）：
 *         cackle_lang:
 *           lang: zh_TW            # BCP-47 / locale 码（协商用）
 *           path: zh-tw            # URL 前缀（缺省取文件名）
 *           display_as: 繁體中文    # 切换器显示名（缺省取 path）
 *     - 其余内容为该语言的 UI 文案
 *     - 同名文件以用户提供的为准：站点包整体替换主题内置包（不逐键合并），
 *       因此覆盖内置语言（如 en.yml）时请给出完整文案
 *
 * 供 scripts/languages.js（注入 theme.i18n）与 scripts/versions.js（注册语言）使用。
 */

const fs = require('fs');
const path = require('path');

const LANG_DIR = 'languages';
const EXTENSIONS = ['.yml', '.yaml', '.json'];
const META_KEY = 'cackle_lang';

// js-yaml 是 hexo 的依赖，位于站点 node_modules；
// 主题可能以符号链接引入，本模块的真实路径解析不到站点依赖，
// 因此从 ctx.base_dir 显式解析后按绝对路径加载。
let yaml = null;
function getYaml(ctx) {
  if (yaml) return yaml;
  const resolved = require.resolve('js-yaml', { paths: [ctx.base_dir] });
  yaml = require(resolved);
  return yaml;
}

function siteLanguageDir(ctx) {
  return path.join(ctx.base_dir, LANG_DIR);
}

/**
 * 扫描 <site>/languages/，解析每个文件。
 * 返回 [{ name, path, lang, display_as, data }]，data 为去掉元数据后的文案对象。
 */
function siteLanguagePacks(ctx) {
  const dir = siteLanguageDir(ctx);
  let files = [];
  try {
    files = fs.readdirSync(dir);
  } catch (e) {
    return [];
  }
  const packs = [];
  files.filter(f => EXTENSIONS.indexOf(path.extname(f).toLowerCase()) !== -1)
    .sort()
    .forEach(f => {
      const name = f.substring(0, f.length - path.extname(f).length);
      let data;
      try {
        data = getYaml(ctx).load(fs.readFileSync(path.join(dir, f), 'utf8'));
      } catch (e) {
        if (ctx.log && ctx.log.warn) ctx.log.warn(`cackle: failed to parse ${LANG_DIR}/${f}: ${e.message}`);
        return;
      }
      if (!data || typeof data !== 'object') return;
      const meta = (data[META_KEY] && typeof data[META_KEY] === 'object') ? data[META_KEY] : {};
      const translations = Object.assign({}, data);
      delete translations[META_KEY];
      const p = String(meta.path || name).replace(/^\/+|\/+$/g, '');
      packs.push({
        name,
        path: p,
        lang: String(meta.lang || meta.path || name),
        display_as: String(meta.display_as || meta.DisplayAs || meta.path || name),
        data: translations,
      });
    });
  return packs;
}

/**
 * 把站点语言包按文件名注入 theme.i18n。
 * 规则：文件名相同即为覆盖 —— 站点包整体替换主题内置包（不逐键合并），
 * 用户自定义的语言配置优先于项目提供的语言配置；不同名（新增语言）则直接注册。
 * 与 hexo-i18n 的 flattenObject 一致的拍平方式（点号拼接）。
 */
function flatten(data, obj, parent) {
  obj = obj || {};
  parent = parent || '';
  Object.keys(data || {}).forEach(key => {
    const val = data[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      flatten(val, obj, parent + key + '.');
    } else {
      obj[parent + key] = val;
    }
  });
  return obj;
}

function applySitePacks(ctx, packs) {
  const i18n = ctx.theme && ctx.theme.i18n;
  if (!i18n || !packs || !packs.length) return;
  packs.forEach(p => {
    try {
      i18n.set(p.name, flatten(p.data));
    } catch (e) {
      if (ctx.log && ctx.log.warn) ctx.log.warn(`cackle: failed to apply languages/${p.name}: ${e.message}`);
    }
  });
}

/**
 * 把站点 languages/ 中尚未注册的语言追加到语言注册表。
 * registry 为已有的注册表（来自 source/languages.yaml 等），
 * 已存在（path 或 lang 命中）的语言不会重复加入；新语言均为非默认语言。
 * 返回新的数组（不修改入参）。
 */
function mergeSiteLanguages(ctx, registry) {
  const out = (registry || []).slice();
  const packs = siteLanguagePacks(ctx);
  packs.forEach(p => {
    const dup = out.some(l =>
      l.path === p.path ||
      String(l.lang || '').toLowerCase() === String(p.lang).toLowerCase()
    );
    if (dup) return;
    out.push({ lang: p.lang, path: p.path, display_as: p.display_as, is_default: false });
  });
  return out;
}

module.exports = { siteLanguagePacks, applySitePacks, mergeSiteLanguages, flatten };
