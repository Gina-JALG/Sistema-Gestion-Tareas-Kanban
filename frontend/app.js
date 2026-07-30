const API_URL = 'http://localhost:3000/api/tasks';
const AUTH_URL = 'http://localhost:3000/api/auth';

let quill;
let currentTaskId = null;
let currentTaskStatus = 'todo';
let saveTimeout;
let pendingEmail = '';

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

    // Verificar si el usuario ya ha iniciado sesión
    checkUserSession();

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
                status: 'todo',
                content: ''
            };

            try {
                const res = await fetch(API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(taskData)
                });

                if (res.ok) {
                    taskForm.reset();
                    loadTasks();
                } else {
                    alert('Error al crear la tarea.');
                }
            } catch (error) {
                console.error('Error al enviar la tarea:', error);
                alert('No se pudo conectar con el servidor.');
            }
        });
    }
});

/* ===================================================
   🔒 FUNCIONES DE AUTENTICACIÓN (LOGIN / REGISTRO)
   =================================================== */

function checkUserSession() {
    const userJson = localStorage.getItem('kanban_user');
    if (userJson) {
        const user = JSON.parse(userJson);
        document.getElementById('auth-modal').style.display = 'none';
        document.getElementById('user-info-bar').style.display = 'flex';
        document.getElementById('user-display-name').textContent = `👤 ${user.name}`;
        loadTasks();
    } else {
        document.getElementById('auth-modal').style.display = 'flex';
        document.getElementById('user-info-bar').style.display = 'none';
        switchAuthView('login');
    }
}

function switchAuthView(viewName) {
    document.getElementById('view-login').style.display = viewName === 'login' ? 'block' : 'none';
    document.getElementById('view-register').style.display = viewName === 'register' ? 'block' : 'none';
    document.getElementById('view-verify').style.display = viewName === 'verify' ? 'block' : 'none';
}

async function handleRegister(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-register');
    btn.disabled = true;
    btn.textContent = 'Enviando correo...';

    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    try {
        const res = await fetch(`${AUTH_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });
        const data = await res.json();

        if (res.ok) {
            pendingEmail = email;
            alert('🟢 Código enviado. Revisa tu bandeja de entrada en Gmail.');
            switchAuthView('verify');
        } else {
            alert('⚠️ ' + data.error);
        }
    } catch (err) {
        alert('Error al conectar con el servidor.');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Enviar código a mi Gmail';
    }
}

async function handleVerify(e) {
    e.preventDefault();
    const code = document.getElementById('verify-code').value;

    try {
        const res = await fetch(`${AUTH_URL}/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: pendingEmail, code })
        });
        const data = await res.json();

        if (res.ok) {
            alert('✅ ¡Correo verificado exitosamente! Ahora puedes iniciar sesión.');
            switchAuthView('login');
        } else {
            alert('❌ ' + data.error);
        }
    } catch (err) {
        alert('Error al validar el código.');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const res = await fetch(`${AUTH_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.setItem('kanban_user', JSON.stringify(data.user));
            alert(`👋 ¡Bienvenid@, ${data.user.name}!`);
            checkUserSession();
        } else {
            alert('⚠️ ' + data.error);
        }
    } catch (err) {
        alert('Error al iniciar sesión.');
    }
}

function logout() {
    localStorage.removeItem('kanban_user');
    checkUserSession();
}

/* ===================================================
   📋 GESTIÓN DEL TABLERO KANBAN Y COMUNICACIÓN API
   =================================================== */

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
                    <p style="font-size: 13px; color: #94a3b8; margin: 5px 0;">${task.description || 'Sin descripción'}</p>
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

async function openModal(taskId) {
    try {
        const res = await fetch(API_URL);
        const tasks = await res.json();
        const task = tasks.find(t => t.id === taskId);
        
        if (!task) return;
        currentTaskId = taskId;
        currentTaskStatus = task.status;

        document.getElementById('modal-title').textContent = task.title;
        document.getElementById('modal-desc').textContent = task.description || 'Sin detalles adicionales.';
        document.getElementById('modal-due-date').textContent = task.due_date ? task.due_date.split('T')[0] : 'Sin fecha límite';
        document.getElementById('modal-priority').textContent = (task.priority || 'media').toUpperCase();

        renderFileBadge(task.attachment);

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

        await loadComments(taskId);

        document.getElementById('task-modal').style.display = 'flex';
    } catch (error) {
        console.error('Error al abrir modal:', error);
    }
}

async function loadComments(taskId) {
    const list = document.getElementById('modal-comments-list');
    if (!list) return;

    list.innerHTML = `<span style="color:#64748b; font-size:12px;">Cargando comentarios...</span>`;

    try {
        const res = await fetch(`${API_URL}/${taskId}/comments`);
        const comments = await res.json();

        list.innerHTML = '';
        if (comments.length === 0) {
            list.innerHTML = `<span style="color:#64748b; font-size:12px; font-style:italic;">Sin comentarios aún.</span>`;
            return;
        }

        comments.forEach(c => {
            const item = document.createElement('div');
            item.className = 'comment-bubble';
            
            const dateObj = c.created_at ? new Date(c.created_at) : new Date();
            const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            item.innerHTML = `
                <div class="comment-content">${c.comment}</div>
                <div class="comment-time">${timeStr}</div>
            `;
            list.appendChild(item);
        });
        
        list.scrollTop = list.scrollHeight;
    } catch (err) {
        console.error('Error al cargar comentarios:', err);
    }
}

async function sendComment(event) {
    if (event) event.preventDefault();

    const input = document.getElementById('comment-input');
    const comment = input.value.trim();

    if (!comment || !currentTaskId) return;

    try {
        const res = await fetch(`${API_URL}/${currentTaskId}/comments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ comment })
        });

        if (res.ok) {
            input.value = '';
            await loadComments(currentTaskId);
        } else {
            alert('Error al enviar el comentario.');
        }
    } catch (err) {
        console.error('Error al enviar comentario:', err);
        alert('Error al conectar con el servidor.');
    }
}

