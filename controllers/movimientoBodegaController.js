const MovimientoBodega = require('../models/movimientoBodegaSchema');
const ProductoPuntoDeVenta = require('../models/productoPuntoDeVentaSchema');
const Cliente = require('../models/clienteSchema');
const mongoose = require('mongoose');

const TIPOS_VALIDOS = new Set(['traslado', 'abastecer']);

const cantidadPositiva = (valor) => {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero <= 0) {
        return null;
    }
    return numero;
};

const normalizarDestino = (valor) => {
    if (valor == null) return '';
    return String(valor).trim().slice(0, 200);
};

const normalizarProductoMovimiento = async (item) => {
    const productoId = typeof item?.id === 'string' && mongoose.isValidObjectId(item.id)
        ? item.id
        : null;
    const cantidad = cantidadPositiva(item?.cantidad);

    if (!productoId || !cantidad) {
        return null;
    }

    let producto = null;
    try {
        producto = await ProductoPuntoDeVenta.findById(productoId).select('nombre codigo_de_barras mayorista tipo_de_joya');
    } catch (error) {
        producto = null;
    }

    const nombre = String(item?.nombre || producto?.nombre || '').trim().slice(0, 300);
    const codigo = String(item?.codigo_de_barras || producto?.codigo_de_barras || '').trim().slice(0, 100);
    const tipoDeJoya = String(item?.tipo_de_joya || producto?.tipo_de_joya || '').trim().slice(0, 100);

    const mayoristaBruto = item?.mayorista ?? producto?.mayorista;
    const mayorista = Number.isFinite(Number(mayoristaBruto)) ? Number(mayoristaBruto) : null;

    return {
        producto: productoId,
        nombre,
        codigo_de_barras: codigo,
        tipo_de_joya: tipoDeJoya,
        cantidad,
        mayorista
    };
};

const registrarMovimientoBodega = async (req, res) => {
    try {
        const { tipo, destino, productos, paraTienda, cliente } = req.body;

        if (!TIPOS_VALIDOS.has(tipo)) {
            return res.status(400).json({ error: "Tipo de movimiento inválido. Debe ser 'traslado' o 'abastecer'" });
        }

        if (!productos || !Array.isArray(productos) || productos.length === 0) {
            return res.status(400).json({ error: 'Se requiere un array de productos que salieron de bodega' });
        }

        const productosNormalizados = [];
        for (const item of productos.slice(0, 500)) {
            const normalizado = await normalizarProductoMovimiento(item);
            if (normalizado) {
                productosNormalizados.push(normalizado);
            }
        }

        if (productosNormalizados.length === 0) {
            return res.status(400).json({ error: 'No hay productos válidos para registrar el movimiento' });
        }

        const esParaTienda = tipo === 'traslado' ? Boolean(paraTienda) : false;
        let clienteId = null;
        let clienteNombre = '';

        if (tipo === 'traslado' && !esParaTienda && typeof cliente === 'string' && mongoose.isValidObjectId(cliente)) {
            try {
                const clienteDoc = await Cliente.findById(cliente).select('nombre');
                if (clienteDoc) {
                    clienteId = clienteDoc._id;
                    clienteNombre = String(clienteDoc.nombre || '').trim().slice(0, 200);
                }
            } catch (err) {
                clienteId = null;
                clienteNombre = '';
            }
        }

        const destinoNormalizado = normalizarDestino(destino) || clienteNombre;
        const totalUnidades = productosNormalizados.reduce((total, p) => total + p.cantidad, 0);

        const nuevoMovimiento = new MovimientoBodega({
            tipo,
            destino: destinoNormalizado,
            paraTienda: esParaTienda,
            cliente: clienteId,
            clienteNombre,
            usuario: req.user?.username || req.user?.email || '',
            productos: productosNormalizados,
            totalProductos: productosNormalizados.length,
            totalUnidades,
            fecha: new Date()
        });

        await nuevoMovimiento.save();

        res.status(201).json({
            mensaje: 'Movimiento de bodega registrado con éxito',
            movimiento: nuevoMovimiento
        });
    } catch (error) {
        console.error('Error al registrar el movimiento de bodega:', error);
        res.status(500).json({ error: 'Error al registrar el movimiento de bodega', detalle: error.message });
    }
};

const obtenerMovimientosBodega = async (req, res) => {
    try {
        const { tipo, limite, desde, paraTienda, cliente } = req.query;

        const filtro = {};
        if (TIPOS_VALIDOS.has(tipo)) {
            filtro.tipo = tipo;
        }
        if (paraTienda === 'true') {
            filtro.tipo = 'traslado';
            filtro.paraTienda = true;
        } else if (paraTienda === 'false') {
            filtro.paraTienda = { $ne: true };
        }
        if (cliente) {
            if (!mongoose.isValidObjectId(cliente)) {
                return res.status(400).json({ error: 'ID de cliente inválido' });
            }
            filtro.cliente = cliente;
        }
        if (desde && !Number.isNaN(Date.parse(desde))) {
            filtro.fecha = { $gte: new Date(desde) };
        }

        const limiteNumerico = Math.min(Math.max(parseInt(limite, 10) || 500, 1), 1000);

        const movimientos = await MovimientoBodega.find(filtro)
            .sort({ fecha: -1 })
            .limit(limiteNumerico)
            .select('-__v');

        res.status(200).json(movimientos);
    } catch (error) {
        console.error('Error al obtener los movimientos de bodega:', error);
        res.status(500).json({ error: 'Error al obtener los movimientos de bodega' });
    }
};

const actualizarParaTiendaMovimiento = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ error: 'ID de movimiento inválido' });
        }

        const movimiento = await MovimientoBodega.findById(id);
        if (!movimiento) {
            return res.status(404).json({ error: 'Movimiento no encontrado' });
        }

        if (movimiento.tipo !== 'traslado') {
            return res.status(400).json({ error: 'Solo los movimientos de traslado pueden marcarse para tienda' });
        }

        movimiento.paraTienda = Boolean(req.body?.paraTienda);
        await movimiento.save();

        res.status(200).json({
            mensaje: movimiento.paraTienda
                ? 'Movimiento marcado para tienda'
                : 'Movimiento quitado de tienda',
            movimiento
        });
    } catch (error) {
        console.error('Error al actualizar el estado paraTienda del movimiento:', error);
        res.status(500).json({ error: 'Error al actualizar el movimiento', detalle: error.message });
    }
};

module.exports = {
    registrarMovimientoBodega,
    obtenerMovimientosBodega,
    actualizarParaTiendaMovimiento
};
