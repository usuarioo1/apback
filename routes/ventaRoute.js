const express = require('express');
const { registrarVenta, obtenerVentas, obtenerVentaPorId, eliminarVenta, agregarComentario } = require('../controllers/ventaController');
const { verifyToken, requireAdmin, requireSalesAccess } = require('../middleware/auth');

const ventaRouter = express.Router();

ventaRouter.post('/registrar', verifyToken, requireSalesAccess, registrarVenta);
ventaRouter.get('/ventas', verifyToken, obtenerVentas);
ventaRouter.get('/ventas/:id', verifyToken, obtenerVentaPorId);
ventaRouter.post('/ventas/:id/comentarios', verifyToken, requireAdmin, agregarComentario);
ventaRouter.delete('/ventas/:id', verifyToken, requireAdmin, eliminarVenta);

module.exports = ventaRouter;
