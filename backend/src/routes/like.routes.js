const express = require("express");
const router = express.Router();

const authenticateToken = require("../middlewares/auth.middleware");
const { validateUuidParam } = require("../middlewares/validateUuid.middleware");
const likeController = require("../controllers/like.controller");

// Memberikan like pada artikel
router.post(
    "/articles/:articleId",
    authenticateToken,
    validateUuidParam("articleId"),
    likeController.createLike,
);

// Menghapus like dari artikel
router.delete(
    "/articles/:articleId",
    authenticateToken,
    validateUuidParam("articleId"),
    likeController.deleteLike,
);

// Mengecek status like pengguna
router.get(
    "/articles/:articleId/me",
    authenticateToken,
    validateUuidParam("articleId"),
    likeController.getLikeStatus,
);

// Melihat jumlah like artikel
router.get(
    "/articles/:articleId",
    validateUuidParam("articleId"),
    likeController.getLikeCount,
);

module.exports = router;