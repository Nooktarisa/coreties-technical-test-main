import path from "path";
import { DuckDBInstance } from "@duckdb/node-api";
import { Shipment } from "@/types/shipment";
import {
  Company,
  CompanyRole,
  CompanySummary,
  CompanyDetail,
} from "@/types/company";

let instance: DuckDBInstance | null = null;
let tableInitialized = false;

async function getInstance(): Promise<DuckDBInstance> {
  if (!instance) {
    instance = await DuckDBInstance.create(":memory:");
  }
  return instance;
}

function computeRole(
  importerShipments: number,
  exporterShipments: number,
): CompanyRole {
  if (importerShipments > 0 && exporterShipments > 0) return "BOTH";
  if (importerShipments > 0) return "IMPORTER";
  return "EXPORTER";
}
/**
 * Loads shipment data with pagination.
 */
export async function loadShipments(options?: {
  limit?: number;
  offset?: number;
}): Promise<{ data: Shipment[]; total: number }> {
  const limit = options?.limit ?? 100;
  const offset = options?.offset ?? 0;

  const countResult = await query<{ total: number }>(
    `SELECT COUNT(*) as total FROM shipments`
  );
  const total = countResult[0]?.total ?? 0;

  const data = await query<Shipment>(`
    SELECT * FROM shipments
    ORDER BY shipment_date DESC
    LIMIT ${limit} OFFSET ${offset}
  `);

  return { data, total };
}

/**
 * TODO: Implement this function using SQL.
 *
 * Transform shipment data into company-level aggregates.
 * Your SQL should match the Company interface you define in types/company.ts
 */
export async function transformShipmentsToCompanies(): Promise<Company[]> {
  const rows = await query<{
    name: string;
    country: string;
    website: string | null;
    total_shipments: number;
    total_weight_kg: number;
    importer_shipments: number;
    exporter_shipments: number;
  }>(`
    WITH company_events AS (
      SELECT
        importer_name AS name,
        importer_country AS country,
        NULLIF(importer_website, '') AS website,
        'IMPORTER' AS role,
        weight_metric_tonnes * 1000.0 AS weight_kg
      FROM shipments

      UNION ALL

      SELECT
        exporter_name AS name,
        exporter_country AS country,
        NULLIF(exporter_website, '') AS website,
        'EXPORTER' AS role,
        weight_metric_tonnes * 1000.0 AS weight_kg
      FROM shipments
    )
    SELECT
      name,
      country,
      any_value(website) AS website,
      COUNT(*) AS total_shipments,
      SUM(weight_kg) AS total_weight_kg,
      SUM(CASE WHEN role = 'IMPORTER' THEN 1 ELSE 0 END) AS importer_shipments,
      SUM(CASE WHEN role = 'EXPORTER' THEN 1 ELSE 0 END) AS exporter_shipments
    FROM company_events
    GROUP BY name, country
    ORDER BY total_weight_kg DESC
  `);

  return rows.map((r) => ({
    id: encodeURIComponent(`${r.name}|${r.country}`.toLowerCase()),
    name: r.name,
    country: r.country,
    website: r.website,
    role: computeRole(r.importer_shipments, r.exporter_shipments),
    totalShipments: r.total_shipments,
    totalWeightKg: Math.round(r.total_weight_kg),
  }));
}

export async function getCompaniesSummary(): Promise<CompanySummary> {
  const [{ totalImporters }] = await query<{ totalImporters: number }>(`
    SELECT COUNT(DISTINCT importer_name) AS totalImporters
    FROM shipments
  `);

  const [{ totalExporters }] = await query<{ totalExporters: number }>(`
    SELECT COUNT(DISTINCT exporter_name) AS totalExporters
    FROM shipments
  `);

  const topCommodities = await query<{ commodity: string; kg: number }>(`
    SELECT
      commodity_name AS commodity,
      SUM(weight_metric_tonnes * 1000.0) AS kg
    FROM shipments
    GROUP BY commodity_name
    ORDER BY kg DESC
    LIMIT 5
  `);

  // month label example: "May 2025"
  const monthlyKg = await query<{ month: string; kg: number }>(`
    SELECT
      strftime(date_trunc('month', CAST(shipment_date AS DATE)), '%b %Y') AS month,
      SUM(weight_metric_tonnes * 1000.0) AS kg
    FROM shipments
    GROUP BY 1
    ORDER BY MIN(CAST(shipment_date AS DATE))
  `);

  return { totalImporters, totalExporters, topCommodities, monthlyKg };
}

