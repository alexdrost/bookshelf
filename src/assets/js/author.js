/* /authors and /authors/{slug}: sort, filter and view switch over cards that are already
   in the served HTML. No data fetch; with JavaScript off the pages read as plain lists. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function seg(box, attr, onPick) {
    $$('button', box).forEach(function (x) { x.setAttribute('aria-pressed', x.classList.contains('on')); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !box.contains(b)) return;
      $$('button', box).forEach(function (x) {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-pressed', x === b);
      });
      onPick(b.dataset[attr]);
    });
  }
  function reorder(box, items, cmp) {
    items.slice().sort(cmp).forEach(function (el) { box.appendChild(el); });
  }

  // ---- hub
  var grid = $('#authorGrid');
  if (grid && $('#authorTools')) {
    $('#authorTools').hidden = false;
    var cards = $$('.authcard', grid);
    var hubSort = {
      count: function (a, b) { return b.dataset.count - a.dataset.count || a.dataset.name.localeCompare(b.dataset.name); },
      recent: function (a, b) { return b.dataset.recent.localeCompare(a.dataset.recent); },
      name: function (a, b) { return a.dataset.name.localeCompare(b.dataset.name); },
    };
    seg($('#authorSort'), 's', function (k) { reorder(grid, cards, hubSort[k]); });
    seg($('#authorThemes'), 't', function (t) {
      var shown = 0;
      cards.forEach(function (c) {
        var on = !t || c.dataset.themes.split(' ').indexOf(t) !== -1;
        c.hidden = !on;
        if (on) shown++;
      });
      $('#authorEmpty').hidden = shown > 0;
    });
  }

  // ---- author page
  var list = $('#authorBooks');
  if (list && $('#bookTools')) {
    $('#bookTools').hidden = false;
    var books = $$('.abook', list);
    var bookSort = {
      read: function (a, b) { return b.dataset.read.localeCompare(a.dataset.read); },
      pub: function (a, b) { return (+a.dataset.pub || 9999) - (+b.dataset.pub || 9999); },
      title: function (a, b) { return a.dataset.title.localeCompare(b.dataset.title); },
      pages: function (a, b) { return b.dataset.pages - a.dataset.pages; },
    };
    seg($('#bookSort'), 's', function (k) { reorder(list, books, bookSort[k]); });
    seg($('#bookView'), 'v', function (v) { list.dataset.view = v; });
  }
})();
