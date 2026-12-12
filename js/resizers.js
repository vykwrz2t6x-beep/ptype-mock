/* Растягивание проводника и нижней панели + drag&drop файлов */

function initResizers() {
    const sidebar = document.getElementById('sidebar');
    const panel = document.getElementById('bottom-panel');
    const rx = document.getElementById('resizer-left');
    const ry = document.getElementById('resizer-panel');

    rx.addEventListener('mousedown', (e) => {
        e.preventDefault();
        rx.classList.add('active');
        const startX = e.clientX;
        const startW = sidebar.offsetWidth;

        const move = (ev) => {
            const w = Math.min(520, Math.max(150, startW + (ev.clientX - startX)));
            sidebar.style.width = w + 'px';
        };
        const up = () => {
            rx.classList.remove('active');
            document.removeEventListener('mousemove', move);
            document.removeEventListener('mouseup', up);
        };
        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup', up);
    });

    ry.addEventListener('mousedown', (e) => {
        e.preventDefault();
        ry.classList.add('active');
        const startY = e.clientY;
        const startH = panel.offsetHeight;

        const move = (ev) => {
            const h = Math.min(window.innerHeight - 220, Math.max(74, startH - (ev.clientY - startY)));
            panel.style.height = h + 'px';
        };
        const up = () => {
            ry.classList.remove('active');
            document.removeEventListener('mousemove', move);
            document.removeEventListener('mouseup', up);
        };
        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup', up);
    });
}

function initDropZone() {
    let depth = 0;
    const overlay = document.getElementById('drop-overlay');

    window.addEventListener('dragenter', (e) => {
        e.preventDefault();
        depth += 1;
        overlay.classList.add('active');
    });
    window.addEventListener('dragleave', (e) => {
        e.preventDefault();
        depth -= 1;
        if (depth <= 0) overlay.classList.remove('active');
    });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', async (e) => {
        e.preventDefault();
        depth = 0;
        overlay.classList.remove('active');
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) await processUploadFile(file);
    });
}
