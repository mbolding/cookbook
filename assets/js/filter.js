// Category tiles, category buttons and search box for the homepage.
// The front page shows only the tiles. The recipes appear for a category (#bread),
// for #all, or as soon as something is typed in the search box.
(function() {
  document.addEventListener('DOMContentLoaded', function() {
    var filterBar = document.getElementById('filter-bar');
    var grid = document.getElementById('recipe-grid');
    var countEl = document.getElementById('recipe-count');
    var search = document.getElementById('recipe-search');

    if (!filterBar || !grid || !search) return;

    var buttons = filterBar.querySelectorAll('[data-filter]');
    var root = document.documentElement;
    var category = 'all';
    var frontScroll = 0; // where the tiles were scrolled to, for coming back

    // Lowercase, without accents, so "gruyere" finds "Gruyère"
    function plain(text) {
      return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }

    function categoryName(name) {
      return filterBar.querySelector('[data-filter="' + name + '"]').textContent.trim();
    }

    // What the search looks through: name, description, category and ingredients.
    // The ingredients are put on each card by update_site.py.
    var cards = Array.from(grid.querySelectorAll('.recipe-card')).map(function(el) {
      return {
        el: el,
        category: el.dataset.category,
        text: ' ' + plain([
          el.querySelector('h2').textContent,
          el.querySelector('p').textContent,
          categoryName(el.dataset.category),
          el.dataset.ingredients || ''
        ].join(' ')).replace(/[^a-z0-9]+/g, ' ')
      };
    });

    function update(animate) {
      var query = search.value.trim();
      // Every word has to start a word on the card, so "ham" doesn't find "graham"
      var words = plain(query).split(/[^a-z0-9]+/).filter(Boolean);
      var shown = 0;

      cards.forEach(function(card) {
        var match = (category === 'all' || card.category === category) &&
          words.every(function(word) { return card.text.includes(' ' + word); });
        card.el.style.display = match ? '' : 'none';
        if (match && animate) {
          card.el.style.animation = 'none';
          card.el.offsetHeight; // trigger reflow, so the entrance animation runs again
          card.el.style.animation = 'cardFadeIn 0.5s var(--ease-out) ' + shown * 0.025 + 's both';
        } else {
          card.el.style.animation = 'none';
        }
        if (match) shown++;
      });

      showCount(shown, query);
    }

    function showCount(shown, query) {
      var all = category === 'all' && !query;
      var number = document.createElement('strong');
      number.textContent = shown;
      countEl.replaceChildren(
        all ? 'Showing all ' : 'Showing ',
        number,
        (category === 'all' ? '' : ' ' + categoryName(category)) +
          ' recipe' + (shown === 1 ? '' : 's') +
          (query ? ' for “' + query + '”' : '')
      );
      if (query && category !== 'all') {
        var everywhere = document.createElement('a');
        everywhere.href = '#all';
        everywhere.textContent = 'Search all recipes';
        countEl.append(' · ', everywhere);
      }
    }

    // The part of the address after #, if it names a category or all
    function addressView() {
      var name = location.hash.slice(1);
      return Array.from(buttons).some(function(btn) { return btn.dataset.filter === name; }) ? name : '';
    }

    function show(animate) {
      var view = addressView();
      history.replaceState({ search: search.value }, '');
      var front = !view && !search.value.trim();
      category = view || 'all';
      if (!front) update(animate); // before the cards show, so only the right photos load
      root.classList.toggle('front', front);
      root.classList.remove('waiting');
      buttons.forEach(function(btn) {
        var active = btn.dataset.filter === category;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active);
        // On a phone the buttons are one sideways-scrolling row
        if (active) filterBar.scrollLeft = btn.offsetLeft - (filterBar.clientWidth - btn.offsetWidth) / 2;
      });
      return front;
    }

    document.querySelectorAll('.category-tile').forEach(function(tile) {
      var name = tile.getAttribute('href').slice(1);
      var count = cards.filter(function(card) { return card.category === name; }).length;
      tile.querySelector('.category-count').textContent = count + (count === 1 ? ' recipe' : ' recipes');
    });
    document.getElementById('total-count').textContent = cards.length;

    document.getElementById('category-tiles').addEventListener('click', function() {
      frontScroll = window.scrollY;
    });

    // The Categories link starts over, so it clears the search too
    filterBar.querySelector('.filter-home').addEventListener('click', function(event) {
      event.preventDefault();
      search.value = '';
      frontScroll = 0;
      if (location.hash) location.hash = '';
      else {
        show(false);
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    });

    // Switching category replaces the address, so Back always returns to the tiles
    buttons.forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (addressView() === btn.dataset.filter) return;
        location.replace('#' + btn.dataset.filter);
      });
    });

    window.addEventListener('hashchange', function() {
      var front = show(true);
      window.scrollTo({ top: front ? frontScroll : 0, behavior: 'instant' });
    });

    search.addEventListener('input', function() { show(false); });
    // Enter puts the phone's keyboard away, so the results can be seen
    search.addEventListener('keydown', function(event) {
      if (event.key === 'Enter') search.blur();
    });

    // Coming back from a recipe brings the search back too
    if (history.state && history.state.search) search.value = history.state.search;
    show(false);
  });
})();
