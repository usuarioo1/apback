const mongoose = require('mongoose');

const movimientoProductoSchema = new mongoose.Schema({
    producto: { type: mongoose.Schema.Types.ObjectId, ref: 'productosPuntoDeVenta', required: false },
    nombre: { type: String, required: false },
    codigo_de_barras: { type: String, required: false },
    tipo_de_joya: { type: String, required: false },
    cantidad: { type: Number, required: true, min: 1 },
    mayorista: { type: Number, required: false }
}, { _id: false });

const movimientoBodegaSchema = new mongoose.Schema({
    tipo: { type: String, required: true, enum: ['traslado', 'abastecer'] },
    destino: { type: String, required: false, default: '' },
    paraTienda: { type: Boolean, required: false, default: false },
    cliente: { type: mongoose.Schema.Types.ObjectId, ref: 'clientes', required: false, default: null },
    clienteNombre: { type: String, required: false, default: '' },
    usuario: { type: String, required: false },
    productos: { type: [movimientoProductoSchema], required: true },
    totalProductos: { type: Number, required: false, default: 0 },
    totalUnidades: { type: Number, required: false, default: 0 },
    fecha: { type: Date, default: Date.now }
});

movimientoBodegaSchema.index({ fecha: -1 });
movimientoBodegaSchema.index({ tipo: 1, fecha: -1 });
movimientoBodegaSchema.index({ paraTienda: 1, fecha: -1 });
movimientoBodegaSchema.index({ cliente: 1, fecha: -1 });

module.exports = mongoose.model('movimientosBodega', movimientoBodegaSchema);
