import { AvatarSkeleton, SkeletonLine } from "./SkeletonBase";

export function ArticleCardSkeleton() {
  return (
    <article className="item" aria-hidden="true">
      <div className="main">
        <div className="who">
          <AvatarSkeleton size={22} />
          <SkeletonLine w={110} h={12} />
        </div>
        <SkeletonLine w="82%" h={20} style={{ margin: "12px 0 8px" }} />
        <SkeletonLine w="95%" h={13} style={{ marginBottom: 6 }} />
        <SkeletonLine w="68%" h={13} style={{ marginBottom: 14 }} />
        <div className="meta">
          <SkeletonLine w={64} h={20} />
          <SkeletonLine w={48} h={12} />
          <SkeletonLine w={36} h={12} />
        </div>
      </div>
      <div className="thumb sk" aria-hidden="true" />
    </article>
  );
}

export function ArticleListSkeleton({ count = 4 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat artikel">
      {Array.from({ length: count }, (_, i) => (
        <ArticleCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <section
      className="hero"
      role="status"
      aria-busy="true"
      aria-label="Memuat artikel utama"
    >
      <div className="txt">
        <SkeletonLine w={104} h={24} />
        <SkeletonLine w="90%" h={32} />
        <SkeletonLine w="72%" h={32} />
        <SkeletonLine w="96%" h={15} />
        <SkeletonLine w="80%" h={15} />
        <div className="by">
          <AvatarSkeleton size={40} />
          <div style={{ display: "grid", gap: 6 }}>
            <SkeletonLine w={120} h={13} />
            <SkeletonLine w={96} h={11} />
          </div>
        </div>
      </div>
      <div className="pic sk" style={{ borderRadius: 0 }} aria-hidden="true" />
    </section>
  );
}

export function TrendingSkeleton({ count = 4 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat trending">
      {Array.from({ length: count }, (_, i) => (
        <div className="tr" key={i} aria-hidden="true">
          <SkeletonLine w={24} h={20} />
          <div style={{ flex: 1, display: "grid", gap: 6 }}>
            <SkeletonLine w="92%" h={14} />
            <SkeletonLine w="50%" h={11} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ExploreCardSkeleton() {
  return (
    <article className="exrow" aria-hidden="true">
      <div className="exm">
        <SkeletonLine w={72} h={20} />
        <SkeletonLine w="85%" h={20} style={{ margin: "12px 0 8px" }} />
        <SkeletonLine w="94%" h={13} style={{ marginBottom: 6 }} />
        <SkeletonLine w="65%" h={13} style={{ marginBottom: 12 }} />
        <div className="exby">
          <AvatarSkeleton size={20} />
          <SkeletonLine w={96} h={12} />
          <SkeletonLine w={64} h={12} />
        </div>
      </div>
      <div className="exthumb sk" aria-hidden="true" />
    </article>
  );
}

export function ExploreListSkeleton({ count = 4 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat artikel">
      {Array.from({ length: count }, (_, i) => (
        <ExploreCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ArticleDetailSkeleton() {
  return (
    <article role="status" aria-busy="true" aria-label="Memuat artikel">
      <SkeletonLine w="88%" h={36} style={{ margin: "48px 0 10px" }} />
      <SkeletonLine w="64%" h={36} style={{ marginBottom: 16 }} />
      <SkeletonLine w="80%" h={18} style={{ marginBottom: 24 }} />
      <div className="byline" aria-hidden="true">
        <AvatarSkeleton size={36} />
        <div style={{ display: "grid", gap: 6 }}>
          <SkeletonLine w={120} h={13} />
          <SkeletonLine w={84} h={11} />
        </div>
      </div>
      <SkeletonLine
        w="100%"
        h={240}
        style={{ marginBottom: 24, borderRadius: 10 }}
      />
      <div style={{ display: "grid", gap: 10 }} aria-hidden="true">
        <SkeletonLine w="100%" h={16} />
        <SkeletonLine w="96%" h={16} />
        <SkeletonLine w="92%" h={16} />
        <SkeletonLine w="74%" h={16} />
      </div>
    </article>
  );
}
