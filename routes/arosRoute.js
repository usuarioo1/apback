const express = require('express')

const {
    getAros, 
    createAro, 
    getAroById, 
    updateAro, 
    deleteAro,
    subirImagenAro
} = require('../controllers/arosController')

const arosRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

// La ruta principal ahora maneja la creación con imagen incluida
arosRoute.route('/aros')
    .get(getAros)
    .post(verifyToken, requireAdmin, createAro) // createAro ya maneja el multipart/form-data

arosRoute.route('/aros/:id')
    .get(getAroById)
    .put(verifyToken, requireAdmin, updateAro)
    .delete(verifyToken, requireAdmin, deleteAro)

// Esta ruta es opcional, para actualizar solo la imagen después
arosRoute.route('/aros/:id/imagen')
    .post(verifyToken, requireAdmin, subirImagenAro)


module.exports = arosRoute;
