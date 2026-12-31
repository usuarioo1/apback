const express = require('express');

const { 
    getAnillos, 
    createAnillo, 
    getAnilloById, 
    updateAnillo, 
    deleteAnillo, 
    reduceStock 
} = require('../controllers/anillosController');

const anillosRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

anillosRoute.route('/anillos')
    .get(getAnillos)
    .post(verifyToken, requireAdmin, createAnillo);

anillosRoute.route('/anillos/:id')
    .get(getAnilloById)
    .put(verifyToken, requireAdmin, updateAnillo)
    .delete(verifyToken, requireAdmin, deleteAnillo);

anillosRoute.route('/anillos/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

module.exports = anillosRoute;
