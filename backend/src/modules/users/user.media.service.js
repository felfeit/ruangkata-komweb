const prisma = require("../../config/prisma");
const { uploadImage, deleteImage } = require("../../services/storage.service");
const { createError } = require("../../utils/httpError.util");
const { formatProfile } = require("./user.formatter");

async function updateProfileImage(userId, file) {
  if (!file) {
    throw createError("Profile image is required");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, profileImagePath: true },
  });

  if (!user) {
    throw createError("User not found", 404);
  }

  const uploadedImage = await uploadImage(file, "profile", userId);

  let updatedUser;
  try {
    updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { profileImagePath: uploadedImage.path },
      select: {
        id: true,
        name: true,
        username: true,
        profileImagePath: true,
        updatedAt: true,
      },
    });
  } catch (error) {
    try {
      await deleteImage(uploadedImage.path, "profile", userId);
    } catch (cleanupError) {
      console.error("Failed to clean up uploaded profile image:", cleanupError);
    }
    throw error;
  }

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
    select: { id: true, profileImagePath: true },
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
      data: { profileImagePath: null },
    });
  } catch (error) {
    console.error(
      "Profile image was deleted from Storage but its database reference could not be cleared:",
      error,
    );
    throw createError("Failed to delete profile image", 500);
  }

  return { id: userId };
}

module.exports = {
  updateProfileImage,
  deleteProfileImage,
};
