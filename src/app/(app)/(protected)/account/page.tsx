"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { EditNameDialog } from "./_components/edit-name-dialog";
import { ResetPasswordDialog } from "./_components/reset-password-dialog";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { NotificationSettings } from "@/components/notifications/notification-settings";
import { getInitials } from "@/lib/vietnamese-localization";
import { api } from "@/trpc/react";
import { VerifyEmailNotice } from "@/components/verify-email-notice";
import AccountPageSkeleton from "./_components/page-skeleton";

export default function AccountPage() {
  const router = useRouter();
  const {
    data: user,
    isLoading,
    isError,
    refetch,
  } = api.user.getUser.useQuery();

  if (!isLoading && (isError || !user)) {
    router.push("/login");
    return null; // Or a loading spinner/message
  }

  return (
    <div className="mx-auto w-full max-w-lg space-y-6 py-6">
      <h1 className="text-2xl font-bold sm:text-3xl">Tài khoản</h1>

      {isLoading ? (
        <AccountPageSkeleton />
      ) : (
        <>
          <Card className="py-4">
            <CardContent className="flex flex-wrap items-center gap-4 px-4">
              <Avatar className="size-14">
                <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                  {getInitials(user?.name ?? user?.email ?? "")}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 basis-32">
                <p className="text-lg font-medium">{user?.name}</p>
                <p className="text-muted-foreground text-sm break-words">
                  {user?.email}
                </p>
              </div>
              <EditNameDialog
                currentName={user?.name ?? ""}
                onSuccess={async () => {
                  await refetch();
                }}
              />
            </CardContent>
          </Card>

          <VerifyEmailNotice />

          <Card>
            <CardHeader>
              <CardTitle>Đăng nhập</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <section className="space-y-3">
                <div className="space-y-1">
                  <h2 className="text-sm font-medium">Google</h2>
                  <p className="text-muted-foreground text-sm">
                    {user?.isGoogleLinked
                      ? "Đã liên kết. Bạn có thể đăng nhập bằng Google."
                      : "Liên kết Google để đăng nhập không cần mật khẩu."}
                  </p>
                </div>
                {!user?.isGoogleLinked && (
                  <GoogleSignInButton callbackUrl="/account">
                    Liên kết Google
                  </GoogleSignInButton>
                )}
              </section>

              <Separator />

              <section className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-sm font-medium">Mật khẩu</h2>
                  <p className="text-muted-foreground text-sm">
                    {user?.hasPassword
                      ? "Dùng để đăng nhập bằng email."
                      : "Tài khoản này chưa có mật khẩu."}
                  </p>
                </div>
                {user?.hasPassword ? (
                  <ResetPasswordDialog
                    onSuccess={async () => {
                      await refetch();
                    }}
                  />
                ) : (
                  <Button variant="outline" asChild>
                    <Link href="/forgot-password">Đặt mật khẩu qua email</Link>
                  </Button>
                )}
              </section>
            </CardContent>
          </Card>

          <NotificationSettings />
        </>
      )}
    </div>
  );
}
