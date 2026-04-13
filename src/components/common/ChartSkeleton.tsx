interface ChartSkeletonProps {
  height?: number;
  type?: 'bar' | 'line' | 'pie' | 'gauge';
}

export const ChartSkeleton = ({ height = 300, type = 'bar' }: ChartSkeletonProps) => (
  <div className="animate-pulse-skeleton rounded-lg bg-muted" style={{ height }}>
    <div className="flex h-full items-end justify-center gap-2 p-8 pb-12">
      {type === 'bar' && Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="bg-muted-foreground/20 rounded-t"
          style={{ width: 32, height: `${30 + Math.random() * 50}%` }}
        />
      ))}
      {type === 'pie' && (
        <div className="w-40 h-40 rounded-full border-[20px] border-muted-foreground/20" />
      )}
      {type === 'gauge' && (
        <div className="w-48 h-24 rounded-t-full border-t-[20px] border-l-[20px] border-r-[20px] border-muted-foreground/20" />
      )}
    </div>
  </div>
);
