import { defineConfig } from "vite";
export default defineConfig({
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.data/**",
        "**/*.sqlite*",
        "**/*.keystore",
      ],
    },
  },
  plugins: [
    {
      name: "store-accounts",
      async configureServer(server) {
        const { createAuth } = await import("./server/auth.mjs");
        server.middlewares.use("/api/auth", createAuth());
      },
    },
  ],
});
