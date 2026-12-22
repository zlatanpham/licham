import { CurrentDateDisplay } from "@/components/lunar/current-date-display";
import { UpcomingImportantDates } from "@/components/lunar/upcoming-important-dates";
import { CalendarGrid } from "@/components/lunar/calendar-grid";

export default function HomePage() {
  return (
    <div className="space-y-8 py-4 sm:py-8">
      {/* Phones stack today, calendar, upcoming; wide screens put the calendar beside the other two */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <CurrentDateDisplay />
        <div className="lg:col-span-2 lg:row-span-2">
          <CalendarGrid showEvents={true} showSharedEvents={true} />
        </div>
        <div>
          <UpcomingImportantDates />
        </div>
      </div>
    </div>
  );
}
