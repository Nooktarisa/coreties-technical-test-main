import type { NextApiRequest, NextApiResponse } from "next";
import { transformShipmentsToCompanies } from "@/lib/data/shipments";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") return res.status(405).end();
  const companies = await transformShipmentsToCompanies();
  res.status(200).json(companies);
}
