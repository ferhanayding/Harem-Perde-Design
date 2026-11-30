import { logout } from "@/server/auth";
import { route } from "@/server/http";

export default route({ POST: { role: "public", run: async ({ req, res }) => logout(req, res) } });
