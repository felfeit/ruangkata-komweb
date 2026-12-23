const prisma = require("../config/prisma");
const { createError } = require("../utils/httpError.util");
const { validateProfileUpdate } = require("../modules/users/user.validation");
const {
  USER_PRIVATE_SELECT,
  USER_PUBLIC_SELECT,
  formatProfile,
} = require("../modules/users/user.formatter");
const {
  updateProfileImage,
  deleteProfileImage,
} = require("../modules/users/user.media.service");

async function getMyProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PRIVATE_SELECT,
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
      where: { username: updates.username, id: { not: userId } },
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
      select: USER_PRIVATE_SELECT,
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
    select: USER_PUBLIC_SELECT,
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
    where: { id: { in: rankedAuthors.map((author) => author.userId) } },
    select: USER_PUBLIC_SELECT,
  });
  const usersById = new Map(users.map((user) => [user.id, user]));

  return rankedAuthors
    .map((author) => usersById.get(author.userId))
    .filter(Boolean)
    .map(formatProfile);
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  getPublicProfile,
  getRecommendedAuthors,
  updateProfileImage,
  deleteProfileImage,
};
