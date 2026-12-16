import express from "express";
import cookieParser from "cookie-parser";
import db from "./config/db.js";
import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import placesRouter from "./routes/places.js";
import { catatRequest } from "./middleware/catat-request.js";
import { routeTidakDitemukan } from "./middleware/not-found.js";
import { tanganiError } from "./middleware/error-handler.js";

const app = express();

app.disable("x-powered-by");
app.use(catatRequest);
app.use(cookieParser());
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

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/places", placesRouter);

app.use(routeTidakDitemukan);
app.use(tanganiError);

export default app;
