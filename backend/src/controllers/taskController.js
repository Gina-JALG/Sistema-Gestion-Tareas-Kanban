const Task = require('../models/taskModel');
const fs = require('fs');
const path = require('path');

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
            const attachment = req.file ? req.file.filename : null;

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

    updateTaskContent: async (req, res) => {
        try {
            const { id } = req.params;
            const { content } = req.body;
            await Task.updateContent(id, content);
            res.json({ message: 'Contenido actualizado correctamente' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    uploadFile: async (req, res) => {
        try {
            const { id } = req.params;
            if (!req.file) {
                return res.status(400).json({ error: 'No se recibió ningún archivo.' });
            }

            const attachment = req.file.filename;
            await Task.updateAttachment(id, attachment);

            res.json({ message: 'Archivo adjuntado con éxito', attachment });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    deleteAttachment: async (req, res) => {
        try {
            const { id } = req.params;
            const tasks = await Task.getAll();
            const task = tasks.find(t => t.id == id);

            if (task && task.attachment) {
                const filePath = path.join(process.cwd(), 'uploads', task.attachment);
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            }

            await Task.updateAttachment(id, null);
            res.json({ message: 'Archivo eliminado correctamente' });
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
    },

    // 🟢 NUEVAS FUNCIONES PARA COMENTARIOS
    getComments: async (req, res) => {
        try {
            const { id } = req.params;
            const comments = await Task.getComments(id);
            res.json(comments);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    addComment: async (req, res) => {
        try {
            const { id } = req.params;
            const { comment } = req.body;

            if (!comment || !comment.trim()) {
                return res.status(400).json({ error: 'El comentario no puede estar vacío.' });
            }

            await Task.addComment(id, comment);
            res.json({ message: 'Comentario guardado con éxito' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = taskController;