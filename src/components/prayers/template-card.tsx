"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Edit, RotateCcw } from "lucide-react";
import Link from "next/link";
import { api } from "@/trpc/react";
import { toast } from "sonner";
import { useConfirmAction } from "@/components/confirm-action-dialog";
import { DEFAULT_TEMPLATES } from "@/lib/prayer-templates";

interface TemplateCardProps {
  type: "mong1" | "ram15" | "ancestor";
  title: string;
  content?: string | null;
}

export function TemplateCard({ type, title, content }: TemplateCardProps) {
  const utils = api.useUtils();
  const { confirm, ConfirmActionDialog } = useConfirmAction();
  const resetMutation = api.prayers.resetTemplate.useMutation({
    onSuccess: () => {
      toast.success("Đã khôi phục mẫu mặc định");
      void utils.prayers.getTemplates.invalidate();
    },
    onError: (error) => {
      toast.error(`Lỗi: ${error.message}`);
    },
  });

  const handleReset = async () => {
    const ok = await confirm(
      "Khôi phục mẫu mặc định?",
      "Nội dung bạn đã chỉnh sửa cho mẫu này sẽ bị mất.",
      "Khôi phục",
    );
    if (ok) resetMutation.mutate({ type });
  };

  return (
    <Card className="flex flex-col gap-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        <div className="bg-muted relative h-[150px] overflow-hidden rounded-md p-3">
          <p className="text-muted-foreground font-serif text-sm whitespace-pre-wrap">
            {content ?? DEFAULT_TEMPLATES[type]}
          </p>
          <div className="to-muted pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent" />
        </div>
      </CardContent>
      <CardFooter className="flex gap-2">
        <Button asChild variant="outline" size="sm" className="flex-1">
          <Link href={`/prayers/templates/${type}`}>
            <Edit />
            Chỉnh sửa
          </Link>
        </Button>
        {/* Nothing to restore until the user has saved their own version */}
        {content && content !== DEFAULT_TEMPLATES[type] && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleReset}
            disabled={resetMutation.isPending}
            aria-label={`Khôi phục mẫu mặc định: ${title}`}
            title="Khôi phục mẫu mặc định"
          >
            <RotateCcw />
          </Button>
        )}
      </CardFooter>
      {ConfirmActionDialog}
    </Card>
  );
}
