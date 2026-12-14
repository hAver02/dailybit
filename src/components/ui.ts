export const button =
  "inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50";
export const buttonGhost =
  "inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100 disabled:opacity-50";
export const input =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
export const card = "rounded-xl border border-stone-200 bg-white p-5";
export const badge = "rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600";
export const errorBox = "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700";
export const chip = (selected: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition ${
    selected
      ? "border-indigo-600 bg-indigo-600 text-white"
      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
  }`;
