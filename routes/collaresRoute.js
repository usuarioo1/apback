const express = require('express');

const { 
    getCollares, 
    createCollar, 
    getCollarById, 
    updateCollar, 
    deleteCollar, 
    reduceStock,
    subirImagenCollar
} = require('../controllers/collaresController');

const collaresRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

collaresRoute.route('/collares')
    .get(getCollares)
    .post(verifyToken, requireAdmin, createCollar);

// Ruta para reducir stock debe ir antes de las rutas con parámetros
collaresRoute.route('/collares/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

collaresRoute.route('/collares/:id')
    .get(getCollarById)
    .put(verifyToken, requireAdmin, updateCollar)
    .delete(verifyToken, requireAdmin, deleteCollar);

// Ruta para subir imagen a un collar específico
collaresRoute.route('/collares/:id/imagen')
    .post(verifyToken, requireAdmin, subirImagenCollar);

module.exports = collaresRoute;
