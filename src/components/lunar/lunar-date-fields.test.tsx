import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  EMPTY_LUNAR_DATE,
  LunarDateFields,
  parseLunarDate,
  type LunarDateValue,
} from "./lunar-date-fields";

let current: LunarDateValue;
function Harness() {
  const [value, setValue] = useState(EMPTY_LUNAR_DATE);
  const handleChange = (next: LunarDateValue) => {
    current = next;
    setValue(next);
  };
  return <LunarDateFields value={value} onChange={handleChange} isRecurring />;
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("LunarDateFields", () => {
  it("converts a solar date, including one in a leap month", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("radio", { name: "Ngày dương lịch" }));
    type("Ngày dương lịch *", "2025-08-03");
    expect(parseLunarDate(current)).toEqual({
      lunarYear: 2025,
      lunarMonth: 6,
      lunarDay: 10,
      isLeapMonth: true,
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "ngày 10 tháng 6 nhuận năm 2025",
    );
  });

  it("offers the leap month only when the year has it", () => {
    render(<Harness />);
    type("Năm *", "2025");
    type("Tháng *", "6");
    type("Ngày *", "10");
    fireEvent.click(screen.getByRole("checkbox", { name: "Tháng 6 nhuận" }));
    expect(current.isLeapMonth).toBe(true);

    type("Năm *", "2026");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(current.isLeapMonth).toBe(false);
  });

  it("rejects a day the month does not have", () => {
    render(<Harness />);
    type("Năm *", "2027");
    type("Tháng *", "12");
    type("Ngày *", "30");
    expect(parseLunarDate(current)).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("không tồn tại");
  });
});
