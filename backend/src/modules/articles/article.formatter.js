const { getImagePublicUrl } = require("../../services/storage.service");

const ARTICLE_AUTHOR_SELECT = {
  id: true,
  name: true,
  username: true,
};

const ARTICLE_DETAIL_AUTHOR_SELECT = {
  id: true,
  name: true,
  username: true,
  bio: true,
  profileImagePath: true,
};

const ARTICLE_TOPIC_SELECT = {
  id: true,
  name: true,
  slug: true,
};

const ARTICLE_COUNT_SELECT = {
  select: {
    likes: true,
    comments: true,
  },
};

function formatPublishedArticle(article) {
  const { coverImagePath, _count, ...rest } = article;
  const formatted = {
    ...rest,
    coverImageUrl: getImagePublicUrl(coverImagePath, "article"),
    likeCount: _count?.likes ?? 0,
    commentCount: _count?.comments ?? 0,
  };

  if (
    formatted.author &&
    Object.prototype.hasOwnProperty.call(formatted.author, "profileImagePath")
  ) {
    const { profileImagePath, ...authorRest } = formatted.author;
    formatted.author = {
      ...authorRest,
      profileImageUrl: getImagePublicUrl(profileImagePath, "profile"),
    };
  }

  return formatted;
}

module.exports = {
  ARTICLE_AUTHOR_SELECT,
  ARTICLE_DETAIL_AUTHOR_SELECT,
  ARTICLE_TOPIC_SELECT,
  ARTICLE_COUNT_SELECT,
  formatPublishedArticle,
};
