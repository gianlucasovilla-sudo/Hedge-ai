import React from 'react';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  variant?: 'text' | 'rect' | 'circle';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 16,
  className = '',
  variant = 'rect',
}) => {
  const style: React.CSSProperties = {
    width,
    height,
    borderRadius: variant === 'circle' ? '50%' : variant === 'text' ? 4 : 6,
  };
  return <div className={['skeleton', className].filter(Boolean).join(' ')} style={style} />;
};
