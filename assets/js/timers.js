// Timers for recipe pages. Every time in the steps ("bake for 25–30 minutes") gets a
// button. Running timers sit at the bottom of the screen on every recipe page, and
// carry on from the clock if the page is reloaded.
(function() {
  var STORAGE_KEY = 'cookbook-timers';
  var SECONDS = { s: 1, m: 60, h: 3600 };
  var LONGEST = 4 * 3600; // a web page can't be trusted with an overnight rise
  var KEEP_AWAKE = 3600; // don't hold the screen on for longer than this
  var RING_FOR = 60 * 1000;
  // "5 minutes", "25–30 minutes", "1 1/2–2 hours", "2.5 hours", "5 more minutes"
  var AMOUNT = '(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?)';
  var TIME = new RegExp(AMOUNT + '(?:\\s*(?:-|–|to)\\s*' + AMOUNT + ')?\\s+(?:more\\s+|further\\s+)?(second|sec|minute|min|hour|hr)s?\\b', 'gi');

  var steps = Array.from(document.querySelectorAll('.recipe-detail .recipe-section ol > li'));
  var heading = document.querySelector('header h1');
  if (!steps.length || !heading) return;

  function number(text) {
    return text.trim().split(/\s+/).reduce(function(sum, part) {
      var pieces = part.split('/');
      return sum + (pieces[1] ? pieces[0] / pieces[1] : Number(part));
    }, 0);
  }

  // The times in a step. A range starts at its short end, so there's time to look.
  function findTimes(text) {
    var found = [];
    text.replace(TIME, function(_, low, high, unit) {
      var seconds = Math.round(number(low) * SECONDS[unit[0].toLowerCase()]);
      if (seconds > LONGEST || found.includes(seconds)) return;
      found.push(seconds);
    });
    return found;
  }

  function lengthName(seconds) {
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor(seconds % 3600 / 60);
    var rest = seconds % 60;
    return [hours && hours + ' hr', minutes && minutes + ' min', rest && rest + ' sec'].filter(Boolean).join(' ');
  }

  function clock(seconds) {
    var two = function(n) { return String(n).padStart(2, '0'); };
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor(seconds % 3600 / 60);
    return (hours ? hours + ':' + two(minutes) : minutes) + ':' + two(seconds % 60);
  }

  /* ---------- Keeping the timers ---------- */

  var unsaved = []; // used when the browser blocks storage

  function read() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (err) {
      return unsaved;
    }
  }

  function save(timers) {
    unsaved = timers;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(timers));
    } catch (err) { /* the timers still work until the page closes */ }
    draw();
  }

  function startTimer(seconds, step) {
    unlockSound();
    save(read().concat({
      id: Date.now() + '-' + Math.random().toString(36).slice(2),
      name: heading.textContent.trim() + ', step ' + step,
      length: seconds,
      end: Date.now() + seconds * 1000
    }));
  }

  function removeTimer(id) {
    save(read().filter(function(timer) { return timer.id !== id; }));
  }

  // A timer that has already rung gets its extra minute from now
  function addMinute(id) {
    unlockSound();
    save(read().map(function(timer) {
      if (timer.id === id) timer.end = Math.max(timer.end, Date.now()) + 60 * 1000;
      return timer;
    }));
  }

  /* ---------- The alarm ---------- */

  var audio = null;

  // Browsers only allow sound after a tap
  function unlockSound() {
    var Audio = window.AudioContext || window.webkitAudioContext;
    if (!audio && Audio) audio = new Audio();
    if (audio && audio.state !== 'running') audio.resume().catch(function() {});
  }

  function beep() {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (!audio || audio.state !== 'running') return;
    [0, 0.25, 0.5].forEach(function(delay) {
      var tone = audio.createOscillator();
      var volume = audio.createGain();
      var at = audio.currentTime + delay;
      tone.frequency.value = 880;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.2);
    });
  }

  /* ---------- Keeping the screen on ---------- */

  var lock = null;
  var asking = false;

  function keepAwake(wanted) {
    if (!wanted) {
      if (lock) lock.release();
      lock = null;
      return;
    }
    if (lock || asking || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    asking = true;
    navigator.wakeLock.request('screen').then(function(granted) {
      lock = granted;
      granted.addEventListener('release', function() { if (lock === granted) lock = null; });
    }).catch(function() { /* battery saver can refuse */ }).then(function() { asking = false; });
  }

  /* ---------- What's on the screen ---------- */

  function button(text, label, onClick) {
    var el = document.createElement('button');
    el.type = 'button';
    el.textContent = text;
    if (label) el.setAttribute('aria-label', label);
    el.addEventListener('click', onClick);
    return el;
  }

  steps.forEach(function(li) {
    var step = Array.from(li.parentNode.children).indexOf(li) + 1;
    var times = findTimes(li.textContent);
    if (!times.length) return;
    var row = document.createElement('div');
    row.className = 'step-timers';
    times.forEach(function(seconds) {
      var name = lengthName(seconds);
      row.append(button('⏱ ' + name, 'Start a ' + name + ' timer', function() { startTimer(seconds, step); }));
    });
    li.append(row);
  });

  var panel = document.createElement('section');
  panel.className = 'timer-panel';
  panel.setAttribute('aria-label', 'Timers');
  panel.hidden = true;
  var list = document.createElement('div');
  var announce = document.createElement('p');
  announce.className = 'timer-announce';
  announce.setAttribute('role', 'alert');
  var note = document.createElement('p');
  note.className = 'timer-note';
  note.textContent = 'Keep this page open. The alarm can be late or silent if the phone locks.';
  panel.append(list, note);
  document.body.append(panel, announce);

  var rows = {};
  var title = document.title;
  var lastBeep = 0;

  function makeRow(timer) {
    var row = document.createElement('div');
    row.className = 'timer';
    var time = document.createElement('strong');
    var name = document.createElement('span');
    name.textContent = timer.name;
    var stop = button('Cancel', 'Cancel the timer for ' + timer.name, function() { removeTimer(timer.id); });
    row.append(time, name, button('+1 min', 'Add a minute to ' + timer.name, function() { addMinute(timer.id); }), stop);
    return { el: row, time: time, stop: stop, done: false };
  }

  function draw() {
    var now = Date.now();
    var timers = read().sort(function(a, b) { return a.end - b.end; });
    var ringing = false;
    var awake = false;

    Object.keys(rows).forEach(function(id) {
      if (timers.some(function(timer) { return timer.id === id; })) return;
      rows[id].el.remove();
      delete rows[id];
    });

    timers.forEach(function(timer) {
      var row = rows[timer.id];
      if (!row) {
        row = rows[timer.id] = makeRow(timer);
        list.append(row.el);
      }
      var left = Math.ceil((timer.end - now) / 1000);
      var done = left <= 0;
      row.time.textContent = done ? 'Done' : clock(left);
      if (done !== row.done) {
        row.done = done;
        row.el.classList.toggle('done', done);
        row.stop.textContent = done ? 'Stop' : 'Cancel';
        row.stop.setAttribute('aria-label', (done ? 'Stop' : 'Cancel') + ' the timer for ' + timer.name);
        announce.textContent = done ? 'Timer done: ' + timer.name : '';
      }
      if (done && now - timer.end < RING_FOR) ringing = true;
      if (!done && left <= KEEP_AWAKE) awake = true;
    });

    panel.hidden = !timers.length;
    document.body.style.paddingBottom = timers.length ? panel.offsetHeight + 'px' : '';
    document.body.classList.toggle('has-timers', timers.length > 0);
    document.body.style.setProperty('--timer-height', panel.offsetHeight + 'px');
    var next = timers[0];
    document.title = !next ? title : (next.end <= now ? 'Done' : clock(Math.ceil((next.end - now) / 1000))) + ' · ' + title;
    if (ringing && now - lastBeep > 1900) {
      lastBeep = now;
      beep();
    }
    keepAwake(awake || ringing);
  }

  // A reloaded page needs one tap anywhere before it may make a sound
  document.addEventListener('pointerdown', function() { if (read().length) unlockSound(); });
  document.addEventListener('visibilitychange', draw);
  window.addEventListener('storage', draw); // changed on another recipe's page
  setInterval(draw, 500);
  draw();
})();
