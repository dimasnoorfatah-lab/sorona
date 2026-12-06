import { COOKIE_NAME, SONORA_GOOGLE_SESSION_COOKIE } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { getMusicReleasesForUser, getPublicMusicReleases, setUserMusicRole } from "./db";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => {
      if (!opts.ctx.user) return null;
      const { passwordHash: _passwordHash, ...safeUser } = opts.ctx.user;
      return safeUser;
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      ctx.res.clearCookie(SONORA_GOOGLE_SESSION_COOKIE, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  music: router({
    role: protectedProcedure.query(({ ctx }) => ctx.user.musicRole),
      chooseRole: protectedProcedure
      .input(z.object({ role: z.enum(["listener", "developer"]) }))
      .mutation(async ({ ctx, input }) => {
        await setUserMusicRole(ctx.user.id, input.role);
        return { role: input.role };
      }),
    myReleases: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.musicRole !== "developer") throw new TRPCError({ code: "FORBIDDEN", message: "Hanya kreator yang dapat mengelola rilisan." });
      const releases = await getMusicReleasesForUser(ctx.user.id);
      return releases.map(({ audioKey: _audioKey, audioContentType: _audioContentType, ...release }) => release);
    }),
    publicCatalog: publicProcedure.query(async () => {
      const releases = await getPublicMusicReleases();
      return releases.map(({ audioKey: _audioKey, audioContentType: _audioContentType, ...release }) => release);
    }),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
