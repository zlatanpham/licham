import { z } from "zod";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "@/server/api/trpc";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { sendPasswordResetEmail } from "@/lib/email";
import { env } from "@/env.js";
import { TRPCError } from "@trpc/server";
import {
  confirmEmailVerification,
  requestEmailVerification,
} from "@/lib/email-verification";

export const userRouter = createTRPCRouter({
  updateName: protectedProcedure
    .input(z.object({ name: z.string().min(2) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      return ctx.db.user.update({
        where: { id: userId },
        data: { name: input.name },
      });
    }),

  register: publicProcedure
    .input(
      z.object({
        name: z.string().min(2, "Name must be at least 2 characters long"),
        email: z.string().email("Invalid email address"),
        password: z
          .string()
          .min(8, "Password must be at least 8 characters long"),
        invitationToken: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { name, email, password, invitationToken } = input;

      const existingUser = await ctx.db.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        throw new Error("Email này đã có tài khoản. Hãy đăng nhập.");
      }

      const hashedPassword = await bcrypt.hash(password, 10); // Hash with salt rounds = 10

      const newUser = await ctx.db.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
        },
      });

      const toHyphenCase = (str: string) =>
        str
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");

      const organizationName = toHyphenCase(newUser.name!); // Use ! assertion
      await ctx.db.organization.create({
        data: {
          name: organizationName,
          owner_user_id: newUser.id,
          OrganizationMember: {
            create: {
              user_id: newUser.id,
              role: "owner",
            },
          },
        },
      });

      let isEmailVerified = false;

      // Handle invitation token if provided
      if (invitationToken) {
        const invitation = await ctx.db.eventShareInvitation.findUnique({
          where: { token: invitationToken },
          include: { eventShare: true },
        });

        if (
          invitation &&
          invitation.expiresAt > new Date() &&
          invitation.eventShare.status === "PENDING" &&
          invitation.email.toLowerCase() === email.toLowerCase()
        ) {
          // Link the share to the new user
          await ctx.db.eventShare.update({
            where: { id: invitation.eventShare.id },
            data: { recipientId: newUser.id },
          });

          // The token was mailed to this address, so holding it proves ownership
          await ctx.db.user.update({
            where: { id: newUser.id },
            data: { emailVerified: new Date() },
          });
          isEmailVerified = true;

          // Delete the invitation token
          await ctx.db.eventShareInvitation.delete({
            where: { id: invitation.id },
          });
        }
      }

      if (!isEmailVerified) {
        // A failed email must not fail the sign-up; it can be sent again later
        await requestEmailVerification(ctx.db, email);
      }

      // Never return the user row: it holds the password hash
      return { success: true };
    }),

  sendVerificationEmail: protectedProcedure.mutation(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({
      where: { id: ctx.session.user.id },
      select: { email: true, emailVerified: true },
    });
    if (!user?.email || user.emailVerified) return { success: true };

    const { sent, reason } = await requestEmailVerification(ctx.db, user.email);
    if (!sent) {
      throw reason === "cooldown"
        ? new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "Email vừa được gửi. Vui lòng thử lại sau một phút.",
          })
        : new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Không gửi được email xác minh. Vui lòng thử lại.",
          });
    }
    return { success: true };
  }),

  verifyEmail: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      if (!(await confirmEmailVerification(ctx.db, input.token))) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Đường dẫn không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi lại trong trang Tài khoản.",
        });
      }
      return { success: true };
    }),

  getUser: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const user = await ctx.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        password: true,
        Account: { where: { provider: "google" }, select: { id: true } },
      },
    });
    if (!user) return null;

    // Never send the password hash to the client
    const { password, Account, ...profile } = user;
    return {
      ...profile,
      hasPassword: !!password,
      isGoogleLinked: Account.length > 0,
    };
  }),

  resetPassword: protectedProcedure
    .input(
      z.object({
        currentPassword: z.string().min(1, "Current password is required"),
        newPassword: z
          .string()
          .min(8, "New password must be at least 8 characters long"),
        confirmPassword: z.string().min(1, "Confirm password is required"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const { currentPassword, newPassword } = input;

      const user = await ctx.db.user.findUnique({
        where: { id: userId },
        select: { password: true },
      });

      if (!user?.password) {
        throw new Error("Tài khoản này chưa có mật khẩu.");
      }

      const isPasswordValid = await bcrypt.compare(
        currentPassword,
        user.password,
      );

      if (!isPasswordValid) {
        throw new Error("Mật khẩu hiện tại không đúng.");
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await ctx.db.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      });

      return { success: true };
    }),

  requestPasswordReset: publicProcedure
    .input(z.object({ email: z.string().email("Invalid email address") }))
    .mutation(async ({ ctx, input }) => {
      const user = await ctx.db.user.findUnique({
        where: { email: input.email },
      });

      // Always return success for security reasons, even if user not found
      if (!user) {
        return { success: true };
      }

      const resetToken = crypto.randomBytes(32).toString("hex");
      const resetPasswordExpires = new Date(Date.now() + 3600000); // 1 hour from now

      await ctx.db.user.update({
        where: { id: user.id },
        data: {
          reset_password_token: resetToken,
          reset_password_expires: resetPasswordExpires,
        },
      });

      const resetLink = `${env.APP_URL}/reset-password?token=${resetToken}`;

      await sendPasswordResetEmail(user.email!, resetToken, resetLink);

      return { success: true };
    }),

  confirmPasswordReset: publicProcedure
    .input(
      z.object({
        token: z.string(),
        newPassword: z
          .string()
          .min(8, "New password must be at least 8 characters long"),
        confirmPassword: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { token, newPassword, confirmPassword } = input;

      if (newPassword !== confirmPassword) {
        throw new Error("Mật khẩu không khớp.");
      }

      const user = await ctx.db.user.findFirst({
        where: {
          reset_password_token: token,
          reset_password_expires: {
            gt: new Date(), // Token must not be expired
          },
        },
      });

      if (!user) {
        throw new Error(
          "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
        );
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await ctx.db.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          // The reset link was opened from this mailbox
          emailVerified: user.emailVerified ?? new Date(),
          reset_password_token: null,
          reset_password_expires: null,
        },
      });

      return { success: true };
    }),
});
