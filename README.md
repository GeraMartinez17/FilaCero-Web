# FilaCero Web

Panel administrativo de FilaCero para los roles `admin` y `employee`. Los clientes usan la aplicación móvil y no pueden iniciar sesión en esta web.

## Requisitos

- Node.js 22 o posterior
- npm
- API FilaCero disponible en desarrollo

## Desarrollo

```bash
npm ci
npm run dev
```

La aplicación consume `/api/v1`. Vite reenvía esas peticiones al backend para conservar el mismo origen y permitir el uso de cookies `SameSite=Strict`.

Configura `.env` con el destino local de la API si no está escuchando en el valor predeterminado:

```dotenv
VITE_API_URL=
VITE_DEV_PROXY_TARGET=http://localhost:8000
```

`VITE_API_URL` puede apuntar a un prefijo de API accesible desde el navegador; déjalo vacío para usar `/api/v1`. No guardes secretos en variables `VITE_*`.

## Despliegue estático

Para desplegar en Railway con Nixpacks, configura `VITE_API_URL` durante el build con la URL HTTPS completa de la API, incluido una sola vez el prefijo `/api/v1` (por ejemplo, `https://api.example.com/api/v1`). Las rutas del cliente se agregan a ese prefijo. `withCredentials` está habilitado para la sesión web basada en cookies; el gateway de API debe permitir el origen HTTPS del sitio con credenciales.

Nixpacks sirve `dist/` con `serve -s`, que devuelve `index.html` para las rutas de la SPA. `public/_redirects` proporciona la misma regla en plataformas estáticas compatibles.

## Comprobaciones

```bash
npm run lint
npm run typecheck
npm run build
```

La especificación del backend está en [`docs/`](./docs/).

## Módulos web

- `/employees`: cuentas de empleados, estados de acceso y restablecimiento de contraseña.
- `/establishments`: establecimientos, servicios y asignaciones de personal.
- `/queue`: operación de la fila con actualización cada cinco segundos y control de recepción.
- `/history`: historial de turnos con filtros y paginación.
- `/dashboard`: métricas y gráficas por día y servicio (solo administrador).
- `/profile`: datos personales y contraseña.

La interfaz restringe administración y estadísticas al rol `admin`; `admin` y `employee` pueden operar la fila, consultar historial y editar su perfil. La API sigue siendo responsable de validar rol y pertenencia en cada endpoint.
