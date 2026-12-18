
const prisma = require("../config/prisma");

const {
    uploadImage,
    deleteImage,
    getImagePublicUrl,
} = require("./storage.service");

const MAX_BIO_LENGTH = 500;

function createError(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function formatProfile(user) {
    const { profileImagePath, ...profile } = user;

    return {
        ...profile,
        profileImageUrl: getImagePublicUrl(profileImagePath, "profile"),
    };
}

function validateProfileUpdate(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw createError("Invalid request body");
    }

    const allowedFields = ["name", "username", "bio"];
    const providedFields = Object.keys(data);

    if (!providedFields.length) {
        throw createError("At least one profile field is required");
    }

    if (providedFields.some((field) => !allowedFields.includes(field))) {
        throw createError("Only name, username, and bio can be updated");
    }

    const updates = {};

    if (Object.hasOwn(data, "name")) {
        if (typeof data.name !== "string") {
            throw createError("Name must be a string");
        }

        updates.name = data.name.trim();

        if (updates.name.length < 2 || updates.name.length > 100) {
            throw createError("Name must be between 2 and 100 characters");
        }
    }

    if (Object.hasOwn(data, "username")) {
        if (typeof data.username !== "string") {
            throw createError("Username must be a string");
        }

        updates.username = data.username.trim().toLowerCase();

        if (
            updates.username.length < 3 ||
            updates.username.length > 30 ||
            !/^[a-z0-9_]+$/.test(updates.username)
        ) {
            throw createError(
                "Username must be 3-30 characters and contain only lowercase letters, numbers, and underscores",
            );
        }

        if (updates.username === "me") {
            throw createError("Username me is reserved");
        }
    }

    if (Object.hasOwn(data, "bio")) {
        if (data.bio !== null && typeof data.bio !== "string") {
            throw createError("Bio must be a string or null");
        }

        updates.bio =
            typeof data.bio === "string" ? data.bio.trim() || null : null;

        if (updates.bio && updates.bio.length > MAX_BIO_LENGTH) {
            throw createError(
                `Bio must not exceed ${MAX_BIO_LENGTH} characters`,
            );
        }
    }

    return updates;
}

async function getMyProfile(userId) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            name: true,
            username: true,
            email: true,
            bio: true,
            profileImagePath: true,
            createdAt: true,
            updatedAt: true,
        },
    });

    if (!user) {
        throw createError("User not found", 404);
    }

    return formatProfile(user);
}

async function updateMyProfile(userId, data) {
    const updates = validateProfileUpdate(data);

    if (updates.username) {
        const existingUser = await prisma.user.findFirst({
            where: {
                username: updates.username,
                id: { not: userId },
            },
            select: { id: true },
        });

        if (existingUser) {
            throw createError("Username is already registered", 409);
        }
    }

    try {
        const user = await prisma.user.update({
            where: { id: userId },
            data: updates,
            select: {
                id: true,
                name: true,
                username: true,
                email: true,
                bio: true,
                profileImagePath: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        return formatProfile(user);
    } catch (error) {
        if (error.code === "P2002") {
            throw createError("Username is already registered", 409);
        }

        throw error;
    }
}

async function getPublicProfile(username) {
    const normalizedUsername =
        typeof username === "string" ? username.trim().toLowerCase() : "";
    const user = await prisma.user.findUnique({
        where: { username: normalizedUsername },
        select: {
            id: true,
            name: true,
            username: true,
            bio: true,
            profileImagePath: true,
            createdAt: true,
        },
    });

    if (!user) {
        throw createError("User not found", 404);
    }

    return formatProfile(user);
}

async function getRecommendedAuthors() {
    const rankedAuthors = await prisma.article.groupBy({
        by: ["userId"],
        where: { status: "PUBLISHED" },
        _count: { id: true },
        _max: { publishedAt: true },
        orderBy: [
            { _count: { id: "desc" } },
            { _max: { publishedAt: "desc" } },
            { userId: "asc" },
        ],
        take: 5,
    });

    if (!rankedAuthors.length) {
        return [];
    }

    const users = await prisma.user.findMany({
        where: {
            id: { in: rankedAuthors.map((author) => author.userId) },
        },
        select: {
            id: true,
            name: true,
            username: true,
            bio: true,
            profileImagePath: true,
            createdAt: true,
        },
    });
    const usersById = new Map(users.map((user) => [user.id, user]));

    return rankedAuthors
        .map((author) => usersById.get(author.userId))
        .filter(Boolean)
        .map(formatProfile);
}

async function updateProfileImage(userId, file) {
    if (!file) {
        throw createError("Profile image is required");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            profileImagePath: true,
        },
    });

    if (!user) {
        throw createError("User not found", 404);
    }

    // Upload gambar baru terlebih dahulu.
    const uploadedImage = await uploadImage(file, "profile", userId);

    let updatedUser;

    try {
        updatedUser = await prisma.user.update({
            where: { id: userId },
            data: {
                profileImagePath: uploadedImage.path,
            },
            select: {
                id: true,
                name: true,
                username: true,
                profileImagePath: true,
                updatedAt: true,
            },
        });
    } catch (error) {
        // Hapus gambar baru jika update database gagal.
        try {
            await deleteImage(uploadedImage.path, "profile", userId);
        } catch (cleanupError) {
            console.error("Failed to clean up uploaded profile image:", cleanupError);
        }

        throw error;
    }

    // Hapus gambar lama setelah database berhasil diperbarui.
    if (user.profileImagePath) {
        try {
            await deleteImage(user.profileImagePath, "profile", userId);
        } catch (error) {
            console.error("Failed to delete old profile image:", error);
        }
    }

    return {
        ...formatProfile(updatedUser),
        imageSize: uploadedImage.size,
    };
}

async function deleteProfileImage(userId) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            profileImagePath: true,
        },
    });

    if (!user) {
        throw createError("User not found", 404);
    }

    if (!user.profileImagePath) {
        throw createError("Profile image not found", 404);
    }

    try {
        await deleteImage(user.profileImagePath, "profile", userId);
    } catch (error) {
        console.error("Failed to delete profile image from storage:", error);
        throw createError("Failed to delete profile image", 500);
    }

    try {
        await prisma.user.update({
            where: { id: userId },
            data: {
                profileImagePath: null,
            },
        });
    } catch (error) {
        console.error(
            "Profile image was deleted from Storage but its database reference could not be cleared:",
            error,
        );
        throw createError("Failed to delete profile image", 500);
    }

    return {
        id: userId,
    };
}

module.exports = {
    getMyProfile,
    updateMyProfile,
    getPublicProfile,
    getRecommendedAuthors,
    updateProfileImage,
    deleteProfileImage,
};
