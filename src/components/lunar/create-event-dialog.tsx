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

interface CreateEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialLunarDate?: {
    year: number;
    month: number;
    day: number;
    isLeapMonth: boolean;
  };
  onEventCreated?: () => void;
}

export function CreateEventDialog({
  open,
  onOpenChange,
  initialLunarDate,
  onEventCreated,
}: CreateEventDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [lunarDate, setLunarDate] = useState(EMPTY_LUNAR_DATE);
  const [reminderDays, setReminderDays] = useState("3");
  const [remindOnDay, setRemindOnDay] = useState(true);
  const [isRecurring, setIsRecurring] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [eventType, setEventType] = useState<"general" | "ancestor_worship">(
    "general",
  );
  const [ancestorName, setAncestorName] = useState("");
  const [ancestorPrecall, setAncestorPrecall] = useState("");
  const isMountedRef = useRef(true);

  const createEventMutation = api.lunarEvents.create.useMutation({
    onSuccess: () => {
      if (isMountedRef.current) {
        toast.success("Sự kiện đã được tạo thành công!");
        resetForm();
        onOpenChange(false);
        onEventCreated?.();
      }
    },
    onError: (error) => {
      if (isMountedRef.current) {
        toast.error("Có lỗi xảy ra khi tạo sự kiện: " + error.message);
      }
    },
  });

  const utils = api.useUtils();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Prefill lunar date when dialog opens with initial values
  useEffect(() => {
    if (open) {
      isMountedRef.current = true;
      if (initialLunarDate) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLunarDate({
          year: initialLunarDate.year.toString(),
          month: initialLunarDate.month.toString(),
          day: initialLunarDate.day.toString(),
          isLeapMonth: initialLunarDate.isLeapMonth,
        });
      }
    }
  }, [open, initialLunarDate]);

  const resetForm = () => {
    if (isMountedRef.current) {
      setTitle("");
      setDescription("");
      setLunarDate(EMPTY_LUNAR_DATE);
      setReminderDays("3");
      setRemindOnDay(true);
      setIsRecurring(false);
      setEventType("general");
      setAncestorName("");
      setAncestorPrecall("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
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
      await createEventMutation.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        ...date,
        isRecurring,
        reminderDays: reminder,
        remindOnDay,
        eventType,
        ancestorName:
          eventType === "ancestor_worship" ? ancestorName.trim() : undefined,
        ancestorPrecall:
          eventType === "ancestor_worship" ? ancestorPrecall.trim() : undefined,
      });

      // Refetch events to update the list and calendar
      if (isMountedRef.current) {
        await Promise.all([
          utils.lunarEvents.getAll.invalidate(),
          utils.lunarEvents.getUpcoming.invalidate(),
          utils.lunarCalendar.getVietnameseCalendarMonth.invalidate(),
        ]);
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
          <DialogTitle>Tạo sự kiện âm lịch mới</DialogTitle>
          <DialogDescription>
            Tạo một sự kiện âm lịch để nhận thông báo vào những ngày đặc biệt.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Tên sự kiện *</Label>
            <Input
              id="title"
              placeholder="Ví dụ: Sinh nhật mẹ"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Mô tả</Label>
            <Textarea
              id="description"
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
              onValueChange={(value) => {
                setEventType(value as "general" | "ancestor_worship");
                // A giỗ is held every year
                if (value === "ancestor_worship") setIsRecurring(true);
              }}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="general" id="general" />
                <Label htmlFor="general" className="cursor-pointer font-normal">
                  Sự kiện chung
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem
                  value="ancestor_worship"
                  id="ancestor_worship"
                />
                <Label
                  htmlFor="ancestor_worship"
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
                <Label htmlFor="ancestorPrecall">Cách gọi *</Label>
                <Input
                  id="ancestorPrecall"
                  placeholder="Ví dụ: ông nội, bố, cụ..."
                  value={ancestorPrecall}
                  onChange={(e) => setAncestorPrecall(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ancestorName">Tên người được giỗ *</Label>
                <Input
                  id="ancestorName"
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
              id="recurring"
              checked={isRecurring}
              onCheckedChange={setIsRecurring}
            />
            <Label htmlFor="recurring">Lặp lại hàng năm</Label>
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
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
              disabled={isLoading}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Đang tạo..." : "Tạo sự kiện"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
