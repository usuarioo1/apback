const mongoose = require('mongoose');
const Order = require('../models/orderSchema');
const Anillos = require('../models/anillosSchema');
const Aros = require('../models/arosSchema');
const Colgantes = require('../models/colganteSchema');
const Collares = require('../models/collaresSchema');
const Conjuntos = require('../models/conjuntosSchema');
const Figuras = require('../models/figurasSchema');
const Pulseras = require('../models/pulserasSchema');
const Cadenas = require('../models/cadenasSchema');
const Accesorios = require('../models/accesoriosSchema');
const { logResumenDescuentoStock } = require('../utils/logStock');

const UMBRAL_MAYOR = 100000;
const UMBRAL_ENVIO_GRATIS = 100000;

const PRODUCT_MODELS = [
    { model: Anillos, nombre: 'anillo' },
    { model: Aros, nombre: 'aro' },
    { model: Colgantes, nombre: 'colgante' },
    { model: Collares, nombre: 'collar' },
    { model: Conjuntos, nombre: 'conjunto' },
    { model: Figuras, nombre: 'figura' },
    { model: Pulseras, nombre: 'pulsera' },
    { model: Cadenas, nombre: 'cadena' },
    { model: Accesorios, nombre: 'accesorio' }
];

const COSTOS_ENVIO = {
    "Arica y Parinacota": 10500,
    "Tarapacá": 10000,
    "Antofagasta": 9500,
    "Atacama": 8500,
    "Coquimbo": 7500,
    "Valparaíso": 7000,
    "Metropolitana de Santiago": 5000,
    "Libertador General Bernardo O'Higgins": 6500,
    "Maule": 7000,
    "Ñuble": 8000,
    "Biobío": 8500,
    "La Araucanía": 9000,
    "Los Ríos": 9500,
    "Los Lagos": 10000,
    "Aysén del General Carlos Ibáñez del Campo": 12500,
    "Magallanes y de la Antártica Chilena": 16000
};

const getPrecioBase = (producto) => {
    const precio = Number(producto?.precio);
    return Number.isFinite(precio) && precio > 0 ? precio : null;
};

const getPrecioMayor = (producto) => {
    const precioMayor = Number(producto?.precio_por_mayor);
    if (Number.isFinite(precioMayor) && precioMayor > 0) {
        return precioMayor;
    }
    return getPrecioBase(producto);
};

const buscarProductoPorId = async (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return null;
    }

    const resultados = await Promise.all(
        PRODUCT_MODELS.map(async ({ model, nombre }) => ({
            producto: await model.findById(id),
            nombre
        }))
    );

    return resultados.find((entry) => entry.producto) || null;
};

