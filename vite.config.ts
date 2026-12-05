import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const usuariosTarget =
    env.VITE_USUARIOS_URL || "https://usuarios-production-2a507198.up.railway.app";
  const turnosTarget =
    env.VITE_TURNOS_URL || "https://turnos-production-d0bec532.up.railway.app";
  const notificacionesTarget =
    env.VITE_NOTIFICACIONES_URL || "https://notificaciones-production-974bc001.up.railway.app";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "^/api/v1/(auth|users)": {
          target: usuariosTarget,
          changeOrigin: true,
        },
        "^/api/v1/(establishments|services|tickets)": {
          target: turnosTarget,
          changeOrigin: true,
        },
        "^/api/v1/notifications": {
          target: notificacionesTarget,
          changeOrigin: true,
        },
      },
    },
  };
});