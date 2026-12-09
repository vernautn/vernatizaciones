# Mails de las cuentas (Supabase)

Supabase manda los mails de las cuentas por el SMTP propio (Resend, desde `no-responder@vernatizaciones.com`). Los textos se pegan a mano en el panel de cada proyecto: **Authentication → Emails → Templates**. Si se cambian acá, volver a pegarlos en producción (`hkwckchrzfuaepdvtnsn`).

No cambiar `{{ .ConfirmationURL }}`: es el link que arma Supabase (lleva a `/auth/confirmar`).

## Confirm signup

Asunto:

```
Confirmá tu cuenta de vernatizaciones
```

Cuerpo:

```html
<div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2a27; line-height: 1.5;">
  <h2 style="color: #0e6e58; margin-bottom: 8px;">¡Hola!</h2>
  <p>Gracias por crear tu cuenta en vernatizaciones. Para empezar, confirmá tu mail con este botón:</p>
  <p style="margin: 24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background: #0e6e58; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">Confirmar mi cuenta</a>
  </p>
  <p style="font-size: 14px; color: #5b6763;">Si no creaste una cuenta, ignorá este mail.</p>
</div>
```

## Reset password

Asunto:

```
Elegí una contraseña nueva
```

Cuerpo:

```html
<div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2a27; line-height: 1.5;">
  <h2 style="color: #0e6e58; margin-bottom: 8px;">¿Olvidaste tu contraseña?</h2>
  <p>Tocá el botón para elegir una nueva. Abrilo en el mismo navegador donde lo pediste.</p>
  <p style="margin: 24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background: #0e6e58; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">Elegir contraseña nueva</a>
  </p>
  <p style="font-size: 14px; color: #5b6763;">Si no lo pediste vos, ignorá este mail: tu contraseña sigue igual.</p>
</div>
```

## Change email address

Asunto:

```
Confirmá tu mail nuevo
```

Cuerpo:

```html
<div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2a27; line-height: 1.5;">
  <h2 style="color: #0e6e58; margin-bottom: 8px;">Confirmá tu mail nuevo</h2>
  <p>Pediste cambiar el mail de tu cuenta de vernatizaciones de {{ .Email }} a {{ .NewEmail }}. Para confirmarlo, tocá el botón:</p>
  <p style="margin: 24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background: #0e6e58; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">Confirmar el cambio</a>
  </p>
  <p style="font-size: 14px; color: #5b6763;">Si no lo pediste vos, ignorá este mail.</p>
</div>
```