// =========================
// GUARDAR ORDEN (sin descontar stock, calculando montos reales en servidor)
// =========================
const saveOrder = async (req, res) => {
    const { 
        nombre, email, telefono, rut, region, comuna, direccion, referencia, 
        cartItems, conFactura, total: clientTotal, costoEnvio: clientCostoEnvio, mercadoPagoId 
    } = req.body;

    try {
        console.log('[ORDER][saveOrder] Solicitud recibida:', {
            region,
            itemsCount: Array.isArray(cartItems) ? cartItems.length : 0
        });

        if (!Array.isArray(cartItems) || cartItems.length === 0) {
            console.warn('[ORDER][saveOrder][WARN] Carrito vacío o formato inválido');
            return res.status(400).json({ message: 'El carrito está vacío o tiene un formato inválido.' });
        }

        if (!region || !Object.prototype.hasOwnProperty.call(COSTOS_ENVIO, region)) {
            console.warn('[ORDER][saveOrder][WARN] Región inválida:', { region });
            return res.status(400).json({ message: 'La región de envío seleccionada no es válida.' });
        }

        // Consolidar cantidades por _id para evitar duplicados que evadan validación de stock
        const cantidadesPorId = new Map();
        for (const item of cartItems) {
            const idStr = item?._id ? String(item._id) : '';
            const cantidad = Number(item?.quantity);

            if (!mongoose.Types.ObjectId.isValid(idStr)) {
                console.warn('[ORDER][saveOrder][WARN] ID de producto inválido:', { id: item?._id });
                return res.status(400).json({ message: 'Uno de los productos del carrito tiene un ID inválido.' });
            }

            if (!Number.isInteger(cantidad) || cantidad < 1) {
                console.warn('[ORDER][saveOrder][WARN] Cantidad inválida:', { id: idStr, quantity: item?.quantity });
                return res.status(400).json({ message: 'La cantidad de cada producto debe ser un número entero mayor o igual a 1.' });
            }

            cantidadesPorId.set(idStr, (cantidadesPorId.get(idStr) || 0) + cantidad);
        }

        const productosResueltos = [];
        for (const [idStr, quantity] of cantidadesPorId.entries()) {
            const encontrado = await buscarProductoPorId(idStr);
            if (!encontrado) {
                console.warn('[ORDER][saveOrder][WARN] Producto no encontrado en catálogo:', { id: idStr });
                return res.status(400).json({ message: `El producto con ID ${idStr} ya no existe en el catálogo.` });
            }

            const { producto, nombre: tipoProducto } = encontrado;
            const precioBase = getPrecioBase(producto);
            if (precioBase === null) {
                console.error('[ORDER][saveOrder][ERROR] Producto sin precio válido en BD:', {
                    id: idStr,
                    tipoProducto,
                    name: producto.name,
                    precio: producto.precio
                });
                return res.status(400).json({ message: `El producto ${producto.name} no tiene un precio válido configurado.` });
            }

            const stockDisponible = Number(producto.stock);
            if (!Number.isFinite(stockDisponible) || stockDisponible < quantity) {
                console.warn('[ORDER][saveOrder][WARN] Stock insuficiente:', {
                    id: idStr,
                    tipoProducto,
                    name: producto.name,
                    stockDisponible,
                    solicitado: quantity
                });
                return res.status(400).json({
                    message: `No hay suficiente stock para ${tipoProducto} "${producto.name}" (disponible: ${Number.isFinite(stockDisponible) ? stockDisponible : 0}).`
                });
            }

            productosResueltos.push({
                producto,
                precioBase,
                precioMayor: getPrecioMayor(producto),
                quantity
            });
        }

        // Regla mayorista: se activa cuando el subtotal a precio detalle supera $100.000
        const subtotalDetalle = productosResueltos.reduce(
            (acc, entry) => acc + entry.precioBase * entry.quantity,
            0
        );
        const aplicarMayor = subtotalDetalle > UMBRAL_MAYOR;

        const cartItemsValidados = productosResueltos.map(({ producto, precioBase, precioMayor, quantity }) => ({
            _id: producto._id,
            name: producto.name,
            codigo: producto.codigo,
            img: producto.img,
            quantity,
            precio: aplicarMayor ? precioMayor : precioBase
        }));

        const totalCalculado = Math.round(
            cartItemsValidados.reduce((acc, item) => acc + item.precio * item.quantity, 0)
        );

        if (!Number.isFinite(totalCalculado) || totalCalculado <= 0) {
            console.error('[ORDER][saveOrder][ERROR] Total calculado inválido:', { totalCalculado });
            return res.status(400).json({ message: 'El monto total del pedido no es válido.' });
        }

        const costoEnvioCalculado = totalCalculado > UMBRAL_ENVIO_GRATIS ? 0 : COSTOS_ENVIO[region];

        // Crear nueva orden con estado "pendiente" usando los valores calculados en servidor
        const newOrder = new Order({
            nombre,
            email,
            telefono,
            rut,
            region,
            comuna,
            direccion,
            referencia,
            cartItems: cartItemsValidados,
            conFactura,
            total: totalCalculado,
            costoEnvio: costoEnvioCalculado,
            mercadoPagoId,
            status: "pendiente"
        });

        await newOrder.save();

        const clientTotalNum = Number(clientTotal);
        const clientEnvioNum = Number(clientCostoEnvio);
        if (
            (clientTotal !== undefined && clientTotalNum !== totalCalculado) ||
            (clientCostoEnvio !== undefined && clientEnvioNum !== costoEnvioCalculado)
        ) {
            console.warn('[ORDER][saveOrder][WARN] Discrepancia entre montos del cliente y servidor:', {
                orderId: String(newOrder._id),
                clientTotal: clientTotalNum,
                serverTotal: totalCalculado,
                clientCostoEnvio: clientEnvioNum,
                serverCostoEnvio: costoEnvioCalculado
            });
        }

        console.log('[ORDER][saveOrder] Orden creada:', {
            orderId: String(newOrder._id),
            itemsCount: cartItemsValidados.length,
            subtotalDetalle,
            aplicarMayor,
            total: totalCalculado,
            costoEnvio: costoEnvioCalculado,
            totalConEnvio: totalCalculado + costoEnvioCalculado
        });

        res.status(200).json({ message: 'Orden creada exitosamente (pendiente de pago)', order: newOrder });
    } catch (error) {
        if (error?.name === 'ValidationError') {
            console.warn('[ORDER][saveOrder][WARN] Error de validación de esquema:', {
                campos: Object.keys(error.errors || {}),
                message: error.message
            });
            return res.status(400).json({ message: 'Faltan datos obligatorios para registrar el pedido.' });
        }
        console.error('[ORDER][saveOrder][ERROR] Error inesperado al guardar la orden:', {
            message: error?.message,
            stack: error?.stack
        });
        res.status(500).json({ error: 'Error al guardar la orden' });
    }
};

