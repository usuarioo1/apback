const mongoose = require('mongoose');

const clienteSchema = new mongoose.Schema({
    nombre: { type: String, required: true, trim: true },
    rut: { type: String, required: false, default: '', trim: true },
    telefono: { type: String, required: false, default: '', trim: true },
    email: { type: String, required: false, default: '', trim: true },
    direccion: { type: String, required: false, default: '', trim: true },
    notas: { type: String, required: false, default: '', trim: true },
    creadoEn: { type: Date, default: Date.now }
});

clienteSchema.index({ nombre: 1 });

module.exports = mongoose.model('clientes', clienteSchema);
