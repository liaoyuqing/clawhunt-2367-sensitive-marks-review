export function ReadyBanner({ onGoPublish }: { onGoPublish: () => void }) {
  return (
    <div role="status" className="ready-banner" data-testid="ready-banner">
      <span className="ready-icon" aria-hidden="true">✔</span>
      <div className="ready-text">
        <strong>全部标记已处置，可进入发布就绪</strong>
        <span className="ready-sub">当前没有待处置的敏感标记</span>
      </div>
      <button type="button" className="ready-btn" data-testid="go-publish" onClick={onGoPublish}>
        前往发布
      </button>
    </div>
  );
}
