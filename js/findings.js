/* Проверка: список замечаний, карточка «что не так / чем грозит / что сделать», чек-лист, навигация */

async function runAnalysis() {
    const fileIds = Array.from(selectedFileIds);
    if (fileIds.length === 0) {
        alert('Выберите файл в проводнике.');
        return;
    }

    const prompt = document.getElementById('prompt-input').value.trim();
    const btn = document.getElementById('analyze-btn');
    btn.disabled = true;

    setPanelTab('findings');
    document.getElementById('findings-empty').style.display = 'block';
    document.getElementById('findings-empty').textContent = currentMode === 'cloud'
        ? 'Обезличиваю и отправляю в облако…'
        : 'Проверяю документ…';
    document.getElementById('findings-empty').classList.add('loading-pulse');
    document.getElementById('findings-list').innerHTML = '';
    document.getElementById('detail-card').style.display = 'none';
    document.getElementById('detail-empty').style.display = 'block';
    document.getElementById('detail-empty').textContent = 'Идёт проверка…';

    try {
        const res = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt, file_ids: fileIds, mode: currentMode }),
        });
        const data = await res.json();

        if (data.error) {
            document.getElementById('findings-empty').textContent = 'Ошибка: ' + data.error;
            return;
        }

        hasAnalysis = true;
        if (data.files) currentFilesMeta = data.files;
        renderFileList(currentFilesMeta);
        if (data.selected_docs) renderDocuments(data.selected_docs);

        activeFindings = data.findings || [];
        activeFindingIndex = -1;

        document.getElementById('state-egress').textContent =
            currentMode === 'cloud' ? (data.egress || 'обезличенные метки') : 'ничего';

        renderFindings();
        renderChecklist(data.checklist || []);
        setVerdict(data.verdict || 'Проверка завершена', 0, activeFindings.length);
        if (activeFindings.length) openFinding(0);
    } catch (e) {
        document.getElementById('findings-empty').textContent = 'Не удалось выполнить проверку: ' + e.message;
    } finally {
        btn.disabled = false;
        document.getElementById('findings-empty').classList.remove('loading-pulse');
        updateCounters();
    }
}

function renderFindings() {
    const list = document.getElementById('findings-list');
    const empty = document.getElementById('findings-empty');

    if (!activeFindings.length) {
        list.innerHTML = '';
        empty.style.display = 'block';
        empty.textContent = 'Замечаний нет';
        return;
    }
    empty.style.display = 'none';
    applyFindingsFilter();
}

function applyFindingsFilter() {
    const q = document.getElementById('filter-text-input').value.toLowerCase().trim();
    const docFilter = document.getElementById('filter-doc-select').value;
    const list = document.getElementById('findings-list');

    const shown = activeFindings.filter((f) => {
        if (docFilter !== 'all' && f.file_id !== docFilter) return false;
        if (!q) return true;
        return (f.title + ' ' + f.what + ' ' + f.fix + ' ' + (f.filename || '')).toLowerCase().includes(q);
    });

    if (!shown.length) {
        list.innerHTML = '<div class="empty-note">Ничего не найдено по фильтру</div>';
        return;
    }

    list.innerHTML = shown.map((f, i) => {
        const idx = activeFindings.indexOf(f);
        const sel = activeFindingIndex === idx ? ' sel' : '';
        return `
            <div class="finding-row${sel}" style="animation-delay:${Math.min(i * 25, 200)}ms" onclick="openFinding(${idx})">
                <span class="finding-ref">${escapeHtml(f.clause || '')}</span>
                <span class="finding-title">${escapeHtml(f.title)}</span>
            </div>`;
    }).join('');
}

