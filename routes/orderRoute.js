const express = require('express');
const { 
    saveOrder, 
    getAllOrders, 
    getOrderById, 
    updateOrder, 
    updateOrderEnvio,
    deleteOrder,
    confirmOrderAndReduceStock,
    updateOrderStatusFromMP
} = require('../controllers/orderController');

const orderRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

// Crear y listar órdenes
orderRoute.route('/save_order')
    .get(verifyToken, requireAdmin, getAllOrders) 
    .post(saveOrder);

// Obtener, actualizar y eliminar orden por ID
orderRoute.route('/orders/:id')
    .get(verifyToken, requireAdmin, getOrderById)
    .put(verifyToken, requireAdmin, updateOrder)
    .delete(verifyToken, requireAdmin, deleteOrder);

// Actualizar estado de envío de la orden
orderRoute.patch('/orders/:id/envio', verifyToken, requireAdmin, updateOrderEnvio);

// Confirmar manualmente y descontar stock
orderRoute.post('/orders/:id/confirm', verifyToken, requireAdmin, confirmOrderAndReduceStock);

// Endpoint para actualizar orden desde webhook de MP
orderRoute.post('/update_order_status', updateOrderStatusFromMP);

module.exports = orderRoute;
