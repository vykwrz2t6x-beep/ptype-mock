/* Редактор: вкладки, строки с номерами, подсветка, вердикт, плашка обезличивания */

function pseudonymize(text) {
    let out = text;
    PSEUDO_MAP.forEach((m) => { out = out.replace(m.re, m.to); });
    return out;
}

function renderDocuments(docs) {
    lastSelectedDocsData = docs || [];
    const viewer = document.getElementById('doc-viewer');
    const tabs = document.getElementById('tabstrip');
    const banner = document.getElementById('anon-banner');

    banner.style.display = (currentMode === 'cloud' && (docs || []).length) ? 'flex' : 'none';

    if (!docs || docs.length === 0) {
        tabs.innerHTML = '<div class="tab tab--empty">Нет открытых документов</div>';
        viewer.innerHTML = '<div class="editor-empty">Откройте документ (PDF, DOCX, TXT), чтобы начать проверку</div>';
        document.getElementById('crumb-file').textContent = 'договор не открыт';
        return;
    }

    document.getElementById('crumb-file').textContent = docs.map((d) => d.filename).join(', ');
    tabs.innerHTML = docs.map((d, i) => `
        <div class="tab ${i === docs.length - 1 ? 'active' : ''}">${escapeHtml(d.filename)}</div>
    `).join('');

    const cloud = currentMode === 'cloud';
    let html = '';

    docs.forEach((doc) => {
        html += '<div class="doc-group">';
        html += `<div class="doc-head">${escapeHtml(doc.filename)}${cloud ? ' · обезличено' : ''}</div>`;
        (doc.lines || []).forEach((line) => {
            const text = cloud ? pseudonymize(line.text) : line.text;
            html += `
                <div class="code-line" id="line-${doc.id}-${line.id}">
                    <span class="ln">${line.id}</span>
                    <span class="tx">${escapeHtml(text)}</span>
                </div>`;
        });
        html += '</div>';
    });

    viewer.innerHTML = html;
    viewer.scrollTop = 0;
}

function setVerdict(text, index, total) {
    const vt = document.getElementById('verdict-text');
    vt.textContent = text;
    vt.classList.remove('flash');
    void vt.offsetWidth;   // перезапуск анимации
    vt.classList.add('flash');
    const count = document.getElementById('verdict-count');
    count.textContent = total ? `${index + 1} из ${total}` : '';
    document.getElementById('nav-prev').disabled = !total;
    document.getElementById('nav-next').disabled = !total;
}

function highlightLine(finding) {
    document.querySelectorAll('.code-line.hit').forEach((el) => el.classList.remove('hit'));
    let el = document.getElementById(`line-${finding.file_id}-${finding.line_id}`);
    if (!el) el = document.querySelector(`.code-line[id$="-${finding.line_id}"]`);
    if (!el) return;
    el.classList.add('hit');
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/* ---- предпросмотр того, что уйдёт в облако ---- */
function openAnonModal() {
    const body = document.getElementById('anon-table-body');
    body.innerHTML = PSEUDO_MAP.map((m) => `
        <tr><td class="anon-from">${escapeHtml(m.from)}</td><td class="anon-arrow">→</td>
            <td class="anon-to">${escapeHtml(m.to)}</td></tr>`).join('');
    document.getElementById('anon-modal').classList.add('open');
}

function closeAnonModal() {
    document.getElementById('anon-modal').classList.remove('open');
}
