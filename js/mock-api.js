/* Мок-бэкенд: перехватывает /api/*. Чтобы подключить реальный сервер — удалить этот файл. */
(function () {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const json = (data, status = 200) =>
        new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

    const origFetch = window.fetch.bind(window);

    window.MockState = {
        files: [],
        selectedIds: new Set(),
        findings: [],
        counter: 0,
        mode: 'local',
    };

    function mkId() {
        MockState.counter += 1;
        return 'f' + MockState.counter;
    }

    function filesMeta() {
        return MockState.files.map((f) => ({
            id: f.id,
            filename: f.filename,
            is_pdf: f.is_pdf,
            has_analysis: !!f.has_analysis,
        }));
    }

    function selectedDocs() {
        return MockState.files
            .filter((f) => MockState.selectedIds.has(f.id))
            .map((f) => ({ id: f.id, filename: f.filename, is_pdf: f.is_pdf, lines: f.lines }));
    }

    function buildFindings(ids) {
        const out = [];
        ids.forEach((id) => {
            const file = MockState.files.find((x) => x.id === id);
            if (!file) return;
            DEMO_FINDINGS.forEach((tpl) => {
                if (tpl.forPdf !== !!file.is_pdf) return;
                out.push({
                    file_id: file.id,
                    filename: file.filename,
                    line_id: Math.min(tpl.line_id, (file.lines || []).length),
                    page: tpl.page,
                    clause: tpl.clause,
                    law: tpl.law,
                    title: tpl.title,
                    what: tpl.what,
                    risk: tpl.risk,
                    fix: tpl.fix,
                });
            });
        });
        return out;
    }

    window.fetch = async function (url, opts = {}) {
        const u = String(url || '');
        if (!u.startsWith('/api/')) return origFetch(url, opts);
        const method = (opts.method || 'GET').toUpperCase();

        if (u === '/api/upload' && method === 'POST') {
            await sleep(450);
            const file = opts.body && opts.body.get ? opts.body.get('file') : null;
            const name = file ? file.name : 'документ.txt';
            const isPdf = /\.pdf$/i.test(name);
            const lines = JSON.parse(JSON.stringify(isPdf ? DEMO_LINES.dogovor : DEMO_LINES.polozhenie));
            const id = mkId();
            MockState.files.push({ id, filename: name, is_pdf: isPdf, has_analysis: false, lines });
            if (MockState.selectedIds.size === 0) MockState.selectedIds.add(id);
            return json({ files: filesMeta(), active_file_id: id, selected_docs: selectedDocs() });
        }

        if (u === '/api/get_docs' && method === 'POST') {
            await sleep(80);
            const body = JSON.parse(opts.body || '{}');
            if (Array.isArray(body.file_ids)) MockState.selectedIds = new Set(body.file_ids);
            return json({ selected_docs: selectedDocs() });
        }

        if (u === '/api/delete_file' && method === 'POST') {
            await sleep(120);
            const body = JSON.parse(opts.body || '{}');
            MockState.files = MockState.files.filter((f) => f.id !== body.file_id);
            MockState.selectedIds.delete(body.file_id);
            MockState.findings = MockState.findings.filter((f) => f.file_id !== body.file_id);
            return json({ files: filesMeta(), selected_docs: selectedDocs() });
        }

        if (u === '/api/analyze' && method === 'POST') {
            const body = JSON.parse(opts.body || '{}');
            const ids = body.file_ids || [];
            if (ids.length) MockState.selectedIds = new Set(ids);
            const cloud = body.mode === 'cloud';
            await sleep(cloud ? 2200 : 1100);
            MockState.files.forEach((f) => {
                if (ids.includes(f.id)) f.has_analysis = true;
            });
            MockState.findings = buildFindings(ids);
            return json({
                files: filesMeta(),
                findings: MockState.findings,
                checklist: DEMO_CHECKLIST,
                verdict: VERDICT_TEXT,
                mode: cloud ? 'cloud' : 'local',
                egress: cloud ? 'обезличенная копия, 5 меток' : 'ничего',
                selected_docs: selectedDocs(),
            });
        }

        return json({ error: 'эндпоинт отсутствует в моке: ' + u }, 404);
    };
})();
