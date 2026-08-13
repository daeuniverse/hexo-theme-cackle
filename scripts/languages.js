'use strict';

/**
 * cackle theme · languages.js
 * 站点级自定义语言包注入：
 *   读取 Hexo 站点根目录 languages/ 文件夹（<site>/languages/*.yml 等），
 *   在 before_generate 时合并进 theme.i18n —— 覆盖同名内置语言包，
 *   注册主题未内置的自定义语言（如 zh-tw）。
 *
 *   语言注册（进入切换器 / 语言协商 / 文档分组）由 versions.js 完成，
 *   本脚本只负责把文案交给模板的 __() 翻译函数。
 *   详见 scripts/lib/site-languages.js。
 */

const { siteLanguagePacks, applySitePacks } = require('./lib/site-languages');

hexo.extend.filter.register('before_generate', function () {
  applySitePacks(this, siteLanguagePacks(this));
});