// =========================
// CONFIRMAR ORDEN Y DESCONTAR STOCK (manual)
// =========================
const confirmOrderAndReduceStock = async (req, res) => {
    const { id } = req.params;

    try {
        const order = await Order.findById(id);
        if (!order) return res.status(404).json({ message: 'Orden no encontrada' });
        if (order.status === "pagada") return res.status(400).json({ message: 'La orden ya fue confirmada y pagada' });

        await descontarStock(order);
        order.status = "pagada";
        await order.save();

        res.status(200).json({ message: 'Orden confirmada y stock descontado', order });
    } catch (error) {
        console.error('Error al confirmar la orden:', error);
        res.status(500).json({ error: 'Error al confirmar la orden' });
    }
};

// =========================
// ACTUALIZAR ORDEN DESDE WEBHOOK MP
// =========================
const updateOrderStatusFromMP = async (req, res) => {
    const expectedSecret = process.env.WEBHOOK_SECRET;
    if (expectedSecret && req.headers['x-webhook-secret'] !== expectedSecret) {
        console.warn('[ORDER][mpWebhook][WARN] Solicitud rechazada por x-webhook-secret inválido o ausente');
        return res.status(401).json({ message: 'No autorizado' });
    }

    const { orderId, mercadoPagoId, paymentStatus, paidAmount, currencyId } = req.body;
    console.log('[ORDER][mpWebhook] Notificación recibida:', {
        orderId,
        mercadoPagoId,
        paymentStatus,
        paidAmount,
        currencyId
    });

    try {
        // Primero intentamos buscar por orderId (external_reference)
        let order = mongoose.Types.ObjectId.isValid(orderId)
            ? await Order.findById(orderId)
            : null;
        
        // Si no encontramos por orderId, buscamos por mercadoPagoId como fallback
        if (!order && mercadoPagoId) {
            order = await Order.findOne({ mercadoPagoId });
        }
        
        if (!order) {
            console.warn('[ORDER][mpWebhook][WARN] Orden no encontrada:', { orderId, mercadoPagoId });
            return res.status(404).json({ 
                message: 'Orden no encontrada',
                details: `OrderId: ${orderId}, MercadoPagoId: ${mercadoPagoId}`
            });
        }

        const statusAnterior = order.status;

        // Actualizamos el mercadoPagoId si no lo teníamos
        if (!order.mercadoPagoId && mercadoPagoId) {
            order.mercadoPagoId = mercadoPagoId;
        }

        if (paymentStatus === 'approved' && order.status === 'pagada') {
            console.log('[ORDER][mpWebhook] Orden ya estaba pagada, se ignora reintento:', {
                orderId: String(order._id),
                mercadoPagoId
            });
            return res.status(200).json({
                message: 'Orden ya estaba pagada',
                order
            });
        }

        if (paymentStatus === 'approved' && order.status !== 'pagada') {
            const montoEsperado = Math.round(Number(order.total) + Number(order.costoEnvio || 0));
            const montoPagado = Number(paidAmount);

            if (!Number.isFinite(montoPagado) || montoPagado < montoEsperado) {
                console.error('[ORDER][mpWebhook][ERROR] Monto pagado no coincide con la orden:', {
                    orderId: String(order._id),
                    mercadoPagoId,
                    montoEsperado,
                    montoPagado,
                    currencyId
                });
                return res.status(400).json({
                    error: 'El monto pagado no coincide con el total de la orden',
                    montoEsperado,
                    montoPagado
                });
            }

            if (currencyId && currencyId !== 'CLP') {
                console.error('[ORDER][mpWebhook][ERROR] Moneda inválida en pago:', {
                    orderId: String(order._id),
                    mercadoPagoId,
                    currencyId
                });
                return res.status(400).json({
                    error: 'La moneda del pago no corresponde a CLP'
                });
            }

            try {
                await descontarStock(order);
                order.status = 'pagada';
            } catch (stockError) {
                console.error('[ORDER][mpWebhook][ERROR] Error al descontar stock:', {
                    orderId: String(order._id),
                    mercadoPagoId,
                    message: stockError?.message
                });
                return res.status(400).json({ 
                    error: 'Error al descontar stock', 
                    message: stockError.message 
                });
            }
        } else if (paymentStatus === 'rejected') {
            order.status = 'rechazada';
        } else if (order.status !== 'pagada') { // No cambiar estado si ya está pagada
            order.status = 'pendiente';
        }

        await order.save();
        console.log('[ORDER][mpWebhook] Orden actualizada:', {
            orderId: String(order._id),
            mercadoPagoId: order.mercadoPagoId,
            statusAnterior,
            statusNuevo: order.status,
            paidAmount: Number(paidAmount)
        });
        res.status(200).json({ 
            message: `Orden actualizada a ${order.status}`, 
            order 
        });
    } catch (error) {
        console.error('[ORDER][mpWebhook][ERROR] Error inesperado al actualizar estado desde MP:', {
            orderId,
            mercadoPagoId,
            message: error?.message,
            stack: error?.stack
        });
        res.status(500).json({ error: 'Error al actualizar estado desde MP' });
    }
};

