const db = require('../config/db');

const Task = {
    getAll: async () => {
        const [rows] = await db.query('SELECT * FROM tasks');
        return rows;
    },

    create: async (taskData) => {
        const { title, description, due_date, priority, status, attachment } = taskData;
        const [result] = await db.execute(
            'INSERT INTO tasks (title, description, due_date, priority, status, attachment) VALUES (?, ?, ?, ?, ?, ?)',
            [title, description, due_date || null, priority || 'medium', status || 'todo', attachment || null]
        );
        return result.insertId;
    },

    updateStatus: async (id, status) => {
        const [result] = await db.execute(
            'UPDATE tasks SET status = ? WHERE id = ?',
            [status, id]
        );
        return result.affectedRows;
    },

    updateContent: async (id, content) => {
        const [result] = await db.execute(
            'UPDATE tasks SET content = ? WHERE id = ?',
            [content, id]
        );
        return result.affectedRows;
    },

    updateAttachment: async (id, attachment) => {
        const [result] = await db.execute(
            'UPDATE tasks SET attachment = ? WHERE id = ?',
            [attachment, id]
        );
        return result.affectedRows;
    },

    delete: async (id) => {
        const [result] = await db.execute('DELETE FROM tasks WHERE id = ?', [id]);
        return result.affectedRows;
    },

    // 🟢 NUEVOS MÉTODOS PARA COMENTARIOS
    getComments: async (taskId) => {
        const [rows] = await db.query(
            'SELECT * FROM task_comments WHERE task_id = ? ORDER BY created_at ASC',
            [taskId]
        );
        return rows;
    },

    addComment: async (taskId, comment) => {
        const [result] = await db.execute(
            'INSERT INTO task_comments (task_id, comment) VALUES (?, ?)',
            [taskId, comment]
        );
        return result.insertId;
    }
};

module.exports = Task;