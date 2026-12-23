import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../../components/ui";
import { excerpt, formatDate } from "../../lib/utils";

export default function ExploreCard({ a }) {
  const [failedCover, setFailedCover] = useState(null);
  const author = a.author;
  const authorName = author?.name || author?.username || "Penulis";
  const tag = a.topic?.name;
  const coverUrl =
    typeof a.coverImageUrl === "string" ? a.coverImageUrl.trim() : "";
  const showCover = Boolean(coverUrl) && failedCover !== coverUrl;

  return (
    <article className="exrow">
      <div className="exm">
        {tag && <span className="tag">{tag}</span>}
        <h3>
          <Link to={`/artikel/${a.slug}`}>{a.title}</Link>
        </h3>
        <p>{a.subtitle || excerpt(a.contentMarkdown)}</p>
        {author?.username ? (
          <Link className="exby" to={`/u/${author.username}`}>
            <Avatar name={authorName} size={20} />
            <b>{authorName}</b>
            <span>{formatDate(a.publishedAt)}</span>
          </Link>
        ) : (
          <div className="exby">
            <Avatar name={authorName} size={20} />
            <b>{authorName}</b>
            <span>{formatDate(a.publishedAt)}</span>
          </div>
        )}
      </div>
      {showCover && (
        <img
          className="exthumb"
          src={coverUrl}
          alt=""
          onError={() => setFailedCover(coverUrl)}
        />
      )}
    </article>
  );
}
