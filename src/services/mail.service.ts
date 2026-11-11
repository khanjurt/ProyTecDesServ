import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { getLogger, maskEmail } from "../config/logger.js";

export interface MailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface UserEmailSnapshot {
  email: string;
  username: string;
}

/**
 * Obtiene la URL base de la aplicación desde las variables de entorno.
 * Permite compatibilidad con APP_URL o FRONTEND_URL.
 */
export function getAppUrl(): string {
  const url = process.env.APP_URL || process.env.FRONTEND_URL;
  if (url) return url.replace(/\/+$/, "");
  const port = process.env.PORT || 3000;
  return `http://localhost:${port}`;
}

/**
 * Obtiene el remitente configurado en variables de entorno o un valor por defecto seguro.
 */
export function getEmailFrom(): string {
  return process.env.EMAIL_FROM || '"VideoHub" <no-reply@videohub.com>';
}

let transporterInstance: Transporter | null = null;
let isEthereal = false;
let isDisabled = false; // sin SMTP ni Ethereal: los correos no salen

/**
 * Inicializa o recupera el transporte de Nodemailer.
 * Si están definidas las variables SMTP (SMTP_HOST, SMTP_USER, etc.), se conecta al servidor configurado.
 * Si no están configuradas, crea automáticamente una cuenta de prueba en Ethereal para desarrollo local.
 */
async function getTransporter(): Promise<Transporter> {
  if (transporterInstance) {
    return transporterInstance;
  }

  const log = getLogger("mail");
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (host && user && pass) {
    transporterInstance = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
    isEthereal = false;
    log.info({ host, port, secure }, "Transporte SMTP configurado");
    return transporterInstance;
  }

  // Fallback para pruebas locales sin credenciales SMTP configuradas: Ethereal Email
  try {
    const testAccount = await nodemailer.createTestAccount();
    transporterInstance = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    isEthereal = true;
    log.info(
      `SMTP sin configurar: se usa una bandeja de prueba de Ethereal, cuenta temporal: ${testAccount.user}`
    );
  } catch (err) {
    // Si no hay acceso a internet para Ethereal, creamos un transporte jsonTransport/stream para no bloquear
    transporterInstance = nodemailer.createTransport({
      jsonTransport: true,
    });
    isDisabled = true;
    log.warn(
      { err },
      "SMTP sin configurar y Ethereal no disponible: los correos se manejaran internamente"
    );
  }

  return transporterInstance;
}

/**
 * Envía un correo electrónico asegurando que cualquier fallo no rompa la petición HTTP.
 * Registra advertencia si el envío falla.
 */
export async function sendMail(options: MailOptions): Promise<boolean> {
  const log = getLogger("mail");
  const context = { to: maskEmail(options.to), subject: options.subject };
  
  try {
    const transporter = await getTransporter();
    if (isDisabled) {
      log.warn(context, "Correo no enviado: no hay servidor de correo disponible");
      return false;
    }
    const info = await transporter.sendMail({
      from: getEmailFrom(),
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    log.info({ ...context, messageId: info.messageId }, "Correo enviado");

    if (isEthereal) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        log.debug({ ...context, previewUrl }, "Vista previa del correo en Ethereal");
      }
    }

    return true;
  } catch (err) {
    log.warn({ ...context, err }, "No se pudo enviar el correo");
    return false;
  }
}

/* ==========================================================================
   PLANTILLAS Y CORREOS DEL SISTEMA (Centralizados en este módulo)
   ========================================================================== */

/**
 * Todo dato que venga de usuarios (username, título del video, comentario) o que se use en un href pasa por aqui
 * sin esto un username como <a href="...">Inicia sesión</a> se mostraria como un enlace real en el correo.
 */
export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Escapa un texto de varias lineas y conserva los saltos de linea, por ejemplo, el contenido de un comentario
function escapeMultiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

