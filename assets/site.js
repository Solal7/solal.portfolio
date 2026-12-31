(function () {
  'use strict';

  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fr = document.documentElement.lang === 'fr';
  var MOVE = 'cubic-bezier(.65,0,.35,1)';
  var OUT = 'cubic-bezier(.16,1,.3,1)';

  /* Language. vercel.json picks French for visitors in France. A click on EN or FR
     arrives as ?lang=..., which is remembered for a year and wins from then on.
     The address goes back to "/", so a copied link greets each reader in their own language. */
  (function () {
    var q = new URLSearchParams(location.search);
    var chosen = q.get('lang');
    if (chosen === 'en' || chosen === 'fr') {
      document.cookie = 'lang=' + chosen + '; path=/; max-age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    }
    if (chosen || q.has('auto')) {
      try { history.replaceState(null, '', '/' + location.hash); } catch (e) { /* the address stays as it is */ }
    }
  })();

  /* A highlight that slides from one item to the next, from wherever it is now */
  function glide(box, item, how) {
    var g = box.querySelector('.glide');
    if (!g) {
      g = document.createElement(box.tagName === 'UL' ? 'li' : 'span');
      g.className = 'glide';
      g.setAttribute('aria-hidden', 'true');
      if (box.getAttribute('role') === 'tablist') g.setAttribute('role', 'presentation');
      box.insertBefore(g, box.firstChild);
      how = 'set';
    }
    var b = box.getBoundingClientRect();
    var t = item.getBoundingClientRect();
    var from = g.getBoundingClientRect();
    g.style.width = t.width + 'px';
    g.style.height = t.height + 'px';
    g.style.transform = 'translate(' + (t.left - b.left) + 'px,' + (t.top - b.top) + 'px)';
    g.getAnimations().forEach(function (a) { if (a.id === 'glide') a.cancel(); });
    if (how === 'set' || calm.matches || !from.width) return;
    g.animate([
      { transform: 'translate(' + (from.left - b.left) + 'px,' + (from.top - b.top) + 'px) scale(' + from.width / t.width + ',' + from.height / t.height + ')' },
      { transform: g.style.transform }
    ], { id: 'glide', duration: 220, easing: MOVE });
  }

  /* Header links */
  var menu = document.querySelector('.top nav ul');
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var inside = false;
    all('a', menu).forEach(function (a) {
      a.addEventListener('pointerenter', function () {
        glide(menu, a, inside ? 'move' : 'set');
        menu.querySelector('.glide').style.opacity = 1;
        inside = true;
      });
    });
    menu.addEventListener('pointerleave', function () {
      inside = false;
      var g = menu.querySelector('.glide');
      if (g) g.style.opacity = 0;
    });
  }

  /* Tabs. Without JavaScript every panel stays visible. */
  all('[role="tablist"]').forEach(function (list) {
    var tabs = all('[role="tab"]', list);
    var panel = function (t) { return document.getElementById(t.getAttribute('aria-controls')); };
    function show(tab, focus, how) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panel(t).hidden = !on;
      });
      glide(list, tab, how);
      if (focus) tab.focus();
    }
    list.hidden = false;
    tabs.forEach(function (t, i) {
      panel(t).setAttribute('role', 'tabpanel');
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        show(tabs[(to + tabs.length) % tabs.length], true, 'set');
      });
    });
    show(tabs[0], false, 'set');
    new ResizeObserver(function () { glide(list, list.querySelector('[aria-selected="true"]'), 'set'); }).observe(list);
  });

  /* City Pretty ranking */
  var rows = all('.row');
  var readout = document.getElementById('readout');
  rows.forEach(function (row) {
    row.addEventListener('click', function () {
      rows.forEach(function (r) { r.setAttribute('aria-pressed', String(r === row)); });
      readout.textContent = row.dataset.say;
    });
  });
  /* The page's one unprompted animation: the five bars grow the first time they are seen.
     They are drawn at full length before that, so nothing is hidden if it never runs. */
  if (!calm.matches && 'IntersectionObserver' in window) {
    var once = new IntersectionObserver(function (seen) {
      if (!seen[0].isIntersecting) return;
      once.disconnect();
      all('.fill').forEach(function (f, i) {
        f.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 650, delay: i * 60, easing: OUT, fill: 'backwards' });
      });
    }, { threshold: 0.35 });
    once.observe(document.getElementById('rows'));
  }

  /* Demos: the real sites, loaded only when someone asks for them */
  var agental = 'https://www.agental.co/' + (fr ? 'fr' : 'en') + '/demo/';
  var demos = {
    agental: ['Agental', [
      [fr ? 'Artistes' : 'Performers', agental + 'talents'],
      [fr ? 'Agences' : 'Agencies', agental + 'agencies'],
      [fr ? 'Casting' : 'Casting teams', agental + 'casting']]],
    city: ['City Pretty', [['', 'https://city-pretty.vercel.app/']]],
    island: ['Electric Island', [
      [fr ? 'Simulateur' : 'Simulator', 'https://electric-island-vert.vercel.app/#sim'],
      [fr ? 'Interrupteur 3D' : '3D switch', 'https://electric-island-team-model.vercel.app/']]],
    friendly: ['Friendly Neighborhood', [
      [fr ? 'Incendie' : 'Fire replay', 'https://friendly-neighborhood.vercel.app/#replay'],
      [fr ? 'Vanne' : 'Valve', 'https://friendly-neighborhood.vercel.app/mechanism/']]]
  };
  var player = document.getElementById('player');
  var screen = player.querySelector('.screen');
  var views = player.querySelector('.views');
  var note = document.getElementById('pl-note');
  var open = document.getElementById('pl-open');
  var timer;

  function clear() {
    clearTimeout(timer);
    var old = screen.querySelector('iframe');
    if (old) old.remove();
  }
  function blocked() {
    clear();
    note.textContent = player.dataset.blocked;
  }
  function load(name, url) {
    clear();
    note.textContent = player.dataset.loading;
    open.href = url;
    var f = document.createElement('iframe');
    f.title = name;
    f.allow = 'fullscreen';
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
    f.addEventListener('load', function () { clearTimeout(timer); f.classList.add('ready'); });
    f.src = url;
    timer = setTimeout(blocked, 20000);
    screen.appendChild(f);
  }
  function play(key) {
    var demo = demos[key];
    document.getElementById('pl-title').textContent = demo[0];
    views.textContent = '';
    if (demo[1].length > 1) {
      demo[1].forEach(function (v, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = v[0];
        b.setAttribute('aria-pressed', String(i === 0));
        b.addEventListener('click', function () {
          if (b.getAttribute('aria-pressed') === 'true') return;
          all('button', views).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
          load(demo[0] + ', ' + v[0], v[1]);
        });
        views.appendChild(b);
      });
    }
    player.showModal();
    document.body.classList.add('locked');
    load(demo[0], demo[1][0][1]);
  }
  all('[data-demo]').forEach(function (b) {
    b.addEventListener('click', function () { play(b.dataset.demo); });
  });
  document.getElementById('pl-close').addEventListener('click', function () { player.close(); });
  player.addEventListener('click', function (e) { if (e.target === player) player.close(); });
  player.addEventListener('close', function () { clear(); document.body.classList.remove('locked'); });
  document.addEventListener('securitypolicyviolation', function (e) {
    if (/frame-src|child-src/.test(e.effectiveDirective) && player.open) blocked();
  });
})();
