/* ============================================================
   cackle theme · search.js
   纯前端全文搜索（数据源：search-index.json）
   ============================================================ */
(function () {
  'use strict';

  var cfg = window.CACKLE_CFG || {};
  var root = (cfg.root || '/').replace(/\/+$/, '') + '/';
  var INDEX_URL = root + 'search-index.json';
  var index = null;
  var indexPromise = null;

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------- 搜索层开关 ---------- */
  var layer = $('#search-layer');
  var topInput = $('#search-input');
  var layerInput = $('#search-layer-input');
  var results = $('#search-results');
  var empty = $('#search-empty');
  if (!layer || !layerInput) return;

  var lastFocus = null;

  var open = function () {
    lastFocus = document.activeElement;
    layer.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { layerInput.focus(); }, 80);
    render('');
  };
  var close = function () {
    layer.hidden = true;
    document.body.style.overflow = '';
    layerInput.value = '';
    results.innerHTML = '';
    if (empty) empty.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };

  if (topInput) {
    topInput.addEventListener('focus', open);
    topInput.addEventListener('click', open);
  }
  // 移动端搜索入口（桌面端 #search-input 在 ≤960px 被隐藏）
  var searchOpenBtn = $('#search-open-btn');
  if (searchOpenBtn) {
    searchOpenBtn.addEventListener('click', function (e) {
      e.preventDefault();
      open();
    });
  }
  $('#search-close').addEventListener('click', close);
  $('#search-scrim').addEventListener('click', close);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !layer.hidden) close();
  });

  // 焦点陷阱：Tab 在层内循环，避免焦点逃离对话框
  layer.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var els = Array.prototype.filter.call(layer.querySelectorAll('a[href], button, input, [tabindex]:not([tabindex="-1"])'), function (el) {
      return !el.disabled && el.offsetParent !== null;
    });
    if (!els.length) return;
    var first = els[0];
    var last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- 加载索引 ---------- */
  function loadIndex() {
    if (indexPromise) return indexPromise;
    indexPromise = fetch(INDEX_URL)
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (data) { index = data || []; })
      .catch(function () { index = []; });
    return indexPromise;
  }

  /* ---------- 检索 ---------- */
  function tokenize(q) {
    return q
      .toLowerCase()
      .replace(/[`"'“”‘’，。；：！？、（）\[\]{}<>\/\\|·—…\s]+/g, ' ')
      .split(' ')
      .filter(Boolean);
  }

  function search(q) {
    if (!q) return [];
    var tokens = tokenize(q);
    if (!tokens.length) return [];

    var scored = [];
    index.forEach(function (doc) {
      var title = (doc.title || '').toLowerCase();
      var text = (doc.text || '').toLowerCase();
      var score = 0;
      var matched = 0;

      tokens.forEach(function (t) {
        if (title.indexOf(t) !== -1) { score += 10; matched++; }
        else if (text.indexOf(t) !== -1) { score += 1; matched++; }
      });

      if (matched === tokens.length) {
        scored.push({ doc: doc, score: score });
      }
    });

    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 12).map(function (s) { return s.doc; });
  }

  /* ---------- 摘要（关键词上下文） ---------- */
  function snippet(text, tokens, len) {
    len = len || 90;
    var lower = text.toLowerCase();
    var pos = -1;
    tokens.forEach(function (t) {
      var p = lower.indexOf(t);
      if (p !== -1 && (pos === -1 || p < pos)) pos = p;
    });
    var start = pos > 60 ? pos - 40 : 0;
    var raw = text.substr(start, len);
    var out = (start > 0 ? '…' : '') + raw;
    tokens.forEach(function (t) {
      var re = new RegExp('(' + escapeReg(t) + ')', 'ig');
      out = out.replace(re, '<mark>$1</mark>');
    });
    return out;
  }

  function escapeReg(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /* ---------- 渲染结果 ---------- */
  var activeIdx = -1;

  function render(q) {
    var docs = search(q);
    results.innerHTML = '';
    if (empty) empty.hidden = true;
    activeIdx = -1;

    if (!q) return;

    if (!docs.length) {
      if (empty) empty.hidden = false;
      return;
    }

    var tokens = tokenize(q);
    docs.forEach(function (doc, i) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.className = 'search-result';
      a.href = doc.path;
      a.setAttribute('role', 'option');

      var body = document.createElement('div');
      body.className = 'search-result__body';

      var title = document.createElement('div');
      title.className = 'search-result__title';
      title.textContent = doc.title;

      var meta = document.createElement('div');
      meta.className = 'search-result__meta';

      var ver = document.createElement('span');
      ver.className = 'search-result__version';
      ver.textContent = doc.version;

      var langTag = document.createElement('span');
      langTag.className = 'search-result__lang';
      langTag.textContent = doc.lang || '';

      var snip = document.createElement('div');
      snip.className = 'search-result__snippet';
      snip.innerHTML = snippet(doc.text || '', tokens);

      meta.appendChild(ver);
      if (doc.lang) meta.appendChild(langTag);
      body.appendChild(title);
      body.appendChild(meta);
      body.appendChild(snip);
      a.appendChild(body);
      li.appendChild(a);
      results.appendChild(li);

      if (i === 0) setActive(0);
    });
  }

  function setActive(i) {
    var items = $$('.search-result', results);
    if (i < 0) i = 0;
    if (i >= items.length) i = items.length - 1;
    activeIdx = i;
    items.forEach(function (el, j) {
      el.style.background = j === i ? 'var(--md-secondary-container)' : '';
      el.style.color = j === i ? 'var(--md-on-secondary-container)' : '';
      if (j === i) el.scrollIntoView({ block: 'nearest' });
    });
  }

  /* ---------- 事件 ---------- */
  var timer = null;
  layerInput.addEventListener('input', function () {
    var q = layerInput.value.trim();
    clearTimeout(timer);
    timer = setTimeout(function () { render(q); }, 150);
  });

  layerInput.addEventListener('keydown', function (e) {
    var items = $$('.search-result', results);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(activeIdx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(activeIdx - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[activeIdx]) items[activeIdx].click();
    }
  });

  results.addEventListener('click', function (e) {
    var a = e.target.closest('.search-result');
    if (a) close();
  });

  loadIndex();
})();
