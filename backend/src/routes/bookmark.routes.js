
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middlewares/auth.middleware");
const { validateUuidParam } = require("../middlewares/validateUuid.middleware");
const bookmarkController = require("../controllers/bookmark.controller");

// Mengambil daftar bookmark pengguna
router.get(
    "/my",
    authenticateToken,
    bookmarkController.getMyBookmarks,
);

// Menyimpan artikel ke bookmark
router.post(
    "/articles/:articleId",
    authenticateToken,
    validateUuidParam("articleId"),
    bookmarkController.createBookmark,
);

// Menghapus bookmark artikel
router.delete(
    "/articles/:articleId",
    authenticateToken,
    validateUuidParam("articleId"),
    bookmarkController.deleteBookmark,
);

// Memeriksa status bookmark pengguna
router.get(
    "/articles/:articleId",
    authenticateToken,
    validateUuidParam("articleId"),
    bookmarkController.checkBookmarkStatus,
);

module.exports = router;
