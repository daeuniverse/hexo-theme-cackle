/* ============================================================
   cackle theme · main.js
   主题切换 / 抽屉 / 版本菜单 / TOC / 代码复制 / Mermaid
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------- 主题切换 ---------- */
  (function () {
    var btn = $('#theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.style.colorScheme = next;
      try { localStorage.setItem('cackle-theme', next); } catch (e) { /* ignore */ }
      document.dispatchEvent(new CustomEvent('cackle:themechange', { detail: next }));
    });
  })();

  /* ---------- 移动端抽屉 ---------- */
  (function () {
    var drawer = $('#drawer');
    var scrim = $('#drawer-scrim');
    var openBtn = $('#nav-toggle');
    var closeBtn = $('#drawer-close');
    if (!drawer || !scrim) return;

    var open = function () {
      drawer.classList.add('is-open');
      scrim.hidden = false;
      document.body.style.overflow = 'hidden';
    };
    var close = function () {
      drawer.classList.remove('is-open');
      scrim.hidden = true;
      document.body.style.overflow = '';
    };

    if (openBtn) openBtn.addEventListener('click', open);
    if (closeBtn) closeBtn.addEventListener('click', close);
    scrim.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 960) close();
    });
  })();

  /* ---------- 版本切换菜单 ---------- */
  (function () {
    var switcher = $('#version-switcher');
    var chip = $('#version-chip');
    var menu = $('#version-menu');
    if (!switcher || !chip || !menu) return;

    var close = function () {
      switcher.classList.remove('is-open');
      menu.hidden = true;
      chip.setAttribute('aria-expanded', 'false');
    };

    chip.addEventListener('click', function (e) {
      e.stopPropagation();
      var isOpen = menu.hidden;
      if (isOpen) {
        switcher.classList.add('is-open');
        menu.hidden = false;
        chip.setAttribute('aria-expanded', 'true');
      } else {
        close();
      }
    });

    document.addEventListener('click', function (e) {
      if (!switcher.contains(e.target)) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
  })();

  /* ---------- 语言切换菜单 ---------- */
  (function () {
    var switcher = $('#lang-switcher');
    var chip = $('#lang-chip');
    var menu = $('#lang-menu');
    if (!switcher || !chip || !menu) return;

    var close = function () {
      switcher.classList.remove('is-open');
      menu.hidden = true;
      chip.setAttribute('aria-expanded', 'false');
    };

    chip.addEventListener('click', function (e) {
      e.stopPropagation();
      var isOpen = menu.hidden;
      if (isOpen) {
        switcher.classList.add('is-open');
        menu.hidden = false;
        chip.setAttribute('aria-expanded', 'true');
      } else {
        close();
      }
    });

    document.addEventListener('click', function (e) {
      if (!switcher.contains(e.target)) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
  })();

  /* ---------- 代码复制按钮 ---------- */
  (function () {
    $$('.article pre').forEach(function (pre) {
      // 跳过行号栏（gutter），只给代码区加复制按钮
      if (pre.closest('td.gutter')) return;
      if (pre.querySelector('.code-copy')) return;
      var btn = document.createElement('button');
      btn.className = 'code-copy';
      btn.type = 'button';
      var I18N = window.CACKLE_I18N || {};
      btn.setAttribute('aria-label', I18N.copy || '复制代码');
      btn.innerHTML =
        '<svg class="icon"><use href="#i-copy"/></svg>' +
        '<svg class="icon" style="display:none"><use href="#i-check"/></svg>';
      btn.addEventListener('click', function () {
        var text = pre.querySelector('code, pre') ? (pre.querySelector('code') || pre).innerText : pre.innerText;
        text = text.replace(/\n+$/, '');
        var done = function () {
          var copyIcon = btn.querySelector('use[href="#i-copy"]');
          var checkIcon = btn.querySelector('use[href="#i-check"]');
          if (copyIcon) copyIcon.parentElement.style.display = 'none';
          if (checkIcon) checkIcon.parentElement.style.display = 'inline';
          btn.style.color = 'var(--md-primary)';
          setTimeout(function () {
            if (copyIcon) copyIcon.parentElement.style.display = '';
            if (checkIcon) checkIcon.parentElement.style.display = 'none';
            btn.style.color = '';
          }, 1500);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () {
            fallbackCopy(text);
            done();
          });
        } else {
          fallbackCopy(text);
          done();
        }
      });
      pre.appendChild(btn);
    });

    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
    }
  })();

  /* ---------- Mermaid 渲染 ---------- */
  (function () {
    // hexo-renderer-marked 会把 mermaid 代码块渲染成行号表格：
    // <figure class="highlight plaintext" data-language="mermaid"><table>…<td class="code"><pre><span class="line">…</span>…
    function mermaidSource(fig) {
      var lines = fig.querySelectorAll('td.code .line');
      if (!lines.length) return null;
      var src = '';
      lines.forEach(function (l) { src += l.textContent + '\n'; });
      return src.trim();
    }
    var figures = $$('figure.highlight[data-language="mermaid"]');
    if (!figures.length) return;

    var cfg = window.CACKLE_CFG || {};
    var recorded = [];
    figures.forEach(function (fig) {
      var source = mermaidSource(fig);
      if (!source) return;
      var holder = document.createElement('div');
      holder.className = 'mermaid';
      fig.parentElement.insertBefore(holder, fig);
      fig.style.display = 'none';
      recorded.push({ fig: fig, holder: holder, source: source });
    });
    if (!recorded.length) return;

    var themeName = function () {
      return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'default';
    };

    var renderAll = function () {
      if (!window.mermaid) return;
      mermaid.initialize({
        startOnLoad: false,
        theme: themeName(),
        themeVariables: { fontFamily: 'inherit' }
      });
      recorded.forEach(function (r, i) {
        mermaid.render('mermaid-' + i, r.source).then(function (res) {
          r.holder.innerHTML = res.svg;
        }).catch(function () {
          r.holder.remove();
          r.fig.style.display = '';
        });
      });
    };

    var script = document.createElement('script');
    script.src = cfg.mermaid_cdn || 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
    script.onload = renderAll;
    script.onerror = function () {
      recorded.forEach(function (r) { r.holder.remove(); r.fig.style.display = ''; });
    };
    document.head.appendChild(script);

    // 主题切换时按新配色重绘
    document.addEventListener('cackle:themechange', renderAll);
  })();

  /* ---------- 页内目录 TOC ---------- */
  (function () {
    var nav = $('#toc-nav');
    var toc = $('#toc');
    if (!nav || !toc) return;

    // 最大层级由 theme.toc_max_depth 控制（缺省 3 → h2/h3）
    var maxDepth = parseInt((window.CACKLE_CFG || {}).toc_max_depth, 10) || 3;

    var heads = $$('.article__content h2, .article__content h3, .article__content h4').filter(function (h) {
      var d = parseInt(h.tagName.charAt(1), 10);
      return d <= maxDepth && h.id;
    });
    if (!heads.length) {
      toc.hidden = true;
      return;
    }

    heads.forEach(function (h) {
      var a = document.createElement('a');
      a.href = '#' + h.id;
      a.className = 'toc__link' + (h.tagName === 'H3' ? ' toc__link--h3' : '') + (h.tagName === 'H4' ? ' toc__link--h4' : '');
      a.textContent = h.textContent.replace(/\s*¶\s*$/, '');
      nav.appendChild(a);
    });

    // 滚动高亮
    var links = $$('.toc__link', nav);
    var map = {};
    heads.forEach(function (h, i) { map[h.id] = i; });
    var activeIdx = -1;

    var setActive = function (idx) {
      if (idx === activeIdx) return;
      activeIdx = idx;
      links.forEach(function (l, i) {
        l.classList.toggle('is-active', i === idx);
      });
      var cur = links[idx];
      if (cur && cur.scrollIntoView) {
        cur.scrollIntoView({ block: 'nearest' });
      }
    };

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) setActive(map[entry.target.id]);
        });
      }, { rootMargin: '-80px 0px -70% 0px' });
      heads.forEach(function (h) { observer.observe(h); });
    } else {
      var onScroll = function () {
        var pos = window.scrollY + 100;
        var idx = heads.length - 1;
        for (var i = 0; i < heads.length; i++) {
          if (heads[i].offsetTop <= pos) idx = i;
        }
        setActive(idx);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  })();
})();
