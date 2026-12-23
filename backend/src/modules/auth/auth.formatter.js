const { getImagePublicUrl } = require("../../services/storage.service");

function formatUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    bio: user.bio,
    profileImageUrl: getImagePublicUrl(user.profileImagePath, "profile"),
    createdAt: user.createdAt,
  };
}

module.exports = {
  formatUser,
};
