"use client";

import { usePathname, useRouter } from "next/navigation";

export default function AdminBackButton() {
  const pathname = usePathname();
  const router = useRouter();

  if (!pathname || pathname === "/admin") return null;

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/admin");
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Go back"
      className="inline-flex items-center gap-1 rounded-full border border-[#d9d5cb] bg-[#fbfaf7] px-3 py-2 text-sm font-black text-[#536449] shadow-sm transition hover:border-[#536449] hover:bg-[#eef0e8] focus:outline-none focus:ring-2 focus:ring-[#536449]/30"
    >
      <span aria-hidden="true" className="text-lg leading-none">←</span>
      <span className="hidden sm:inline">Back</span>
    </button>
  );
}
