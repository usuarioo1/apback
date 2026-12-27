const mongoose = require('mongoose');
const Cliente = require('../models/clienteSchema');

const limpiarTexto = (valor, max = 200) => {
    if (valor == null) return '';
    return String(valor).trim().slice(0, max);
};

const obtenerClientes = async (req, res) => {
    try {
        const clientes = await Cliente.find()
            .sort({ nombre: 1 })
            .select('-__v');
        res.status(200).json(clientes);
    } catch (error) {
        console.error('Error al obtener clientes:', error);
        res.status(500).json({ error: 'Error al obtener los clientes' });
    }
};

const obtenerClientePorId = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ error: 'ID de cliente inválido' });
        }

        const cliente = await Cliente.findById(id).select('-__v');
        if (!cliente) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }

        res.status(200).json(cliente);
    } catch (error) {
        console.error('Error al obtener cliente:', error);
        res.status(500).json({ error: 'Error al obtener el cliente' });
    }
};

const crearCliente = async (req, res) => {
    try {
        const nombre = limpiarTexto(req.body?.nombre, 200);
        if (!nombre) {
            return res.status(400).json({ error: 'El nombre del cliente es obligatorio' });
        }

        const nuevoCliente = new Cliente({
            nombre,
            rut: limpiarTexto(req.body?.rut, 40),
            telefono: limpiarTexto(req.body?.telefono, 50),
            email: limpiarTexto(req.body?.email, 150),
            direccion: limpiarTexto(req.body?.direccion, 300),
            notas: limpiarTexto(req.body?.notas, 1000)
        });

        await nuevoCliente.save();

        res.status(201).json({
            mensaje: 'Cliente creado con éxito',
            cliente: nuevoCliente
        });
    } catch (error) {
        console.error('Error al crear cliente:', error);
        res.status(500).json({ error: 'Error al crear el cliente', detalle: error.message });
    }
};

const actualizarCliente = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ error: 'ID de cliente inválido' });
        }

        const nombre = limpiarTexto(req.body?.nombre, 200);
        if (!nombre) {
            return res.status(400).json({ error: 'El nombre del cliente es obligatorio' });
        }

        const actualizado = await Cliente.findByIdAndUpdate(
            id,
            {
                nombre,
                rut: limpiarTexto(req.body?.rut, 40),
                telefono: limpiarTexto(req.body?.telefono, 50),
                email: limpiarTexto(req.body?.email, 150),
                direccion: limpiarTexto(req.body?.direccion, 300),
                notas: limpiarTexto(req.body?.notas, 1000)
            },
            { new: true, runValidators: true }
        ).select('-__v');

        if (!actualizado) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }

        res.status(200).json({
            mensaje: 'Cliente actualizado con éxito',
            cliente: actualizado
        });
    } catch (error) {
        console.error('Error al actualizar cliente:', error);
        res.status(500).json({ error: 'Error al actualizar el cliente', detalle: error.message });
    }
};

const eliminarCliente = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ error: 'ID de cliente inválido' });
        }

        const eliminado = await Cliente.findByIdAndDelete(id);
        if (!eliminado) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }

        res.status(200).json({
            mensaje: 'Cliente eliminado con éxito',
            id
        });
    } catch (error) {
        console.error('Error al eliminar cliente:', error);
        res.status(500).json({ error: 'Error al eliminar el cliente', detalle: error.message });
    }
};

module.exports = {
    obtenerClientes,
    obtenerClientePorId,
    crearCliente,
    actualizarCliente,
    eliminarCliente
};
