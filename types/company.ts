/**
 * TODO: Define your Company interface here.
 *
 * Your SQL query in transformShipmentsToCompanies() should return data
 * matching this interface.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export type CompanyRole = "IMPORTER" | "EXPORTER" | "BOTH";

export interface Company {
  id: string; // encodeURIComponent(`${name}|${country}`.toLowerCase())
  name: string;
  country: string;
  website: string | null;

  role: CompanyRole;

  totalShipments: number;
  totalWeightKg: number;
}

export interface CompanySummary {
  totalImporters: number;
  totalExporters: number;
  topCommodities: { commodity: string; kg: number }[];
  monthlyKg: { month: string; kg: number }[];
}

export interface CompanyDetail {
  company: Company;
  topCommodities: { commodity: string; kg: number }[];
  monthlyKg: { month: string; kg: number }[];
}