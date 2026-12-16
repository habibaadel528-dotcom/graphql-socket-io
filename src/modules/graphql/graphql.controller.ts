import { Router } from "express"
import type { Request, Response } from "express"
import { createHandler } from "graphql-http/lib/use/express"
import { schema } from "./graphql.schema"
import { buildContext } from "./graphql.context"

export const graphqlRouter = Router()

graphqlRouter.post("/", createHandler({
  schema,
  context: async (req) => (await buildContext(req.raw as Request)) as any
}))

graphqlRouter.get("/", (req: Request, res: Response) => {
  res.type("html").send(`<!doctype html>
<html>
<head>
  <title>Social App GraphQL</title>
  <link rel="stylesheet" href="https://unpkg.com/graphiql@3/graphiql.min.css" />
</head>
<body style="margin:0">
  <div id="graphiql" style="height:100vh"></div>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/graphiql@3/graphiql.min.js"></script>
  <script>
    const fetcher = GraphiQL.createFetcher({ url: "/graphql" });
    ReactDOM.createRoot(document.getElementById("graphiql")).render(
      React.createElement(GraphiQL, {
        fetcher,
        defaultHeaders: JSON.stringify({ Authorization: "Bearer <accessToken>" }, null, 2),
        defaultQuery: "query {\n  me { id fullName image friendsCount }\n  feed(pagination: { page: 1, limit: 5 }) {\n    data { id content availability author { fullName isOnline } reacts { total myReact } comments { data { content author { fullName } } } }\n    meta { count totalPages }\n  }\n  conversations { data { user { fullName isOnline } lastMessage { content createdAt } unreadCount } }\n}"
      })
    );
  </script>
</body>
</html>`)
})
