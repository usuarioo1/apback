const express = require('express');

const { 
    getColgantes, 
    createColgante, 
    getColganteById, 
    updateColgante, 
    deleteColgante, 
    reduceStock,
    subirImagenColgante
} = require('../controllers/colgantesController');

const colgantesRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

colgantesRoute.route('/colgantes')
    .get(getColgantes)
    .post(verifyToken, requireAdmin, createColgante);

colgantesRoute.route('/colgantes/:id')
    .get(getColganteById)
    .put(verifyToken, requireAdmin, updateColgante)
    .delete(verifyToken, requireAdmin, deleteColgante);

// Ruta para subir imagen a un colgante específico
colgantesRoute.route('/colgantes/:id/imagen')
    .post(verifyToken, requireAdmin, subirImagenColgante);

colgantesRoute.route('/colgantes/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

module.exports = colgantesRoute;
