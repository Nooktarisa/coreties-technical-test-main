import type { CompanyDetail as CompanyDetailType } from "@/types/company";

interface CompanyDetailProps {
  detail: CompanyDetailType | null;
  loading: boolean;
}

export default function CompanyDetail({ detail, loading }: CompanyDetailProps) {
  // Loading state
  if (loading) {
    return (
      <div className="p-6">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mb-1">
          Company Details
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading…</p>
      </div>
    );
  }

  // Empty state
  if (!detail) {
    return (
      <div className="p-6">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mb-1">
          Company Details
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Click a company to view details.
        </p>
      </div>
    );
  }
  // Map from API payload to UI
  const company = detail.company;

  const uiDetail = {
    name: company.name,
    country: company.country,
    website: company.website ?? "",
    totalShipments: company.totalShipments,
    totalWeight: company.totalWeightKg,
    topTradingPartners: [
      { name: "Shanghai Electronics Co", country: "China", shipments: 34 },
      { name: "Tokyo Components Ltd", country: "Japan", shipments: 28 },
      { name: "Shenzhen Tech Inc", country: "China", shipments: 22 },
    ],
    topCommodities: (detail.topCommodities ?? []).map((c) => ({
      name: c.commodity,
      weight: c.kg, 
    })),
  };

  return (
    <div className="p-6">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mb-1">
        {uiDetail.name}
      </h2>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
        {uiDetail.country}
      </p>
      <a
        href={uiDetail.website}
        className="text-sm text-blue-600 dark:text-blue-400 hover:underline mb-6 block"
      >
        {uiDetail.website}
      </a>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-zinc-50 dark:bg-zinc-800 rounded-lg p-4">
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {uiDetail.totalShipments}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Shipments</p>
        </div>
        <div className="bg-zinc-50 dark:bg-zinc-800 rounded-lg p-4">
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {(uiDetail.totalWeight / 1000).toFixed(1)}k
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">kg Total</p>
        </div>
      </div>

      {/* Top Trading Partners */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-3">
          Top Trading Partners
        </h3>
        <div className="space-y-2">
          {uiDetail.topTradingPartners.map((partner, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between text-sm"
            >
              <div>
                <span className="text-zinc-900 dark:text-zinc-50">
                  {partner.name}
                </span>
                <span className="text-zinc-400 dark:text-zinc-500 ml-2">
                  {partner.country}
                </span>
              </div>
              <span className="text-zinc-600 dark:text-zinc-400">
                {partner.shipments}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Top Commodities */}
      <div className="mt-6 pt-4 border-t border-zinc-200 dark:border-zinc-800">
        <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-3">
          Top Commodities
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-500">
          {uiDetail.topCommodities.map((commodity, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between text-sm"
            >
              <span className="text-zinc-900 dark:text-zinc-50">
                {commodity.name}
              </span>
              <span className="text-zinc-600 dark:text-zinc-400">
                {(commodity.weight / 1000).toFixed(1)}k kg
              </span>
            </div>
          ))}
          {uiDetail.topCommodities.length === 0 && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No commodities found.
            </p>
          )}
        </p>
      </div>
    </div>
  );
}
