/* Express app: security middleware, API routes, and the static front end. */
const path = require("path");
const fs = require("fs");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const { makeAuth } = require("./auth");
const { HttpError } = require("./lib");

const ROOT = path.join(__dirname, "..");

function createApp(db, config = {}) {
  const app = express();
  const auth = makeAuth(db, config.jwtSecret);
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "script-src": ["'self'", "'unsafe-inline'"],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
        "font-src": ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com", "data:"],
        "img-src": ["'self'", "data:"],
        "connect-src": ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  app.use(compression());

  // CORS: allow the GitHub Pages site (and any extra origins) to call the API
  const origins = (config.corsOrigins || "").split(",").map((s) => s.trim()).filter(Boolean);
  app.use("/api", cors({
    origin: (origin, cb) => cb(null, !origin || origins.includes("*") || origins.includes(origin)),
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  }));
  app.use("/api", express.json({ limit: "100kb" }));
  app.use("/api", rateLimit({ windowMs: 60 * 1000, limit: config.rateLimit || 300, standardHeaders: true, legacyHeaders: false }));
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.authRateLimit || 30, standardHeaders: true, legacyHeaders: false, message: { error: "Too many attempts. Please wait a few minutes and try again." } });

  app.use("/api", auth.optional);
  app.use("/api/admin", require("./routes/admin")(db, auth));
  app.use("/api", require("./routes/api")(db, auth, { authLimiter }));
  app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));

  // Front end: the server tells the page to use this same server as its API
  app.get("/assets/js/config.js", (req, res) => {
    res.type("application/javascript").set("Cache-Control", "no-store").send('window.WB_CONFIG = { apiBase: "/api" };\n');
  });
  app.use("/assets", express.static(path.join(ROOT, "assets"), { maxAge: "1h" }));
  const pages = new Set(fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")));
  app.get("/", (req, res) => res.sendFile(path.join(ROOT, "index.html")));
  app.get("/:page", (req, res, next) => {
    let p = req.params.page;
    if (!p.endsWith(".html")) p += ".html";
    if (pages.has(p)) return res.sendFile(path.join(ROOT, p));
    next();
  });
  app.use((req, res) => res.status(404).sendFile(path.join(ROOT, "404.html")));

  // Errors → JSON { error, field }
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body." });
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? "Something went wrong on our side. Please try again." : err.message, field: err.field });
  });
  return app;
}

module.exports = { createApp };
