const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");
const { createError } = require("../utils/httpError.util");
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  hashToken,
  getTokenExpiration,
} = require("../utils/token.util");
const {
  validateRegisterInput,
  validateLoginInput,
} = require("../modules/auth/auth.validation");
const { formatUser } = require("../modules/auth/auth.formatter");

async function issueTokens(tx, user) {
  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);
  const decoded = verifyRefreshToken(refreshToken);

  await tx.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: getTokenExpiration(decoded),
    },
  });

  return { accessToken, refreshToken };
}

async function register(data) {
  const { name, username, email, password } = validateRegisterInput(data);

  const existingUser = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { id: true },
  });

  if (existingUser) {
    throw createError("Email or username is already registered", 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, username, email, passwordHash },
      });
      const tokens = await issueTokens(tx, user);
      return { user: formatUser(user), ...tokens };
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw createError("Email or username is already registered", 409);
    }
    throw error;
  }
}

async function login(identifier, password) {
  const validated = validateLoginInput(identifier, password);
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: validated.identifier },
        { username: validated.identifier },
      ],
    },
  });

  if (!user) {
    throw createError("Invalid credentials", 401);
  }

  const passwordValid = await bcrypt.compare(
    validated.password,
    user.passwordHash,
  );
  if (!passwordValid) {
    throw createError("Invalid credentials", 401);
  }

  const tokens = await prisma.$transaction((tx) => issueTokens(tx, user));
  return { user: formatUser(user), ...tokens };
}

async function refresh(refreshToken) {
  if (!refreshToken) {
    throw createError("Refresh token is required", 401);
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (error) {
    throw createError("Invalid or expired refresh token", 401);
  }

  const tokenHash = hashToken(refreshToken);

  const result = await prisma.$transaction(async (tx) => {
    const storedToken = await tx.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!storedToken) {
      return { error: "Refresh token not recognized" };
    }

    if (storedToken.revokedAt) {
      await tx.refreshToken.updateMany({
        where: { userId: storedToken.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { error: "Refresh token reuse detected" };
    }

    if (
      storedToken.expiresAt <= new Date() ||
      decoded.sub !== storedToken.userId
    ) {
      return { error: "Refresh token is invalid or expired" };
    }

    const revoked = await tx.refreshToken.updateMany({
      where: { id: storedToken.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (revoked.count !== 1) {
      return { error: "Refresh token has already been used" };
    }

    const tokens = await issueTokens(tx, storedToken.user);
    return { user: formatUser(storedToken.user), ...tokens };
  });

  if (result.error) {
    throw createError(result.error, 401);
  }

  return result;
}

async function logout(refreshToken) {
  if (!refreshToken) {
    return { message: "Logged out successfully" };
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken, { ignoreExpiration: true });
  } catch (error) {
    return { message: "Logged out successfully" };
  }

  await prisma.refreshToken.updateMany({
    where: {
      tokenHash: hashToken(refreshToken),
      userId: decoded.sub,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });

  return { message: "Logged out successfully" };
}

module.exports = {
  register,
  login,
  refresh,
  logout,
};
