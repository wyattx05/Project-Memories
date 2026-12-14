(() => {
  const params = new URLSearchParams(location.search);
  const token = params.get('token') || sessionStorage.getItem('memoriesShareToken');
  if (token) {
    sessionStorage.setItem('memoriesShareToken', token);
    history.replaceState(null, '', location.pathname);
  }

  const sections = document.getElementById('sections');
  const status = document.getElementById('status');
  const viewer = document.getElementById('viewer');
  const tabs = [...document.querySelectorAll('[data-view]')];
  let memories = [];
  let activeView = 'home';
  let viewerMemories = [];
  let viewerIndex = -1;

  function displayDate(value) {
    if (!value) return 'Date unknown';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function mediaUrl(id) {
    return `/media/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`;
  }

  async function loadMemories() {
    if (!token) {
      status.textContent = 'This sharing link is missing its pairing code. Scan the QR code shown in the desktop app.';
      return;
    }
    status.textContent = 'Loading your memories…';
    try {
      const response = await fetch('/api/memories', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!response.ok) throw new Error(response.status === 401 ? 'This sharing session has ended. Start sharing again from the desktop app.' : 'Could not load the memories library.');
      const data = await response.json();
      memories = data.memories || [];
      document.getElementById('memory-count').textContent = `${memories.length} memories`;
      renderView();
    } catch (error) {
      status.textContent = error.message || 'Could not connect. Check that your computer and phone are on the same Wi-Fi network.';
    }
  }

  function createMemoryGrid(entries) {
    const grid = document.createElement('div');
    grid.className = 'memory-grid';
    entries.forEach((memory, index) => {
      const button = document.createElement('button');
      button.className = 'tile';
      button.setAttribute('aria-label', `${displayDate(memory.date)} ${memory.mediaType || ''}`);
      const url = mediaUrl(memory.id);
      const isVideo = /\.(mp4|mov|webm)$/i.test(memory.mediaName || memory.filename || '');
      const media = document.createElement(isVideo ? 'video' : 'img');
      if (isVideo) {
        media.muted = true;
        media.playsInline = true;
        media.preload = 'metadata';
        media.src = url;
        const mark = document.createElement('span');
        mark.className = 'video-mark';
        mark.textContent = '▶';
        button.append(mark);
      } else {
        media.loading = 'lazy';
        media.alt = displayDate(memory.date);
        media.src = url;
      }
      button.append(media);
      button.addEventListener('click', () => openViewer(entries, index));
      grid.append(button);
    });
    return grid;
  }

  function renderView() {
    sections.replaceChildren();
    status.hidden = memories.length > 0;
    if (!memories.length) {
      status.textContent = 'No memories were found in the selected folder.';
      return;
    }

    if (activeView === 'home') {
      const title = document.createElement('div');
      title.className = 'section-title';
      title.textContent = 'Recently Added';
      sections.append(title, createMemoryGrid(memories));
      return;
    }

    if (activeView === 'years') {
      const yearGroups = new Map();
      memories.forEach(memory => {
        const date = new Date(memory.date);
        const year = Number.isNaN(date.getTime()) ? 'Unknown date' : String(date.getFullYear());
        const month = Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { month: 'long' });
        if (!yearGroups.has(year)) yearGroups.set(year, new Map());
        const monthGroups = yearGroups.get(year);
        if (!monthGroups.has(month)) monthGroups.set(month, []);
        monthGroups.get(month).push(memory);
      });
      for (const [year, monthGroups] of yearGroups) {
        const yearEntries = [...monthGroups.values()].flat();
        const yearSection = document.createElement('section');
        yearSection.className = 'group-section';
        yearSection.append(createHeader(`${year} (${yearEntries.length} memories)`, 'group-header'));
        for (const [month, entries] of monthGroups) {
          if (month) yearSection.append(createHeader(`${month} (${entries.length} memories)`, 'subgroup-header'));
          yearSection.append(createMemoryGrid(entries));
        }
        sections.append(yearSection);
      }
      return;
    }

    const placeGroups = new Map();
    memories.forEach(memory => {
      const name = memory.locationName || (memory.location && memory.location !== 'Unknown location' ? memory.location : 'Unknown location');
      const key = name.toLocaleLowerCase();
      if (!placeGroups.has(key)) placeGroups.set(key, { name, entries: [] });
      placeGroups.get(key).entries.push(memory);
    });
    const sortedPlaces = [...placeGroups.values()].sort((a, b) => b.entries.length - a.entries.length);
    sortedPlaces.forEach(place => {
      const section = document.createElement('section');
      section.className = 'group-section';
      section.append(createHeader(`${place.name} (${place.entries.length} memories)`, 'group-header'));
      section.append(createMemoryGrid(place.entries));
      sections.append(section);
    });
  }

  function createHeader(text, className) {
    const header = document.createElement('div');
    header.className = className;
    header.textContent = text;
    return header;
  }

  function openViewer(entries, index) {
    viewerMemories = entries;
    viewerIndex = index;
    renderViewer();
    viewer.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function renderViewer() {
    const memory = viewerMemories[viewerIndex];
    if (!memory) return;
    const media = document.createElement(/\.(mp4|mov|webm)$/i.test(memory.mediaName || memory.filename || '') ? 'video' : 'img');
    media.src = mediaUrl(memory.id);
    if (media.tagName === 'VIDEO') { media.controls = true; media.autoplay = true; media.playsInline = true; }
    else media.alt = memory.filename || 'Memory';
    document.getElementById('viewer-media').replaceChildren(media);
    document.getElementById('viewer-date').textContent = displayDate(memory.date);
    document.getElementById('viewer-location').textContent = memory.locationName || (memory.location === 'Unknown location' ? '' : memory.location || '');
    document.getElementById('viewer-filename').textContent = memory.filename || '';
  }

  function closeViewer() {
    viewer.hidden = true;
    document.getElementById('viewer-media').replaceChildren();
    document.body.style.overflow = '';
  }

  function moveViewer(amount) {
    if (!viewerMemories.length) return;
    viewerIndex = (viewerIndex + amount + viewerMemories.length) % viewerMemories.length;
    renderViewer();
  }

  tabs.forEach(tab => tab.addEventListener('click', () => {
    activeView = tab.dataset.view;
    tabs.forEach(item => {
      const selected = item === tab;
      item.classList.toggle('active', selected);
      item.setAttribute('aria-selected', String(selected));
    });
    renderView();
  }));
  document.getElementById('refresh-btn').addEventListener('click', loadMemories);
  document.getElementById('close-viewer').addEventListener('click', closeViewer);
  document.getElementById('previous-memory').addEventListener('click', () => moveViewer(-1));
  document.getElementById('next-memory').addEventListener('click', () => moveViewer(1));
  document.addEventListener('keydown', event => {
    if (viewer.hidden) return;
    if (event.key === 'Escape') closeViewer();
    if (event.key === 'ArrowLeft') moveViewer(-1);
    if (event.key === 'ArrowRight') moveViewer(1);
  });
  let touchStartX = null;
  viewer.addEventListener('touchstart', event => { touchStartX = event.changedTouches[0].clientX; }, { passive: true });
  viewer.addEventListener('touchend', event => {
    if (touchStartX === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) > 55) moveViewer(delta > 0 ? -1 : 1);
    touchStartX = null;
  }, { passive: true });

  loadMemories();
})();
