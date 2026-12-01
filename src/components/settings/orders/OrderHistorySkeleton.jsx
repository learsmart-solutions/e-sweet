import React from "react";

// Figma "Loading — order history (skeleton)" (phone). There is no desktop
// skeleton in Figma, so desktop follows the desktop layout (list on the
// left, details card on the right) with the phone skeleton's shapes.

const Bar = ({ className }) => (
  <span aria-hidden="true" className={`block max-w-full bg-sand ${className}`} />
);

const ActiveCardSkeleton = () => (
  <div className="flex flex-col gap-3 rounded-[22px] bg-cream-light p-4">
    <div className="flex items-center gap-3">
      <Bar className="size-14 shrink-0 rounded-[14px]" />
      <div className="flex min-w-0 flex-col gap-2">
        <Bar className="h-3 w-[140px] rounded-[6px]" />
        <Bar className="h-3 w-[200px] rounded-[6px]" />
        <Bar className="h-[18px] w-20 rounded-full" />
      </div>
    </div>
    <Bar className="h-11 w-full rounded-full" />
  </div>
);

const RowsSkeleton = ({ rows }) => (
  <div className="overflow-hidden rounded-[20px] bg-cream-light">
    {Array.from({ length: rows }, (_, index) => (
      <div
        key={index}
        className={`flex items-center gap-3 px-3.5 py-3.5 ${
          index > 0 ? "border-t border-[#F0E4D6]" : ""
        }`}
      >
        <Bar className="size-12 shrink-0 rounded-[12px]" />
        <div className="flex min-w-0 flex-col gap-2">
          <Bar className="h-3 w-[180px] rounded-[6px]" />
          <Bar className="h-2.5 w-[130px] rounded-[5px]" />
          <Bar className="h-4 w-[70px] rounded-full" />
        </div>
      </div>
    ))}
  </div>
);

const DetailSkeleton = () => (
  <div className="flex flex-col gap-4 rounded-[24px] bg-cream-light p-6">
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-2">
        <Bar className="h-6 w-[180px] rounded-[8px]" />
        <Bar className="h-3 w-[160px] rounded-[6px]" />
      </div>
      <Bar className="h-6 w-[88px] rounded-full" />
    </div>
    {[0, 1, 2].map((row) => (
      <div key={row} className="flex items-center gap-3">
        <Bar className="size-10 shrink-0 rounded-[10px]" />
        <div className="flex flex-1 flex-col gap-2">
          <Bar className="h-3 w-[150px] rounded-[6px]" />
          <Bar className="h-2.5 w-[110px] rounded-[5px]" />
        </div>
        <Bar className="h-3 w-12 rounded-[6px]" />
      </div>
    ))}
    <div className="grid grid-cols-2 gap-4">
      <Bar className="h-[120px] w-full rounded-[16px]" />
      <Bar className="h-[120px] w-full rounded-[16px]" />
    </div>
    <div className="flex gap-3">
      <Bar className="h-11 w-[160px] rounded-full" />
      <Bar className="h-11 w-[140px] rounded-full" />
    </div>
  </div>
);

const OrderHistorySkeleton = ({ desktop = false }) => (
  <div
    role="status"
    aria-label="Loading your orders"
    className="w-full motion-safe:animate-pulse"
  >
    {desktop ? (
      <div className="grid w-full grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] items-start gap-6">
        <div className="flex flex-col gap-3">
          <ActiveCardSkeleton />
          <Bar className="mt-2 h-2.5 w-[90px] rounded-[5px]" />
          <RowsSkeleton rows={3} />
        </div>
        <DetailSkeleton />
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        <Bar className="h-2.5 w-[110px] rounded-[5px]" />
        <ActiveCardSkeleton />
        <Bar className="mt-2 h-2.5 w-[90px] rounded-[5px]" />
        <RowsSkeleton rows={4} />
      </div>
    )}
  </div>
);

export default OrderHistorySkeleton;
