import { Skeleton } from "@/components/ui/skeleton";

export default function AccountPageSkeleton() {
  return (
    <>
      <Skeleton className="h-[90px] w-full" />
      <Skeleton className="h-[290px] w-full" />
      <Skeleton className="h-[480px] w-full" />
    </>
  );
}
