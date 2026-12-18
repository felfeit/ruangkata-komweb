
const upload = require("../middlewares/upload.middleware");
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middlewares/auth.middleware");
const articleController = require("../controllers/article.controller");
const { requireArticleOwner } = require("../middlewares/ownership.middleware");
const {
  validateUuidParam,
  validateUuidQuery,
} = require("../middlewares/validateUuid.middleware");

// Artikel milik user (harus diletakkan sebelum /:articleId)
router.get("/my", authenticateToken, articleController.getMyArticles);

// Featured article
router.get("/featured", articleController.getFeaturedArticle);

// Trending articles
router.get("/trending", articleController.getTrendingArticles);

// Daftar artikel publik
router.get(
  "/",
  validateUuidQuery("topicId"),
  articleController.getPublishedArticles,
);

// Membuat artikel
router.post("/", authenticateToken, articleController.createArticle);

// Detail artikel publik (menerima slug atau UUID)
router.get("/:articleId", articleController.getPublishedArticle);

// Update artikel (hanya bisa dilakukan oleh pemilik artikel)
router.put(
  "/:articleId",
  authenticateToken,
  validateUuidParam("articleId"),
  requireArticleOwner,
  articleController.updateArticle,
);

// Delete artikel (hanya bisa dilakukan oleh pemilik artikel)
router.delete(
  "/:articleId",
  authenticateToken,
  validateUuidParam("articleId"),
  requireArticleOwner,
  articleController.deleteArticle,
);

// Upload or replace article cover image
router.post(
  "/:articleId/cover-image",
  authenticateToken,
  validateUuidParam("articleId"),
  requireArticleOwner,
  upload.single("image"),
  articleController.updateCoverImage,
);

// Delete article cover image
router.delete(
  "/:articleId/cover-image",
  authenticateToken,
  validateUuidParam("articleId"),
  requireArticleOwner,
  articleController.deleteCoverImage,
);

module.exports = router;
