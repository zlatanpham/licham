"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api } from "@/trpc/react";

function VerifyEmailContent() {
  const token = useSearchParams().get("token");
  // Needs a click: mail scanners open links and would use up the token
  const verify = api.user.verifyEmail.useMutation();

  const message = verify.isSuccess
    ? "Email của bạn đã được xác minh."
    : !token
      ? "Đường dẫn không hợp lệ. Hãy yêu cầu gửi lại email xác minh trong trang Tài khoản."
      : verify.error
        ? verify.error.message
        : "Bấm nút bên dưới để hoàn tất.";

  return (
    <AuthLayout>
      <Card className="border border-slate-200/50 bg-white/60 shadow-sm backdrop-blur-sm dark:border-slate-800/50 dark:bg-slate-900/60">
        <CardHeader className="space-y-1 pb-4 text-center">
          <CardTitle className="text-lg font-medium text-slate-800 dark:text-slate-200">
            Xác minh email
          </CardTitle>
          <CardDescription
            role={verify.error ? "alert" : "status"}
            className="text-sm"
          >
            {message}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          {verify.isSuccess ? (
            <Button asChild className="w-full text-sm">
              <Link href="/sharing">Xem lời mời chia sẻ</Link>
            </Button>
          ) : token && !verify.error ? (
            <Button
              className="w-full text-sm"
              disabled={verify.isPending}
              onClick={() => verify.mutate({ token })}
            >
              {verify.isPending ? "Đang xác minh..." : "Xác minh email"}
            </Button>
          ) : (
            <Button asChild variant="outline" className="w-full text-sm">
              <Link href="/account">Đến trang Tài khoản</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailContent />
    </Suspense>
  );
}
