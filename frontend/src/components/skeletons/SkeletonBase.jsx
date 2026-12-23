export function SkeletonLine({ w = "100%", h = 14, pill = false, style }) {
  return (
    <span
      className={`sk${pill ? " sk-pill" : ""}`}
      style={{ width: w, height: h, ...style }}
      aria-hidden="true"
    />
  );
}

export function AvatarSkeleton({ size = 36 }) {
  return (
    <span
      className="sk sk-circle"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
