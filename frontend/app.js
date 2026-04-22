let currentFolderId = null;
let breadcrumbs = [{ id: null, name: '~ root' }];
let activeFile = null;

const fileTypeIcon = (mime) => {
  if (!mime) return '[FILE]';
  if (mime.startsWith('image/')) return '[IMG]';
  if (mime.startsWith('video/')) return '[VID]';
  if (mime.startsWith('audio/')) return '[AUD]';
  if (mime === 'application/pdf') return '[PDF]';
  if (mime.startsWith('text/')) return '[TXT]';
  if (mime.includes('zip') || mime.includes('tar') || mime.includes('rar')) return '[ZIP]';
  if (mime.includes('spreadsheet') || mime.includes('excel')) return '[XLS]';
  return '[FILE]';
};

const fileTypeClass = (mime) => {
  if (!mime) return '';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('text/') || mime === 'application/pdf') return 'doc';
  return '';
};

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatDate(ts) {
  return new Date(ts * 1000).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: '2-digit' });
}

async function loadFolder(folderId, pushCrumb = true) {
  currentFolderId = folderId ?? null;

  const res = await fetch(`/api/browse${folderId != null ? '?folder_id=' + folderId : ''}`);
  const data = await res.json();

  renderGrid(data.folders, data.files);
  renderSidebar(data.folders);
  updateStats();

  document.getElementById('sb-path').textContent =
    '/ ' + breadcrumbs.map(b => b.name.replace('~ ', '')).join(' / ');
  document.getElementById('toolbarInfo').textContent =
    `${data.folders.length} folder, ${data.files.length} file`;
}

function renderGrid(folders, files) {
  const grid = document.getElementById('fileGrid');

  if (folders.length === 0 && files.length === 0) {
    grid.innerHTML = `<div class="empty-state">
      <div class="empty-icon">[  ]</div>
      <div>folder kosong</div>
      <div style="font-size:10px;margin-top:4px">drag & drop atau klik upload</div>
    </div>`;
    return;
  }

  const folderCards = folders.map(f => `
    <div class="file-card" ondblclick="openFolder(${f.id}, '${f.name}')">
      <div class="file-icon folder">[DIR]</div>
      <div class="file-name">${f.name}</div>
      <div class="file-meta">${formatDate(f.created_at)}</div>
      <button class="card-del" onclick="removeFolder(event, ${f.id})">×</button>
    </div>
  `).join('');

  const fileCards = files.map(f => `
    <div class="file-card" onclick="openFile(${JSON.stringify(f).replace(/"/g, '&quot;')})">
      <div class="file-icon ${fileTypeClass(f.mime_type)}">${fileTypeIcon(f.mime_type)}</div>
      <div class="file-name">${f.name}</div>
      <div class="file-meta">${formatSize(f.size)} · ${formatDate(f.created_at)}</div>
      <button class="card-del" onclick="deleteFile(event, ${f.id})">×</button>
    </div>
  `).join('');

  grid.innerHTML = folderCards + fileCards;
}

function renderSidebar(folders) {
  const tree = document.getElementById('folderTree');
  if (folders.length === 0) {
    tree.innerHTML = `<div style="font-size:11px;color:var(--dim);padding:4px 8px">no subfolders</div>`;
    return;
  }
  tree.innerHTML = folders.map(f => `
    <div class="tree-item" ondblclick="openFolder(${f.id}, '${f.name}')">
      <span class="tree-icon">[D]</span> ${f.name}
    </div>
  `).join('');
}

function renderBreadcrumb() {
  const el = document.getElementById('breadcrumb');
  el.innerHTML = breadcrumbs.map((b, i) => {
    const isLast = i === breadcrumbs.length - 1;
    return `${i > 0 ? '<span class="bc-sep">/</span>' : ''}
      <span class="bc-item ${isLast ? 'active' : ''}" onclick="goBreadcrumb(${i})">${b.name}</span>`;
  }).join('');
}

function openFolder(id, name) {
  breadcrumbs.push({ id, name });
  renderBreadcrumb();
  loadFolder(id);
}

function goBreadcrumb(index) {
  if (index === breadcrumbs.length - 1) return;
  breadcrumbs = breadcrumbs.slice(0, index + 1);
  renderBreadcrumb();
  loadFolder(breadcrumbs[index].id);
}

async function updateStats() {
  const res = await fetch('/api/stats');
  const s = await res.json();
  document.getElementById('sb-files').textContent = `files: ${s.files}`;
  document.getElementById('sb-folders').textContent = `folders: ${s.folders}`;
  document.getElementById('sb-size').textContent = `size: ${formatSize(s.size)}`;
}

async function removeFolder(e, id) {
  e.stopPropagation();
  const ok = await fetch(`/api/folders/${id}`, { method: 'DELETE' });
  const data = await ok.json();
  if (data.error) return alert(data.error);
  loadFolder(currentFolderId);
}

