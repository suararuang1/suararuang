import express from "express";
import cookieParser from "cookie-parser";
import db from "./config/db.js";
import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import metadataRouter from "./routes/metadata.js";
import placesRouter from "./routes/places.js";
import submissionsRouter from "./routes/submissions.js";
import claimsRouter from "./routes/claims.js";
import noiseRatingsRouter from "./routes/noise-ratings.js";
import reviewsRouter from "./routes/reviews.js";
import favoritesRouter from "./routes/favorites.js";
import reportsRouter from "./routes/reports.js";
import dashboardRouter from "./routes/dashboard.js";
import promotionsRouter from "./routes/promotions.js";
import uploadsRouter, { serveUploadRouter } from "./routes/uploads.js";
import { catatRequest } from "./middleware/catat-request.js";
import { corsMiddleware, securityHeaders } from "./middleware/security.js";
import { routeTidakDitemukan } from "./middleware/not-found.js";
import { tanganiError } from "./middleware/error-handler.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(securityHeaders);
app.use(corsMiddleware);
app.use(catatRequest);
app.use(cookieParser());
app.use(express.json({ limit: "20kb" }));
app.use("/uploads", serveUploadRouter);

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
app.use("/api", metadataRouter);
app.use("/api/places", placesRouter);
app.use("/api/place-submissions", submissionsRouter);
app.use("/api/place-claims", claimsRouter);
app.use("/api/noise-ratings", noiseRatingsRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/favorites", favoritesRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/promotions", promotionsRouter);
app.use("/api/uploads", uploadsRouter);

app.use(routeTidakDitemukan);
app.use(tanganiError);

export default app;
