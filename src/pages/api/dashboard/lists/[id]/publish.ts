import { archiveList, publishList } from "@/server/catalog";
import { body, idParam, route } from "@/server/http";

export default route({
  POST: {
    role: "admin",
    run: async ({ req }) => {
      const { replaces } = body(req);
      await publishList(idParam(req.query.id), replaces == null ? null : idParam(replaces));
    },
  },
  DELETE: { role: "admin", run: async ({ req }) => archiveList(idParam(req.query.id)) },
});
