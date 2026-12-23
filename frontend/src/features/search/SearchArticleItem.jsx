import { useState } from "react";
import { Icon } from "../../components/ui";

export default function SearchArticleItem({ article, onSelect }) {
  const [failedCover, setFailedCover] = useState(false);
  const coverUrl =
    typeof article.coverImageUrl === "string"
      ? article.coverImageUrl.trim()
      : "";
  const authorName = article.author?.name || article.author?.username;
  const topicName = article.topic?.name;

  return (
    <button
      type="button"
      className="sbrow"
      onClick={() => onSelect(`/artikel/${article.slug}`)}
    >
      {coverUrl && !failedCover ? (
        <img
          className="sbthumb"
          src={coverUrl}
          alt=""
          onError={() => setFailedCover(true)}
        />
      ) : (
        <Icon n="doc" s={22} />
      )}
      <span className="sbmeta">
        <b>{article.title}</b>
        {(authorName || topicName) && (
          <small>{[authorName, topicName].filter(Boolean).join(" · ")}</small>
        )}
      </span>
    </button>
  );
}