// bodyContent debe armarse con valores ya escapados con escapeHtml()
function baseHtmlTemplate(title: string, bodyContent: string): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f8; color: #1f2937; margin: 0; padding: 24px; }
    .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e5e7eb; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.04); }
    .header { background: #111827; padding: 20px 24px; color: #ffffff; }
    .header h1 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.5px; }
    .header span { color: #f97316; }
    .content { padding: 28px 24px; line-height: 1.6; font-size: 15px; }
    .btn { display: inline-block; background-color: #f97316; color: #ffffff !important; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; margin: 20px 0; font-size: 15px; }
    .footer { padding: 16px 24px; background: #f9fafb; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280; text-align: center; }
    .link-alt { word-break: break-all; color: #4b5563; font-size: 13px; background: #f3f4f6; padding: 8px 12px; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Video<span>Hub</span></h1>
    </div>
    <div class="content">
      ${bodyContent}
    </div>
    <div class="footer">
      <p>Este es un correo automático enviado por VideoHub (ITESO). Por favor no respondas a este mensaje.</p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * 1. Correo de Verificación de Cuenta
 * Disparador: Registro de usuario nuevo con contraseña (POST /api/auth/register) o reenvío.
 * Destinatario: Usuario registrado.
 */
export async function sendVerificationEmail(
  user: UserEmailSnapshot,
  rawToken: string
): Promise<boolean> {
  const appUrl = getAppUrl();
  const verifyUrl = `${appUrl}/api/auth/verify-email?token=${rawToken}`;
  const subject = "[VideoHub] Verifica tu cuenta de correo electrónico";
  const safeUsername = escapeHtml(user.username);
  const safeUrl = escapeHtml(verifyUrl);
  
  const text = `Hola ${user.username},

Gracias por registrarte en VideoHub. Para verificar tu cuenta de correo electrónico y poder publicar videos, por favor abre el siguiente enlace en tu navegador:

${verifyUrl}

Este enlace es de un solo uso y expirará en 24 horas.

Si tú no creaste esta cuenta, puedes ignorar este correo.

El equipo de VideoHub`;

  const html = baseHtmlTemplate(
    "Verifica tu correo en VideoHub",
    `<h2>¡Bienvenido a VideoHub, ${safeUsername}!</h2>
    <p>Gracias por unirte a nuestra comunidad. Para completar tu registro y poder subir tus propios videos, necesitamos verificar tu dirección de correo electrónico.</p>
    <p style="text-align: center;">
      <a href="${safeUrl}" class="btn">Verificar mi correo</a>
    </p>
    <p>O si prefieres, copia y pega el siguiente enlace directo en tu navegador:</p>
    <p class="link-alt">${safeUrl}</p>
    <p><small style="color: #6b7280;">Este enlace expirará en 24 horas y solo puede usarse una vez.</small></p>`
  );

  return sendMail({
    to: user.email,
    subject,
    text,
    html,
  });
}

/**
 * 2. Correo de Restablecimiento de Contraseña
 * Disparador: Solicitud de olvido de contraseña (POST /api/auth/forgot-password).
 * Destinatario: Usuario solicitante.
 */
export async function sendPasswordResetEmail(
  user: UserEmailSnapshot,
  rawToken: string
): Promise<boolean> {
  const appUrl = getAppUrl();
  const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;
  const subject = "[VideoHub] Restablece tu contraseña";
  const safeUsername = escapeHtml(user.username);
  const safeUrl = escapeHtml(resetUrl);

  const text = `Hola ${user.username},

Recibimos una solicitud para restablecer la contraseña de tu cuenta en VideoHub.

Para ingresar una nueva contraseña, abre el siguiente enlace:
${resetUrl}

Este enlace expirará en 1 hora y solo se puede utilizar una única vez.

Si tú no solicitaste este cambio, puedes ignorar este mensaje con seguridad: tu contraseña actual seguirá funcionando.

El equipo de VideoHub`;

  const html = baseHtmlTemplate(
    "Restablecer contraseña en VideoHub",
    `<h2>Hola, ${safeUsername}</h2>
    <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en <strong>VideoHub</strong>.</p>
    <p style="text-align: center;">
      <a href="${safeUrl}" class="btn">Restablecer mi contraseña</a>
    </p>
    <p>O ingresa directamente mediante el siguiente enlace:</p>
    <p class="link-alt">${safeUrl}</p>
    <p><small style="color: #ef4444;">Este enlace expira en 1 hora y solo es válido para un solo uso.</small></p>
    <p><small style="color: #6b7280;">Si no solicitaste este cambio, puedes ignorar este mensaje. Tu cuenta permanece segura.</small></p>`
  );

  return sendMail({
    to: user.email,
    subject,
    text,
    html,
  });
}

/**
 * 3. Correo de Notificación de Dominio Propio de VideoHub
 * Disparador: Publicación de un nuevo comentario en un video (POST /api/comments).
 * Destinatario: El autor/dueño del video comentado.
 */
export async function sendCommentNotificationEmail(
  recipient: UserEmailSnapshot,
  commentAuthorUsername: string,
  videoTitle: string,
  commentContent: string,
  videoId: string
): Promise<boolean> {
  const appUrl = getAppUrl();
  const videoUrl = `${appUrl}/videos/${videoId}`;
  const subject = `[VideoHub] Nuevo comentario en tu video: "${videoTitle}"`;
  const safeUrl = escapeHtml(videoUrl);
  
  const text = `Hola ${recipient.username},

El usuario @${commentAuthorUsername} ha dejado un comentario en tu video "${videoTitle}":

"${commentContent}"

Puedes ver el comentario y responder visitando el enlace del video:
${videoUrl}

¡Gracias por compartir tu contenido en VideoHub!

El equipo de VideoHub`;

  const html = baseHtmlTemplate(
    "Nuevo comentario en VideoHub",
    `<h2>¡Hola, ${escapeHtml(recipient.username)}!</h2>
    <p>El usuario <strong>@${escapeHtml(commentAuthorUsername)}</strong> acaba de comentar en tu video <em>"${escapeHtml(videoTitle)}"</em>:</p>
    <blockquote style="margin: 16px 0; padding: 12px 16px; background: #f9fafb; border-left: 4px solid #f97316; font-style: italic; color: #374151;">
      &ldquo;${escapeMultiline(commentContent)}&rdquo;
    </blockquote>
    <p style="text-align: center;">
      <a href="${safeUrl}" class="btn">Ver video y comentarios</a>
    </p>
    <p class="link-alt">${safeUrl}</p>`
  );

  return sendMail({
    to: recipient.email,
    subject,
    text,
    html,
  });
}
