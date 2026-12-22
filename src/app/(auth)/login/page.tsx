"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useTransition, Suspense } from "react";
import { toast } from "sonner";
import { login } from "@/app/actions/auth";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AuthDivider,
  GoogleSignInButton,
} from "@/components/google-sign-in-button";

const loginSchema = z.object({
  email: z.string().email({ message: "Địa chỉ email không hợp lệ." }),
  password: z.string().min(1, { message: "Mật khẩu là bắt buộc." }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const isValidCallbackUrl = (url: string) => {
  return url.startsWith("/") && !url.startsWith("//");
};

const getAuthErrorMessage = (error: string, isSignedIn: boolean) => {
  if (error === "OAuthAccountNotLinked") {
    return isSignedIn
      ? "Tài khoản Google này đã được liên kết với một người dùng khác."
      : "Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu, sau đó vào trang Tài khoản để liên kết Google.";
  }
  return "Đăng nhập không thành công. Vui lòng thử lại.";
};

function LoginForm() {
  const [isPending, startTransition] = useTransition();
  const { update, status } = useSession();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const authError = searchParams.get("error");
  const safeCallbackUrl =
    callbackUrl && isValidCallbackUrl(callbackUrl) ? callbackUrl : "/";

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.append("email", data.email);
        formData.append("password", data.password);
        await login(formData);
        await update();
        // Use window.location.href to do a full page reload to ensure session state is properly synced
        window.location.href = safeCallbackUrl;
      } catch (error) {
        console.log(error);
        toast.error(
          "Đăng nhập thất bại. Vui lòng kiểm tra thông tin đăng nhập.",
        );
      }
    });
  };

  return (
    <AuthLayout>
      <div className="flex flex-col gap-4">
        <Card className="border border-slate-200/50 bg-white/60 shadow-sm backdrop-blur-sm dark:border-slate-800/50 dark:bg-slate-900/60">
          <CardHeader className="space-y-1 pb-4 text-center">
            <CardTitle className="text-lg font-medium text-slate-800 dark:text-slate-200">
              Chào mừng trở lại
            </CardTitle>
            <CardDescription className="text-sm text-slate-500 dark:text-slate-500">
              Đăng nhập để tiếp tục
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-5 pb-5">
            {authError && status !== "loading" && (
              <Alert variant="destructive">
                <AlertDescription>
                  {getAuthErrorMessage(authError, status === "authenticated")}
                </AlertDescription>
              </Alert>
            )}
            <GoogleSignInButton callbackUrl={safeCallbackUrl} />
            <AuthDivider />
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-3"
              >
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm text-slate-600 dark:text-slate-400">
                        Email
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="email@example.com"
                          className="text-sm"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="text-sm text-slate-600 dark:text-slate-400">
                          Mật khẩu
                        </FormLabel>
                        <div className="text-right text-xs">
                          <Link
                            href="/forgot-password"
                            className="text-slate-500 hover:text-slate-700 hover:underline"
                          >
                            Quên mật khẩu?
                          </Link>
                        </div>
                      </div>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="********"
                          className="text-sm"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full text-sm"
                  disabled={isPending}
                >
                  {isPending ? "Đang đăng nhập..." : "Đăng nhập"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
        <div className="text-center text-xs text-slate-500">
          Chưa có tài khoản?{" "}
          <Link
            href={
              callbackUrl
                ? `/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`
                : "/signup"
            }
            className="text-slate-600 hover:text-slate-800 hover:underline"
          >
            Đăng ký ngay
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthLayout>
          <Card className="w-full border border-slate-200/50 bg-white/60 shadow-sm backdrop-blur-sm dark:border-slate-800/50 dark:bg-slate-900/60">
            <CardContent className="py-8 text-center">
              <div className="text-muted-foreground">Đang tải...</div>
            </CardContent>
          </Card>
        </AuthLayout>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
