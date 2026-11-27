import mongoose from "mongoose";

import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);


const connectDb = async () => {
  if (!process.env.MONGO_URI?.trim()) {
    throw new Error("MONGO_URI is not configured.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to DB");
};

export default connectDb;
