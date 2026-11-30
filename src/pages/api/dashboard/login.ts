import { login } from "@/server/auth";
import { body, clientIp, HttpError, route } from "@/server/http";

export default route({
  POST: {
    role: "public",
    run: async ({ req, res }) => {
      const { username, password } = body(req);
      if (typeof username !== "string" || typeof password !== "string" || username.length > 100 || password.length > 200)
        throw new HttpError(401, "login");
      const result = await login(res, username, password, clientIp(req));
      if (result === "limited") throw new HttpError(429, "limited");
      if (result === "invalid") throw new HttpError(401, "login");
    },
  },
});
