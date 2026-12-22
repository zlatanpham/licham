"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useConfirmAction } from "@/components/confirm-action-dialog";
import { getInitials } from "@/lib/vietnamese-localization";
import { api } from "@/trpc/react";
import { toast } from "sonner";
import {
  Check,
  X,
  Clock,
  UserCheck,
  UserX,
  Ban,
  Trash2,
  Loader2,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

type ShareStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";

interface SentShareCardProps {
  share: {
    id: string;
    recipientEmail: string;
    status: ShareStatus;
    createdAt: Date;
    recipient?: {
      id: string;
      name: string | null;
      email: string | null;
      image: string | null;
    } | null;
    invitation?: {
      expiresAt: Date;
    } | null;
  };
}

interface ReceivedShareCardProps {
  share: {
    id: string;
    status: ShareStatus;
    createdAt: Date;
    owner: {
      id: string;
      name: string | null;
      email: string | null;
      image: string | null;
    };
  };
}

const statusConfig: Record<
  ShareStatus,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    icon: React.ElementType;
  }
> = {
  PENDING: { label: "Đang chờ", variant: "secondary", icon: Clock },
  ACCEPTED: { label: "Đã chấp nhận", variant: "default", icon: UserCheck },
  DECLINED: { label: "Đã từ chối", variant: "destructive", icon: UserX },
  CANCELLED: { label: "Đã hủy", variant: "outline", icon: Ban },
};

export function SentShareCard({ share }: SentShareCardProps) {
  const utils = api.useUtils();
  const { confirm, ConfirmActionDialog } = useConfirmAction();

  const cancelShare = api.eventSharing.cancelShare.useMutation({
    onSuccess: () => {
      toast.success("Đã hủy chia sẻ");
      void utils.eventSharing.getMyShares.invalidate();
    },
    onError: (error) => {
      toast.error(error.message || "Không thể hủy chia sẻ");
    },
  });

  const status = statusConfig[share.status];
  const StatusIcon = status.icon;
  const displayName =
    share.recipient?.name || share.recipient?.email || share.recipientEmail;
  const initials = getInitials(displayName);

  const handleCancel = async () => {
    const ok = await confirm(
      "Hủy chia sẻ?",
      `${displayName} sẽ không còn xem được sự kiện của bạn.`,
      "Hủy chia sẻ",
      "Giữ lại",
    );
    if (ok) cancelShare.mutate({ shareId: share.id });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="flex min-w-0 flex-1 basis-40 items-center gap-3">
        <Avatar className="h-9 w-9">
          <AvatarImage src={share.recipient?.image || undefined} />
          <AvatarFallback className="text-xs">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{displayName}</p>
          <p className="text-muted-foreground text-xs">
            {formatDistanceToNow(new Date(share.createdAt), {
              addSuffix: true,
              locale: vi,
            })}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge
          variant={status.variant}
          className="flex items-center gap-1 text-xs"
        >
          <StatusIcon className="h-3 w-3" />
          {status.label}
        </Badge>
        {(share.status === "PENDING" || share.status === "ACCEPTED") && (
          <Button
            variant="ghost"
            size="icon"
            onClick={handleCancel}
            disabled={cancelShare.status === "pending"}
            aria-label={`Hủy chia sẻ với ${displayName}`}
          >
            {cancelShare.status === "pending" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4 text-red-500" />
            )}
          </Button>
        )}
      </div>
      {ConfirmActionDialog}
    </div>
  );
}

export function ReceivedShareCard({ share }: ReceivedShareCardProps) {
  const utils = api.useUtils();
  const { confirm, ConfirmActionDialog } = useConfirmAction();

  const respondToShare = api.eventSharing.respondToShare.useMutation({
    onSuccess: (_, variables) => {
      if (variables.action === "accept") {
        toast.success("Đã chấp nhận lời mời");
      } else {
        toast.success("Đã từ chối lời mời");
      }
      void utils.eventSharing.getSharedWithMe.invalidate();
      void utils.eventSharing.getSharedEvents.invalidate();
    },
    onError: (error) => {
      toast.error(error.message || "Không thể xử lý lời mời");
    },
  });

  const unsubscribe = api.eventSharing.unsubscribeFromShare.useMutation({
    onSuccess: () => {
      toast.success("Đã hủy theo dõi");
      void utils.eventSharing.getSharedWithMe.invalidate();
      void utils.eventSharing.getSharedEvents.invalidate();
    },
    onError: (error) => {
      toast.error(error.message || "Không thể hủy theo dõi");
    },
  });

  const status = statusConfig[share.status];
  const StatusIcon = status.icon;
  const displayName = share.owner.name || share.owner.email || "Ai đó";
  const initials = getInitials(displayName);

  const isPending =
    respondToShare.status === "pending" || unsubscribe.status === "pending";

  const handleUnsubscribe = async () => {
    const ok = await confirm(
      `Hủy theo dõi ${displayName}?`,
      "Bạn sẽ không còn thấy sự kiện của người này. Muốn xem lại, họ phải mời bạn lần nữa.",
      "Hủy theo dõi",
      "Giữ lại",
    );
    if (ok) unsubscribe.mutate({ shareId: share.id });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="flex min-w-0 flex-1 basis-40 items-center gap-3">
        <Avatar className="h-9 w-9">
          <AvatarImage src={share.owner.image || undefined} />
          <AvatarFallback className="text-xs">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{displayName}</p>
          <p className="text-muted-foreground text-xs">
            {formatDistanceToNow(new Date(share.createdAt), {
              addSuffix: true,
              locale: vi,
            })}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {share.status === "PENDING" && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                respondToShare.mutate({
                  shareId: share.id,
                  action: "decline",
                })
              }
              disabled={isPending}
            >
              <X />
              Từ chối
            </Button>
            <Button
              size="sm"
              onClick={() =>
                respondToShare.mutate({
                  shareId: share.id,
                  action: "accept",
                })
              }
              disabled={isPending}
            >
              <Check className="h-3 w-3" />
              Chấp nhận
            </Button>
          </>
        )}
        {share.status === "ACCEPTED" && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={handleUnsubscribe}
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Hủy theo dõi"
              )}
            </Button>
          </>
        )}
        {(share.status === "DECLINED" || share.status === "CANCELLED") && (
          <Badge
            variant={status.variant}
            className="flex items-center gap-1 text-xs"
          >
            <StatusIcon className="h-3 w-3" />
            {status.label}
          </Badge>
        )}
      </div>
      {ConfirmActionDialog}
    </div>
  );
}
