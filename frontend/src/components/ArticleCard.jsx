import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, Icon } from "./ui";
import { LikeButton } from "./Actions";
import { excerpt, shortDate } from "../lib/utils";

export default function ArticleCard({ a }) {
  const [failedCover, setFailedCover] = useState(null);
  const author = a.author || a.user;
  const name = author?.name || author?.username || "Penulis";
  const tag = a.topic?.name || a.category?.name || a.topics?.[0];
  const coverUrl =
    typeof a.coverImageUrl === "string" ? a.coverImageUrl.trim() : "";
  const showCover = Boolean(coverUrl) && failedCover !== coverUrl;
  return (
    <article className="item">
      <div className="main">
        {author?.username ? (
          <Link className="who" to={`/u/${author.username}`}>
            <Avatar name={name} />
            {name}
          </Link>
        ) : (
          <span className="who">
            <Avatar name={name} />
            {name}
          </span>
        )}
        <h3>
          <Link to={`/artikel/${a.slug}`}>{a.title}</Link>
        </h3>
        <p>{a.subtitle || excerpt(a.contentMarkdown)}</p>
        <div className="meta">
          {tag && <span className="tag">{tag}</span>}
          <span>{shortDate(a.publishedAt)}</span>
          <LikeButton article={a} />
          <Link
            className="act-btn"
            to={`/artikel/${a.slug}#komentar`}
            aria-label="Komentar"
          >
            <Icon n="chat" s={14} />
            <span>{a.commentCount ?? 0}</span>
          </Link>
        </div>
      </div>
      {showCover && (
        <img
          className="thumb"
          src={coverUrl}
          alt=""
          onError={() => setFailedCover(coverUrl)}
        />
      )}
    </article>
  );
}
