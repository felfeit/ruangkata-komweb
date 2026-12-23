const { getImagePublicUrl } = require("../../services/storage.service");

const USER_PRIVATE_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  bio: true,
  profileImagePath: true,
  createdAt: true,
  updatedAt: true,
};

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  username: true,
  bio: true,
  profileImagePath: true,
  createdAt: true,
};

function formatProfile(user) {
  const { profileImagePath, ...profile } = user;

  return {
    ...profile,
    profileImageUrl: getImagePublicUrl(profileImagePath, "profile"),
  };
}

module.exports = {
  USER_PRIVATE_SELECT,
  USER_PUBLIC_SELECT,
  formatProfile,
};
