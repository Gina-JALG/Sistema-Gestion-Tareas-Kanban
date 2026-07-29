const db = require('../config/db');

const Task = {
    getAll: async () => {
        const [rows] = await db.query('SELECT * FROM tasks');
        return rows;
    },

    // Actualizado para recibir todos los campos del formulario y el archivo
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

    // Nueva función para guardar el contenido del mini documento de trabajo
    updateContent: async (id, content) => {
        const [result] = await db.execute(
            'UPDATE tasks SET content = ? WHERE id = ?',
            [content, id]
        );
        return result.affectedRows;
    },

    delete: async (id) => {
        const [result] = await db.execute('DELETE FROM tasks WHERE id = ?', [id]);
        return result.affectedRows;
    }
};

module.exports = Task;