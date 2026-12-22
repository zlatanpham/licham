"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/trpc/react";
import { useConfirmAction } from "@/components/confirm-action-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { DEFAULT_TEMPLATES } from "@/lib/prayer-templates";

export default function TemplateEditorPage() {
  const params = useParams();
  const router = useRouter();
  const { confirm, ConfirmActionDialog } = useConfirmAction();
  const type = params.type as "mong1" | "ram15" | "ancestor";

  const { data: templates, isLoading } = api.prayers.getTemplates.useQuery();
  const [content, setContent] = useState("");

  const templateTitle = {
    mong1: "Văn khấn Mồng 1",
    ram15: "Văn khấn ngày Rằm",
    ancestor: "Văn khấn cúng giỗ",
  }[type];

  useEffect(() => {
    if (templates) {
      const template = templates.find(
        (t: { type: string; content: string }) => t.type === type,
      );
      if (template) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setContent(template.content);
      } else {
        // Use default if not found in DB
        setContent(DEFAULT_TEMPLATES[type]);
      }
    }
  }, [templates, type]);

  const utils = api.useUtils();
  const updateMutation = api.prayers.updateTemplate.useMutation({
    onSuccess: () => {
      toast.success("Đã lưu thay đổi");
      void utils.prayers.getTemplates.invalidate();
      router.push("/prayers");
    },
    onError: (error) => {
      toast.error(`Lỗi: ${error.message}`);
    },
  });

  const handleSave = () => {
    updateMutation.mutate({ type, content });
  };

  const handleReset = async () => {
    const ok = await confirm(
      "Khôi phục mẫu mặc định?",
      "Nội dung đang soạn sẽ được thay bằng mẫu mặc định. Thay đổi chỉ được lưu khi bạn nhấn Lưu thay đổi.",
      "Khôi phục",
    );
    if (ok) setContent(DEFAULT_TEMPLATES[type]);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 py-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[60vh] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon">
          <Link href="/prayers" aria-label="Quay lại Cài đặt Sớ khấn">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{templateTitle}</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Textarea
            className="min-h-[60vh] p-4 font-serif text-lg leading-relaxed md:text-lg"
            aria-label={templateTitle}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              Khôi phục mặc định
            </Button>
            <Button onClick={handleSave} disabled={updateMutation.isPending}>
              Lưu thay đổi
            </Button>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Các từ khóa thay thế</CardTitle>
              <CardDescription>
                Sử dụng các từ khóa này để tự động điền thông tin
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2">
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{ngayAmLich}}"}
                </code>
                <span>Mồng 1, Rằm...</span>
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{thangAmLich}}"}
                </code>
                <span>Tháng Giêng, hai...</span>
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{namAmLich}}"}
                </code>
                <span>Ất Tỵ, Bính Ngọ...</span>
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{danhSachTinChu}}"}
                </code>
                <span>Tên, tuổi các tín chủ</span>
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{diaChiNhaTai}}"}
                </code>
                <span>Địa chỉ tín chủ chính</span>
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{hoGiaDinh}}"}
                </code>
                <span>Họ của gia đình</span>
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{tenToTien}}"}
                </code>
                <span>Tên người được giỗ</span>
                <code className="bg-muted w-fit rounded px-1.5 py-0.5 text-xs">
                  {"{{danhXungToTien}}"}
                </code>
                <span>Cụ, Ông, Bà...</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      {ConfirmActionDialog}
    </div>
  );
}
