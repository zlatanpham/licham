"use client";

import { useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import {
  getLeapMonth,
  gregorianToLunar,
  isValidLunarDate,
} from "@/lib/lunar-calendar";
import { nextOccurrence, vietnamToday } from "@/lib/event-occurrences";
import { formatVietnameseDate } from "@/lib/vietnamese-localization";

export interface LunarDateValue {
  year: string;
  month: string;
  day: string;
  isLeapMonth: boolean;
}

export const EMPTY_LUNAR_DATE: LunarDateValue = {
  year: "",
  month: "",
  day: "",
  isLeapMonth: false,
};

/** The typed date as numbers, or null when it is incomplete or does not exist. */
export function parseLunarDate(value: LunarDateValue) {
  const year = Number(value.year);
  const month = Number(value.month);
  const day = Number(value.day);
  if (!value.year || !value.month || !value.day) return null;
  if (!(year >= 1900 && year <= 2100)) return null;
  if (!isValidLunarDate(year, month, day, value.isLeapMonth)) return null;
  return {
    lunarYear: year,
    lunarMonth: month,
    lunarDay: day,
    isLeapMonth: value.isLeapMonth,
  };
}

interface LunarDateFieldsProps {
  value: LunarDateValue;
  onChange: (value: LunarDateValue) => void;
  isRecurring: boolean;
}

/** Date input accepting either a lunar date or a solar date to convert. */
export function LunarDateFields({
  value,
  onChange,
  isRecurring,
}: LunarDateFieldsProps) {
  const id = useId();
  const [mode, setMode] = useState<"lunar" | "solar">("lunar");
  const [solarDate, setSolarDate] = useState("");

  const year = Number(value.year);
  const hasLeapOption =
    year >= 1900 &&
    year <= 2100 &&
    value.month !== "" &&
    getLeapMonth(year) === Number(value.month);

  const update = (change: Partial<LunarDateValue>) => {
    const next = { ...value, ...change };
    const nextYear = Number(next.year);
    // Drop the leap flag when the new year or month has no leap month
    if (
      next.isLeapMonth &&
      !(
        nextYear >= 1900 &&
        nextYear <= 2100 &&
        getLeapMonth(nextYear) === Number(next.month)
      )
    ) {
      next.isLeapMonth = false;
    }
    onChange(next);
  };

  const handleSolarChange = (input: string) => {
    setSolarDate(input);
    const [y, m, d] = input.split("-").map(Number);
    if (!y || !m || !d || y < 1901 || y > 2100) {
      onChange(EMPTY_LUNAR_DATE);
      return;
    }
    const lunar = gregorianToLunar(new Date(y, m - 1, d));
    onChange({
      year: String(lunar.year),
      month: String(lunar.month),
      day: String(lunar.day),
      isLeapMonth: lunar.isLeapMonth,
    });
  };

  const parsed = parseLunarDate(value);
  const isComplete = value.year && value.month && value.day;
  const next =
    parsed && nextOccurrence({ ...parsed, isRecurring }, vietnamToday());

  return (
    <div className="space-y-3">
      <RadioGroup
        value={mode}
        onValueChange={(selected) => {
          setMode(selected as "lunar" | "solar");
          setSolarDate("");
        }}
        className="flex gap-4"
        aria-label="Nhập ngày theo"
      >
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="lunar" id={`${id}-lunar`} />
          <Label htmlFor={`${id}-lunar`} className="cursor-pointer font-normal">
            Ngày âm lịch
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="solar" id={`${id}-solar`} />
          <Label htmlFor={`${id}-solar`} className="cursor-pointer font-normal">
            Ngày dương lịch
          </Label>
        </div>
      </RadioGroup>

      {mode === "solar" ? (
        <div className="space-y-2">
          <Label htmlFor={`${id}-date`}>Ngày dương lịch *</Label>
          <Input
            id={`${id}-date`}
            type="date"
            min="1901-01-01"
            max="2100-12-31"
            value={solarDate}
            onChange={(e) => handleSolarChange(e.target.value)}
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`${id}-day`}>Ngày *</Label>
              <Input
                id={`${id}-day`}
                type="number"
                min="1"
                max="30"
                placeholder="1-30"
                value={value.day}
                onChange={(e) => update({ day: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${id}-month`}>Tháng *</Label>
              <Input
                id={`${id}-month`}
                type="number"
                min="1"
                max="12"
                placeholder="1-12"
                value={value.month}
                onChange={(e) => update({ month: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${id}-year`}>Năm *</Label>
              <Input
                id={`${id}-year`}
                type="number"
                min="1900"
                max="2100"
                placeholder={String(vietnamToday().getFullYear())}
                value={value.year}
                onChange={(e) => update({ year: e.target.value })}
                required
              />
            </div>
          </div>
          {hasLeapOption && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id={`${id}-leap`}
                checked={value.isLeapMonth}
                onCheckedChange={(checked) =>
                  update({ isLeapMonth: checked === true })
                }
              />
              <Label htmlFor={`${id}-leap`} className="font-normal">
                Tháng {value.month} nhuận
              </Label>
            </div>
          )}
        </>
      )}

      <div className="text-muted-foreground space-y-1 text-sm" role="status">
        {parsed && mode === "solar" && <p>Âm lịch: {describeLunar(parsed)}</p>}
        {next && <p>Lần tới: {formatVietnameseDate(next.date)} (dương lịch)</p>}
        {isComplete && !parsed && (
          <p className="text-destructive">Ngày âm lịch này không tồn tại.</p>
        )}
        {isRecurring && parsed?.isLeapMonth && (
          <p>Những năm khác sẽ tính theo tháng {parsed.lunarMonth} thường.</p>
        )}
        {isRecurring && parsed?.lunarDay === 30 && (
          <p>Năm nào tháng chỉ có 29 ngày sẽ tính vào ngày 29.</p>
        )}
      </div>
    </div>
  );
}

function describeLunar(date: NonNullable<ReturnType<typeof parseLunarDate>>) {
  const leap = date.isLeapMonth ? " nhuận" : "";
  return `ngày ${date.lunarDay} tháng ${date.lunarMonth}${leap} năm ${date.lunarYear}`;
}

interface ReminderFieldsProps {
  reminderDays: string;
  onReminderDaysChange: (value: string) => void;
  remindOnDay: boolean;
  onRemindOnDayChange: (value: boolean) => void;
}

/** How many days ahead to remind, and whether to remind again on the day. */
export function ReminderFields({
  reminderDays,
  onReminderDaysChange,
  remindOnDay,
  onRemindOnDayChange,
}: ReminderFieldsProps) {
  const id = useId();
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor={`${id}-days`}>Nhắc trước (ngày)</Label>
        <Input
          id={`${id}-days`}
          type="number"
          min="1"
          max="30"
          placeholder="3"
          value={reminderDays}
          onChange={(e) => onReminderDaysChange(e.target.value)}
        />
      </div>
      <div className="flex items-center space-x-2">
        <Switch
          id={`${id}-same-day`}
          checked={remindOnDay}
          onCheckedChange={onRemindOnDayChange}
        />
        <Label htmlFor={`${id}-same-day`}>Nhắc thêm vào đúng ngày</Label>
      </div>
    </div>
  );
}
