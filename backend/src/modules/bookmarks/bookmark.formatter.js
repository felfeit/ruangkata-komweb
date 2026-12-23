const { getImagePublicUrl } = require("../../services/storage.service");

function formatBookmark(bookmark) {
  if (!bookmark.article) return bookmark;
  const { coverImagePath, _count, ...article } = bookmark.article;

  return {
    ...bookmark,
    article: {
      ...article,
      coverImageUrl: getImagePublicUrl(coverImagePath, "article"),
      likeCount: _count?.likes ?? 0,
      commentCount: _count?.comments ?? 0,
    },
  };
}

module.exports = {
  formatBookmark,
};
