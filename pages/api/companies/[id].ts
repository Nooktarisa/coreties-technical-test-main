import type { NextApiRequest, NextApiResponse } from "next";
import { getCompanyDetail } from "@/lib/data/shipments";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") return res.status(405).end();

  const id = req.query.id;
  if (typeof id !== "string")
    return res.status(400).json({ error: "Invalid id" });

  const detail = await getCompanyDetail(id);
  if (!detail) return res.status(404).json({ error: "Company not found" });

  res.status(200).json(detail);
}
