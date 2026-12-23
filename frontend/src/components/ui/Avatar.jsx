import { useState } from "react";
import { hue, initials } from "../../lib/utils";

export function Avatar({ name = "?", size = 22, src = null }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (showImage) {
    return (
      <img
        className="avatar"
        src={src}
        alt={name}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          objectFit: "cover",
        }}
        onError={() => setFailedSrc(src)}
      />
    );
  }

  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, size * 0.38),
        background: `hsl(${hue(name)} 22% 42%)`,
      }}
    >
      {initials(name)}
    </span>
  );
}