// =========================
// Función auxiliar para descontar stock
// =========================
const descontarStock = async (order) => {
    const productosADescontar = [];

    // Validar stock de todos los ítems antes de descontar para evitar descuentos parciales
    for (const item of order.cartItems) {
        const encontrado = await buscarProductoPorId(item._id);
        if (!encontrado) {
            console.warn('[ORDER][stock][WARN] Producto no encontrado en ninguna colección al descontar stock:', {
                orderId: String(order._id),
                itemId: String(item._id),
                name: item.name
            });
            continue;
        }

        const { producto, nombre } = encontrado;
        if (producto.stock < item.quantity) {
            console.error('[ORDER][stock][ERROR] Stock insuficiente al confirmar orden:', {
                orderId: String(order._id),
                tipoProducto: nombre,
                itemId: String(item._id),
                name: producto.name,
                stockDisponible: producto.stock,
                solicitado: item.quantity
            });
            throw new Error(`No hay suficiente stock para ${nombre} ${producto.name}`);
        }
        productosADescontar.push({ producto, quantity: item.quantity });
    }

    const itemsDescontados = [];
    for (const { producto, quantity } of productosADescontar) {
        const stockAnterior = producto.stock;
        producto.stock -= quantity;
        await producto.save();
        itemsDescontados.push({
            codigo: producto.codigo,
            stockAnterior,
            descontado: quantity,
            restante: producto.stock
        });
    }

    logResumenDescuentoStock(`Orden ${order._id}`, itemsDescontados);
};

