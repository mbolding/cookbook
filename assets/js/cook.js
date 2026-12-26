// Cooking tools for recipe pages: change the servings or loaf size, tick things off, and a
// cooking mode with bigger text that keeps the screen awake.
(function() {
  var recipe = document.querySelector('.recipe-detail');
  var meta = recipe && recipe.querySelector('.recipe-meta');
  if (!meta) return;

  var ingredients = Array.from(recipe.querySelectorAll('.recipe-section ul > li'));
  var steps = Array.from(recipe.querySelectorAll('.recipe-section ol > li'));

  /* ---------- Changing the servings ---------- */

  var FRACTIONS = [[0, ''], [1 / 8, '1/8'], [1 / 6, '1/6'], [1 / 4, '1/4'], [1 / 3, '1/3'], [3 / 8, '3/8'], [1 / 2, '1/2'],
    [5 / 8, '5/8'], [2 / 3, '2/3'], [3 / 4, '3/4'], [7 / 8, '7/8'], [1, '']];
  var METRIC = /^\s*(g|kg|ml|liters?)\b/i;
  var SPOONS = /^(\s*)(cups?|tbsp)\b/i;
  // One number: "1 1/2", "3/4", "1.5" or "2", but not the 00 in "'00' flour" or a temperature
  var NUMBER = /(?<!['\d.\/])(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)(?![\d'°])/g;
  var PLURALS = [['cup', 'cups'], ['clove', 'cloves'], ['can', 'cans'], ['sprig', 'sprigs'], ['slice', 'slices'],
    ['stalk', 'stalks'], ['head', 'heads'], ['packet', 'packets'], ['strip', 'strips'], ['sheet', 'sheets'],
    ['square', 'squares'], ['liter', 'liters'], ['stick', 'sticks'], ['leaf', 'leaves'], ['yolk', 'yolks'],
    ['egg', 'eggs'], ['onion', 'onions'], ['carrot', 'carrots'], ['shallot', 'shallots'], ['lemon', 'lemons'],
    ['lime', 'limes'], ['orange', 'oranges'], ['potato', 'potatoes'], ['parsnip', 'parsnips'], ['turnip', 'turnips'],
    ['pepper', 'peppers'], ['tomato', 'tomatoes'], ['cucumber', 'cucumbers'], ['avocado', 'avocados'],
    ['apple', 'apples'], ['banana', 'bananas'], ['bagel', 'bagels'], ['baguette', 'baguettes'], ['scallion', 'scallions'],
    ['breast', 'breasts'], ['fillet', 'fillets'], ['thigh', 'thighs'], ['shank', 'shanks'], ['tortilla', 'tortillas'],
    ['pomegranate', 'pomegranates']];

  function parse(number) {
    return number.trim().split(/\s+/).reduce(function(sum, part) {
      var pieces = part.split('/');
      return sum + (pieces[1] ? pieces[0] / pieces[1] : Number(part));
    }, 0);
  }

  function nearestFraction(rest) {
    return FRACTIONS.reduce(function(best, f) {
      return Math.abs(f[0] - rest) < Math.abs(best[0] - rest) ? f : best;
    });
  }

  // How far off a cup or spoon measure would be after rounding, as a share of the amount
  function roundingError(value) {
    var rest = value - Math.floor(value + 1e-9);
    return Math.abs(nearestFraction(rest)[0] - rest) / value;
  }

  // Nobody has a 1/12 cup measure, so small amounts move to tablespoons, then teaspoons
  function convertSpoons(value, unit) {
    if (/^cup/i.test(unit) && (value < 0.24 || (value < 1 && roundingError(value) > 0.05))) {
      value *= 16;
      unit = 'tbsp';
    }
    if (/^tbsp/i.test(unit) && value < 0.99 && Math.abs(value - 0.5) > 0.01) {
      value *= 3;
      unit = 'tsp';
    }
    return { value: value, unit: unit };
  }

  function format(value, metric) {
    if (metric) {
      var places = value >= 10 ? 1 : value >= 1 ? 10 : 100;
      return String(Math.round(value * places) / places);
    }
    var whole = Math.floor(value + 1e-9);
    var nearest = nearestFraction(value - whole);
    if (nearest[0] === 1) whole++;
    if (!whole && !nearest[1]) return String(Math.round(value * 100) / 100); // tiny, e.g. 0.06
    return [whole || '', nearest[1]].filter(Boolean).join(' ');
  }

  // "1 onion" becomes "2 onions", and the other way round. Only looks as far as the
  // first comma or bracket, and stops at the first word it knows.
  function matchNoun(text, value) {
    var from = value > 1 ? 0 : 1;
    var phrase = text.match(/^[^,;()]*/)[0];
    var words = phrase.split(/(\s+)/);
    for (var i = 0; i < words.length; i++) {
      if (/^(tbsp|tsp|oz|g|kg|ml|of|with)$/i.test(words[i])) break;
      var pair = PLURALS.find(function(p) { return p.includes(words[i].toLowerCase()); });
      if (!pair) continue;
      // In "1 egg yolk" and "1 lemon slice" the second word is the one that changes
      var next = (words[i + 2] || '').toLowerCase();
      if (PLURALS.some(function(p) { return p.includes(next); })) continue;
      if (words[i].toLowerCase() === pair[from]) {
        var other = pair[1 - from];
        words[i] = words[i][0] === words[i][0].toUpperCase() ? other[0].toUpperCase() + other.slice(1) : other;
      }
      break;
    }
    return words.join('') + text.slice(phrase.length);
  }

  function scaleText(text, factor, line) {
    if (factor === 1) return text;
    var parts = [];
    var last = 0;
    text.replace(NUMBER, function(number, _, at) {
      var before = text.slice(0, at);
      var after = text.slice(at + number.length);
      var inBrackets = before.lastIndexOf('(') > before.lastIndexOf(')');
      // The size of one can or fillet stays the same: "2 cans (400g)", "(about 150g each)"
      if (inBrackets && (/\bcans?\b/i.test(line) || /\beach\b/.test(after.split(')')[0]))) return;
      var value = parse(number) * factor;
      var spoon = after.match(SPOONS);
      parts.push({ text: text.slice(last, at) });
      last = at + number.length;
      if (spoon) {
        var converted = convertSpoons(value, spoon[2]);
        parts.push({ value: converted.value }, { text: spoon[1] + converted.unit });
        last += spoon[0].length;
      } else {
        parts.push({ value: value, metric: METRIC.test(after) });
      }
    });
    parts.push({ text: text.slice(last) });
    return parts.map(function(part, i) {
      if ('value' in part) return format(part.value, part.metric);
      return i && 'value' in parts[i - 1] ? matchNoun(part.text, parts[i - 1].value) : part.text;
    }).join('');
  }

  // Remember every piece of ingredient text as written, so scaling never builds on scaling
  var written = [];
  ingredients.forEach(function(li) {
    var walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      written.push({ node: walker.currentNode, text: walker.currentNode.data, line: li.textContent });
    }
  });

  var yieldTag = Array.from(meta.children).find(function(el) { return /^(Serves|Makes):? \d+/.test(el.textContent); });
  var yieldParts = yieldTag ? yieldTag.textContent.match(/^(Serves|Makes):? (\d+)(.*)$/) : null;
  var base = yieldParts ? Number(yieldParts[2]) : 1;
  var stepSize = !yieldParts ? 0.5 : base > 8 ? base / 4 : 1;
  var amount = base;

  function setAmount(value) {
    amount = value;
    var factor = amount / base;
    written.forEach(function(piece) { piece.node.data = scaleText(piece.text, factor, piece.line); });
    if (yieldParts) {
      output.textContent = yieldParts[1] + ' ' + amount + yieldParts[3];
    } else {
      output.textContent = format(amount) + (amount > 1 ? ' batches' : ' batch');
    }
    less.disabled = amount - stepSize <= 0;
    more.disabled = amount >= base * 10;
    scaleNote.textContent = factor === 1 ? '' :
      'The ingredients are adjusted. Amounts, pan sizes and times in the steps are still for ' +
      (yieldParts ? 'the original ' + base : 'one batch') + '.';
  }

  /* ---------- Changing the size of a bread machine loaf ---------- */

  // A bread machine recipe lists its sizes on the meta line, and gives the tested amounts
  // for each: <span data-amounts="1 cup|2 cups|3 cups">2 cups</span>. They aren't simply
  // scaled, because the yeast and salt don't grow in step with the flour.
  var SIZE_KEY = 'cookbook-loaf-size';
  var sizes = meta.dataset.sizes ? meta.dataset.sizes.split('|') : null;
  var sizeButtons = [];

  function setSize(size) {
    recipe.querySelectorAll('[data-amounts]').forEach(function(el) {
      el.textContent = el.dataset.amounts.split('|')[sizes.indexOf(size)];
    });
    sizeButtons.forEach(function(el) {
      el.setAttribute('aria-pressed', String(el.textContent === size));
    });
  }

  function savedSize() {
    try {
      var saved = localStorage.getItem(SIZE_KEY);
      return sizes.includes(saved) ? saved : meta.dataset.size;
    } catch (err) {
      return meta.dataset.size;
    }
  }

  function chooseSize(size) {
    setSize(size);
    try { localStorage.setItem(SIZE_KEY, size); } catch (err) { /* it just won't be remembered */ }
  }

  /* ---------- Ticking things off ---------- */

  var STORAGE_KEY = 'cookbook-ticks:' + location.pathname.replace(/\.html$/, '');
  var KEEP_FOR = 12 * 60 * 60 * 1000; // ticks from yesterday's dinner are gone

  function readTicks() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved && Date.now() - saved.time < KEEP_FOR ? saved.ticks : [];
    } catch (err) {
      return [];
    }
  }

  function saveTicks() {
    var ticks = boxes.map(function(box) { return box.checked; });
    clear.hidden = !ticks.includes(true);
    try {
      if (clear.hidden) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify({ time: Date.now(), ticks: ticks }));
    } catch (err) { /* storage is full or blocked: the ticks still work until the page closes */ }
  }

  var boxes = ingredients.concat(steps).map(function(li) {
    var label = document.createElement('label');
    var box = document.createElement('input');
    var text = document.createElement('span');
    box.type = 'checkbox';
    box.className = 'tick';
    text.append.apply(text, Array.from(li.childNodes));
    label.append(box, text);
    li.append(label);
    box.addEventListener('change', saveTicks);
    return box;
  });

  /* ---------- Cooking mode ---------- */

  var cooking = false;
  var lock = null;

  // The browser drops the lock whenever the page is hidden, so this runs again on return
  function keepAwake() {
    if (!cooking || lock || document.visibilityState !== 'visible') return;
    if (!navigator.wakeLock) {
      awakeNote.textContent = 'This browser can’t keep the screen on.';
      return;
    }
    navigator.wakeLock.request('screen').then(function(granted) {
      if (!cooking) return granted.release();
      lock = granted;
      awakeNote.textContent = 'The screen will stay on.';
      granted.addEventListener('release', function() { if (lock === granted) lock = null; });
    }).catch(function() {
      awakeNote.textContent = 'The screen may turn off, the phone didn’t allow keeping it on. Battery saver can cause this.';
    });
  }

  function setCooking(on) {
    cooking = on;
    document.body.classList.toggle('cooking', on);
    start.textContent = on ? 'Done cooking' : 'Start cooking';
    awakeNote.textContent = '';
    if (on) {
      keepAwake();
      bar.scrollIntoView({ block: 'start' });
    } else if (lock) {
      lock.release();
      lock = null;
    }
  }

  /* ---------- The bar of buttons ---------- */

  function button(text, className, onClick) {
    var el = document.createElement('button');
    el.type = 'button';
    el.textContent = text;
    el.className = className;
    el.addEventListener('click', onClick);
    return el;
  }

  function note() {
    var el = document.createElement('p');
    el.className = 'cook-note';
    el.setAttribute('role', 'status');
    return el;
  }

  var start = button('Start cooking', 'cook-start', function() { setCooking(!cooking); });
  var less = button('−', 'less', function() { setAmount(amount - stepSize); });
  var more = button('+', 'more', function() { setAmount(amount + stepSize); });
  less.setAttribute('aria-label', 'Make less');
  more.setAttribute('aria-label', 'Make more');
  var output = document.createElement('output');
  var servings = document.createElement('div');
  servings.className = 'servings';
  if (sizes) {
    sizeButtons = sizes.map(function(size) {
      return button(size, '', function() { chooseSize(size); });
    });
    var sizeLabel = document.createElement('span');
    sizeLabel.textContent = 'Bread machine size';
    servings.classList.add('loaf-sizes');
    servings.setAttribute('role', 'group');
    servings.setAttribute('aria-label', 'Bread machine size');
    servings.append.apply(servings, [sizeLabel].concat(sizeButtons));
  } else {
    servings.append(less, output, more);
  }
  var clear = button('Clear ticks', 'clear', function() {
    boxes.forEach(function(box) { box.checked = false; });
    saveTicks();
  });
  var scaleNote = note();
  var awakeNote = note();
  var bar = document.createElement('div');
  bar.className = 'cook-bar';
  bar.append(start, servings, clear, awakeNote, scaleNote);
  meta.after(bar);

  // The servings buttons take over from the "Serves: 4" tag
  if (yieldTag && !sizes) yieldTag.remove();
  recipe.classList.add('has-ticks');
  var description = recipe.querySelector('.recipe-section');
  if (description && !description.querySelector('li')) description.classList.add('recipe-description');

  var saved = readTicks();
  boxes.forEach(function(box, i) { box.checked = !!saved[i]; });
  saveTicks();
  if (sizes) setSize(savedSize());
  else setAmount(base);
  document.addEventListener('visibilitychange', keepAwake);
})();
