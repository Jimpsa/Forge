// Voimo brand mark: a sprouting acorn (small start, steady growth). Source: design/brand/mark.svg
export function VoimoMark({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size * 0.75} height={size} viewBox="15 4 70 93" fill={color} aria-hidden="true" style={{ display: 'block' }}>
      <path d="M52.5 21.5C53.5 12.5 61 5.5 72.5 5.2C74.2 5.2 75.4 6.4 75.3 8.1C74.6 18.9 66.6 25.6 56.2 25.2C54 25.1 52.3 23.6 52.5 21.5Z" />
      <path d="M47.6 30.5C47.2 25.4 48.9 20.6 52.6 16.9C53.8 15.7 55.7 15.7 56.9 16.9C58.1 18.1 58.1 20 56.9 21.2C54.6 23.5 53.6 26.4 53.9 30Z" />
      <path d="M15 50.5C15 36.9 30.7 28.5 50 28.5C69.3 28.5 85 36.9 85 50.5C85 54.1 82.4 56.5 78.8 56.5H21.2C17.6 56.5 15 54.1 15 50.5Z" />
      <path d="M24.5 61.5H75.5C75.5 79.5 66.5 93 52.8 96.4C50.9 96.9 49.1 96.9 47.2 96.4C33.5 93 24.5 79.5 24.5 61.5Z" />
    </svg>
  );
}

/** App-icon tile with the mark, optionally followed by the "Voimo" wordmark. */
export function VoimoLogo({ size = 44, word = true }: { size?: number; word?: boolean }) {
  return (
    <div className="brand" aria-label="Voimo">
      <span className="brand-tile" style={{ width: size, height: size, borderRadius: size * 0.27 }}><VoimoMark size={size * 0.58} color="#1a0f0a" /></span>
      {word && <span className="brand-word" style={{ fontSize: size * 0.62 }}>Voimo</span>}
    </div>
  );
}
