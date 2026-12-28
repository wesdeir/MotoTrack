interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: boolean;
  onClick?: () => void;
}

export default function Card({ children, className = '', padding = true, onClick }: CardProps) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`mt-surface bg-white/85 border border-stone-200/90 shadow-glass dark:bg-[#120e0a] dark:border-[#302317] dark:shadow-glass-dark rounded-2xl overflow-hidden ${
        onClick ? 'active:scale-[0.99] cursor-pointer transition-colors hover:border-ios-blue/50' : ''
      } ${padding ? 'p-4' : ''} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
