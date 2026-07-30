const User = require('../models/userModel');
const bcrypt = require('bcryptjs');
const transporter = require('../config/mailer');

const authController = {
    // 1. Registro de usuario
    register: async (req, res) => {
        try {
            const { name, email, password } = req.body;

            if (!email || !email.toLowerCase().endsWith('@gmail.com')) {
                return res.status(400).json({ error: 'Debes ingresar un correo @gmail.com válido.' });
            }

            if (!password || password.trim() === '') {
                return res.status(400).json({ error: 'La contraseña es obligatoria.' });
            }

            const existingUser = await User.findByEmail(email);
            if (existingUser && existingUser.is_verified) {
                return res.status(400).json({ error: 'El correo ya está registrado. Por favor inicia sesión.' });
            }

            // Generar código de 6 dígitos y tiempo de expiración (15 mins)
            const code = Math.floor(100000 + Math.random() * 900000).toString();
            const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
            const hashedPassword = await bcrypt.hash(password, 10);

            if (existingUser && !existingUser.is_verified) {
                // Actualizar código si intentó registrarse pero no había verificado
                await User.updateCode(email, code, expiresAt);
            } else {
                // Crear usuario no verificado
                await User.create({
                    name,
                    email,
                    password: hashedPassword,
                    verification_code: code,
                    code_expires_at: expiresAt
                });
            }

            // Remitente configurado desde variables de entorno o fallback
            const senderEmail = process.env.EMAIL_USER || 'giorginavirgilio0@gmail.com';

            // Enviar correo con Nodemailer
            await transporter.sendMail({
                from: `"Sistema Kanban" <${senderEmail}>`,
                to: email,
                subject: '🔒 Código de verificación de tu cuenta',
                html: `
                    <div style="font-family: Arial, sans-serif; padding: 25px; background-color: #0f172a; color: #ffffff; border-radius: 10px; max-width: 500px; margin: 0 auto;">
                        <h2 style="color: #38bdf8; margin-bottom: 10px;">¡Hola, ${name}! 👋</h2>
                        <p style="color: #cbd5e1; font-size: 14px; line-height: 1.5;">Tu código de verificación para completar el registro en el <strong>Sistema Kanban</strong> es:</p>
                        <div style="text-align: center; margin: 25px 0;">
                            <span style="color: #38bdf8; font-size: 28px; font-weight: bold; letter-spacing: 6px; background-color: #1e293b; padding: 12px 24px; border-radius: 8px; border: 1px solid #334155;">${code}</span>
                        </div>
                        <p style="color: #94a3b8; font-size: 12px; text-align: center;">⏰ Este código expira en 15 minutos.</p>
                    </div>
                `
            });

            res.json({ message: 'Código enviado a tu Gmail.' });
        } catch (error) {
            console.error('Error al registrar usuario:', error);
            res.status(500).json({ error: 'Error interno del servidor al procesar el registro.' });
        }
    },

    // 2. Verificación del código
    verifyCode: async (req, res) => {
        try {
            const { email, code } = req.body;
            const user = await User.findByEmail(email);

            if (!user) {
                return res.status(404).json({ error: 'No tienes una cuenta creada con este correo.' });
            }

            if (user.verification_code !== code || new Date() > new Date(user.code_expires_at)) {
                return res.status(400).json({ error: 'Código incorrecto o expirado.' });
            }

            await User.verifyUser(email);
            res.json({ message: 'Correo verificado correctamente. Ya puedes iniciar sesión.' });
        } catch (error) {
            console.error('Error al verificar código:', error);
            res.status(500).json({ error: 'Error al verificar el código.' });
        }
    },

    // 3. Iniciar sesión
    login: async (req, res) => {
        try {
            const { email, password } = req.body;
            const user = await User.findByEmail(email);

            if (!user) {
                return res.status(404).json({ error: 'No tienes una cuenta registrada. Por favor crea una.' });
            }

            if (!user.is_verified) {
                return res.status(401).json({ error: 'Tu correo aún no ha sido verificado.' });
            }

            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                return res.status(400).json({ error: 'Contraseña incorrecta.' });
            }

            res.json({ 
                message: 'Inicio de sesión exitoso', 
                user: { id: user.id, name: user.name, email: user.email } 
            });
        } catch (error) {
            console.error('Error al iniciar sesión:', error);
            res.status(500).json({ error: 'Error al iniciar sesión.' });
        }
    }
};

module.exports = authController;