const Venta = require('../models/ventaSchema');
const ProductoPuntoDeVenta = require('../models/productoPuntoDeVentaSchema');
const { logResumenDescuentoStock } = require('../utils/logStock');

const stockComoNumero = (valor) => {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
};

const cantidadPositiva = (valor) => {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero <= 0) {
        return null;
    }
    return numero;
};

const escaparRegex = (texto) => String(texto ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const registrarVenta = async (req, res) => {
    try {
        console.log("Recibiendo venta:", req.body); // DEBUG

        const { productos, total } = req.body;
        if (!productos || productos.length === 0) return res.status(400).json({ error: "No hay productos en la venta" });

        const productosNormalizados = productos.map((item) => ({
            ...item,
            numeroBoleta: String(item?.numeroBoleta ?? '').trim(),
        }));

        const numerosBoleta = Array.from(
            new Set(
                productosNormalizados
                    .map((item) => item.numeroBoleta)
                    .filter(Boolean)
            )
        );

        if (numerosBoleta.length === 0) {
            return res.status(400).json({ error: "Debe ingresar un número de boleta válido" });
        }

        const regexBoletas = numerosBoleta.map((num) => new RegExp(`^\\s*${escaparRegex(num)}\\s*$`, 'i'));
        const ventaExistente = await Venta.findOne({
            'productos.numeroBoleta': { $in: regexBoletas }
        }).select('_id productos.numeroBoleta');

        if (ventaExistente) {
            return res.status(409).json({
                codigo: 'BOLETA_DUPLICADA',
                error: 'Este número de boleta ya existe. Verifique sus ventas.'
            });
        }

        const cantidadesPorProducto = new Map();

        for (const item of productosNormalizados) {
            const productoId = String(item?.producto || '').trim();
            const cantidad = cantidadPositiva(item?.cantidad);

            if (!productoId || !cantidad) {
                return res.status(400).json({ error: "Cada producto debe incluir un id y una cantidad válida" });
            }

            cantidadesPorProducto.set(
                productoId,
                (cantidadesPorProducto.get(productoId) || 0) + cantidad
            );
        }

        const nuevaVenta = new Venta({ productos: productosNormalizados, total });
        await nuevaVenta.validate();

        const productosActualizados = [];

        for (const [productoId, cantidad] of cantidadesPorProducto.entries()) {
            const producto = await ProductoPuntoDeVenta.findById(productoId);

            if (!producto) {
                return res.status(404).json({ error: `Producto no encontrado: ${productoId}` });
            }

            const stockTiendaActual = stockComoNumero(producto.stock_tienda);

            if (stockTiendaActual < cantidad) {
                return res.status(400).json({
                    error: `Stock de tienda insuficiente para ${producto.nombre}. Stock actual: ${stockTiendaActual}, cantidad solicitada: ${cantidad}`
                });
            }

            productosActualizados.push({ producto, cantidad, stockTiendaActual });
        }

        for (const item of productosActualizados) {
            item.producto.stock_tienda = item.stockTiendaActual - item.cantidad;
            if (!item.producto.en_tienda) {
                item.producto.en_tienda = true;
            }
            await item.producto.save();
        }

        logResumenDescuentoStock('Venta en tienda (stock_tienda)', productosActualizados.map((item) => ({
            codigo: item.producto.codigo_de_barras,
            stockAnterior: item.stockTiendaActual,
            descontado: item.cantidad,
            restante: item.producto.stock_tienda
        })));

        await nuevaVenta.save();

        res.status(201).json({ mensaje: "Venta registrada con éxito", venta: nuevaVenta });
    } catch (error) {
        console.error("Error al registrar la venta:", error);
        res.status(500).json({ error: "Error al registrar la venta" });
    }
};




const obtenerVentas = async (req, res) => {
    try {
        const ventas = await Venta.find().populate("productos.producto");
        res.status(200).json(ventas);
    } catch (error) {
        res.status(500).json({ error: "Error al obtener las ventas" });
    }
};

const obtenerVentaPorId = async (req, res) => {
    try {
        const venta = await Venta.findById(req.params.id).populate("productos.producto");
        if (!venta) return res.status(404).json({ error: "Venta no encontrada" });

        res.status(200).json(venta);
    } catch (error) {
        res.status(500).json({ error: "Error al obtener la venta" });
    }
};

const eliminarVenta = async (req, res) => {
    try {
        const venta = await Venta.findByIdAndDelete(req.params.id);
        if (!venta) return res.status(404).json({ error: "Venta no encontrada" });

        res.status(200).json({ mensaje: "Venta eliminada correctamente" });
    } catch (error) {
        console.error("Error al eliminar la venta:", error);
        res.status(500).json({ error: "Error al eliminar la venta" });
    }
};

const agregarComentario = async (req, res) => {
    try {
        const texto = String(req.body?.texto || '').trim();
        if (!texto) {
            return res.status(400).json({ error: 'El comentario no puede estar vacío' });
        }

        const venta = await Venta.findById(req.params.id);
        if (!venta) return res.status(404).json({ error: 'Venta no encontrada' });

        venta.comentarios.push({
            texto,
            autor: req.user?.username || 'Desconocido'
        });
        await venta.save();

        res.status(200).json(venta);
    } catch (error) {
        console.error('Error al agregar el comentario:', error);
        res.status(500).json({ error: 'Error al agregar el comentario' });
    }
};

const actualizarRevisada = async (req, res) => {
    try {
        const revisada = Boolean(req.body?.revisada);
        const venta = await Venta.findByIdAndUpdate(
            req.params.id,
            { revisada },
            { new: true }
        );
        if (!venta) return res.status(404).json({ error: 'Venta no encontrada' });

        res.status(200).json({ _id: venta._id, revisada: Boolean(venta.revisada) });
    } catch (error) {
        console.error('Error al actualizar estado de revisión de la venta:', error);
        res.status(500).json({ error: 'Error al actualizar el estado de la venta' });
    }
};

module.exports = { registrarVenta, obtenerVentas, obtenerVentaPorId, eliminarVenta, agregarComentario, actualizarRevisada };