function openFinding(index) {
    const f = activeFindings[index];
    if (!f) return;
    activeFindingIndex = index;

    const card = document.getElementById('detail-card');
    document.getElementById('detail-empty').style.display = 'none';
    card.style.display = 'block';

    card.innerHTML = `
        <div class="dc-head">
            <div class="dc-headline">
                <span class="dc-title">${escapeHtml(f.title)}</span>
                <span class="dc-ref">${escapeHtml(f.filename || '')} · ${escapeHtml(f.clause || '')}</span>
            </div>
            <div class="dc-actions" data-law="${f.law ? escapeAttr(f.law.ref) : ''}">
                <button class="tb-btn" id="copy-fix" onclick="copyFix(${index})">Скопировать правку</button>
                <button class="tb-btn" onclick="showInDoc(${index})">Показать в договоре</button>
            </div>
        </div>
        ${f.law ? `<a class="dc-law" href="${escapeAttr(f.law.url)}" target="_blank" rel="noopener">Норма: ${escapeHtml(f.law.ref)}</a>` : ''}
        <div class="dc-section">
            <div class="dc-label">Что не так</div>
            <div class="dc-text">${escapeHtml(f.what)}</div>
        </div>
        <div class="dc-section">
            <div class="dc-label">Чем грозит</div>
            <div class="dc-text">${escapeHtml(f.risk)}</div>
        </div>
        <div class="dc-section">
            <div class="dc-label">Что сделать</div>
            <div class="dc-text dc-fix">${escapeHtml(f.fix)}</div>
        </div>
`;

    setVerdict(document.getElementById('verdict-text').textContent, index, activeFindings.length);
    highlightLine(f);
    applyFindingsFilter();
}

function showInDoc(index) {
    const f = activeFindings[index];
    if (f) highlightLine(f);
}

function copyFix(index) {
    const f = activeFindings[index];
    if (!f) return;
    const text = f.fix;
    const btn = document.getElementById('copy-fix');

    const done = () => {
        if (!btn) return;
        const original = btn.textContent;
        btn.textContent = 'Скопировано';
        btn.classList.add('copied');
        setTimeout(() => {
            btn.textContent = original;
            btn.classList.remove('copied');
        }, 1500);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
    } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) { /* ignore */ }
        ta.remove();
        done();
    }
}

function navigate(dir) {
    if (!activeFindings.length) return;
    let idx = activeFindingIndex + dir;
    if (idx < 0) idx = activeFindings.length - 1;
    if (idx >= activeFindings.length) idx = 0;
    openFinding(idx);
}

function renderChecklist(items) {
    const box = document.getElementById('checklist');
    const empty = document.getElementById('checklist-empty');

    if (!items.length) {
        box.innerHTML = '';
        empty.style.display = 'block';
        return;
    }
    empty.style.display = 'none';

    const label = { yes: 'есть', weak: 'слабее нормы', no: 'нет', na: 'не применимо' };
    box.innerHTML = items.map((it) => `
        <div class="check-row">
            <span class="check-name">${escapeHtml(it.name)}</span>
            <span class="check-ref">${escapeHtml(it.ref || '')}${it.note ? ' · ' + escapeHtml(it.note) : ''}</span>
            ${it.law ? `<a class="check-law" href="${escapeAttr(it.law.url)}" target="_blank" rel="noopener">${escapeHtml(it.law.ref)}</a>` : ''}
            <span class="st-badge st-${it.status}">${label[it.status] || it.status}</span>
        </div>`).join('');
}

function setPanelTab(tab) {
    const isFindings = tab === 'findings';
    document.getElementById('ptab-findings').classList.toggle('active', isFindings);
    document.getElementById('ptab-checklist').classList.toggle('active', !isFindings);
    const findingsBody = document.getElementById('panel-findings');
    const checklistBody = document.getElementById('panel-checklist');

    findingsBody.style.display = isFindings ? 'flex' : 'none';
    checklistBody.style.display = isFindings ? 'none' : 'block';

    const shown = isFindings ? findingsBody : checklistBody;
    shown.classList.remove('fade');
    void shown.offsetWidth;
    shown.classList.add('fade');
}

function resetAnalysis() {
    hasAnalysis = false;
    activeFindings = [];
    activeFindingIndex = -1;
    document.getElementById('findings-list').innerHTML = '';
    document.getElementById('findings-empty').style.display = 'block';
    document.getElementById('findings-empty').textContent = 'Нажмите «Проверить договор», чтобы получить замечания';
    document.getElementById('detail-card').style.display = 'none';
    document.getElementById('detail-empty').style.display = 'block';
    document.getElementById('detail-empty').textContent = 'Выберите замечание — покажу, что не так и что делать';
    document.getElementById('checklist').innerHTML = '';
    document.getElementById('checklist-empty').style.display = 'block';
    document.getElementById('state-egress').textContent = 'ничего';
    setVerdict('Проверка не запускалась', 0, 0);
    setPanelTab('findings');
    updateCounters();
}
