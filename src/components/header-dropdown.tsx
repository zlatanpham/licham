"use client";

import { useSession, signOut } from "next-auth/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CalendarPlus,
  User,
  LogOut,
  Send,
  ScrollText,
  Share2,
} from "lucide-react";
import Link from "next/link";
import { LoginDialog } from "@/components/login-dialog";

export function HeaderDropdown() {
  const { data: session, status } = useSession();

  const user = session?.user as {
    name?: string;
    email?: string;
    image?: string;
  };

  const handleSignOut = () => {
    void signOut({ callbackUrl: "/" });
  };

  if (status === "loading") {
    return <Skeleton className="size-9 rounded-full" />;
  }

  if (!session) {
    return (
      <div className="flex items-center gap-2">
        <LoginDialog>
          <Button variant="ghost">Đăng nhập</Button>
        </LoginDialog>
        <Button asChild>
          <Link href="/signup">Đăng ký</Link>
        </Button>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full"
          aria-label="Mở menu tài khoản"
        >
          <Avatar className="size-9">
            <AvatarImage src={user?.image ?? undefined} alt="" />
            <AvatarFallback>
              {user?.name?.charAt(0) ?? user?.email?.charAt(0) ?? "U"}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm leading-none font-medium">{user?.name}</p>
            <p className="text-muted-foreground text-xs leading-none">
              {user?.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/events" className="flex items-center">
            <CalendarPlus className="size-4" />
            <span>Sự kiện của tôi</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/sharing" className="flex items-center">
            <Share2 className="size-4" />
            <span>Chia sẻ sự kiện</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/prayers" className="flex items-center">
            <ScrollText className="size-4" />
            <span>Cài đặt Sớ khấn</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/account" className="flex items-center">
            <User className="size-4" />
            <span>Tài khoản</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <a
            href="https://github.com/zlatanpham/licham/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center"
          >
            <Send className="size-4" />
            <span>Góp ý phản hồi</span>
          </a>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem onClick={handleSignOut}>
          <LogOut className="size-4" />
          <span>Đăng xuất</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
