import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { App, cert, initializeApp } from "firebase-admin/app"
import { getMessaging, SendResponse } from "firebase-admin/messaging"
import { FIREBASE_SERVICE_ACCOUNT_PATH } from "../../config/config.service"
import { cacheService } from "./cache.service"

export const getUserFcmKey = (userId: string) => `fcm::user::${userId}`

class FcmService {
  private app: App | null = null
  private warned = false

  private getApp(): App | null {
    if (this.app) return this.app
    let path = resolve(FIREBASE_SERVICE_ACCOUNT_PATH || "")
    if (!FIREBASE_SERVICE_ACCOUNT_PATH || !existsSync(path)) {
      if (!this.warned) console.log("FCM disabled: firebase service account file not found")
      this.warned = true
      return null
    }
    let serviceAccount = JSON.parse(readFileSync(path, "utf-8"))
    this.app = initializeApp({ credential: cert(serviceAccount) }, "fcm")
    return this.app
  }

  async saveToken(userId: string, token: string) {
    await cacheService.sAdd({ key: getUserFcmKey(userId), members: [token] })
  }

  async removeToken(userId: string, token: string) {
    await cacheService.sRem({ key: getUserFcmKey(userId), members: [token] })
  }

  async getTokens(userId: string): Promise<string[]> {
    return await cacheService.sMembers({ key: getUserFcmKey(userId) })
  }

  async sendToUser({ userId, title, body, data = {} }: { userId: string, title: string, body: string, data?: Record<string, string> }) {
    try {
      let app = this.getApp()
      if (!app) return
      let tokens = await this.getTokens(userId)
      if (!tokens.length) return

      let result = await getMessaging(app).sendEachForMulticast({
        tokens,
        notification: { title, body },
        data
      })

      let invalid = result.responses
        .map((r: SendResponse, i: number) => (!r.success && ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(r.error?.code || "") ? tokens[i] : null))
        .filter(Boolean) as string[]
      if (invalid.length) await cacheService.sRem({ key: getUserFcmKey(userId), members: invalid })
    } catch (error: any) {
      console.log("FCM error:", error.message)
    }
  }
}

export const fcmService = new FcmService()
