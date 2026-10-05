const MovimientoBodega = require('../models/movimientoBodegaSchema');
const ProductoPuntoDeVenta = require('../models/productoPuntoDeVentaSchema');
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
        producto = await ProductoPuntoDeVenta.findById(productoId).select('nombre codigo_de_barras mayorista');
    } catch (error) {
        producto = null;
    }

    const nombre = String(item?.nombre || producto?.nombre || '').trim().slice(0, 300);
    const codigo = String(item?.codigo_de_barras || producto?.codigo_de_barras || '').trim().slice(0, 100);

    const mayoristaBruto = item?.mayorista ?? producto?.mayorista;
    const mayorista = Number.isFinite(Number(mayoristaBruto)) ? Number(mayoristaBruto) : null;

    return {
        producto: productoId,
        nombre,
        codigo_de_barras: codigo,
        cantidad,
        mayorista
    };
};

const registrarMovimientoBodega = async (req, res) => {
    try {
        const { tipo, destino, productos } = req.body;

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

        const totalUnidades = productosNormalizados.reduce((total, p) => total + p.cantidad, 0);

        const nuevoMovimiento = new MovimientoBodega({
            tipo,
            destino: normalizarDestino(destino),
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
        const { tipo, limite, desde } = req.query;

        const filtro = {};
        if (TIPOS_VALIDOS.has(tipo)) {
            filtro.tipo = tipo;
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

module.exports = { registrarMovimientoBodega, obtenerMovimientosBodega };
