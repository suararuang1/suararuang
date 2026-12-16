import express from "express";
import db from "./config/db.js";
import tempatRouter from "./routes/tempat.js";
import laporanRouter from "./routes/laporan.js";
import artikelRouter from "./routes/artikel.js";
import { catatRequest } from "./middleware/catat-request.js";
import { routeTidakDitemukan } from "./middleware/not-found.js";
import { tanganiError } from "./middleware/error-handler.js";

const app = express();

app.disable("x-powered-by");
app.use(catatRequest);
app.use(express.json({ limit: "20kb" }));

app.get("/api/health", async (req, res, next) => {
  try {
    await db.query("SELECT 1");
    res.status(200).json({
      success: true,
      data: { status: "ok", database: "connected", waktu: new Date().toISOString() }
    });
  } catch (err) {
    next(err);
  }
});

app.use("/api/tempat", tempatRouter);
app.use("/api/laporan", laporanRouter);
app.use("/api/artikel", artikelRouter);

app.use(routeTidakDitemukan);
app.use(tanganiError);

export default app;
