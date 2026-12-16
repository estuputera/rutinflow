import { NextRequest, NextResponse } from "next/server";

// Fallback prayer times for major Indonesian cities if offline / API unavailable
const FALLBACK_SCHEDULE = {
  imsak: "04:10",
  subuh: "04:20",
  terbit: "05:38",
  dzuhur: "11:55",
  ashar: "15:18",
  maghrib: "18:05",
  isya: "19:19",
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const cityId = searchParams.get("cityId") || "1301"; // 1301 = Kota Jakarta
  const dateParam =
    searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const [year, month, day] = dateParam.split("-");

  try {
    const url = `https://api.myquran.com/v2/sholat/jadwal/${encodeURIComponent(
      cityId
    )}/${year}/${month}/${day}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error("MyQuran API error");
    const json = await res.json();
    const jadwal = json?.data?.jadwal;
    if (!jadwal) throw new Error("Invalid schedule payload");

    return NextResponse.json({
      date: dateParam,
      city: json?.data?.lokasi || "Indonesia",
      imsak: jadwal.imsak,
      subuh: jadwal.subuh,
      terbit: jadwal.terbit,
      dzuhur: jadwal.dzuhur,
      ashar: jadwal.ashar,
      maghrib: jadwal.maghrib,
      isya: jadwal.isya,
      source: "myquran",
    });
  } catch {
    return NextResponse.json({
      date: dateParam,
      city: "Estimasi Waktu Lokal",
      ...FALLBACK_SCHEDULE,
      source: "fallback",
    });
  }
}
