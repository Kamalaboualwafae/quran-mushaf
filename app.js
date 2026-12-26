(function () {
  var D = window.DATA;
  var listEl = document.getElementById('list');
  var detailEl = document.getElementById('detail');
  var aboutEl = document.getElementById('about');
  var qEl = document.getElementById('q');
  var au = document.getElementById('au');
  var surahs = D.surahs;
  var byNum = {};
  surahs.forEach(function (s) { byNum[s.n] = s; });

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function bare(s) {
    return String(s).replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه');
  }
  function pad3(n) { var s = String(n); while (s.length < 3) s = '0' + s; return s; }
  var AUDIO_BASE = window.AUDIO_BASE || 'https://everyayah.com/data/Alafasy_128kbps/';
  function audioURL(s, a) { return AUDIO_BASE + pad3(s) + pad3(a) + '.mp3'; }
  function pageKeys(p) { return D.pages[p - 1] || []; }
  function surahFirstPage(n) { return D.surahFirstPage[String(n)] || 2; }
  function pageOfAyah(k) {
    for (var p = 1; p <= D.pages.length; p++) if (D.pages[p - 1].indexOf(k) >= 0) return p;
    return 2;
  }

  var LS = 'quran4.pos.v1';
  var FS = [20, 23, 26, 30, 34];                    /* dp: 1 css px is 1 dp in the shell */
  var fsKey = 'quran4.fs.v1';
  var fsLevel = 1;                                  /* 23dp, the size Kamal settled on */
  try { var f0 = parseInt(localStorage.getItem(fsKey), 10); if (f0 >= 0 && f0 < FS.length) fsLevel = f0; } catch (e) {}
  function applyFont() {
    var sheet = detailEl.querySelector('.sheet');
    if (sheet) sheet.style.fontSize = FS[fsLevel] + 'px';
    var up = detailEl.querySelector('#fsUp'), dn = detailEl.querySelector('#fsDown');
    if (up) up.disabled = fsLevel >= FS.length - 1;
    if (dn) dn.disabled = fsLevel <= 0;
    var up2 = detailEl.querySelector('#fsUp'), dn2 = detailEl.querySelector('#fsDown');
    if (up2) up2.style.opacity = fsLevel >= FS.length - 1 ? '.4' : '1';
    if (dn2) dn2.style.opacity = fsLevel <= 0 ? '.4' : '1';
  }
  function setFont(d) {
    var lvl = Math.min(FS.length - 1, Math.max(0, fsLevel + d));
    if (lvl === fsLevel) return;
    fsLevel = lvl;
    try { localStorage.setItem(fsKey, String(fsLevel)); } catch (e) {}
    applyFont();
    var k = curKey() || state.here;
    if (k) revealAyah(k);
  }
  function loadPos() {
    try {
      var o = JSON.parse(localStorage.getItem(LS) || 'null');
      if (o && o.s >= 1 && o.a >= 1) { o.bySurah = o.bySurah || {}; return o; }
    } catch (e) {}
    return { s: 0, a: 0, page: 0, bySurah: {} };
  }
  var saved = loadPos();
  function writePlace(s, a, page) {
    if (!s || !a) return;
    saved.s = s; saved.a = a; saved.bySurah[s] = a;
    if (page) saved.page = page;
    try { localStorage.setItem(LS, JSON.stringify(saved)); } catch (e) {}
    refreshResume();
  }
  /* the place is where the reader is: the ayah being recited if it is on this page,
     otherwise the first ayah of the page */
  function savePlace() {
    if (state.view !== 'detail' || !state.page) return;
    var keys = pageKeys(state.page);
    var k = curKey();
    if (!k && state.here && keys.indexOf(state.here) >= 0) k = state.here;
    if (k) { var pr = k.split(':'); writePlace(+pr[0], +pr[1], state.page); return; }
    var first = keys[0];
    if (first) { var q = first.split(':'); writePlace(+q[0], +q[1], state.page); }
  }
  var state = { view: 'list', page: 2, surah: 0, ayah: 0, playing: false, follow: true, here: '', openSurah: 0, filter: '', pages: D.pages.length };

  var pre = null;                                  /* the next ayah, fetched before this one ends */
  /* ------------------------------------------------------------------- list */
  function tileHTML(s) {
    return '<button class="tile" data-n="' + s.n + '">' +
      '<span class="ord">' + ar(s.n) + '</span>' +
      '<div class="nm">' + esc(s.ar) + '</div>' +
      '<div class="tg">' + esc(s.en) + '</div>' +
      '<div class="ft"><span>' + esc(s.place) + '</span><span>' + ar(s.count) + ' آية</span></div>' +
      '</button>';
  }
  function renderList(filter) {
    refreshResume();
    var f = (filter || '').trim();
    state.filter = f;
    var html = '', shown = 0;
    if (!f) {
      shown = surahs.length;
      html += '<div class="era"><span class="ln"></span><h2>السور · بترتيب المصحف</h2><span class="cnt">' +
        ar(surahs.length) + '</span><span class="ln"></span></div><div class="grid">' +
        surahs.map(tileHTML).join('') + '</div>';
    } else {
      var nf = bare(f);
      var hits = surahs.filter(function (s) {
        return bare(s.ar).indexOf(nf) >= 0 || bare(s.en).toLowerCase().indexOf(nf.toLowerCase()) >= 0 ||
          String(s.n) === nf || ar(s.n) === f.trim();
      });
      if (hits.length) {
        shown += hits.length;
        html += '<div class="era"><span class="ln"></span><h2>سور</h2><span class="cnt">' + ar(hits.length) +
          '</span><span class="ln"></span></div><div class="grid">' + hits.map(tileHTML).join('') + '</div>';
      }
      var found = [];
      if (nf.length >= 3) {
        for (var n = 1; n <= 114 && found.length < 40; n++) {
          var cnt = byNum[n].count;
          for (var a = 1; a <= cnt; a++) {
            var t = D.verses[n + ':' + a];
            if (!t) continue;
            if (bare(t).indexOf(nf) >= 0) {
              found.push({ n: n, a: a, t: t });
              if (found.length >= 40) break;
            }
          }
        }
      }
      if (found.length) {
        shown += found.length;
        html += '<div class="secttl">آيات فيها «' + esc(f) + '» · ' + ar(found.length) + '</div><div class="res">' +
          found.map(function (r) {
            return '<button class="resrow" data-n="' + r.n + '" data-a="' + r.a + '">' + esc(r.t) +
              '<span class="rr">' + esc(byNum[r.n].ar) + ' · الآية ' + ar(r.a) + ' · الصفحة ' +
              ar(pageOfAyah(r.n + ':' + r.a)) + '</span></button>';
          }).join('') + '</div>';
      }
    }
    if (!shown) html = '<div class="empty">ما لقيتش شي حاجة بهاد الاسم</div>';
    listEl.innerHTML = html;
  }
  listEl.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.tile,.resrow') : null;
    if (!el) return;
    var n = +el.getAttribute('data-n');
    var a = +(el.getAttribute('data-a') || 0);
    if (a) openAyah(n, a); else openSurah(n);
  });
  qEl.addEventListener('input', function () { renderList(qEl.value); });

  /* ------------------------------------------------------------------- page */
  function pageHTML(p) {
    var keys = pageKeys(p);
    var h = '';
    var lastSurah = 0;
    if (!keys.length) {
      h += '<div class="cover"><div class="cv-frame"></div>' +
        '<div class="cv-mid">' +
        '<div class="cv-title">القرآن الكريم</div>' +
        '<div class="cv-sub">المصحف الشريف</div>' +
        '<div class="cv-rule"></div>' +
        '</div>' +
        '<div class="cv-credit">صنعة من طرف <span class="ltr">Kamal Aboualwafaee</span></div>' +
        '</div>';
    } else {
      h += '<div class="sheet" id="sheet">';
      keys.forEach(function (k) {
        var pr = k.split(':'), s = +pr[0], a = +pr[1];
        if (s !== lastSurah) {
          lastSurah = s;
          if (a === 1) {
            h += '<div class="shead" data-s="' + s + '"><span class="sname">سورة ' + esc(byNum[s].ar) + '</span></div>';
            if (byNum[s].basmalah) h += '<div class="bsm">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>';
          } else if (pageOfAyah(s + ':1') === p - 1) {
            /* only on the page right after the surah began: a quiet line, no banner, no basmala */
            h += '<div class="scont" data-s="' + s + '">تكملة سورة ' + esc(byNum[s].ar) + '</div>';
          }
        }
        h += '<span class="ay" data-k="' + k + '">' + esc(D.verses[k] || '') +
          '<span class="n">' + ar(a) + '</span> </span>';
      });
      h += '</div>';
    }
    return h;
  }
  function readerHTML(p) {
    var keys = pageKeys(p);
    var sName = keys.length ? byNum[focusSurah()].ar : 'الغلاف';
    return '<div class="dbar"><button class="bk" id="backBtn">← رجوع</button>' +
      '<div class="ttl">' + esc(sName) + '</div>' +
      '<button class="bk" id="setBtn" aria-label="الإعدادات">⚙</button>' +
      '<button class="bk" id="idxBtn">السور</button></div>' +
      '<div class="pagewrap"><div class="' + (keys.length ? 'pagecard' : 'pagecard covercard') + '" id="pagecard">' + pageHTML(p) + '</div></div>' +
      '<div class="pfoot"><button class="pv" id="pgPrev" aria-label="الصفحة السابقة">‹</button>' +
      '<span class="pnum" id="pnum">الصفحة ' + ar(p) + ' من ' + ar(D.pages.length) + '</span>' +
      '<button class="pv" id="pgNext" aria-label="الصفحة التالية">›</button></div>' +
      '<div class="playbar"><button class="pp" id="ppBtn" aria-label="تشغيل">▶</button>' +
      '<div class="now" id="now">العفاسي</div>' +
      '<button class="rs hidden" id="rsBtn">كمّل من فين وقفت</button>' +
      '<button class="fs" id="fsDown" aria-label="تصغير الخط">أ−</button>' +
      '<button class="fs" id="fsUp" aria-label="تكبير الخط">أ+</button></div>';
  }
  function renderPage(p, keepScroll) {
    var card = document.getElementById('pagecard');
    if (!card) return;
    card.className = pageKeys(p).length ? 'pagecard' : 'pagecard covercard';
    card.style.transition = 'none';
    card.style.transform = '';
    card.innerHTML = pageHTML(p);
    var pn = document.getElementById('pnum');
    if (pn) pn.textContent = 'الصفحة ' + ar(p) + ' من ' + ar(D.pages.length);
    var ttl = detailEl.querySelector('.dbar .ttl');
    var keys = pageKeys(p);
    /* the surah the reader asked for, even when its first page also holds the end of the one before */
    var fs = keys.length ? focusSurah() : 0;
    if (ttl) ttl.textContent = fs ? byNum[fs].ar : 'الغلاف';
    var sc = detailEl.querySelector('.pagewrap');
    if (sc) sc.scrollTop = 0;
    syncTitle();
    fitPage();
    markAyah(state.ayah && state.playing ? state.surah + ':' + state.ayah : '');
  }
  /* shrink the type until the whole printed page sits on one screen, like the book */
  function fitPage() { applyFont(); }
  function openPage(p, opts) {
    p = Math.min(Math.max(1, p), D.pages.length);
    state.view = 'detail';
    state.page = p;
    detailEl.innerHTML = readerHTML(p);
    detailEl.scrollTop = 0;
    detailEl.classList.remove('hidden');
    aboutEl.classList.add('hidden');
    document.body.style.overflow = 'hidden';
    wireReader();
    fitPage();
    if (opts && opts.ayah) scrollToAyah(opts.ayah);
  }
  function wireReader() {
    detailEl.querySelector('#backBtn').onclick = back;
    var gb = detailEl.querySelector('#setBtn');
    if (gb) gb.onclick = function () { openSettings(); };
    detailEl.querySelector('#idxBtn').onclick = function () { back(); };
    detailEl.querySelector('#pgPrev').onclick = function () { turnPage(state.page - 1, false); };
    detailEl.querySelector('#pgNext').onclick = function () { turnPage(state.page + 1, true); };
    detailEl.querySelector('#ppBtn').onclick = function () { togglePlay(); };
    var rs = detailEl.querySelector('#rsBtn');
    if (rs) rs.onclick = function () { resumeSaved(); };
    var fu = detailEl.querySelector('#fsUp'), fd = detailEl.querySelector('#fsDown');
    if (fu) fu.onclick = function () { setFont(1); };
    if (fd) fd.onclick = function () { setFont(-1); };
    applyFont();
    syncTitle();
    refreshResume();
    detailEl.querySelector('#pagecard').addEventListener('click', function (e) {
      var sp = e.target.closest ? e.target.closest('.ay') : null;
      if (!sp) return;
      var k = sp.getAttribute('data-k'), pr = k.split(':');
      play(+pr[0], +pr[1]);
    });
    var stage = detailEl.querySelector('.pagewrap');
    if (stage) {
      stage.addEventListener('scroll', function () { syncTitle(); }, { passive: true });
    }
    var sx = 0, sy = 0, t0 = 0, drag = null;
    function dragStart(x, y) { sx = x; sy = y; t0 = Date.now(); drag = null; }
    function dragMove(x, y) {
      var dx = x - sx, dy = y - sy;
      if (!drag) {
        if (Math.abs(dx) < 16 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        var target = state.page + (dx > 0 ? 1 : -1);
        if (target < 1 || target > D.pages.length) return;
        drag = { dir: dx > 0 ? 1 : -1, target: target, layer: slideLayer(pageHTML(target)) };
        if (!drag.layer) { drag = null; return; }
      }
      var card = document.getElementById('pagecard');
      var w = card ? card.offsetWidth : 1;
      if (card) { card.style.transition = 'none'; card.style.transform = 'translateX(' + dx + 'px)'; }
      drag.layer.style.transition = 'none';
      drag.layer.style.transform = 'translateX(' + (-drag.dir * w + dx) + 'px)';
    }
    function dragEnd(x) {
      var dx = x - sx, dt = Date.now() - t0;
      if (!drag) return;
      var card = document.getElementById('pagecard');
      var w = card ? card.offsetWidth : 1;
      var d = drag, pass = Math.abs(dx) > w * 0.22 || (dt < 320 && Math.abs(dx) > 40);
      if (d.layer.parentNode) d.layer.parentNode.removeChild(d.layer);
      if (card) { card.style.transition = 'none'; card.style.transform = ''; }
      drag = null;
      if (pass) commitSlide(d.target, d.dir, dx);
      else {
        var c2 = document.getElementById('pagecard');
        if (c2) {
          c2.style.transition = 'transform .18s ease-out';
          c2.style.transform = 'translateX(0)';
          setTimeout(function () { if (c2) { c2.style.transition = 'none'; c2.style.transform = ''; } }, 200);
        }
      }
    }
    stage.addEventListener('touchstart', function (e) {
      var t = e.changedTouches[0]; dragStart(t.clientX, t.clientY);
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      var t = e.changedTouches[0]; dragMove(t.clientX, t.clientY);
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0]; dragEnd(t.clientX);
    }, { passive: true });
  }
  function turnPage(p, forward, fromAudio) {
    if (p < 1 || p > D.pages.length || p === state.page) return;
    commitSlide(p, forward ? 1 : -1, 0);
  }
  function slideLayer(html) {
    var wrap = detailEl.querySelector('.pagewrap');
    var card = document.getElementById('pagecard');
    if (!wrap || !card) return null;
    var el = document.createElement('div');
    el.className = 'pagecard slidecard';
    el.innerHTML = html;
    el.style.left = card.offsetLeft + 'px';
    el.style.top = card.offsetTop + 'px';
    el.style.width = card.offsetWidth + 'px';
    el.style.height = card.offsetHeight + 'px';
    wrap.appendChild(el);
    return el;
  }
  /* one page slides out, the next slides in from the side, nothing else moves */
  function commitSlide(target, dir, startPx) {
    var card = document.getElementById('pagecard');
    if (!card) return;
    var oldHTML = card.innerHTML, w = card.offsetWidth || 1;
    state.page = target;
    state.view = 'detail';
    renderPage(target);
    var nc = document.getElementById('pagecard');
    var layer = slideLayer(oldHTML);
    if (!nc || !layer) { state.here = ''; state.openSurah = 0; savePlace(); return; }
    nc.style.transition = 'none';
    nc.style.transform = 'translateX(' + (-dir * w + startPx) + 'px)';
    layer.style.transition = 'none';
    layer.style.transform = 'translateX(' + startPx + 'px)';
    void nc.offsetWidth;
    nc.style.transition = 'transform .26s cubic-bezier(.32,.08,.24,1)';
    layer.style.transition = 'transform .26s cubic-bezier(.32,.08,.24,1)';
    nc.style.transform = 'translateX(0)';
    layer.style.transform = 'translateX(' + (dir * w) + 'px)';
    setTimeout(function () {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      var c = document.getElementById('pagecard');
      if (c) { c.style.transition = 'none'; c.style.transform = ''; }
      var w2 = detailEl.querySelector('.pagewrap');
      if (w2) w2.scrollTop = 0;
    }, 280);
    state.here = '';
    state.openSurah = 0;
    savePlace();
  }
  /* the bar names the surah of the banner at the top of the window,
     or of the first ayah you can see when no banner is above it */
  function syncTitle() {
    var wrap = detailEl.querySelector('.pagewrap');
    var ttl = detailEl.querySelector('.dbar .ttl');
    if (!wrap || !ttl) return;
    var wr = wrap.getBoundingClientRect(), pick = 0, i;
    var marks = detailEl.querySelectorAll('.shead, .scont');
    for (i = 0; i < marks.length; i++) {
      if (marks[i].getBoundingClientRect().top <= wr.top + 10) pick = +marks[i].getAttribute('data-s');
    }
    if (!pick) {
      var ays = detailEl.querySelectorAll('.ay');
      for (i = 0; i < ays.length; i++) {
        if (ays[i].getBoundingClientRect().bottom > wr.top + 6) {
          pick = +ays[i].getAttribute('data-k').split(':')[0];
          break;
        }
      }
    }
    if (pick && byNum[pick] && ttl.textContent.trim() !== byNum[pick].ar) ttl.textContent = byNum[pick].ar;
  }
  function curKey() { return state.playing && state.surah && state.ayah ? state.surah + ':' + state.ayah : ''; }
  /* put the beginning of a surah at the top of the page window */
  function scrollToSurahStart(n) {
    var wrap = detailEl.querySelector('.pagewrap');
    var head = detailEl.querySelector('.shead[data-s="' + n + '"]') ||
               detailEl.querySelector('.ay[data-k="' + n + ':1"]');
    if (!wrap || !head) return;
    if (!head.previousElementSibling) { wrap.scrollTop = 0; return; }   /* the surah opens the page */
    var sheet = detailEl.querySelector('.sheet');
    var need = Math.max(0, head.offsetTop - 4);
    if (need <= 4) { wrap.scrollTop = 0; return; }
    if (sheet) {
      /* room to bring the surah's own beginning to the top; the page keeps every line */
      var sp = document.getElementById('jumpSpacer');
      if (!sp) { sp = document.createElement('div'); sp.id = 'jumpSpacer'; sheet.appendChild(sp); }
      for (var pass = 0; pass < 2; pass++) {
        var base = wrap.scrollHeight - sp.offsetHeight;
        var want = need + wrap.clientHeight;
        if (base >= want) { sp.style.height = '0px'; break; }
        sp.style.height = (want - base) + 'px';
        void wrap.offsetHeight;
      }
    }
    wrap.scrollTop = need;
  }
  /* keep the surah's beginning at the top while the page settles */
  function pinSurahStart(n) {
    var t0 = Date.now(), last = -1, steady = 0;
    (function step() {
      if (state.view !== 'detail' || state.openSurah !== n) return;
      var wrap = detailEl.querySelector('.pagewrap');
      if (!wrap) return;
      if (last >= 0 && Math.abs(wrap.scrollTop - last) > 4) return;   /* the reader took over */
      var stable = last === wrap.scrollTop;
      scrollToSurahStart(n);
      last = wrap.scrollTop;
      if (stable) steady++; else steady = 0;
      if (steady < 3 && Date.now() - t0 < 1400) requestAnimationFrame(step);   /* stop once it settles */
    })();
  }
  function openSurah(n) {
    state.openSurah = n;
    state.here = '';
    openPage(surahFirstPage(n));
    scrollToSurahStart(n);
    pinSurahStart(n);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (state.view === 'detail' && state.openSurah === n) { scrollToSurahStart(n); pinSurahStart(n); }
      });
    }
  }
  function scrollToAyah(a) {
    var el = detailEl.querySelector('.ay[data-k$=":' + a + '"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    markAyah(state.surah + ':' + a);
  }
  function openAyah(n, a) {
    state.surah = n; state.ayah = a;
    openPage(pageOfAyah(n + ':' + a), { ayah: a });
    markAyah(n + ':' + a);
  }
  function markAyah(key) {
    var old = detailEl.querySelector('.ay.cur');
    if (old) old.classList.remove('cur');
    if (!key) return;
    var el = detailEl.querySelector('.ay[data-k="' + key + '"]');
    if (el) el.classList.add('cur');
  }
  function back() {
    pause();
    state.view = 'list';
    var wasOpen = !detailEl.classList.contains('hidden');
    if (wasOpen) {
      detailEl.classList.remove('leaving');
      void detailEl.offsetWidth;
      detailEl.classList.add('leaving');
    }
    setTimeout(function () {
      if (state.view !== 'list') return;
      detailEl.classList.add('hidden');
      detailEl.classList.remove('leaving');
      detailEl.innerHTML = '';
    }, wasOpen ? 220 : 0);
    aboutEl.classList.add('hidden');
    document.body.style.overflow = '';
    listEl.classList.remove('hidden');
  }

  /* ------------------------------------------------------------------ audio */
  function pageSurah(p) { var k = pageKeys(p)[0]; return k ? +k.split(':')[0] : 1; }
  function nextAyah(s, a) {
    var su = byNum[s];
    if (!su) return null;
    if (a < su.count) return { s: s, a: a + 1 };
    if (s < surahs.length) return { s: s + 1, a: 1 };
    return null;                                   /* end of the whole mushaf */
  }
  function setPP() { var pp = detailEl.querySelector('#ppBtn'); if (pp) pp.textContent = state.playing ? '❚❚' : '▶'; }
  function setNow(msg) {
    var now = detailEl.querySelector('#now');
    if (!now) return;
    if (msg) { now.textContent = msg; return; }
    if (state.surah && state.ayah) {
      now.innerHTML = (state.playing ? 'العفاسي · ' : 'موقوف · ') +
        '<b>' + esc(byNum[state.surah].ar) + ' ' + ar(state.ayah) + '</b>';
    } else now.textContent = 'العفاسي';
  }
  function refreshResume() {
    var rs = detailEl.querySelector('#rsBtn');
    if (rs) {
      if (saved.s) { rs.classList.remove('hidden'); rs.textContent = 'كمّل من هنا'; }
      else rs.classList.add('hidden');
    }
    var strip = document.getElementById('resumeStrip');
    if (strip) {
      if (saved.s) {
        strip.classList.remove('hidden');
        strip.innerHTML = '<span class="rk">كمّل من فين وقفت</span><span class="rv">' +
          esc(byNum[saved.s].ar) + ' · آية ' + ar(saved.a) + '</span>';
      } else strip.classList.add('hidden');
    }
  }
  function revealAyah(key) {
    var el = detailEl.querySelector('.ay[data-k="' + key + '"]');
    var wrap = detailEl.querySelector('.pagewrap');
    if (!el || !wrap) return;
    var r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    if (r.top >= w.top + 4 && r.bottom <= w.bottom - 4) return;
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }

  /* ---- the sound: buffers decoded ahead, each ayah started at the exact instant
          the one before it stops sounding, so no silence sits between them ---- */
  var AC = window.AudioContext || window.webkitAudioContext;
  var ac = null, master = null;
  var gen = 0, plan = [], nextCursor = null, timers = [], watch = null;
  var cache = {};                                   /* key -> promise of {buf, start, dur} */
  var TRIM = 0.30;                                  /* look at the last 300 ms */
  var FLOOR = Math.pow(10, -45 / 20);               /* -45 dBFS */

  function ensureCtx() {
    if (window.__forceHTMLAudio || !AC) return null;
    if (ac) return ac;
    try {
      try { ac = new AC({ latencyHint: 'playback' }); }   /* a bigger buffer: no underruns while the page renders */
      catch (e) { ac = new AC(); }
      master = ac.createGain();
      master.gain.value = 0.96;                       /* a little headroom, never at 0 dBFS */
      master.connect(ac.destination);
    } catch (e) { ac = null; }
    return ac;
  }
  var FADE = 0.008;                                   /* 8 ms in and out: no click, no audible gap */
  function envelope(g, t, dur) {
    var f = Math.min(FADE, dur / 3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + f);
    g.gain.setValueAtTime(1, t + dur - f);
    g.gain.linearRampToValueAtTime(0, t + dur);
  }
  /* where the sound really starts and really ends inside the file */
  function measure(buf) {
    var sr = buf.sampleRate, len = buf.length, ch = [];
    for (var c = 0; c < buf.numberOfChannels; c++) ch.push(buf.getChannelData(c));
    function loud(i) {
      for (var k = 0; k < ch.length; k++) if (Math.abs(ch[k][i]) > FLOOR) return true;
      return false;
    }
    var head = Math.min(len, Math.round(TRIM * sr)), start = 0, i;
    for (i = 0; i < head; i++) if (loud(i)) { start = i; break; }
    var tail = Math.min(len, Math.round(TRIM * sr)), end = len;
    for (i = len - 1; i >= len - tail; i--) if (loud(i)) { end = i + 1; break; }
    if (end <= start) { start = 0; end = len; }
    var keep = Math.round(0.006 * sr);              /* a hair of a fade, so the cut is clean */
    var startSec = Math.max(0, start - keep) / sr;
    var endSec = Math.min(len, end + keep) / sr;
    return { buf: buf, start: startSec, dur: Math.max(0.02, endSec - startSec),
      rawDur: len / sr, leadCut: startSec, tailCut: len / sr - endSec };
  }
  var audioErrors = [];
  function once(s, a) {
    return fetchAyah(s, a)
      .then(function (ab) { return new Promise(function (res, rej) { ac.decodeAudioData(ab, res, rej); }); })
      .then(function (buf) { return measure(buf); });
  }
  function loadBuf(s, a) {
    var key = s + ':' + a;
    if (cache[key]) return cache[key];
    var tries = 0;
    function attempt() {
      return once(s, a).catch(function (e) {
        tries++;
        if (tries < 3) {
          return new Promise(function (r) { setTimeout(r, 200 * tries); }).then(attempt);
        }
        audioErrors.push({ k: key, err: String(e && e.message || e) });
        if (!have[key] && !navigator.onLine) setNow('ما كاينش إنترنت · نزّل السورة من الإعدادات');
        if (audioErrors.length > 40) audioErrors.shift();
        throw e;
      });
    }
    cache[key] = attempt().catch(function (e) { delete cache[key]; throw e; });
    return cache[key];
  }
  function killSound() {
    gen++;
    timers.forEach(function (t) { clearTimeout(t); });
    timers = [];
    if (watch) { clearTimeout(watch); watch = null; }
    plan.forEach(function (n) { try { n.src.stop(0); } catch (e) {} });
    plan = [];
    nextCursor = null;
  }
  function pump(g) {
    if (g !== gen || !nextCursor || !ac) return;
    var cur = nextCursor, now = ac.currentTime;
    if (cur.startAt - now > 4) {                    /* not yet: check again shortly */
      watch = setTimeout(function () { pump(g); }, 400);
      return;
    }
    loadBuf(cur.s, cur.a).then(function (info) {
      if (g !== gen || !ac) return;
      var t = Math.max(cur.startAt, ac.currentTime + 0.02);
      var src = ac.createBufferSource();
      src.buffer = info.buf;
      var gainNode = ac.createGain();
      src.connect(gainNode);
      gainNode.connect(master);
      envelope(gainNode, t, info.dur);
      src.start(t, info.start, info.dur);
      var endT = t + info.dur;
      plan.push({ s: cur.s, a: cur.a, startAt: t, endAt: endT, src: src,
        tailCut: info.tailCut, leadCut: info.leadCut });
      /* the light goes on the moment the sound is heard, not when the switch is made */
      timers.push(setTimeout(function () { if (g === gen) goAyah(cur.s, cur.a); },
        Math.max(0, (t - ac.currentTime) * 1000)));
      var n = nextAyah(cur.s, cur.a);
      nextCursor = n ? { s: n.s, a: n.a, startAt: endT } : null;
      if (n) pump(g);
      else timers.push(setTimeout(function () { if (g === gen) pause(); },
        Math.max(0, (endT - ac.currentTime) * 1000) + 60));
    }).catch(function (e) {
      if (g !== gen) return;
      audioErrors.push({ k: cur.s + ':' + cur.a, err: 'chain ' + String(e && e.message || e) });
      var n = nextAyah(cur.s, cur.a);
      if (!n) { pause(); return; }
      /* skip the file that would not load and keep going, a beat later */
      nextCursor = { s: n.s, a: n.a, startAt: Math.max(cur.startAt, ac.currentTime + 0.15) };
      timers.push(setTimeout(function () { if (g === gen) goAyah(n.s, n.a); },
        Math.max(0, (nextCursor.startAt - ac.currentTime) * 1000)));
      pump(g);
    });
  }
  function buildOffline(ctx, keys, withFade) {
    var t = 0.05, out = [];
    return keys.reduce(function (chain, k) {
      return chain.then(function () {
        var pr = k.split(':');
        return loadBuf(+pr[0], +pr[1]).then(function (info) {
          var src = ctx.createBufferSource();
          src.buffer = info.buf;
          if (withFade) {
            var g = ctx.createGain();
            src.connect(g); g.connect(ctx.destination);
            envelope(g, t, info.dur);
          } else {
            src.connect(ctx.destination);
          }
          src.start(t, info.start, info.dur);
          out.push({ k: k, at: t, dur: info.dur });
          t += info.dur;
        });
      });
    }, Promise.resolve()).then(function () { return { total: t + 0.05, joins: out }; });
  }
  function startChain(s, a) {
    if (!ac) return false;
    killSound();
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    nextCursor = { s: s, a: a, startAt: ac.currentTime + 0.07 };
    pump(gen);
    return true;
  }

  function play(s, a, keepFollow) {
    if (!byNum[s] || a < 1 || a > byNum[s].count) return;
    state.playing = true; state.surah = s; state.ayah = a;
    if (!keepFollow) state.follow = true;
    state.here = ''; state.openSurah = s;
    writePlace(s, a, state.page);
    setPP(); setNow();
    markAyah(s + ':' + a);
    revealAyah(s + ':' + a);
    if (ensureCtx()) { startChain(s, a); return; }
    au.src = audioURL(s, a);
    var pr = au.play();
    if (pr && pr.catch) pr.catch(function (err) { if (!err || err.name !== 'AbortError') audioFailed(); });
    prefetchNext(s, a);
  }
  /* the plain-browser fallback: the next file is fetched before this one ends */
  function prefetchNext(s, a) {
    var n = nextAyah(s, a);
    if (!n) return;
    try {
      if (!pre) { pre = new Audio(); pre.preload = 'auto'; pre.muted = true; }
      pre.src = audioURL(n.s, n.a);
      pre.load();
    } catch (e) {}
  }
  /* the recitation moved to s:a, whoever moved it */
  function goAyah(s, a) {
    state.playing = true; state.surah = s; state.ayah = a;
    writePlace(s, a, state.page);
    setPP(); setNow();
    var key = s + ':' + a;
    if (pageKeys(state.page).indexOf(key) < 0 && state.follow) {
      turnPage(pageOfAyah(key), true, true);
      state.follow = true;
    } else {
      markAyah(key);
      if (pageKeys(state.page).indexOf(key) >= 0) revealAyah(key);
    }
  }
  function pause() {
    state.playing = false;
    savePlace();
    killSound();
    try { au.pause(); } catch (e) {}
    setPP(); setNow();
  }
  function stop() { pause(); }
  function pauseForBackground() { pause(); return 'ok'; }
  function focusSurah() {
    var ps = pageSurah(state.page);
    if (state.openSurah && state.openSurah !== ps) {
      var keys = pageKeys(state.page);
      for (var i = 0; i < keys.length; i++) if (+keys[i].split(':')[0] === state.openSurah) return state.openSurah;
    }
    return ps;
  }
  function togglePlay() {
    if (state.playing) { pause(); return; }
    var fs = focusSurah();
    if (!byNum[fs]) return;
    var target;
    if (state.surah === fs && state.ayah) target = state.ayah;
    else if (saved.bySurah[fs]) target = saved.bySurah[fs];
    else target = 1;
    if (target > byNum[fs].count) target = 1;
    state.surah = fs; state.ayah = target;
    var key = fs + ':' + target;
    if (pageKeys(state.page).indexOf(key) < 0) turnPage(pageOfAyah(key), true, true);
    play(fs, target);
  }
  function resumeSaved() {
    if (!saved.s || !saved.a) return;
    var key = saved.s + ':' + saved.a, p = pageOfAyah(key);
    state.surah = saved.s; state.ayah = saved.a;
    if (state.view !== 'detail') { openPage(p); setTimeout(function () { play(saved.s, saved.a); }, 60); }
    else { if (p !== state.page) turnPage(p, true, true); play(saved.s, saved.a); }
  }
  var failTimer = null;
  function audioFailed() {
    state.playing = false;
    killSound();
    setPP();
    setNow('تعذر تحميل التلاوة');
    if (failTimer) clearTimeout(failTimer);
    failTimer = setTimeout(function () { failTimer = null; if (!state.playing) setNow(); }, 4000);
  }
  au.addEventListener('error', function () { if (au.getAttribute('src') && !ac) audioFailed(); });
  au.addEventListener('ended', function () {
    if (!state.playing || ac) return;
    var n = nextAyah(state.surah, state.ayah);
    if (!n) { pause(); return; }
    goAyah(n.s, n.a);
    play(n.s, n.a, true);
  });


  /* ------------------------------------------------------------------ offline audio */
  var DB = 'quran4-audio', STORE = 'ayat';
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r;
      try { r = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function idb(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s);
        t.oncomplete = function () { res(out && out.result); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function idbGet(k) { return idb('readonly', function (s) { return s.get(k); }).catch(function () { return null; }); }
  function idbPut(k, v) { return idb('readwrite', function (s) { return s.put(v, k); }); }
  function idbDel(k) { return idb('readwrite', function (s) { return s.delete(k); }); }
  function idbKeys() { return idb('readonly', function (s) { return s.getAllKeys(); }).catch(function () { return []; }); }

  var have = {};                                     /* 's:a' -> true, what is on the phone */
  var dlState = { running: false, done: 0, total: 0, label: '', cancel: false };
  var dlListeners = [];
  function onDownload(fn) { dlListeners.push(fn); }
  function emit() { dlListeners.forEach(function (f) { try { f(dlState); } catch (e) {} }); }
  function loadIndex() { return idbKeys().then(function (keys) { have = {}; (keys || []).forEach(function (k) { have[k] = true; }); return have; }); }
  function surahHave(n) {
    var c = 0;
    for (var a = 1; a <= byNum[n].count; a++) if (have[n + ':' + a]) c++;
    return c;
  }
  function haveAll() { return Object.keys(have).length; }
  function bytesStored() { return Object.keys(have).length; }        /* kept simple: count of ayat */

  function fetchAyah(s, a) {
    var key = s + ':' + a, url = audioURL(s, a);
    return idbGet(key).then(function (ab) {
      if (ab) return ab;                                            /* the phone first */
      return fetch(url, { cache: 'force-cache' }).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.arrayBuffer();
      });
    });
  }
  function downloadOne(s, a) {
    var key = s + ':' + a;
    if (have[key]) return Promise.resolve(true);
    return fetch(audioURL(s, a)).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.arrayBuffer();
    }).then(function (ab) { return idbPut(key, ab); })
      .then(function () { have[key] = true; return true; });
  }
  function downloadList(keys, label) {
    if (dlState.running) return Promise.resolve(false);
    dlState = { running: true, done: 0, total: keys.length, label: label, cancel: false };
    emit();
    var i = 0, failed = 0;
    function step() {
      if (dlState.cancel || i >= keys.length) {
        dlState.running = false; emit();
        return Promise.resolve({ done: dlState.done, failed: failed });
      }
      var k = keys[i++];
      var pr = k.split(':');
      return downloadOne(+pr[0], +pr[1]).then(function () { dlState.done++; })
        .catch(function () { failed++; })
        .then(function () { if (i % 5 === 0) emit(); return step(); });
    }
    return step();
  }
  function keysOfSurah(n) {
    var out = [];
    for (var a = 1; a <= byNum[n].count; a++) out.push(n + ':' + a);
    return out;
  }
  function keysOfAll() {
    var out = [];
    surahs.forEach(function (s) { for (var a = 1; a <= s.count; a++) out.push(s.n + ':' + a); });
    return out;
  }
  function deleteSurah(n) {
    var keys = keysOfSurah(n).filter(function (k) { return have[k]; });
    return Promise.all(keys.map(function (k) { return idbDel(k).then(function () { delete have[k]; }); }))
      .then(function () { emit(); return keys.length; });
  }
  function deleteAll() {
    return Promise.all(Object.keys(have).map(function (k) { return idbDel(k).then(function () { delete have[k]; }); }))
      .then(function () { emit(); return true; });
  }

  /* ------------------------------------------------------------------ settings */
  function fmtSize(b) {
    if (!b) return '٠';
    if (b >= 1073741824) return ar((b / 1073741824).toFixed(2).replace('.', '٫')) + ' جيغا';
    return ar((b / 1048576).toFixed(1).replace('.', '٫')) + ' ميغا';
  }
  function surahBytes(n) { return (D.surahBytes && D.surahBytes[String(n)]) || 0; }
  function remainingBytes(keys) {
    var by = {};
    keys.forEach(function (k) { var s = +k.split(':')[0]; by[s] = (by[s] || 0) + 1; });
    var t = 0;
    for (var s in by) t += surahBytes(+s) * by[s] / byNum[+s].count;
    return Math.round(t);
  }
  function settingsHTML() {
    var h = '<div class="dbar"><button class="bk" id="setBack">← رجوع</button>' +
      '<div class="ttl">الإعدادات</div><button class="bk" id="setSurahs">السور</button></div>' +
      '<div class="set-body">' +
      '<div class="set-card"><h3>التلاوة على الجهاز</h3>' +
      '<p class="set-note">مشاري العفاسي · ١٢٨ كيلوبت. المصحاف كامل ' + fmtSize(D.audioBytes) + '. الملفات كتبقى فالجهاز وتخدم بلا إنترنت.</p>' +
      '<div class="set-row"><button class="set-btn primary" id="dlAll">نزّل المصحاف كامل</button>' +
      '<button class="set-btn" id="dlStop">وقّف</button></div>' +
      '<div class="set-bar"><i id="dlFill"></i></div>' +
      '<div class="set-meta"><span id="dlLabel">ما بدا حتى تنزيل</span><span id="dlCount"></span></div>' +
      '<div class="set-row"><button class="set-btn" id="dlClear">حيّد كلشي</button>' +
      '<span class="set-meta" id="dlHave"></span></div></div>' +
      '<div class="set-list" id="setList"></div></div>';
    return h;
  }
  function renderSettings() {
    var wrap = detailEl.querySelector('#setList');
    if (!wrap) return;
    var h = '';
    surahs.forEach(function (s) {
      var c = surahHave(s.n), all = s.count;
      var state = c === 0 ? 'none' : (c === all ? 'done' : 'part');
      h += '<div class="set-item" data-n="' + s.n + '">' +
        '<span class="si-ord">' + ar(s.n) + '</span>' +
        '<span class="si-nm">' + esc(s.ar) + '</span>' +
        '<span class="si-st ' + state + '">' + (state === 'done' ? 'تنزلت · ' + fmtSize(surahBytes(s.n)) : state === 'part' ? ar(c) + '/' + ar(all) : fmtSize(surahBytes(s.n))) + '</span>' +
        (state === 'done'
          ? '<button class="si-btn del" data-del="' + s.n + '">حيّد</button>'
          : '<button class="si-btn" data-get="' + s.n + '">نزّل</button>') +
        '</div>';
    });
    wrap.innerHTML = h;
    var hv = detailEl.querySelector('#dlHave');
    if (hv) hv.textContent = ar(haveAll()) + ' آية فالجهاز · ' + fmtSize(Object.keys(have).reduce(function (t, k) {
      var s = +k.split(':')[0];
      return t + surahBytes(s) / byNum[s].count;
    }, 0));
  }
  function renderProgress(st) {
    var fill = detailEl.querySelector('#dlFill');
    var lab = detailEl.querySelector('#dlLabel');
    var cnt = detailEl.querySelector('#dlCount');
    if (!fill) return;
    var pct = st.total ? Math.round(st.done * 100 / st.total) : 0;
    fill.style.width = pct + '%';
    if (lab) lab.textContent = st.running ? ('كننزّل · ' + (st.label || '')) : (st.total ? 'سالا' : 'ما بدا حتى تنزيل');
    if (cnt) cnt.textContent = st.total ? ar(st.done) + ' / ' + ar(st.total) : '';
  }
  function openSettings() {
    state.view = 'settings';
    detailEl.innerHTML = settingsHTML();
    detailEl.classList.remove('hidden');
    aboutEl.classList.add('hidden');
    document.body.style.overflow = 'hidden';
    detailEl.querySelector('#setBack').onclick = function () { back(); };
    detailEl.querySelector('#setSurahs').onclick = function () { back(); };
    detailEl.querySelector('#dlAll').onclick = function () {
      if (dlState.running) return;
      var missing = keysOfAll().filter(function (k) { return !have[k]; });
      if (!missing.length) { setNow('كلشي منزّل'); return; }
      var bytes = remainingBytes(missing);
      if (!confirm('تنزيل ' + ar(missing.length) + ' آية · ' + fmtSize(bytes) + '؟')) return;
      downloadList(missing, 'المصحاف').then(function () { renderSettings(); renderProgress(dlState); });
      renderProgress(dlState);
    };
    detailEl.querySelector('#dlStop').onclick = function () { dlState.cancel = true; };
    detailEl.querySelector('#dlClear').onclick = function () {
      if (!confirm('تحيّد كل التلاوة اللي فالجهاز؟')) return;
      deleteAll().then(function () { renderSettings(); renderProgress(dlState); });
    };
    detailEl.querySelector('#setList').onclick = function (e) {
      var el = e.target.closest ? e.target.closest('.si-btn') : null;
      if (!el) return;
      var get = el.getAttribute('data-get'), del = el.getAttribute('data-del');
      if (get) {
        var n = +get;
        downloadList(keysOfSurah(n).filter(function (k) { return !have[k]; }), byNum[n].ar)
          .then(function () { renderSettings(); renderProgress(dlState); });
        renderProgress(dlState);
      } else if (del) {
        deleteSurah(+del).then(function () { renderSettings(); renderProgress(dlState); });
      }
    };
    onDownload(function (st) { renderProgress(st); });
    renderSettings();
    renderProgress(dlState);
  }

  /* ------------------------------------------------------------------ about */
  function openAbout() {
    state.view = 'about';
    aboutEl.innerHTML =
      '<div class="dbar"><button class="bk" id="aback">← رجوع</button><div class="ttl">عن التطبيق</div></div>' +
      '<div class="about-body">' +
      '<h2>القرآن الكريم</h2>' +
      '<p>المصحف الشريف كامل: ١١٤ سورة و٦٢٣٦ آية، مقسّمة على ٨٦٦ صفحة بنفس ترقيم الطبعة المطبوعة.</p>' +
      '<h3>النص</h3><ul><li>النص العثماني من تنزيل Quran.com، مقابَل بآية بآية على Tanzil Uthmani: صفر فرق.</li>' +
      '<li>ما تبدّلش فيه حتى حرف من بعد المقارنة.</li></ul>' +
      '<h3>الخط</h3><ul><li>KFGQPC Uthmani Hafs v3.0 لنص القرآن.</li><li>Cairo للواجهة، El Messiri لأسماء السور.</li></ul>' +
      '<h3>التلاوة</h3><ul><li>مشاري راشد العفاسي، آية بآية.</li></ul>' +
      '<div class="foot">صنعة من طرف Kamal Aboualwafaee</div>' +
      '</div>';
    aboutEl.classList.remove('hidden');
    detailEl.classList.add('hidden');
    document.body.style.overflow = 'hidden';
    aboutEl.querySelector('#aback').onclick = back;
  }
  document.getElementById('infoBtn').onclick = openAbout;

  /* the place kept from last time: open its page and mark the ayah */
  function restorePlace() {
    if (!saved.s || !saved.a) return false;
    var key = saved.s + ':' + saved.a;
    var p = saved.page && pageKeys(saved.page).indexOf(key) >= 0 ? saved.page : pageOfAyah(key);
    state.surah = saved.s; state.ayah = saved.a; state.openSurah = saved.s;
    openPage(p);
    state.here = key;
    markHere(key);
    setPP(); setNow();
    return true;
  }
  function markHere(key) {
    var el = detailEl.querySelector('.ay[data-k="' + key + '"]');
    if (el) el.classList.add('here');
    var bar = detailEl.querySelector('.dbar');
    if (bar && !bar.querySelector('.here')) {
      var chip = document.createElement('span');
      chip.className = 'here';
      chip.textContent = 'كمّل من هنا';
      bar.insertBefore(chip, bar.querySelector('.ttl'));
    }
  }
  window.appBack = function () {
    if (state.view !== 'list') { back(); return 'closed'; }
    return 'none';
  };
  window.__app = {
    state: state,
    openPage: openPage,
    openAyah: openAyah,
    openSurah: openSurah,
    turnPage: turnPage,
    pageKeys: pageKeys,
    pageOfAyah: pageOfAyah,
    play: play,
    pause: pause,
    togglePlay: togglePlay,
    resumeSaved: resumeSaved,
    goAyah: goAyah,
    restorePlace: restorePlace,
    openSettings: openSettings,
    downloadSurah: function (n) { return downloadList(keysOfSurah(n), byNum[n].ar); },
    downloadAll: function () { return downloadList(keysOfAll().filter(function (k) { return !have[k]; }), 'all'); },
    deleteSurah: deleteSurah,
    deleteAll: deleteAll,
    dlState: function () { return { running: dlState.running, done: dlState.done, total: dlState.total, label: dlState.label }; },
    haveCount: function () { return haveAll(); },
    surahHave: surahHave,
    reloadIndex: loadIndex,
    pauseForBackground: pauseForBackground,
    saved: function () { return saved; },
    prefetched: function () { return pre ? pre.src : ''; },
    audioMode: function () { return ac ? 'webaudio' : 'html'; },
    fontLevel: function () { return fsLevel; },
    fontSizes: function () { return FS.slice(); },
    setFontLevel: function (n) { fsLevel = Math.min(FS.length - 1, Math.max(0, n)); applyFont(); try { localStorage.setItem(fsKey, String(fsLevel)); } catch (e) {} },
    audioClock: function () { return ac ? ac.currentTime : 0; },
    audioPlan: function () { return plan.map(function (n) { return { s: n.s, a: n.a, startAt: n.startAt, endAt: n.endAt, tailCut: n.tailCut, leadCut: n.leadCut }; }); },
    audioNext: function () { return nextCursor; },
    audioLoad: function (s, a) { ensureCtx(); return loadBuf(s, a).then(function (i) { return { start: i.start, dur: i.dur, rate: i.buf.sampleRate }; }); },
    audioBuildOffline: function (ctx, keys, withFade) { return buildOffline(ctx, keys, withFade); },
    audioFade: function () { return FADE; },
    audioErrors: function () { return audioErrors.slice(); },
    audioDebug: function () { return { gen: gen, plan: plan.length, next: nextCursor, ac: !!ac, state: ac ? ac.state : null, cache: Object.keys(cache).length }; },
    audioTap: function () {
      ensureCtx();
      if (!ac || !master || window.__tap) return false;
      var sp = ac.createScriptProcessor(512, 1, 1);
      var mute = ac.createGain(); mute.gain.value = 0;
      window.__audioTrace = [];
      sp.onaudioprocess = function (e) {
        var d = e.inputBuffer.getChannelData(0), sum = 0;
        for (var i = 0; i < d.length; i++) sum += d[i] * d[i];
        window.__audioTrace.push({ t: ac.currentTime, rms: Math.sqrt(sum / d.length) });
      };
      master.connect(sp); sp.connect(mute); mute.connect(ac.destination);
      window.__tap = sp;
      return true;
    },
    back: back,
    count: function () { return surahs.length; }
  };

  document.addEventListener('pagehide', savePlace);
  document.addEventListener('visibilitychange', function () { if (document.hidden) savePlace(); });
  var stripEl = document.getElementById('resumeStrip');
  if (stripEl) stripEl.onclick = function () { resumeSaved(); };
  loadIndex().then(function () { refreshResume(); });
  renderList('');
  if (saved.s && saved.a) restorePlace();
})();
