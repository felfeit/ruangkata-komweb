import { Avatar } from "../../components/ui";
import { timeAgo } from "../../lib/utils";

export default function CommentItem({
  comment,
  userId,
  canEdit,
  editing,
  busy,
  onStartEdit,
  onChangeEdit,
  onSaveEdit,
  onCancelEdit,
  onRemove,
}) {
  const isEditing = editing?.id === comment.id;

  return (
    <div className="cmt">
      <Avatar name={comment.author?.name} size={32} />
      <div className="cbody">
        <div className="chead">
          <b>{comment.author?.name}</b>
          <span>{timeAgo(comment.createdAt)}</span>
        </div>
        {isEditing ? (
          <>
            <textarea
              className="cedit"
              value={editing.text}
              onChange={(e) => onChangeEdit(e.target.value)}
              maxLength={5000}
              rows={3}
            />
            <div className="row small">
              <button
                className="btn"
                onClick={onSaveEdit}
                disabled={busy !== null || !editing.text.trim()}
              >
                {busy === "save" ? "Menyimpan…" : "Simpan"}
              </button>
              <button
                className="btn ghost"
                disabled={busy !== null}
                onClick={onCancelEdit}
              >
                Batal
              </button>
            </div>
          </>
        ) : (
          <p className="ctext">{comment.content}</p>
        )}
        {userId === comment.userId && !isEditing && (
          <div className="row small">
            {canEdit && (
              <button
                className="link"
                disabled={busy !== null}
                onClick={() => onStartEdit(comment)}
              >
                Edit
              </button>
            )}
            <button
              className="link"
              disabled={busy !== null}
              onClick={() => onRemove(comment.id)}
            >
              {busy === `remove:${comment.id}` ? "Menghapus…" : "Hapus"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
