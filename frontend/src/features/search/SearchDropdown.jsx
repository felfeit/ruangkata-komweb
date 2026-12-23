import { Avatar, Icon } from "../../components/ui";
import { SearchDropdownSkeleton } from "../../components/Skeleton";
import SearchArticleItem from "./SearchArticleItem";

export default function SearchDropdown({
  listId,
  status,
  error,
  term,
  articles,
  users,
  topics,
  onSelect,
}) {
  const hasResults =
    articles.length > 0 || users.length > 0 || topics.length > 0;

  return (
    <div
      id={listId}
      className="sbres"
      role="region"
      aria-label="Hasil pencarian"
    >
      {status === "loading" && <SearchDropdownSkeleton count={3} />}
      {status === "error" && (
        <p className="sberr" role="alert">
          {error}
        </p>
      )}
      {status === "ok" && !hasResults && (
        <p className="muted sbempty">Tidak ada hasil untuk pencarian ini.</p>
      )}
      {status === "ok" && articles.length > 0 && (
        <section>
          <h4>Artikel</h4>
          {articles.map((a) => (
            <SearchArticleItem key={a.id} article={a} onSelect={onSelect} />
          ))}
        </section>
      )}
      {status === "ok" && users.length > 0 && (
        <section>
          <h4>Penulis</h4>
          {users.map((u) => (
            <button
              type="button"
              key={u.id}
              className="sbrow"
              onClick={() => onSelect(`/u/${u.username}`)}
            >
              <Avatar
                name={u.name || u.username}
                size={32}
                src={u.profileImageUrl}
              />
              <span className="sbmeta">
                <b>{u.name || u.username}</b>
                <small>
                  @{u.username}
                  {u.bio ? ` · ${u.bio}` : ""}
                </small>
              </span>
            </button>
          ))}
        </section>
      )}
      {status === "ok" && topics.length > 0 && (
        <section>
          <h4>Topik</h4>
          {topics.map((t) => (
            <button
              type="button"
              key={t.id}
              className="sbrow"
              onClick={() =>
                onSelect(`/jelajah?topicId=${encodeURIComponent(t.id)}`)
              }
            >
              <Icon n="folder" s={22} />
              <span className="sbmeta">
                <b>{t.name}</b>
                {typeof t.publishedArticleCount === "number" && (
                  <small>{t.publishedArticleCount} artikel</small>
                )}
              </span>
            </button>
          ))}
        </section>
      )}
      {status === "ok" && hasResults && (
        <button
          type="button"
          className="sball"
          onClick={() => onSelect(`/cari?q=${encodeURIComponent(term)}`)}
        >
          Lihat semua hasil untuk “{term}”
        </button>
      )}
    </div>
  );
}
