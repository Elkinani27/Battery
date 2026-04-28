import React from 'react';
import clsx from 'clsx';

export const Card = ({ children, className, ...props }) => {
  return (
    <div className={clsx('card-wrapper', className)} {...props}>
      {children}
    </div>
  );
};
