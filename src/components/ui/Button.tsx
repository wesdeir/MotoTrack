import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
}

const VARIANTS = {
  primary: 'bg-ios-blue text-[#140d06] dark:text-[#140d06] font-bold active:opacity-85',
  secondary:
    'bg-white border border-stone-300 text-stone-900 dark:bg-[#1a140f] dark:border-[#3a2b1d] dark:text-amber-100 active:opacity-80',
  danger: 'bg-ios-red text-white active:opacity-85',
  ghost: 'text-ios-blue active:bg-ios-blue/10',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-sm min-h-[36px] rounded-xl',
  md: 'px-4 py-2.5 text-[15px] min-h-[42px] rounded-xl',
  lg: 'px-6 py-3 text-base min-h-[48px] rounded-2xl',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', fullWidth, loading, children, disabled, className = '', ...rest }, ref) => (
    <button
      ref={ref}
      type={rest.type ?? 'button'}
      disabled={disabled || loading}
      className={`car-touch inline-flex items-center justify-center font-semibold transition-all active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none ${VARIANTS[variant]} ${SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && <Loader2 size={16} className="animate-spin mr-2" />}
      {children}
    </button>
  ),
);

Button.displayName = 'Button';
export default Button;
