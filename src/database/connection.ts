import mongoose from "mongoose";
import {DB_URI} from "../config/config.service.js";

export default async ()=>{
  try {
    await mongoose.connect(DB_URI)
    console.log("DB connected")
  } catch (error) {
    console.log(error)
  }
}
