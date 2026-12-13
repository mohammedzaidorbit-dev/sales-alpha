"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, RotateCcw, Search } from "lucide-react";
import { ALPHACARS_MODELS } from "@/lib/alphacars/data";

export function AlphaCarsCatalogClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") ?? "";
  const [searchText, setSearchText] = React.useState(initialQuery);
  const [bodyType, setBodyType] = React.useState(
    searchParams.get("bodyType") ?? ""
  );
  const [condition, setCondition] = React.useState(
    searchParams.get("condition") ?? ""
  );
  const [fuel, setFuel] = React.useState(searchParams.get("fuel") ?? "");
  const [sort, setSort] = React.useState("featured");

  const brands = React.useMemo(
    () => Array.from(new Set(ALPHACARS_MODELS.map((m) => m.brand))).sort(),
    []
  );
  const [brand, setBrand] = React.useState(searchParams.get("brand") ?? "");

  const updateQueryUrl = (nextBody: string) => {
    const p = new URLSearchParams(searchParams.toString());
    if (nextBody) p.set("bodyType", nextBody);
    else p.delete("bodyType");
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const filtered = React.useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = ALPHACARS_MODELS.filter((car) => {
      if (bodyType && car.bodyType !== bodyType) return false;
      if (condition && car.condition !== condition) return false;
      if (fuel && car.fuel !== fuel) return false;
      if (brand && car.brand !== brand) return false;
      if (q) {
        const hay = `${car.name} ${car.brand} ${car.variant} ${car.bodyType} ${car.fuel} ${car.colour} ${car.year}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "price-asc") return a.priceInr - b.priceInr;
      if (sort === "price-desc") return b.priceInr - a.priceInr;
      if (sort === "km-asc") return a.kmDriven - b.kmDriven;
      return b.year - a.year;
    });
  }, [bodyType, brand, condition, fuel, searchText, sort]);

  const resetAll = () => {
    setSearchText("");
    setBodyType("");
    setCondition("");
    setFuel("");
    setBrand("");
    setSort("featured");
    router.replace(pathname, { scroll: false });
  };

  const hasFilters = Boolean(searchText || bodyType || condition || fuel || brand);

  return (
    <div className="bg-white py-14 text-neutral-900 sm:py-20">
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 space-y-10">
        {/* Clean Architectural Filter Bar */}
        <div className="grid gap-3 rounded-2xl border border-neutral-200 bg-[#fafafa] p-4 sm:grid-cols-2 lg:grid-cols-6 sm:p-5">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search model, variant, or fuel..."
              aria-label="Search cars"
              className="h-10 w-full rounded-xl border border-neutral-300 bg-white pl-10 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by body category"
            value={bodyType}
            onChange={(e) => {
              setBodyType(e.target.value);
              updateQueryUrl(e.target.value);
            }}
            className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-950 focus:outline-none cursor-pointer"
          >
            <option value="">All Body Styles</option>
            <option value="Sedan">Sedans</option>
            <option value="SUV">SUVs</option>
            <option value="Compact">Compact &amp; New</option>
          </select>

          <select
            aria-label="Filter by brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-950 focus:outline-none cursor-pointer"
          >
            <option value="">All Marques</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by fuel"
            value={fuel}
            onChange={(e) => setFuel(e.target.value)}
            className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-950 focus:outline-none cursor-pointer"
          >
            <option value="">All Fuels</option>
            <option value="Diesel">Diesel</option>
            <option value="Petrol">Petrol</option>
            <option value="Hybrid">Hybrid</option>
          </select>

          <select
            aria-label="Sort showroom cars"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-950 focus:outline-none cursor-pointer"
          >
            <option value="featured">Newest Year</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="km-asc">Lowest Kilometres</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-neutral-500">
            Showing {filtered.length} showroom {filtered.length === 1 ? "vehicle" : "vehicles"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {(["", "Certified", "New"] as const).map((cond) => (
              <button
                key={cond || "all"}
                type="button"
                onClick={() => setCondition(cond)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  condition === cond
                    ? "bg-[#070709] text-white"
                    : "border border-neutral-300 text-neutral-700 hover:border-neutral-950"
                }`}
              >
                {cond || "All Grades"}
              </button>
            ))}
            {hasFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Pure Photo + Frosted Glass Cards Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-[#fafafa] p-12 text-center space-y-4">
            <p className="font-display text-xl font-semibold text-neutral-950">
              No showroom vehicles match these criteria.
            </p>
            <p className="text-sm text-neutral-600">
              Reset filters or contact our Hubli showroom concierge to source a specific specification.
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex h-10 items-center rounded-full bg-[#070709] px-6 text-xs font-semibold text-white cursor-pointer"
            >
              Show All Vehicles
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((car) => (
              <Link
                key={car.id}
                href={`/cars/${car.slug}`}
                aria-label={`View ${car.name}`}
                className="group relative block aspect-16/10 overflow-hidden rounded-2xl bg-[#101217] shadow-sm"
              >
                <Image
                  src={car.image}
                  alt={car.name}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-transparent"
                />
                <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between rounded-xl border border-white/25 bg-black/30 px-4 py-2.5 text-white backdrop-blur-md transition-colors group-hover:bg-black/45">
                  <span className="font-sans text-sm font-semibold tracking-tight">
                    {car.name}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
