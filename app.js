(() => {
  'use strict';
  const YEAR = 2026;
  const TOTAL = 25;
  const TEST_MODE = new URLSearchParams(window.location.search).get('test') === '1';
  const FIXED_ASSIGNMENTS = Object.freeze([
    'Alo Bomb',
    'Edilberto Coronado',
    'Gisheke',
    'Elto Coffee',
    'Baragwi Guama AA',
    'Nginda',
    'Kafipamba Heirloom',
    'Las Etiopes Lot #33',
    'Colourful v17',
    'El Paraiso Cardamomo',
    'Gicatha-Ini',
    'Familia Primavera',
    'Wilson Mamani Gesha',
    'Aquiares',
    'Café Ceres',
    'Colourful v18',
    'Colourful v15',
    'La Piragua',
    'Musozi',
    'Githiga PB',
    'Kiambu EAAGADS Estate',
    'Karumandi AA #023',
    'Simon Brown Sudan Rume',
    'Time Left',
    'Filadelfia'
  ]);
  // Keep the pre-PWA production key so existing opened-door progress survives the upgrade.
  const PRODUCTION_KEY = 'coffee-v60-advent-2026-personal-v2';
  const TEST_KEY = 'coffee-v60-advent-2026-test-v2';
  const CALENDAR_ID = 'v60-2026-personal';
  const DAY_GROUPS = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12, 13, 14, 15], [16, 17, 18, 19, 20], [21, 22, 23, 24], [25]];
  const $ = id => document.getElementById(id);
  const buttons = new Map();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pendingReveal = false;
  let toastTimer = null;

  function validOpened(value) {
    if (!Array.isArray(value) || !value.every(day => Number.isInteger(day) && day >= 1 && day <= TOTAL)) return null;
    return [...new Set(value)].sort((a, b) => a - b);
  }
  function validAssignments(value) {
    if (!Array.isArray(value) || value.length !== TOTAL || !value.every(v => typeof v === 'string')) return false;
    const expected = [...FIXED_ASSIGNMENTS].sort();
    return JSON.stringify([...value].sort()) === JSON.stringify(expected);
  }
  function readSaved(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  }
  const scores = Array.from({length: 9}, (_, index) => 1 + index / 2);
  function readRatings(value, opened) {
    const ratings = {};
    for (const day of opened) {
      const entry = value?.[day];
      if (scores.includes(entry?.score) && typeof entry.note === 'string') {
        ratings[day] = {score: entry.score, note: entry.note};
      }
    }
    return ratings;
  }
  function restoreState(saved, assignments) {
    const opened = validOpened(saved?.opened) || [];
    return {assignments, opened, ratings: readRatings(saved?.ratings, opened)};
  }
  function productionState() {
    const saved = readSaved(PRODUCTION_KEY);
    return restoreState(saved, validAssignments(saved?.assignments) ? [...saved.assignments] : [...FIXED_ASSIGNMENTS]);
  }
  // A test coffee must NEVER be behind the same numbered door as its production counterpart.
  function differsAtEveryDoor(testOrder, realOrder) {
    return validAssignments(testOrder) && testOrder.every((coffee, index) => coffee !== realOrder[index]);
  }
  function shuffled(values) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; --i) {
      const random = new Uint32Array(1);
      if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(random);
      else random[0] = Math.floor(Math.random() * 0x100000000);
      const j = Math.floor((random[0] / 0x100000000) * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function randomDerangement(realOrder, previous = null) {
    // One-to-one permuted assignments, with zero matching numbered doors.
    let result;
    do {
      result = shuffled(realOrder);
    } while (!differsAtEveryDoor(result, realOrder) ||
             (previous && result.every((coffee, i) => coffee === previous[i])));
    return result;
  }
  function loadState() {
    if (!TEST_MODE) return productionState();
    const realOrder = productionState().assignments;
    const saved = readSaved(TEST_KEY);
    if (differsAtEveryDoor(saved?.assignments, realOrder)) {
      return restoreState(saved, [...saved.assignments]);
    }
    // Existing test installs with matching production doors are discarded safely.
    return { assignments: randomDerangement(realOrder), opened: [], ratings: {} };
  }
  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(TEST_MODE ? TEST_KEY : PRODUCTION_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      showToast('Storage is unavailable. Export a backup before closing.');
      return false;
    }
  }
  // Save freshly generated test assignments immediately so they persist across refreshes.
  if (TEST_MODE && !differsAtEveryDoor(readSaved(TEST_KEY)?.assignments, productionState().assignments)) saveState();
  function canShuffleReal() { return !state.opened.includes(1); }
  function unlockDate(day) { return new Date(YEAR, 11, day); }
  function isUnlocked(day) { return TEST_MODE || new Date() >= unlockDate(day); }
  function niceDate(day) {
    return unlockDate(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function showToast(message) {
    const el = $('toast');
    if (toastTimer) clearTimeout(toastTimer);
    el.textContent = message;
    el.hidden = false;
    toastTimer = setTimeout(() => { el.hidden = true; }, 4000);
  }
  function shuffleAssignments() {
    const next = TEST_MODE
      ? randomDerangement(productionState().assignments, state.assignments)
      : shuffled(state.assignments);
    if (next.every((coffee, i) => coffee === state.assignments[i])) [next[0], next[1]] = [next[1], next[0]];
    return next;
  }

  function createDoors() {
    DAY_GROUPS.forEach((group, rowIndex) => {
      const row = $('row' + (rowIndex + 1));
      group.forEach(day => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'door';
        btn.innerHTML = `<span class="door-reveal" aria-hidden="true"><span class="opened-number"></span></span>
          <span class="door-front" aria-hidden="true"><span class="door-num"></span>
          <svg class="door-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>
          </svg></span>`;
        btn.querySelector('.door-num').textContent = day;
        btn.querySelector('.opened-number').textContent = day;
        btn.addEventListener('click', () => openDoor(day));
        row.append(btn);
        buttons.set(day, btn);
      });
    });
  }
  function render() {
    for (const [day, button] of buttons) {
      const isOpen = state.opened.includes(day);
      const locked = !isOpen && !isUnlocked(day);
      button.classList.toggle('opened', isOpen);
      button.classList.toggle('locked', locked);
      button.setAttribute('aria-label', isOpen
        ? `Day ${day}: ${state.assignments[day - 1]}. View coffee.`
        : locked ? `Day ${day}: locked until ${niceDate(day)}.`
        : `Open day ${day} to reveal your coffee.`);
      button.title = isOpen ? `View revealed coffee for ${day} December`
        : locked ? `Unlocks ${niceDate(day)}` : `Open ${day} December`;
    }
    $('resultsBtn').hidden = !state.ratings[TOTAL];
    if (!$('resultsPage').hidden) {
      if (state.ratings[TOTAL]) renderResults();
      else { $('resultsPage').hidden = true; $('calendarPage').hidden = false; }
    }
    $('progress').textContent = `${state.opened.length} / 25 opened`;
    if (!TEST_MODE) {
      $('shuffleBtn').disabled = !canShuffleReal();
      $('shuffleBtn').title = canShuffleReal() ? 'Shuffle the coffees before opening door 1' : 'Coffee order is fixed because door 1 has been opened';
    }
  }
  let activeDay;
  const scoreText = score => Number.isInteger(score) ? String(score) : Math.floor(score) + '½';
  const anchors = ['I didn’t enjoy it', 'I’d drink it again', 'I’d happily have another cup', 'I’d buy a bag', 'One of my best this year'];
  function drawStars(score) {
    const stars = $('stars');
    [...stars.children].forEach((star, i) => {
      star.style.setProperty('--fill', Math.min(1, Math.max(0, score - i)) * 100 + '%');
    });
    $('saveRating').disabled = !score;
    const description = !score ? 'Tap a star or half-star to rate' : Number.isInteger(score)
      ? anchors[score - 1] : 'Between “' + anchors[Math.floor(score) - 1] + '” and “' + anchors[Math.floor(score)] + '”';
    $('scoreLabel').textContent = score ? scoreText(score) + ' / 5 · ' + description : description;
  }
  for (let whole = 1; whole <= 5; whole++) {
    const star = document.createElement('span');
    star.className = 'star';
    for (const score of scores.filter(score => Math.ceil(score) === whole)) {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'score';
      input.value = score;
      input.setAttribute('aria-label', scoreText(score) + ' stars');
      input.addEventListener('change', () => drawStars(score));
      star.append(input);
    }
    $('stars').append(star);
  }
  function renderResults() {
    const days = state.opened.filter(day => state.ratings[day]);
    const count = days.length;
    $('ratedCount').textContent = count + (count === 1 ? ' coffee rated' : ' coffees rated');
    const counts = scores.map(score => days.filter(day => state.ratings[day].score === score).length);
    $('distribution').replaceChildren();
    const highestCount = Math.max(...counts);
    for (let i = scores.length - 1; i >= 0; --i) {
      const row = $('distribution').insertRow();
      const header = document.createElement('th');
      header.scope = 'row';
      header.textContent = scoreText(scores[i]) + ' ★';
      row.append(header);
      const bar = document.createElement('span');
      bar.className = 'bar';
      bar.style.width = 100 * counts[i] / highestCount + '%';
      row.insertCell().append(bar);
      row.insertCell().textContent = counts[i];
    }
    const topScore = Math.max(...days.map(day => state.ratings[day].score));
    const favourites = days.filter(day => state.ratings[day].score === topScore);
    $('topSummary').textContent = (favourites.length === 1 ? '1 coffee at ' : favourites.length + ' coffees tied at ') + scoreText(topScore) + (topScore === 1 ? ' star' : ' stars');
    $('favourites').replaceChildren();
    for (const day of favourites) {
      const item = document.createElement('li');
      for (const text of ['Day ' + day, state.assignments[day - 1], scoreText(topScore) + ' ★']) {
        const span = document.createElement('span');
        span.textContent = text;
        item.append(span);
      }
      $('favourites').append(item);
    }
  }
  function showResults() {
    renderResults();
    $('calendarPage').hidden = true;
    $('resultsPage').hidden = false;
    $('resultsTitle').focus();
    window.scrollTo(0, 0);
  }
  $('resultsBtn').addEventListener('click', showResults);
  $('backBtn').addEventListener('click', () => {
    $('resultsPage').hidden = true;
    $('calendarPage').hidden = false;
    $('resultsBtn').focus();
  });
  $('ratingForm').addEventListener('submit', event => {
    event.preventDefault();
    const score = Number(new FormData(event.target).get('score'));
    if (!state.opened.includes(activeDay) || !scores.includes(score) ||
        state.assignments[activeDay - 1] !== $('revealTitle').textContent) return;
    state.ratings[activeDay] = {score, note: $('tastingNote').value.trim()};
    const saved = saveState();
    $('revealDialog').close();
    render();
    if (activeDay === TOTAL) showResults();
    else if (saved) showToast('Rating saved.');
  });
  function updateDialogNav(dialog, day) {
    const prev = dialog.querySelector('[data-nav="-1"]');
    const next = dialog.querySelector('[data-nav="1"]');
    if (prev) {
      prev.disabled = day <= 1;
      prev.setAttribute('aria-label', day > 1 ? `Previous day (Day ${day - 1})` : 'Previous day');
    }
    if (next) {
      next.disabled = day >= TOTAL;
      next.setAttribute('aria-label', day < TOTAL ? `Next day (Day ${day + 1})` : 'Next day');
    }
  }
  function showLocked(day) {
    activeDay = day;
    $('lockedDay').textContent = 'Day ' + day;
    $('lockedTitle').textContent = `Door ${day} is still locked`;
    $('lockedMessage').textContent = `Come back on ${niceDate(day)} to discover which coffee is behind this door.`;
    updateDialogNav($('lockedDialog'), day);
    const switched = !$('lockedDialog').open;
    if ($('revealDialog').open) $('revealDialog').close();
    if (switched) $('lockedDialog').showModal();
    return switched;
  }
  function revealCoffee(day) {
    if (!state.opened.includes(day)) return false;
    activeDay = day;
    $('revealDay').textContent = 'Day ' + day;
    $('revealTitle').textContent = state.assignments[day - 1];
    const rating = state.ratings[day];
    for (const input of $('stars').querySelectorAll('input')) input.checked = Number(input.value) === rating?.score;
    $('tastingNote').value = rating?.note || '';
    drawStars(rating?.score || 0);
    updateDialogNav($('revealDialog'), day);
    const switched = !$('revealDialog').open;
    if ($('lockedDialog').open) $('lockedDialog').close();
    if (switched) $('revealDialog').showModal();
    return switched;
  }
  function navigateDay(delta, sourceBtn = null) {
    if (pendingReveal || !Number.isInteger(activeDay)) return;
    const target = activeDay + delta;
    if (target < 1 || target > TOTAL) return;
    let targetDialog;
    let switched;
    if (!state.opened.includes(target) && !isUnlocked(target)) {
      targetDialog = $('lockedDialog');
      switched = showLocked(target);
    } else {
      if (!state.opened.includes(target)) {
        state.opened = [...state.opened, target].sort((a, b) => a - b);
        saveState();
        render();
      }
      targetDialog = $('revealDialog');
      switched = revealCoffee(target);
    }
    if (switched && sourceBtn) {
      const matching = targetDialog.querySelector(`[data-nav="${delta}"]`);
      if (matching && !matching.disabled) matching.focus();
    }
  }
  function openDoor(day) {
    if (pendingReveal) return;
    // Check the date on every click, including tabs that were left open overnight.
    if (!state.opened.includes(day) && !isUnlocked(day)) {
      showLocked(day);
      return;
    }
    const alreadyOpened = state.opened.includes(day);
    if (alreadyOpened) { revealCoffee(day); return; }

    state.opened = [...state.opened, day].sort((a, b) => a - b);
    saveState();
    const button = buttons.get(day);
    button.classList.add('opening');
    render();
    pendingReveal = true;
    const show = () => {
      button.classList.remove('opening');
      pendingReveal = false;
      revealCoffee(day);
    };
    if (reduceMotion.matches) show();
    else setTimeout(show, 920);
  }

  document.querySelectorAll('[data-close]').forEach(el =>
    el.addEventListener('click', () => $(el.dataset.close).close()));
  document.querySelectorAll('[data-nav]').forEach(el =>
    el.addEventListener('click', () => navigateDay(Number(el.dataset.nav), el)));
  document.querySelectorAll('dialog').forEach(d =>
    d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!$('revealDialog').open && !$('lockedDialog').open) return;
    if (e.target instanceof HTMLElement && e.target.closest('textarea, input')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); navigateDay(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); navigateDay(1); }
  });

  function closeMenu() {
    $('menuDropdown').hidden = true;
    $('menuBtn').setAttribute('aria-expanded', 'false');
  }
  $('menuBtn').addEventListener('click', event => {
    event.stopPropagation();
    const open = $('menuDropdown').hidden;
    $('menuDropdown').hidden = !open;
    $('menuBtn').setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', event => {
    if (!$('menuDropdown').hidden && !(event.target instanceof Element && event.target.closest('.menu-wrap'))) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('menuDropdown').hidden) {
      closeMenu();
      $('menuBtn').focus();
    }
  });

  $('backupBtn').addEventListener('click', () => {
    closeMenu();
    const data = { app: 'V60 Advent Calendar', version: 4, year: YEAR, calendarId: CALENDAR_ID,
      mode: TEST_MODE ? 'test' : 'production', assignments: state.assignments, opened: state.opened, ratings: state.ratings };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = TEST_MODE ? 'v60-advent-2026-test-backup.json' : 'v60-advent-2026-backup.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  });
  $('importBtn').addEventListener('click', () => { closeMenu(); $('backupFile').click(); });
  $('backupFile').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const restored = validOpened(data?.opened);
      const sameMode = data?.mode === (TEST_MODE ? 'test' : 'production');
      const oldProductionBackup = !TEST_MODE && data?.version === 2 && data?.mode == null;
      if (data?.calendarId !== CALENDAR_ID || data?.year !== YEAR ||
          !validAssignments(data?.assignments) || !restored || !(sameMode || oldProductionBackup) ||
          (TEST_MODE && !differsAtEveryDoor(data.assignments, productionState().assignments)) ||
          (!TEST_MODE && state.opened.includes(1) && JSON.stringify(data.assignments) !== JSON.stringify(state.assignments))) {
        throw new Error('This backup does not match the current calendar or mode.');
      }
      if (!TEST_MODE && restored.includes(1) && !state.opened.includes(1) &&
          JSON.stringify(data.assignments) !== JSON.stringify(state.assignments)) {
        // Importing a previously committed calendar is permitted; it immediately becomes fixed.
      }
      if (!confirm('Replace this calendar with the saved assignments and progress, including ratings?')) return;
      state = restoreState(data, [...data.assignments]);
      saveState();
      render();
      showToast('Backup restored.');
    } catch (error) {
      alert('Could not import the backup: ' + error.message);
    } finally {
      event.target.value = '';
    }
  });

  if (TEST_MODE) {
    $('testBanner').hidden = false;
    document.title = 'TEST · ' + document.title;
  }
  $('shuffleBtn').addEventListener('click', () => {
    closeMenu();
    if (!TEST_MODE && !canShuffleReal()) { showToast('Coffee order is fixed after opening door 1.'); return; }
    const explanation = TEST_MODE
      ? 'Reshuffle the test coffees and clear test doors and ratings? Each test door will contain a different coffee from the real calendar.'
      : 'Reshuffle the real coffee order and clear all doors and ratings? This will be unavailable after door 1 is opened.';
    if (!confirm(explanation)) return;
    if (!TEST_MODE && !canShuffleReal()) return;
    state = { assignments: shuffleAssignments(), opened: [], ratings: {} };
    saveState();
    render();
    showToast(TEST_MODE ? 'Test coffees reshuffled. No test door matches the real one.' : 'Coffee order reshuffled. All doors are closed.');
  });
  if (TEST_MODE) {
    $('resetTestBtn').addEventListener('click', () => {
      if (!confirm('Close all TEST doors and clear their ratings? The real calendar is unaffected.')) return;
      state.opened = [];
      state.ratings = {};
      saveState();
      render();
      showToast('All test doors are closed.');
    });
  }

  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    $('installBtn').hidden = false;
  });
  $('installBtn').addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    $('installBtn').hidden = true;
    await prompt.prompt();
  });
  window.addEventListener('appinstalled', () => { $('installBtn').hidden = true; });

  createDoors();
  render();
  // Keep the date lock display in sync after midnight / app resumption.
  setInterval(render, 60_000);
  function refreshSafely() {
    if (TEST_MODE && !differsAtEveryDoor(state.assignments, productionState().assignments)) {
      state = { assignments: randomDerangement(productionState().assignments), opened: [], ratings: {} };
      saveState();
    }
    render();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSafely(); });
  window.addEventListener('focus', refreshSafely);
  window.addEventListener('storage', event => {
    if (event.key === (TEST_MODE ? TEST_KEY : PRODUCTION_KEY) || (TEST_MODE && event.key === PRODUCTION_KEY)) {
      state = loadState();
      if (TEST_MODE) saveState();
      render();
    }
  });

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(error =>
        console.warn('Offline support unavailable:', error));
    });
  }
})();
