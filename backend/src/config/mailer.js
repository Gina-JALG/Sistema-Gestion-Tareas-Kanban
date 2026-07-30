const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER || 'giorginavirgilio0@gmail.com',
        pass: process.env.EMAIL_PASS || 'lsrnxxlosyglczgk'
    }
});

module.exports = transporter;