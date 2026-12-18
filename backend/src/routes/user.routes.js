
const express = require("express");
const router = express.Router();

const userController = require("../controllers/user.controller");
const articleController = require("../controllers/article.controller");
const authenticateToken = require("../middlewares/auth.middleware");
const upload = require("../middlewares/upload.middleware");

router.get("/me", authenticateToken, userController.getMyProfile);
router.patch("/me", authenticateToken, userController.updateMyProfile);

router.get("/recommended", userController.getRecommendedAuthors);

// Upload or replace profile image
router.post(
    "/me/profile-image",
    authenticateToken,
    upload.single("image"),
    userController.updateProfileImage,
);

// Delete profile image
router.delete(
    "/me/profile-image",
    authenticateToken,
    userController.deleteProfileImage,
);

router.get(
    "/:username/articles",
    articleController.getPublishedArticlesByUsername,
);
router.get("/:username", userController.getPublicProfile);

module.exports = router;
