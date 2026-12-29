import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import transitions from "@/data/visa-transitions.json";
import { listAll, resolveOrigin } from "@/lib/countryIndex";
import { normalizeRequirement } from "@/lib/visaRequirement";
import { readVisaDataByKey } from "@/lib/visaData";
import { VisaRequirementBadge } from "@/components/VisaRequirementBadge";

export const runtime = "nodejs";

export function generateStaticParams() {
  const countries = listAll();
  return countries.map((entry) => ({ origen: entry.slug_es }));
}

export function generateMetadata({ params }: { params: { origen: string } }): Metadata {
  const resolved = resolveOrigin(params.origen);
  if (!resolved) return { title: "País no encontrado" };

  const { entry, canonicalSlug } = resolved;
  const canonical = `https://www.necesitovisa.com/visa/${canonicalSlug}`;

  return {
    title: `Visa para ciudadanos de ${entry.name_es}`,
    description: `Revisa requisitos de visa para personas de ${entry.name_es}.`,
    alternates: {
      canonical,
    },
  };
}

export default function VisaOriginPage({ params }: { params: { origen: string } }) {
  const resolved = resolveOrigin(params.origen);
  if (!resolved) return notFound();

  if (resolved.redirected) {
    permanentRedirect(`/visa/${resolved.canonicalSlug}`);
  }

  const { entry } = resolved;
  if (transitions.some(change => change.origin === entry.key)) noStore();
  const visaData = readVisaDataByKey(entry.key);
  if (!visaData) return notFound();

  return (
    <div className="container-box py-10 space-y-6">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold text-slate-900">Visa para ciudadanos de {visaData.origin_name_es}</h1>
        <p className="text-slate-600 text-sm max-w-2xl">
          Consulta los requisitos de visa para viajar desde {visaData.origin_name_es} a cualquier destino.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full border border-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left font-semibold text-slate-700 border-b border-slate-200">Destino</th>
              <th className="px-4 py-2 text-left font-semibold text-slate-700 border-b border-slate-200">Requisito de visa</th>
            </tr>
          </thead>
          <tbody>
            {visaData.destinations.map((destination) => (
              <tr key={destination.slug_es} className="border-b last:border-b-0">
                <td className="px-4 py-2 text-slate-900">
                  <Link prefetch={false}
                    href={`/visa/${visaData.origin_slug_es}/${destination.slug_es}`}
                    className="text-brand-primary hover:underline"
                  >
                    {destination.name_es}
                  </Link>
                </td>
                <td className="px-4 py-2 space-y-1 text-slate-600">
                  {(() => {
                    const normalized = normalizeRequirement(destination.requirement);
                    const requirement_type = normalized.type;
                    return (
                      <>
                        <VisaRequirementBadge requirement={normalized} />
                        {requirement_type === "UNKNOWN" && (
                          <p className="text-xs text-slate-500">Valor fuente: {destination.requirement || "N/D"}</p>
                        )}
                      </>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
