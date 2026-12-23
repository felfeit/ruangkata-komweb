import { AvatarSkeleton, SkeletonLine } from "./SkeletonBase";

export function AuthorListSkeleton({ count = 3 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat penulis">
      {Array.from({ length: count }, (_, i) => (
        <div className="exau" key={i} aria-hidden="true">
          <AvatarSkeleton size={44} />
          <div style={{ flex: 1, display: "grid", gap: 6 }}>
            <SkeletonLine w="62%" h={14} />
            <SkeletonLine w="40%" h={11} />
            <SkeletonLine w="90%" h={11} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResultRowSkeleton() {
  return (
    <article className="rrow" aria-hidden="true">
      <div className="rm">
        <SkeletonLine w="78%" h={19} style={{ marginBottom: 8 }} />
        <SkeletonLine w="92%" h={13} style={{ marginBottom: 6 }} />
        <SkeletonLine w="60%" h={13} style={{ marginBottom: 10 }} />
        <div className="meta">
          <SkeletonLine w={70} h={12} />
          <SkeletonLine w={34} h={12} />
          <SkeletonLine w={34} h={12} />
        </div>
      </div>
      <div className="rthumb sk" aria-hidden="true" />
    </article>
  );
}

export function SearchResultSkeleton({ count = 4 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat daftar artikel">
      {Array.from({ length: count }, (_, i) => (
        <ResultRowSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat profil">
      <div className="phead" aria-hidden="true">
        <div style={{ flex: 1, display: "grid", gap: 8 }}>
          <SkeletonLine w="55%" h={28} />
          <SkeletonLine w="32%" h={13} />
          <SkeletonLine w="85%" h={13} />
          <SkeletonLine w="68%" h={13} />
        </div>
        <AvatarSkeleton size={108} />
      </div>
      <div className="ptabs" aria-hidden="true">
        <SkeletonLine w={58} h={16} style={{ marginBottom: 10 }} />
        <SkeletonLine w={48} h={16} style={{ marginBottom: 10 }} />
        <SkeletonLine w={72} h={16} style={{ marginBottom: 10 }} />
      </div>
      <SearchResultSkeleton count={3} />
    </div>
  );
}

export function SearchDropdownSkeleton({ count = 3 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Mencari">
      <SkeletonLine w={68} h={14} style={{ marginBottom: 12 }} />
      {Array.from({ length: count }, (_, i) => (
        <div className="sbrow" key={i} aria-hidden="true">
          <AvatarSkeleton size={28} />
          <span style={{ flex: 1, display: "grid", gap: 6 }}>
            <SkeletonLine w="82%" h={13} />
            <SkeletonLine w="48%" h={11} />
          </span>
        </div>
      ))}
    </div>
  );
}
