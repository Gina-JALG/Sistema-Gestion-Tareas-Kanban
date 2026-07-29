const API_URL = 'http://localhost:3000/api/tasks';
let quill;
let currentTaskId = null;
let saveTimeout;

document.addEventListener('DOMContentLoaded', () => {
    // Inicializar el editor de texto enriquecido (Quill)
    quill = new Quill('#editor-container', {
        theme: 'snow',
        modules: {
            toolbar: [
                ['bold', 'italic', 'underline'],
                [{ 'header': [1, 2, 3, false] }],
                [{ 'list': 'ordered'}, { 'list': 'bullet' }]
            ]
        }
    });

    // Evento de autoguardado en el editor
    quill.on('text-change', function() {
        if (!currentTaskId) return;
        const statusText = document.getElementById('save-status');
        statusText.textContent = 'Guardando...';
        
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(async () => {
            const content = quill.root.innerHTML;
            await fetch(`${API_URL}/${currentTaskId}/content`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content })
            });
            statusText.textContent = '✅ Guardado automáticamente';
            setTimeout(() => { statusText.textContent = ''; }, 2000);
        }, 1500); // Se guarda 1.5s después de que dejas de escribir
    });

    loadTasks();

    // Crear tarea desde el formulario principal
    const taskForm = document.getElementById('task-form');
    taskForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const taskData = {
            title: document.getElementById('title').value,
            description: document.getElementById('description').value,
            due_date: document.getElementById('due_date').value,
            priority: document.getElementById('priority').value,
            status: 'todo' // Cae en "Por hacer"
        };

        // 1. Crear la tarea
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });

        if (res.ok) {
            const createdTask = await res.json();
            
            // 2. Si se eligió un archivo, subirlo usando el ID de la tarea creada
            const fileInput = document.getElementById('initial_file');
            if (fileInput.files.length > 0) {
                const formData = new FormData();
                formData.append('attachment', fileInput.files[0]);
                await fetch(`${API_URL}/${createdTask.id}/upload`, {
                    method: 'PUT',
                    body: formData
                });
            }

            taskForm.reset();
            loadTasks();
        } else {
            alert('Error al crear la tarea');
        }
    });

    // Formulario de archivo dentro del Modal
    document.getElementById('modal-file-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!currentTaskId) return;

        const fileInput = document.getElementById('modal-new-file');
        const formData = new FormData();
        formData.append('attachment', fileInput.files[0]);

        const uploadRes = await fetch(`${API_URL}/${currentTaskId}/upload`, {
            method: 'PUT',
            body: formData
        });

        if (uploadRes.ok) {
            alert('Archivo subido con éxito');
            fileInput.value = '';
            openModal(currentTaskId); // Recargar info del modal
            loadTasks(); // Actualizar tarjeta de fondo
        }
    });
});

async function loadTasks() {
    try {
        const res = await fetch(API_URL);
        const tasks = await res.json();

        document.querySelectorAll('.task-list').forEach(list => list.innerHTML = '');

        let completedCount = 0;
        const totalTasks = tasks.length;

        tasks.forEach(task => {
            if (task.status === 'done') completedCount++;

            const priorityLabels = { low: 'Baja 🟢', medium: 'Media 🟡', high: 'Alta 🔴' };
            const taskCard = document.createElement('div');
            taskCard.className = `task-card priority-${task.priority || 'medium'}`;
            
            const formattedDate = task.due_date ? task.due_date.split('T')[0] : 'Sin fecha límite';
            const fileBadge = task.attachment ? `<span style="display:block; margin-top:5px; color:#38bdf8; font-size:11px;">📎 Archivo adjunto</span>` : '';

            taskCard.innerHTML = `
                <div class="card-clickable-area" style="cursor: pointer;" onclick="openModal(${task.id})">
                    <div class="task-header">
                        <h3>${task.title}</h3>
                        <span class="badge-priority">${priorityLabels[task.priority] || 'Media 🟡'}</span>
                    </div>
                    <p>${task.description || 'Sin descripción'}</p>
                    <div class="task-meta">📅 Vencimiento: <strong>${formattedDate}</strong></div>
                    ${fileBadge}
                </div>
                <div class="task-footer">
                    <select onchange="updateStatus(${task.id}, this.value)">
                        <option value="todo" ${task.status === 'todo' ? 'selected' : ''}>Por Hacer</option>
                        <option value="in_progress" ${task.status === 'in_progress' ? 'selected' : ''}>En Proceso</option>
                        <option value="done" ${task.status === 'done' ? 'selected' : ''}>Completada</option>
                    </select>
                    <button class="btn-delete" onclick="deleteTask(${task.id})">Eliminar</button>
                </div>
            `;

            const targetStatus = task.status || 'todo';
            const column = document.querySelector(`.task-list[data-status="${targetStatus}"]`);
            if (column) column.appendChild(taskCard);
        });

        updateStats(completedCount, totalTasks);
    } catch (error) {
        console.error('Error al cargar las tareas:', error);
    }
}

async function openModal(taskId) {
    try {
        const res = await fetch(API_URL);
        const tasks = await res.json();
        const task = tasks.find(t => t.id === taskId);
        
        if (!task) return;
        currentTaskId = taskId;

        // Poblar datos
        document.getElementById('modal-title').textContent = task.title;
        document.getElementById('modal-desc').textContent = task.description;
        
        // Poblar editor
        quill.root.innerHTML = task.content || '';
        document.getElementById('save-status').textContent = '';

        // Mostrar archivo
        const fileArea = document.getElementById('modal-current-file');
        if (task.attachment) {
            fileArea.innerHTML = `<a href="http://localhost:3000/uploads/${task.attachment}" target="_blank" style="color:#38bdf8; text-decoration:none;">📥 Descargar/Ver: ${task.attachment}</a>`;
        } else {
            fileArea.innerHTML = `<span style="color:#64748b;">No hay archivo adjunto.</span>`;
        }

        document.getElementById('task-modal').style.display = 'flex';
    } catch (error) {
        console.error('Error al abrir la tarea', error);
    }
}

function closeModal() {
    document.getElementById('task-modal').style.display = 'none';
    currentTaskId = null;
    loadTasks();
}

function updateStats(completed, total) {
    const countEl = document.getElementById('completed-count');
    const percentEl = document.getElementById('progress-percent');
    const barEl = document.getElementById('progress-bar');
    if (countEl) countEl.textContent = completed;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (barEl) barEl.style.width = `${percent}%`;
}

async function updateStatus(id, status) {
    await fetch(`${API_URL}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
    });
    loadTasks();
}

async function deleteTask(id) {
    if(confirm('¿Eliminar esta tarea?')) {
        await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        loadTasks();
    }
}