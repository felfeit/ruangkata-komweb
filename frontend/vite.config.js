import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Di dev, /api diteruskan ke Express sehingga cookie refresh token tetap satu origin
// (sama seperti deployment Render: frontend dan API dari satu domain).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://localhost:5000" } },
});
