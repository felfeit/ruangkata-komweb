const express = require("express");
const cors = require("cors");
const multer = require("multer");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/auth.routes");
const articleRoutes = require("./routes/article.routes");
const commentRoutes = require("./routes/comment.routes");
const likeRoutes = require("./routes/like.routes");
const bookmarkRoutes = require("./routes/bookmark.routes");
const userRoutes = require("./routes/user.routes");
const searchRoutes = require("./routes/search.routes");
const topicsRoutes = require("./routes/topics.routes");

const app = express();

app.disable("x-powered-by");

if (process.env.NODE_ENV === "production") {
  // Trust Render's single reverse proxy hop so req.ip reflects the real client IP.
  app.set("trust proxy", 1);
}

// Configure CORS for frontend origin with credentials
const allowedOrigin = process.env.CLIENT_URL;

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigin && origin === allowedOrigin) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
  }),
);

// Lightweight health check endpoint (no auth, no DB query, no secrets)
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: "ok",
    },
  });
});

// Parse HTTP cookies
app.use(cookieParser());

app.use("/api/v1/auth", authRoutes);

// Parse JSON request body for non-auth routes.
app.use(express.json());

app.use("/api/v1/articles", articleRoutes);
app.use("/api/v1/comments", commentRoutes);
app.use("/api/v1/likes", likeRoutes);
app.use("/api/v1/bookmarks", bookmarkRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/search", searchRoutes);
app.use("/api/v1/topics", topicsRoutes);

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  console.error(err);

  // Menangani JSON request yang formatnya tidak valid
  if (
    err instanceof SyntaxError &&
    (err.status === 400 || err.statusCode === 400) &&
    Object.prototype.hasOwnProperty.call(err, "body")
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });
  }

  const statusCode = err.statusCode || 500;

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      message:
        err.code === "LIMIT_FILE_SIZE"
          ? "Image file must not exceed 10 MB"
          : err.message,
    });
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "Internal server error" : err.message,
  });
});

module.exports = app;
