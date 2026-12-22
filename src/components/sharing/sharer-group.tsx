"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { EventCard, sortByDisplayDate } from "@/components/lunar/event-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { getInitials } from "@/lib/vietnamese-localization";
import type { RouterOutputs } from "@/trpc/react";

type SharedEvent = RouterOutputs["eventSharing"]["getSharedEvents"][number];

interface SharerGroupProps {
  sharer: SharedEvent["sharedBy"];
  events: SharedEvent[];
}

export function SharerGroup({ sharer, events }: SharerGroupProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const name = sharer.name ?? sharer.email ?? "Ai đó";

  return (
    <section className="space-y-3">
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
        className="hover:bg-muted/50 focus-visible:ring-ring/50 flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left outline-none focus-visible:ring-[3px]"
      >
        <Avatar>
          <AvatarImage src={sharer.image ?? undefined} alt="" />
          <AvatarFallback className="text-xs">
            {getInitials(name)}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{name}</span>
          <span className="text-muted-foreground block text-sm">
            {events.length} sự kiện
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 transition-transform",
            isExpanded && "rotate-180",
          )}
        />
      </button>
      {isExpanded &&
        sortByDisplayDate(events).map((event) => (
          <EventCard
            key={event.id}
            event={event}
            sharedBy={sharer}
            showSharer={false}
          />
        ))}
    </section>
  );
}
