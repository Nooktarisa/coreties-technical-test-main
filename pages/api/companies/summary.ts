import type { NextApiRequest, NextApiResponse } from "next";
import { getCompaniesSummary } from "@/lib/data/shipments";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") return res.status(405).end();
  const summary = await getCompaniesSummary();
  res.status(200).json(summary);
}
