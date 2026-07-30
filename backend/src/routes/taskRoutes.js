const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const multer = require('multer');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniquePrefix = Date.now();
        const cleanName = file.originalname.replace(/\s+/g, '_');
        cb(null, `${uniquePrefix}-${cleanName}`);
    }
});

const upload = multer({ storage: storage });

// Definición de Endpoints principales
router.get('/', taskController.getTasks);
router.post('/', upload.single('attachment'), taskController.createTask);
router.put('/:id', taskController.updateTaskStatus);
router.put('/:id/content', taskController.updateTaskContent);

// Subida y eliminación de adjuntos
router.put('/:id/upload', upload.single('attachment'), taskController.uploadFile);
router.delete('/:id/upload', taskController.deleteAttachment);

// 🟢 RUTAS DE COMENTARIOS PRIVADOS
router.get('/:id/comments', taskController.getComments);
router.post('/:id/comments', taskController.addComment);

router.delete('/:id', taskController.deleteTask);

module.exports = router;