import express from "express";
import { createServer } from "node:http";
import type { NextFunction, Request, Response } from "express"
import { authRouter, userRouter, postRouter, commentRouter, notificationRouter, friendRouter, assetRouter, chatRouter } from "./modules";
import { graphqlRouter } from "./modules/graphql/graphql.controller";
import { initRealtime } from "./modules/realtime/realtime.gateway";
import { globalErrorHandler } from "./common/middleware";
import { dbConnect } from "./database"
import { port } from "./config/config.service";
const app: express.Application = express()
const httpServer = createServer(app)
app.use(express.json())

dbConnect().then(async () => {
  await initRealtime(httpServer)
  httpServer.listen(port, () => {
    console.log(`server connected on port ${port}`)
  })
})

app.use("/auth", authRouter)
app.use("/user", userRouter)
app.use("/post", postRouter)
app.use("/comment", commentRouter)
app.use("/notification", notificationRouter)
app.use("/friend", friendRouter)
app.use("/asset", assetRouter)
app.use("/chat", chatRouter)
app.use("/graphql", graphqlRouter)

app.get("/", async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
  return res.status(200).json({
    message: "server is healthy"
  })
})

app.use("{*dummy}", (req: Request, res: Response) => {
  return res.status(404).json({ message: `route ${req.method} ${req.originalUrl} not found` })
})

app.use(globalErrorHandler)