// =========================
// OBTENER TODAS LAS ÓRDENES
// =========================
const getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find();
        res.status(200).json({ message: 'Órdenes', info: orders });
    } catch (error) {
        console.error('Error al obtener las órdenes:', error);
        res.status(500).json({ error: 'Error al obtener las órdenes' });
    }
};

// =========================
// OBTENER ORDEN POR ID
// =========================
const getOrderById = async (req, res) => {
    const { id } = req.params;
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            console.warn('[ORDER][getById][WARN] ObjectId inválido:', { id });
            return res.status(404).json({ message: 'Orden no encontrada' });
        }
        const order = await Order.findById(id);
        if (!order) {
            console.warn('[ORDER][getById][WARN] Orden no encontrada:', { id });
            return res.status(404).json({ message: 'Orden no encontrada' });
        }
        res.status(200).json(order);
    } catch (error) {
        console.error('[ORDER][getById][ERROR] Error al obtener la orden:', {
            id,
            message: error?.message
        });
        res.status(500).json({ error: 'Error al obtener la orden' });
    }
};

// =========================
// ACTUALIZAR ORDEN
// =========================
const updateOrder = async (req, res) => {
    const { id } = req.params;
    const { nombre, email, telefono, rut, region, direccion, referencia, cartItems, total, enviado } = req.body;

    try {
        const updateFields = {};
        if (nombre !== undefined) updateFields.nombre = nombre;
        if (email !== undefined) updateFields.email = email;
        if (telefono !== undefined) updateFields.telefono = telefono;
        if (rut !== undefined) updateFields.rut = rut;
        if (region !== undefined) updateFields.region = region;
        if (direccion !== undefined) updateFields.direccion = direccion;
        if (referencia !== undefined) updateFields.referencia = referencia;
        if (cartItems !== undefined) updateFields.cartItems = cartItems;
        if (total !== undefined) updateFields.total = total;
        if (typeof enviado === 'boolean') {
            updateFields.enviado = enviado;
            updateFields.fechaEnvio = enviado ? new Date() : null;
        }

        const updatedOrder = await Order.findByIdAndUpdate(id, updateFields, { new: true });

        if (!updatedOrder) return res.status(404).json({ message: 'Orden no encontrada' });
        res.status(200).json({ message: 'Orden actualizada exitosamente', order: updatedOrder });
    } catch (error) {
        console.error('Error al actualizar la orden:', error);
        res.status(500).json({ error: 'Error al actualizar la orden' });
    }
};

// =========================
// ACTUALIZAR ESTADO DE ENVÍO
// =========================
const updateOrderEnvio = async (req, res) => {
    const { id } = req.params;
    const { enviado } = req.body;

    if (typeof enviado !== 'boolean') {
        return res.status(400).json({ message: 'El campo enviado debe ser booleano' });
    }

    try {
        const updatedOrder = await Order.findByIdAndUpdate(
            id,
            {
                enviado,
                fechaEnvio: enviado ? new Date() : null
            },
            { new: true }
        );

        if (!updatedOrder) return res.status(404).json({ message: 'Orden no encontrada' });
        res.status(200).json({
            message: enviado ? 'Orden marcada como enviada' : 'Envío marcado como pendiente',
            order: updatedOrder
        });
    } catch (error) {
        console.error('Error al actualizar el estado de envío:', error);
        res.status(500).json({ error: 'Error al actualizar el estado de envío' });
    }
};

// =========================
// ELIMINAR ORDEN
// =========================
const deleteOrder = async (req, res) => {
    const { id } = req.params;
    try {
        const deletedOrder = await Order.findByIdAndDelete(id);
        if (!deletedOrder) return res.status(404).json({ message: 'Orden no encontrada' });
        res.status(200).json({ message: 'Orden eliminada exitosamente' });
    } catch (error) {
        console.error('Error al eliminar la orden:', error);
        res.status(500).json({ error: 'Error al eliminar la orden' });
    }
};

module.exports = {
    saveOrder,
    confirmOrderAndReduceStock,
    getAllOrders,
    getOrderById,
    updateOrder,
    updateOrderEnvio,
    deleteOrder,
    updateOrderStatusFromMP
};