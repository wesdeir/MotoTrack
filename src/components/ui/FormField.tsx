const inputCls =
  'w-full px-3 py-2.5 bg-white dark:bg-[#1a140f] border border-stone-300 dark:border-[#3a2b1d] rounded-xl text-stone-900 dark:text-amber-50 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-ios-blue/40 focus:border-ios-blue transition-colors tabular-nums';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function FormField({ label, error, hint, required, children }: FieldProps) {
  return (
    <div className="space-y-1 min-w-0">
      <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-400">
        {label}
        {required && <span className="text-ios-red ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-stone-500 dark:text-stone-500 leading-snug">{hint}</p>}
      {error && <p className="text-[11px] text-ios-red">{error}</p>}
    </div>
  );
}

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`car-touch ${inputCls} ${className}`} {...props} />;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: { value: string; label: string }[];
}
export function Select({ options, className = '', ...props }: SelectProps) {
  return (
    <select className={`car-touch ${inputCls} ${className}`} {...props}>
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-white dark:bg-[#1a140f]">
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputCls} resize-none ${className}`} rows={2} {...props} />;
}
