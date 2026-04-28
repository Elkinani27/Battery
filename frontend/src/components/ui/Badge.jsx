import React from 'react';
import clsx from 'clsx';

export const Badge = ({ children, color = 'blue', className, ...props }) => {
  return (
    <span className={clsx('badge', `badge-${color}`, className)} {...props}>
      {children}
    </span>
  );
};
