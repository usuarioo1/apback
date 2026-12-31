const express = require('express');

const { 
    getContactos, 
    createContacto, 
    getContactoById, 
    updateContacto, 
    deleteContacto 
} = require('../controllers/contactoController');

const contactoRoute = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');

contactoRoute.route('/contactos')
    .get(verifyToken, requireAdmin, getContactos)
    .post(createContacto);

contactoRoute.route('/contactos/:id')
    .get(verifyToken, requireAdmin, getContactoById)
    .put(verifyToken, requireAdmin, updateContacto)
    .delete(verifyToken, requireAdmin, deleteContacto);

module.exports = contactoRoute;
