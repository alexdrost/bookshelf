/* Draft pages (DRAFTS=1 builds only): Reading paths, The shelf, Pick my next read, Topics,
   Up next overhaul. One file, each block runs only when its page's elements are present. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var data = function (id) { var el = document.getElementById(id); return el ? JSON.parse(el.textContent) : null; };
  var cover = function (id, has, t, w, h) {
    return has ? '<img src="/covers/' + id + '.jpg" width="' + w + '" height="' + h + '" alt="" loading="lazy">'
      : '<span class="hm-ph"><b>' + esc(t) + '</b></span>';
  };
  var lum = function (hex) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  };
  var hash = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

  /* ---------------------------------------------------------------- Reading paths */
  var trails = $$('.pt-trail');
  if (trails.length) {
    if (calm || !('IntersectionObserver' in window)) trails.forEach(function (t) { t.classList.add('in'); });
    else {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
      }, { threshold: 0.2 });
      trails.forEach(function (t) { io.observe(t); });
    }
  }

  /* ---------------------------------------------------------------- The shelf */
  var spineRows = data('spineRows');
  if (spineRows) {
    var wall = $('#spWall'), pop = $('#spPop'), find = $('#spFind');
    var books = spineRows.map(function (r) {
      var col = r[6], L = lum(col);
      var n = parseInt(col.slice(1), 16), R = (n >> 16 & 255) / 255, G = (n >> 8 & 255) / 255, B = (n & 255) / 255;
      var mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn, h = 0;
      if (d) { h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; h = (h * 60 + 360) % 360; }
      return { t: r[0], a: r[1], href: r[2], id: r[3], has: r[4], p: r[5], col: col, fg: L > 0.55 ? '#1d1a16' : '#fbf8f2',
        th: r[7], thc: r[8], y: r[9], d: r[10], st: r[11], hue: h, sat: mx ? d / mx : 0, L: L,
        w: r[5] ? Math.max(13, Math.min(46, 9 + r[5] / 16)) : 22, hh: 134 + hash(r[3]) % 44 };
    });
    var mode = 'year';
    var groupsFor = function () {
      var g = [], by = {};
      var add = function (k, label, b, c) { if (!by[k]) { by[k] = { label: label, c: c, list: [] }; g.push(by[k]); } by[k].list.push(b); };
      if (mode === 'year') {
        books.slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; })
          .forEach(function (b) { add(b.y || 0, b.y ? String(b.y) : 'Undated', b); });
        g.sort(function (a, b) { return (b.label === 'Undated' ? -1 : +b.label) - (a.label === 'Undated' ? -1 : +a.label); });
      } else if (mode === 'theme') {
        books.forEach(function (b) { add(b.th, b.th, b, b.thc); });
        g.sort(function (a, b) { return b.list.length - a.list.length; });
      } else if (mode === 'colour') {
        var greys = books.filter(function (b) { return b.sat < 0.18 || b.L < 0.08; });
        var hues = books.filter(function (b) { return !(b.sat < 0.18 || b.L < 0.08); }).sort(function (a, b) { return a.hue - b.hue; });
        hues.forEach(function (b) { add('c', 'The rainbow', b); });
        greys.sort(function (a, b) { return b.L - a.L; }).forEach(function (b) { add('g', 'Black, white and grey', b); });
      } else {
        books.slice().sort(function (a, b) { return (a.p || 9999) - (b.p || 9999); }).forEach(function (b) { add('l', 'Shortest to longest', b); });
      }
      return g;
    };
    var draw = function () {
      var i = 0;
      wall.innerHTML = groupsFor().map(function (g) {
        return '<section class="sp-shelf"><h2' + (g.c ? ' style="--c:' + g.c + '"' : '') + '>' + esc(g.label) + ' <span>' + g.list.length + ' books</span></h2><div class="sp-row">' +
          g.list.map(function (b) {
            return '<a class="sp' + (b.st ? ' st' : '') + '" href="' + b.href + '" data-k="' + books.indexOf(b) + '" style="--w:' + b.w.toFixed(1) + 'px;--h:' + b.hh + 'px;--bg:' + b.col + ';--fg:' + b.fg + ';--d:' + Math.min(i++ * 4, 900) + 'ms"><span>' + esc(b.t) + '</span></a>';
          }).join('') + '</div></section>';
      }).join('');
      if (!calm) { wall.classList.remove('go'); void wall.offsetWidth; wall.classList.add('go'); }
      applyFind();
    };
    var show = function (a) {
      var b = books[+a.dataset.k], r = a.getBoundingClientRect();
      pop.innerHTML = '<span class="sp-pc">' + cover(b.id, b.has, b.t, 90, 135) + '</span><span class="sp-pb"><b>' + esc(b.t) + '</b><small>' + esc(b.a) + '</small>' +
        '<em>' + (b.d ? 'Read ' + b.d.slice(0, 7).replace('/', '-') : 'Undated') + (b.p ? ' &middot; ' + b.p + ' pages' : '') + '</em>' + (b.st ? '<i>Standout</i>' : '') + '</span>';
      pop.hidden = false;
      var pw = pop.offsetWidth, ph = pop.offsetHeight;
      var x = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2));
      var y = r.top - ph - 12; if (y < 8) y = r.bottom + 12;
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
    };
    wall.addEventListener('mouseover', function (e) { var a = e.target.closest('.sp'); if (a) show(a); });
    wall.addEventListener('focusin', function (e) { var a = e.target.closest('.sp'); if (a) show(a); });
    wall.addEventListener('mouseleave', function () { pop.hidden = true; });
    window.addEventListener('scroll', function () { pop.hidden = true; }, { passive: true });
    var applyFind = function () {
      var q = (find.value || '').trim().toLowerCase(), first = null;
      wall.classList.toggle('finding', !!q);
      $$('.sp', wall).forEach(function (a) {
        var b = books[+a.dataset.k], hit = q && (b.t + ' ' + b.a).toLowerCase().indexOf(q) > -1;
        a.classList.toggle('hit', !!hit); if (hit && !first) first = a;
      });
      return first;
    };
    var ft;
    find.addEventListener('input', function () {
      clearTimeout(ft); ft = setTimeout(function () { var f = applyFind(); if (f) f.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }, 200);
    });
    $$('#spSort button').forEach(function (bt) {
      bt.addEventListener('click', function () {
        $$('#spSort button').forEach(function (x) { x.classList.toggle('on', x === bt); });
        mode = bt.dataset.v; pop.hidden = true; draw();
      });
    });
    draw();
  }

  /* ---------------------------------------------------------------- Pick my next read */
  var pickRows = data('pickRows');
  if (pickRows) {
    var pool = pickRows.map(function (r) { return { t: r[0], a: r[1], href: r[2], id: r[3], has: r[4], p: r[5], yp: r[6], th: r[7], st: r[8], c: r[9], tz: r[10] }; });
    var ans = { theme: '', len: '', age: '' }, shown = {};
    $$('.pk-opts').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var bt = e.target.closest('button'); if (!bt) return;
        $$('button', g).forEach(function (x) { x.classList.toggle('on', x === bt); });
        ans[g.dataset.k] = bt.dataset.v; shown = {};
      });
    });
    var fits = function (b, loose) {
      if (ans.theme && b.th.indexOf(ans.theme) < 0) return false;
      if (loose < 2 && ans.len) {
        if (!b.p) return false;
        if (ans.len === 'short' && b.p >= 250) return false;
        if (ans.len === 'mid' && (b.p < 250 || b.p > 400)) return false;
        if (ans.len === 'long' && b.p <= 400) return false;
      }
      if (loose < 1 && ans.age) {
        if (!b.yp) return false;
        if (ans.age === 'new' && b.yp < 2020) return false;
        if (ans.age === 'mid' && (b.yp < 2000 || b.yp > 2019)) return false;
        if (ans.age === 'old' && b.yp >= 2000) return false;
      }
      return true;
    };
    var choose = function () {
      var loose = 0, list;
      for (; loose < 3; loose++) {
        list = pool.filter(function (b) { return !shown[b.id] && fits(b, loose); });
        if (list.length >= 3) break;
      }
      if (list.length < 3) { shown = {}; list = pool.filter(function (b) { return fits(b, 2); }); }
      list = list.map(function (b) { return { b: b, s: b.st * 3 + b.c / 5 + Math.random() * 4 }; })
        .sort(function (x, y) { return y.s - x.s; }).slice(0, 3).map(function (x) { return x.b; });
      list.forEach(function (b) { shown[b.id] = 1; });
      return { list: list, loose: loose };
    };
    var why = function (b) {
      var w = [];
      if (b.st) w.push('A standout');
      if (b.c) w.push('Linked to ' + b.c + ' other books');
      if (b.th[0]) w.push(b.th[0]);
      if (b.p) w.push(b.p + ' pages');
      if (b.yp) w.push('Published ' + b.yp);
      return w.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
    };
    var out = $('#pkOut'), strip = $('#pkStrip'), res = $('#pkResult');
    var spin = function () {
      var r = choose(), top = r.list[0];
      out.hidden = false; res.classList.remove('in');
      var fill = []; for (var i = 0; i < 26; i++) fill.push(pool[Math.floor(Math.random() * pool.length)]);
      fill.push(top); fill.push(pool[Math.floor(Math.random() * pool.length)]); fill.push(pool[Math.floor(Math.random() * pool.length)]);
      strip.style.transition = 'none'; strip.style.transform = 'translateX(0)';
      strip.innerHTML = fill.map(function (b, k) { return '<span class="pk-c' + (k === 26 ? ' win' : '') + '">' + cover(b.id, b.has, b.t, 110, 165) + '</span>'; }).join('');
      var reel = $('#pkReel'), cw = 110 + 14, target = 26 * cw - (reel.clientWidth / 2 - 55);
      var finish = function () {
        reel.classList.add('done');
        res.innerHTML = '<p class="pk-lead">' + (r.loose ? 'Nothing matched all three, so I loosened the ' + (r.loose > 1 ? 'length and age' : 'age') + ' a little.' : 'Your pick') + '</p>' +
          '<a class="pk-win" href="' + top.href + '"><span class="pk-wc">' + cover(top.id, top.has, top.t, 170, 255) + '</span><span class="pk-wb"><b>' + esc(top.t) + '</b><small>' + esc(top.a) + '</small>' +
          (top.tz ? '<em>' + esc(top.tz) + '</em>' : '') + '<span class="pk-why">' + why(top) + '</span><span class="pk-open">Open the book &rarr;</span></span></a>' +
          (r.list.length > 1 ? '<p class="pk-lead sm">Or one of these</p><div class="pk-runs">' + r.list.slice(1).map(function (b) {
            return '<a class="pk-run" href="' + b.href + '"><span class="pk-rc">' + cover(b.id, b.has, b.t, 70, 105) + '</span><span><b>' + esc(b.t) + '</b><small>' + esc(b.a) + '</small><span class="pk-why">' + why(b) + '</span></span></a>';
          }).join('') + '</div>' : '');
        res.classList.add('in');
      };
      $('#pkReel').classList.remove('done');
      if (calm) { strip.style.transform = 'translateX(' + (-target) + 'px)'; finish(); return; }
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          strip.style.transition = 'transform 2.2s cubic-bezier(.12,.75,.2,1)';
          strip.style.transform = 'translateX(' + (-target) + 'px)';
        });
      });
      setTimeout(finish, 2250);
    };
    $('#pkGo').addEventListener('click', function () { $('#pkQ').classList.add('asked'); spin(); out.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); });
    $('#pkAgain').addEventListener('click', spin);
    $('#pkReset').addEventListener('click', function () { $('#pkQ').classList.remove('asked'); out.hidden = true; shown = {}; $('#pkQ').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); });
  }

  /* ---------------------------------------------------------------- Topics */
  var topics = data('topicRows');
  if (topics) {
    var map = $('#tpMap'), panel = $('#tpPanel'), tfind = $('#tpFind'), byT = {};
    topics.forEach(function (t) { byT[t.t] = t; });
    var lay = function () {
      var W = map.clientWidth, phone = W < 640;
      map.classList.toggle('pills', phone);
      if (phone) {
        map.style.height = '';
        map.innerHTML = topics.map(function (t, i) {
          return '<button type="button" class="tp-b" data-t="' + esc(t.t) + '" style="--c:' + t.c + ';--fs:' + (0.74 + Math.min(t.n, 29) / 29 * 0.5).toFixed(2) + 'rem;--d:' + i * 8 + 'ms">' + esc(t.t) + ' <small>' + t.n + '</small></button>';
        }).join('');
        return;
      }
      var placed = [], k = W / 1100;
      topics.forEach(function (t) {
        var r = (30 + Math.sqrt(t.n) * 10.5) * Math.max(0.8, Math.min(1, k)), a = 0, x = 0, y = 0;
        for (var s = 0; s < 20000; s++) {
          var rad = 3 * a;
          x = Math.cos(a) * rad * 1.75; y = Math.sin(a) * rad;
          var ok = true;
          for (var j = 0; j < placed.length; j++) { var p = placed[j], dx = p.x - x, dy = p.y - y; if (dx * dx + dy * dy < (p.r + r + 5) * (p.r + r + 5)) { ok = false; break; } }
          if (ok) break;
          a += 0.07;
        }
        placed.push({ x: x, y: y, r: r, t: t });
      });
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      placed.forEach(function (p) { minX = Math.min(minX, p.x - p.r); maxX = Math.max(maxX, p.x + p.r); minY = Math.min(minY, p.y - p.r); maxY = Math.max(maxY, p.y + p.r); });
      var sc = Math.min(1, (W - 8) / (maxX - minX)), offX = (W - (maxX - minX) * sc) / 2;
      map.style.height = Math.ceil((maxY - minY) * sc + 8) + 'px';
      map.innerHTML = placed.map(function (p, i) {
        var longest = Math.max.apply(null, p.t.t.split(/\s+/).map(function (w) { return w.length; }));
        var d = 2 * p.r * sc, fs = Math.max(8.5, Math.min(17, d / 6.4, (d * 0.8) / (longest * 0.6)));
        return '<button type="button" class="tp-b" data-t="' + esc(p.t.t) + '" style="--c:' + p.t.c + ';width:' + d.toFixed(1) + 'px;height:' + d.toFixed(1) + 'px;left:' + (offX + (p.x - p.r - minX) * sc).toFixed(1) + 'px;top:' + (4 + (p.y - p.r - minY) * sc).toFixed(1) + 'px;font-size:' + fs.toFixed(1) + 'px;--d:' + Math.min(i * 10, 1000) + 'ms"><span>' + esc(p.t.t) + '<small>' + p.t.n + '</small></span></button>';
      }).join('');
    };
    var pick = function (name, auto) {
      var t = byT[name]; if (!t) return;
      $$('.tp-b', map).forEach(function (b) {
        var n = b.dataset.t;
        b.classList.toggle('on', n === name); b.classList.toggle('rel', t.rel.indexOf(n) > -1);
      });
      map.classList.toggle('picked', !auto);
      var shownB = t.b.slice(0, 12);
      panel.innerHTML = '<span class="tp-k" style="--c:' + t.c + '"><i></i>' + (t.th ? 'Leans ' + esc(t.th) : '') + '</span><h2>' + esc(t.t) + '</h2><p class="tp-n">' + t.n + ' book' + (t.n === 1 ? '' : 's') + '</p>' +
        '<div class="tp-covers">' + shownB.map(function (b) { return '<a href="' + b[2] + '" title="' + esc(b[0] + ', ' + b[1]) + '">' + cover(b[3], b[4], b[0], 72, 108) + '</a>'; }).join('') + '</div>' +
        (t.b.length > 12 ? '<p class="tp-more">and ' + (t.b.length - 12) + ' more</p>' : '') +
        (t.rel.length ? '<p class="tp-rl">Travels with</p><div class="tp-rels">' + t.rel.map(function (r) { return '<button type="button" data-t="' + esc(r) + '">' + esc(r) + '</button>'; }).join('') + '</div>' : '');
      panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in');
      if (map.classList.contains('pills')) panel.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
    };
    map.addEventListener('click', function (e) { var b = e.target.closest('.tp-b'); if (b) pick(b.dataset.t); });
    panel.addEventListener('click', function (e) { var b = e.target.closest('.tp-rels button'); if (b) pick(b.dataset.t); });
    tfind.addEventListener('input', function () {
      var q = tfind.value.trim().toLowerCase();
      map.classList.toggle('finding', !!q);
      $$('.tp-b', map).forEach(function (b) { b.classList.toggle('hit', !!q && b.dataset.t.toLowerCase().indexOf(q) > -1); });
    });
    var lw = 0, rt;
    var relay = function () { if (map.clientWidth === lw) return; lw = map.clientWidth; var on = $('.tp-b.on', map); lay(); if (on) pick(on.dataset.t, !map.classList.contains('picked')); };
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(relay, 150); });
    relay();
    if (!calm) map.classList.add('go');
    pick(topics[0].t, true);
  }

  /* ---------------------------------------------------------------- Recommendations overhaul */
  var rcList = $('#rcList');
  if (rcList) {
    var rcCards = $$('.rx-card', rcList), flat = $('#rcFlat'), st = { t: '', l: '', view: 'year', sort: '' };
    rcCards.forEach(function (c) { c._home = c.parentNode; });
    var rcKey = {
      links: function (a, b) { return +b.dataset.l - +a.dataset.l; },
      short: function (a, b) { return (+a.dataset.p || 1e9) - (+b.dataset.p || 1e9); },
      title: function (a, b) { return a.dataset.s < b.dataset.s ? -1 : 1; },
      '': function (a, b) { return a.dataset.d < b.dataset.d ? 1 : -1; }
    };
    var rcRun = function (anim) {
      var shown = 0;
      var list = rcCards.slice().sort(rcKey[st.sort]);
      list.forEach(function (c, i) {
        var p = +c.dataset.p;
        var ok = (!st.t || c.dataset.th.indexOf(st.t + '|') > -1) &&
          (!st.l || (st.l === 'short' ? p && p < 300 : st.l === 'mid' ? p >= 300 && p <= 450 : p > 450));
        c.hidden = !ok; if (ok) shown++;
        (st.view === 'all' ? flat : c._home).appendChild(c);
        if (anim && ok && !calm) { c.classList.remove('rin'); void c.offsetWidth; c.style.setProperty('--d', Math.min(i * 35, 500) + 'ms'); c.classList.add('rin'); }
      });
      flat.hidden = st.view !== 'all';
      $$('.rx-year', rcList).forEach(function (y) {
        y.hidden = st.view === 'all' || !$$('.rx-card', y).some(function (c) { return !c.hidden; });
      });
      $('#rcEmpty').hidden = shown > 0;
    };
    $$('#rcChips, #rcLen').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        $$('button', g).forEach(function (x) { x.classList.toggle('on', x === b); });
        st[b.dataset.k] = b.dataset.v; rcRun(true);
      });
    });
    $$('#rcView button').forEach(function (b) {
      b.addEventListener('click', function () { $$('#rcView button').forEach(function (x) { x.classList.toggle('on', x === b); }); st.view = b.dataset.v; rcRun(true); });
    });
    $('#rcSort').addEventListener('change', function () { st.sort = this.value; rcRun(true); });
    var clearAll = function () {
      st.t = ''; st.l = '';
      $$('#rcChips button, #rcLen button').forEach(function (x) { x.classList.toggle('on', x.dataset.v === ''); });
      rcRun(false);
    };
    $('#rcClear').addEventListener('click', clearAll);
    $$('.rx-wc, .rx-hub').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = (a.getAttribute('href') || '').replace(/^#/, '');
        var card = a.classList.contains('rx-wc') && document.getElementById(id);
        if (!card) return;
        e.preventDefault();
        if (card.hidden) clearAll();
        card.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
      });
    });
    rcRun(false);
  }

  /* ---------------------------------------------------------------- Up next overhaul */
  var grid = $('#unGrid');
  if (grid) {
    var cards = $$('.un-card', grid), theme = '', sort = '';
    for (var i = cards.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = cards[i]; cards[i] = cards[j]; cards[j] = t; }
    var shuffled = cards.slice();
    var run = function () {
      var q = ($('#unFind').value || '').trim().toLowerCase(), list = shuffled.slice(), n = 0;
      var key = { short: function (c) { return +c.dataset.p || 1e9; }, long: function (c) { return -(+c.dataset.p || 0); }, new: function (c) { return -(+c.dataset.y); }, old: function (c) { return +c.dataset.y || 1e9; } }[sort];
      if (key) list.sort(function (a, b) { return key(a) - key(b); });
      if (sort === 'title') list.sort(function (a, b) { return a.dataset.s < b.dataset.s ? -1 : 1; });
      list.forEach(function (c) {
        var ok = (!theme || c.dataset.th.indexOf(theme + '|') > -1) && (!q || c.dataset.t.indexOf(q) > -1);
        c.hidden = !ok; if (ok) n++; grid.appendChild(c);
      });
      $('#unEmpty').hidden = n > 0;
    };
    $('#unChips').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      $$('#unChips button').forEach(function (x) { x.classList.toggle('on', x === b); }); theme = b.dataset.v; run();
    });
    $('#unSort').addEventListener('change', function () { sort = this.value; run(); });
    $('#unFind').addEventListener('input', run);
    run();
  }
})();
