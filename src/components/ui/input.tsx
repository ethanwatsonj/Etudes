import * as React from 'react'
import { cn } from '@/lib/utils'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          'flex h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 py-1 text-base font-normal md:h-9 md:text-[13px]',
          'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50 app-no-drag',
          className
        )}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'
