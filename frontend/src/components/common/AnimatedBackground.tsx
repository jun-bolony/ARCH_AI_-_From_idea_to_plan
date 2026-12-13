import './AnimatedBackground.css';

interface AnimatedBackgroundProps {
  paused: boolean;
  opacity: number;
}

/** Decorative background layers that stay behind all interactive content. */
function AnimatedBackground({
  paused,
  opacity,
}: AnimatedBackgroundProps) {
  return (
    <div
      className={`animated-background${paused ? ' animated-background--paused' : ''}`}
      style={{ opacity: Math.min(100, Math.max(0, opacity)) / 100 }}
      aria-hidden="true"
    >
      <div className="animated-background__layer animated-background__layer--far">
        <div className="animated-background__glow animated-background__glow--blue" />
        <div className="animated-background__glow animated-background__glow--cyan" />
        <div className="animated-background__glow animated-background__glow--violet" />
      </div>

      <div className="animated-background__layer animated-background__layer--middle">
        <div className="animated-background__orb animated-background__orb--large" />
        <div className="animated-background__orb animated-background__orb--lower" />
        <div className="animated-background__ring">
          <svg viewBox="0 0 520 360" focusable="false">
            <defs>
              <linearGradient id="animated-chrome-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="18%" stopColor="#7895ae" stopOpacity="0.62" />
                <stop offset="34%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="51%" stopColor="#263d55" stopOpacity="0.82" />
                <stop offset="68%" stopColor="#c4d7e6" stopOpacity="0.94" />
                <stop offset="84%" stopColor="#49627a" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="animated-chrome-highlight" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="48%" stopColor="#b9d2e6" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#07172a" stopOpacity="0.64" />
              </linearGradient>
            </defs>
            <ellipse
              cx="260"
              cy="180"
              rx="190"
              ry="104"
              fill="none"
              stroke="url(#animated-chrome-gradient)"
              strokeWidth="28"
            />
            <ellipse
              cx="260"
              cy="180"
              rx="190"
              ry="104"
              fill="none"
              stroke="url(#animated-chrome-highlight)"
              strokeWidth="5"
            />
            <ellipse
              cx="260"
              cy="180"
              rx="174"
              ry="88"
              fill="none"
              stroke="#e7f4ff"
              strokeOpacity="0.18"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>

      <div className="animated-background__layer animated-background__layer--near">
        <div className="animated-background__orb animated-background__orb--small" />
        <div className="animated-background__glass-shard" />
        <div className="animated-background__spark animated-background__spark--one" />
        <div className="animated-background__spark animated-background__spark--two" />
      </div>
    </div>
  );
}

export default AnimatedBackground;
