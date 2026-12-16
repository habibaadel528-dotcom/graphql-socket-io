import { Types } from "mongoose"
import { reactEnum } from "../enum"
import { IReact } from "../interface"

export const applyReact = (reacts: IReact[], userId: Types.ObjectId, type: reactEnum) => {
  let index = reacts.findIndex((r) => r.userId.toString() == userId.toString())

  if (index == -1) {
    reacts.push({ userId, type })
    return { action: "added" as const, type }
  }
  if (reacts[index]!.type == type) {
    reacts.splice(index, 1)
    return { action: "removed" as const, type: null }
  }
  reacts[index]!.type = type
  return { action: "changed" as const, type }
}

export const summarizeReacts = (reacts: IReact[] = [], viewerId?: Types.ObjectId | string) => {
  let counts: Record<string, number> = {}
  for (let r of reacts) {
    let name = reactEnum[r.type] ?? "like"
    counts[name] = (counts[name] || 0) + 1
  }
  let mine = viewerId ? reacts.find((r) => r.userId.toString() == viewerId.toString()) : undefined
  return {
    total: reacts.length,
    myReact: mine ? reactEnum[mine.type] : null,
    counts
  }
}
