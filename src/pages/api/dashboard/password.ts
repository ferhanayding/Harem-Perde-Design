import { checkPassword, setPassword } from "@/server/auth";
import { query } from "@/server/db";
import { bad, body, HttpError, idParam, notFound, route } from "@/server/http";
import { MIN_PASSWORD } from "@/server/password";

/** Admins set passwords, their own or anyone else's, and confirm with their current one. */
export default route({
  POST: {
    role: "admin",
    run: async ({ req, user }) => {
      const { userId, current, next } = body(req);
      const id = idParam(userId);
      if (typeof current !== "string" || typeof next !== "string" || current.length > 200 || next.length > 200) throw bad();
      if (next.length < MIN_PASSWORD) throw bad("shortPassword");
      if (!(await checkPassword(user.id, current))) throw new HttpError(403, "currentPassword");
      const [target] = await query("SELECT id FROM users WHERE id = $1", [id]);
      if (!target) throw notFound();
      await setPassword(id, next, req);
    },
  },
});
