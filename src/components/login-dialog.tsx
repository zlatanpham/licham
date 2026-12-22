"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useTransition, useState } from "react";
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
import {
  AuthDivider,
  GoogleSignInButton,
} from "@/components/google-sign-in-button";

const loginSchema = z.object({
  email: z.string().email({ message: "Địa chỉ email không hợp lệ." }),
  password: z.string().min(1, { message: "Mật khẩu là bắt buộc." }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface LoginDialogProps {
  children: React.ReactNode;
}

export function LoginDialog({ children }: LoginDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const { update } = useSession();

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
        setOpen(false);
        form.reset();
        toast.success("Đăng nhập thành công!");
      } catch (error) {
        console.log(error);
        toast.error("Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Đăng nhập</DialogTitle>
          <DialogDescription>
            Đăng nhập bằng Google hoặc email và mật khẩu của bạn
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <GoogleSignInButton />
          <AuthDivider />
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder="email@example.com"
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
                    <FormLabel>Mật khẩu</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="current-password"
                        placeholder="********"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                    <Link
                      href="/forgot-password"
                      className="text-muted-foreground justify-self-end text-sm hover:underline"
                      onClick={() => setOpen(false)}
                    >
                      Quên mật khẩu?
                    </Link>
                  </FormItem>
                )}
              />
              <Button
                size="lg"
                type="submit"
                className="w-full"
                disabled={isPending}
              >
                Đăng nhập
              </Button>
            </form>
          </Form>
          <div className="text-muted-foreground text-center text-sm">
            {"Chưa có tài khoản? "}
            <Link
              href="/signup"
              className="text-primary hover:underline"
              onClick={() => setOpen(false)}
            >
              Đăng ký
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
