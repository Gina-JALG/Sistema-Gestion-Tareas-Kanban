const API_URL = 'http://localhost:3000/api/tasks';
let quill;
let currentTaskId = null;
let currentTaskStatus = 'todo';
let saveTimeout;

document.addEventListener('DOMContentLoaded', () => {
    // Inicializar el Editor Quill
    quill = new Quill('#editor-container', {
        theme: 'snow',
        modules: {
            toolbar: [
                ['bold', 'italic', 'underline'],
                [{ 'header': [1, 2, false] }],
                [{ 'list': 'ordered'}, { 'list': 'bullet' }]
            ]
        }
    });

    // Guardado automático del documento redactado
    quill.on('text-change', function() {
        if (!currentTaskId) return;
        const statusText = document.getElementById('save-status');
        if (statusText) statusText.textContent = 'Guardando cambios...';
        
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(async () => {
            const content = quill.root.innerHTML;
            await fetch(`${API_URL}/${currentTaskId}/content`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content })
            });
            if (statusText) {
                statusText.textContent = '✅ Guardado automáticamente';
                setTimeout(() => { statusText.textContent = ''; }, 2000);
            }
        }, 1200);
    });

    loadTasks();

    // Crear tarea desde el formulario principal
    const taskForm = document.getElementById('task-form');
    if (taskForm) {
        taskForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const taskData = {
                title: document.getElementById('title').value,
                description: document.getElementById('description').value,
                due_date: document.getElementById('due_date').value,
                priority: document.getElementById('priority').value,
                status: 'todo'
            };

            const res = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content: '', ...taskData })
            });

            if (res.ok) {
                const createdTask = await res.json();
                
                const fileInput = document.getElementById('initial_file');
                if (fileInput && fileInput.files.length > 0) {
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
    }
});

// Cargar tareas en las columnas Kanban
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
            const fileBadge = task.attachment ? `<span style="font-size:11px; color:#38bdf8;">📎 Con archivo</span>` : '';

            taskCard.innerHTML = `
                <div class="card-clickable-area" onclick="openModal(${task.id})" style="cursor: pointer;">
                    <div class="task-header">
                        <h3>${task.title}</h3>
                        <span class="badge-priority">${priorityLabels[task.priority] || 'Media 🟡'}</span>
                    </div>
                    <p style="font-size: 13px; color: #94a3b8; margin: 5px 0;">${task.description || 'Sin instrucciones'}</p>
                    <div class="task-meta">📅 Límite: <strong>${formattedDate}</strong></div>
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
        console.error('Error al cargar tareas:', error);
    }
}

// Abrir detalle estilo Google Classroom
async function openModal(taskId) {
    try {
        const res = await fetch(API_URL);
        const tasks = await res.json();
        const task = tasks.find(t => t.id === taskId);
        
        if (!task) return;
        currentTaskId = taskId;
        currentTaskStatus = task.status;

        // Datos en columna izquierda
        document.getElementById('modal-title').textContent = task.title;
        document.getElementById('modal-desc').textContent = task.description || 'Sin indicaciones adicionales.';
        document.getElementById('modal-due-date').textContent = task.due_date ? task.due_date.split('T')[0] : 'Sin fecha límite';
        document.getElementById('modal-priority').textContent = (task.priority || 'media').toUpperCase();

        // Archivos en la derecha
        const fileArea = document.getElementById('modal-current-file');
        if (task.attachment) {
            fileArea.innerHTML = `
                <div class="file-item-badge">
                    <span>📄 ${task.attachment}</span>
                    <a href="http://localhost:3000/uploads/${task.attachment}" target="_blank">📥 Abrir</a>
                </div>
            `;
        } else {
            fileArea.innerHTML = `<span style="color:#64748b; font-size:12px;">Sin archivos adjuntos.</span>`;
        }

        // Si ya tenía texto redactado en el editor, mostrarlo directamente
        const editorWrapper = document.getElementById('editor-wrapper');
        if (task.content && task.content.trim() !== '' && task.content !== '<p><br></p>') {
            quill.root.innerHTML = task.content;
            editorWrapper.style.display = 'block';
        } else {
            quill.root.innerHTML = '';
            editorWrapper.style.display = 'none';
        }

        document.getElementById('work-dropdown').style.display = 'none';
        updateModalCompleteButton();

        document.getElementById('task-modal').style.display = 'flex';
    } catch (error) {
        console.error('Error al abrir modal:', error);
    }
}

// Desplegar menú de "+ Agregar o crear"
function toggleWorkMenu() {
    const menu = document.getElementById('work-dropdown');
    menu.style.display = menu.style.display === 'none' ? 'flex' : 'none';
}

// Opción: Habilitar documento nuevo para escribir directamente
function enableLiveDocument() {
    document.getElementById('work-dropdown').style.display = 'none';
    const editorWrapper = document.getElementById('editor-wrapper');
    editorWrapper.style.display = 'block';
    quill.focus();
}

// Opción: Subir archivo directamente
async function uploadFileDirectly() {
    document.getElementById('work-dropdown').style.display = 'none';
    const fileInput = document.getElementById('modal-new-file');
    if (!fileInput.files.length || !currentTaskId) return;

    const formData = new FormData();
    formData.append('attachment', fileInput.files[0]);

    const res = await fetch(`${API_URL}/${currentTaskId}/upload`, {
        method: 'PUT',
        body: formData
    });

    if (res.ok) {
        fileInput.value = '';
        openModal(currentTaskId);
        loadTasks();
    }
}

// Cambiar estado Entregado / Asignado
async function toggleModalTaskCompletion() {
    if (!currentTaskId) return;
    const newStatus = currentTaskStatus === 'done' ? 'todo' : 'done';
    await updateStatus(currentTaskId, newStatus);
    currentTaskStatus = newStatus;
    updateModalCompleteButton();
}

function updateModalCompleteButton() {
    const btn = document.getElementById('btn-modal-complete');
    const badge = document.getElementById('modal-status-badge');

    if (badge) {
        badge.textContent = currentTaskStatus === 'done' ? 'Completado' : 'Asignado';
        badge.className = `status-tag ${currentTaskStatus === 'done' ? 'tag-done' : 'tag-assigned'}`;
    }

    if (btn) {
        if (currentTaskStatus === 'done') {
            btn.textContent = 'Anular entrega';
            btn.style.backgroundColor = '#475569';
        } else {
            btn.textContent = 'Marcar como completada';
            btn.style.backgroundColor = '#2563eb';
        }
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