function renderFileBadge(attachment) {
    const fileArea = document.getElementById('modal-current-file');
    if (attachment) {
        const displayName = attachment.includes('-') 
            ? attachment.substring(attachment.indexOf('-') + 1) 
            : attachment;

        fileArea.innerHTML = `
            <div class="file-item-badge">
                <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 140px;" title="${displayName}">📄 ${displayName}</span>
                <div style="display: flex; gap: 8px; align-items: center;">
                    <a href="http://localhost:3000/uploads/${attachment}" target="_blank" download>📥 Abrir</a>
                    <button type="button" class="btn-delete-file" onclick="deleteFileDirectly(${currentTaskId})" title="Eliminar archivo">🗑️</button>
                </div>
            </div>
        `;
    } else {
        fileArea.innerHTML = `<span style="color:#64748b; font-size:12px;">Sin archivos adjuntos.</span>`;
    }
}

async function deleteFileDirectly(taskId) {
    if (!confirm('¿Estás seguro de que deseas eliminar este archivo adjunto?')) return;

    try {
        const res = await fetch(`${API_URL}/${taskId}/upload`, {
            method: 'DELETE'
        });

        if (res.ok) {
            await openModal(taskId);
            await loadTasks();
        } else {
            alert('Error al eliminar el archivo.');
        }
    } catch (err) {
        console.error('Error al eliminar archivo:', err);
        alert('Ocurrió un error al conectar con el servidor.');
    }
}

function toggleWorkMenu() {
    const menu = document.getElementById('work-dropdown');
    menu.style.display = menu.style.display === 'none' ? 'flex' : 'none';
}

function enableLiveDocument() {
    document.getElementById('work-dropdown').style.display = 'none';
    const editorWrapper = document.getElementById('editor-wrapper');
    editorWrapper.style.display = 'block';
    quill.focus();
}

function triggerFileInput() {
    document.getElementById('modal-new-file').click();
}

async function uploadFileDirectly() {
    document.getElementById('work-dropdown').style.display = 'none';
    const fileInput = document.getElementById('modal-new-file');
    if (!fileInput.files.length || !currentTaskId) return;

    const formData = new FormData();
    formData.append('attachment', fileInput.files[0]);

    try {
        const res = await fetch(`${API_URL}/${currentTaskId}/upload`, {
            method: 'PUT',
            body: formData
        });

        if (res.ok) {
            fileInput.value = '';
            await openModal(currentTaskId);
            await loadTasks();
        } else {
            alert('Error al subir el archivo en el servidor.');
        }
    } catch (err) {
        console.error('Error al subir archivo:', err);
        alert('Ocurrió un error al conectar con el servidor.');
    }
}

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