async function deleteFile(e, id) {
  e.stopPropagation();
  await fetch(`/api/files/${id}`, { method: 'DELETE' });
  loadFolder(currentFolderId);
}

function openFile(f) {
  activeFile = f;
  document.getElementById('modalTitle').textContent = f.name;
  const body = document.getElementById('modalBody');
  body.innerHTML = '';

  if (f.mime_type && f.mime_type.startsWith('image/')) {
    body.innerHTML = `<img src="/api/download/${f.id}" alt="${f.name}">`;
  } else if (f.mime_type && f.mime_type.startsWith('text/')) {
    fetch(`/api/download/${f.id}`)
      .then(r => r.text())
      .then(txt => { body.innerHTML = `<pre>${txt.substring(0, 5000)}</pre>`; });
  } else {
    body.innerHTML = `<div class="no-preview">
      <div style="font-family:var(--display);font-size:28px;color:var(--dim);margin-bottom:12px">${fileTypeIcon(f.mime_type)}</div>
      <div>${f.name}</div>
      <div style="font-size:10px;margin-top:4px;color:var(--dim)">${formatSize(f.size)}</div>
    </div>`;
  }

  document.getElementById('modal').classList.add('open');
}

document.getElementById('modalClose').onclick = () => {
  document.getElementById('modal').classList.remove('open');
  activeFile = null;
};
document.getElementById('modalBackdrop').onclick = () => {
  document.getElementById('modal').classList.remove('open');
  activeFile = null;
};
document.getElementById('modalDownload').onclick = () => {
  if (activeFile) window.open(`/api/download/${activeFile.id}`);
};
document.getElementById('modalDelete').onclick = async () => {
  if (!activeFile) return;
  await fetch(`/api/files/${activeFile.id}`, { method: 'DELETE' });
  document.getElementById('modal').classList.remove('open');
  activeFile = null;
  loadFolder(currentFolderId);
};

// upload
document.getElementById('btnUpload').onclick = () => document.getElementById('fileInput').click();
document.getElementById('fileInput').onchange = (e) => uploadFiles(e.target.files);

function uploadFiles(files) {
  if (!files.length) return;
  let done = 0;
  const total = files.length;

  const progressWrap = document.getElementById('progressWrap');
  const progressBar = document.getElementById('progressBar');
  const uploadStatus = document.getElementById('uploadStatus');

  progressWrap.style.display = 'block';
  progressBar.style.width = '0%';

  const uploadNext = async (i) => {
    if (i >= total) {
      progressBar.style.width = '100%';
      uploadStatus.textContent = `${total} file uploaded`;
      setTimeout(() => {
        progressWrap.style.display = 'none';
        uploadStatus.textContent = '';
        progressBar.style.width = '0%';
        document.getElementById('fileInput').value = '';
      }, 1500);
      loadFolder(currentFolderId);
      return;
    }

    const form = new FormData();
    form.append('file', files[i]);
    if (currentFolderId != null) form.append('folder_id', currentFolderId);

    uploadStatus.textContent = `uploading ${i + 1}/${total}...`;
    await fetch('/api/upload', { method: 'POST', body: form });

    done++;
    progressBar.style.width = ((done / total) * 100) + '%';
    uploadNext(i + 1);
  };

  uploadNext(0);
}

// drag & drop
const content = document.getElementById('content');
const dropOverlay = document.getElementById('dropOverlay');

content.addEventListener('dragover', (e) => { e.preventDefault(); dropOverlay.classList.add('visible'); });
content.addEventListener('dragleave', (e) => { if (!content.contains(e.relatedTarget)) dropOverlay.classList.remove('visible'); });
content.addEventListener('drop', (e) => {
  e.preventDefault();
  dropOverlay.classList.remove('visible');
  uploadFiles(e.dataTransfer.files);
});

// new folder
const btnNewFolder = document.getElementById('btnNewFolder');
const folderNameInput = document.getElementById('folderNameInput');
const btnConfirmFolder = document.getElementById('btnConfirmFolder');

btnNewFolder.onclick = () => {
  folderNameInput.style.display = 'inline-block';
  btnConfirmFolder.style.display = 'inline-block';
  btnNewFolder.style.display = 'none';
  folderNameInput.focus();
};

btnConfirmFolder.onclick = createFolder;
folderNameInput.addEventListener('keydown', e => { if (e.key === 'Enter') createFolder(); if (e.key === 'Escape') cancelFolderInput(); });

async function createFolder() {
  const name = folderNameInput.value.trim();
  if (!name) return cancelFolderInput();
  await fetch('/api/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, parent_id: currentFolderId })
  });
  cancelFolderInput();
  loadFolder(currentFolderId);
}

function cancelFolderInput() {
  folderNameInput.value = '';
  folderNameInput.style.display = 'none';
  btnConfirmFolder.style.display = 'none';
  btnNewFolder.style.display = 'inline-block';
}

loadFolder(null);
