interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`} aria-label="知页">
      <span className="brand__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path
            d="M8 5.75h10.2L23 10.5v15.75H8z"
            fill="currentColor"
            className="brand__page"
          />
          <path d="M18.2 5.75V10.5H23" fill="rgba(255,255,255,.44)" />
          <path
            d="M12 14h7M12 18h7M12 22h4.5"
            stroke="#0B64D8"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M25.1 6.2l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"
            fill="#F6C453"
          />
        </svg>
      </span>
      {!compact && (
        <span className="brand__text">
          <strong>知页</strong>
          <span>知乎 AI 协同文档</span>
        </span>
      )}
    </div>
  );
}
