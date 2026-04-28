import React, { forwardRef } from 'react';
import clsx from 'clsx';

export const Input = forwardRef(({ label, error, className, ...props }, ref) => {
  return (
    <div className={clsx('input-group', className)}>
      {label && <label className="input-label">{label}</label>}
      <input
        ref={ref}
        className={clsx('input-field', error && 'border-red-500')}
        {...props}
      />
      {error && <span className="text-red-500 text-sm mt-1 flex items-center pr-1">{error}</span>}
    </div>
  );
});

Input.displayName = 'Input';
