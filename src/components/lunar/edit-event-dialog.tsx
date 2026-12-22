"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  EMPTY_LUNAR_DATE,
  LunarDateFields,
  ReminderFields,
  parseLunarDate,
} from "@/components/lunar/lunar-date-fields";
import { api } from "@/trpc/react";
import { toast } from "sonner";

interface EditEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: {
    id: string;
    title: string;
    description?: string | null | undefined;
    lunarYear: number;
    lunarMonth: number;
    lunarDay: number;
    isLeapMonth: boolean;
    isRecurring: boolean;
    reminderDays: number;
    remindOnDay: boolean;
    eventType?: string;
    ancestorName?: string | null;
    ancestorPrecall?: string | null;
  } | null;
}

export function EditEventDialog({
  open,
  onOpenChange,
  event,
}: EditEventDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [lunarDate, setLunarDate] = useState(EMPTY_LUNAR_DATE);
  const [remindOnDay, setRemindOnDay] = useState(true);
  const [isRecurring, setIsRecurring] = useState(false);
  const [reminderDays, setReminderDays] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [eventType, setEventType] = useState<"general" | "ancestor_worship">(
    "general",
  );
  const [ancestorName, setAncestorName] = useState("");
  const [ancestorPrecall, setAncestorPrecall] = useState("");
  const isMountedRef = useRef(true);

  const updateEventMutation = api.lunarEvents.update.useMutation({
    onSuccess: () => {
      if (isMountedRef.current) {
        toast.success("Sự kiện đã được cập nhật thành công!");
        onOpenChange(false);
      }
    },
    onError: (error) => {
      if (isMountedRef.current) {
        toast.error("Có lỗi xảy ra khi cập nhật sự kiện: " + error.message);
      }
    },
  });

  const utils = api.useUtils();

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resetForm = () => {
    if (isMountedRef.current) {
      setTitle("");
      setDescription("");
      setLunarDate(EMPTY_LUNAR_DATE);
      setRemindOnDay(true);
      setIsRecurring(false);
      setReminderDays("");
      setEventType("general");
      setAncestorName("");
      setAncestorPrecall("");
    }
  };

  // Reset form when event changes
  useEffect(() => {
    if (isMountedRef.current) {
      if (event) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTitle(event.title);
        setDescription(event.description ?? "");
        setLunarDate({
          year: event.lunarYear.toString(),
          month: event.lunarMonth.toString(),
          day: event.lunarDay.toString(),
          isLeapMonth: event.isLeapMonth,
        });
        setRemindOnDay(event.remindOnDay);
        setIsRecurring(event.isRecurring);
        setReminderDays(event.reminderDays.toString());
        setEventType(
          (event.eventType as "general" | "ancestor_worship") ?? "general",
        );
        setAncestorName(event.ancestorName ?? "");
        setAncestorPrecall(event.ancestorPrecall ?? "");
      } else {
        resetForm();
      }
    }
  }, [event]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!event || !title.trim()) {
      toast.error("Vui lòng điền đầy đủ thông tin bắt buộc");
      return;
    }

    // Validate ancestor worship fields
    if (
      eventType === "ancestor_worship" &&
      (!ancestorName.trim() || !ancestorPrecall.trim())
    ) {
      toast.error("Vui lòng điền tên và cách gọi người được giỗ");
      return;
    }

    const date = parseLunarDate(lunarDate);
    if (!date) {
      toast.error("Ngày âm lịch không hợp lệ");
      return;
    }

    const reminder = Number(reminderDays || 3);
    if (!Number.isInteger(reminder) || reminder < 1 || reminder > 30) {
      toast.error("Số ngày nhắc nhở phải từ 1 đến 30");
      return;
    }

    if (!isMountedRef.current) return;

    setIsLoading(true);
    try {
      await updateEventMutation.mutateAsync({
        id: event.id,
        title: title.trim(),
        description: description.trim() || undefined,
        ...date,
        isRecurring,
        reminderDays: reminder,
        remindOnDay,
        eventType,
        ancestorName:
          eventType === "ancestor_worship" ? ancestorName.trim() : null,
        ancestorPrecall:
          eventType === "ancestor_worship" ? ancestorPrecall.trim() : null,
      });

      // Refetch events to update the list
      if (isMountedRef.current) {
        await utils.lunarEvents.getAll.invalidate();
        await utils.lunarEvents.getUpcoming.invalidate();
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa sự kiện</DialogTitle>
          <DialogDescription>
            Cập nhật thông tin sự kiện âm lịch của bạn.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-title">Tên sự kiện *</Label>
            <Input
              id="edit-title"
              placeholder="Ví dụ: Sinh nhật mẹ"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-description">Mô tả</Label>
            <Textarea
              id="edit-description"
              placeholder="Mô tả thêm về sự kiện..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Loại sự kiện</Label>
            <RadioGroup
              value={eventType}
              onValueChange={(value) =>
                setEventType(value as "general" | "ancestor_worship")
              }
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="general" id="edit-general" />
                <Label
                  htmlFor="edit-general"
                  className="cursor-pointer font-normal"
                >
                  Sự kiện chung
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem
                  value="ancestor_worship"
                  id="edit-ancestor_worship"
                />
                <Label
                  htmlFor="edit-ancestor_worship"
                  className="cursor-pointer font-normal"
                >
                  Cúng giỗ
                </Label>
              </div>
            </RadioGroup>
          </div>

          {eventType === "ancestor_worship" && (
            <>
              <div className="space-y-2">
                <Label htmlFor="edit-ancestorPrecall">Cách gọi *</Label>
                <Input
                  id="edit-ancestorPrecall"
                  placeholder="Ví dụ: ông nội, bố, cụ..."
                  value={ancestorPrecall}
                  onChange={(e) => setAncestorPrecall(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-ancestorName">Tên người được giỗ *</Label>
                <Input
                  id="edit-ancestorName"
                  placeholder="Ví dụ: Nguyễn Văn A"
                  value={ancestorName}
                  onChange={(e) => setAncestorName(e.target.value)}
                />
              </div>
            </>
          )}

          <LunarDateFields
            value={lunarDate}
            onChange={setLunarDate}
            isRecurring={isRecurring}
          />

          <div className="flex items-center space-x-2">
            <Switch
              id="edit-recurring"
              checked={isRecurring}
              onCheckedChange={setIsRecurring}
            />
            <Label htmlFor="edit-recurring">Lặp lại hàng năm</Label>
          </div>

          <ReminderFields
            reminderDays={reminderDays}
            onReminderDaysChange={setReminderDays}
            remindOnDay={remindOnDay}
            onRemindOnDayChange={setRemindOnDay}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Đang cập nhật..." : "Cập nhật"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
