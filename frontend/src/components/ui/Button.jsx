import React from 'react';
import clsx from 'clsx';

export const Button = ({
  children,
  variant = 'primary',
  icon,
  className,
  disabled,
  onClick,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      className={clsx(
        'btn',
        `btn-${variant}`,
        icon && !children && 'btn-icon',
        className
      )}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {icon && <span className="icon-wrapper">{icon}</span>}
      {children}
    </button>
  );
};
