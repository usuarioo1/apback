const express = require('express');

const { 
    getFiguras, 
    createFigura, 
    getFiguraById, 
    updateFigura, 
    deleteFigura, 
    reduceStock 
} = require('../controllers/figurasController');

const figurasRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

figurasRoute.route('/figuras')
    .get(getFiguras)
    .post(verifyToken, requireAdmin, createFigura);

figurasRoute.route('/figuras/:id')
    .get(getFiguraById)
    .put(verifyToken, requireAdmin, updateFigura)
    .delete(verifyToken, requireAdmin, deleteFigura);

figurasRoute.route('/figuras/reduceStock')
    .post(verifyToken, requireAdmin, reduceStock);

module.exports = figurasRoute;
