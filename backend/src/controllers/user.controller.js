
const userService = require("../services/user.service");

async function getMyProfile(req, res, next) {
    try {
        const user = await userService.getMyProfile(req.user.id);

        return res.status(200).json({
            success: true,
            data: user,
        });
    } catch (error) {
        next(error);
    }
}

async function updateMyProfile(req, res, next) {
    try {
        const user = await userService.updateMyProfile(
            req.user.id,
            req.body,
        );

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: user,
        });
    } catch (error) {
        next(error);
    }
}

async function getPublicProfile(req, res, next) {
    try {
        const user = await userService.getPublicProfile(req.params.username);

        return res.status(200).json({
            success: true,
            data: user,
        });
    } catch (error) {
        next(error);
    }
}

async function getRecommendedAuthors(req, res, next) {
    try {
        const authors = await userService.getRecommendedAuthors();

        return res.status(200).json({
            success: true,
            data: authors,
        });
    } catch (error) {
        next(error);
    }
}

async function updateProfileImage(req, res, next) {
    try {
        const user = await userService.updateProfileImage(
            req.user.id,
            req.file,
        );

        return res.status(200).json({
            success: true,
            message: "Profile image updated successfully",
            data: user,
        });
    } catch (error) {
        next(error);
    }
}

async function deleteProfileImage(req, res, next) {
    try {
        const result = await userService.deleteProfileImage(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Profile image deleted successfully",
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getMyProfile,
    updateMyProfile,
    getPublicProfile,
    getRecommendedAuthors,
    updateProfileImage,
    deleteProfileImage,
};
