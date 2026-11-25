import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'secondary' | 'ghost' | 'outline'
  size?: 'default' | 'sm' | 'lg'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex cursor-pointer items-center justify-center rounded-md text-[15px] font-semibold transition-colors',
          'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 app-no-drag',
          variant === 'default' && 'bg-primary text-primary-foreground hover:brightness-95',
          variant === 'secondary' &&
            'border border-border bg-card text-secondary-foreground hover:bg-muted',
          variant === 'ghost' && 'font-medium hover:bg-secondary',
          variant === 'outline' && 'border border-border bg-transparent font-medium hover:bg-secondary',
          size === 'default' && 'h-11 px-4 py-2 md:h-10',
          size === 'sm' && 'h-10 px-3 text-[14px] font-medium md:h-8 md:text-[13px]',
          size === 'lg' && 'h-12 px-6',
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'
