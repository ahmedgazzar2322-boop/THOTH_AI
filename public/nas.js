/**
 * THOTH NAS Cloud & Flash Drive Storage Client Engine
 * Handles live telemetry, drive selection, drag-and-drop uploads,
 * media streaming, folder navigation, and global remote access.
 */

(function () {
  let currentNasPath = '';
  let currentViewMode = 'grid'; // 'grid' or 'list'
  let currentFilter = 'all';
  let cachedEntries = [];
  let storageStatus = null;

  function getApiUrl(endpoint) {
    const bridge = localStorage.getItem('thoth_nas_home_bridge') || '';
    if (bridge && bridge.startsWith('http')) {
      return bridge.replace(/\/+$/, '') + endpoint;
    }
    return endpoint;
  }

  // Initialize once DOM is ready
  document.addEventListener('DOMContentLoaded', () => {
    initNasEngine();
  });

  function initNasEngine() {
    setupEventListeners();
    refreshNasStatus();
    loadNasDirectory('');
    fetchAvailableDrives();

    // Auto-refresh status periodically
    setInterval(refreshNasStatus, 15000);
  }

  // ── Event Listeners ───────────────────────────────────────────────
  function setupEventListeners() {
    // Refresh button
    const refreshBtn = document.getElementById('nas-btn-refresh');
    if (refreshBtn) refreshBtn.addEventListener('click', () => {
      refreshNasStatus();
      loadNasDirectory(currentNasPath);
    });

    // Drive selector change
    const driveSelect = document.getElementById('nas-drive-select');
    if (driveSelect) {
      driveSelect.addEventListener('change', async (e) => {
        const selectedPath = e.target.value;
        if (!selectedPath) return;
        try {
          await fetch(getApiUrl('/api/nas/config'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ activePath: selectedPath })
          });
          currentNasPath = '';
          await refreshNasStatus();
          await loadNasDirectory('');
          showToast('Storage Target Changed', `Active drive set to: ${selectedPath}`, 'info');
        } catch (err) {
          showToast('Drive Switch Error', err.message, 'error');
        }
      });
    }

    // View mode toggle
    const viewGridBtn = document.getElementById('nas-view-grid-btn');
    const viewListBtn = document.getElementById('nas-view-list-btn');
    if (viewGridBtn && viewListBtn) {
      viewGridBtn.addEventListener('click', () => {
        currentViewMode = 'grid';
        viewGridBtn.classList.add('nas-btn-primary');
        viewGridBtn.classList.remove('nas-btn-ghost');
        viewListBtn.classList.remove('nas-btn-primary');
        viewListBtn.classList.add('nas-btn-ghost');
        renderEntries();
      });
      viewListBtn.addEventListener('click', () => {
        currentViewMode = 'list';
        viewListBtn.classList.add('nas-btn-primary');
        viewListBtn.classList.remove('nas-btn-ghost');
        viewGridBtn.classList.remove('nas-btn-primary');
        viewGridBtn.classList.add('nas-btn-ghost');
        renderEntries();
      });
    }

    // Category filter buttons
    document.querySelectorAll('.nas-filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.nas-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter || 'all';
        renderEntries();
      });
    });

    // Search input
    const searchInput = document.getElementById('nas-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        renderEntries();
      });
    }

    // Drag & Drop Upload Zone
    const dropzone = document.getElementById('nas-dropzone');
    const fileInput = document.getElementById('nas-file-input');

    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());

      ['dragenter', 'dragover'].forEach(evtName => {
        dropzone.addEventListener(evtName, (e) => {
          e.preventDefault();
          dropzone.classList.add('drag-active');
        });
      });

      ['dragleave', 'drop'].forEach(evtName => {
        dropzone.addEventListener(evtName, (e) => {
          e.preventDefault();
          dropzone.classList.remove('drag-active');
        });
      });

      dropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files && files.length) handleFileUpload(files);
      });

      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length) {
          handleFileUpload(e.target.files);
        }
      });
    }

    // New Folder Button
    const newFolderBtn = document.getElementById('nas-btn-new-folder');
    if (newFolderBtn) {
      newFolderBtn.addEventListener('click', promptCreateFolder);
    }

    // 1-Click System Snapshot Backup Button
    const syncVaultsBtn = document.getElementById('nas-btn-sync-vaults');
    if (syncVaultsBtn) {
      syncVaultsBtn.addEventListener('click', handleVaultsBackup);
    }

    // Global Remote Tunnel Start / Stop
    const tunnelToggleBtn = document.getElementById('nas-btn-toggle-tunnel');
    if (tunnelToggleBtn) {
      tunnelToggleBtn.addEventListener('click', toggleRemoteTunnel);
    }

    // QR Code modal trigger
    const qrBtn = document.getElementById('nas-btn-qr');
    if (qrBtn) {
      qrBtn.addEventListener('click', showQrModal);
    }

    // Modal Close buttons
    document.querySelectorAll('.nas-modal-close').forEach(btn => {
      btn.addEventListener('click', closeAllModals);
    });
  }

  // ── Live Storage Telemetry ────────────────────────────────────────
  async function refreshNasStatus() {
    try {
      const res = await fetch(getApiUrl('/api/nas/status'));
      if (!res.ok) return;
      storageStatus = await res.json();

      // Update storage gauges
      const meterFill = document.getElementById('nas-meter-fill');
      const usedText = document.getElementById('nas-used-gb');
      const freeText = document.getElementById('nas-free-gb');
      const totalText = document.getElementById('nas-total-gb');
      const percentText = document.getElementById('nas-percent-used');
      const driveLabel = document.getElementById('nas-active-drive-label');

      if (meterFill) meterFill.style.width = `${storageStatus.percentUsed || 0}%`;
      if (usedText) usedText.innerText = `${storageStatus.usedGB || 0} GB`;
      if (freeText) freeText.innerText = `${storageStatus.freeGB || 0} GB Free`;
      if (totalText) totalText.innerText = `of ${storageStatus.totalGB || 0} GB Total`;
      if (percentText) percentText.innerText = `${storageStatus.percentUsed || 0}%`;
      if (driveLabel) driveLabel.innerText = storageStatus.driveLabel || 'Storage Volume';

      // Update Flash Drive / Removable Badge
      const usbBadge = document.getElementById('nas-usb-badge');
      if (usbBadge) {
        if (storageStatus.isRemovable) {
          usbBadge.className = 'nas-badge nas-badge-usb';
          usbBadge.innerHTML = '<i class="fa-solid fa-usb"></i> USB Flash Drive';
        } else {
          usbBadge.className = 'nas-badge nas-badge-offline';
          usbBadge.innerHTML = '<i class="fa-solid fa-hard-drive"></i> Local Volume';
        }
      }

      // Update Remote Tunnel Status
      const remoteBadge = document.getElementById('nas-remote-badge');
      const remoteUrlInput = document.getElementById('nas-remote-url-input');
      const tunnelToggleBtn = document.getElementById('nas-btn-toggle-tunnel');

      if (storageStatus.isRemoteActive && storageStatus.remoteUrl) {
        if (remoteBadge) {
          remoteBadge.className = 'nas-badge nas-badge-live';
          remoteBadge.innerHTML = '<i class="fa-solid fa-globe"></i> Global Online';
        }
        if (remoteUrlInput) remoteUrlInput.value = storageStatus.remoteUrl;
        if (tunnelToggleBtn) {
          tunnelToggleBtn.className = 'nas-btn nas-btn-ghost';
          tunnelToggleBtn.innerHTML = '<i class="fa-solid fa-power-off"></i> Stop Remote';
        }
      } else {
        if (remoteBadge) {
          remoteBadge.className = 'nas-badge nas-badge-offline';
          remoteBadge.innerHTML = '<i class="fa-solid fa-lock"></i> LAN Only';
        }
        if (remoteUrlInput) remoteUrlInput.value = 'http://192.168.1.12:3000 (Local Wi-Fi)';
        if (tunnelToggleBtn) {
          tunnelToggleBtn.className = 'nas-btn nas-btn-primary';
          tunnelToggleBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Enable Global Link';
        }
      }

      // Update last backup timestamp
      const lastBackupElem = document.getElementById('nas-last-backup-tag');
      if (lastBackupElem) {
        lastBackupElem.innerText = storageStatus.lastBackup
          ? new Date(storageStatus.lastBackup).toLocaleString()
          : 'Never';
      }
    } catch (err) {
      console.error('[NAS Client] Status refresh failed:', err);
    }
  }

  // ── Drive Detection ───────────────────────────────────────────────
  async function fetchAvailableDrives() {
    try {
      const res = await fetch(getApiUrl('/api/nas/drives'));
      if (!res.ok) return;
      const data = await res.json();
      const select = document.getElementById('nas-drive-select');
      if (!select || !data.drives) return;

      select.innerHTML = '';

      data.drives.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.path;
        opt.innerText = `${d.name} (${d.freeGB} GB Free / ${d.totalGB} GB)`;
        if (storageStatus && storageStatus.activePath && (storageStatus.activePath === d.path || (d.path !== '/' && storageStatus.activePath.startsWith(d.path)))) {
          opt.selected = true;
        }
        select.appendChild(opt);
      });
    } catch (err) {
      console.error('[NAS Client] Drives fetch failed:', err);
    }
  }

  async function loadNasDirectory(subPath) {
    try {
      const activeBase = (storageStatus && storageStatus.activePath) || (document.getElementById('nas-drive-select')?.value) || '';
      const res = await fetch(getApiUrl('/api/nas/list'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: subPath, base: activeBase })
      });

      const data = await res.json();
      if (data.error) {
        showToast('Directory Error', data.error, 'error');
        return;
      }

      currentNasPath = data.currentPath || '';
      cachedEntries = data.entries || [];

      renderBreadcrumbs(currentNasPath);
      renderEntries();
    } catch (err) {
      showToast('Navigation Error', err.message, 'error');
    }
  }

  function renderBreadcrumbs(currentPath) {
    const container = document.getElementById('nas-breadcrumbs');
    if (!container) return;

    container.innerHTML = '';

    // Root crumb
    const rootLabel = (storageStatus && storageStatus.driveLabel) || 'Storage Root';
    const rootIcon = storageStatus && storageStatus.isRemovable ? 'fa-usb' : 'fa-hard-drive';
    const rootCrumb = document.createElement('span');
    rootCrumb.className = `nas-crumb-item ${!currentPath ? 'active' : ''}`;
    rootCrumb.innerHTML = `<i class="fa-solid ${rootIcon}"></i> <span>${escapeHtml(rootLabel)}</span>`;
    rootCrumb.addEventListener('click', () => loadNasDirectory(''));
    container.appendChild(rootCrumb);

    if (!currentPath) return;

    const parts = currentPath.split('/').filter(Boolean);
    let cumulative = '';

    parts.forEach((part, index) => {
      cumulative += (cumulative ? '/' : '') + part;
      const isLast = index === parts.length - 1;

      const sep = document.createElement('span');
      sep.className = 'nas-crumb-sep';
      sep.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
      container.appendChild(sep);

      const crumb = document.createElement('span');
      crumb.className = `nas-crumb-item ${isLast ? 'active' : ''}`;
      crumb.innerText = part;
      if (!isLast) {
        const targetPath = cumulative;
        crumb.addEventListener('click', () => loadNasDirectory(targetPath));
      }
      container.appendChild(crumb);
    });
  }

  function renderEntries() {
    const container = document.getElementById('nas-file-viewport');
    if (!container) return;

    const searchKeyword = (document.getElementById('nas-search-input')?.value || '').toLowerCase().trim();

    let filtered = cachedEntries.filter(entry => {
      // Filter by search
      if (searchKeyword && !entry.name.toLowerCase().includes(searchKeyword)) {
        return false;
      }
      // Filter by category
      if (currentFilter !== 'all') {
        if (currentFilter === 'folders' && !entry.isDirectory) return false;
        if (currentFilter !== 'folders' && entry.category !== currentFilter) return false;
      }
      return true;
    });

    container.innerHTML = '';

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 3rem; color: #94a3b8;">
          <i class="fa-solid fa-folder-open" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.4;"></i>
          <p>No files found in this folder.</p>
        </div>
      `;
      return;
    }

    if (currentViewMode === 'grid') {
      const grid = document.createElement('div');
      grid.className = 'nas-grid-view';

      filtered.forEach(entry => {
        const card = document.createElement('div');
        card.className = 'nas-file-card';

        const iconClass = getCategoryIcon(entry.category, entry.isDirectory);

        card.innerHTML = `
          <div class="nas-file-icon ${getCategoryColorClass(entry.category)}">
            <i class="${iconClass}"></i>
          </div>
          <div class="nas-file-name" title="${entry.name}">${entry.name}</div>
          <div class="nas-file-meta">${entry.isDirectory ? 'Folder' : entry.sizeFormatted}</div>
          <div class="nas-file-actions">
            ${!entry.isDirectory ? `<button class="nas-action-icon-btn nas-action-download" title="Download"><i class="fa-solid fa-download"></i></button>` : ''}
            ${!entry.isDirectory ? `<button class="nas-action-icon-btn nas-action-preview" title="Preview / Play"><i class="fa-solid fa-play"></i></button>` : ''}
            <button class="nas-action-icon-btn nas-action-rename" title="Rename"><i class="fa-solid fa-pen"></i></button>
            <button class="nas-action-icon-btn nas-action-delete" title="Delete"><i class="fa-solid fa-trash"></i></button>
          </div>
        `;

        // Card click handler
        card.addEventListener('click', (e) => {
          if (e.target.closest('.nas-action-icon-btn')) return;
          if (entry.isDirectory) {
            loadNasDirectory(entry.path);
          } else {
            previewFile(entry);
          }
        });

        // Action button listeners
        const downloadBtn = card.querySelector('.nas-action-download');
        if (downloadBtn) {
          downloadBtn.addEventListener('click', () => downloadFile(entry.path));
        }

        const previewBtn = card.querySelector('.nas-action-preview');
        if (previewBtn) {
          previewBtn.addEventListener('click', () => previewFile(entry));
        }

        const renameBtn = card.querySelector('.nas-action-rename');
        if (renameBtn) {
          renameBtn.addEventListener('click', () => promptRename(entry));
        }

        const deleteBtn = card.querySelector('.nas-action-delete');
        if (deleteBtn) {
          deleteBtn.addEventListener('click', () => promptDelete(entry));
        }

        grid.appendChild(card);
      });

      container.appendChild(grid);
    } else {
      // List View
      const list = document.createElement('div');
      list.className = 'nas-list-view';

      filtered.forEach(entry => {
        const row = document.createElement('div');
        row.className = 'nas-list-row';

        const iconClass = getCategoryIcon(entry.category, entry.isDirectory);

        row.innerHTML = `
          <div class="nas-list-left">
            <i class="${iconClass} nas-list-icon ${getCategoryColorClass(entry.category)}"></i>
            <span class="nas-list-title" title="${entry.name}">${entry.name}</span>
          </div>
          <div class="nas-list-right">
            <span class="nas-list-size">${entry.isDirectory ? '--' : entry.sizeFormatted}</span>
            <span class="nas-list-date">${new Date(entry.modified).toLocaleDateString()}</span>
            <div class="nas-file-actions" style="margin-top: 0; opacity: 1;">
              ${!entry.isDirectory ? `<button class="nas-action-icon-btn nas-action-download" title="Download"><i class="fa-solid fa-download"></i></button>` : ''}
              ${!entry.isDirectory ? `<button class="nas-action-icon-btn nas-action-preview" title="Preview / Play"><i class="fa-solid fa-play"></i></button>` : ''}
              <button class="nas-action-icon-btn nas-action-rename" title="Rename"><i class="fa-solid fa-pen"></i></button>
              <button class="nas-action-icon-btn nas-action-delete" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
        `;

        row.addEventListener('click', (e) => {
          if (e.target.closest('.nas-action-icon-btn')) return;
          if (entry.isDirectory) {
            loadNasDirectory(entry.path);
          } else {
            previewFile(entry);
          }
        });

        const downloadBtn = row.querySelector('.nas-action-download');
        if (downloadBtn) downloadBtn.addEventListener('click', () => downloadFile(entry.path));

        const previewBtn = row.querySelector('.nas-action-preview');
        if (previewBtn) previewBtn.addEventListener('click', () => previewFile(entry));

        const renameBtn = row.querySelector('.nas-action-rename');
        if (renameBtn) renameBtn.addEventListener('click', () => promptRename(entry));

        const deleteBtn = row.querySelector('.nas-action-delete');
        if (deleteBtn) deleteBtn.addEventListener('click', () => promptDelete(entry));

        list.appendChild(row);
      });

      container.appendChild(list);
    }
  }

  function getCategoryIcon(cat, isDir) {
    if (isDir) return 'fa-solid fa-folder';
    const map = {
      image: 'fa-solid fa-file-image',
      video: 'fa-solid fa-file-video',
      audio: 'fa-solid fa-file-audio',
      document: 'fa-solid fa-file-lines',
      code: 'fa-solid fa-file-code',
      archive: 'fa-solid fa-file-zipper'
    };
    return map[cat] || 'fa-solid fa-file';
  }

  function getCategoryColorClass(cat) {
    return `nas-icon-${cat || 'file'}`;
  }

  // ── File Upload Handler ───────────────────────────────────────────
  async function handleFileUpload(fileList) {
    const files = Array.from(fileList);
    showToast('Uploading Files', `Uploading ${files.length} file(s) to storage...`, 'info');

    let successCount = 0;
    let failCount = 0;

    for (const file of files) {
      try {
        const base64Data = await readFileAsBase64(file);
        const res = await fetch(getApiUrl('/api/nas/upload'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetPath: currentNasPath,
            filename: file.name,
            fileData: base64Data,
            isBase64: true
          })
        });
        const result = await res.json();
        if (result.error) throw new Error(result.error);
        successCount++;
      } catch (err) {
        failCount++;
        showToast('Upload Error', `Failed to upload ${file.name}: ${err.message}`, 'error');
      }
    }

    if (successCount > 0 && failCount === 0) {
      showToast('Upload Complete', `Saved ${successCount} file(s) successfully.`, 'success');
    } else if (successCount > 0 && failCount > 0) {
      showToast('Upload Partial', `Uploaded ${successCount} file(s), ${failCount} failed.`, 'warning');
    }

    refreshNasStatus();
    loadNasDirectory(currentNasPath);
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // Suppress harmless extension message-port disconnect warnings
  window.addEventListener('unhandledrejection', (event) => {
    if (event && event.reason && String(event.reason.message || event.reason).includes('message channel closed')) {
      event.preventDefault();
    }
  });

  // ── Universal In-Browser File Viewer & Media Player ───────────────
  function previewFile(entry) {
    const modal = document.getElementById('nas-preview-modal');
    const modalTitle = document.getElementById('nas-preview-modal-title');
    const modalBody = document.getElementById('nas-preview-modal-body');

    if (!modal || !modalBody) return;

    modalTitle.innerHTML = `<i class="${getCategoryIcon(entry.category, false)} ${getCategoryColorClass(entry.category)}"></i> <span>${escapeHtml(entry.name)}</span>`;
    modalBody.innerHTML = `<div style="color: #94a3b8; padding: 2rem; text-align:center;"><i class="fa-solid fa-spinner fa-spin" style="font-size:2rem; margin-bottom:0.75rem;"></i><p>Loading preview...</p></div>`;
    modal.style.display = 'flex';

    const streamUrl = `/api/nas/stream?path=${encodeURIComponent(entry.path)}`;
    const downloadUrl = `/api/nas/download?path=${encodeURIComponent(entry.path)}`;
    const ext = (entry.extension || '').toLowerCase();

    // 1. PDF DOCUMENTS
    if (ext === 'pdf') {
      modalBody.innerHTML = `
        <div style="width: 100%; height: 100%; display: flex; flex-direction: column; gap: 0.5rem;">
          <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 0.5rem;">
            <span style="font-size: 0.82rem; color: #94a3b8;"><i class="fa-solid fa-file-pdf" style="color: #ef4444;"></i> PDF Document (${entry.sizeFormatted})</span>
            <div style="display: flex; gap: 0.5rem;">
              <a href="${streamUrl}" target="_blank" class="nas-btn nas-btn-ghost"><i class="fa-solid fa-arrow-up-right-from-square"></i> Open in New Tab</a>
              <a href="${downloadUrl}" class="nas-btn nas-btn-primary" download><i class="fa-solid fa-download"></i> Download</a>
            </div>
          </div>
          <iframe src="${streamUrl}#toolbar=1" class="nas-pdf-viewer" title="${escapeHtml(entry.name)}"></iframe>
        </div>
      `;
      return;
    }

    // 2. VIDEO STREAMING
    if (entry.category === 'video' || ['mp4', 'webm', 'mkv', 'mov', 'avi', 'wmv', 'flv', 'm4v'].includes(ext)) {
      modalBody.innerHTML = `
        <div class="nas-video-container">
          <video class="nas-preview-video" controls autoplay playsinline>
            <source src="${streamUrl}">
            Your browser does not support HTML5 video playback.
          </video>
          <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
            <span style="font-size: 0.8rem; color: #94a3b8;"><i class="fa-solid fa-film" style="color: #f43f5e;"></i> ${entry.sizeFormatted}</span>
            <a href="${downloadUrl}" class="nas-btn nas-btn-ghost" download><i class="fa-solid fa-download"></i> Download Video</a>
          </div>
        </div>
      `;
      return;
    }

    // 3. AUDIO PLAYER
    if (entry.category === 'audio' || ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'].includes(ext)) {
      modalBody.innerHTML = `
        <div class="nas-audio-card">
          <i class="fa-solid fa-music" style="font-size: 4.5rem; color: #a855f7; margin-bottom: 1.5rem;"></i>
          <h4 style="color: #f1f5f9; margin-bottom: 0.5rem; text-align:center;">${escapeHtml(entry.name)}</h4>
          <p style="color: #94a3b8; font-size: 0.85rem; margin-bottom: 1.5rem;">Audio Track • ${entry.sizeFormatted}</p>
          <audio controls autoplay style="width: 100%; margin-bottom: 1.5rem;">
            <source src="${streamUrl}">
          </audio>
          <a href="${downloadUrl}" class="nas-btn nas-btn-primary" download><i class="fa-solid fa-download"></i> Download Audio</a>
        </div>
      `;
      return;
    }

    // 4. IMAGES & PHOTOS
    if (entry.category === 'image' || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico', 'tiff'].includes(ext)) {
      let currentZoom = 1;
      let currentRot = 0;

      modalBody.innerHTML = `
        <div class="nas-image-container">
          <div class="nas-image-toolbar">
            <button type="button" class="nas-btn nas-btn-ghost" id="nas-img-zoom-in" title="Zoom In"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
            <button type="button" class="nas-btn nas-btn-ghost" id="nas-img-zoom-out" title="Zoom Out"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
            <button type="button" class="nas-btn nas-btn-ghost" id="nas-img-rotate" title="Rotate"><i class="fa-solid fa-rotate-right"></i></button>
            <button type="button" class="nas-btn nas-btn-ghost" id="nas-img-reset" title="Reset">Reset</button>
            <a href="${downloadUrl}" class="nas-btn nas-btn-primary" download><i class="fa-solid fa-download"></i></a>
          </div>
          <img src="${streamUrl}" id="nas-target-preview-img" class="nas-preview-image" alt="${escapeHtml(entry.name)}">
        </div>
      `;

      const imgElem = document.getElementById('nas-target-preview-img');
      const updateImgTransform = () => {
        if (imgElem) imgElem.style.transform = `scale(${currentZoom}) rotate(${currentRot}deg)`;
      };

      document.getElementById('nas-img-zoom-in')?.addEventListener('click', () => { currentZoom = Math.min(currentZoom + 0.25, 4); updateImgTransform(); });
      document.getElementById('nas-img-zoom-out')?.addEventListener('click', () => { currentZoom = Math.max(currentZoom - 0.25, 0.5); updateImgTransform(); });
      document.getElementById('nas-img-rotate')?.addEventListener('click', () => { currentRot = (currentRot + 90) % 360; updateImgTransform(); });
      document.getElementById('nas-img-reset')?.addEventListener('click', () => { currentZoom = 1; currentRot = 0; updateImgTransform(); });
      return;
    }

    // 5. SPREADSHEETS & CSV / TSV TABLES
    if (['csv', 'tsv'].includes(ext)) {
      fetch(streamUrl)
        .then(r => r.text())
        .then(rawText => {
          const sep = ext === 'tsv' ? '\t' : ',';
          const lines = rawText.split(/\r?\n/).filter(l => l.trim());
          if (!lines.length) throw new Error('File is empty');

          const headerCols = parseCsvLine(lines[0], sep);
          const rows = lines.slice(1, 200).map(l => parseCsvLine(l, sep)); // Display up to 200 rows

          let tableHtml = `<div class="nas-table-container"><table class="nas-data-table"><thead><tr><th>#</th>`;
          headerCols.forEach(col => { tableHtml += `<th>${escapeHtml(col)}</th>`; });
          tableHtml += `</tr></thead><tbody>`;

          rows.forEach((r, idx) => {
            tableHtml += `<tr><td style="color:#64748b; font-size:0.75rem;">${idx + 1}</td>`;
            r.forEach(val => { tableHtml += `<td>${escapeHtml(val)}</td>`; });
            tableHtml += `</tr>`;
          });
          tableHtml += `</tbody></table></div>`;

          modalBody.innerHTML = `
            <div style="width: 100%;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                <span style="font-size: 0.82rem; color: #94a3b8;">Showing ${rows.length} rows (${lines.length - 1} total)</span>
                <a href="${downloadUrl}" class="nas-btn nas-btn-primary" download><i class="fa-solid fa-download"></i> Download CSV</a>
              </div>
              ${tableHtml}
            </div>
          `;
        })
        .catch(err => renderTextFallback(err, streamUrl, downloadUrl, entry));
      return;
    }

    // 6. MARKDOWN DOCUMENTS
    if (ext === 'md') {
      fetch(streamUrl)
        .then(r => r.text())
        .then(mdText => {
          const renderedHtml = renderBasicMarkdown(mdText);
          modalBody.innerHTML = `
            <div style="width: 100%;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                <span style="font-size: 0.82rem; color: #94a3b8;">Markdown Document (${entry.sizeFormatted})</span>
                <a href="${downloadUrl}" class="nas-btn nas-btn-primary" download><i class="fa-solid fa-download"></i> Download</a>
              </div>
              <div class="nas-md-preview">${renderedHtml}</div>
            </div>
          `;
        })
        .catch(err => renderTextFallback(err, streamUrl, downloadUrl, entry));
      return;
    }

    // 7. CODE & TEXT FILES
    const isCodeOrText = entry.category === 'code' || [
      'txt', 'json', 'js', 'jsx', 'ts', 'tsx', 'html', 'htm', 'css', 'scss', 'py', 'sh',
      'bat', 'ps1', 'sql', 'env', 'yaml', 'yml', 'xml', 'c', 'cpp', 'h', 'hpp', 'rs',
      'go', 'java', 'php', 'rb', 'log', 'rtf', 'ini', 'conf', 'toml', 'lock'
    ].includes(ext);

    if (isCodeOrText) {
      fetch(streamUrl)
        .then(r => r.text())
        .then(text => {
          const lines = text.split('\n').length;
          modalBody.innerHTML = `
            <div class="nas-code-container">
              <div class="nas-code-toolbar">
                <span><i class="fa-solid fa-code"></i> ${lines} lines • ${entry.sizeFormatted}</span>
                <div style="display: flex; gap: 0.5rem;">
                  <button type="button" class="nas-btn nas-btn-ghost" id="nas-btn-copy-code"><i class="fa-solid fa-copy"></i> Copy Code</button>
                  <a href="${downloadUrl}" class="nas-btn nas-btn-primary" download><i class="fa-solid fa-download"></i> Download</a>
                </div>
              </div>
              <textarea id="nas-code-viewer-box" class="nas-code-editor" readonly spellcheck="false">${escapeHtml(text)}</textarea>
            </div>
          `;

          document.getElementById('nas-btn-copy-code')?.addEventListener('click', function() {
            navigator.clipboard.writeText(text);
            this.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
            setTimeout(() => { this.innerHTML = '<i class="fa-solid fa-copy"></i> Copy Code'; }, 2000);
          });
        })
        .catch(err => renderTextFallback(err, streamUrl, downloadUrl, entry));
      return;
    }

    // 8. OFFICE DOCUMENTS (DOCX, PPTX, XLSX)
    if (['docx', 'doc', 'pptx', 'ppt', 'xlsx', 'xls'].includes(ext)) {
      modalBody.innerHTML = `
        <div class="nas-inspector-card">
          <i class="fa-solid fa-file-word nas-inspector-icon" style="color: #3b82f6;"></i>
          <h3 style="color: #f1f5f9; margin-bottom: 0.4rem;">${escapeHtml(entry.name)}</h3>
          <p style="color: #94a3b8; font-size: 0.85rem;">Office Document</p>
          <div class="nas-inspector-details">
            <div class="nas-detail-row"><span class="nas-detail-key">File Size:</span><span class="nas-detail-val">${entry.sizeFormatted}</span></div>
            <div class="nas-detail-row"><span class="nas-detail-key">Extension:</span><span class="nas-detail-val">.${ext.toUpperCase()}</span></div>
            <div class="nas-detail-row"><span class="nas-detail-key">Modified:</span><span class="nas-detail-val">${new Date(entry.modified).toLocaleDateString()}</span></div>
          </div>
          <div style="display: flex; gap: 0.75rem; width: 100%;">
            <a href="${downloadUrl}" class="nas-btn nas-btn-primary" style="flex: 1;" download><i class="fa-solid fa-download"></i> Download File</a>
          </div>
        </div>
      `;
      return;
    }

    // 9. ARCHIVES & ALL OTHER BINARY FILES
    modalBody.innerHTML = `
      <div class="nas-inspector-card">
        <i class="${getCategoryIcon(entry.category, false)} nas-inspector-icon ${getCategoryColorClass(entry.category)}"></i>
        <h3 style="color: #f1f5f9; margin-bottom: 0.4rem;">${escapeHtml(entry.name)}</h3>
        <p style="color: #94a3b8; font-size: 0.85rem;">${entry.category.toUpperCase()} File</p>
        <div class="nas-inspector-details">
          <div class="nas-detail-row"><span class="nas-detail-key">File Size:</span><span class="nas-detail-val">${entry.sizeFormatted}</span></div>
          <div class="nas-detail-row"><span class="nas-detail-key">File Path:</span><span class="nas-detail-val">${escapeHtml(entry.path)}</span></div>
          <div class="nas-detail-row"><span class="nas-detail-key">Last Modified:</span><span class="nas-detail-val">${new Date(entry.modified).toLocaleString()}</span></div>
        </div>
        <a href="${downloadUrl}" class="nas-btn nas-btn-primary" style="width: 100%;" download><i class="fa-solid fa-download"></i> Download to Device</a>
      </div>
    `;
  }

  function parseCsvLine(line, sep = ',') {
    const values = [];
    let insideQuotes = false;
    let currentVal = '';

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' || char === "'") {
        insideQuotes = !insideQuotes;
      } else if (char === sep && !insideQuotes) {
        values.push(currentVal.trim());
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
    values.push(currentVal.trim());
    return values;
  }

  function renderBasicMarkdown(md) {
    return md
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>')
      .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
      .replace(/\*(.*)\*/gim, '<em>$1</em>')
      .replace(/```([\s\S]*?)```/gim, '<pre><code>$1</code></pre>')
      .replace(/`([^`]+)`/gim, '<code>$1</code>')
      .replace(/\n$/gim, '<br />')
      .replace(/\n/gim, '<br />');
  }

  function renderTextFallback(err, streamUrl, downloadUrl, entry) {
    const modalBody = document.getElementById('nas-preview-modal-body');
    if (!modalBody) return;
    modalBody.innerHTML = `
      <div style="text-align: center; padding: 2rem;">
        <i class="fa-solid fa-circle-exclamation" style="font-size: 3.5rem; color: #f59e0b; margin-bottom: 1rem;"></i>
        <p style="color: #e2e8f0; font-size: 1.1rem; margin-bottom: 0.5rem;">${escapeHtml(entry.name)}</p>
        <p style="color: #94a3b8; font-size: 0.85rem; margin-bottom: 1.5rem;">Could not render direct preview. You can download the file below.</p>
        <a href="${downloadUrl}" class="nas-btn nas-btn-primary" download><i class="fa-solid fa-download"></i> Download File</a>
      </div>
    `;
  }

  // ── Folder Creation, Renaming, Deletion ────────────────────────────
  async function promptCreateFolder() {
    const folderName = prompt('Enter new folder name:');
    if (!folderName || !folderName.trim()) return;

    try {
      const res = await fetch(getApiUrl('/api/nas/mkdir'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPath: currentNasPath,
          folderName: folderName.trim()
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      showToast('Folder Created', `Folder "${folderName}" created.`, 'success');
      loadNasDirectory(currentNasPath);
    } catch (err) {
      showToast('Error', err.message, 'error');
    }
  }

  async function promptRename(entry) {
    const newName = prompt(`Rename "${entry.name}" to:`, entry.name);
    if (!newName || !newName.trim() || newName === entry.name) return;

    try {
      const res = await fetch(getApiUrl('/api/nas/rename'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oldPath: entry.path,
          newName: newName.trim()
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      showToast('Renamed', `Renamed to "${newName}".`, 'success');
      loadNasDirectory(currentNasPath);
    } catch (err) {
      showToast('Rename Error', err.message, 'error');
    }
  }

  async function promptDelete(entry) {
    const kind = entry.isDirectory ? 'folder and ALL its contents' : 'file';
    if (!confirm(`Are you sure you want to delete this ${kind}?\n\n"${entry.name}"`)) return;

    try {
      const res = await fetch(getApiUrl('/api/nas/delete'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemPath: entry.path })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      showToast('Deleted', `"${entry.name}" deleted.`, 'success');
      refreshNasStatus();
      loadNasDirectory(currentNasPath);
    } catch (err) {
      showToast('Delete Error', err.message, 'error');
    }
  }

  // ── 1-Click System Vaults Snapshot ────────────────────────────────
  async function handleVaultsBackup() {
    const btn = document.getElementById('nas-btn-sync-vaults');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Backing up...';

    try {
      const res = await fetch(getApiUrl('/api/nas/sync'), { method: 'POST' });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      showToast('Backup Succeeded', 'System data vaults backed up to Flash Drive.', 'success');
      refreshNasStatus();
      loadNasDirectory(currentNasPath);
    } catch (err) {
      showToast('Backup Failed', err.message, 'error');
    } finally {
      if (btn) btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Backup Vaults to Flash';
    }
  }

  // ── Global Tunnel Remote Access ───────────────────────────────────
  async function toggleRemoteTunnel() {
    const isCurrentlyActive = storageStatus && storageStatus.isRemoteActive;
    const btn = document.getElementById('nas-btn-toggle-tunnel');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';

    try {
      if (isCurrentlyActive) {
        await fetch(getApiUrl('/api/nas/tunnel/stop'), { method: 'POST' });
        showToast('Remote Stopped', 'Global cloud tunnel disabled.', 'info');
      } else {
        showToast('Starting Tunnel', 'Establishing secure HTTPS tunnel...', 'info');
        const res = await fetch(getApiUrl('/api/nas/tunnel/start'), { method: 'POST' });
        const data = await res.json();
        if (data.url) {
          showToast('Global Link Live', `Accessible anywhere: ${data.url}`, 'success');
        }
      }
      refreshNasStatus();
    } catch (err) {
      showToast('Tunnel Error', err.message, 'error');
    }
  }

  function showQrModal() {
    const targetUrl = (storageStatus && storageStatus.remoteUrl) || 'http://192.168.1.12:3000';
    const modal = document.getElementById('nas-qr-modal');
    const img = document.getElementById('nas-qr-image');
    const text = document.getElementById('nas-qr-url-text');

    if (modal && img) {
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(targetUrl)}`;
      if (text) text.innerText = targetUrl;
      modal.style.display = 'flex';
    }
  }

  function closeAllModals() {
    document.querySelectorAll('.nas-modal-backdrop').forEach(m => m.style.display = 'none');
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(title, msg, type = 'info') {
    if (typeof window.showToast === 'function') {
      window.showToast(title, msg, type);
    } else {
      console.log(`[Toast ${type}] ${title}: ${msg}`);
    }
  }
})();
