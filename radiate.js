// The headline behaves as if lit by a lamp: letters near the light grow wide
// and heavy, letters further away narrow. The light sweeps in once on load,
// then follows the pointer. Without JavaScript the headline is plain text.
(() => {
  const headline = document.querySelector('.headline');
  const text = headline.textContent.trim();
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // Screen readers get the label; the split letters are hidden from them.
  headline.setAttribute('aria-label', text);
  const wrapper = document.createElement('span');
  wrapper.className = 'headline-text';
  wrapper.setAttribute('aria-hidden', 'true');
  text.split(' ').forEach((word, i) => {
    if (i) wrapper.append(' ');
    const span = document.createElement('span');
    for (const char of word) {
      const letter = document.createElement('i');
      letter.textContent = char;
      span.append(letter);
    }
    wrapper.append(span);
  });
  headline.replaceChildren(wrapper);

  const letters = [...wrapper.querySelectorAll('i')];
  let rows = [];
  const light = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  let frame = 0;

  // Letter positions are measured once, evenly set, so that resizing letters
  // never feeds back into the distances.
  function measure() {
    letters.forEach(l => { l.style.fontVariationSettings = ''; });
    const byTop = new Map();
    for (const l of letters) {
      const top = l.parentElement.offsetTop;
      const item = { l, x: l.offsetLeft + l.offsetWidth / 2, y: top + l.offsetHeight / 2 };
      byTop.set(top, [...(byTop.get(top) || []), item]);
    }
    rows = [...byTop.values()];
  }

  function paint() {
    const reach = headline.offsetWidth * 0.24;
    for (const row of rows) {
      const lit = row.map(p => {
        const d = Math.hypot(p.x - light.x, p.y - light.y) / reach;
        return Math.exp(-d * d);
      });
      const mean = lit.reduce((a, b) => a + b, 0) / lit.length;
      // Balance around the mean so every row keeps roughly the same length.
      const spread = lit.map(v => v - mean);
      const scale = Math.min(75, 50 / Math.max(...spread.map(Math.abs), 0.01));
      row.forEach((p, i) => {
        const s = spread[i] * scale;
        p.l.style.fontVariationSettings =
          `"wdth" ${(100 + s).toFixed(1)}, "wght" ${(750 + s * 3).toFixed(0)}`;
      });
    }
  }

  function tick() {
    light.x += (target.x - light.x) * 0.09;
    light.y += (target.y - light.y) * 0.09;
    paint();
    const moving = Math.hypot(target.x - light.x, target.y - light.y) > 0.5;
    frame = moving ? requestAnimationFrame(tick) : 0;
  }

  function moveTo(x, y) {
    target.x = x;
    target.y = y;
    if (still.matches) {
      Object.assign(light, target);
      paint();
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  }

  const rest = () => moveTo(
    headline.offsetLeft + headline.offsetWidth * 0.62,
    headline.offsetTop + headline.offsetHeight * 0.5
  );

  document.fonts.load('750 100px Anybody').finally(() => {
    measure();
    light.x = headline.offsetLeft;
    light.y = headline.offsetTop;
    rest();

    let width = innerWidth;
    addEventListener('resize', () => {
      // Phones fire resize when the address bar hides; only width matters.
      if (innerWidth === width) return;
      width = innerWidth;
      measure();
      rest();
      paint();
    });

    const banner = document.querySelector('.banner');
    banner.addEventListener('pointermove', e => {
      if (still.matches) return;
      const box = headline.getBoundingClientRect();
      moveTo(e.clientX - box.left + headline.offsetLeft, e.clientY - box.top + headline.offsetTop);
    });
    banner.addEventListener('pointerleave', rest);
  });
})();
