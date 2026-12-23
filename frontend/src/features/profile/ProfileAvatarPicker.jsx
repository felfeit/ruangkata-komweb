import { useRef } from "react";
import { Avatar, Icon } from "../../components/ui";

export default function ProfileAvatarPicker({
  name,
  photoUrl,
  busy,
  onPickFile,
  onClearPhoto,
}) {
  const fileRef = useRef(null);

  return (
    <div className="epavcol">
      <div className="epav">
        <Avatar name={name} size={64} src={photoUrl} />
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={onPickFile}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current.click()}
          aria-label="Ganti foto profil"
          title="Ganti foto profil"
        >
          <Icon n="pen" s={13} />
        </button>
      </div>
      {photoUrl && (
        <button
          type="button"
          className="link small epdel"
          disabled={busy}
          onClick={onClearPhoto}
        >
          Hapus foto
        </button>
      )}
    </div>
  );
}
