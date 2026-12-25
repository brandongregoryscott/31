import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const config = defineConfig({
    plugins: [react()],
    server: {
        port: 3635,
        strictPort: true,
    },
});

export { config as default };
