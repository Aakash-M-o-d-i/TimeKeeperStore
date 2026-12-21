import express from "express";
import { createAuth } from "./auth.mjs";
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  next();
});
app.use("/api/auth", createAuth());
app.use(express.static("dist", { dotfiles: "deny" }));
const port = Number(process.env.PORT || 3000);
app.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log("Time Keeper Store listening on port", port),
);
