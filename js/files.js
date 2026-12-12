/* Проводник: файлы, выбор, удаление, загрузка */

async function handleUniversalFileOpen(event) {
    const file = event.target.files[0];
    if (!file) return;
    await processUploadFile(file);
    event.target.value = '';
}

async function processUploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.error) {
        alert('Ошибка загрузки: ' + data.error);
        return;
    }

    currentFilesMeta = data.files;
    if (data.active_file_id && selectedFileIds.size === 0) selectedFileIds.add(data.active_file_id);

    renderFileList(data.files);
    updateCounters();
    updateDocFilter();
    if (data.selected_docs) {
        lastSelectedDocsData = data.selected_docs;
        renderDocuments(data.selected_docs);
    }
}

function renderFileList(files) {
    const box = document.getElementById('file-list-items');
    if (!files || files.length === 0) {
        box.innerHTML = '<div class="empty-note">Файлы не загружены</div>';
        return;
    }

    box.innerHTML = files.map((f) => {
        const checked = selectedFileIds.has(f.id);
        return `
            <div class="file-row ${checked ? 'active' : ''}" onclick="toggleFile('${f.id}')">
                <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleFile('${f.id}')">
                <span class="file-name" title="${escapeAttr(f.filename)}">${escapeHtml(f.filename)}</span>
                <span class="file-badge">${f.is_pdf ? 'pdf' : 'txt'}</span>
                <button class="file-drop" title="Удалить" onclick="event.stopPropagation(); deleteFile('${f.id}')">×</button>
            </div>`;
    }).join('');
}

async function toggleFile(fileId) {
    if (hasAnalysis) {
        if (!confirm('Изменение набора файлов сбросит результаты анализа. Продолжить?')) return;
        resetAnalysis();
    }
    if (selectedFileIds.has(fileId)) selectedFileIds.delete(fileId);
    else selectedFileIds.add(fileId);

    renderFileList(currentFilesMeta);
    updateCounters();
    updateDocFilter();
    await refreshSelectedDocs();
}

async function selectAllFiles() {
    if (currentFilesMeta.length === 0) return;
    if (hasAnalysis && !confirm('Изменение набора файлов сбросит результаты анализа. Продолжить?')) return;
    if (hasAnalysis) resetAnalysis();

    currentFilesMeta.forEach((f) => selectedFileIds.add(f.id));
    renderFileList(currentFilesMeta);
    updateCounters();
    updateDocFilter();
    await refreshSelectedDocs();
}

async function deleteFile(fileId) {
    if (!confirm('Удалить файл из сессии?')) return;
    if (hasAnalysis) resetAnalysis();

    selectedFileIds.delete(fileId);
    const res = await fetch('/api/delete_file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_id: fileId }),
    });
    const data = await res.json();

    currentFilesMeta = data.files;
    renderFileList(data.files);
    updateCounters();
    updateDocFilter();

    if (data.selected_docs && data.selected_docs.length > 0) {
        lastSelectedDocsData = data.selected_docs;
        renderDocuments(data.selected_docs);
    } else {
        lastSelectedDocsData = [];
        renderDocuments([]);
    }
}

async function refreshSelectedDocs() {
    if (selectedFileIds.size === 0) {
        lastSelectedDocsData = [];
        renderDocuments([]);
        return;
    }
    const res = await fetch('/api/get_docs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_ids: Array.from(selectedFileIds) }),
    });
    const data = await res.json();
    lastSelectedDocsData = data.selected_docs || [];
    renderDocuments(lastSelectedDocsData);
}

function updateDocFilter() {
    const sel = document.getElementById('filter-doc-select');
    const prev = sel.value || 'all';
    let html = '<option value="all">все документы</option>';
    currentFilesMeta.forEach((f) => {
        if (selectedFileIds.has(f.id)) html += `<option value="${f.id}">${escapeAttr(f.filename)}</option>`;
    });
    sel.innerHTML = html;
    sel.value = Array.from(sel.options).some((o) => o.value === prev) ? prev : 'all';
}
