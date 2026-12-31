const express = require('express');

const { 
    getAccesorios, 
    createAccesorio, 
    getAccesorioById, 
    updateAccesorio, 
    deleteAccesorio, 
    reduceStock,
    subirImagenAccesorio 
} = require('../controllers/accesoriosController');

const accesoriosRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

accesoriosRoute.route('/accesorios')
    .get(getAccesorios)
    .post(verifyToken, requireAdmin, createAccesorio);

// La ruta de reduceStock debe ir antes de las rutas con parámetros
accesoriosRoute.route('/accesorios/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

accesoriosRoute.route('/accesorios/:id')
    .get(getAccesorioById)
    .put(verifyToken, requireAdmin, updateAccesorio)
    .delete(verifyToken, requireAdmin, deleteAccesorio);

// Ruta para subir imagen a un accesorio específico
accesoriosRoute.route('/accesorios/:id/imagen')
    .post(verifyToken, requireAdmin, subirImagenAccesorio);

module.exports = accesoriosRoute;
