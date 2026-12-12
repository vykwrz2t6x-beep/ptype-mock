/* Общее состояние, режим, горячие клавиши, запуск */

let currentFilesMeta = [];
let selectedFileIds = new Set();
let lastSelectedDocsData = [];
let activeFindings = [];
let activeFindingIndex = -1;
let hasAnalysis = false;
let currentMode = 'local';

function escapeHtml(text) {
    return String(text == null ? '' : text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function escapeAttr(text) {
    return escapeHtml(text).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function updateCounters() {
    document.getElementById('files-counter').textContent = currentFilesMeta.length;
    document.getElementById('state-selected').textContent = selectedFileIds.size;
    document.getElementById('state-findings').textContent = activeFindings.length;
    document.getElementById('findings-count').textContent = activeFindings.length;
}

function setMode(mode) {
    currentMode = mode;
    document.getElementById('mode-local').classList.toggle('active', mode === 'local');
    document.getElementById('mode-cloud').classList.toggle('active', mode === 'cloud');

    document.getElementById('state-mode').textContent = mode === 'local' ? 'на компьютере' : 'обезличенно';
    document.getElementById('crumb-mode').textContent = mode === 'local'
        ? 'всё на этом компьютере'
        : 'обезличенная копия в облако';
    document.getElementById('state-egress').textContent = mode === 'local' ? 'ничего' : 'только после проверки';

    if (lastSelectedDocsData.length) renderDocuments(lastSelectedDocsData);
}

function autoGrowPrompt(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 132) + 'px';
}

document.addEventListener('DOMContentLoaded', () => {
    initResizers();
    initDropZone();

    const prompt = document.getElementById('prompt-input');
    prompt.addEventListener('input', () => autoGrowPrompt(prompt));
    prompt.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            runAnalysis();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
        if (e.key === 'j') navigate(1);
        if (e.key === 'k') navigate(-1);
        if (e.key === 'Enter' && activeFindingIndex >= 0) showInDoc(activeFindingIndex);
        if (e.key === 'Escape') closeAnonModal();
    });

    // демо-документы, чтобы интерфейс был не пустой
    (async () => {
        const demos = [
            new File(['demo'], 'Договор_поставки_14-2026.pdf', { type: 'application/pdf' }),
            new File(['demo'], 'Положение_о_закупках_извлечение.txt', { type: 'text/plain' }),
        ];
        let data = null;
        for (const file of demos) {
            const fd = new FormData();
            fd.append('file', file);
            const res = await fetch('/api/upload', { method: 'POST', body: fd });
            data = await res.json();
            if (data.active_file_id) selectedFileIds.add(data.active_file_id);
        }
        currentFilesMeta = data.files;
        renderFileList(data.files);
        updateCounters();
        updateDocFilter();
        await refreshSelectedDocs();
        setVerdict('Проверка не запускалась', 0, 0);
    })();
});
