"use client";

import { api } from "@/trpc/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Calendar, Flower2, Moon, Users } from "lucide-react";
import { PushNotificationManager } from "./push-notification-manager";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const EVENT_TYPES = [
  {
    key: "personalEvents",
    icon: Calendar,
    tone: "bg-blue-100 text-blue-600",
    label: "Sự kiện cá nhân",
    detail: "Sự kiện âm lịch bạn đã tạo",
  },
  {
    key: "ancestorWorshipEvents",
    icon: Flower2,
    tone: "bg-blue-100 text-blue-600",
    label: "Sự kiện cúng giỗ",
    detail: "Ngày giỗ, cúng bái tổ tiên",
  },
  {
    key: "sharedEvents",
    icon: Users,
    tone: "bg-purple-100 text-purple-600",
    label: "Sự kiện được chia sẻ",
    detail: "Sự kiện từ người khác chia sẻ với bạn",
  },
  {
    key: "systemEvents",
    icon: Moon,
    tone: "bg-amber-100 text-amber-600",
    label: "Ngày Rằm, Mồng 1 và ngày lễ",
    detail: "Có sẵn trong lịch, không cần tạo",
  },
] as const;

type EventTypeKey = (typeof EVENT_TYPES)[number]["key"];

export function NotificationSettings() {
  const { data: preferences, refetch: refetchPreferences } =
    api.notificationPreferences.getPreferences.useQuery();

  const updateMutation =
    api.notificationPreferences.updatePreferences.useMutation({
      onSuccess: () => {
        toast.success("Đã cập nhật cài đặt thông báo");
        void refetchPreferences();
      },
      onError: (error: { message: string }) => {
        toast.error("Lỗi cập nhật: " + error.message);
      },
    });

  const handleToggle = (key: EventTypeKey, value: boolean) => {
    updateMutation.mutate({ [key]: value });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Thông báo</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Push Notification Subscription */}
        <PushNotificationManager />

        <Separator />

        {/* Event Type Toggles */}
        <div className="space-y-4">
          <p className="text-sm font-medium">Nhắc tôi về</p>

          <ul className="space-y-4">
            {EVENT_TYPES.map(({ key, icon: Icon, tone, label, detail }) => (
              <li key={key} className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full",
                    tone,
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <Label htmlFor={key} className="cursor-pointer">
                    {label}
                  </Label>
                  <p className="text-muted-foreground mt-1 text-xs">{detail}</p>
                </div>
                <Switch
                  id={key}
                  checked={preferences?.[key] ?? true}
                  onCheckedChange={(checked) => handleToggle(key, checked)}
                  disabled={!preferences || updateMutation.isPending}
                />
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