export async function getCompanyDetail(
  companyId: string,
): Promise<CompanyDetail | null> {
  const decoded = decodeURIComponent(companyId);
  const [nameRaw, countryRaw] = decoded.split("|");
  if (!nameRaw || !countryRaw) return null;

  const name = nameRaw;
  const country = countryRaw;

  const companyRows = await query<{
    name: string;
    country: string;
    website: string | null;
    total_shipments: number;
    total_weight_kg: number;
    importer_shipments: number;
    exporter_shipments: number;
  }>(`
    WITH company_events AS (
      SELECT
        importer_name AS name,
        importer_country AS country,
        NULLIF(importer_website, '') AS website,
        'IMPORTER' AS role,
        shipment_date,
        commodity_name,
        weight_metric_tonnes * 1000.0 AS weight_kg
      FROM shipments

      UNION ALL

      SELECT
        exporter_name AS name,
        exporter_country AS country,
        NULLIF(exporter_website, '') AS website,
        'EXPORTER' AS role,
        shipment_date,
        commodity_name,
        weight_metric_tonnes * 1000.0 AS weight_kg
      FROM shipments
    )
    SELECT
      name,
      country,
      any_value(website) AS website,
      COUNT(*) AS total_shipments,
      SUM(weight_kg) AS total_weight_kg,
      SUM(CASE WHEN role = 'IMPORTER' THEN 1 ELSE 0 END) AS importer_shipments,
      SUM(CASE WHEN role = 'EXPORTER' THEN 1 ELSE 0 END) AS exporter_shipments
    FROM company_events
    WHERE lower(name) = '${name.replaceAll("'", "''")}' AND lower(country) = '${country.replaceAll("'", "''")}'
    GROUP BY name, country
    LIMIT 1
  `);

  if (companyRows.length === 0) return null;

  const c = companyRows[0];
  const company: Company = {
    id: companyId,
    name: c.name,
    country: c.country,
    website: c.website,
    role: computeRole(c.importer_shipments, c.exporter_shipments),
    totalShipments: c.total_shipments,
    totalWeightKg: Math.round(c.total_weight_kg),
  };

  const topCommodities = await query<{ commodity: string; kg: number }>(`
    WITH company_events AS (
      SELECT importer_name AS name, importer_country AS country, commodity_name, weight_metric_tonnes * 1000.0 AS kg
      FROM shipments
      UNION ALL
      SELECT exporter_name AS name, exporter_country AS country, commodity_name, weight_metric_tonnes * 1000.0 AS kg
      FROM shipments
    )
    SELECT
      commodity_name AS commodity,
      SUM(kg) AS kg
    FROM company_events
    WHERE lower(name) = '${name.replaceAll("'", "''")}' AND lower(country) = '${country.replaceAll("'", "''")}'
    GROUP BY commodity_name
    ORDER BY kg DESC
    LIMIT 5
  `);

  const monthlyKg = await query<{ month: string; kg: number }>(`
    WITH company_events AS (
      SELECT importer_name AS name, importer_country AS country, shipment_date, weight_metric_tonnes * 1000.0 AS kg
      FROM shipments
      UNION ALL
      SELECT exporter_name AS name, exporter_country AS country, shipment_date, weight_metric_tonnes * 1000.0 AS kg
      FROM shipments
    )
    SELECT
      strftime(date_trunc('month', CAST(shipment_date AS DATE)), '%b %Y') AS month,
      SUM(kg) AS kg
    FROM company_events
    WHERE lower(name) = '${name.replaceAll("'", "''")}' AND lower(country) = '${country.replaceAll("'", "''")}'
    GROUP BY 1
    ORDER BY MIN(CAST(shipment_date AS DATE))
  `);

  return { company, topCommodities, monthlyKg };
}
/**
 * Initializes the `shipments` table from JSON data.
 * This is called automatically before queries, so you can simply write:
 *
 * ```sql
 * SELECT * FROM shipments
 * ```
 */
async function ensureTableInitialized(): Promise<void> {
  if (tableInitialized) return;

  const db = await getInstance();
  const connection = await db.connect();
  const filePath = path.join(process.cwd(), "data", "shipments.json");

  await connection.run(`
    CREATE TABLE IF NOT EXISTS shipments AS
    SELECT * FROM read_json_auto('${filePath}')
  `);

  connection.closeSync();
  tableInitialized = true;
}

/**
 * Execute a SQL query and return the results as an array of objects.
 * The `shipments` table is automatically available — no need for read_json_auto.
 *
 * Example usage:
 * ```ts
 * const results = await query<{ name: string; total: number }>(`
 *   SELECT importer_name as name, COUNT(*) as total
 *   FROM shipments
 *   GROUP BY importer_name
 * `);
 * ```
 */
export async function query<T>(sql: string): Promise<T[]> {
  await ensureTableInitialized();

  const db = await getInstance();
  const connection = await db.connect();

  const reader = await connection.runAndReadAll(sql);
  const rows = reader.getRowObjectsJson();
  connection.closeSync();

  return rows as unknown as T[];
}
