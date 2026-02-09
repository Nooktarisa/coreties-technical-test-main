# Full-Stack Technical Assessment

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Your Tasks

Transform shipment data into company analytics. The `/companies` page has scaffolded UI with fake data - wire it up with real SQL queries.

### Checklist

- [ ] Define `Company` interface in [`types/company.ts`](types/company.ts)
- [ ] Implement `transformShipmentsToCompanies()` in [`lib/data/shipments.ts`](lib/data/shipments.ts) using SQL
- [ ] Create API endpoint(s) in `pages/api/`
- [ ] Wire up "Total Companies" card (count importers/exporters)
- [ ] Wire up "Top 5 Commodities" card (aggregate by weight)
- [ ] Wire up "Monthly Volume" chart (kg per month)
- [ ] Display company list table with real aggregated data
- [ ] Implement company detail panel (loads when clicking a company)

---

## What We're Evaluating

- **SQL** - aggregations, GROUP BY, filtering, date functions
- **Full-stack integration** - API design, data flow, frontend state
- **Domain modeling** - how you structure the Company type
- **Code clarity** - readable, maintainable code

---

## Supplemental Material

### About the Data

~5,000 shipment records in [`data/shipments.json`](data/shipments.json):

```ts
interface Shipment {
  id: string;
  importer_name: string;
  importer_country: string;
  importer_website: string;
  exporter_name: string;
  exporter_country: string;
  exporter_website: string;
  shipment_date: string;        // ISO-8601
  commodity_name: string;
  industry_sector: string;
  weight_metric_tonnes: number;
}
```

### SQL Reference

Data is pre-loaded into a `shipments` table. Use the `query()` helper:

```ts
import { query } from "@/lib/data/shipments";

const results = await query<{ name: string; total: number }>(`
  SELECT importer_name as name, COUNT(*) as total
  FROM shipments
  GROUP BY importer_name
`);
```

DuckDB date functions: [duckdb.org/docs/sql/functions/date](https://duckdb.org/docs/sql/functions/date)

### Context

[Coreties](https://www.coreties.com/) analyzes shipment customs data. A "shipment" = goods moving from an exporter (seller) to an importer (buyer) across countries.

# Development Notes (Implementation & Decisions)

## 1. Data model & domain decisions

I modeled the aggregated “Company analytics” with explicit TypeScript types in types/company.ts:

`Company`
  - `id`: stable identifier derived from `(name|country)` and URL-safe via `encodeURIComponent(...)`

  - `role`: `"IMPORTER" | "EXPORTER" | "BOTH"` (computed from the number of importer/exporter occurrences)

  - `totalShipments`, `totalWeightKg`: core metrics used across cards/table/detail

`CompanySummary`
  - `totalImporters`, `totalExporters`

  - `topCommodities` (top 5 by total kg)

  - `monthlyKg` (month label (kg))

`CompanyDetail`
  - `{ company, topCommodities, monthlyKg }` (detail view payload)

### ID strategy

Shipments don’t contain a canonical company ID, so I derive it deterministically:
`encodeURIComponent(\${name}|${country}`.toLowerCase()) This makes the URL stable and enables fetching detail via `/api/companies/[id]`.

### Unit normalization
The dataset provides `weight_metric_tonnes`. All analytics are normalized to kg at query time:
`weight_metric_tonnes` * 1000.0
This ensures consistent units across summary/table/detail.

## 2. SQL-first aggregation with DuckDB

All heavy aggregation is implemented in SQL inside lib/data/shipments.ts via the provided query() helper (DuckDB in-memory instance).

### 2.1 Company aggregation `(transformShipmentsToCompanies)`

A key design choice is treating importers and exporters symmetrically by building a unified event stream:

  - `company_events`:
    - `UNION ALL` importer rows + exporter rows into a single shape
    - adds a `role` column `(IMPORTER / EXPORTER / BOTH)`
    - converts weight to kg once `(weight_metric_tonnes * 1000.0)`
    - normalizes website `(NULLIF(website, ''))` to avoid empty strings
  - Then aggregate:
    - `COUNT(*) AS total_shipments`
    - `SUM(weight_kg) AS total_weight_kg`
    - role counts using conditional sums:
      - `SUM(CASE WHEN role='IMPORTER' THEN 1 ELSE 0 END)` etc.

Finally, the UI-facing `Company.role` is derived with computeRole(importer_shipments, exporter_shipments):
    - both > 0 is `BOTH`
    - only importer is `IMPORTER`
    - else is `EXPORTER`
  
This approach keeps the transformation logic centralized and avoids duplicating importer/exporter computations in multiple endpoints.

### 2.2 Summary analytics `(getCompaniesSummary)`

Summary endpoint returns:
  - `totalImporters`: `COUNT(DISTINCT importer_name)`
  - `totalExporters`: `COUNT(DISTINCT exporter_name)`
  - `topCommodities`: group by `commodity_name`, sum kg, order desc, limit 5
  - `monthlyKg`: month-bucketed kg totals using DuckDB date functions:
    - `date_trunc('month', CAST(shipment_date AS DATE))`
    - formatted as `"May 2025"` via `(..., '%b %Y')`
    - ordered by earliest date to keep chart x-axis chronological

### 2.3 Company detail `(getCompanyDetail)`

Detail uses the same union concept to keep results consistent between list and detail.

  - Decode the company id back into `(name, country)`:
    - `decodeURIComponent(companyId).split('|')`
  - Query the aggregated company row (totals + role counts)
  - Query `topCommodities` and `monthlyKg` scoped to that company

## 3. API layer (Next.js API Routes)

API routes are intentionally thin wrappers over the data layer:
  - `GET /api/companies` > `transformShipmentsToCompanies()`
    - Returns the company list used by the table and selection.
  - `GET /api/companies/summary` > `getCompaniesSummary()`
    - Returns for “Total Companies”, “Top 5 Commodities”, and “Monthly Volume”.
  - `GET /api/companies/[id]` > `getCompanyDetail(id)`
    - Returns `{ company, topCommodities, monthlyKg }` for the right-side detail panel.

HTTP behavior:
  - only `GET` supported > `405` otherwise
  - invalid id type > `400`
  - missing company > `404`

## 4. Implementation highlights
  - Symmetric importer/exporter handling via `UNION ALL` into `company_events`
  - Stable derived IDs enable deterministic routing for detail fetches
  - Consistent kg unit across all queries and views
  - Chronological monthly series ordering for a clean chart axis
  - Pagination utility included (`loadShipments`) for future extensibility or debugging large datasets

## 5. Testing notes (Vitest)

Recommended test coverage focuses on correctness of aggregations and API contracts:

### Data layer (unit tests)
  - `computeRole()` returns `IMPORTER/EXPORTER/BOTH` correctly
  - summary queries produce:
    - 5 commodities max, sorted by kg desc
    - monthlyKg sorted chronologically
  - company `id` derivation is deterministic and round-trippable with decode/split

## 6. Future improvements (if production)

- Parameterized queries to avoid manual escaping
- Caching (React Query/SWR on client; memoization on server) to avoid recomputation
- Add filters: role `(IMPORTER/EXPORTER/BOTH)`, country, search by name
- Make company identity more robust (e.g., include website, normalize whitespace)
