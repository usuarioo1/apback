const express = require('express');

const { 
    getPulseras, 
    createPulsera, 
    getPulseraById, 
    updatePulsera, 
    deletePulsera, 
    reduceStock,
    subirImagenPulsera
} = require('../controllers/pulserasController');

const pulserasRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

pulserasRoute.route('/pulseras')
    .get(getPulseras)
    .post(verifyToken, requireAdmin, createPulsera);

// La ruta de reduceStock debe ir antes de las rutas con parámetros
pulserasRoute.route('/pulseras/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

pulserasRoute.route('/pulseras/:id')
    .get(getPulseraById)
    .put(verifyToken, requireAdmin, updatePulsera)
    .delete(verifyToken, requireAdmin, deletePulsera);

// Ruta para subir imagen a una pulsera específica
pulserasRoute.route('/pulseras/:id/imagen')
    .post(verifyToken, requireAdmin, subirImagenPulsera);

module.exports = pulserasRoute;
