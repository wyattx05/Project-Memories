(() => {
  const params = new URLSearchParams(location.search);
  const token = params.get('token') || sessionStorage.getItem('memoriesShareToken');
  if (token) {
    sessionStorage.setItem('memoriesShareToken', token);
    history.replaceState(null, '', location.pathname);
  }

  const grid = document.getElementById('grid');
  const status = document.getElementById('status');
  const yearFilter = document.getElementById('year-filter');
  const viewer = document.getElementById('viewer');
  let memories = [];
  let visibleMemories = [];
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
      const years = [...new Set(memories.map(memory => {
        const date = new Date(memory.date);
        return Number.isNaN(date.getTime()) ? null : date.getFullYear();
      }).filter(Boolean))].sort((a, b) => b - a);
      yearFilter.innerHTML = '<option value="all">All memories</option>' + years.map(year => `<option value="${year}">${year}</option>`).join('');
      renderGrid();
    } catch (error) {
      status.textContent = error.message || 'Could not connect. Check that your computer and phone are on the same Wi-Fi network.';
    }
  }

  function renderGrid() {
    const year = yearFilter.value;
    visibleMemories = memories.filter(memory => year === 'all' || String(new Date(memory.date).getFullYear()) === year);
    grid.replaceChildren();
    status.hidden = visibleMemories.length > 0;
    if (!visibleMemories.length) status.textContent = memories.length ? 'No memories for this year.' : 'No memories were found in the selected folder.';
    visibleMemories.forEach((memory, index) => {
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
      button.addEventListener('click', () => openViewer(index));
      grid.append(button);
    });
  }

  function openViewer(index) {
    viewerIndex = index;
    renderViewer();
    viewer.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function renderViewer() {
    const memory = visibleMemories[viewerIndex];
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
    if (!visibleMemories.length) return;
    viewerIndex = (viewerIndex + amount + visibleMemories.length) % visibleMemories.length;
    renderViewer();
  }

  yearFilter.addEventListener('change', renderGrid);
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
