const { randomUUID } = require("crypto");

const {
  supabase,
  articleImageBucket,
  profileImageBucket,
} = require("../config/supabase");

const { processImage } = require("../utils/image.util");

async function uploadImage(file, type, ownerId) {
  if (!file || !file.buffer) {
    const error = new Error("Image file is required");
    error.statusCode = 400;
    throw error;
  }

  if (!["profile", "article"].includes(type)) {
    throw new Error("Invalid image type");
  }

  if (!ownerId) {
    throw new Error("Image owner ID is required");
  }

  const processedImage = await processImage(file.buffer, type);

  const bucket = type === "profile" ? profileImageBucket : articleImageBucket;

  const folder =
    type === "profile" ? `users/${ownerId}` : `articles/${ownerId}`;

  const filePath = `${folder}/${randomUUID()}.webp`;

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(filePath, processedImage.buffer, {
      contentType: processedImage.mimetype,
      upsert: false,
    });

  if (error) {
    throw new Error(`Image upload failed: ${error.message}`);
  }

  const publicUrl = getImagePublicUrl(data.path, type);

  return {
    path: data.path,
    url: publicUrl,
    size: processedImage.size,
    mimetype: processedImage.mimetype,
  };
}

function getImagePublicUrl(filePath, type) {
  if (!filePath) {
    return null;
  }

  if (!["profile", "article"].includes(type)) {
    throw new Error("Invalid image type");
  }

  const bucket = type === "profile" ? profileImageBucket : articleImageBucket;
  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

  return data.publicUrl;
}

const UUID_WEBP_FILENAME_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i;

function isValidImagePath(filePath, type, ownerId) {
  if (
    typeof filePath !== "string" ||
    typeof ownerId !== "string" ||
    !ownerId ||
    filePath.includes("..") ||
    filePath.includes("\\")
  ) {
    return false;
  }

  const expectedPrefix = type === "profile" ? "users" : "articles";
  const segments = filePath.split("/");

  if (segments.length !== 3) {
    return false;
  }

  const [folder, pathOwnerId, filename] = segments;

  return (
    folder === expectedPrefix &&
    pathOwnerId === ownerId &&
    UUID_WEBP_FILENAME_REGEX.test(filename)
  );
}

async function deleteImage(filePath, type, ownerId) {
  if (typeof filePath !== "string" || !filePath) {
    throw new Error("Image path is required");
  }

  if (!["profile", "article"].includes(type)) {
    throw new Error("Invalid image type");
  }

  if (!ownerId) {
    throw new Error("Image owner ID is required");
  }

  const bucket = type === "profile" ? profileImageBucket : articleImageBucket;

  if (!isValidImagePath(filePath, type, ownerId)) {
    console.error("Image path validation failed:", {
      filePath,
      expectedPrefix:
        type === "profile" ? `users/${ownerId}/` : `articles/${ownerId}/`,
      type,
      ownerId,
    });

    throw new Error("You are not allowed to delete this image");
  }

  const { error } = await supabase.storage.from(bucket).remove([filePath]);

  if (error) {
    throw new Error(`Image deletion failed: ${error.message}`);
  }

  return {
    message: "Image deleted successfully",
  };
}

module.exports = {
  uploadImage,
  deleteImage,
  getImagePublicUrl,
};
