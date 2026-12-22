"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { api } from "@/trpc/react";

const formSchema = z.object({
  name: z.string().min(2, {
    message: "Tên phải có ít nhất 2 ký tự.",
  }),
});

type EditNameFormValues = z.infer<typeof formSchema>;

interface EditNameDialogProps {
  currentName: string;
  onSuccess?: () => Promise<void>;
}

export function EditNameDialog({
  currentName,
  onSuccess,
}: EditNameDialogProps) {
  const [open, setOpen] = useState(false);

  const form = useForm<EditNameFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: currentName,
    },
  });

  const updateNameMutation = api.user.updateName.useMutation({
    onSuccess: async () => {
      toast.success("Đã cập nhật tên");
      await onSuccess?.();
      setOpen(false);
    },
    onError: (error) => {
      toast.error("Không thể cập nhật tên.", {
        description: error.message,
      });
    },
  });

  function onSubmit(values: EditNameFormValues) {
    updateNameMutation.mutate(values);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Sửa tên</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Sửa tên</DialogTitle>
          <DialogDescription>
            Tên này hiển thị với những người bạn chia sẻ sự kiện.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tên</FormLabel>
                  <FormControl>
                    <Input autoComplete="name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setOpen(false)}
                type="button"
              >
                Hủy
              </Button>
              <Button type="submit" isLoading={updateNameMutation.isPending}>
                Lưu
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
