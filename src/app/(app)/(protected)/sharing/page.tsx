"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShareInviteDialog } from "@/components/sharing/share-invite-dialog";
import {
  SentShareCard,
  ReceivedShareCard,
} from "@/components/sharing/share-invitation-card";
import { VerifyEmailNotice } from "@/components/verify-email-notice";
import { api } from "@/trpc/react";
import { Plus, Send, Inbox } from "lucide-react";
import { useSession } from "next-auth/react";

export default function SharingPage() {
  const { data: session } = useSession();
  const [showInviteDialog, setShowInviteDialog] = useState(false);

  const { data: sentShares, isPending: sentLoading } =
    api.eventSharing.getMyShares.useQuery({}, { enabled: !!session?.user });

  const { data: receivedShares, isPending: receivedLoading } =
    api.eventSharing.getSharedWithMe.useQuery({}, { enabled: !!session?.user });

  const pendingReceived = receivedShares?.filter(
    (share) => share.status === "PENDING",
  );
  const acceptedReceived = receivedShares?.filter(
    (share) => share.status === "ACCEPTED",
  );

  return (
    <div className="space-y-6 py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Chia sẻ sự kiện</h1>
        </div>
        <Button
          onClick={() => setShowInviteDialog(true)}
          className="w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Mời chia sẻ
        </Button>
      </div>

      <VerifyEmailNotice />

      <Tabs defaultValue="received" className="gap-6">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="received" className="sm:px-3">
            Nhận được
            {pendingReceived && pendingReceived.length > 0 && (
              <span className="ml-1 rounded-full bg-red-100 px-1.5 text-xs text-red-700">
                {pendingReceived.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="sent" className="sm:px-3">
            Đã gửi
          </TabsTrigger>
        </TabsList>

        <TabsContent value="received" className="space-y-6">
          {/* Pending invitations */}
          {pendingReceived && pendingReceived.length > 0 && (
            <Card className="gap-3">
              <CardHeader>
                <CardTitle>Lời mời chờ xử lý</CardTitle>
              </CardHeader>
              <CardContent className="divide-y">
                {pendingReceived.map((share) => (
                  <ReceivedShareCard key={share.id} share={share} />
                ))}
              </CardContent>
            </Card>
          )}

          {/* Accepted shares */}
          {acceptedReceived && acceptedReceived.length > 0 && (
            <Card className="gap-3">
              <CardHeader>
                <CardTitle>Đang theo dõi</CardTitle>
              </CardHeader>
              <CardContent className="divide-y">
                {acceptedReceived.map((share) => (
                  <ReceivedShareCard key={share.id} share={share} />
                ))}
              </CardContent>
            </Card>
          )}

          {/* Empty state */}
          {receivedLoading ? (
            <Card>
              <CardContent>
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ) : (
            receivedShares?.length === 0 && (
              <Card>
                <CardContent className="py-8 text-center">
                  <Inbox className="text-muted-foreground mx-auto mb-4 size-10" />
                  <h3 className="mb-2 text-lg font-semibold">
                    Chưa có lời mời nào
                  </h3>
                  <p className="text-muted-foreground">
                    Khi có người chia sẻ sự kiện với bạn, lời mời sẽ xuất hiện ở
                    đây.
                  </p>
                </CardContent>
              </Card>
            )
          )}
        </TabsContent>

        <TabsContent value="sent" className="space-y-6">
          {sentLoading ? (
            <Card>
              <CardContent>
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ) : sentShares && sentShares.length > 0 ? (
            <Card className="gap-3">
              <CardHeader>
                <CardTitle>Lời mời đã gửi ({sentShares.length})</CardTitle>
              </CardHeader>
              <CardContent className="divide-y">
                {sentShares.map((share) => (
                  <SentShareCard key={share.id} share={share} />
                ))}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-8 text-center">
                <Send className="text-muted-foreground mx-auto mb-4 size-10" />
                <h3 className="mb-2 text-lg font-semibold">
                  Chưa gửi lời mời nào
                </h3>
                <p className="text-muted-foreground mb-4">
                  Chia sẻ sự kiện của bạn với người thân và bạn bè.
                </p>
                <Button onClick={() => setShowInviteDialog(true)}>
                  <Plus className="h-4 w-4" />
                  Mời chia sẻ
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <ShareInviteDialog
        open={showInviteDialog}
        onOpenChange={setShowInviteDialog}
      />
    </div>
  );
}
