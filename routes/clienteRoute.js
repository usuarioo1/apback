const express = require('express');
const {
    obtenerClientes,
    obtenerClientePorId,
    crearCliente,
    actualizarCliente,
    eliminarCliente
} = require('../controllers/clienteController');
const { verifyToken, requireAdmin } = require('../middleware/auth');

const clienteRouter = express.Router();

clienteRouter.use(verifyToken);

clienteRouter.route('/clientes')
    .get(obtenerClientes)
    .post(requireAdmin, crearCliente);

clienteRouter.route('/clientes/:id')
    .get(obtenerClientePorId)
    .put(requireAdmin, actualizarCliente)
    .delete(requireAdmin, eliminarCliente);

module.exports = clienteRouter;
