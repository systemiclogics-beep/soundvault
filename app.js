(() => {
  const OFFLINE_CACHE_NAME = "soundvault-offline-audio-v1";
  const BUCKET_NAME = "music";
  const STORAGE_KEYS = {
    supabaseUrl: "sv_supabase_url",
    supabaseKey: "sv_supabase_key",
    favorites: "sv_favorites",
    cachedTracks: "sv_cached_tracks",
    playlists: "sv_playlists",
    volume: "sv_volume",
  };

  const DEFAULT_SUPABASE_URL = "https://wypzrgphvnlhpfudemxw.supabase.co";
  const DEFAULT_SUPABASE_KEY = "sb_publishable_irFJ6lpBw5xorUm9xQbVdg_iR5wfzNr";

  const state = {
    supabaseUrl: (localStorage.getItem(STORAGE_KEYS.supabaseUrl) || DEFAULT_SUPABASE_URL).replace(/\/+$/, ""),
    supabaseKey: localStorage.getItem(STORAGE_KEYS.supabaseKey) || DEFAULT_SUPABASE_KEY,
    cloudTracks: [],
    localTracks: [],
    favorites: new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) || "[]")),
    offlineCached: new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.cachedTracks) || "[]")),
    playlists: JSON.parse(localStorage.getItem(STORAGE_KEYS.playlists) || "[]"),
    activePlaylistId: null,
    pendingPlaylistTrackKey: null,
    filter: "all", // all | favorites | offline
    searchQuery: "",
    currentTrackKey: null,
    isPlaying: false,
    shuffle: false,
    repeat: "off", // off | all | one
    lastVolume: Number(localStorage.getItem(STORAGE_KEYS.volume) || "1"),
  };

  // DOM references
  const audio = document.getElementById("audioPlayer");
  const trackListEl = document.getElementById("trackList");
  const emptyStateEl = document.getElementById("emptyState");
  const emptyTitleEl = document.getElementById("emptyTitle");
  const emptySubtitleEl = document.getElementById("emptySubtitle");
  const trackCountLabel = document.getElementById("trackCountLabel");
  const connectionStatus = document.getElementById("connectionStatus");
  const setupBanner = document.getElementById("setupBanner");

  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const tabBtns = document.querySelectorAll(".tab-btn");
  const localFilesInput = document.getElementById("localFilesInput");
  const refreshBtn = document.getElementById("refreshBtn");
  const playlistPillsEl = document.getElementById("playlistPills");
  const createPlaylistBtn = document.getElementById("createPlaylistBtn");

  // Player controls
  const seekBar = document.getElementById("seekBar");
  const currentTimeEl = document.getElementById("currentTime");
  const totalDurationEl = document.getElementById("totalDuration");
  const nowTitleEl = document.getElementById("nowTitle");
  const nowArtistEl = document.getElementById("nowArtist");
  const playPauseBtn = document.getElementById("playPauseBtn");
  const playIcon = document.getElementById("playIcon");
  const pauseIcon = document.getElementById("pauseIcon");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const repeatBtn = document.getElementById("repeatBtn");
  const repeatOneBadge = document.getElementById("repeatOneBadge");
  const volumeBar = document.getElementById("volumeBar");
  const muteBtn = document.getElementById("muteBtn");

  // Modals
  const settingsModal = document.getElementById("settingsModal");
  const settingsForm = document.getElementById("settingsForm");
  const supabaseUrlInput = document.getElementById("supabaseUrlInput");
  const supabaseKeyInput = document.getElementById("supabaseKeyInput");

  const uploadModal = document.getElementById("uploadModal");
  const uploadForm = document.getElementById("uploadForm");
  const dropzone = document.getElementById("dropzone");
  const dropzoneText = document.getElementById("dropzoneText");
  const uploadFileInput = document.getElementById("uploadFileInput");
  const singleTitleField = document.getElementById("singleTitleField");
  const uploadTitleInput = document.getElementById("uploadTitleInput");
  const uploadArtistInput = document.getElementById("uploadArtistInput");
  const uploadAlbumInput = document.getElementById("uploadAlbumInput");
  const uploadProgressWrap = document.getElementById("uploadProgressWrap");
  const uploadProgressLabel = document.getElementById("uploadProgressLabel");
  const uploadProgressPct = document.getElementById("uploadProgressPct");
  const uploadProgressFill = document.getElementById("uploadProgressFill");
  const uploadSubmitBtn = document.getElementById("uploadSubmitBtn");

  const archiveModal = document.getElementById("archiveModal");
  const archiveForm = document.getElementById("archiveForm");
  const archiveUrlInput = document.getElementById("archiveUrlInput");
  const archiveArtistInput = document.getElementById("archiveArtistInput");
  const archiveAlbumInput = document.getElementById("archiveAlbumInput");
  const archiveStatusBox = document.getElementById("archiveStatusBox");
  const archiveStatusLabel = document.getElementById("archiveStatusLabel");
  const archiveSubmitBtn = document.getElementById("archiveSubmitBtn");

  const createPlaylistModal = document.getElementById("createPlaylistModal");
  const createPlaylistForm = document.getElementById("createPlaylistForm");
  const playlistNameInput = document.getElementById("playlistNameInput");

  const addToPlaylistModal = document.getElementById("addToPlaylistModal");
  const addToPlaylistTrackName = document.getElementById("addToPlaylistTrackName");
  const playlistChecklistEl = document.getElementById("playlistChecklist");
  const quickPlaylistForm = document.getElementById("quickPlaylistForm");
  const quickPlaylistNameInput = document.getElementById("quickPlaylistNameInput");

  const toastContainer = document.getElementById("toastContainer");

  // Helpers
  function showToast(message, isError = false) {
    const el = document.createElement("div");
    el.className = `toast${isError ? " error" : ""}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function formatBytes(bytes) {
    if (!bytes) return "";
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function encodeStoragePath(path) {
    return path.split("/").map(encodeURIComponent).join("/");
  }

  function sanitizeFileName(name) {
    return name.replace(/[^a-zA-Z0-9._\-() ]+/g, "_").trim();
  }

  function supabaseHeaders(extra = {}) {
    const headers = {
      apikey: state.supabaseKey,
      ...extra,
    };
    // Legacy anon keys are JWTs (start with eyJ) and expect Authorization: Bearer.
    // New sb_publishable_ keys are not JWTs and authenticate via apikey alone.
    if (state.supabaseKey.startsWith("eyJ")) {
      headers["Authorization"] = `Bearer ${state.supabaseKey}`;
    }
    return headers;
  }

  function buildPublicUrl(filePath, downloadFilename = "") {
    if (/^https?:\/\//i.test(filePath)) {
      return filePath;
    }
    const base = `${state.supabaseUrl}/storage/v1/object/public/${BUCKET_NAME}/${encodeStoragePath(filePath)}`;
    if (!downloadFilename) return base;
    return `${base}?download=${encodeURIComponent(downloadFilename)}`;
  }

  function getAllTracks() {
    return [...state.localTracks, ...state.cloudTracks];
  }

  function getVisibleTracks() {
    const q = state.searchQuery.trim().toLowerCase();
    const activePl = state.activePlaylistId
      ? state.playlists.find((p) => p.id === state.activePlaylistId)
      : null;
    const plKeySet = activePl ? new Set(activePl.trackKeys) : null;

    return getAllTracks().filter((track) => {
      if (plKeySet) {
        if (!plKeySet.has(track.key)) return false;
      } else {
        if (state.filter === "favorites" && !state.favorites.has(track.key)) return false;
        if (state.filter === "offline" && !state.offlineCached.has(track.key) && !track.isLocal) return false;
      }
      if (q) {
        const hay = `${track.title} ${track.artist} ${track.album}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function persistSets() {
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...state.favorites]));
    localStorage.setItem(STORAGE_KEYS.cachedTracks, JSON.stringify([...state.offlineCached]));
  }

  function persistPlaylists() {
    localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(state.playlists));
  }

  function renderPlaylistPills() {
    playlistPillsEl.innerHTML = state.playlists
      .map((pl) => {
        const isActive = pl.id === state.activePlaylistId;
        return `
          <button class="playlist-pill${isActive ? " active" : ""}" data-playlist-id="${escapeHtml(pl.id)}" type="button">
            <span>${escapeHtml(pl.name)}</span>
            <span class="mono" style="opacity:0.7">${pl.trackKeys.length}</span>
            <span class="playlist-del-x" data-delete-playlist="${escapeHtml(pl.id)}" title="Delete playlist" aria-label="Delete playlist">×</span>
          </button>
        `;
      })
      .join("");
  }

  // Sync offline cache status from CacheStorage
  async function syncOfflineCacheSet() {
    if (!("caches" in window)) return;
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const requests = await cache.keys();
      const cachedUrls = new Set(requests.map((r) => r.url));
      const updated = new Set();
      for (const track of state.cloudTracks) {
        if (cachedUrls.has(track.streamUrl)) {
          updated.add(track.key);
        }
      }
      state.offlineCached = updated;
      persistSets();
    } catch {
      // Ignore cache API errors
    }
  }

  // Fetch tracks from Supabase
  async function fetchCloudTracks() {
    if (!state.supabaseUrl || !state.supabaseKey) {
      setupBanner.classList.remove("hidden");
      connectionStatus.textContent = "Not connected";
      connectionStatus.classList.remove("connected");
      renderTracks();
      return;
    }

    setupBanner.classList.add("hidden");
    connectionStatus.textContent = "Syncing...";

    try {
      const res = await fetch(`${state.supabaseUrl}/rest/v1/tracks?select=*&order=created_at.desc`, {
        headers: supabaseHeaders(),
      });

      if (res.status === 401 || res.status === 403) {
        throw new Error("Invalid Supabase Key or missing policies — run supabase-setup.sql");
      }
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(errBody.includes("tracks") ? "Run supabase-setup.sql in Supabase SQL Editor first" : `Supabase error (${res.status})`);
      }

      const rows = await res.json();
      state.cloudTracks = (rows || []).map((row) => {
        const ext = (row.file_path.split(".").pop() || "mp3").toLowerCase();
        const downloadName = `${row.title}.${ext}`;
        return {
          id: row.id,
          key: row.file_path,
          title: row.title || row.file_path,
          artist: row.artist || "Unknown Artist",
          album: row.album || "Unknown Album",
          size: Number(row.size) || 0,
          streamUrl: buildPublicUrl(row.file_path),
          downloadUrl: buildPublicUrl(row.file_path, downloadName),
          isLocal: false,
        };
      });

      await syncOfflineCacheSet();
      connectionStatus.textContent = "Connected to Supabase";
      connectionStatus.classList.add("connected");
      renderTracks();
    } catch (err) {
      connectionStatus.textContent = "Offline / Error";
      connectionStatus.classList.remove("connected");
      showToast(err.message || "Failed to connect to Supabase", true);
      renderTracks();
    }
  }

  // Render Track List
  function renderTracks() {
    const tracks = getVisibleTracks();
    trackCountLabel.textContent = `${tracks.length} ${tracks.length === 1 ? "track" : "tracks"}`;

    if (tracks.length === 0) {
      trackListEl.innerHTML = "";
      emptyStateEl.classList.remove("hidden");
      if (state.searchQuery) {
        emptyTitleEl.textContent = "No matching tracks";
        emptySubtitleEl.textContent = `Nothing matched "${state.searchQuery}".`;
      } else if (state.activePlaylistId) {
        const pl = state.playlists.find((p) => p.id === state.activePlaylistId);
        emptyTitleEl.textContent = pl ? `"${pl.name}" is empty` : "Playlist is empty";
        emptySubtitleEl.textContent = "Tap the + icon on any song in All Songs to add it to this playlist.";
      } else if (state.filter === "favorites") {
        emptyTitleEl.textContent = "No favorites yet";
        emptySubtitleEl.textContent = "Tap the heart icon on any song to save it here.";
      } else if (state.filter === "offline") {
        emptyTitleEl.textContent = "No offline tracks";
        emptySubtitleEl.textContent = "Tap the offline-save icon on any track to keep it playable without internet.";
      } else {
        emptyTitleEl.textContent = "Your vault is empty";
        emptySubtitleEl.textContent = "Upload songs to Supabase Storage or click + Local Files to play from this device.";
      }
      return;
    }

    emptyStateEl.classList.add("hidden");
    trackListEl.innerHTML = tracks
      .map((track, idx) => {
        const isCurrent = track.key === state.currentTrackKey;
        const isFav = state.favorites.has(track.key);
        const isOffline = track.isLocal || state.offlineCached.has(track.key);

        const indexMarkup = isCurrent
          ? `<div class="eq-bars${state.isPlaying ? "" : " paused"}" aria-hidden="true"><span></span><span></span><span></span></div>`
          : `<span class="mono">${idx + 1}</span>`;

        const cloudActions = track.isLocal
          ? ""
          : `<button class="icon-btn subtle${isOffline ? " active" : ""}" data-action="offline" data-key="${escapeHtml(track.key)}" title="${isOffline ? "Remove offline cache" : "Save for offline playback"}" aria-label="Toggle offline cache">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="17" height="17">
                ${
                  isOffline
                    ? '<path d="M20 6 9 17l-5-5" stroke-linecap="round" stroke-linejoin="round" />'
                    : '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke-linecap="round" stroke-linejoin="round" />'
                }
              </svg>
            </button>
            <button class="icon-btn subtle" data-action="download" data-key="${escapeHtml(track.key)}" title="Download audio file to device" aria-label="Download audio file">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="17" height="17">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <button class="icon-btn subtle danger" data-action="delete" data-key="${escapeHtml(track.key)}" title="Delete from Supabase" aria-label="Delete track">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>`;

        return `
          <div class="track-row${isCurrent ? " playing" : ""}" role="listitem" data-key="${escapeHtml(track.key)}">
            <div class="track-index">${indexMarkup}</div>
            <div class="track-info">
              <div class="track-title">${escapeHtml(track.title)}</div>
              <div class="track-sub">
                ${isOffline ? '<span class="offline-dot" title="Available offline"></span>' : ""}
                <span>${escapeHtml(track.artist)}</span>
                <span>·</span>
                <span>${escapeHtml(track.album)}</span>
              </div>
            </div>
            <div class="track-actions">
              <span class="track-size mono">${formatBytes(track.size)}</span>
              <button class="icon-btn subtle" data-action="playlist" data-key="${escapeHtml(track.key)}" title="Add to playlist" aria-label="Add to playlist">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="17" height="17">
                  <path d="M12 5v14M5 12h14" stroke-linecap="round" />
                </svg>
              </button>
              <button class="icon-btn subtle${isFav ? " active" : ""}" data-action="favorite" data-key="${escapeHtml(track.key)}" title="Favorite" aria-label="Toggle favorite">
                <svg viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" width="17" height="17">
                  <path d="M12 21s-7-4.35-9.33-8.36C.77 9.4 2.42 5.5 6.2 5.5c2.1 0 3.57 1.15 4.3 2.3.73-1.15 2.2-2.3 4.3-2.3 3.78 0 5.43 3.9 3.53 7.14C19 16.65 12 21 12 21Z" stroke-linejoin="round" />
                </svg>
              </button>
              ${cloudActions}
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Playback Engine
  function updatePlayIcons() {
    playIcon.classList.toggle("hidden", state.isPlaying);
    pauseIcon.classList.toggle("hidden", !state.isPlaying);
    renderTracks();
  }

  function updateMediaSession(track) {
    if (!("mediaSession" in navigator) || !track) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album,
      artwork: [
        { src: new URL("./icon.svg", window.location.href).href, sizes: "512x512", type: "image/svg+xml" },
      ],
    });
  }

  function syncMediaSessionPosition() {
    if (!("mediaSession" in navigator) || !("setPositionState" in navigator.mediaSession)) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration: audio.duration,
          playbackRate: audio.playbackRate || 1,
          position: Math.min(audio.currentTime, audio.duration),
        });
      } catch {
        // Ignore invalid state errors
      }
    }
  }

  async function playTrackByKey(key) {
    const track = getAllTracks().find((t) => t.key === key);
    if (!track) return;

    state.currentTrackKey = track.key;
    nowTitleEl.textContent = track.title;
    nowArtistEl.textContent = `${track.artist} · ${track.album}`;
    document.title = `${track.title} — SoundVault`;

    audio.src = track.streamUrl;
    audio.load();
    updateMediaSession(track);

    try {
      await audio.play();
      state.isPlaying = true;
    } catch {
      state.isPlaying = false;
      showToast("Playback blocked or failed — tap Play to retry", true);
    }
    updatePlayIcons();
  }

  async function togglePlayPause() {
    if (!state.currentTrackKey) {
      const visible = getVisibleTracks();
      if (visible.length > 0) {
        await playTrackByKey(visible[0].key);
      }
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
        state.isPlaying = true;
      } catch {
        state.isPlaying = false;
      }
    } else {
      audio.pause();
      state.isPlaying = false;
    }
    updatePlayIcons();
  }

  function playAdjacent(step) {
    const list = getVisibleTracks();
    if (list.length === 0) return;

    if (state.shuffle && list.length > 1) {
      const others = list.filter((t) => t.key !== state.currentTrackKey);
      const randomTrack = others[Math.floor(Math.random() * others.length)];
      playTrackByKey(randomTrack.key);
      return;
    }

    const currentIdx = list.findIndex((t) => t.key === state.currentTrackKey);
    let nextIdx = currentIdx + step;
    if (nextIdx >= list.length) {
      if (state.repeat === "all") nextIdx = 0;
      else return;
    }
    if (nextIdx < 0) nextIdx = list.length - 1;
    playTrackByKey(list[nextIdx].key);
  }

  // Offline Cache & Direct Download
  async function toggleOfflineCache(track) {
    if (!("caches" in window)) {
      showToast("Offline caching is not supported in this browser", true);
      return;
    }

    const cache = await caches.open(OFFLINE_CACHE_NAME);
    if (state.offlineCached.has(track.key)) {
      await cache.delete(track.streamUrl);
      state.offlineCached.delete(track.key);
      persistSets();
      renderTracks();
      showToast(`Removed "${track.title}" from offline storage`);
      return;
    }

    showToast(`Saving "${track.title}" for offline playback...`);
    try {
      const res = await fetch(track.streamUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await cache.put(track.streamUrl, res.clone());
      state.offlineCached.add(track.key);
      persistSets();
      renderTracks();
      showToast(`Saved "${track.title}" for offline listening`);
    } catch (err) {
      showToast(`Offline save failed: ${err.message}`, true);
    }
  }

  function downloadTrackToDevice(track) {
    const a = document.createElement("a");
    a.href = track.downloadUrl;
    a.download = track.title;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloading "${track.title}"...`);
  }

  async function deleteCloudTrack(track) {
    if (!confirm(`Delete "${track.title}" from your SoundVault library?`)) return;
    try {
      // Delete storage object only if stored in Supabase Storage
      if (!/^https?:\/\//i.test(track.key)) {
        await fetch(`${state.supabaseUrl}/storage/v1/object/${BUCKET_NAME}/${encodeStoragePath(track.key)}`, {
          method: "DELETE",
          headers: supabaseHeaders(),
        });
      }

      // Delete metadata row
      const dbRes = await fetch(`${state.supabaseUrl}/rest/v1/tracks?id=eq.${encodeURIComponent(track.id)}`, {
        method: "DELETE",
        headers: supabaseHeaders(),
      });
      if (!dbRes.ok) throw new Error(`Delete failed (${dbRes.status})`);

      state.cloudTracks = state.cloudTracks.filter((t) => t.key !== track.key);
      state.favorites.delete(track.key);
      state.offlineCached.delete(track.key);
      persistSets();
      renderTracks();
      showToast(`Deleted "${track.title}"`);
    } catch (err) {
      showToast(err.message || "Delete failed", true);
    }
  }

  // Track list click delegation
  trackListEl.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("button[data-action]");
    if (actionBtn) {
      e.stopPropagation();
      const action = actionBtn.dataset.action;
      const key = actionBtn.dataset.key;
      const track = getAllTracks().find((t) => t.key === key);
      if (!track) return;

      if (action === "favorite") {
        if (state.favorites.has(key)) state.favorites.delete(key);
        else state.favorites.add(key);
        persistSets();
        renderTracks();
      } else if (action === "playlist") {
        openAddToPlaylistModal(track);
      } else if (action === "offline") {
        toggleOfflineCache(track);
      } else if (action === "download") {
        downloadTrackToDevice(track);
      } else if (action === "delete") {
        deleteCloudTrack(track);
      }
      return;
    }

    const row = e.target.closest(".track-row");
    if (!row) return;
    const key = row.dataset.key;
    if (key === state.currentTrackKey) {
      togglePlayPause();
    } else {
      playTrackByKey(key);
    }
  });

  let isSeeking = false;

  // Audio Events
  audio.addEventListener("timeupdate", () => {
    if (isSeeking) return;
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    seekBar.value = String(pct);
    currentTimeEl.textContent = formatTime(audio.currentTime);
    totalDurationEl.textContent = formatTime(audio.duration);
  });

  audio.addEventListener("loadedmetadata", () => {
    totalDurationEl.textContent = formatTime(audio.duration);
    syncMediaSessionPosition();
  });

  audio.addEventListener("play", () => {
    state.isPlaying = true;
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
    syncMediaSessionPosition();
    updatePlayIcons();
  });

  audio.addEventListener("pause", () => {
    state.isPlaying = false;
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
    updatePlayIcons();
  });

  audio.addEventListener("ended", () => {
    if (state.repeat === "one") {
      audio.currentTime = 0;
      audio.play();
      return;
    }
    playAdjacent(1);
  });

  audio.addEventListener("error", () => {
    state.isPlaying = false;
    updatePlayIcons();
    showToast("Could not load this audio stream — try another track or refresh", true);
  });

  seekBar.addEventListener("input", () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    isSeeking = true;
    const previewTime = (Number(seekBar.value) / 100) * audio.duration;
    currentTimeEl.textContent = formatTime(previewTime);
  });

  seekBar.addEventListener("change", () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      isSeeking = false;
      return;
    }
    const targetTime = (Number(seekBar.value) / 100) * audio.duration;
    audio.currentTime = targetTime;
    isSeeking = false;
    syncMediaSessionPosition();
  });

  // Transport controls
  playPauseBtn.addEventListener("click", togglePlayPause);
  prevBtn.addEventListener("click", () => {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
    } else {
      playAdjacent(-1);
    }
  });
  nextBtn.addEventListener("click", () => playAdjacent(1));

  shuffleBtn.addEventListener("click", () => {
    state.shuffle = !state.shuffle;
    shuffleBtn.classList.toggle("active", state.shuffle);
    showToast(state.shuffle ? "Shuffle on" : "Shuffle off");
  });

  repeatBtn.addEventListener("click", () => {
    const order = ["off", "all", "one"];
    state.repeat = order[(order.indexOf(state.repeat) + 1) % order.length];
    repeatBtn.classList.toggle("active", state.repeat !== "off");
    repeatOneBadge.classList.toggle("hidden", state.repeat !== "one");
    repeatBtn.title = `Repeat: ${state.repeat}`;
    showToast(`Repeat: ${state.repeat}`);
  });

  // Volume
  audio.volume = state.lastVolume;
  volumeBar.value = String(state.lastVolume);

  volumeBar.addEventListener("input", () => {
    const v = Number(volumeBar.value);
    audio.volume = v;
    if (v > 0) state.lastVolume = v;
    localStorage.setItem(STORAGE_KEYS.volume, String(v));
  });

  muteBtn.addEventListener("click", () => {
    if (audio.volume > 0) {
      state.lastVolume = audio.volume;
      audio.volume = 0;
      volumeBar.value = "0";
    } else {
      audio.volume = state.lastVolume || 1;
      volumeBar.value = String(audio.volume);
    }
  });

  // Media Session Action Handlers (Lock Screen & Bluetooth Controls)
  if ("mediaSession" in navigator) {
    const safeHandler = (action, fn) => {
      try {
        navigator.mediaSession.setActionHandler(action, fn);
      } catch {
        // Unsupported action in this browser
      }
    };
    safeHandler("play", () => audio.play());
    safeHandler("pause", () => audio.pause());
    safeHandler("previoustrack", () => playAdjacent(-1));
    safeHandler("nexttrack", () => playAdjacent(1));
    safeHandler("seekbackward", (details) => {
      audio.currentTime = Math.max(0, audio.currentTime - (details.seekOffset || 10));
      syncMediaSessionPosition();
    });
    safeHandler("seekforward", (details) => {
      audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + (details.seekOffset || 10));
      syncMediaSessionPosition();
    });
    safeHandler("seekto", (details) => {
      if (details.seekTime != null) {
        audio.currentTime = details.seekTime;
        syncMediaSessionPosition();
      }
    });
  }

  // Search & Filters
  searchInput.addEventListener("input", () => {
    state.searchQuery = searchInput.value;
    clearSearchBtn.classList.toggle("hidden", !state.searchQuery);
    renderTracks();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    state.searchQuery = "";
    clearSearchBtn.classList.add("hidden");
    renderTracks();
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      state.activePlaylistId = null;
      state.filter = btn.dataset.filter;
      renderPlaylistPills();
      renderTracks();
    });
  });

  // Local Files loader (instant playback without backend)
  localFilesInput.addEventListener("change", () => {
    const files = Array.from(localFilesInput.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      const objectUrl = URL.createObjectURL(file);
      state.localTracks.unshift({
        key: `local/${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name}`,
        title: file.name.replace(/\.[^/.]+$/, ""),
        artist: "Local Device",
        album: "On-Device Audio",
        size: file.size,
        streamUrl: objectUrl,
        downloadUrl: objectUrl,
        isLocal: true,
      });
    }
    localFilesInput.value = "";
    renderTracks();
    showToast(`Added ${files.length} local ${files.length === 1 ? "song" : "songs"}`);
  });

  refreshBtn.addEventListener("click", () => fetchCloudTracks());

  // Modals
  function openModal(modal) {
    modal.classList.remove("hidden");
  }

  function closeModal(modal) {
    modal.classList.add("hidden");
  }

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.close);
      if (target) closeModal(target);
    });
  });

  [settingsModal, uploadModal, archiveModal, createPlaylistModal, addToPlaylistModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  function openSettings() {
    supabaseUrlInput.value = state.supabaseUrl;
    supabaseKeyInput.value = state.supabaseKey;
    openModal(settingsModal);
  }

  document.getElementById("openSettingsBtn").addEventListener("click", openSettings);
  document.getElementById("bannerSettingsBtn").addEventListener("click", openSettings);

  settingsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    state.supabaseUrl = supabaseUrlInput.value.trim().replace(/\/+$/, "");
    state.supabaseKey = supabaseKeyInput.value.trim();
    localStorage.setItem(STORAGE_KEYS.supabaseUrl, state.supabaseUrl);
    localStorage.setItem(STORAGE_KEYS.supabaseKey, state.supabaseKey);
    closeModal(settingsModal);
    await fetchCloudTracks();
  });

  // Parse "Artist - Title.mp3" or fallback to filename
  function parseFileMetadata(fileName, fallbackArtist, fallbackAlbum) {
    const base = fileName.replace(/\.[^/.]+$/, "").trim();
    let title = base;
    let artist = fallbackArtist || "Unknown Artist";
    const album = fallbackAlbum || "Unknown Album";

    const sepMatch = base.match(/^(.+?)\s[-–—]\s(.+)$/);
    if (sepMatch) {
      if (!fallbackArtist) artist = sepMatch[1].trim();
      title = sepMatch[2].trim();
    }
    return { title: title || base, artist, album };
  }

  // Upload Flow (Single & Bulk Upload to Supabase Storage + tracks table)
  document.getElementById("openUploadBtn").addEventListener("click", () => {
    if (!state.supabaseUrl || !state.supabaseKey) {
      showToast("Connect your Supabase project first", true);
      openSettings();
      return;
    }
    uploadForm.reset();
    singleTitleField.classList.remove("hidden");
    uploadProgressWrap.classList.add("hidden");
    uploadProgressFill.style.width = "0%";
    dropzoneText.textContent = "Tap to choose one or many audio files, or drag & drop here";
    uploadSubmitBtn.textContent = "Upload Songs";
    openModal(uploadModal);
  });

  uploadFileInput.addEventListener("change", () => {
    const files = Array.from(uploadFileInput.files || []);
    if (files.length === 0) return;

    if (files.length === 1) {
      const file = files[0];
      singleTitleField.classList.remove("hidden");
      dropzoneText.textContent = `${file.name} (${formatBytes(file.size)})`;
      const parsed = parseFileMetadata(file.name, "", "");
      if (!uploadTitleInput.value) uploadTitleInput.value = parsed.title;
      if (!uploadArtistInput.value && parsed.artist !== "Unknown Artist") {
        uploadArtistInput.value = parsed.artist;
      }
      uploadSubmitBtn.textContent = "Upload Song";
    } else {
      const totalSize = files.reduce((sum, f) => sum + f.size, 0);
      singleTitleField.classList.add("hidden");
      uploadTitleInput.value = "";
      dropzoneText.textContent = `${files.length} songs selected (${formatBytes(totalSize)} total)`;
      uploadSubmitBtn.textContent = `Upload ${files.length} Songs`;
    }
  });

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dragover");
  });

  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer?.files?.length) {
      uploadFileInput.files = e.dataTransfer.files;
      uploadFileInput.dispatchEvent(new Event("change"));
    }
  });

  async function uploadSingleTrack(file, overrideTitle, overrideArtist, overrideAlbum) {
    const parsed = parseFileMetadata(file.name, overrideArtist, overrideAlbum);
    const title = overrideTitle || parsed.title;
    const artist = parsed.artist;
    const album = parsed.album;
    const uniqueSuffix = Math.random().toString(36).slice(2, 7);
    const filePath = `${Date.now()}-${uniqueSuffix}-${sanitizeFileName(file.name)}`;

    // 1. Upload audio file to Supabase Storage
    const uploadRes = await fetch(
      `${state.supabaseUrl}/storage/v1/object/${BUCKET_NAME}/${encodeStoragePath(filePath)}`,
      {
        method: "POST",
        headers: supabaseHeaders({
          "Content-Type": file.type || "audio/mpeg",
          "x-upsert": "true",
        }),
        body: file,
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Storage error (${uploadRes.status}): ${errText}`);
    }

    // 2. Save metadata row in tracks table
    const dbRes = await fetch(`${state.supabaseUrl}/rest/v1/tracks`, {
      method: "POST",
      headers: supabaseHeaders({
        "Content-Type": "application/json",
        Prefer: "return=representation",
      }),
      body: JSON.stringify({
        title,
        artist,
        album,
        file_path: filePath,
        size: file.size,
      }),
    });

    if (!dbRes.ok) {
      const errText = await dbRes.text();
      throw new Error(`DB error (${dbRes.status}): ${errText}`);
    }

    return title;
  }

  uploadForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const files = Array.from(uploadFileInput.files || []);
    if (files.length === 0) return;

    const isBulk = files.length > 1;
    const overrideTitle = isBulk ? "" : uploadTitleInput.value.trim();
    const overrideArtist = uploadArtistInput.value.trim();
    const overrideAlbum = uploadAlbumInput.value.trim();

    uploadSubmitBtn.disabled = true;
    uploadSubmitBtn.textContent = isBulk ? `Uploading 0/${files.length}...` : "Uploading...";
    uploadProgressWrap.classList.remove("hidden");
    uploadProgressFill.style.width = "0%";
    uploadProgressPct.textContent = "0%";

    let succeeded = 0;
    let failed = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      uploadProgressLabel.textContent = `Uploading ${i + 1} / ${files.length}: ${file.name}`;
      uploadSubmitBtn.textContent = isBulk ? `Uploading ${i + 1}/${files.length}...` : "Uploading...";

      try {
        await uploadSingleTrack(file, overrideTitle, overrideArtist, overrideAlbum);
        succeeded++;
      } catch (err) {
        failed++;
        showToast(`Failed "${file.name}": ${err.message}`, true);
      }

      const pct = Math.round(((i + 1) / files.length) * 100);
      uploadProgressFill.style.width = `${pct}%`;
      uploadProgressPct.textContent = `${pct}%`;
    }

    uploadSubmitBtn.disabled = false;
    uploadSubmitBtn.textContent = "Upload Songs";

    if (succeeded > 0) {
      await fetchCloudTracks();
      closeModal(uploadModal);
      showToast(
        failed > 0
          ? `Uploaded ${succeeded} songs (${failed} failed)`
          : succeeded === 1
            ? "Uploaded 1 song"
            : `Uploaded ${succeeded} songs!`
      );
    }
  });

  // Archive.org 1-Click Collection Importer
  function extractArchiveId(raw) {
    const trimmed = raw.trim();
    const match = trimmed.match(/archive\.org\/(?:details|download|metadata)\/([^/?#]+)/i);
    return match ? decodeURIComponent(match[1]) : trimmed.replace(/^\/+|\/+$/g, "");
  }

  document.getElementById("openArchiveBtn").addEventListener("click", () => {
    if (!state.supabaseUrl || !state.supabaseKey) {
      showToast("Connect your Supabase project first", true);
      openSettings();
      return;
    }
    archiveForm.reset();
    archiveStatusBox.classList.add("hidden");
    archiveSubmitBtn.disabled = false;
    archiveSubmitBtn.textContent = "Import All Tracks";
    openModal(archiveModal);
  });

  archiveForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const archiveId = extractArchiveId(archiveUrlInput.value);
    if (!archiveId) return;

    const customArtist = archiveArtistInput.value.trim();
    const customAlbum = archiveAlbumInput.value.trim();

    archiveSubmitBtn.disabled = true;
    archiveSubmitBtn.textContent = "Importing...";
    archiveStatusBox.classList.remove("hidden");
    archiveStatusLabel.textContent = `Fetching tracks from archive.org/details/${archiveId}...`;

    try {
      const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(archiveId)}`);
      if (!metaRes.ok) throw new Error(`Archive.org error (${metaRes.status})`);
      const meta = await metaRes.json();

      const files = Array.isArray(meta.files) ? meta.files : [];
      const extPriority = { ".mp3": 1, ".m4a": 2, ".aac": 3, ".flac": 4, ".ogg": 5, ".opus": 6, ".wav": 7 };

      // Deduplicate tracks when Archive.org has both .mp3 and .ogg derivatives of the same song
      const byBaseName = new Map();
      for (const f of files) {
        if (!f || !f.name) continue;
        const lower = f.name.toLowerCase();
        const ext = Object.keys(extPriority).find((eKey) => lower.endsWith(eKey));
        if (!ext) continue;
        // Skip sample/waveform/peak files
        if (lower.includes("_spectrogram") || lower.includes("_esshigh")) continue;

        const base = f.name.slice(0, -ext.length).toLowerCase();
        const existing = byBaseName.get(base);
        if (!existing || extPriority[ext] < extPriority[existing.ext]) {
          byBaseName.set(base, { file: f, ext });
        }
      }

      const selected = Array.from(byBaseName.values()).map((entry) => entry.file);
      if (selected.length === 0) {
        throw new Error("No audio files (.mp3/.m4a/.flac/.ogg) found in that Archive.org item");
      }

      const itemTitle = Array.isArray(meta.metadata?.title)
        ? meta.metadata.title[0]
        : meta.metadata?.title || archiveId;
      const itemCreator = Array.isArray(meta.metadata?.creator)
        ? meta.metadata.creator[0]
        : meta.metadata?.creator || "";

      const rows = selected.map((f) => {
        const fileNameOnly = f.name.split("/").pop() || f.name;
        const parsed = parseFileMetadata(fileNameOnly, customArtist || f.creator || itemCreator, customAlbum || f.album || itemTitle);
        const title = (f.title && String(f.title).trim()) || parsed.title;
        const artist = customArtist || (f.creator && String(f.creator).trim()) || parsed.artist;
        const album = customAlbum || (f.album && String(f.album).trim()) || parsed.album;
        const directUrl = `https://archive.org/download/${encodeURIComponent(archiveId)}/${encodeStoragePath(f.name)}`;

        return {
          title,
          artist,
          album,
          file_path: directUrl,
          size: Number(f.size) || 0,
        };
      });

      archiveStatusLabel.textContent = `Saving ${rows.length} tracks to your Supabase library...`;

      // Insert in chunks of 50 (ignoring duplicates on file_path)
      const chunkSize = 50;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const dbRes = await fetch(`${state.supabaseUrl}/rest/v1/tracks?on_conflict=file_path`, {
          method: "POST",
          headers: supabaseHeaders({
            "Content-Type": "application/json",
            Prefer: "resolution=ignore-duplicates,return=minimal",
          }),
          body: JSON.stringify(chunk),
        });
        if (!dbRes.ok) {
          const errText = await dbRes.text();
          throw new Error(`Supabase insert failed (${dbRes.status}): ${errText}`);
        }
      }

      closeModal(archiveModal);
      showToast(`Imported ${rows.length} tracks from Archive.org!`);
      await fetchCloudTracks();
    } catch (err) {
      showToast(err.message || "Archive import failed", true);
      archiveStatusLabel.textContent = err.message || "Import failed";
    } finally {
      archiveSubmitBtn.disabled = false;
      archiveSubmitBtn.textContent = "Import All Tracks";
    }
  });

  // Playlists Management
  function createPlaylist(name, initialTrackKey = null) {
    const clean = name.trim();
    if (!clean) return null;
    const pl = {
      id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      trackKeys: initialTrackKey ? [initialTrackKey] : [],
    };
    state.playlists.push(pl);
    persistPlaylists();
    renderPlaylistPills();
    return pl;
  }

  createPlaylistBtn.addEventListener("click", () => {
    createPlaylistForm.reset();
    openModal(createPlaylistModal);
    setTimeout(() => playlistNameInput.focus(), 50);
  });

  createPlaylistForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const pl = createPlaylist(playlistNameInput.value);
    if (!pl) return;
    closeModal(createPlaylistModal);
    showToast(`Created playlist "${pl.name}"`);
  });

  playlistPillsEl.addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-delete-playlist]");
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.dataset.deletePlaylist;
      const pl = state.playlists.find((p) => p.id === id);
      if (!pl) return;
      if (!confirm(`Delete playlist "${pl.name}"? (Your songs stay in All Songs)`)) return;
      state.playlists = state.playlists.filter((p) => p.id !== id);
      if (state.activePlaylistId === id) {
        state.activePlaylistId = null;
        tabBtns.forEach((b) => {
          const isAll = b.dataset.filter === "all";
          b.classList.toggle("active", isAll);
          b.setAttribute("aria-selected", String(isAll));
        });
      }
      persistPlaylists();
      renderPlaylistPills();
      renderTracks();
      showToast(`Deleted playlist "${pl.name}"`);
      return;
    }

    const pill = e.target.closest("[data-playlist-id]");
    if (!pill) return;
    const id = pill.dataset.playlistId;

    if (state.activePlaylistId === id) {
      state.activePlaylistId = null;
      tabBtns.forEach((b) => {
        const isAll = b.dataset.filter === "all";
        b.classList.toggle("active", isAll);
        b.setAttribute("aria-selected", String(isAll));
      });
    } else {
      state.activePlaylistId = id;
      tabBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
    }
    renderPlaylistPills();
    renderTracks();
  });

  function renderPlaylistChecklist() {
    const trackKey = state.pendingPlaylistTrackKey;
    if (state.playlists.length === 0) {
      playlistChecklistEl.innerHTML = `<div class="muted" style="padding:8px 0;">No playlists yet — create your first one below!</div>`;
      return;
    }
    playlistChecklistEl.innerHTML = state.playlists
      .map((pl) => {
        const checked = pl.trackKeys.includes(trackKey);
        return `
          <label class="playlist-check-item">
            <span class="playlist-check-left">
              <input type="checkbox" data-check-playlist="${escapeHtml(pl.id)}" ${checked ? "checked" : ""} />
              <span>${escapeHtml(pl.name)}</span>
            </span>
            <span class="muted mono">${pl.trackKeys.length}</span>
          </label>
        `;
      })
      .join("");
  }

  function openAddToPlaylistModal(track) {
    state.pendingPlaylistTrackKey = track.key;
    addToPlaylistTrackName.textContent = `${track.title} — ${track.artist}`;
    quickPlaylistForm.reset();
    renderPlaylistChecklist();
    openModal(addToPlaylistModal);
  }

  playlistChecklistEl.addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-check-playlist]");
    if (!cb || !state.pendingPlaylistTrackKey) return;
    const pl = state.playlists.find((p) => p.id === cb.dataset.checkPlaylist);
    if (!pl) return;

    if (cb.checked) {
      if (!pl.trackKeys.includes(state.pendingPlaylistTrackKey)) {
        pl.trackKeys.push(state.pendingPlaylistTrackKey);
      }
      showToast(`Added to "${pl.name}"`);
    } else {
      pl.trackKeys = pl.trackKeys.filter((k) => k !== state.pendingPlaylistTrackKey);
      showToast(`Removed from "${pl.name}"`);
    }
    persistPlaylists();
    renderPlaylistPills();
    renderPlaylistChecklist();
    if (state.activePlaylistId === pl.id) renderTracks();
  });

  quickPlaylistForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = quickPlaylistNameInput.value.trim();
    if (!name || !state.pendingPlaylistTrackKey) return;
    const pl = createPlaylist(name, state.pendingPlaylistTrackKey);
    if (!pl) return;
    quickPlaylistNameInput.value = "";
    renderPlaylistChecklist();
    showToast(`Created "${pl.name}" & added song`);
  });

  // Keyboard shortcuts (desktop)
  document.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
    if (e.code === "Space") {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key === "/") {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === "ArrowRight") {
      audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
    } else if (e.key === "ArrowLeft") {
      audio.currentTime = Math.max(0, audio.currentTime - 5);
    } else if (e.key.toLowerCase() === "n") {
      playAdjacent(1);
    } else if (e.key.toLowerCase() === "p") {
      playAdjacent(-1);
    }
  });

  // Register Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // SW registration may fail on file:// origins
    });
  }

  // Initial Load
  renderPlaylistPills();
  fetchCloudTracks();
})();
