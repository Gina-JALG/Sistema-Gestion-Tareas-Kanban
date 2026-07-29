const Task = require('../models/taskModel');

const taskController = {
    getTasks: async (req, res) => {
        try {
            const tasks = await Task.getAll();
            res.json(tasks);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    createTask: async (req, res) => {
        try {
            const { title, description, due_date, priority, status } = req.body;
            // Si usas multer, el archivo viene en req.file
            const attachment = req.file ? req.file.filename : null;

            // Pasamos todos los campos nuevos al modelo
            const taskId = await Task.create({
                title,
                description,
                due_date: due_date || null,
                priority: priority || 'medium',
                status: status || 'todo',
                attachment
            });

            res.json({ id: taskId, title, description, due_date, priority, status: status || 'todo', attachment });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    updateTaskStatus: async (req, res) => {
        try {
            const { id } = req.params;
            const { status } = req.body;
            await Task.updateStatus(id, status);
            res.json({ message: 'Estado actualizado correctamente' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Nueva función para actualizar el contenido del mini documento (Espacio de trabajo)
    updateTaskContent: async (req, res) => {
        try {
            const { id } = req.params;
            const { content } = req.body;
            await Task.updateContent(id, content);
            res.json({ message: 'Contenido del documento actualizado correctamente' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    deleteTask: async (req, res) => {
        try {
            const { id } = req.params;
            await Task.delete(id);
            res.json({ message: 'Tarea eliminada correctamente' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = taskController;