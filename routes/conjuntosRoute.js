const express = require('express');

const { 
    getConjuntos, 
    createConjunto, 
    getConjuntoById, 
    updateConjunto, 
    deleteConjunto, 
    reduceStock,
    subirImagenConjunto 
} = require('../controllers/conjuntosController');

const conjuntosRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

conjuntosRoute.route('/conjuntos')
    .get(getConjuntos)
    .post(verifyToken, requireAdmin, createConjunto);

conjuntosRoute.route('/conjuntos/:id')
    .get(getConjuntoById)
    .put(verifyToken, requireAdmin, updateConjunto)
    .delete(verifyToken, requireAdmin, deleteConjunto);

// Ruta para subir imagen a un conjunto específico
conjuntosRoute.route('/conjuntos/:id/imagen')
    .post(verifyToken, requireAdmin, subirImagenConjunto);
    

conjuntosRoute.route('/conjuntos/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

module.exports = conjuntosRoute;
