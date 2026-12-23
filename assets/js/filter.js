// Category buttons and search box for the homepage recipe grid
(function() {
  document.addEventListener('DOMContentLoaded', function() {
    var filterBar = document.getElementById('filter-bar');
    var grid = document.getElementById('recipe-grid');
    var countEl = document.getElementById('recipe-count');
    var search = document.getElementById('recipe-search');

    if (!filterBar || !grid || !search) return;

    var buttons = filterBar.querySelectorAll('.filter-btn');
    var category = 'all';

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
    }

    buttons.forEach(function(btn) {
      btn.addEventListener('click', function() {
        buttons.forEach(function(b) { b.classList.toggle('active', b === btn); });
        category = btn.dataset.filter;
        update(true);
      });
    });

    search.addEventListener('input', function() { update(false); });
    // Enter puts the phone's keyboard away, so the results can be seen
    search.addEventListener('keydown', function(event) {
      if (event.key === 'Enter') search.blur();
    });

    if (search.value) update(false); // the browser kept the search on Back
    else showCount(cards.length, '');
  });
})();
