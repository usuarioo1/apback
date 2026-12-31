const express = require('express');

const { 
    getCadenas, 
    createCadena, 
    getCadenaById, 
    updateCadena, 
    deleteCadena, 
    reduceStock,
    subirImagenCadena
} = require('../controllers/cadenasController');

const cadenasRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

cadenasRoute.route('/cadenas')
    .get(getCadenas)
    .post(verifyToken, requireAdmin, createCadena);

cadenasRoute.route('/cadenas/:id')
    .get(getCadenaById)
    .put(verifyToken, requireAdmin, updateCadena)
    .delete(verifyToken, requireAdmin, deleteCadena);

// Ruta para subir imagen a una cadena específica
cadenasRoute.route('/cadenas/:id/imagen')
    .post(verifyToken, requireAdmin, subirImagenCadena);

cadenasRoute.route('/cadenas/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

module.exports = cadenasRoute;
