const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const multer = require('multer');

// Configuración para guardar archivos subidos
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/'); // Asegúrate de tener una carpeta llamada 'uploads' en el backend
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// Definición de tus rutas
router.get('/', taskController.getTasks);
router.post('/', upload.single('attachment'), taskController.createTask); // <-- ¡Aquí va con upload.single!
router.put('/:id', taskController.updateTaskStatus);
router.put('/:id/content', taskController.updateTaskContent);
router.delete('/:id', taskController.deleteTask);

module.exports = router;