"use client";

import { MailWarning } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api } from "@/trpc/react";

/** Shown until the signed-in user has proven they own their email address. */
export function VerifyEmailNotice() {
  const { data: user } = api.user.getUser.useQuery();
  const resend = api.user.sendVerificationEmail.useMutation({
    onSuccess: () =>
      toast.success("Đã gửi email xác minh. Hãy kiểm tra hộp thư của bạn."),
    onError: (error) => toast.error(error.message),
  });

  if (!user || user.emailVerified) return null;

  return (
    <Alert>
      <MailWarning className="h-4 w-4" />
      <AlertDescription className="space-y-2">
        <p>
          Email {user.email} chưa được xác minh. Bạn cần xác minh trước khi chấp
          nhận lời mời chia sẻ sự kiện.
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={resend.isPending}
          onClick={() => resend.mutate()}
        >
          {resend.isPending ? "Đang gửi..." : "Gửi email xác minh"}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
