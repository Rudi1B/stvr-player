(function () {
  'use strict';
  var API = 'https://stvr-api.janonorb.workers.dev/api/';
  var app = document.getElementById('app');
  var crumb = document.getElementById('crumb');
  var playerEl = document.getElementById('player');
  var video = document.getElementById('video');
  var pinfo = document.getElementById('pinfo');
  var pmsg = document.getElementById('pmsg');
  var stack = [];
  var rid = 0;
  var hls = null;
  var playerOpen = false;
  var msgTimer = null;
  var levelList = [-1];
  var levelPos = 0;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function api(path) {
    return fetch(API + path).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || j.error) throw new Error(j.error || ('HTTP ' + r.status));
        return j;
      });
    });
  }
  function fmtDate(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/);
    if (!m) return s || '';
    return m[3] + '. ' + m[2] + '. ' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '');
  }
  function navEls() { return [].slice.call(app.querySelectorAll('.nav')); }
  function focusAt(i) {
    var list = navEls();
    if (!list.length) return;
    if (i < 0 || i >= list.length) i = 0;
    list[i].focus();
    try { list[i].scrollIntoView({ block: 'center' }); } catch (e) {}
  }
  function currentIndex() {
    return navEls().indexOf(document.activeElement);
  }

  function tile(cls, title, sub, onOk, img) {
    var t = el('div', 'nav ' + cls);
    t.tabIndex = 0;
    if (img) {
      var im = el('img');
      im.src = img;
      im.alt = '';
      t.appendChild(im);
    }
    t.appendChild(el('div', 'tile-title', title));
    if (sub) t.appendChild(el('div', 'tile-sub', sub));
    t.onclick = onOk;
    return t;
  }

  function go(view) {
    if (stack.length) stack[stack.length - 1].focus = currentIndex();
    stack.push({ v: view, focus: 0 });
    history.pushState({ n: stack.length }, '');
    render(view, 0);
  }
  function render(view, focus) {
    var my = ++rid;
    app.innerHTML = '';
    crumb.textContent = view.title || '';
    var fn = VIEWS[view.type];
    fn(view, my, focus || 0);
  }
  function loading(my) {
    if (my === rid) { app.innerHTML = ''; app.appendChild(el('div', 'msg', 'Načítavam...')); }
  }
  function errorView(my, e, view) {
    if (my !== rid) return;
    app.innerHTML = '';
    app.appendChild(el('div', 'msg', 'Chyba: ' + (e && e.message ? e.message : e)));
    var b = tile('big', 'Skúsiť znova', '', function () { render(view, 0); });
    app.appendChild(b);
    b.focus();
  }

  var LETTERS = ['0-9', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
    'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z'];

  var VIEWS = {
    home: function (view, my) {
      app.innerHTML = '';
      var top = el('div', 'grid g3');
      top.appendChild(tile('big', 'Hľadať', '', function () { go({ type: 'search', title: 'Hľadanie', q: '', page: 1 }); }));
      top.appendChild(tile('big', 'Najnovšie', '', function () { go({ type: 'latest', title: 'Najnovšie', page: 1 }); }));
      app.appendChild(top);
      app.appendChild(el('h2', '', 'Kategórie'));
      var cg = el('div', 'grid g4');
      app.appendChild(cg);
      app.appendChild(el('h2', '', 'Abecedne'));
      var lg = el('div', 'grid g8');
      LETTERS.forEach(function (l) {
        lg.appendChild(tile('ltr', l === '0-9' ? '0-9' : l.toUpperCase(), '', function () {
          go({ type: 'shows', title: 'Relácie na ' + l.toUpperCase(), cat: '', l: l });
        }));
      });
      app.appendChild(lg);
      focusAt(0);
      api('categories').then(function (cats) {
        if (my !== rid) return;
        cats.forEach(function (c) {
          cg.appendChild(tile('big', c.name, '', function () {
            go({ type: 'shows', title: c.name, cat: c.slug, l: '' });
          }));
        });
      }).catch(function (e) { errorView(my, e, view); });
    },

    shows: function (view, my, focus) {
      if (view.items && view.items.length) { drawShows(view, focus); return; }
      view.items = [];
      view.page = 0;
      view.more = true;
      loading(my);
      loadShows(view, my, focus);
    },

    eps: function (view, my, focus) {
      loading(my);
      api('episodes?show=' + view.show + '&page=' + view.page + '&limit=24').then(function (d) {
        if (my !== rid) return;
        listEpisodes(view, d, focus, view.show);
      }).catch(function (e) { errorView(my, e, view); });
    },

    latest: function (view, my, focus) {
      loading(my);
      api('latest?page=' + view.page + '&limit=24').then(function (d) {
        if (my !== rid) return;
        listEpisodes(view, d, focus, '');
      }).catch(function (e) { errorView(my, e, view); });
    },

    search: function (view, my, focus) {
      app.innerHTML = '';
      var disp = el('div', 'qbox');
      app.appendChild(disp);
      view._upd = function () { disp.textContent = view.q + '_'; };
      view._upd();
      var kb = el('div', 'grid gk');
      var keys = 'abcdefghijklmnopqrstuvwxyz0123456789áäčďéíĺľňóôŕšťúýž'.split('');
      keys.forEach(function (k) {
        kb.appendChild(tile('ltr', k, '', function () {
          if (view.q.length < 40) { view.q += k; view._upd(); }
        }));
      });
      app.appendChild(kb);
      var row = el('div', 'grid g3');
      row.style.marginTop = '22px';
      row.appendChild(tile('big', 'Medzera', '', function () {
        if (view.q.length < 40 && view.q.slice(-1) !== ' ') { view.q += ' '; view._upd(); }
      }));
      row.appendChild(tile('big', 'Zmazať', '', function () { view.q = view.q.slice(0, -1); view._upd(); }));
      row.appendChild(tile('big', 'Hľadať', '', function () {
        var q = view.q.trim();
        if (q.length < 3) { disp.textContent = 'Aspoň 3 znaky: ' + view.q + '_'; return; }
        go({ type: 'results', title: 'Výsledky: ' + q, q: q, page: 1 });
      }));
      app.appendChild(row);
      focusAt(focus || 0);
    },

    results: function (view, my, focus) {
      loading(my);
      api('search?q=' + encodeURIComponent(view.q) + '&page=' + view.page + '&limit=24').then(function (d) {
        if (my !== rid) return;
        listEpisodes(view, d, focus, '');
      }).catch(function (e) { errorView(my, e, view); });
    }
  };

  function loadShows(view, my, focus) {
    var next = view.page + 1;
    var after = view.items.length ? view.items[view.items.length - 1].id : '';
    var qs = 'shows?cat=' + encodeURIComponent(view.cat || '') + '&l=' + encodeURIComponent(view.l || '') +
      '&page=' + next + (after ? '&after=' + after : '');
    api(qs).then(function (d) {
      if (my !== rid) return;
      var seen = {};
      view.items.forEach(function (s) { seen[s.id] = 1; });
      var added = 0;
      d.shows.forEach(function (s) {
        if (!seen[s.id]) { view.items.push(s); seen[s.id] = 1; added++; }
      });
      view.page = next;
      view.more = d.hasMore && added > 0;
      drawShows(view, focus);
    }).catch(function (e) { errorView(my, e, view); });
  }
  function drawShows(view, focus) {
    app.innerHTML = '';
    if (!view.items.length) { app.appendChild(el('div', 'msg', 'Nič sa nenašlo.')); return; }
    var g = el('div', 'grid g3');
    view.items.forEach(function (s) {
      var title = s.title.length > 90 ? s.title.slice(0, 90) + '...' : s.title;
      g.appendChild(tile('', title, '', function () {
        go({ type: 'eps', title: s.title, show: s.id, page: 1 });
      }));
    });
    app.appendChild(g);
    if (view.more) {
      var row = el('div', 'grid g3');
      row.style.marginTop = '22px';
      row.appendChild(tile('big', 'Načítať ďalšie', 'Zatiaľ: ' + view.items.length, function () {
        var my2 = ++rid;
        var old = view.items.length;
        app.appendChild(el('div', 'msg', 'Načítavam...'));
        loadShows(view, my2, old);
      }));
      app.appendChild(row);
    }
    focusAt(focus);
  }

  function episodeTile(ep, showId) {
    var t = tile('ep', ep.title, fmtDate(ep.date), function () { play(ep, showId); }, ep.image);
    return t;
  }
  function pagerTiles(container, d, view, reload) {
    var pages = Math.ceil(d.results / d.limit);
    var row = el('div', 'grid g3');
    row.style.marginTop = '22px';
    if (view.page > 1) {
      row.appendChild(tile('big', '< Predošlá strana', '', function () { view.page--; reload(); }));
    }
    row.appendChild(el('div', 'msg', 'Strana ' + view.page + ' z ' + pages));
    if (view.page < pages) {
      row.appendChild(tile('big', 'Ďalšia strana >', '', function () { view.page++; reload(); }));
    }
    container.appendChild(row);
  }
  function listEpisodes(view, d, focus, showId) {
    app.innerHTML = '';
    if (!d.episodes.length) { app.appendChild(el('div', 'msg', 'Žiadne epizódy.')); return; }
    app.appendChild(el('div', 'msg', 'Epizód: ' + d.results));
    var g = el('div', 'grid g4');
    d.episodes.forEach(function (ep) { g.appendChild(episodeTile(ep, showId)); });
    app.appendChild(g);
    pagerTiles(app, d, view, function () { render(view, 0); });
    focusAt(focus);
  }

  // ---------- Prehrávač ----------
  function showMsg(text) {
    pmsg.innerHTML = '';
    pmsg.appendChild(el('span', '', text));
    pmsg.classList.remove('hidden');
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function () { pmsg.classList.add('hidden'); pinfo.classList.add('hidden'); }, 3500);
  }
  function play(ep, showId) {
    var sid = showId || ep.series;
    var page = 'https://www.stvr.sk/televizia/archiv/' + sid + '/' + ep.id;
    playerOpen = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.body.classList.add('playing');
    history.pushState({ player: 1 }, '');
    playerEl.classList.remove('hidden');
    pinfo.innerHTML = '';
    pinfo.appendChild(el('div', 'tile-title', ep.title));
    pinfo.appendChild(el('div', 'tile-sub', fmtDate(ep.date)));
    pinfo.classList.remove('hidden');
    showMsg('Načítavam stream...');
    api('stream?url=' + encodeURIComponent(page)).then(function (s) {
      if (!playerOpen) return;
      startVideo(s.src);
    }).catch(function (e) { showMsg('Chyba: ' + e.message); });
  }
  function startVideo(src) {
    destroyVideo();
    levelList = [-1];
    levelPos = 0;
    if (window.Hls && Hls.isSupported()) {
      hls = new Hls();
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, function () {
        var idx = [];
        hls.levels.forEach(function (l, i) { idx.push(i); });
        idx.sort(function (a, b) { return hls.levels[b].height - hls.levels[a].height; });
        levelList = [-1].concat(idx);
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      });
      hls.on(Hls.Events.ERROR, function (e, d) {
        if (d.fatal) showMsg('Chyba prehrávania: ' + d.details);
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      video.play();
    } else {
      showMsg('Tento prehliadač nepodporuje HLS.');
    }
  }
  function destroyVideo() {
    if (hls) { hls.destroy(); hls = null; }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  function closePlayer() {
    playerOpen = false;
    destroyVideo();
    playerEl.classList.add('hidden');
    document.body.classList.remove('playing');
    var f = stack[stack.length - 1];
    if (f) focusAt(f.focus);
  }
  function changeQuality(step) {
    if (!hls) return;
    levelPos = Math.max(0, Math.min(levelList.length - 1, levelPos + step));
    var lv = levelList[levelPos];
    hls.currentLevel = lv;
    showMsg('Kvalita: ' + (lv === -1 ? 'Auto' : hls.levels[lv].height + 'p'));
  }
  function seek(sec) {
    if (!isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + sec));
    showMsg((sec > 0 ? '+' : '') + sec + ' s');
  }
  function toggle() {
    if (video.paused) video.play(); else video.pause();
    showMsg(video.paused ? 'Pozastavené' : 'Prehráva sa');
  }

  window.addEventListener('popstate', function () {
    if (playerOpen) { closePlayer(); return; }
    if (stack.length > 1) {
      stack.pop();
      var top = stack[stack.length - 1];
      render(top.v, top.focus);
    } else {
      history.pushState({ n: 1 }, '');
    }
  });

  // ---------- Ovládanie ----------
  function move(dir) {
    var list = navEls();
    var cur = document.activeElement;
    if (list.indexOf(cur) < 0) { focusAt(0); return; }
    var r = cur.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var best = null, bs = 1e12;
    list.forEach(function (o) {
      if (o === cur) return;
      var b = o.getBoundingClientRect();
      if (!b.width) return;
      var dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy, s = -1;
      if (dir === 'right' && dx > 5 && Math.abs(dy) < r.height * 0.6) s = dx + 3 * Math.abs(dy);
      else if (dir === 'left' && dx < -5 && Math.abs(dy) < r.height * 0.6) s = -dx + 3 * Math.abs(dy);
      else if (dir === 'down' && dy > 5) s = dy + 2 * Math.abs(dx);
      else if (dir === 'up' && dy < -5) s = -dy + 2 * Math.abs(dx);
      if (s >= 0 && s < bs) { bs = s; best = o; }
    });
    if (best) {
      best.focus();
      try { best.scrollIntoView({ block: 'center' }); } catch (e) {}
    }
  }

  document.addEventListener('keydown', function (ev) {
    var k = ev.keyCode;
    var inInput = false;
    if (playerOpen) {
      if (k === 13 || k === 32 || k === 415 || k === 19 || k === 179) { toggle(); ev.preventDefault(); }
      else if (k === 37 || k === 412) { seek(-10); ev.preventDefault(); }
      else if (k === 39 || k === 417) { seek(10); ev.preventDefault(); }
      else if (k === 38) { changeQuality(-1); ev.preventDefault(); }
      else if (k === 40) { changeQuality(1); ev.preventDefault(); }
      else if (k === 461 || k === 27 || k === 8 || k === 413) { history.back(); ev.preventDefault(); }
      return;
    }
    var curv = stack[stack.length - 1].v;
    if (curv.type === 'search' && curv._upd) {
      if (ev.key && ev.key.length === 1 && !ev.ctrlKey && !ev.altKey && !ev.metaKey && curv.q.length < 40) {
        curv.q += ev.key.toLowerCase(); curv._upd(); ev.preventDefault(); return;
      }
      if (k === 8 && curv.q.length > 0) { curv.q = curv.q.slice(0, -1); curv._upd(); ev.preventDefault(); return; }
    }
    if (k === 461 || k === 27 || (k === 8 && !inInput)) { history.back(); ev.preventDefault(); return; }
    if (inInput && (k === 37 || k === 39)) return;
    if (k === 37) { move('left'); ev.preventDefault(); }
    else if (k === 39) { move('right'); ev.preventDefault(); }
    else if (k === 38) { move('up'); ev.preventDefault(); }
    else if (k === 40) { move('down'); ev.preventDefault(); }
    else if (k === 13 && !inInput) {
      var a = document.activeElement;
      if (a && a.classList && a.classList.contains('nav')) { a.click(); ev.preventDefault(); }
    }
  });

  var home = { type: 'home', title: 'Domov' };
  stack.push({ v: home, focus: 0 });
  history.replaceState({ n: 1 }, '');
  render(home, 0);
})();
