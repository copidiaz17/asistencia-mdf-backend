// server.js — Sistema de Control de Asistencia MDF
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

import { sequelize } from "./database.js";

// Modelos
import "./models/Usuario.js";
import "./models/Obra.js";
import "./models/Empleado.js";
import "./models/Asistencia.js";
import "./models/Associations.js";

// Rutas
import authRoutes from "./routes/auth.js";
import obrasRoutes from "./routes/obras.js";
import empleadosRoutes from "./routes/empleados.js";
import asistenciaRoutes from "./routes/asistencia.js";
import usuariosRoutes from "./routes/usuarios.js";
import estadisticasRoutes from "./routes/estadisticas.js";

const app = express();
const PORT = process.env.PORT || 3003;

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5176";
const allowedOrigins = [FRONTEND_URL, "http://localhost:5173", "http://localhost:5174", "http://localhost:5176"];

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`CORS bloqueado para origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/obras", obrasRoutes);
app.use("/api/obras", empleadosRoutes);
app.use("/api/obras", asistenciaRoutes);
app.use("/api/usuarios", usuariosRoutes);
app.use("/api/estadisticas", estadisticasRoutes);

// La página (repositorio asistencia-mdf-frontend), armada en la carpeta pagina/
// al publicar: así asistencia es UN servicio de Render, con la página y el
// servidor en la misma dirección, como el Sistema de Compras (diciembre de 2026:
// la cuenta de Render tiene un tope de servicios). La página le pide a /api de
// esta misma dirección. Sin la carpeta (en desarrollo), el servidor contesta solo la API.
const PAGINA = path.join(path.dirname(fileURLToPath(import.meta.url)), "pagina");
if (fs.existsSync(path.join(PAGINA, "index.html"))) {
  // Los archivos con código en el nombre se guardan en el navegador; index.html
  // no, para que después de publicar nadie siga con la versión vieja.
  app.use(express.static(PAGINA, {
    index: false,
    maxAge: "7d",
    setHeaders: (res, archivo) => { if (archivo.endsWith("index.html")) res.setHeader("Cache-Control", "no-cache"); },
  }));
  // Cualquier dirección que no sea de la API es una pantalla de la página.
  app.get(/^\/(?!api(\/|$)).*/, (req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(PAGINA, "index.html"));
  });
  console.log("🖥  Sirve también la página de asistencia (pagina/)");
} else {
  app.get("/", (req, res) => {
    res.send("Servidor de Asistencia MDF funcionando.");
  });
}

app.use((err, req, res, next) => {
  console.error("⛔ ERROR EN EXPRESS ⛔", err);
  res.status(500).json({ message: "Error interno del servidor." });
});

if (!process.env.JWT_SECRET) {
  console.error("⛔ JWT_SECRET no está definido.");
  process.exit(1);
}

sequelize
  .sync({ alter: false })
  .then(() => {
    console.log("✅ Base de datos sincronizada");
    return sequelize.authenticate();
  })
  .then(() => {
    console.log("✅ Conexión a la base de datos OK");
    app.listen(PORT, () => {
      console.log(`✅ Servidor corriendo en puerto ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("⛔ Error de conexión DB:", err);
    process.exit(1);
  });
